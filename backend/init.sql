-- CMRLVault AI - PostgreSQL Database Schema
-- This file is automatically run on container startup

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Table: users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'STAFF',
    roles TEXT[] DEFAULT ARRAY['STAFF'],
    clearance_level INTEGER NOT NULL DEFAULT 1 CHECK (clearance_level BETWEEN 1 AND 5),
    department VARCHAR(100),
    location VARCHAR(255),
    
    -- Suspension fields
    suspended BOOLEAN DEFAULT FALSE,
    suspension_reason TEXT,
    suspended_at TIMESTAMP,
    suspended_by UUID,
    suspended_until TIMESTAMP,
    
    -- Flagging (warning before suspension)
    flagged BOOLEAN DEFAULT FALSE,
    flagged_reason TEXT,
    flagged_at TIMESTAMP,
    flagged_by UUID,
    
    -- Risk tracking
    violation_count INTEGER DEFAULT 0,
    risk_score INTEGER DEFAULT 0 CHECK (risk_score BETWEEN 0 AND 100),
    last_violation_at TIMESTAMP,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_suspended ON users(suspended);
CREATE INDEX IF NOT EXISTS idx_users_flagged ON users(flagged);
CREATE INDEX IF NOT EXISTS idx_users_risk_score ON users(risk_score);

-- Table: documents
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(500) NOT NULL,
    file_type VARCHAR(100),
    file_size BIGINT,
    storage_path VARCHAR(1000),
    storage_url VARCHAR(1000),
    
    -- Classification
    security_level INTEGER NOT NULL DEFAULT 3 CHECK (security_level BETWEEN 1 AND 5),
    classification VARCHAR(50),
    department VARCHAR(100),
    summary TEXT[],
    keywords TEXT[],
    
    -- Processing status
    status VARCHAR(50) DEFAULT 'SCANNING',
    sanitized BOOLEAN DEFAULT FALSE,
    sanitized_text TEXT,
    original_text TEXT,
    
    -- Upload info
    uploaded_by UUID REFERENCES users(id),
    uploaded_by_email VARCHAR(255),
    
    -- AI classification metadata
    ai_classification JSONB,
    
    -- Timestamps
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_documents_security_level ON documents(security_level);
CREATE INDEX IF NOT EXISTS idx_documents_uploaded_by ON documents(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_uploaded_at ON documents(uploaded_at DESC);

-- Table: emergency_access
CREATE TABLE IF NOT EXISTS emergency_access (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    document_name VARCHAR(500),
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    
    access_type VARCHAR(20) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    redacted_content TEXT,
    ai_reason TEXT,
    
    -- Emergency request details
    justification TEXT,
    token_id VARCHAR(100),
    
    -- AI evaluation scores
    legitimacy_score INTEGER,
    urgency_score INTEGER,
    context_match_score INTEGER,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_emergency_access_user_id ON emergency_access(user_id);
CREATE INDEX IF NOT EXISTS idx_emergency_access_expires_at ON emergency_access(expires_at);
CREATE INDEX IF NOT EXISTS idx_emergency_access_document_id ON emergency_access(document_id);

-- Table: ai_decisions
CREATE TABLE IF NOT EXISTS ai_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id VARCHAR(255),
    document_name VARCHAR(500),
    
    agent_type VARCHAR(50) NOT NULL,
    decision JSONB NOT NULL,
    
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    user_role VARCHAR(50),
    
    -- Review status
    reviewed BOOLEAN DEFAULT FALSE,
    reviewed_by UUID,
    reviewed_at TIMESTAMP,
    
    -- Override info
    overridden BOOLEAN DEFAULT FALSE,
    original_decision JSONB,
    notes TEXT,
    
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_decisions_agent_type ON ai_decisions(agent_type);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_user_id ON ai_decisions(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_timestamp ON ai_decisions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ai_decisions_reviewed ON ai_decisions(reviewed);

-- Table: activity_logs
CREATE TABLE IF NOT EXISTS activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    user_email VARCHAR(255),
    user_role VARCHAR(50),
    
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id VARCHAR(255),
    resource_name VARCHAR(500),
    
    details JSONB,
    severity VARCHAR(20),
    
    ip_address VARCHAR(50),
    user_agent TEXT,
    
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_logs_timestamp ON activity_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_resource_type ON activity_logs(resource_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_severity ON activity_logs(severity);

-- Table: escalation_requests
CREATE TABLE IF NOT EXISTS escalation_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID REFERENCES documents(id),
    document_name VARCHAR(500),
    
    requester_id UUID REFERENCES users(id),
    requester_email VARCHAR(255),
    requester_role VARCHAR(50),
    requester_clearance INTEGER,
    
    justification TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING',
    
    reviewer_id UUID,
    reviewer_email VARCHAR(255),
    reviewed_at TIMESTAMP,
    review_notes TEXT,
    
    access_type VARCHAR(20),
    access_duration_minutes INTEGER,
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_escalation_requests_status ON escalation_requests(status);
CREATE INDEX IF NOT EXISTS idx_escalation_requests_requester_id ON escalation_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_escalation_requests_created_at ON escalation_requests(created_at DESC);

-- Insert demo users with bcrypt hashed password for 'demo123'
-- Using PostgreSQL dollar-quoting ($HASH$...$HASH$) to avoid shell escaping issues
INSERT INTO users (email, password_hash, role, roles, clearance_level, department, location)
VALUES 
    ('director@cmrl.gov.in', $HASH$$2b$12$mTzxtiU1mXc5B67e5syOJOsY.dK7f8npwmDX5aLnBJfVBYCcJFhfu$HASH$, 'DIRECTOR', ARRAY['DIRECTOR'], 5, 'Executive', 'CMRL HQ'),
    ('supervisor@cmrl.gov.in', $HASH$$2b$12$mTzxtiU1mXc5B67e5syOJOsY.dK7f8npwmDX5aLnBJfVBYCcJFhfu$HASH$, 'SUPERVISOR', ARRAY['SUPERVISOR'], 4, 'Operations', 'Control Room'),
    ('engineer@cmrl.gov.in', $HASH$$2b$12$mTzxtiU1mXc5B67e5syOJOsY.dK7f8npwmDX5aLnBJfVBYCcJFhfu$HASH$, 'ENGINEER', ARRAY['ENGINEER'], 3, 'Engineering', 'Depot'),
    ('analyst@cmrl.gov.in', $HASH$$2b$12$mTzxtiU1mXc5B67e5syOJOsY.dK7f8npwmDX5aLnBJfVBYCcJFhfu$HASH$, 'ANALYST', ARRAY['ANALYST'], 2, 'Analysis', 'Office'),
    ('staff@cmrl.gov.in', $HASH$$2b$12$mTzxtiU1mXc5B67e5syOJOsY.dK7f8npwmDX5aLnBJfVBYCcJFhfu$HASH$, 'STAFF', ARRAY['STAFF'], 1, 'Administration', 'Office')
ON CONFLICT (email) DO NOTHING;
