from sqlalchemy import Column, String, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from datetime import datetime
import uuid
from core.database import Base


class AIDecision(Base):
    __tablename__ = "ai_decisions"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id = Column(String(255))
    document_name = Column(String(500))
    
    agent_type = Column(String(50), nullable=False)  # CLASSIFIER, SANITIZER, EMERGENCY, SENTINEL, REDACTOR
    decision = Column(JSONB, nullable=False)
    
    user_id = Column(UUID(as_uuid=True), ForeignKey('users.id'))
    user_email = Column(String(255))
    user_role = Column(String(50))
    
    # Review status
    reviewed = Column(Boolean, default=False)
    reviewed_by = Column(UUID(as_uuid=True))
    reviewed_at = Column(DateTime)
    
    # Override info
    overridden = Column(Boolean, default=False)
    original_decision = Column(JSONB)
    notes = Column(Text)
    
    timestamp = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": str(self.id),
            "documentId": self.document_id,
            "documentName": self.document_name,
            "agentType": self.agent_type,
            "decision": self.decision,
            "userId": str(self.user_id) if self.user_id else None,
            "userEmail": self.user_email,
            "userRole": self.user_role,
            "reviewed": self.reviewed,
            "reviewedBy": str(self.reviewed_by) if self.reviewed_by else None,
            "reviewedAt": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "overridden": self.overridden,
            "originalDecision": self.original_decision,
            "notes": self.notes,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
