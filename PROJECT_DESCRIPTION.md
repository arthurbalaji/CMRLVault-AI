# CMRLVault AI 2.0 - Comprehensive Project Description

## THIRAN 2026 AI AGENTATHON (Competition Code: AIAG 08)
**Finals: February 4, 2026**

---

## 🏆 Executive Summary

**CMRLVault AI** is a **Zero-Touch Document Security Platform** designed for **Chennai Metro Rail Limited (CMRL)**. It leverages **8 specialized AI agents** orchestrated through **n8n workflows** to automate document classification, access control, threat detection, and compliance monitoring.

The platform eliminates manual security overhead while maintaining enterprise-grade protection for sensitive metro infrastructure documents including blueprints, tenders, contracts, and financial records.

---

## 🏗️ System Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (React 18 + TypeScript)                  │
│  ┌─────────────┐ ┌─────────────────┐ ┌─────────────────┐                   │
│  │  Documents  │ │ Command Center  │ │ Administration  │                   │
│  │    Tab      │ │     Tab         │ │      Tab        │                   │
│  └─────────────┘ └─────────────────┘ └─────────────────┘                   │
│        ↓               ↓                    ↓                              │
│  DocumentGrid    CommandCenter       AdminPanel                            │
│  DocumentViewer  (Agents, Activity,  (Users, AI Decisions,                │
│  UploadZone      Recommendations)     Escalations, Settings)               │
└────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ REST API
┌────────────────────────────────────────────────────────────────────────────┐
│                        BACKEND (FastAPI + Python 3.11)                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         API ROUTES                                    │  │
│  │  /auth  /documents  /users  /emergency  /escalations  /ai-decisions  │  │
│  │  /activity  /agents  /sentinel  /admin  /simulation                  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                    │                                        │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                      SERVICES LAYER                                   │  │
│  │  N8NAgentService │ PDFExtractor │ PDFGenerator │ StorageService      │  │
│  │  BackgroundMonitor (Sentinel auto-scan every 5 minutes)              │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────┘
           │                                              │
           ▼                                              ▼
┌─────────────────────────┐              ┌─────────────────────────────────────┐
│     PostgreSQL DB       │              │      8 AI AGENTS (n8n Hosted)       │
│  ├─ users               │              │  ┌─────────────────────────────────┐│
│  ├─ documents           │              │  │ Agent 1: Sanitizer (PII)        ││
│  ├─ activity_logs       │              │  │ Agent 2: Classifier             ││
│  ├─ ai_decisions        │              │  │ Agent 3: Emergency Judge        ││
│  ├─ emergency_access    │              │  │ Agent 4: Sentinel (Threat)      ││
│  ├─ escalation_requests │              │  │ Agent 5: Redactor               ││
│  └─ ...                 │              │  │ Agent 6: Adaptive Permission    ││
└─────────────────────────┘              │  │ Agent 7: Audit & Compliance     ││
                                         │  │ Agent 8: Learning Optimizer     ││
                                         │  └─────────────────────────────────┘│
                                         │  Base URL: cmrlvaultai.proudlypresents.in │
                                         └─────────────────────────────────────┘
```

---

## 🤖 THE 8 AI AGENTS - DETAILED BREAKDOWN

### Agent 1: Sanitizer Agent 🧹
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-1-sanitizer`

**Purpose:** Detects and redacts Personally Identifiable Information (PII) from uploaded documents.

**When Called:**
- Document upload (before classification)

**Input:**
```json
{
  "text": "Document content to scan",
  "fileId": "doc-uuid",
  "fileName": "contract.pdf"
}
```

**Output:**
```json
{
  "success": true,
  "sanitizedText": "Content with [REDACTED-AADHAR] markers",
  "piiFound": [
    {"type": "AADHAR", "count": 2, "samples": ["234****89"]},
    {"type": "PHONE", "count": 3, "samples": ["+91 98XX XXX890"]},
    {"type": "EMAIL", "count": 1, "samples": ["j***@cmrl.gov"]}
  ],
  "piiCount": 6,
  "riskScore": 55,
  "needsReview": true
}
```

