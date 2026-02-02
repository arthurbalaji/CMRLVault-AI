from sqlalchemy import Column, String, Integer, Boolean, DateTime, Text, BigInteger, ARRAY, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from datetime import datetime
import uuid
from core.database import Base


class Document(Base):
    __tablename__ = "documents"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(500), nullable=False)
    file_type = Column(String(100))
    file_size = Column(BigInteger)
    storage_path = Column(String(1000))
    storage_url = Column(String(1000))
    
    # Classification
    security_level = Column(Integer, nullable=False, default=3)
    classification = Column(String(50))
    department = Column(String(100))
    summary = Column(ARRAY(Text))
    keywords = Column(ARRAY(Text))
    
    # Processing status
    status = Column(String(50), default='SCANNING')
    sanitized = Column(Boolean, default=False)
    sanitized_text = Column(Text)
    original_text = Column(Text)
    
    # Upload info
    uploaded_by = Column(UUID(as_uuid=True), ForeignKey('users.id'))
    uploaded_by_email = Column(String(255))
    
    # AI classification metadata
    ai_classification = Column(JSONB)
    
    # Timestamps
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        return {
            "id": str(self.id),
            "name": self.name,
            "type": self.file_type,
            "size": self.file_size,
            "storagePath": self.storage_path,
            "storageUrl": self.storage_url,
            "securityLevel": self.security_level,
            "classification": self.classification,
            "department": self.department,
            "summary": self.summary or [],
            "keywords": self.keywords or [],
            "status": self.status,
            "sanitized": self.sanitized,
            "uploadedBy": str(self.uploaded_by) if self.uploaded_by else None,
            "uploadedByEmail": self.uploaded_by_email,
            "aiClassification": self.ai_classification,
            "uploadedAt": self.uploaded_at.isoformat() if self.uploaded_at else None,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }
