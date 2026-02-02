import api from './client'
import type { User } from './auth'
export { documentsApi } from './documents'

export type { User }

export interface EmergencyAccessRequest {
    document_id: string
    justification: string
}

export interface EmergencyAccess {
    id: string
    documentId: string
    documentName: string
    userId: string
    userEmail: string
    accessType: 'full' | 'redacted'
    expiresAt: string
    grantedAt: string
    redactedContent?: string
    aiReason?: string
    justification?: string
    tokenId?: string
    legitimacyScore?: number
    urgencyScore?: number
    contextMatchScore?: number
}

export interface AIDecision {
    id: string
    documentId?: string
    documentName?: string
    agentType: 'CLASSIFIER' | 'SANITIZER' | 'EMERGENCY' | 'SENTINEL' | 'REDACTOR'
    decision: Record<string, unknown>
    userId?: string
    userEmail?: string
    userRole?: string
    reviewed: boolean
    reviewedBy?: string
    reviewedAt?: string
    overridden: boolean
    originalDecision?: Record<string, unknown>
    notes?: string
    timestamp: string
}

export interface ActivityLog {
    id: string
    userId?: string
    userEmail?: string
    userRole?: string
    action: string
    resourceType?: string
    resourceId?: string
    resourceName?: string
    details?: Record<string, unknown>
    severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
    timestamp: string
}

export interface Stats {
    totalDocuments: number
    activeUsers: number
    securityAlerts: number
    accessRequests: number
    aiClassifications: number
    systemHealth: number
    totalViolations: number
    violationsByLow: number
    violationsByMedium: number
    violationsByHigh: number
    violationsByCritical: number
    flaggedUsers: number
    highRiskUsers: number
    pendingEscalations: number
}

export interface Escalation {
    id: string
    documentId: string
    documentName: string
    requesterId: string
    requesterEmail: string
    requesterRole: string
    requesterClearance: number
    justification: string
    status: 'PENDING' | 'APPROVED' | 'DENIED'
    reviewerId?: string
    reviewerEmail?: string
    reviewedAt?: string
    reviewNotes?: string
    accessType?: string
    accessDurationMinutes?: number
    createdAt: string
}

export const emergencyApi = {
    request: async (data: EmergencyAccessRequest): Promise<EmergencyAccess> => {
        const response = await api.post('/api/emergency/request', data)
        return response.data
    },

    getActive: async (): Promise<EmergencyAccess[]> => {
        const response = await api.get('/api/emergency/active')
        return response.data
    },

    listGrants: async (): Promise<EmergencyAccess[]> => {
        const response = await api.get('/api/emergency/grants')
        return response.data
    },
}

export const aiApi = {
    list: async (agentType?: string): Promise<AIDecision[]> => {
        const params = agentType && agentType !== 'ALL' ? { agent_type: agentType } : {}
        const response = await api.get('/api/ai-decisions', { params })
        return response.data
    },

    get: async (id: string): Promise<AIDecision> => {
        const response = await api.get(`/api/ai-decisions/${id}`)
        return response.data
    },

    override: async (id: string, decision: Record<string, unknown>, notes?: string): Promise<AIDecision> => {
        const response = await api.post(`/api/ai-decisions/${id}/override`, { decision, notes })
        return response.data
    },

    markReviewed: async (id: string): Promise<void> => {
        await api.post(`/api/ai-decisions/${id}/review`)
    },
}

export const usersApi = {
    list: async (): Promise<User[]> => {
        const response = await api.get('/api/users')
        return response.data
    },

    listFlagged: async (): Promise<User[]> => {
        const response = await api.get('/api/users/flagged')
        return response.data
    },

    get: async (id: string): Promise<User> => {
        const response = await api.get(`/api/users/${id}`)
        return response.data
    },

    suspend: async (id: string, reason: string, durationHours?: number): Promise<User> => {
        const response = await api.post(`/api/users/${id}/suspend`, {
            reason,
            duration_hours: durationHours,
        })
        return response.data.user
    },

    unsuspend: async (id: string): Promise<User> => {
        const response = await api.post(`/api/users/${id}/unsuspend`)
        return response.data.user
    },

    flag: async (id: string, reason: string): Promise<User> => {
        const response = await api.post(`/api/users/${id}/flag`, { reason })
        return response.data.user
    },

    unflag: async (id: string): Promise<User> => {
        const response = await api.post(`/api/users/${id}/unflag`)
        return response.data.user
    },

    resetViolations: async (id: string): Promise<User> => {
        const response = await api.post(`/api/users/${id}/reset-violations`)
        return response.data.user
    },

    changeRole: async (id: string, role: string, clearanceLevel?: number): Promise<User> => {
        const response = await api.put(`/api/users/${id}/role`, {
            role,
            clearance_level: clearanceLevel,
        })
        return response.data.user
    },
}

