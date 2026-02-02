"""
Background Monitoring Service
Periodically analyzes activity logs and flags/suspends accounts based on Sentinel AI analysis.
"""
import asyncio
import logging
from datetime import datetime, timedelta
from typing import Dict, List, Any
from sqlalchemy.orm import Session
from sqlalchemy import func

from core.database import SessionLocal
from models.activity_log import ActivityLog
from models.user import User
from models.ai_decision import AIDecision
from services.n8n_agents import n8n_service

# Setup logging
logger = logging.getLogger(__name__)

# Configuration
MONITOR_INTERVAL_MINUTES = 10
SUSPICIOUS_ACTIVITY_THRESHOLD = 3  # Minimum activities to trigger analysis
FLAG_THRESHOLD_SCORE = 50  # Score above this flags account
SUSPEND_THRESHOLD_SCORE = 80  # Score above this suspends account


class BackgroundMonitor:
    """Background service that monitors user activity and triggers Sentinel analysis."""
    
    def __init__(self):
        self.is_running = False
        self.last_check_time: datetime = None
        self.task: asyncio.Task = None
    
    async def start(self):
        """Start the background monitoring loop."""
        if self.is_running:
            return
        
        self.is_running = True
        self.last_check_time = datetime.utcnow()
        logger.info(f"[BackgroundMonitor] Starting periodic monitoring (every {MONITOR_INTERVAL_MINUTES} minutes)")
        print(f"[BackgroundMonitor] Starting periodic monitoring (every {MONITOR_INTERVAL_MINUTES} minutes)")
        
        self.task = asyncio.create_task(self._monitoring_loop())
    
    async def stop(self):
        """Stop the background monitoring loop."""
        self.is_running = False
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        logger.info("[BackgroundMonitor] Stopped")
        print("[BackgroundMonitor] Stopped")
    
    async def _monitoring_loop(self):
        """Main monitoring loop that runs periodically."""
        while self.is_running:
            try:
                # Wait for the interval
                await asyncio.sleep(MONITOR_INTERVAL_MINUTES * 60)
                
                if not self.is_running:
                    break
                
                # Run the analysis
                await self._analyze_recent_activities()
                
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"[BackgroundMonitor] Error in monitoring loop: {e}")
                print(f"[BackgroundMonitor] Error in monitoring loop: {e}")
                # Continue running despite errors
                await asyncio.sleep(60)  # Wait a minute before retrying
    
    async def _analyze_recent_activities(self):
        """Analyze activities from the last interval period."""
        current_time = datetime.utcnow()
        logger.info(f"[BackgroundMonitor] Running periodic activity analysis at {current_time.isoformat()}")
        print(f"[BackgroundMonitor] Running periodic activity analysis at {current_time.isoformat()}")
        
        db = SessionLocal()
        try:
            # Get the time window
            end_time = current_time
            start_time = self.last_check_time or (end_time - timedelta(minutes=MONITOR_INTERVAL_MINUTES))
            
            # Get all activities in the time window, grouped by user
            activities = db.query(ActivityLog).filter(
                ActivityLog.timestamp >= start_time,
                ActivityLog.timestamp <= end_time
            ).order_by(ActivityLog.user_id, ActivityLog.timestamp).all()
            
            # Always update last check time regardless of activities found
            self.last_check_time = current_time
            
            if not activities:
                print(f"[BackgroundMonitor] No activities in the last {MONITOR_INTERVAL_MINUTES} minutes (last check: {self.last_check_time.isoformat()})")
                return
            
            # Group activities by user
            user_activities: Dict[str, List[ActivityLog]] = {}
            for activity in activities:
                user_id = str(activity.user_id)
                if user_id not in user_activities:
                    user_activities[user_id] = []
                user_activities[user_id].append(activity)
            
            print(f"[BackgroundMonitor] Analyzing {len(activities)} activities from {len(user_activities)} users")
            
            # Analyze each user's activities
            for user_id, user_acts in user_activities.items():
                # Skip users with minimal activity
                if len(user_acts) < SUSPICIOUS_ACTIVITY_THRESHOLD:
                    continue
                
                # Check if user is already suspended
                user = db.query(User).filter(User.id == user_id).first()
                if not user or user.suspended:
                    continue
                
                # Analyze this user's activity pattern
                await self._analyze_user_activity(db, user, user_acts)
            
            print(f"[BackgroundMonitor] Analysis complete (last check: {self.last_check_time.isoformat()})")
            
        except Exception as e:
            print(f"[BackgroundMonitor] Error analyzing activities: {e}")
        finally:
            db.close()
    
    async def _analyze_user_activity(self, db: Session, user: User, activities: List[ActivityLog]):
        """Analyze a single user's activities and take action if needed."""
        print(f"[BackgroundMonitor] Analyzing {len(activities)} activities for user {user.email}")
        
        # Convert activities to format expected by Sentinel
        activity_data = []
        for act in activities:
            activity_data.append({
                'action': act.action,
                'severity': act.severity or 'LOW',
                'timestamp': act.timestamp.isoformat() if act.timestamp else None,
                'resourceType': act.resource_type,
                'resourceName': act.resource_name,
                'details': act.details or {}
            })
        
        # Calculate quick risk indicators
        risk_indicators = self._calculate_risk_indicators(activities)
        
        # If no significant risk indicators, skip Sentinel call
        if risk_indicators['total_score'] < 20:
            return
        
        # Call Sentinel Agent for analysis
        try:
            sentinel_result = await n8n_service.call_sentinel(
                user_id=str(user.id),
                user_role=user.role,
                activities=activity_data
            )
            
            # If Sentinel call failed, use local risk assessment
            if not sentinel_result.get('success'):
                sentinel_result = self._local_risk_assessment(user, activities, risk_indicators)
            
        except Exception as e:
            print(f"[BackgroundMonitor] Sentinel call failed for {user.email}: {e}")
            # Fallback to local assessment
            sentinel_result = self._local_risk_assessment(user, activities, risk_indicators)
        
        # Get threat score
        threat_score = sentinel_result.get('threatScore', risk_indicators['total_score'])
        threat_level = sentinel_result.get('threatLevel', 'LOW')
        
        # Take action based on threat level
        action_taken = None
        
        if threat_score >= SUSPEND_THRESHOLD_SCORE or threat_level == 'CRITICAL':
            # Suspend the account
            user.suspended = True
            user.suspension_reason = f'Sentinel AI (Automated): {sentinel_result.get("reason", "Suspicious activity pattern detected")}'
            user.suspended_at = datetime.utcnow()
            user.risk_score = min(100, threat_score)
            action_taken = 'SUSPENDED'
            print(f"[BackgroundMonitor] SUSPENDED account: {user.email} (score: {threat_score})")
            
        elif threat_score >= FLAG_THRESHOLD_SCORE or threat_level == 'HIGH':
            # Flag the account
            user.flagged = True
            user.flagged_reason = f'Sentinel AI (Automated): {sentinel_result.get("reason", "Elevated risk activity detected")}'
            user.risk_score = min(100, threat_score)
            action_taken = 'FLAGGED'
            print(f"[BackgroundMonitor] FLAGGED account: {user.email} (score: {threat_score})")
        
        if action_taken:
            # Update violation count
            user.violation_count = (user.violation_count or 0) + len(activities)
            user.last_violation_at = datetime.utcnow()
            
            # Save AI decision
            ai_decision = AIDecision(
                document_id=None,
                document_name='Periodic Activity Monitoring',
                agent_type='SENTINEL',
                decision={
                    **sentinel_result,
                    'analysisType': 'PERIODIC_MONITORING',
                    'intervalMinutes': MONITOR_INTERVAL_MINUTES,
                    'activitiesAnalyzed': len(activities),
                    'actionTaken': action_taken
                },
                user_id=user.id,
                user_email=user.email,
                user_role=user.role
            )
            db.add(ai_decision)
            
            # Log the action
            action_log = ActivityLog(
                user_id=user.id,
                user_email=user.email,
                user_role=user.role,
                action=f'USER_{action_taken}',
                resource_type='USER',
                resource_id=str(user.id),
                resource_name=user.email,
                details={
                    'reason': f'Periodic monitoring - {threat_level} threat level',
                    'sentinelScore': threat_score,
                    'activitiesAnalyzed': len(activities),
                    'automated': True
                },
                severity='CRITICAL' if action_taken == 'SUSPENDED' else 'HIGH'
            )
            db.add(action_log)
            
            db.commit()
    
    def _calculate_risk_indicators(self, activities: List[ActivityLog]) -> Dict[str, Any]:
        """Calculate quick risk indicators from activities."""
        indicators = {
            'total_activities': len(activities),
            'denied_count': 0,
            'emergency_count': 0,
            'download_count': 0,
            'high_severity_count': 0,
            'critical_severity_count': 0,
            'unique_resources': set(),
            'total_score': 0
        }
        
        for act in activities:
            # Count denied actions
            if 'DENIED' in (act.action or ''):
                indicators['denied_count'] += 1
            
            # Count emergency actions
            if 'EMERGENCY' in (act.action or ''):
                indicators['emergency_count'] += 1
            
            # Count downloads
            if act.action == 'DOWNLOAD':
                indicators['download_count'] += 1
            
            # Count severity levels
            if act.severity == 'HIGH':
                indicators['high_severity_count'] += 1
            elif act.severity == 'CRITICAL':
                indicators['critical_severity_count'] += 1
            
            # Track unique resources
            if act.resource_id:
                indicators['unique_resources'].add(act.resource_id)
        
        # Calculate risk score
        score = 0
        score += indicators['denied_count'] * 10
        score += indicators['emergency_count'] * 8
        score += indicators['download_count'] * 3
        score += indicators['high_severity_count'] * 15
        score += indicators['critical_severity_count'] * 25
        
        # Bonus for high activity volume
        if indicators['total_activities'] > 20:
            score += 20
        elif indicators['total_activities'] > 10:
            score += 10
        
        # Bonus for accessing many different resources
        if len(indicators['unique_resources']) > 10:
            score += 15
        
        indicators['total_score'] = min(100, score)
        indicators['unique_resources'] = len(indicators['unique_resources'])
        
        return indicators
    
    def _local_risk_assessment(self, user: User, activities: List[ActivityLog], 
                                risk_indicators: Dict[str, Any]) -> Dict[str, Any]:
        """Generate a local risk assessment when Sentinel is unavailable."""
        score = risk_indicators['total_score']
        
        if score >= SUSPEND_THRESHOLD_SCORE:
            threat_level = 'CRITICAL'
            recommendation = 'SUSPEND'
        elif score >= FLAG_THRESHOLD_SCORE:
            threat_level = 'HIGH'
            recommendation = 'FLAG'
        elif score >= 30:
            threat_level = 'MEDIUM'
            recommendation = 'MONITOR'
        else:
            threat_level = 'LOW'
            recommendation = 'ALLOW'
        
        patterns = []
        if risk_indicators['denied_count'] > 2:
            patterns.append({
                'pattern': 'ACCESS_DENIAL_PATTERN',
                'severity': 'HIGH',
                'description': f"{risk_indicators['denied_count']} denied access attempts"
            })
        if risk_indicators['emergency_count'] > 1:
            patterns.append({
                'pattern': 'EMERGENCY_ABUSE',
                'severity': 'HIGH',
                'description': f"{risk_indicators['emergency_count']} emergency requests"
            })
        if risk_indicators['download_count'] > 5:
            patterns.append({
                'pattern': 'BULK_DOWNLOAD',
                'severity': 'MEDIUM',
                'description': f"{risk_indicators['download_count']} downloads"
            })
        if risk_indicators['critical_severity_count'] > 0:
            patterns.append({
                'pattern': 'CRITICAL_VIOLATIONS',
                'severity': 'CRITICAL',
                'description': f"{risk_indicators['critical_severity_count']} critical severity events"
            })
        
        return {
            'success': True,
            'userId': str(user.id),
            'userRole': user.role,
            'threatLevel': threat_level,
            'threatScore': score,
            'recommendation': recommendation,
            'reason': f'Periodic monitoring detected {len(patterns)} risk patterns',
            'patternsDetected': len(patterns),
            'patterns': patterns,
            'analysisStats': risk_indicators,
            'analyzedAt': datetime.utcnow().isoformat(),
            'agent': 'CMRLVault-LocalAssessment-v1.0'
        }


# Global monitor instance
background_monitor = BackgroundMonitor()
