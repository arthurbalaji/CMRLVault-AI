from sqlalchemy import Column, String, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from datetime import datetime
import uuid
from core.database import Base


class ActivityLog(Base):
    __tablename__ = "activity_logs"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey('users.id'))
    user_email = Column(String(255))
    user_role = Column(String(50))
    
    action = Column(String(100), nullable=False)
    resource_type = Column(String(50))  # DOCUMENT, USER, AI_DECISION, SYSTEM
    resource_id = Column(String(255))
    resource_name = Column(String(500))
    
    details = Column(JSONB)
    severity = Column(String(20))  # LOW, MEDIUM, HIGH, CRITICAL
    
    ip_address = Column(String(50))
    user_agent = Column(Text)
    
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": str(self.id),
            "userId": str(self.user_id) if self.user_id else None,
            "userEmail": self.user_email,
            "userRole": self.user_role,
            "action": self.action,
            "resourceType": self.resource_type,
            "resourceId": self.resource_id,
            "resourceName": self.resource_name,
            "details": self.details,
            "severity": self.severity,
            "ipAddress": self.ip_address,
            "userAgent": self.user_agent,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }
