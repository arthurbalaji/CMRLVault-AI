import httpx
from typing import Dict, Any, Optional
from config import settings


class N8NAgentService:
    """Service for calling n8n AI agents."""
    
    def __init__(self):
        self.timeout = httpx.Timeout(60.0, connect=10.0)
    
    async def _call_agent(self, url: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        """Make HTTP POST request to n8n agent."""
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            try:
                response = await client.post(url, json=payload)
                response.raise_for_status()
                data = response.json()
                # n8n returns array, extract first item
                if isinstance(data, list) and len(data) > 0:
                    return data[0]
                return data
            except httpx.HTTPError as e:
                return {"error": str(e), "success": False}
            except Exception as e:
                return {"error": str(e), "success": False}
    
    async def call_sanitizer(
        self,
        text: str,
        file_id: Optional[str] = None,
        file_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Call the Sanitizer Agent (PII detection and redaction).
        
        Returns:
            {
                "success": true,
                "sanitizedText": "Content with [REDACTED-TYPE] markers",
                "piiFound": [{"type": "AADHAR", "count": 2, "samples": ["234****89"]}],
                "piiCount": 5,
                "riskScore": 55,
                "needsReview": true
            }
        """
        payload = {
            "text": text,
            "fileId": file_id or "unknown",
            "fileName": file_name or "unknown"
        }
        return await self._call_agent(settings.SANITIZER_AGENT_URL, payload)
    
    async def call_classifier(
        self,
        sanitized_text: str,
        file_id: Optional[str] = None,
        file_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Call the Classifier Agent (AI document classification).
        
        Returns:
            {
                "success": true,
                "documentType": "TENDER | BLUEPRINT | MEMO | HR | CONTRACT | REPORT | FINANCIAL | LEGAL | OTHER",
                "securityLevel": 1-5,
                "clearanceName": "PUBLIC | INTERNAL | CONFIDENTIAL | RESTRICTED | SECRET",
                "department": "string",
                "sensitiveKeywords": ["array", "of", "keywords"],
                "riskScore": 0-100,
                "summary": ["point 1", "point 2", "point 3"]
            }
        """
        payload = {
            "sanitizedText": sanitized_text,
            "fileId": file_id or "unknown",
            "fileName": file_name or "unknown"
        }
        return await self._call_agent(settings.CLASSIFIER_AGENT_URL, payload)
    
    async def call_emergency_judge(
        self,
        user_id: str,
        user_role: str,
        user_department: str,
        document_name: str,
        document_id: str,
        document_level: int,
        user_location: str,
        justification: str,
        timestamp: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Call the Emergency Judge Agent (break-glass protocol evaluation).
        
        Returns:
            {
                "success": true,
                "approved": true/false,
                "reason": "Explanation",
                "conditions": ["Access limited to emergency sections only"],
                "tokenId": "EMG-1234567890-ABCDEFGH",
                "expiresAt": "2024-01-01T01:00:00.000Z",
                "durationMinutes": 60,
                "riskAssessment": {
                    "legitimacy": 85,
                    "urgency": 90,
                    "contextMatch": 80,
                    "overallScore": 85
                }
            }
        """
        from datetime import datetime
        payload = {
            "userId": user_id,
            "userRole": user_role,
            "userDepartment": user_department,
            "documentName": document_name,
            "documentId": document_id,
            "documentLevel": document_level,
            "userLocation": user_location,
            "justification": justification,
            "timestamp": timestamp or datetime.utcnow().isoformat()
        }
        return await self._call_agent(settings.EMERGENCY_AGENT_URL, payload)
    
    async def call_sentinel(
        self,
        user_id: str,
        user_role: str,
        activities: list,
        current_action: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Call the Sentinel Agent (behavioral threat profiling).
        
        Returns:
            {
                "success": true,
                "threatLevel": "LOW | MEDIUM | HIGH | CRITICAL",
                "threatScore": 0-100,
                "recommendation": "ALLOW | MONITOR | WARN | RESTRICT | SUSPEND",
                "reason": "Explanation",
                "patternsDetected": 2,
                "patterns": [...],
                "recommendations": ["Enable enhanced monitoring"],
                "analysisStats": {...},
                "currentActionAllowed": true
            }
        """
        payload = {
            "userId": user_id,
            "userRole": user_role,
            "activities": activities,
            "currentAction": current_action or {}
        }
        return await self._call_agent(settings.SENTINEL_AGENT_URL, payload)
    
    async def call_redactor(
        self,
        content: str,
        user_clearance: int,
        user_role: str,
        document_clearance: int,
        document_type: str,
        file_id: Optional[str] = None,
        file_name: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Call the Redactor Agent (role-adaptive content redaction).
        
        Returns:
            {
                "success": true,
                "accessGranted": true,
                "accessLevel": "FULL | PARTIAL | REDACTED | HEAVILY_REDACTED | DENIED",
                "content": "Redacted content",
                "totalRedactions": 5,
                "redactedSections": [...],
                "summary": "Partial access. Financial Information (3 items, requires Level 4)"
            }
        """
        payload = {
            "content": content,
            "userClearance": user_clearance,
            "userRole": user_role,
            "documentClearance": document_clearance,
            "documentType": document_type,
            "fileId": file_id or "unknown",
            "fileName": file_name or "unknown"
        }
        return await self._call_agent(settings.REDACTOR_AGENT_URL, payload)
    
    async def call_adaptive_permission(
        self,
        user_id: str,
        user_role: str,
        user_clearance: int,
        resource_id: str,
        resource_type: str,
        resource_level: int,
        action: str,
        context: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Call the Adaptive Permission Agent (dynamic permission evaluation).
        
        Returns:
            {
                "success": true,
                "accessDecision": "GRANT | CONDITIONAL | ESCALATE | DENY",
                "adaptations": [...],
                "conditions": [...],
                "temporaryElevation": {...},
                "reasoning": "explanation",
                "confidence": 0-100
            }
        """
        from datetime import datetime
        payload = {
            "userId": user_id,
            "userRole": user_role,
            "userClearance": user_clearance,
            "resourceId": resource_id,
            "resourceType": resource_type,
            "resourceLevel": resource_level,
            "action": action,
            "context": context or {},
            "timestamp": datetime.utcnow().isoformat()
        }
        return await self._call_agent(settings.ADAPTIVE_PERMISSION_AGENT_URL, payload)
    
    async def call_audit_compliance(
        self,
        event_type: str,
        user_id: str,
        user_role: str,
        resource_id: Optional[str] = None,
        resource_type: Optional[str] = None,
        action: Optional[str] = None,
        outcome: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
        request_analysis: bool = False
    ) -> Dict[str, Any]:
        """
        Call the Audit & Compliance Agent (logging and insights).
        
        Returns:
            {
                "success": true,
                "auditId": "AUD-xxx",
                "complianceStatus": "COMPLIANT | WARNING | VIOLATION",
                "riskIndicators": [...],
                "recommendations": [...],
                "insights": {...}
            }
        """
        from datetime import datetime
        payload = {
            "eventType": event_type,
            "userId": user_id,
            "userRole": user_role,
            "resourceId": resource_id,
            "resourceType": resource_type,
            "action": action,
            "outcome": outcome,
            "details": details or {},
            "requestAnalysis": request_analysis,
            "timestamp": datetime.utcnow().isoformat()
        }
        return await self._call_agent(settings.AUDIT_COMPLIANCE_AGENT_URL, payload)
    
    async def call_learning_optimizer(
        self,
        analysis_type: str,
        user_id: Optional[str] = None,
        role: Optional[str] = None,
        resource_type: Optional[str] = None,
        time_range_days: int = 30,
        include_recommendations: bool = True
    ) -> Dict[str, Any]:
        """
        Call the Learning & Optimization Agent (permission optimization).
        
        Returns:
            {
                "success": true,
                "analysisType": "...",
                "findings": [...],
                "recommendations": [...],
                "optimizationScore": 0-100,
                "potentialRiskReduction": "percentage"
            }
        """
        payload = {
            "analysisType": analysis_type,
            "userId": user_id,
            "role": role,
            "resourceType": resource_type,
            "timeRangeDays": time_range_days,
            "includeRecommendations": include_recommendations
        }
        return await self._call_agent(settings.LEARNING_OPTIMIZER_AGENT_URL, payload)


# Singleton instance
n8n_service = N8NAgentService()
