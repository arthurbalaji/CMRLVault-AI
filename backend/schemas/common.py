from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class EmergencyAccessRequest(BaseModel):
    document_id: str
    justification: str


class EmergencyAccessResponse(BaseModel):
    id: str
    documentId: str
    documentName: str
    userId: str
    userEmail: str
    accessType: str
    expiresAt: str
    grantedAt: str
    redactedContent: Optional[str] = None
    aiReason: Optional[str] = None
    justification: Optional[str] = None
    tokenId: Optional[str] = None
    legitimacyScore: Optional[int] = None
    urgencyScore: Optional[int] = None
    contextMatchScore: Optional[int] = None
    
    class Config:
        from_attributes = True


class AIDecisionResponse(BaseModel):
    id: str
    documentId: Optional[str] = None
    documentName: Optional[str] = None
    agentType: str
    decision: Dict[str, Any]
    userId: Optional[str] = None
    userEmail: Optional[str] = None
    userRole: Optional[str] = None
    reviewed: bool = False
    reviewedBy: Optional[str] = None
    reviewedAt: Optional[str] = None
    overridden: bool = False
    originalDecision: Optional[Dict[str, Any]] = None
    notes: Optional[str] = None
    timestamp: str
    
    class Config:
        from_attributes = True


class OverrideRequest(BaseModel):
    decision: Dict[str, Any]
    notes: Optional[str] = None


class EscalationCreateRequest(BaseModel):
    document_id: str
    justification: str


class EscalationResolveRequest(BaseModel):
    approved: bool
    access_type: Optional[str] = "redacted"
    duration_minutes: Optional[int] = 60
    notes: Optional[str] = None


class ActivityLogResponse(BaseModel):
    id: str
    userId: Optional[str] = None
    userEmail: Optional[str] = None
    userRole: Optional[str] = None
    action: str
    resourceType: Optional[str] = None
    resourceId: Optional[str] = None
    resourceName: Optional[str] = None
    details: Optional[Dict[str, Any]] = None
    severity: Optional[str] = None
    timestamp: str
    
    class Config:
        from_attributes = True


class StatsResponse(BaseModel):
    totalDocuments: int = 0
    activeUsers: int = 0
    securityAlerts: int = 0
    accessRequests: int = 0
    aiClassifications: int = 0
    systemHealth: float = 100.0
    totalViolations: int = 0
    violationsByLow: int = 0
    violationsByMedium: int = 0
    violationsByHigh: int = 0
    violationsByCritical: int = 0
    flaggedUsers: int = 0
    highRiskUsers: int = 0
    pendingEscalations: int = 0
