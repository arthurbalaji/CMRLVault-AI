from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta

from core.database import get_db
from core.security import get_current_user
from models.user import User
from models.document import Document
from models.emergency_access import EmergencyAccess
from models.ai_decision import AIDecision
from models.activity_log import ActivityLog
from models.escalation import EscalationRequest
from schemas.common import EmergencyAccessRequest, EmergencyAccessResponse
from services.n8n_agents import n8n_service

router = APIRouter(prefix="/api/emergency", tags=["Emergency Access"])


def calculate_severity(user_clearance: int, doc_clearance: int) -> str:
    """Calculate violation severity based on clearance gap."""
    gap = doc_clearance - user_clearance
    if gap >= 3:
        return 'CRITICAL'
    elif gap >= 2:
        return 'HIGH'
    elif gap >= 1:
        return 'MEDIUM'
    return 'LOW'


def get_risk_increment(severity: str) -> int:
    """Get risk score increment based on severity."""
    increments = {'LOW': 5, 'MEDIUM': 15, 'HIGH': 30, 'CRITICAL': 50}
    return increments.get(severity, 5)


@router.post("/request", response_model=EmergencyAccessResponse)
async def request_emergency_access(
    request: EmergencyAccessRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Request emergency access to a restricted document."""
    # Check if user is suspended
    if current_user.suspended:
        raise HTTPException(
            status_code=403,
            detail=f"Account suspended: {current_user.suspension_reason or 'Contact administrator'}"
        )
    
    # Get document
    doc = db.query(Document).filter(Document.id == request.document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Validate justification (minimum 10 words)
    word_count = len(request.justification.strip().split())
    if word_count < 10:
        raise HTTPException(
            status_code=400,
            detail=f"Justification must be at least 10 words. Current: {word_count} words."
        )
    
    # Agent 6: Adaptive Permission - Pre-evaluate access request context
    recent_activities = db.query(ActivityLog).filter(
        ActivityLog.user_id == current_user.id
    ).order_by(ActivityLog.timestamp.desc()).limit(20).all()
    
    adaptive_context = {
        "recentActivityCount": len(recent_activities),
        "userRiskScore": current_user.risk_score,
        "userViolationCount": current_user.violation_count,
        "userFlagged": current_user.flagged,
        "timeOfDay": datetime.utcnow().hour,
        "dayOfWeek": datetime.utcnow().weekday(),
        "requestType": "EMERGENCY_ACCESS",
        "documentLevel": doc.security_level,
        "clearanceGap": doc.security_level - current_user.clearance_level
    }
    
    adaptive_result = await n8n_service.call_adaptive_permission(
        user_id=str(current_user.id),
        user_role=current_user.role,
        user_clearance=current_user.clearance_level,
        resource_id=str(doc.id),
        resource_type="DOCUMENT",
        resource_level=doc.security_level,
        action="EMERGENCY_ACCESS",
        context=adaptive_context
    )
    
    # Log Adaptive Permission decision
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
    
    # If Adaptive Permission strongly denies (high risk user), block emergency access
    if adaptive_result.get('accessDecision') == 'DENY' and adaptive_result.get('confidence', 0) > 80:
        # Log denial via Agent 7
        await n8n_service.call_audit_compliance(
            event_type="EMERGENCY_ACCESS_BLOCKED",
            user_id=str(current_user.id),
            user_role=current_user.role,
            resource_id=str(doc.id),
            resource_type="DOCUMENT",
            action="EMERGENCY_ACCESS",
            outcome="BLOCKED_BY_ADAPTIVE_AGENT",
            details={"reason": adaptive_result.get('reasoning', 'High risk detected')}
        )
        raise HTTPException(
            status_code=403,
            detail=f"Emergency access blocked by security policy: {adaptive_result.get('reasoning', 'High risk factors detected')}"
        )
    
    # Call Emergency Judge Agent
    judge_result = await n8n_service.call_emergency_judge(
        user_id=str(current_user.id),
        user_role=current_user.role,
        user_department=current_user.department or 'Unknown',
        document_name=doc.name,
        document_id=str(doc.id),
        document_level=doc.security_level,
        user_location=current_user.location or 'Unknown',
        justification=request.justification
    )
    
    approved = judge_result.get('approved', False)
    risk_assessment = judge_result.get('riskAssessment', {})
    
    if approved:
        # Determine access type based on clearance gap
        clearance_gap = doc.security_level - current_user.clearance_level
        access_type = 'full' if clearance_gap <= 1 else 'redacted'
        
        duration_minutes = judge_result.get('durationMinutes', 60)
        expires_at = datetime.utcnow() + timedelta(minutes=duration_minutes)
        
        redacted_content = None
        
        # If redacted access, call Redactor Agent
        if access_type == 'redacted':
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
            redacted_content = redactor_result.get('content', content)
            
            # Save Redactor AI Decision
            redactor_decision = AIDecision(
                document_id=str(doc.id),
                document_name=doc.name,
                agent_type='REDACTOR',
                decision=redactor_result,
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role
            )
            db.add(redactor_decision)
        
        # Create emergency access record
        emergency_access = EmergencyAccess(
            document_id=doc.id,
            document_name=doc.name,
            user_id=current_user.id,
            user_email=current_user.email,
            access_type=access_type,
            expires_at=expires_at,
            redacted_content=redacted_content,
            ai_reason=judge_result.get('reason'),
            justification=request.justification,
            token_id=judge_result.get('tokenId'),
            legitimacy_score=risk_assessment.get('legitimacy'),
            urgency_score=risk_assessment.get('urgency'),
            context_match_score=risk_assessment.get('contextMatch')
        )
        db.add(emergency_access)
        db.commit()
        db.refresh(emergency_access)
        
        # Save Emergency AI Decision
        emergency_decision = AIDecision(
            document_id=str(doc.id),
            document_name=doc.name,
            agent_type='EMERGENCY',
            decision={
                **judge_result,
                'accessType': access_type,
                'approved': True
            },
            user_id=current_user.id,
            user_email=current_user.email,
            user_role=current_user.role
        )
        db.add(emergency_decision)
        
        # Log activity
        activity = ActivityLog(
            user_id=current_user.id,
            user_email=current_user.email,
            user_role=current_user.role,
            action='EMERGENCY_GRANTED',
            resource_type='DOCUMENT',
            resource_id=str(doc.id),
            resource_name=doc.name,
            details={
                'accessType': access_type,
                'durationMinutes': duration_minutes,
                'legitimacyScore': risk_assessment.get('legitimacy'),
                'urgencyScore': risk_assessment.get('urgency')
            }
        )
        db.add(activity)
        db.commit()
        
        return EmergencyAccessResponse(**emergency_access.to_dict())
    
    else:
        # Access denied
        severity = calculate_severity(current_user.clearance_level, doc.security_level)
        risk_increment = get_risk_increment(severity)
        
        # Update user violations
        current_user.violation_count = (current_user.violation_count or 0) + 1
        current_user.risk_score = min(100, (current_user.risk_score or 0) + risk_increment)
        current_user.last_violation_at = datetime.utcnow()
        
        # Auto-flag or suspend based on risk score
        action_taken = None
        if current_user.risk_score >= 80:
            current_user.suspended = True
            current_user.suspension_reason = "Auto-suspended due to high risk score"
            current_user.suspended_at = datetime.utcnow()
            action_taken = 'SUSPENDED'
        elif current_user.risk_score >= 50 and not current_user.flagged:
            current_user.flagged = True
            current_user.flagged_reason = "Auto-flagged due to elevated risk score"
            current_user.flagged_at = datetime.utcnow()
            action_taken = 'FLAGGED'
        
        db.commit()
        
        # Save Emergency AI Decision (denied)
        emergency_decision = AIDecision(
            document_id=str(doc.id),
            document_name=doc.name,
            agent_type='EMERGENCY',
            decision={
                **judge_result,
                'approved': False,
                'severity': severity,
                'riskIncrement': risk_increment,
                'actionTaken': action_taken
            },
            user_id=current_user.id,
            user_email=current_user.email,
            user_role=current_user.role
        )
        db.add(emergency_decision)
        
        # Log activity
        activity = ActivityLog(
            user_id=current_user.id,
            user_email=current_user.email,
            user_role=current_user.role,
            action='EMERGENCY_DENIED',
            resource_type='DOCUMENT',
            resource_id=str(doc.id),
            resource_name=doc.name,
            details={
                'reason': judge_result.get('reason'),
                'severity': severity,
                'riskScore': current_user.risk_score,
                'violationCount': current_user.violation_count
            },
            severity=severity
        )
        db.add(activity)
        db.commit()
        
        # Trigger Sentinel for HIGH/CRITICAL or 2+ violations
        if severity in ['HIGH', 'CRITICAL'] or current_user.violation_count >= 2:
            # Fetch recent activities for Sentinel
            recent_activities = db.query(ActivityLog).filter(
                ActivityLog.user_id == current_user.id
            ).order_by(ActivityLog.timestamp.desc()).limit(50).all()
            
            activities_data = [
                {
                    'action': a.action,
                    'documentId': a.resource_id,
                    'timestamp': a.timestamp.isoformat() if a.timestamp else None,
                    'severity': a.severity,
                    'details': a.details
                }
                for a in recent_activities
            ]
            
            sentinel_result = await n8n_service.call_sentinel(
                user_id=str(current_user.id),
                user_role=current_user.role,
                activities=activities_data
            )
            
            # Save Sentinel AI Decision
            sentinel_decision = AIDecision(
                document_id=str(doc.id),
                document_name=doc.name,
                agent_type='SENTINEL',
                decision=sentinel_result,
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role
            )
            db.add(sentinel_decision)
            
            # Take action based on Sentinel recommendation
            sentinel_score = sentinel_result.get('threatScore', 0)
            recommendation = sentinel_result.get('recommendation', 'ALLOW')
            
            if sentinel_score >= 80 and recommendation == 'SUSPEND' and not current_user.suspended:
                current_user.suspended = True
                current_user.suspension_reason = f"Sentinel AI: {sentinel_result.get('reason', 'High threat detected')}"
                current_user.suspended_at = datetime.utcnow()
            elif sentinel_score >= 50 and recommendation in ['WARN', 'RESTRICT'] and not current_user.flagged:
                current_user.flagged = True
                current_user.flagged_reason = f"Sentinel AI: {sentinel_result.get('reason', 'Suspicious activity')}"
                current_user.flagged_at = datetime.utcnow()
            
            db.commit()
            
            # Log Sentinel analysis
            sentinel_log = ActivityLog(
                user_id=current_user.id,
                user_email=current_user.email,
                user_role=current_user.role,
                action='AI_ANALYSIS',
                resource_type='USER',
                resource_id=str(current_user.id),
                details={
                    'agentType': 'SENTINEL',
                    'threatLevel': sentinel_result.get('threatLevel'),
                    'threatScore': sentinel_score,
                    'recommendation': recommendation
                },
                severity=sentinel_result.get('threatLevel', 'LOW')
            )
            db.add(sentinel_log)
            db.commit()
        
        # Create escalation for flagged users with high risk
        if current_user.flagged and current_user.risk_score >= 70:
            escalation = EscalationRequest(
                document_id=doc.id,
                document_name=doc.name,
                requester_id=current_user.id,
                requester_email=current_user.email,
                requester_role=current_user.role,
                requester_clearance=current_user.clearance_level,
                justification=request.justification,
                status='PENDING'
            )
            db.add(escalation)
            db.commit()
        
        raise HTTPException(
            status_code=403,
            detail=judge_result.get('reason', 'Emergency access denied')
        )


@router.get("/active", response_model=List[EmergencyAccessResponse])
async def get_active_emergency_access(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get active emergency access grants for current user."""
    grants = db.query(EmergencyAccess).filter(
        EmergencyAccess.user_id == current_user.id,
        EmergencyAccess.expires_at > datetime.utcnow()
    ).order_by(EmergencyAccess.granted_at.desc()).all()
    
    return [EmergencyAccessResponse(**grant.to_dict()) for grant in grants]


@router.get("/grants", response_model=List[EmergencyAccessResponse])
async def list_all_grants(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all emergency access grants (admin only)."""
    if current_user.role not in ['DIRECTOR', 'SUPERVISOR']:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    grants = db.query(EmergencyAccess).order_by(
        EmergencyAccess.created_at.desc()
    ).limit(100).all()
    
    return [EmergencyAccessResponse(**grant.to_dict()) for grant in grants]
