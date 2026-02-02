from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, ARRAY
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
from core.database import Base


class User(Base):
    __tablename__ = "users"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False, default='STAFF')
    roles = Column(ARRAY(Text), default=['STAFF'])
    clearance_level = Column(Integer, nullable=False, default=1)
    department = Column(String(100))
    location = Column(String(255))
    
    # Suspension fields
    suspended = Column(Boolean, default=False)
    suspension_reason = Column(Text)
    suspended_at = Column(DateTime)
    suspended_by = Column(UUID(as_uuid=True))
    suspended_until = Column(DateTime)
    
    # Flagging
    flagged = Column(Boolean, default=False)
    flagged_reason = Column(Text)
    flagged_at = Column(DateTime)
    flagged_by = Column(UUID(as_uuid=True))
    
    # Risk tracking
    violation_count = Column(Integer, default=0)
    risk_score = Column(Integer, default=0)
    last_violation_at = Column(DateTime)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    last_login_at = Column(DateTime)
    
    def to_dict(self):
        return {
            "id": str(self.id),
            "email": self.email,
            "role": self.role,
            "roles": self.roles or [self.role],
            "clearanceLevel": self.clearance_level,
            "department": self.department,
            "location": self.location,
            "suspended": self.suspended,
            "suspensionReason": self.suspension_reason,
            "suspendedAt": self.suspended_at.isoformat() if self.suspended_at else None,
            "flagged": self.flagged,
            "flaggedReason": self.flagged_reason,
            "flaggedAt": self.flagged_at.isoformat() if self.flagged_at else None,
            "violationCount": self.violation_count,
            "riskScore": self.risk_score,
            "lastViolationAt": self.last_violation_at.isoformat() if self.last_violation_at else None,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
            "lastLoginAt": self.last_login_at.isoformat() if self.last_login_at else None,
        }