**PII Types Detected:**
- Aadhaar numbers (12-digit Indian ID)
- PAN numbers (XXXXX0000X format)
- Phone numbers (Indian format)
- Email addresses
- Bank account numbers
- Credit card numbers
- Passport numbers
- Vehicle registration numbers

---

### Agent 2: Classifier Agent 📊
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-2-classifier`

**Purpose:** AI-powered document classification that assigns security levels and categorizes content.

**When Called:**
- After sanitization during document upload

**Input:**
```json
{
  "sanitizedText": "Sanitized document content",
  "fileId": "doc-uuid",
  "fileName": "tender_notice.pdf"
}
```

**Output:**
```json
{
  "success": true,
  "documentType": "TENDER",
  "securityLevel": 4,
  "clearanceName": "RESTRICTED",
  "department": "Procurement",
  "sensitiveKeywords": ["confidential bid", "estimated cost", "vendor details"],
  "riskScore": 72,
  "summary": [
    "Tender for electrical equipment procurement",
    "Estimated budget: ₹50 lakhs",
    "Submission deadline: March 2026"
  ]
}
```

**Document Types:**
| Type | Description | Typical Level |
|------|-------------|---------------|
| TENDER | Procurement bids | 3-4 |
| BLUEPRINT | Engineering drawings | 4-5 |
| MEMO | Internal communications | 2-3 |
| HR | Personnel records | 3-4 |
| CONTRACT | Legal agreements | 3-4 |
| REPORT | Analysis documents | 2-3 |
| FINANCIAL | Budget/accounts | 4-5 |
| LEGAL | Legal documentation | 4-5 |
| OTHER | Uncategorized | 2-3 |

**Security Levels:**
| Level | Name | Description |
|-------|------|-------------|
| 1 | PUBLIC | Open access |
| 2 | INTERNAL | Organization-wide |
| 3 | CONFIDENTIAL | Department-limited |
| 4 | RESTRICTED | Role-specific |
| 5 | SECRET | Highest clearance |

---

### Agent 3: Emergency Judge Agent 🚨
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-3-emergency`

**Purpose:** Evaluates "break-glass" emergency access requests when users need documents above their clearance level.

**When Called:**
- User requests emergency access via EmergencyModal
- User clicks "Request Access" on restricted document

**Input:**
```json
{
  "userId": "user-uuid",
  "userRole": "ENGINEER",
  "userDepartment": "Operations",
  "documentName": "Station_Blueprint_L2.pdf",
  "documentId": "doc-uuid",
  "documentLevel": 5,
  "userLocation": "Chennai Central Station",
  "justification": "Emergency repair needed at platform junction. Station blueprint required to identify electrical conduits before excavation.",
  "timestamp": "2026-02-02T15:30:00Z"
}
```

**Output:**
```json
{
  "success": true,
  "approved": true,
  "reason": "Justification matches emergency operational scenario. Temporary access granted.",
  "conditions": [
    "Access limited to structural sections only",
    "No download permitted",
    "Session monitored by Sentinel"
  ],
  "tokenId": "EMG-1706889000-ABCD1234",
  "expiresAt": "2026-02-02T16:30:00Z",
  "durationMinutes": 60,
  "riskAssessment": {
    "legitimacy": 85,
    "urgency": 92,
    "contextMatch": 78,
    "overallScore": 85
  }
}
```

**Decision Factors:**
- Justification word count (minimum 10 words required)
- Role-department alignment
- Time of request (after-hours flagged)
- User's risk score and violation history
- Document sensitivity level
- Clearance gap (user level vs document level)

---

