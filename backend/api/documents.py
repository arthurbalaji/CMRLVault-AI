from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import FileResponse
import os
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import uuid

from core.database import get_db
from core.security import get_current_user
from core.permissions import can_access_document
from models.user import User
from models.document import Document
from models.ai_decision import AIDecision
from models.activity_log import ActivityLog
from models.emergency_access import EmergencyAccess
from schemas.document import DocumentResponse, DocumentContentResponse
from services.n8n_agents import n8n_service
from services.pdf_extractor import extract_text_from_file
from services.storage import save_uploaded_file, delete_file
from services.pdf_generator import generate_redacted_pdf
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/api/documents", tags=["Documents"])


@router.get("", response_model=List[DocumentResponse])
async def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List ALL documents - everyone can see what exists, access is controlled on view."""
    # Show all documents to all users
    # Access control is enforced when viewing content, not when listing
    documents = db.query(Document).order_by(Document.uploaded_at.desc()).all()
    return [DocumentResponse(**doc.to_dict()) for doc in documents]


@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload and process a document through the AI pipeline."""
    # Read file content
    file_content = await file.read()
    file_size = len(file_content)
    
    # Save to storage
    storage_path, storage_url = await save_uploaded_file(file_content, file.filename)
    
    # Create document record
    doc = Document(
        id=uuid.uuid4(),
        name=file.filename,
        file_type=file.content_type,
        file_size=file_size,
        storage_path=storage_path,
        storage_url=storage_url,
        status='SCANNING',
        uploaded_by=current_user.id,
        uploaded_by_email=current_user.email
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    
    # Extract text from document
    doc.status = 'SANITIZING'
    db.commit()
    
    original_text = extract_text_from_file(file_content, file.content_type or '', file.filename or '')
    doc.original_text = original_text
    db.commit()
    
    # Call Sanitizer Agent
    sanitizer_result = await n8n_service.call_sanitizer(
        text=original_text,
        file_id=str(doc.id),
        file_name=file.filename
    )
    
    # Save sanitizer AI decision
    sanitizer_decision = AIDecision(
        document_id=str(doc.id),
        document_name=file.filename,
        agent_type='SANITIZER',
        decision=sanitizer_result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(sanitizer_decision)
    db.commit()
    
    # Update document with sanitized text
    sanitized_text = sanitizer_result.get('sanitizedText', original_text)
    doc.sanitized_text = sanitized_text
    doc.sanitized = sanitizer_result.get('piiCount', 0) > 0
    
    # Call Classifier Agent
    doc.status = 'CLASSIFYING'
    db.commit()
    
    classifier_result = await n8n_service.call_classifier(
        sanitized_text=sanitized_text,
        file_id=str(doc.id),
        file_name=file.filename
    )
    
    # Save classifier AI decision
    classifier_decision = AIDecision(
        document_id=str(doc.id),
        document_name=file.filename,
        agent_type='CLASSIFIER',
        decision=classifier_result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(classifier_decision)
    db.commit()
    
    # Update document with classification
    doc.security_level = classifier_result.get('securityLevel', 3)
    doc.classification = classifier_result.get('documentType', 'OTHER')
    doc.department = classifier_result.get('department', None)
    doc.summary = classifier_result.get('summary', [])
    doc.keywords = classifier_result.get('sensitiveKeywords', [])
    doc.ai_classification = classifier_result
    doc.status = 'READY'
    db.commit()
    db.refresh(doc)
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='UPLOAD',
        resource_type='DOCUMENT',
        resource_id=str(doc.id),
        resource_name=file.filename,
        details={
            'fileSize': file_size,
            'securityLevel': doc.security_level,
            'classification': doc.classification,
            'piiFound': sanitizer_result.get('piiCount', 0)
        }
    )
    db.add(activity)
    db.commit()
    
    # Agent 7: Audit & Compliance - Log document upload
    await n8n_service.call_audit_compliance(
        event_type="DOCUMENT_UPLOAD",
        user_id=str(current_user.id),
        user_role=current_user.role,
        resource_id=str(doc.id),
        resource_type="DOCUMENT",
        action="UPLOAD",
        outcome="SUCCESS",
        details={
            "fileName": file.filename,
            "securityLevel": doc.security_level,
            "classification": doc.classification,
            "piiDetected": sanitizer_result.get('piiCount', 0) > 0
        }
    )
    
    return DocumentResponse(**doc.to_dict())


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get document details."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Check access
    if current_user.role != 'DIRECTOR' and doc.security_level > current_user.clearance_level:
        if doc.uploaded_by != current_user.id:
            raise HTTPException(status_code=403, detail="Insufficient clearance level")
    
    return DocumentResponse(**doc.to_dict())


@router.delete("/{document_id}")
async def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a document."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Only uploader or director can delete
    if doc.uploaded_by != current_user.id and current_user.role != 'DIRECTOR':
        raise HTTPException(status_code=403, detail="Not authorized to delete this document")
    
    # Delete file from storage
    if doc.storage_path:
        await delete_file(doc.storage_path)
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='DELETE',
        resource_type='DOCUMENT',
        resource_id=str(doc.id),
        resource_name=doc.name
    )
    db.add(activity)
    
    # Agent 7: Audit & Compliance - Log document deletion
    await n8n_service.call_audit_compliance(
        event_type="DOCUMENT_DELETED",
        user_id=str(current_user.id),
        user_role=current_user.role,
        resource_id=str(doc.id),
        resource_type="DOCUMENT",
        action="DELETE",
        outcome="SUCCESS",
        details={
            "fileName": doc.name,
            "securityLevel": doc.security_level,
            "deletedBy": current_user.email
        }
    )
    
    # Delete document
    db.delete(doc)
    db.commit()
    
    return {"message": "Document deleted successfully"}


@router.get("/{document_id}/content", response_model=DocumentContentResponse)
async def get_document_content(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get document content with role-based redaction and Adaptive Permission Agent evaluation."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # ============== AGENT 6: Adaptive Permission Evaluation ==============
    # Get user context for adaptive permission evaluation
    recent_activities = db.query(ActivityLog).filter(
        ActivityLog.user_id == current_user.id
    ).order_by(ActivityLog.timestamp.desc()).limit(20).all()
    
    context = {
        "recentActivityCount": len(recent_activities),
        "userRiskScore": current_user.risk_score,
        "userViolationCount": current_user.violation_count,
        "userFlagged": current_user.flagged,
        "timeOfDay": datetime.utcnow().hour,
        "dayOfWeek": datetime.utcnow().weekday(),
        "documentType": doc.classification,
        "documentDepartment": doc.department
    }
    
    # Call Adaptive Permission Agent for access evaluation
    adaptive_result = await n8n_service.call_adaptive_permission(
        user_id=str(current_user.id),
        user_role=current_user.role,
        user_clearance=current_user.clearance_level,
        resource_id=str(doc.id),
        resource_type="DOCUMENT",
        resource_level=doc.security_level,
        action="VIEW",
        context=context
    )
    
    # Log Adaptive Permission AI decision
    adaptive_decision = AIDecision(
        document_id=str(doc.id),
        document_name=doc.name,
        agent_type='ADAPTIVE_PERMISSION',
        decision=adaptive_result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(adaptive_decision)
    db.commit()
    
    # Check if adaptive permission explicitly denies access
    access_decision = adaptive_result.get('accessDecision', 'GRANT')
    if access_decision == 'DENY' and current_user.role != 'DIRECTOR':
        # Log denied access via Agent 7
        await n8n_service.call_audit_compliance(
            event_type="ACCESS_DENIED",
            user_id=str(current_user.id),
            user_role=current_user.role,
            resource_id=str(doc.id),
            resource_type="DOCUMENT",
            action="VIEW",
            outcome="DENIED",
            details={"reason": adaptive_result.get('reasoning', 'Adaptive permission denied'), "confidence": adaptive_result.get('confidence', 0)}
        )
        raise HTTPException(
            status_code=403,
            detail=f"Access denied by Adaptive Permission Agent: {adaptive_result.get('reasoning', 'Risk factors detected')}"
        )
    
    # Check for active emergency access
    active_access = db.query(EmergencyAccess).filter(
        EmergencyAccess.document_id == doc.id,
        EmergencyAccess.user_id == current_user.id,
        EmergencyAccess.expires_at > datetime.utcnow()
    ).first()
    
    if active_access:
        # User has emergency access
        if active_access.access_type == 'full':
            # Log view activity
            activity = ActivityLog(
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role,
                action='VIEW',
                resource_type='DOCUMENT',
                resource_id=str(doc.id),
                resource_name=doc.name,
                details={'accessLevel': 'FULL', 'accessType': 'emergency'}
            )
            db.add(activity)
            db.commit()
            
            return DocumentContentResponse(
                id=str(doc.id),
                name=doc.name,
                content=doc.sanitized_text or doc.original_text or '',
                accessLevel='FULL',
                accessDescription='Emergency full access granted',
                totalRedactions=0,
                originalFileType=doc.file_type,
                expiresAt=f"{active_access.expires_at.isoformat()}Z" if active_access.expires_at else None
            )
        else:
            # Log view activity for redacted access
            activity = ActivityLog(
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role,
                action='VIEW',
                resource_type='DOCUMENT',
                resource_id=str(doc.id),
                resource_name=doc.name,
                details={'accessLevel': 'REDACTED', 'accessType': 'emergency'}
            )
            db.add(activity)
            db.commit()
            
            return DocumentContentResponse(
                id=str(doc.id),
                name=doc.name,
                content=active_access.redacted_content or '',
                accessLevel='REDACTED',
                accessDescription=f'Emergency redacted access granted. Expires: {active_access.expires_at.strftime("%Y-%m-%d %H:%M:%S UTC") if active_access.expires_at else "N/A"}',
                totalRedactions=0,
                originalFileType='application/pdf',  # Redacted is always PDF
                expiresAt=f"{active_access.expires_at.isoformat()}Z" if active_access.expires_at else None
            )
    
    # Check regular access
    if current_user.clearance_level >= doc.security_level:
        # Full access - log activity
        activity = ActivityLog(
            user_id=current_user.id,
            user_email=current_user.email,
            user_role=current_user.role,
            action='VIEW',
            resource_type='DOCUMENT',
            resource_id=str(doc.id),
            resource_name=doc.name,
            details={
                'accessLevel': 'FULL', 
                'accessType': 'clearance',
                'adaptiveDecision': access_decision,
                'adaptiveConfidence': adaptive_result.get('confidence', 0)
            }
        )
        db.add(activity)
        db.commit()
        
        # Log successful access via Agent 7 (Audit)
        await n8n_service.call_audit_compliance(
            event_type="DOCUMENT_ACCESS",
            user_id=str(current_user.id),
            user_role=current_user.role,
            resource_id=str(doc.id),
            resource_type="DOCUMENT",
            action="VIEW",
            outcome="GRANTED",
            details={"accessLevel": "FULL", "adaptiveDecision": access_decision}
        )
        
        return DocumentContentResponse(
            id=str(doc.id),
            name=doc.name,
            content=doc.sanitized_text or doc.original_text or '',
            accessLevel='FULL',
            accessDescription='Full access based on clearance level',
            totalRedactions=0,
            originalFileType=doc.file_type
        )
    
    # User doesn't have access - call Redactor Agent for partial view
    content = doc.sanitized_text or doc.original_text or ''
    
    redactor_result = await n8n_service.call_redactor(
        content=content,
        user_clearance=current_user.clearance_level,
        user_role=current_user.role,
        document_clearance=doc.security_level,
        document_type=doc.classification or 'OTHER',
        file_id=str(doc.id),
        file_name=doc.name
    )
    
    if not redactor_result.get('accessGranted', False):
        raise HTTPException(
            status_code=403,
            detail=f"Access denied. Requires Level {doc.security_level} clearance."
        )
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='VIEW',
        resource_type='DOCUMENT',
        resource_id=str(doc.id),
        resource_name=doc.name,
        details={
            'accessLevel': redactor_result.get('accessLevel'),
            'redactions': redactor_result.get('totalRedactions', 0)
        }
    )
    db.add(activity)
    db.commit()
    
    return DocumentContentResponse(
        id=str(doc.id),
        name=doc.name,
        content=redactor_result.get('content', ''),
        accessLevel=redactor_result.get('accessLevel', 'DENIED'),
        accessDescription=redactor_result.get('accessDescription'),
        redactedSections=redactor_result.get('redactedSections', []),
        totalRedactions=redactor_result.get('totalRedactions', 0),
        originalFileType=doc.file_type
    )


@router.get("/{document_id}/download")
async def download_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download the original document file."""
    import logging
    logger = logging.getLogger(__name__)
    
    doc = db.query(Document).filter(Document.id == document_id).first()
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    logger.info(f"Download request for doc {document_id} by user {current_user.email}")
    logger.info(f"Document storage_path: {doc.storage_path}")
    
    # Check for active emergency access
    active_access = db.query(EmergencyAccess).filter(
        EmergencyAccess.document_id == doc.id,
        EmergencyAccess.user_id == current_user.id,
        EmergencyAccess.expires_at > datetime.utcnow()
    ).first()
    
    has_access = False
    
    # Check access rights
    access_level = 'DENIED'
    
    if current_user.role == 'DIRECTOR':
        access_level = 'FULL'
    elif current_user.clearance_level >= doc.security_level:
        access_level = 'FULL'
    elif doc.uploaded_by == current_user.id:
        access_level = 'FULL'
    elif active_access:
        access_level = active_access.access_type.upper() # 'FULL' or 'REDACTED'
    
    if access_level == 'DENIED':
        raise HTTPException(
            status_code=403,
            detail=f"Insufficient clearance. Requires Level {doc.security_level}."
        )
    
    # Handle Redacted Access -> Generate PDF
    if access_level == 'REDACTED':
        if not active_access:
             # Should not happen since we checked active_access above for REDACTED
             raise HTTPException(status_code=403, detail="Redacted access requires active grant")
             
        # Use content from grant (pre-redacted) or call redactor on the fly?
        # Grant has redacted_content.
        content = active_access.redacted_content or "No content available."
        
        pdf_buffer = generate_redacted_pdf(
            content=content,
            document_name=doc.name,
            user_email=current_user.email,
            expiry=active_access.expires_at
        )
        
        return StreamingResponse(
            pdf_buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="REDACTED_{doc.name}.pdf"'}
        )

    # Handle Full Access
    if not doc.storage_path or not os.path.exists(doc.storage_path):
        raise HTTPException(status_code=404, detail="File not found on server")
    
    # Agent 6: Adaptive Permission - Evaluate download request
    download_context = {
        "userRiskScore": current_user.risk_score,
        "userViolationCount": current_user.violation_count,
        "userFlagged": current_user.flagged,
        "timeOfDay": datetime.utcnow().hour,
        "dayOfWeek": datetime.utcnow().weekday(),
        "actionType": "DOWNLOAD",
        "documentSecurityLevel": doc.security_level
    }
    
    adaptive_download = await n8n_service.call_adaptive_permission(
        user_id=str(current_user.id),
        user_role=current_user.role,
        user_clearance=current_user.clearance_level,
        resource_id=str(doc.id),
        resource_type="DOCUMENT",
        resource_level=doc.security_level,
        action="DOWNLOAD",
        context=download_context
    )
    
    # Log Adaptive Permission decision for download
    adaptive_dl_decision = AIDecision(
        document_id=str(doc.id),
        document_name=doc.name,
        agent_type='ADAPTIVE_PERMISSION',
        decision=adaptive_download,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(adaptive_dl_decision)
    db.commit()
    
    # Check if download is allowed
    if adaptive_download.get('accessDecision') == 'DENY' and current_user.role != 'DIRECTOR':
        # Agent 7: Log denied download
        await n8n_service.call_audit_compliance(
            event_type="DOWNLOAD_DENIED",
            user_id=str(current_user.id),
            user_role=current_user.role,
            resource_id=str(doc.id),
            resource_type="DOCUMENT",
            action="DOWNLOAD",
            outcome="DENIED",
            details={"reason": adaptive_download.get('reasoning', 'Risk factors detected')}
        )
        raise HTTPException(
            status_code=403,
            detail=f"Download denied by Adaptive Permission Agent: {adaptive_download.get('reasoning', 'Risk factors detected')}"
        )
    
    # Log download activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='DOWNLOAD',
        resource_type='DOCUMENT',
        resource_id=str(doc.id),
        resource_name=doc.name,
        details={
            'accessLevel': access_level,
            'adaptiveDecision': adaptive_download.get('accessDecision'),
            'adaptiveConfidence': adaptive_download.get('confidence', 0)
        }
    )
    db.add(activity)
    db.commit()
    
    # Agent 7: Audit & Compliance - Log successful download
    await n8n_service.call_audit_compliance(
        event_type="DOCUMENT_DOWNLOAD",
        user_id=str(current_user.id),
        user_role=current_user.role,
        resource_id=str(doc.id),
        resource_type="DOCUMENT",
        action="DOWNLOAD",
        outcome="SUCCESS",
        details={
            "fileName": doc.name,
            "securityLevel": doc.security_level,
            "accessLevel": access_level,
            "adaptiveDecision": adaptive_download.get('accessDecision')
        }
    )
    
    # Log file info before sending
    file_size = os.path.getsize(doc.storage_path)
    logger.info(f"Serving file: {doc.storage_path}, size: {file_size} bytes, type: {doc.file_type}")
    
    # Read file and return as response
    with open(doc.storage_path, 'rb') as f:
        file_content = f.read()
    
    logger.info(f"Read {len(file_content)} bytes from file")
    
    return StreamingResponse(
        iter([file_content]),
        media_type=doc.file_type or 'application/octet-stream',
        headers={
            "Content-Disposition": f'attachment; filename="{doc.name}"',
            "Content-Length": str(file_size),
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0"
        }
    )

