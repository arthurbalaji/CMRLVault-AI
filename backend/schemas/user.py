from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


class UserBase(BaseModel):
    email: EmailStr
    role: str = "STAFF"
    department: Optional[str] = None
    location: Optional[str] = None


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    role: Optional[str] = None
    clearance_level: Optional[int] = None
    department: Optional[str] = None
    location: Optional[str] = None


class UserResponse(BaseModel):
    id: str
    email: str
    role: str
    roles: List[str]
    clearanceLevel: int
    department: Optional[str] = None
    location: Optional[str] = None
    suspended: bool = False
    suspensionReason: Optional[str] = None
    suspendedAt: Optional[str] = None
    flagged: bool = False
    flaggedReason: Optional[str] = None
    flaggedAt: Optional[str] = None
    violationCount: int = 0
    riskScore: int = 0
    lastViolationAt: Optional[str] = None
    createdAt: Optional[str] = None
    lastLoginAt: Optional[str] = None
    
    class Config:
        from_attributes = True


class SuspendRequest(BaseModel):
    reason: str
    duration_hours: Optional[int] = None


class FlagRequest(BaseModel):
    reason: str


class RoleChangeRequest(BaseModel):
    role: str
    clearance_level: Optional[int] = None