### Agent 4: Sentinel Agent 🛡️
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-4-sentinel`

**Purpose:** Behavioral threat profiling that analyzes user activity patterns to detect suspicious behavior.

**When Called:**
- Background monitor (every 5 minutes)
- After high-severity events
- During threat simulation
- Manual trigger by Directors

**Input:**
```json
{
  "userId": "user-uuid",
  "userRole": "ANALYST",
  "activities": [
    {"action": "VIEW", "timestamp": "2026-02-02T10:00:00Z", "resourceType": "DOCUMENT"},
    {"action": "DOWNLOAD", "timestamp": "2026-02-02T10:01:00Z", "resourceType": "DOCUMENT"},
    {"action": "DOWNLOAD", "timestamp": "2026-02-02T10:01:30Z", "resourceType": "DOCUMENT"},
    {"action": "VIEW", "timestamp": "2026-02-02T10:02:00Z", "resourceType": "DOCUMENT"},
    {"action": "ACCESS_DENIED", "timestamp": "2026-02-02T10:03:00Z", "severity": "HIGH"}
  ],
  "currentAction": {"type": "DOWNLOAD", "resourceId": "doc-uuid"}
}
```

**Output:**
```json
{
  "success": true,
  "threatLevel": "HIGH",
  "threatScore": 78,
  "recommendation": "RESTRICT",
  "reason": "Burst download pattern detected with access denial attempts",
  "patternsDetected": 3,
  "patterns": [
    {"pattern": "BURST_ACTIVITY", "severity": "HIGH", "description": "5 actions in 3 minutes", "score": 35},
    {"pattern": "CLEARANCE_PROBING", "severity": "MEDIUM", "description": "Access denied attempts", "score": 25},
    {"pattern": "BULK_DOWNLOAD", "severity": "HIGH", "description": "Multiple rapid downloads", "score": 30}
  ],
  "recommendations": [
    "Enable enhanced monitoring for this user",
    "Review recent downloads for data exfiltration",
    "Consider temporary access restriction"
  ],
  "analysisStats": {
    "activitiesAnalyzed": 5,
    "timeframeMinutes": 3,
    "departmentsAccessed": 2,
    "failedAttempts": 1
  },
  "currentActionAllowed": false
}
```

**Threat Levels:**
| Level | Score Range | Action |
|-------|-------------|--------|
| LOW | 0-25 | Allow normal access |
| MEDIUM | 26-50 | Flag user for monitoring |
| HIGH | 51-75 | Restrict access, alert admin |
| CRITICAL | 76-100 | Suspend account immediately |

**Patterns Detected:**
- BURST_ACTIVITY - Too many actions in short time
- CLEARANCE_PROBING - Repeated access to restricted docs
- BULK_DOWNLOAD - Mass document downloads
- UNUSUAL_HOURS - After-hours access
- LATERAL_MOVEMENT - Cross-department access
- FAILED_AUTH - Multiple login failures

---

### Agent 5: Redactor Agent ✂️
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-5-redactor`

**Purpose:** Role-adaptive content redaction that shows users only what their clearance permits.

**When Called:**
- User views document below their clearance
- Emergency access with partial grant
- Document preview requests

**Input:**
```json
{
  "content": "Full document content",
  "userClearance": 2,
  "userRole": "ANALYST",
  "documentClearance": 4,
  "documentType": "FINANCIAL",
  "fileId": "doc-uuid",
  "fileName": "budget_report.pdf"
}
```

**Output:**
```json
{
  "success": true,
  "accessGranted": true,
  "accessLevel": "REDACTED",
  "content": "Project Overview: Metro Line 2 Extension\n\n[REDACTED - FINANCIAL DETAILS - LEVEL 4 REQUIRED]\n\nTimeline: 2026-2028\n\n[REDACTED - BUDGET ALLOCATION - LEVEL 4 REQUIRED]\n\nApproved by: [REDACTED - LEVEL 3 REQUIRED]",
  "totalRedactions": 3,
  "redactedSections": [
    {"category": "Financial Information", "count": 2, "requiredClearance": 4, "clearanceName": "RESTRICTED"},
    {"category": "Personnel Names", "count": 1, "requiredClearance": 3, "clearanceName": "CONFIDENTIAL"}
  ],
  "summary": "Partial access granted. 3 sections require higher clearance."
}
```

**Access Levels:**
| Level | Description |
|-------|-------------|
| FULL | Complete document access |
| PARTIAL | Some sections visible |
| REDACTED | Significant redaction |
| HEAVILY_REDACTED | Minimal content visible |
| DENIED | No access granted |

---

### Agent 6: Adaptive Permission Agent 🧠
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-6-adaptive`

**Purpose:** Dynamic, context-aware access control that goes beyond static clearance checks.

**When Called:**
- Document VIEW request
- Document DOWNLOAD request
- Emergency access pre-screening

**Input:**
```json
{
  "userId": "user-uuid",
  "userRole": "ENGINEER",
  "userClearance": 3,
  "resourceId": "doc-uuid",
  "resourceType": "DOCUMENT",
  "resourceLevel": 3,
  "action": "VIEW",
  "context": {
    "recentActivityCount": 15,
    "userRiskScore": 25,
    "userViolationCount": 0,
    "userFlagged": false,
    "timeOfDay": 14,
    "dayOfWeek": 1,
    "documentType": "BLUEPRINT",
    "documentDepartment": "Engineering"
  },
  "timestamp": "2026-02-02T14:30:00Z"
}
```

**Output:**
```json
{
  "success": true,
  "accessDecision": "GRANT",
  "adaptations": [
    {"type": "department_match", "description": "User department matches document", "applied": true},
    {"type": "time_check", "description": "Within normal working hours", "applied": true}
  ],
  "conditions": [],
  "temporaryElevation": {
    "granted": false,
    "duration": null,
    "reason": null
  },
  "reasoning": "User has appropriate clearance, low risk score, no violations, and is accessing within normal hours. Access granted.",
  "confidence": 92
}
```

**Adaptive Factors:**
| Factor | Impact |
|--------|--------|
| Risk Score > 50 | May deny even with clearance |
| Flagged User | Stricter evaluation |
| After Hours (22:00-06:00) | Extra scrutiny |
| Weekend Access | Flagged for review |
| Cross-Department | Requires justification |
| Violation History | Reduced trust |
| Burst Activity | Temporary restriction |

**Decisions:**
- **GRANT** - Access allowed
- **CONDITIONAL** - Access with limitations
- **ESCALATE** - Requires admin approval
- **DENY** - Access blocked

---

### Agent 7: Audit & Compliance Agent 📋
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-7-audit`

**Purpose:** Comprehensive logging and compliance monitoring for regulatory requirements.

**When Called:**
- Document upload
- Document access (view/download)
- Access denial events
- User actions (suspend/flag/escalate)
- Emergency access grants

**Input:**
```json
{
  "eventType": "DOCUMENT_ACCESS",
  "userId": "user-uuid",
  "userRole": "SUPERVISOR",
  "resourceId": "doc-uuid",
  "resourceType": "DOCUMENT",
  "action": "VIEW",
  "outcome": "GRANTED",
  "details": {
    "accessLevel": "FULL",
    "adaptiveDecision": "GRANT"
  },
  "requestAnalysis": true,
  "timestamp": "2026-02-02T14:30:00Z"
}
```

**Output:**
```json
{
  "success": true,
  "auditId": "AUD-20260202-143000-ABCD",
  "complianceStatus": "COMPLIANT",
  "riskIndicators": [],
  "recommendations": [],
  "insights": {
    "accessPattern": "Normal operational access",
    "complianceScore": 100
  }
}
```

**Event Types Logged:**
- DOCUMENT_UPLOAD
- DOCUMENT_ACCESS
- DOCUMENT_DELETED
- ACCESS_DENIED
- DOWNLOAD_DENIED
- EMERGENCY_ACCESS_GRANTED
- EMERGENCY_ACCESS_BLOCKED
- USER_SUSPENDED
- USER_FLAGGED
- ESCALATION_CREATED
- ESCALATION_RESOLVED

**Compliance Statuses:**
- COMPLIANT - Within policy
- WARNING - Potential issue
- VIOLATION - Policy breach

---

### Agent 8: Learning & Optimizer Agent 📈
**Endpoint:** `https://cmrlvaultai.proudlypresents.in/webhook/agent-8-optimizer`

**Purpose:** Analyzes access patterns to recommend permission optimizations and identify over/under-permissioned users.

**When Called:**
- Admin requests optimization analysis
- Scheduled weekly analysis
- After significant access pattern changes

**Input:**
```json
{
  "analysisType": "FULL",
  "userId": null,
  "role": "ENGINEER",
  "resourceType": "DOCUMENT",
  "timeRangeDays": 30,
  "includeRecommendations": true
}
```

**Output:**
```json
{
  "success": true,
  "analysisType": "ROLE_OPTIMIZATION",
  "findings": [
    {
      "type": "OVER_PERMISSIONED",
      "description": "3 engineers have Level 4 access but only access Level 2 documents",
      "impact": "Potential security risk"
    },
    {
      "type": "UNDER_PERMISSIONED",
      "description": "2 supervisors frequently request emergency access to HR documents",
      "impact": "Operational inefficiency"
    }
  ],
  "recommendations": [
    {
      "priority": "HIGH",
      "title": "Reduce engineer clearance",
      "description": "Consider reducing clearance for engineers who haven't accessed high-level docs in 30 days",
      "action": "Review and adjust clearance levels"
    },
    {
      "priority": "MEDIUM",
      "title": "Grant HR access to supervisors",
      "description": "Add HR document access to supervisor role to reduce emergency requests",
      "action": "Update role permissions"
    }
  ],
  "optimizationScore": 72,
  "potentialRiskReduction": "23%"
}
```

**Analysis Types:**
- FULL - Complete system analysis
- ROLE_OPTIMIZATION - By role
- USER_OPTIMIZATION - Individual user
- RESOURCE_OPTIMIZATION - By document type
- ACCESS_PATTERNS - Usage patterns

---

## 📂 Database Schema

### Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'STAFF',
    clearance_level INTEGER DEFAULT 1,
    department VARCHAR(100),
    location VARCHAR(255),
    suspended BOOLEAN DEFAULT FALSE,
    suspension_reason TEXT,
    flagged BOOLEAN DEFAULT FALSE,
    flagged_reason TEXT,
    violation_count INTEGER DEFAULT 0,
    risk_score INTEGER DEFAULT 0,
    created_at TIMESTAMP,
    last_login_at TIMESTAMP
);
```

### Documents Table
```sql
CREATE TABLE documents (
    id UUID PRIMARY KEY,
    name VARCHAR(500) NOT NULL,
    file_type VARCHAR(100),
    file_size BIGINT,
    storage_path VARCHAR(1000),
    security_level INTEGER DEFAULT 3,
    classification VARCHAR(50),
    department VARCHAR(100),
    summary TEXT[],
    keywords TEXT[],
    status VARCHAR(50) DEFAULT 'SCANNING',
    sanitized BOOLEAN DEFAULT FALSE,
    sanitized_text TEXT,
    original_text TEXT,
    uploaded_by UUID REFERENCES users(id),
    ai_classification JSONB,
    created_at TIMESTAMP
);
```

### AI Decisions Table
```sql
CREATE TABLE ai_decisions (
    id UUID PRIMARY KEY,
    document_id VARCHAR(255),
    document_name VARCHAR(500),
    agent_type VARCHAR(50) NOT NULL,
    decision JSONB NOT NULL,
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    user_role VARCHAR(50),
    reviewed BOOLEAN DEFAULT FALSE,
    overridden BOOLEAN DEFAULT FALSE,
    original_decision JSONB,
    notes TEXT,
    timestamp TIMESTAMP
);
```

### Activity Logs Table
```sql
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    user_role VARCHAR(50),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id VARCHAR(255),
    resource_name VARCHAR(500),
    details JSONB,
    severity VARCHAR(20) DEFAULT 'LOW',
    timestamp TIMESTAMP
);
```

### Emergency Access Table
```sql
CREATE TABLE emergency_access (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    document_name VARCHAR(500),
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    access_type VARCHAR(20),
    expires_at TIMESTAMP,
    ai_reason TEXT,
    justification TEXT,
    token_id VARCHAR(100),
    legitimacy_score INTEGER,
    urgency_score INTEGER,
    created_at TIMESTAMP
);
```

### Escalation Requests Table
```sql
CREATE TABLE escalation_requests (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    document_name VARCHAR(500),
    requester_id UUID REFERENCES users(id),
    requester_email VARCHAR(255),
    requester_role VARCHAR(50),
    justification TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING',
    reviewer_id UUID,
    reviewer_email VARCHAR(255),
    review_notes TEXT,
    access_type VARCHAR(20),
    access_duration_minutes INTEGER,
    created_at TIMESTAMP
);
```

---

## 🖥️ Frontend Components

### Pages
| Page | Path | Description |
|------|------|-------------|
| Login | `/login` | User authentication |
| Signup | `/signup` | New user registration |
| Dashboard | `/` | Main application (3 tabs) |

### Dashboard Tabs
| Tab | Component | Features |
|-----|-----------|----------|
| Documents | DocumentGrid | Upload, view, download, delete documents |
| Command Center | CommandCenter | AI agents status, activity feed, recommendations |
| Administration | AdminPanel | User management, AI decisions, escalations, settings |

### Key Components
| Component | Purpose |
|-----------|---------|
| DocumentGrid | Displays all documents with filtering |
| DocumentViewer | View document content with access control |
| UploadZone | Drag-and-drop file upload |
| EmergencyModal | Request emergency access |
| CommandCenter | Unified monitoring dashboard |
| AdminPanel | Admin controls with sub-tabs |
| AIDecisionTrail | View AI decisions for a document |
| CountdownTimer | Emergency access expiration timer |

---

## 🔐 Role-Based Access Control

### User Roles
| Role | Clearance | Capabilities |
|------|-----------|--------------|
| STAFF | Level 1 | View PUBLIC documents only |
| ANALYST | Level 2 | View INTERNAL documents |
| ENGINEER | Level 3 | View CONFIDENTIAL documents |
| SUPERVISOR | Level 4 | View RESTRICTED, manage escalations |
| DIRECTOR | Level 5 | Full access, override AI, manage users |

### Demo Accounts
| Email | Password | Role | Clearance |
|-------|----------|------|-----------|
| director@cmrl.gov | demo123 | DIRECTOR | 5 |
| supervisor@cmrl.gov | demo123 | SUPERVISOR | 4 |
| engineer@cmrl.gov | demo123 | ENGINEER | 3 |
| analyst@cmrl.gov | demo123 | ANALYST | 2 |
| staff@cmrl.gov | demo123 | STAFF | 1 |

---

## 🔄 Document Processing Pipeline

```
User Uploads Document
        │
        ▼
┌───────────────────┐
│ Save to Storage   │
│ Status: SCANNING  │
└───────────────────┘
        │
        ▼
┌───────────────────┐
│ Agent 1: Sanitizer│  ──→  Detect & redact PII
│ Status: SANITIZING│
└───────────────────┘
        │
        ▼
┌───────────────────┐
│ Agent 2: Classifier│ ──→  Assign security level & type
│ Status: CLASSIFYING│
└───────────────────┘
        │
        ▼
┌───────────────────┐
│ Agent 7: Audit    │  ──→  Log upload event
│ Status: READY     │
└───────────────────┘
        │
        ▼
   Document Ready
```

---

## 🚨 Access Control Flow

```
User Requests Document Access
        │
        ▼
┌───────────────────────────┐
│ Agent 6: Adaptive Permission │
│ Evaluate user context      │
└───────────────────────────┘
        │
    ┌───┴───┐
    │       │
  DENY    GRANT
    │       │
    ▼       ▼
Return   Check Clearance
Error    Level Match?
            │
        ┌───┴───┐
        │       │
       NO      YES
        │       │
        ▼       ▼
┌──────────────┐ ┌──────────────┐
│ Agent 5:     │ │ Grant Full   │
│ Redactor     │ │ Access       │
│ (Partial)    │ │              │
└──────────────┘ └──────────────┘
        │               │
        └───────┬───────┘
                │
                ▼
        ┌───────────────┐
        │ Agent 7: Audit│
        │ Log access    │
        └───────────────┘
