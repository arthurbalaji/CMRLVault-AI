from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta

from core.database import get_db
from core.security import get_current_user
from core.permissions import can_suspend_users, can_flag_users, can_view_all_users
from models.user import User
from models.activity_log import ActivityLog
from schemas.user import UserResponse, SuspendRequest, FlagRequest, RoleChangeRequest
from services.n8n_agents import n8n_service

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=List[UserResponse])
async def list_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all users (admin only)."""
    if not can_view_all_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized to view all users")
    
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [UserResponse(**user.to_dict()) for user in users]


@router.get("/flagged", response_model=List[UserResponse])
async def list_flagged_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List flagged and high-risk users."""
    if not can_view_all_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    users = db.query(User).filter(
        (User.flagged == True) | (User.risk_score >= 50)
    ).order_by(User.risk_score.desc()).all()
    
    return [UserResponse(**user.to_dict()) for user in users]


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get user details."""
    # Users can view themselves, admins can view anyone
    if str(current_user.id) != user_id and not can_view_all_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return UserResponse(**user.to_dict())


@router.post("/{user_id}/suspend")
async def suspend_user(
    user_id: str,
    request: SuspendRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Suspend a user."""
    if not can_suspend_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized to suspend users")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if str(user.id) == str(current_user.id):
        raise HTTPException(status_code=400, detail="Cannot suspend yourself")
    
    user.suspended = True
    user.suspension_reason = request.reason
    user.suspended_at = datetime.utcnow()
    user.suspended_by = current_user.id
    
    if request.duration_hours:
        user.suspended_until = datetime.utcnow() + timedelta(hours=request.duration_hours)
    
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='USER_SUSPENDED',
        resource_type='USER',
        resource_id=str(user.id),
        resource_name=user.email,
        details={'reason': request.reason},
        severity='HIGH'
    )
    db.add(activity)
    db.commit()
    
    # Agent 7: Audit & Compliance - Log critical user action
    await n8n_service.call_audit_compliance(
        event_type="USER_SUSPENDED",
        user_id=str(current_user.id),
        user_role=current_user.role,
        resource_id=str(user.id),
        resource_type="USER",
        action="SUSPEND",
        outcome="SUCCESS",
        details={
            "targetEmail": user.email,
            "targetRole": user.role,
            "reason": request.reason,
            "suspendedBy": current_user.email
        }
    )
    
    return {"message": f"User {user.email} suspended", "user": user.to_dict()}


@router.post("/{user_id}/unsuspend")
async def unsuspend_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Unsuspend a user."""
    if not can_suspend_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.suspended = False
    user.suspension_reason = None
    user.suspended_at = None
    user.suspended_by = None
    user.suspended_until = None
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='USER_UNSUSPENDED',
        resource_type='USER',
        resource_id=str(user.id),
        resource_name=user.email
    )
    db.add(activity)
    db.commit()
    
    return {"message": f"User {user.email} unsuspended", "user": user.to_dict()}


@router.post("/{user_id}/flag")
async def flag_user(
    user_id: str,
    request: FlagRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Flag a user for review."""
    if not can_flag_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized to flag users")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.flagged = True
    user.flagged_reason = request.reason
    user.flagged_at = datetime.utcnow()
    user.flagged_by = current_user.id
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='USER_FLAGGED',
        resource_type='USER',
        resource_id=str(user.id),
        resource_name=user.email,
        details={'reason': request.reason},
        severity='MEDIUM'
    )
    db.add(activity)
    db.commit()
    
    return {"message": f"User {user.email} flagged", "user": user.to_dict()}


@router.post("/{user_id}/unflag")
async def unflag_user(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Remove flag from a user."""
    if not can_flag_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.flagged = False
    user.flagged_reason = None
    user.flagged_at = None
    user.flagged_by = None
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='USER_UNFLAGGED',
        resource_type='USER',
        resource_id=str(user.id),
        resource_name=user.email
    )
    db.add(activity)
    db.commit()
    
    return {"message": f"User {user.email} unflagged", "user": user.to_dict()}


@router.post("/{user_id}/reset-violations")
async def reset_violations(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Reset user's violation count and risk score."""
    if not can_suspend_users(current_user.role):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    old_violations = user.violation_count
    old_risk = user.risk_score
    
    user.violation_count = 0
    user.risk_score = 0
    user.last_violation_at = None
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='VIOLATIONS_RESET',
        resource_type='USER',
        resource_id=str(user.id),
        resource_name=user.email,
        details={'previousViolations': old_violations, 'previousRiskScore': old_risk}
    )
    db.add(activity)
    db.commit()
    
    return {"message": f"Violations reset for {user.email}", "user": user.to_dict()}


@router.put("/{user_id}/role")
async def change_role(
    user_id: str,
    request: RoleChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Change user's role and clearance level."""
    if current_user.role != 'DIRECTOR':
        raise HTTPException(status_code=403, detail="Only directors can change roles")
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    old_role = user.role
    old_clearance = user.clearance_level
    
    # Update role
    user.role = request.role.upper()
    user.roles = [request.role.upper()]
    
    # Update clearance level
    if request.clearance_level:
        user.clearance_level = request.clearance_level
    else:
        # Auto-assign based on role
        clearance_map = {'DIRECTOR': 5, 'SUPERVISOR': 4, 'ENGINEER': 3, 'ANALYST': 2, 'STAFF': 1}
        user.clearance_level = clearance_map.get(request.role.upper(), 1)
    
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action='ROLE_CHANGED',
        resource_type='USER',
        resource_id=str(user.id),
        resource_name=user.email,
        details={
            'previousRole': old_role,
            'newRole': user.role,
            'previousClearance': old_clearance,
            'newClearance': user.clearance_level
        },
        severity='HIGH'
    )
    db.add(activity)
    db.commit()
    
    # Agent 7: Audit & Compliance - Log critical permission change
    await n8n_service.call_audit_compliance(
        event_type="ROLE_CHANGE",
        user_id=str(current_user.id),
        user_role=current_user.role,
        resource_id=str(user.id),
        resource_type="USER",
        action="ROLE_CHANGE",
        outcome="SUCCESS",
        details={
            "targetEmail": user.email,
            "previousRole": old_role,
            "newRole": user.role,
            "previousClearance": old_clearance,
            "newClearance": user.clearance_level,
            "changedBy": current_user.email
        }
    )
    
    return {"message": f"Role changed for {user.email}", "user": user.to_dict()}
