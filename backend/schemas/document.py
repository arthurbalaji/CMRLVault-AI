from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime


class DocumentBase(BaseModel):
    name: str
    file_type: Optional[str] = None
    file_size: Optional[int] = None


class DocumentCreate(DocumentBase):
    pass


class DocumentResponse(BaseModel):
    id: str
    name: str
    type: Optional[str] = None
    size: Optional[int] = None
    storagePath: Optional[str] = None
    storageUrl: Optional[str] = None
    securityLevel: int = 3
    classification: Optional[str] = None
    department: Optional[str] = None
    summary: List[str] = []
    keywords: List[str] = []
    status: str = "SCANNING"
    sanitized: bool = False
    uploadedBy: Optional[str] = None
    uploadedByEmail: Optional[str] = None
    aiClassification: Optional[Dict[str, Any]] = None
    uploadedAt: Optional[str] = None
    createdAt: Optional[str] = None
    
    class Config:
        from_attributes = True


class DocumentContentResponse(BaseModel):
    id: str
    name: str
    content: str
    accessLevel: str  # FULL, PARTIAL, REDACTED, HEAVILY_REDACTED, DENIED
    accessDescription: Optional[str] = None
    redactedSections: Optional[List[Dict[str, Any]]] = None
    totalRedactions: int = 0
    originalFileType: Optional[str] = None  # Original file MIME type (for FULL) or 'application/pdf' for redacted
    expiresAt: Optional[str] = None  # For emergency access - when it expires