export const activityApi = {
    list: async (): Promise<ActivityLog[]> => {
        const response = await api.get('/api/activity')
        return response.data
    },

    getStats: async (): Promise<Stats> => {
        const response = await api.get('/api/activity/stats')
        return response.data
    },
}

export const escalationsApi = {
    list: async (): Promise<Escalation[]> => {
        const response = await api.get('/api/escalations')
        return response.data
    },

    getPending: async (): Promise<Escalation[]> => {
        const response = await api.get('/api/escalations/pending')
        return response.data
    },

    create: async (documentId: string, justification: string): Promise<Escalation> => {
        const response = await api.post('/api/escalations', {
            document_id: documentId,
            justification,
        })
        return response.data
    },

    resolve: async (
        id: string,
        approved: boolean,
        accessType?: string,
        durationMinutes?: number,
        notes?: string
    ): Promise<Escalation> => {
        const response = await api.post(`/api/escalations/${id}/resolve`, {
            approved,
            access_type: accessType,
            duration_minutes: durationMinutes,
            notes,
        })
        return response.data.escalation
    },
}

export const sentinelApi = {
    simulateThreat: async (): Promise<{
        success: boolean
        message: string
        threatAssessment: Record<string, unknown>
        suspended: boolean
    }> => {
        const response = await api.post('/api/sentinel/simulate-threat')
        return response.data
    },
    
    getMonitorStatus: async (): Promise<{
        isRunning: boolean
        intervalMinutes: number
        lastCheckTime: string | null
        description: string
    }> => {
        const response = await api.get('/api/sentinel/monitor/status')
        return response.data
    },
    
    triggerMonitor: async (): Promise<{
        success: boolean
        message: string
        lastCheckTime: string | null
    }> => {
        const response = await api.post('/api/sentinel/monitor/trigger')
        return response.data
    },
}

// ============== AI Agents API (Competition Feature) ==============

export interface AgentInfo {
    id: number
    name: string
    code: string
    description: string
    role: string
    status: string
    totalCalls: number
    lastUsed: string | null
    competitionRole: string
}

export interface AgentStatusResponse {
    success: boolean
    totalAgents: number
    competitionRequiredAgents: number
    agents: AgentInfo[]
    competition: {
        name: string
        code: string
        title: string
    }
}

export interface AdaptivePermissionResult {
    success: boolean
    agent: string
    userId: string
    resourceId: string
    evaluation: {
        accessDecision: string
        adaptations: Array<{
            type: string
            description: string
            applied: boolean
        }>
        conditions: string[]
        temporaryElevation: {
            granted: boolean
            duration?: number
            reason?: string
        } | null
        reasoning: string
        confidence: number
    }
}

export interface AuditAnalysisResult {
    success: boolean
    agent: string
    timeRange: string
    activitiesAnalyzed: number
    analysis: {
        complianceStatus: string
        riskIndicators: Array<{
            type: string
            severity: string
            description: string
        }>
        patterns: Array<{
            pattern: string
            frequency: number
            risk: string
        }>
        recommendations: string[]
        insights: Record<string, unknown>
    }
}

export interface ComplianceReport {
    success: boolean
    reportDate: string
    metrics: {
        activitiesLast7Days: number
        activitiesLast30Days: number
        accessDenialsLast7Days: number
        highSeverityEventsLast7Days: number
        flaggedUsers: number
        suspendedUsers: number
        aiDecisionsLast7Days: number
    }
    complianceScore: number
    riskLevel: string
}

export interface OptimizationResult {
    success: boolean
    agent: string
    analysisType: string
    timeRange: string
    analysis: {
        findings: Array<{
            type: string
            description: string
            impact: string
        }>
        recommendations: Array<{
            priority: string
            title: string
            description: string
            action: string
        }>
        optimizationScore: number
        potentialRiskReduction: string
        localAnalysis: {
            totalUsers: number
            usersByRole: Record<string, {
                count: number
                avgActivity: number
                avgRisk: number
            }>
            potentialOverPermissioned: Array<{
                email: string
                role: string
                clearance: number
                recommendation: string
            }>
            potentialUnderPermissioned: Array<{
                email: string
                role: string
                clearance: number
                recommendation: string
            }>
        }
    }
}

export interface OptimizationRecommendation {
    type: string
    priority: string
    title: string
    description: string
    action: string
}

// ============== Real-time Stats Types ==============

export interface RealtimeStats {
    success: boolean
    timestamp: string
    stats: {
        decisionsToday: number
        decisionsLastHour: number
        highSeverityToday: number
        activeUsersToday: number
    }
    agentActivity: Record<string, number>
    recentThreats: Array<{
        id: string
        userId: string | null
        userEmail: string
        threatLevel: string
        timestamp: string
    }>
    recentPermissionDecisions: Array<{
        id: string
        documentName: string
        userEmail: string
        decision: string
        confidence: number
        timestamp: string
    }>
}