```

---

## 🛡️ Threat Detection Flow

```
Background Monitor (Every 5 Minutes)
        │
        ▼
┌───────────────────────────┐
│ Collect Recent Activities │
│ for All Users             │
└───────────────────────────┘
        │
        ▼
┌───────────────────────────┐
│ Agent 4: Sentinel         │
│ Analyze Each User         │
└───────────────────────────┘
        │
        ▼
   Threat Level?
        │
  ┌─────┼─────┬─────┐
  │     │     │     │
 LOW  MEDIUM HIGH CRITICAL
  │     │     │     │
  ▼     ▼     ▼     ▼
 OK   Flag  Restrict Suspend
      User  Access   Account
```

---

## 📊 API Endpoints Summary

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/login | User login |
| POST | /api/auth/signup | User registration |
| GET | /api/auth/me | Get current user |

### Documents
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/documents | List all documents |
| POST | /api/documents/upload | Upload document |
| GET | /api/documents/{id} | Get document details |
| GET | /api/documents/{id}/content | Get document content |
| GET | /api/documents/{id}/download | Download document |
| DELETE | /api/documents/{id} | Delete document |

### Emergency Access
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/emergency/request | Request emergency access |
| GET | /api/emergency/active | Get active grants |
| GET | /api/emergency/grants | List all grants |

### Escalations
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/escalations | Create escalation |
| GET | /api/escalations | List escalations |
| GET | /api/escalations/pending | Get pending |
| POST | /api/escalations/{id}/resolve | Approve/deny |

### AI Decisions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/ai-decisions | List decisions |
| GET | /api/ai-decisions/{id} | Get decision |
| POST | /api/ai-decisions/{id}/override | Override decision |
| POST | /api/ai-decisions/{id}/review | Mark reviewed |

### Users (Admin)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/users | List users |
| POST | /api/users/{id}/suspend | Suspend user |
| POST | /api/users/{id}/unsuspend | Unsuspend user |
| POST | /api/users/{id}/flag | Flag user |
| POST | /api/users/{id}/unflag | Unflag user |

### Agents
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/agents/status | Get all agent status |
| GET | /api/agents/realtime-stats | Real-time statistics |
| POST | /api/agents/adaptive-permission/evaluate | Test Agent 6 |
| POST | /api/agents/audit/analyze | Run Agent 7 analysis |
| POST | /api/agents/optimizer/analyze | Run Agent 8 analysis |

---

## 🚀 Deployment

### Docker Services
```yaml
services:
  frontend:
    image: cmrlvaultai20-frontend
    ports: ["3000:80"]
    
  backend:
    image: cmrlvaultai20-backend
    ports: ["8000:8000"]
    depends_on: [db]
    
  db:
    image: postgres:15-alpine
    ports: ["5432:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]
```

### Environment Variables
| Variable | Description |
|----------|-------------|
| DATABASE_URL | PostgreSQL connection |
| JWT_SECRET | JWT signing key |
| N8N_BASE_URL | n8n webhook base |
| CORS_ORIGINS | Allowed origins |

---

## 🎯 Competition Demo Flow

1. **Login** as different roles to show access levels
2. **Upload** a document → Watch Agents 1 & 2 process it
3. **View** a restricted document as lower-clearance user → See Agent 5 redaction
4. **Request Emergency Access** → Agent 3 evaluates justification
5. **Click "Demo Threat"** → Agent 4 detects patterns and suspends account
6. **Login as Director** → Override AI decisions, manage users
7. **View Command Center** → Show all 8 agents working together
8. **Test Agents** → Click test buttons to see real-time AI responses

---

## 🏅 Key Differentiators

1. **8 Specialized AI Agents** - Not one monolithic AI, but 8 purpose-built agents
2. **Zero-Touch Security** - Fully automated document classification and access control
3. **Adaptive Permissions** - Context-aware access that considers behavior, not just clearance
4. **Real-Time Threat Detection** - Sentinel monitors every 5 minutes automatically
5. **Human-in-the-Loop** - Directors can override AI decisions with full audit trail
6. **Enterprise-Grade** - Built for metro infrastructure document security

---
