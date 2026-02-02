"""
AI Agents API - Exposes all 8 Agentic AI capabilities for the RBAC system.
Competition: THIRAN 2026 AI AGENTATHON - AIAG 08
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timedelta
from typing import Optional, List
from pydantic import BaseModel

from core.database import get_db
from core.security import get_current_user
from models.user import User
from models.document import Document
from models.activity_log import ActivityLog
from models.ai_decision import AIDecision
from services.n8n_agents import n8n_service

router = APIRouter(prefix="/api/agents", tags=["AI Agents"])


# ============== Request/Response Models ==============

class AdaptiveAccessRequest(BaseModel):
    resource_id: str
    resource_type: str = "DOCUMENT"
    action: str = "VIEW"
    context: Optional[dict] = None


class AuditAnalysisRequest(BaseModel):
    time_range_days: int = 7
    user_id: Optional[str] = None
    include_insights: bool = True


class OptimizationRequest(BaseModel):
    analysis_type: str = "FULL"  # FULL, ROLE_ANALYSIS, PERMISSION_ANALYSIS, POLICY_ANALYSIS
    role: Optional[str] = None
    time_range_days: int = 30


class AgentStatusResponse(BaseModel):
    agent: str
    status: str
    description: str
    lastUsed: Optional[str] = None
    totalCalls: int = 0


# ============== Real-time Stats Endpoint ==============

@router.get("/realtime-stats")
async def get_realtime_agent_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get real-time agent statistics for dashboard widgets."""
    
    # Get today's stats
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    last_hour = datetime.utcnow() - timedelta(hours=1)
    last_24h = datetime.utcnow() - timedelta(hours=24)
    
    # AI decisions today
    decisions_today = db.query(AIDecision).filter(AIDecision.timestamp >= today).count()
    decisions_last_hour = db.query(AIDecision).filter(AIDecision.timestamp >= last_hour).count()
    
    # Decisions by agent type today
    agent_decisions = db.query(
        AIDecision.agent_type,
        func.count(AIDecision.id).label('count')
    ).filter(AIDecision.timestamp >= today).group_by(AIDecision.agent_type).all()
    
    agent_activity = {r.agent_type: r.count for r in agent_decisions}
    
    # Recent threat detections (Sentinel)
    sentinel_decisions = db.query(AIDecision).filter(
        AIDecision.agent_type == 'SENTINEL',
        AIDecision.timestamp >= last_24h
    ).order_by(AIDecision.timestamp.desc()).limit(5).all()
    
    recent_threats = []
    for d in sentinel_decisions:
        threat_level = d.decision.get('threatLevel', 'UNKNOWN') if d.decision else 'UNKNOWN'
        recent_threats.append({
            "id": str(d.id),
            "userId": str(d.user_id) if d.user_id else None,
            "userEmail": d.user_email,
            "threatLevel": threat_level,
            "timestamp": d.timestamp.isoformat() if d.timestamp else None
        })
    
    # Recent adaptive permission decisions
    adaptive_decisions = db.query(AIDecision).filter(
        AIDecision.agent_type == 'ADAPTIVE_PERMISSION',
        AIDecision.timestamp >= last_24h
    ).order_by(AIDecision.timestamp.desc()).limit(10).all()
    
    recent_permissions = []
    for d in adaptive_decisions:
        decision = d.decision.get('accessDecision', 'UNKNOWN') if d.decision else 'UNKNOWN'
        recent_permissions.append({
            "id": str(d.id),
            "documentName": d.document_name,
            "userEmail": d.user_email,
            "decision": decision,
            "confidence": d.decision.get('confidence', 0) if d.decision else 0,
            "timestamp": d.timestamp.isoformat() if d.timestamp else None
        })
    
    # High severity activities today
    high_severity_today = db.query(ActivityLog).filter(
        ActivityLog.timestamp >= today,
        ActivityLog.severity.in_(['HIGH', 'CRITICAL'])
    ).count()
    
    # Active users today
    active_users = db.query(func.count(func.distinct(ActivityLog.user_id))).filter(
        ActivityLog.timestamp >= today
    ).scalar()
    
    return {
        "success": True,
        "timestamp": datetime.utcnow().isoformat(),
        "stats": {
            "decisionsToday": decisions_today,
            "decisionsLastHour": decisions_last_hour,
            "highSeverityToday": high_severity_today,
            "activeUsersToday": active_users or 0
        },
        "agentActivity": agent_activity,
        "recentThreats": recent_threats,
        "recentPermissionDecisions": recent_permissions
    }


