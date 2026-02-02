from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import List
from datetime import datetime, timedelta

from core.database import get_db
from core.security import get_current_user
from core.permissions import can_view_all_activity
from models.user import User
from models.document import Document
from models.activity_log import ActivityLog
from models.ai_decision import AIDecision
from models.emergency_access import EmergencyAccess
from models.escalation import EscalationRequest
from schemas.common import ActivityLogResponse, StatsResponse

router = APIRouter(prefix="/api/activity", tags=["Activity"])


@router.get("", response_model=List[ActivityLogResponse])
async def list_activity(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List activity logs."""
    query = db.query(ActivityLog)
    
    # Role-based filtering
    if not can_view_all_activity(current_user.role):
        query = query.filter(ActivityLog.user_id == current_user.id)
    
    activities = query.order_by(desc(ActivityLog.timestamp)).limit(100).all()
    
    return [ActivityLogResponse(**a.to_dict()) for a in activities]


@router.get("/stats", response_model=StatsResponse)
async def get_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get dashboard statistics."""
    if current_user.role not in ['DIRECTOR', 'SUPERVISOR']:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    now = datetime.utcnow()
    last_24h = now - timedelta(hours=24)
    last_7d = now - timedelta(days=7)
    
    # Total documents
    total_documents = db.query(Document).count()
    
    # Active users (not suspended)
    active_users = db.query(User).filter(User.suspended == False).count()
    
    # Security alerts (overrides, denials, flags, suspensions)
    security_alerts = db.query(ActivityLog).filter(
        ActivityLog.action.in_(['OVERRIDE', 'EMERGENCY_DENIED', 'USER_FLAGGED', 'USER_SUSPENDED']),
        ActivityLog.timestamp > last_7d
    ).count()
    
    # Access requests
    access_requests = db.query(EmergencyAccess).count()
    
    # AI classifications
    ai_classifications = db.query(AIDecision).filter(
        AIDecision.agent_type == 'CLASSIFIER'
    ).count()
    
    # Violation stats by severity
    violations_low = db.query(ActivityLog).filter(
        ActivityLog.severity == 'LOW',
        ActivityLog.action == 'EMERGENCY_DENIED'
    ).count()
    
    violations_medium = db.query(ActivityLog).filter(
        ActivityLog.severity == 'MEDIUM',
        ActivityLog.action == 'EMERGENCY_DENIED'
    ).count()
    
    violations_high = db.query(ActivityLog).filter(
        ActivityLog.severity == 'HIGH',
        ActivityLog.action == 'EMERGENCY_DENIED'
    ).count()
    
    violations_critical = db.query(ActivityLog).filter(
        ActivityLog.severity == 'CRITICAL',
        ActivityLog.action == 'EMERGENCY_DENIED'
    ).count()
    
    total_violations = violations_low + violations_medium + violations_high + violations_critical
    
    # Flagged users
    flagged_users = db.query(User).filter(User.flagged == True).count()
    
    # High-risk users (risk_score >= 50)
    high_risk_users = db.query(User).filter(User.risk_score >= 50).count()
    
    # Pending escalations
    pending_escalations = db.query(EscalationRequest).filter(
        EscalationRequest.status == 'PENDING'
    ).count()
    
    # Calculate system health (simple heuristic)
    health_deductions = 0
    if flagged_users > 0:
        health_deductions += min(10, flagged_users * 2)
    if high_risk_users > 0:
        health_deductions += min(10, high_risk_users * 3)
    if pending_escalations > 5:
        health_deductions += 5
    if violations_critical > 0:
        health_deductions += min(15, violations_critical * 5)
    
    system_health = max(0, 100 - health_deductions)
    
    return StatsResponse(
        totalDocuments=total_documents,
        activeUsers=active_users,
        securityAlerts=security_alerts,
        accessRequests=access_requests,
        aiClassifications=ai_classifications,
        systemHealth=system_health,
        totalViolations=total_violations,
        violationsByLow=violations_low,
        violationsByMedium=violations_medium,
        violationsByHigh=violations_high,
        violationsByCritical=violations_critical,
        flaggedUsers=flagged_users,
        highRiskUsers=high_risk_users,
        pendingEscalations=pending_escalations
    )
