# CMRLVault AI 2.0

**Zero-Touch Document Security Platform for Chennai Metro Rail Limited**

---

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for local frontend development)
- Python 3.11+ (for local backend development)

### Running with Docker

```bash
# Start all services
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down

# Rebuild after changes
docker compose build && docker compose up -d
```

**Services:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- PostgreSQL: localhost:5432

### Demo Accounts

| Role | Email | Password | Clearance |
|------|-------|----------|-----------|
| Director | director@cmrl.gov | demo123 | Level 5 (SECRET) |
| Supervisor | supervisor@cmrl.gov | demo123 | Level 4 (RESTRICTED) |
| Engineer | engineer@cmrl.gov | demo123 | Level 3 (CONFIDENTIAL) |
| Analyst | analyst@cmrl.gov | demo123 | Level 2 (INTERNAL) |
| Staff | staff@cmrl.gov | demo123 | Level 1 (PUBLIC) |

---

## 🤖 8 AI Agents

All agents are hosted on n8n at `https://cmrlvaultai.proudlypresents.in/webhook/`

| # | Agent | Purpose | Trigger |
|---|-------|---------|---------|
| 1 | **Sanitizer** | PII detection & redaction (Aadhaar, PAN, phones) | Document upload |
| 2 | **Classifier** | AI document classification & security level | After sanitization |
| 3 | **Emergency Judge** | Break-glass access evaluation | Emergency requests |
| 4 | **Sentinel** | Behavioral threat detection | Background (5 min) |
| 5 | **Redactor** | Role-adaptive content redaction | Document view |
| 6 | **Adaptive Permission** | Context-aware access control | Every access request |
| 7 | **Audit & Compliance** | Comprehensive logging | All events |
| 8 | **Learning Optimizer** | Permission optimization recommendations | Admin analysis |

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React 18 + TypeScript + Vite)            │
│  ┌────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │   Documents    │  │ Command Center  │  │    Administration       │  │
│  │   - Upload     │  │ - Agent Status  │  │ - User Management       │  │
│  │   - View/DL    │  │ - Activity Feed │  │ - AI Decision Override  │  │
│  │   - Emergency  │  │ - Recommendations│ │ - Escalations           │  │
│  └────────────────┘  └─────────────────┘  └─────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        BACKEND (FastAPI + Python 3.11)                  │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │ /auth  /documents  /users  /emergency  /escalations  /agents    │   │
│  │ /ai-decisions  /activity  /sentinel  /admin  /simulation        │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                    │                                    │
│  Background Monitor: Sentinel scans all users every 5 minutes          │
└────────────────────────────────────────────────────────────────────────┘
           │                                              │
           ▼                                              ▼
