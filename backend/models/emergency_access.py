from sqlalchemy import Column, String, Integer, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
from core.database import Base


class EmergencyAccess(Base):
    __tablename__ = "emergency_access"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id = Column(UUID(as_uuid=True), ForeignKey('documents.id', ondelete='CASCADE'))
    document_name = Column(String(500))
    user_id = Column(UUID(as_uuid=True), ForeignKey('users.id'))
    user_email = Column(String(255))
    
    access_type = Column(String(20), nullable=False)  # 'full' or 'redacted'
    expires_at = Column(DateTime, nullable=False)
    granted_at = Column(DateTime, default=datetime.utcnow)
    
    redacted_content = Column(Text)
    ai_reason = Column(Text)
    
    # Emergency request details
    justification = Column(Text)
    token_id = Column(String(100))
    
    # AI evaluation scores
    legitimacy_score = Column(Integer)
    urgency_score = Column(Integer)
    context_match_score = Column(Integer)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": str(self.id),
            "documentId": str(self.document_id) if self.document_id else None,
            "documentName": self.document_name,
            "userId": str(self.user_id) if self.user_id else None,
            "userEmail": self.user_email,
            "accessType": self.access_type,
            "expiresAt": f"{self.expires_at.isoformat()}Z" if self.expires_at else None,
            "grantedAt": self.granted_at.isoformat() if self.granted_at else None,
            "redactedContent": self.redacted_content,
            "aiReason": self.ai_reason,
            "justification": self.justification,
            "tokenId": self.token_id,
            "legitimacyScore": self.legitimacy_score,
            "urgencyScore": self.urgency_score,
            "contextMatchScore": self.context_match_score,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }
