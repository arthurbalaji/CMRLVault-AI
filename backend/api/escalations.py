from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta

from core.database import get_db
from core.security import get_current_user
from core.permissions import can_resolve_escalations
from models.user import User
from models.document import Document
from models.escalation import EscalationRequest
from models.emergency_access import EmergencyAccess
from models.activity_log import ActivityLog
from schemas.common import EscalationCreateRequest, EscalationResolveRequest

router = APIRouter(prefix="/api/escalations", tags=["Escalations"])


@router.post("")
async def create_escalation(
    request: EscalationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create an escalation request."""
    doc = db.query(Document).filter(Document.id == request.document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    escalation = EscalationRequest(
        document_id=doc.id,
        document_name=doc.name,
        requester_id=current_user.id,
        requester_email=current_user.email,
        requester_role=current_user.role,
        requester_clearance=current_user.clearance_level,
        justification=request.justification
    )
    db.add(escalation)
    db.commit()
    db.refresh(escalation)
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='ESCALATION_REQUEST',
        resource_type='DOCUMENT',
        resource_id=str(doc.id),
        resource_name=doc.name
    )
    db.add(activity)
    db.commit()
    
    return escalation.to_dict()


@router.get("")
async def list_escalations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List escalation requests."""
    if can_resolve_escalations(current_user.role):
        escalations = db.query(EscalationRequest).order_by(
            EscalationRequest.created_at.desc()
        ).all()
    else:
        escalations = db.query(EscalationRequest).filter(
            EscalationRequest.requester_id == current_user.id
        ).order_by(EscalationRequest.created_at.desc()).all()
    
    return [e.to_dict() for e in escalations]


@router.get("/pending")
async def get_pending_escalations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get pending escalation requests (supervisor+)."""
    if not can_resolve_escalations(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    escalations = db.query(EscalationRequest).filter(
        EscalationRequest.status == 'PENDING'
    ).order_by(EscalationRequest.created_at.desc()).all()
    
    return [e.to_dict() for e in escalations]


@router.post("/{escalation_id}/resolve")
async def resolve_escalation(
    escalation_id: str,
    request: EscalationResolveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Approve or deny an escalation request."""
    if not can_resolve_escalations(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    escalation = db.query(EscalationRequest).filter(
        EscalationRequest.id == escalation_id
    ).first()
    
    if not escalation:
        raise HTTPException(status_code=404, detail="Escalation not found")
    
    if escalation.status != 'PENDING':
        raise HTTPException(status_code=400, detail="Escalation already resolved")
    
    escalation.reviewer_id = current_user.id
    escalation.reviewer_email = current_user.email
    escalation.reviewed_at = datetime.utcnow()
    escalation.review_notes = request.notes
    
    if request.approved:
        escalation.status = 'APPROVED'
        escalation.access_type = request.access_type
        escalation.access_duration_minutes = request.duration_minutes
        
        # Create emergency access
        doc = db.query(Document).filter(Document.id == escalation.document_id).first()
        if doc:
            expires_at = datetime.utcnow() + timedelta(minutes=request.duration_minutes or 60)
            
            emergency_access = EmergencyAccess(
                document_id=doc.id,
                document_name=doc.name,
                user_id=escalation.requester_id,
                user_email=escalation.requester_email,
                access_type=request.access_type or 'redacted',
                expires_at=expires_at,
                ai_reason=f"Escalation approved by {current_user.email}",
                justification=escalation.justification
            )
            db.add(emergency_access)
        
        action = 'ESCALATION_APPROVED'
    else:
        escalation.status = 'DENIED'
        action = 'ESCALATION_DENIED'
    
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action=action,
        resource_type='ESCALATION',
        resource_id=str(escalation.id),
        resource_name=escalation.document_name,
        details={
            'requester': escalation.requester_email,
            'accessType': request.access_type,
            'durationMinutes': request.duration_minutes,
            'notes': request.notes
        }
    )
    db.add(activity)
    db.commit()
    
    return {"message": f"Escalation {escalation.status.lower()}", "escalation": escalation.to_dict()}
