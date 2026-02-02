from sqlalchemy import Column, String, Integer, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
from core.database import Base


class EscalationRequest(Base):
    __tablename__ = "escalation_requests"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id = Column(UUID(as_uuid=True), ForeignKey('documents.id'))
    document_name = Column(String(500))
    
    requester_id = Column(UUID(as_uuid=True), ForeignKey('users.id'))
    requester_email = Column(String(255))
    requester_role = Column(String(50))
    requester_clearance = Column(Integer)
    
    justification = Column(Text, nullable=False)
    status = Column(String(20), default='PENDING')  # PENDING, APPROVED, DENIED
    
    reviewer_id = Column(UUID(as_uuid=True))
    reviewer_email = Column(String(255))
    reviewed_at = Column(DateTime)
    review_notes = Column(Text)
    
    access_type = Column(String(20))  # full, redacted
    access_duration_minutes = Column(Integer)
    
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": str(self.id),
            "documentId": str(self.document_id) if self.document_id else None,
            "documentName": self.document_name,
            "requesterId": str(self.requester_id) if self.requester_id else None,
            "requesterEmail": self.requester_email,
            "requesterRole": self.requester_role,
            "requesterClearance": self.requester_clearance,
            "justification": self.justification,
            "status": self.status,
            "reviewerId": str(self.reviewer_id) if self.reviewer_id else None,
            "reviewerEmail": self.reviewer_email,
            "reviewedAt": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "reviewNotes": self.review_notes,
            "accessType": self.access_type,
            "accessDurationMinutes": self.access_duration_minutes,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }
