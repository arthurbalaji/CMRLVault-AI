from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, case
from datetime import datetime, timedelta

from core.database import get_db
from core.security import get_current_user
from models.user import User
from models.activity_log import ActivityLog
from models.ai_decision import AIDecision
from models.document import Document
from services.n8n_agents import n8n_service
from services.background_monitor import background_monitor, MONITOR_INTERVAL_MINUTES

router = APIRouter(prefix="/api/sentinel", tags=["Sentinel"])


@router.get("/command-center")
async def get_command_center_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get unified command center data including:
    - Real-time stats
    - Recent activity
    - Security alerts
    - Agent status
    - Pending escalations
    """
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=7)
    
    # Get document stats
    total_docs = db.query(func.count(Document.id)).scalar() or 0
    docs_today = db.query(func.count(Document.id)).filter(
        Document.created_at >= today_start
    ).scalar() or 0
    
    # Get activity stats
    total_activities_today = db.query(func.count(ActivityLog.id)).filter(
        ActivityLog.created_at >= today_start
    ).scalar() or 0
    
    # Get user stats
    total_users = db.query(func.count(User.id)).scalar() or 0
    active_users = db.query(func.count(User.id)).filter(
        User.suspended == False,
        User.last_activity_at >= week_start
    ).scalar() or 0
    flagged_users = db.query(func.count(User.id)).filter(User.flagged == True).scalar() or 0
    suspended_users = db.query(func.count(User.id)).filter(User.suspended == True).scalar() or 0
    
    # Get AI decision stats
    ai_decisions_today = db.query(func.count(AIDecision.id)).filter(
        AIDecision.created_at >= today_start
    ).scalar() or 0
    pending_reviews = db.query(func.count(AIDecision.id)).filter(
        AIDecision.reviewed == False
    ).scalar() or 0
    
    # Get security alerts (high severity activities in last 24h)
    alerts_24h = db.query(func.count(ActivityLog.id)).filter(
        ActivityLog.created_at >= now - timedelta(hours=24),
        ActivityLog.severity.in_(['HIGH', 'CRITICAL'])
    ).scalar() or 0
    
    # Get recent high-risk activities
    recent_alerts = db.query(ActivityLog).filter(
        ActivityLog.severity.in_(['HIGH', 'CRITICAL'])
    ).order_by(ActivityLog.created_at.desc()).limit(10).all()
    
    alerts_list = [{
        'id': str(a.id),
        'action': a.action,
        'userEmail': a.user_email,
        'userRole': a.user_role,
        'severity': a.severity,
        'resourceType': a.resource_type,
        'resourceName': a.resource_name,
        'details': a.details,
        'createdAt': a.created_at.isoformat()
    } for a in recent_alerts]
    
    # Calculate system health score
    health_factors = []
    health_factors.append(100 if flagged_users == 0 else max(50, 100 - flagged_users * 10))
    health_factors.append(100 if suspended_users == 0 else max(30, 100 - suspended_users * 20))
    health_factors.append(100 if alerts_24h < 5 else max(40, 100 - alerts_24h * 5))
    health_factors.append(100 if pending_reviews < 10 else max(50, 100 - pending_reviews * 2))
    system_health = int(sum(health_factors) / len(health_factors))
    
    # Get recent activity feed
    recent_activity = db.query(ActivityLog).order_by(
        ActivityLog.created_at.desc()
    ).limit(50).all()
    
    activity_feed = [{
        'id': str(a.id),
        'action': a.action,
        'userEmail': a.user_email,
        'userRole': a.user_role,
        'severity': a.severity,
        'resourceType': a.resource_type,
        'resourceName': a.resource_name,
        'details': a.details,
        'createdAt': a.created_at.isoformat()
    } for a in recent_activity]
    
    return {
        'success': True,
        'stats': {
            'totalDocuments': total_docs,
            'documentsToday': docs_today,
            'totalUsers': total_users,
            'activeUsers': active_users,
            'flaggedUsers': flagged_users,
            'suspendedUsers': suspended_users,
            'activitesToday': total_activities_today,
            'aiDecisionsToday': ai_decisions_today,
            'pendingReviews': pending_reviews,
            'securityAlerts24h': alerts_24h,
            'systemHealth': system_health
        },
        'alerts': alerts_list,
        'activityFeed': activity_feed,
        'monitorStatus': {
            'isRunning': background_monitor.is_running,
            'intervalMinutes': MONITOR_INTERVAL_MINUTES,
            'lastCheckTime': background_monitor.last_check_time.isoformat() if background_monitor.last_check_time else None
        }
    }


@router.post("/simulate-threat")
async def simulate_threat(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Simulate a security threat for demo purposes.
    Generates suspicious activities and forces CRITICAL threat level.
    """
    # Generate 8 suspicious activities
    suspicious_activities = [
        {'action': 'EMERGENCY_DENIED', 'severity': 'HIGH', 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'EMERGENCY_DENIED', 'severity': 'CRITICAL', 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'DOWNLOAD', 'metadata': {'burst': True}, 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'VIEW', 'metadata': {'afterHours': True}, 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'EMERGENCY_REQUEST', 'metadata': {'repeated': True}, 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'VIEW', 'metadata': {'crossDepartment': True}, 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'ACCESS_DENIED', 'metadata': {'clearanceProbe': True}, 'timestamp': datetime.utcnow().isoformat()},
        {'action': 'DOWNLOAD', 'metadata': {'bulk': True}, 'timestamp': datetime.utcnow().isoformat()},
    ]
    
    # Log all suspicious activities to database
    for activity_data in suspicious_activities:
        activity = ActivityLog(
            user_id=current_user.id,
            user_email=current_user.email,
            user_role=current_user.role,
            action=activity_data['action'],
            resource_type='DOCUMENT',
            details=activity_data.get('metadata', {}),
            severity=activity_data.get('severity', 'MEDIUM')
        )
        db.add(activity)
    
    db.commit()
    
    # Call Sentinel Agent
    sentinel_result = await n8n_service.call_sentinel(
        user_id=str(current_user.id),
        user_role=current_user.role,
        activities=suspicious_activities
    )
    
    # Force CRITICAL threat level for demo
    if not sentinel_result.get('success') or sentinel_result.get('threatLevel') != 'CRITICAL':
        sentinel_result = {
            'success': True,
            'userId': str(current_user.id),
            'userRole': current_user.role,
            'threatLevel': 'CRITICAL',
            'threatScore': 95,
            'recommendation': 'SUSPEND',
            'reason': 'Demo: Multiple suspicious activity patterns detected including burst downloads, clearance probing, and repeated emergency requests',
            'patternsDetected': 5,
            'patterns': [
                {'pattern': 'BURST_ACTIVITY', 'severity': 'HIGH', 'description': 'Excessive rapid actions', 'score': 35},
                {'pattern': 'CLEARANCE_PROBING', 'severity': 'CRITICAL', 'description': 'Repeated clearance violations', 'score': 50},
                {'pattern': 'BULK_DOWNLOAD', 'severity': 'CRITICAL', 'description': 'Mass document downloads', 'score': 55},
                {'pattern': 'UNUSUAL_HOURS', 'severity': 'MEDIUM', 'description': 'After-hours activity', 'score': 25},
                {'pattern': 'LATERAL_MOVEMENT', 'severity': 'HIGH', 'description': 'Cross-department access', 'score': 45}
            ],
            'recommendations': ['Immediate account suspension', 'Security audit required', 'Notify security team'],
            'analysisStats': {
                'activitiesAnalyzed': 8,
                'timeframeMinutes': 5,
                'departmentsAccessed': 4,
                'failedAttempts': 3
            },
            'currentActionAllowed': False,
            'analyzedAt': datetime.utcnow().isoformat(),
            'agent': 'CMRLVault-Sentinel-v1.0'
        }
    
    # Save Sentinel AI Decision
    sentinel_decision = AIDecision(
        document_id=None,
        document_name='Threat Simulation',
        agent_type='SENTINEL',
        decision=sentinel_result,
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role
    )
    db.add(sentinel_decision)
    db.commit()
    
    # Actually suspend the user
    current_user.suspended = True
    current_user.suspension_reason = 'Sentinel AI: Critical threat level detected - Account automatically suspended'
    current_user.suspended_at = datetime.utcnow()
    current_user.risk_score = 100
    current_user.violation_count = (current_user.violation_count or 0) + 8
    current_user.last_violation_at = datetime.utcnow()
    db.commit()
    
    # Log suspension
    suspension_log = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='USER_SUSPENDED',
        resource_type='USER',
        resource_id=str(current_user.id),
        resource_name=current_user.email,
        details={
            'reason': 'Threat simulation - CRITICAL threat level',
            'sentinelScore': sentinel_result.get('threatScore'),
            'patternsDetected': sentinel_result.get('patternsDetected')
        },
        severity='CRITICAL'
    )
    db.add(suspension_log)
    db.commit()
    
    return {
        'success': True,
        'message': 'Account suspended due to critical threat level',
        'threatAssessment': sentinel_result,
        'suspended': True
    }


@router.get("/monitor/status")
async def get_monitor_status(
    current_user: User = Depends(get_current_user)
):
    """
    Get the status of the background activity monitor.
    Only accessible to DIRECTOR role.
    """
    if current_user.role != 'DIRECTOR':
        raise HTTPException(status_code=403, detail="Only directors can view monitor status")
    
    return {
        'isRunning': background_monitor.is_running,
        'intervalMinutes': MONITOR_INTERVAL_MINUTES,
        'lastCheckTime': background_monitor.last_check_time.isoformat() if background_monitor.last_check_time else None,
        'description': f'Automatically analyzes all user activity every {MONITOR_INTERVAL_MINUTES} minutes and flags/suspends accounts based on Sentinel AI analysis'
    }


@router.post("/monitor/trigger")
async def trigger_monitor_analysis(
    current_user: User = Depends(get_current_user)
):
    """
    Manually trigger the background monitor to analyze recent activities.
    Only accessible to DIRECTOR role.
    """
    if current_user.role != 'DIRECTOR':
        raise HTTPException(status_code=403, detail="Only directors can trigger monitor analysis")
    
    try:
        # Run the analysis immediately
        await background_monitor._analyze_recent_activities()
        
        return {
            'success': True,
            'message': 'Activity analysis completed',
            'lastCheckTime': background_monitor.last_check_time.isoformat() if background_monitor.last_check_time else None
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")