export interface DecisionTrail {
    success: boolean
    documentId: string
    totalDecisions: number
    trail: Array<{
        id: string
        agentType: string
        agentName: string
        decision: Record<string, unknown>
        userEmail: string
        userRole: string
        timestamp: string
        reviewed: boolean
        overridden: boolean
    }>
}

export interface SecurityCenterData {
    success: boolean
    timestamp: string
    threatSummary: Record<string, number>
    userRiskOverview: {
        highRiskUsers: number
        flaggedUsers: number
        suspendedUsers: number
    }
    permissionSummary: Record<string, number>
    recentSecurityEvents: Array<{
        id: string
        action: string
        userEmail: string
        resourceName: string
        severity: string
        timestamp: string
        details: Record<string, unknown>
    }>
    agentHealth: Record<string, {
        callsLast7Days: number
        lastUsed: string | null
        status: string
    }>
}

export const agentsApi = {
    // Get status of all 8 AI agents
    getStatus: async (): Promise<AgentStatusResponse> => {
        const response = await api.get('/api/agents/status')
        return response.data
    },

    // Agent 6: Adaptive Permission evaluation
    evaluateAdaptivePermission: async (
        resourceId: string,
        resourceType: string = 'DOCUMENT',
        action: string = 'VIEW',
        context?: Record<string, unknown>
    ): Promise<AdaptivePermissionResult> => {
        const response = await api.post('/api/agents/adaptive-permission/evaluate', {
            resource_id: resourceId,
            resource_type: resourceType,
            action,
            context
        })
        return response.data
    },

    // Agent 7: Audit & Compliance analysis
    analyzeAudit: async (
        timeRangeDays: number = 7,
        userId?: string,
        includeInsights: boolean = true
    ): Promise<AuditAnalysisResult> => {
        const response = await api.post('/api/agents/audit/analyze', {
            time_range_days: timeRangeDays,
            user_id: userId,
            include_insights: includeInsights
        })
        return response.data
    },

    // Agent 7: Get compliance report
    getComplianceReport: async (): Promise<ComplianceReport> => {
        const response = await api.get('/api/agents/audit/compliance-report')
        return response.data
    },

    // Agent 8: Learning & Optimization analysis
    analyzeOptimization: async (
        analysisType: string = 'FULL',
        role?: string,
        timeRangeDays: number = 30
    ): Promise<OptimizationResult> => {
        const response = await api.post('/api/agents/optimizer/analyze', {
            analysis_type: analysisType,
            role,
            time_range_days: timeRangeDays
        })
        return response.data
    },

    // Agent 8: Get optimization recommendations
    getOptimizationRecommendations: async (): Promise<{
        success: boolean
        totalRecommendations: number
        recommendations: OptimizationRecommendation[]
        generatedAt: string
    }> => {
        const response = await api.get('/api/agents/optimizer/recommendations')
        return response.data
    },

    // Real-time stats for dashboard widgets
    getRealtimeStats: async (): Promise<RealtimeStats> => {
        const response = await api.get('/api/agents/realtime-stats')
        return response.data
    },

    // Get AI decision trail for a document
    getDecisionTrail: async (documentId: string): Promise<DecisionTrail> => {
        const response = await api.get(`/api/agents/decision-trail/${documentId}`)
        return response.data
    },

    // Get security center data
    getSecurityCenter: async (): Promise<SecurityCenterData> => {
        const response = await api.get('/api/agents/security-center')
        return response.data
    },
    
    // Get unified command center data
    getCommandCenterData: async (): Promise<{
        success: boolean
        stats: {
            totalDocuments: number
            documentsToday: number
            totalUsers: number
            activeUsers: number
            flaggedUsers: number
            suspendedUsers: number
            activitesToday: number
            aiDecisionsToday: number
            pendingReviews: number
            securityAlerts24h: number
            systemHealth: number
        }
        alerts: Array<{
            id: string
            action: string
            userEmail: string
            userRole: string
            severity: string
            resourceType: string
            resourceName: string
            details: Record<string, unknown>
            createdAt: string
        }>
        activityFeed: Array<{
            id: string
            action: string
            userEmail: string
            userRole: string
            severity: string
            resourceType: string
            resourceName: string
            details: Record<string, unknown>
            createdAt: string
        }>
        monitorStatus: {
            isRunning: boolean
            intervalMinutes: number
            lastCheckTime: string | null
        }
    }> => {
        const response = await api.get('/api/sentinel/command-center')
        return response.data
    }
}
