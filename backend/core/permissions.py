from functools import wraps
from typing import List, Callable
from fastapi import HTTPException, status

# Role hierarchy - higher number = more permissions
ROLE_HIERARCHY = {
    'STAFF': 1,
    'ANALYST': 2,
    'ENGINEER': 2,
    'SUPERVISOR': 3,
    'DIRECTOR': 5
}

# Clearance level labels
CLEARANCE_LABELS = {
    1: 'PUBLIC',
    2: 'INTERNAL',
    3: 'CONFIDENTIAL',
    4: 'RESTRICTED',
    5: 'SECRET'
}


def get_role_level(role: str) -> int:
    """Get the hierarchy level for a role."""
    return ROLE_HIERARCHY.get(role.upper(), 0)


def get_clearance_label(level: int) -> str:
    """Get the label for a clearance level."""
    return CLEARANCE_LABELS.get(level, 'UNKNOWN')


def has_role_permission(user_role: str, required_role: str) -> bool:
    """Check if user role has permission for required role."""
    return get_role_level(user_role) >= get_role_level(required_role)


def can_view_all_users(role: str) -> bool:
    """Check if user can view all users."""
    return role in ['DIRECTOR', 'SUPERVISOR']


def can_edit_ai_decisions(role: str) -> bool:
    """Check if user can edit/override AI decisions."""
    return role == 'DIRECTOR'


def can_view_all_ai_decisions(role: str) -> bool:
    """Check if user can view all AI decisions."""
    return role in ['DIRECTOR', 'SUPERVISOR']


def can_view_all_activity(role: str) -> bool:
    """Check if user can view all activity logs."""
    return role == 'DIRECTOR'


def can_suspend_users(role: str) -> bool:
    """Check if user can suspend other users."""
    return role == 'DIRECTOR'


def can_flag_users(role: str) -> bool:
    """Check if user can flag other users."""
    return role in ['DIRECTOR', 'SUPERVISOR']


def can_resolve_escalations(role: str) -> bool:
    """Check if user can resolve escalation requests."""
    return role in ['DIRECTOR', 'SUPERVISOR']


def can_access_document(user_clearance: int, doc_clearance: int) -> bool:
    """Check if user can access a document based on clearance level."""
    return user_clearance >= doc_clearance


def require_roles(roles: List[str]):
    """Decorator to require specific roles for an endpoint."""
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Get current_user from kwargs (injected by Depends)
            current_user = kwargs.get('current_user')
            if not current_user:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Authentication required"
                )
            
            if current_user.role not in roles:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Access denied. Required roles: {', '.join(roles)}"
                )
            
            return await func(*args, **kwargs)
        return wrapper
    return decorator
