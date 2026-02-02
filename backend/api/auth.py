from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime

from core.database import get_db
from core.security import verify_password, get_password_hash, create_access_token, get_current_user
from core.permissions import ROLE_HIERARCHY
from models.user import User
from models.activity_log import ActivityLog
from schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from services.n8n_agents import n8n_service

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse)
async def register(request: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new user."""
    # Check if email already exists
    existing_user = db.query(User).filter(User.email == request.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Determine clearance level based on role
    role = request.role.upper()
    clearance_map = {
        'DIRECTOR': 5,
        'SUPERVISOR': 4,
        'ENGINEER': 3,
        'ANALYST': 2,
        'STAFF': 1
    }
    clearance_level = clearance_map.get(role, 1)
    
    # Create user
    user = User(
        email=request.email,
        password_hash=get_password_hash(request.password),
        role=role,
        roles=[role],
        clearance_level=clearance_level,
        department=request.department,
        location=request.location,
        last_login_at=datetime.utcnow()
    )
    
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Log activity
    activity = ActivityLog(
        user_id=user.id,
        user_email=user.email,
        user_role=user.role,
        action="REGISTER",
        resource_type="USER",
        resource_id=str(user.id),
        details={"role": role, "clearanceLevel": clearance_level}
    )
    db.add(activity)
    db.commit()
    
    # Create token
    token = create_access_token(data={"sub": str(user.id)})
    
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=user.to_dict()
    )


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest, db: Session = Depends(get_db)):
    """Login with email and password."""
    user = db.query(User).filter(User.email == request.email).first()
    
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    if user.suspended:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account suspended: {user.suspension_reason or 'Contact administrator'}"
        )
    
    # Update last login
    user.last_login_at = datetime.utcnow()
    db.commit()
    
    # Log activity
    activity = ActivityLog(
        user_id=user.id,
        user_email=user.email,
        user_role=user.role,
        action="LOGIN",
        resource_type="USER",
        resource_id=str(user.id)
    )
    db.add(activity)
    db.commit()
    
    # Agent 7: Audit & Compliance - Log login event
    await n8n_service.call_audit_compliance(
        event_type="USER_LOGIN",
        user_id=str(user.id),
        user_role=user.role,
        resource_id=str(user.id),
        resource_type="USER",
        action="LOGIN",
        outcome="SUCCESS",
        details={
            "email": user.email,
            "clearanceLevel": user.clearance_level,
            "riskScore": user.risk_score,
            "flagged": user.flagged
        }
    )
    
    # Create token
    token = create_access_token(data={"sub": str(user.id)})
    
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=user.to_dict()
    )


@router.post("/logout")
async def logout(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Logout the current user."""
    # Log activity
    activity = ActivityLog(
        user_id=current_user.id,
        user_email=current_user.email,
        user_role=current_user.role,
        action="LOGOUT",
        resource_type="USER",
        resource_id=str(current_user.id)
    )
    db.add(activity)
    db.commit()
    
    # Agent 7: Audit & Compliance - Log logout event
    await n8n_service.call_audit_compliance(
        event_type="USER_LOGOUT",
        user_id=str(current_user.id),
        user_role=current_user.role,
        resource_id=str(current_user.id),
        resource_type="USER",
        action="LOGOUT",
        outcome="SUCCESS",
        details={
            "email": current_user.email,
            "sessionDuration": "session_end"
        }
    )
    
    return {"message": "Logged out successfully"}


@router.get("/me")
async def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """Get the current user's profile."""
    return current_user.to_dict()


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(current_user: User = Depends(get_current_user)):
    """Refresh the JWT token."""
    token = create_access_token(data={"sub": str(current_user.id)})
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=current_user.to_dict()
    )