┌─────────────────────────┐              ┌────────────────────────────────┐
│     PostgreSQL 15       │              │    8 AI AGENTS (n8n Hosted)    │
│  ├─ users               │              │    cmrlvaultai.proudlypresents │
│  ├─ documents           │              │    .in/webhook/agent-{1-8}-*   │
│  ├─ activity_logs       │              └────────────────────────────────┘
│  ├─ ai_decisions        │
│  ├─ emergency_access    │
│  └─ escalation_requests │
└─────────────────────────┘
```

---

## 🔐 Security Features

### Document Classification (5 Levels)
| Level | Name | Access |
|-------|------|--------|
| 1 | PUBLIC | Everyone |
| 2 | INTERNAL | Organization-wide |
| 3 | CONFIDENTIAL | Department-limited |
| 4 | RESTRICTED | Supervisor+ only |
| 5 | SECRET | Director only |

### Access Control Flow
1. **Agent 6 (Adaptive Permission)** evaluates context (risk score, time, behavior)
2. If DENY → Block access with AI reasoning
3. If GRANT → Check clearance level
4. If insufficient clearance → **Agent 5 (Redactor)** provides partial view
5. **Agent 7 (Audit)** logs everything

### Threat Detection
- **Agent 4 (Sentinel)** runs every 5 minutes
- Detects: Burst activity, clearance probing, bulk downloads, unusual hours
- Actions: Monitor → Flag → Restrict → **Auto-Suspend**

### Violation Tracking
| Risk Score | Action |
|------------|--------|
| 0-49 | Normal |
| 50-79 | Auto-flagged |
| 80-100 | Auto-suspended |

---

## 📁 Project Structure

```
CMRLVault AI 2.0/
├── backend/
│   ├── api/                # 11 API route modules
│   │   ├── auth.py         # Login, signup, JWT
│   │   ├── documents.py    # Upload, view, download
│   │   ├── emergency.py    # Break-glass access
│   │   ├── escalations.py  # Access elevation requests
│   │   ├── agents.py       # Agent testing & stats
│   │   ├── sentinel.py     # Threat simulation
│   │   └── ...
│   ├── core/               # Security, database, permissions
│   ├── models/             # 6 SQLAlchemy models
│   ├── schemas/            # Pydantic request/response
│   ├── services/           
│   │   ├── n8n_agents.py   # All 8 agent integrations
│   │   ├── pdf_extractor.py
│   │   ├── pdf_generator.py
│   │   └── background_monitor.py
│   ├── main.py
│   ├── config.py
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/            # API client (typed)
│   │   ├── components/     # 10 React components
│   │   │   ├── CommandCenter.tsx
│   │   │   ├── AdminPanel.tsx
│   │   │   ├── DocumentViewer.tsx
│   │   │   └── ...
│   │   ├── pages/          # Login, Signup, Dashboard
│   │   └── store/          # Zustand state
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── PROJECT_DESCRIPTION.md  # Detailed documentation
└── README.md
```

---

## 🎯 Demo Flow (For Competition)

### 1. Document Upload Pipeline
```
Login as engineer@cmrl.gov → Upload PDF → 
Watch status: SCANNING → SANITIZING → CLASSIFYING → READY
See AI-assigned security level and classification
```

### 2. Access Control Demo
```
Login as staff@cmrl.gov (Level 1) → 
Try to view a Level 4 document → 
See "Access Denied by Adaptive Permission Agent" → 
Click "Request Access Escalation" → Submit justification
```

### 3. Emergency Access Demo
```
Login as analyst@cmrl.gov → 
Click "Request Access" on restricted doc →
Write emergency justification (10+ words) →
Agent 3 evaluates → Grants 60-min redacted access
```

### 4. Threat Detection Demo
```
Any user → Click "Demo Threat" button →
Agent 4 detects CRITICAL threat patterns →
Account auto-suspended → Logged out
```

### 5. Admin Override Demo
```
Login as director@cmrl.gov →
Go to Administration → AI Decisions tab →
Override any AI decision with notes
```

### 6. Command Center Demo
```
Login as supervisor or director →
Go to Command Center tab →
See all 8 agents, test buttons, activity feed
```

---

## 🛠️ Local Development

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate  # Windows
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## 📚 API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login, returns JWT |
| POST | `/api/auth/signup` | Register new user |
| GET | `/api/auth/me` | Get current user |

### Documents
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/documents` | List all documents |
| POST | `/api/documents/upload` | Upload (triggers AI) |
| GET | `/api/documents/{id}/content` | View with redaction |
| GET | `/api/documents/{id}/download` | Download file |

### Emergency & Escalations
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/emergency/request` | Request break-glass |
| POST | `/api/escalations` | Request admin approval |
| POST | `/api/escalations/{id}/resolve` | Approve/deny |

### AI Agents
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/agents/status` | All 8 agent status |
| GET | `/api/agents/realtime-stats` | Live statistics |
| POST | `/api/agents/adaptive-permission/evaluate` | Test Agent 6 |

Full Swagger docs at: http://localhost:8000/docs

---

## 🔧 Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| DATABASE_URL | postgresql://... | PostgreSQL connection |
| JWT_SECRET | (change in prod) | JWT signing key |
| N8N_BASE_URL | cmrlvaultai.proudlypresents.in | Agent webhooks |
| CORS_ORIGINS | localhost:3000,5173 | Allowed origins |

---

## 🏅 Key Differentiators

✅ **8 Specialized AI Agents** - Not one AI, but 8 purpose-built agents  
✅ **Zero-Touch Security** - Fully automated classification & access control  
✅ **Adaptive Permissions** - Context-aware (behavior, time, risk score)  
✅ **Real-Time Threat Detection** - Sentinel auto-scans every 5 minutes  
✅ **Human-in-the-Loop** - Directors can override any AI decision  
✅ **Complete Audit Trail** - Every action logged with Agent 7  
✅ **Escalation Workflow** - Users can request admin approval  
✅ **Enterprise-Grade** - Built for metro infrastructure security  

---

## 📖 Additional Documentation

See [PROJECT_DESCRIPTION.md](PROJECT_DESCRIPTION.md) for:
- Detailed agent input/output schemas
- Database schema definitions
- Complete API reference
- Flow diagrams
- Demo script for judges

---

**Built with ❤️ for Chennai Metro Rail Limited**

*THIRAN 2026 AI AGENTATHON - Team CMRLVault AI*