# ============== AI Decision Trail Endpoint ==============

@router.get("/decision-trail/{document_id}")
async def get_document_decision_trail(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all AI decisions made for a specific document - shows the full AI chain."""
    
    decisions = db.query(AIDecision).filter(
        AIDecision.document_id == document_id
    ).order_by(AIDecision.timestamp.asc()).all()
    
    trail = []
    for d in decisions:
        trail.append({
            "id": str(d.id),
            "agentType": d.agent_type,
            "agentName": {
                "SANITIZER": "Sanitizer Agent",
                "CLASSIFIER": "Classifier Agent", 
                "EMERGENCY_JUDGE": "Emergency Judge Agent",
                "SENTINEL": "Sentinel Agent",
                "REDACTOR": "Redactor Agent",
                "ADAPTIVE_PERMISSION": "Adaptive Permission Agent",
                "AUDIT_COMPLIANCE": "Audit & Compliance Agent",
                "LEARNING_OPTIMIZER": "Learning Optimizer Agent"
            }.get(d.agent_type, d.agent_type),
            "decision": d.decision,
            "userEmail": d.user_email,
            "userRole": d.user_role,
            "timestamp": d.timestamp.isoformat() if d.timestamp else None,
            "reviewed": d.reviewed,
            "overridden": d.overridden
        })
    
    return {
        "success": True,
        "documentId": document_id,
        "totalDecisions": len(trail),
        "trail": trail
    }


# ============== Security Center Endpoint ==============

@router.get("/security-center")
async def get_security_center_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get comprehensive security center data for the dashboard."""
    
    if current_user.role not in ['DIRECTOR', 'SUPERVISOR']:
        raise HTTPException(status_code=403, detail="Only supervisors and directors can access security center")
    
    last_24h = datetime.utcnow() - timedelta(hours=24)
    last_7d = datetime.utcnow() - timedelta(days=7)
    
    # Threat summary
    sentinel_alerts = db.query(AIDecision).filter(
        AIDecision.agent_type == 'SENTINEL',
        AIDecision.timestamp >= last_24h
    ).all()
    
    threat_summary = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for s in sentinel_alerts:
        level = s.decision.get('threatLevel', 'LOW') if s.decision else 'LOW'
        if level in threat_summary:
            threat_summary[level] += 1
    
    # User risk overview
    high_risk_users = db.query(User).filter(User.risk_score >= 50).count()
    flagged_users = db.query(User).filter(User.flagged == True).count()
    suspended_users = db.query(User).filter(User.suspended == True).count()
    
    # Recent security events
    security_events = db.query(ActivityLog).filter(
        ActivityLog.timestamp >= last_24h,
        ActivityLog.action.in_([
            'USER_SUSPENDED', 'USER_FLAGGED', 'EMERGENCY_DENIED',
            'ACCESS_DENIED', 'CLEARANCE_DENIED', 'VIOLATIONS_RESET'
        ])
    ).order_by(ActivityLog.timestamp.desc()).limit(20).all()
    
    recent_events = []
    for e in security_events:
        recent_events.append({
            "id": str(e.id),
            "action": e.action,
            "userEmail": e.user_email,
            "resourceName": e.resource_name,
            "severity": e.severity,
            "timestamp": e.timestamp.isoformat() if e.timestamp else None,
            "details": e.details
        })
    
    # Permission decisions summary
    permission_decisions = db.query(AIDecision).filter(
        AIDecision.agent_type == 'ADAPTIVE_PERMISSION',
        AIDecision.timestamp >= last_24h
    ).all()
    
    permission_summary = {"GRANT": 0, "CONDITIONAL": 0, "ESCALATE": 0, "DENY": 0}
    for p in permission_decisions:
        decision = p.decision.get('accessDecision', 'GRANT') if p.decision else 'GRANT'
        if decision in permission_summary:
            permission_summary[decision] += 1
    
    # Agent health check
    agent_activity_7d = db.query(
        AIDecision.agent_type,
        func.count(AIDecision.id).label('count'),
        func.max(AIDecision.timestamp).label('last_used')
    ).filter(AIDecision.timestamp >= last_7d).group_by(AIDecision.agent_type).all()
    
    agent_health = {}
    for a in agent_activity_7d:
        agent_health[a.agent_type] = {
            "callsLast7Days": a.count,
            "lastUsed": a.last_used.isoformat() if a.last_used else None,
            "status": "ACTIVE" if a.count > 0 else "IDLE"
        }
    
    return {
        "success": True,
        "timestamp": datetime.utcnow().isoformat(),
        "threatSummary": threat_summary,
        "userRiskOverview": {
            "highRiskUsers": high_risk_users,
            "flaggedUsers": flagged_users,
            "suspendedUsers": suspended_users
        },
        "permissionSummary": permission_summary,
        "recentSecurityEvents": recent_events,
        "agentHealth": agent_health
    }


# ============== Agent Status Endpoint ==============

@router.get("/status")
async def get_all_agents_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get status of all 8 AI agents - Competition showcase endpoint."""
    
    # Count AI decisions by agent type
    agent_counts = db.query(
        AIDecision.agent_type,
        func.count(AIDecision.id).label('count'),
        func.max(AIDecision.timestamp).label('last_used')
    ).group_by(AIDecision.agent_type).all()
    
    count_map = {r.agent_type: {'count': r.count, 'last_used': r.last_used} for r in agent_counts}
    
    agents = [
        {
            "id": 1,
            "name": "Sanitizer Agent",
            "code": "SANITIZER",
            "description": "PII detection and automatic redaction for data protection",
            "role": "Data Protection",
            "status": "ACTIVE",
            "totalCalls": count_map.get('SANITIZER', {}).get('count', 0),
            "lastUsed": count_map.get('SANITIZER', {}).get('last_used', None),
            "competitionRole": "Supports Audit & Compliance"
        },
        {
            "id": 2,
            "name": "Classifier Agent",
            "code": "CLASSIFIER", 
            "description": "AI-powered document classification and security level assignment",
            "role": "Document Classification",
            "status": "ACTIVE",
            "totalCalls": count_map.get('CLASSIFIER', {}).get('count', 0),
            "lastUsed": count_map.get('CLASSIFIER', {}).get('last_used', None),
            "competitionRole": "Supports Access Decision"
        },
        {
            "id": 3,
            "name": "Emergency Judge Agent",
            "code": "EMERGENCY_JUDGE",
            "description": "Break-glass protocol evaluation for emergency access requests",
            "role": "Access Decision Agent",
            "status": "ACTIVE",
            "totalCalls": count_map.get('EMERGENCY_JUDGE', {}).get('count', 0),
            "lastUsed": count_map.get('EMERGENCY_JUDGE', {}).get('last_used', None),
            "competitionRole": "★ Access Decision Agent (Competition Required)"
        },
        {
            "id": 4,
            "name": "Sentinel Agent",
            "code": "SENTINEL",
            "description": "Real-time behavioral threat profiling and anomaly detection",
            "role": "Behavior & Anomaly Detection Agent",
            "status": "ACTIVE",
            "totalCalls": count_map.get('SENTINEL', {}).get('count', 0),
            "lastUsed": count_map.get('SENTINEL', {}).get('last_used', None),
            "competitionRole": "★ Behavior & Anomaly Detection Agent (Competition Required)"
        },
        {
            "id": 5,
            "name": "Redactor Agent",
            "code": "REDACTOR",
            "description": "Role-adaptive content redaction based on clearance levels",
            "role": "Content Protection",
            "status": "ACTIVE",
            "totalCalls": count_map.get('REDACTOR', {}).get('count', 0),
            "lastUsed": count_map.get('REDACTOR', {}).get('last_used', None),
            "competitionRole": "Supports Access Decision"
        },
        {
            "id": 6,
            "name": "Adaptive Permission Agent",
            "code": "ADAPTIVE_PERMISSION",
            "description": "Dynamic permission adjustment based on context, time, and behavior",
            "role": "Adaptive Permission Agent",
            "status": "ACTIVE",
            "totalCalls": count_map.get('ADAPTIVE_PERMISSION', {}).get('count', 0),
            "lastUsed": count_map.get('ADAPTIVE_PERMISSION', {}).get('last_used', None),
            "competitionRole": "★ Adaptive Permission Agent (Competition Required)"
        },
        {
            "id": 7,
            "name": "Audit & Compliance Agent",
            "code": "AUDIT_COMPLIANCE",
            "description": "Comprehensive logging, compliance checking, and actionable insights",
            "role": "Audit & Compliance Agent",
            "status": "ACTIVE",
            "totalCalls": count_map.get('AUDIT_COMPLIANCE', {}).get('count', 0),
            "lastUsed": count_map.get('AUDIT_COMPLIANCE', {}).get('last_used', None),
            "competitionRole": "★ Audit & Compliance Agent (Competition Required)"
        },
        {
            "id": 8,
            "name": "Learning & Optimizer Agent",
            "code": "LEARNING_OPTIMIZER",
            "description": "ML-driven permission optimization and policy recommendations",
            "role": "Learning & Optimization Agent",
            "status": "ACTIVE",
            "totalCalls": count_map.get('LEARNING_OPTIMIZER', {}).get('count', 0),
            "lastUsed": count_map.get('LEARNING_OPTIMIZER', {}).get('last_used', None),
            "competitionRole": "★ Learning & Optimization Agent (Competition Required)"
        }
    ]
    
    return {
        "success": True,
        "totalAgents": 8,
        "competitionRequiredAgents": 5,
        "agents": agents,
        "competition": {
            "name": "THIRAN 2026 AI AGENTATHON",
            "code": "AIAG 08",
            "title": "Agentic AI-Enabled User Restriction & Dynamic RBAC System"
        }
    }


# ============== Agent 6: Adaptive Permission ==============

@router.post("/adaptive-permission/evaluate")
async def evaluate_adaptive_permission(
    request: AdaptiveAccessRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Agent 6: Adaptive Permission Agent
    Evaluates access requests with dynamic, context-aware permission adjustment.
    """
    
    # Get resource details
    doc = None
    resource_level = 1
    if request.resource_type == "DOCUMENT":
        doc = db.query(Document).filter(Document.id == request.resource_id).first()
        if doc:
            resource_level = doc.security_level
    
    # Get user's recent activity for context
    recent_activities = db.query(ActivityLog).filter(
        ActivityLog.user_id == current_user.id
    ).order_by(ActivityLog.timestamp.desc()).limit(20).all()
    
    # Build context
    context = request.context or {}
    context.update({
        "recentActivityCount": len(recent_activities),
        "userRiskScore": current_user.risk_score,
        "userViolationCount": current_user.violation_count,
        "userFlagged": current_user.flagged,
        "timeOfDay": datetime.utcnow().hour,
        "dayOfWeek": datetime.utcnow().weekday()
    })
    
    # Call Adaptive Permission Agent
    result = await n8n_service.call_adaptive_permission(
        user_id=str(current_user.id),
        user_role=current_user.role,
        user_clearance=current_user.clearance_level,
        resource_id=request.resource_id,
        resource_type=request.resource_type,
        resource_level=resource_level,
        action=request.action,
        context=context
    )
    
    # Log AI Decision
    ai_decision = AIDecision(
        document_id=request.resource_id if doc else None,
        document_name=doc.name if doc else request.resource_id,
        agent_type='ADAPTIVE_PERMISSION',
        decision=result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(ai_decision)
    db.commit()
    
    return {
        "success": True,
        "agent": "Adaptive Permission Agent",
        "userId": str(current_user.id),
        "resourceId": request.resource_id,
        "evaluation": result
    }


# ============== Agent 7: Audit & Compliance ==============

@router.post("/audit/analyze")
async def analyze_audit_compliance(
    request: AuditAnalysisRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Agent 7: Audit & Compliance Agent
    Analyzes activity logs and provides compliance insights.
    """
    
    if current_user.role not in ['DIRECTOR', 'SUPERVISOR']:
        raise HTTPException(status_code=403, detail="Only supervisors and directors can access audit analysis")
    
    # Get activity logs for analysis
    start_date = datetime.utcnow() - timedelta(days=request.time_range_days)
    
    query = db.query(ActivityLog).filter(ActivityLog.timestamp >= start_date)
    if request.user_id:
        query = query.filter(ActivityLog.user_id == request.user_id)
    
    activities = query.order_by(ActivityLog.timestamp.desc()).limit(500).all()
    
    # Convert to dict for agent
    activity_data = [
        {
            "userId": str(a.user_id),
            "userEmail": a.user_email,
            "userRole": a.user_role,
            "action": a.action,
            "resourceType": a.resource_type,
            "resourceId": a.resource_id,
            "resourceName": a.resource_name,
            "severity": a.severity,
            "timestamp": a.timestamp.isoformat() if a.timestamp else None,
            "details": a.details
        }
        for a in activities
    ]
    
    # Call Audit Compliance Agent
    result = await n8n_service.call_audit_compliance(
        event_type="AUDIT_ANALYSIS",
        user_id=str(current_user.id),
        user_role=current_user.role,
        action="ANALYZE",
        outcome="REQUESTED",
        details={
            "timeRangeDays": request.time_range_days,
            "activityCount": len(activity_data),
            "activities": activity_data[:100]  # Send first 100 for analysis
        },
        request_analysis=request.include_insights
    )
    
    # Log AI Decision
    ai_decision = AIDecision(
        document_id=None,
        document_name="Audit Analysis",
        agent_type='AUDIT_COMPLIANCE',
        decision=result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(ai_decision)
    db.commit()
    
    return {
        "success": True,
        "agent": "Audit & Compliance Agent",
        "timeRange": f"{request.time_range_days} days",
        "activitiesAnalyzed": len(activity_data),
        "analysis": result
    }


@router.get("/audit/compliance-report")
async def get_compliance_report(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get compliance report with key metrics and insights."""
    
    if current_user.role not in ['DIRECTOR', 'SUPERVISOR']:
        raise HTTPException(status_code=403, detail="Only supervisors and directors can access compliance reports")
    
    # Calculate metrics
    last_7_days = datetime.utcnow() - timedelta(days=7)
    last_30_days = datetime.utcnow() - timedelta(days=30)
    
    # Activity counts
    total_activities_7d = db.query(ActivityLog).filter(ActivityLog.timestamp >= last_7_days).count()
    total_activities_30d = db.query(ActivityLog).filter(ActivityLog.timestamp >= last_30_days).count()
    
    # Access denials
    denied_7d = db.query(ActivityLog).filter(
        ActivityLog.timestamp >= last_7_days,
        ActivityLog.action.in_(['ACCESS_DENIED', 'CLEARANCE_DENIED', 'EMERGENCY_DENIED'])
    ).count()
    
    # High severity events
    high_severity_7d = db.query(ActivityLog).filter(
        ActivityLog.timestamp >= last_7_days,
        ActivityLog.severity.in_(['HIGH', 'CRITICAL'])
    ).count()
    
    # Flagged users
    flagged_users = db.query(User).filter(User.flagged == True).count()
    suspended_users = db.query(User).filter(User.suspended == True).count()
    
    # AI decisions
    ai_decisions_7d = db.query(AIDecision).filter(AIDecision.timestamp >= last_7_days).count()
    
    return {
        "success": True,
        "reportDate": datetime.utcnow().isoformat(),
        "metrics": {
            "activitiesLast7Days": total_activities_7d,
            "activitiesLast30Days": total_activities_30d,
            "accessDenialsLast7Days": denied_7d,
            "highSeverityEventsLast7Days": high_severity_7d,
            "flaggedUsers": flagged_users,
            "suspendedUsers": suspended_users,
            "aiDecisionsLast7Days": ai_decisions_7d
        },
        "complianceScore": max(0, 100 - (denied_7d * 2) - (high_severity_7d * 3) - (flagged_users * 5)),
        "riskLevel": "LOW" if high_severity_7d < 5 else "MEDIUM" if high_severity_7d < 15 else "HIGH"
    }


# ============== Agent 8: Learning & Optimizer ==============

@router.post("/optimizer/analyze")
async def analyze_optimization(
    request: OptimizationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Agent 8: Learning & Optimization Agent
    Identifies over-permissioned roles and policy improvement opportunities.
    """
    
    if current_user.role != 'DIRECTOR':
        raise HTTPException(status_code=403, detail="Only directors can access optimization analysis")
    
    # Gather data for analysis
    users = db.query(User).all()
    
    # Build user data for analysis
    user_data = []
    for user in users:
        # Get user's activity count
        activity_count = db.query(ActivityLog).filter(
            ActivityLog.user_id == user.id
        ).count()
        
        # Get denied access count
        denied_count = db.query(ActivityLog).filter(
            ActivityLog.user_id == user.id,
            ActivityLog.action.in_(['ACCESS_DENIED', 'CLEARANCE_DENIED'])
        ).count()
        
        user_data.append({
            "userId": str(user.id),
            "email": user.email,
            "role": user.role,
            "clearanceLevel": user.clearance_level,
            "activityCount": activity_count,
            "deniedCount": denied_count,
            "riskScore": user.risk_score,
            "violationCount": user.violation_count,
            "flagged": user.flagged,
            "suspended": user.suspended
        })
    
    # Call Learning Optimizer Agent
    result = await n8n_service.call_learning_optimizer(
        analysis_type=request.analysis_type,
        role=request.role,
        time_range_days=request.time_range_days,
        include_recommendations=True
    )
    
    # Enhance with local analysis
    result['localAnalysis'] = {
        "totalUsers": len(users),
        "usersByRole": {},
        "potentialOverPermissioned": [],
        "potentialUnderPermissioned": []
    }
    
    # Analyze by role
    role_counts = {}
    for u in user_data:
        role = u['role']
        if role not in role_counts:
            role_counts[role] = {"count": 0, "avgActivity": 0, "totalActivity": 0, "avgRisk": 0, "totalRisk": 0}
        role_counts[role]["count"] += 1
        role_counts[role]["totalActivity"] += u['activityCount']
        role_counts[role]["totalRisk"] += u['riskScore']
    
    for role, data in role_counts.items():
        data["avgActivity"] = round(data["totalActivity"] / data["count"], 2) if data["count"] > 0 else 0
        data["avgRisk"] = round(data["totalRisk"] / data["count"], 2) if data["count"] > 0 else 0
    
    result['localAnalysis']['usersByRole'] = role_counts
    
    # Find potentially over/under permissioned users
    for u in user_data:
        if u['clearanceLevel'] >= 4 and u['activityCount'] < 5:
            result['localAnalysis']['potentialOverPermissioned'].append({
                "email": u['email'],
                "role": u['role'],
                "clearance": u['clearanceLevel'],
                "activityCount": u['activityCount'],
                "recommendation": "Consider reducing clearance level due to low activity"
            })
        if u['deniedCount'] > 5 and u['riskScore'] < 30:
            result['localAnalysis']['potentialUnderPermissioned'].append({
                "email": u['email'],
                "role": u['role'],
                "clearance": u['clearanceLevel'],
                "deniedCount": u['deniedCount'],
                "recommendation": "Consider elevating clearance level - frequent legitimate access needs"
            })
    
    # Log AI Decision
    ai_decision = AIDecision(
        document_id=None,
        document_name="Optimization Analysis",
        agent_type='LEARNING_OPTIMIZER',
        decision=result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(ai_decision)
    db.commit()
    
    return {
        "success": True,
        "agent": "Learning & Optimization Agent",
        "analysisType": request.analysis_type,
        "timeRange": f"{request.time_range_days} days",
        "analysis": result
    }


@router.get("/optimizer/recommendations")
async def get_optimization_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get quick optimization recommendations."""
    
    if current_user.role != 'DIRECTOR':
        raise HTTPException(status_code=403, detail="Only directors can access optimization recommendations")
    
    recommendations = []
    
    # Check for inactive high-clearance users
    inactive_threshold = datetime.utcnow() - timedelta(days=30)
    inactive_high_clearance = db.query(User).filter(
        User.clearance_level >= 4,
        User.last_login_at < inactive_threshold
    ).count()
    
    if inactive_high_clearance > 0:
        recommendations.append({
            "type": "SECURITY",
            "priority": "HIGH",
            "title": "Inactive High-Clearance Users",
            "description": f"{inactive_high_clearance} users with Level 4+ clearance haven't logged in for 30+ days",
            "action": "Review and potentially downgrade clearance levels"
        })
    
    # Check for flagged users with high clearance
    flagged_high_clearance = db.query(User).filter(
        User.flagged == True,
        User.clearance_level >= 3
    ).count()
    
    if flagged_high_clearance > 0:
        recommendations.append({
            "type": "RISK",
            "priority": "CRITICAL",
            "title": "Flagged Users with High Clearance",
            "description": f"{flagged_high_clearance} flagged users still have Level 3+ clearance",
            "action": "Immediately review and consider suspension or clearance reduction"
        })
    
    # Check for users with many violations but not flagged
    violation_threshold = db.query(User).filter(
        User.violation_count >= 5,
        User.flagged == False
    ).count()
    
    if violation_threshold > 0:
        recommendations.append({
            "type": "COMPLIANCE",
            "priority": "MEDIUM",
            "title": "Unreviewed Violations",
            "description": f"{violation_threshold} users have 5+ violations but aren't flagged for review",
            "action": "Review violation patterns and consider flagging"
        })
    
    # Check role distribution
    total_users = db.query(User).count()
    director_count = db.query(User).filter(User.role == 'DIRECTOR').count()
    
    if director_count > total_users * 0.2 and total_users > 5:
        recommendations.append({
            "type": "OPTIMIZATION",
            "priority": "LOW",
            "title": "Role Distribution Imbalance",
            "description": f"Directors make up {round(director_count/total_users*100)}% of users - consider if all need this role",
            "action": "Review director role assignments"
        })
    
    return {
        "success": True,
        "totalRecommendations": len(recommendations),
        "recommendations": recommendations,
        "generatedAt": datetime.utcnow().isoformat()
    }
