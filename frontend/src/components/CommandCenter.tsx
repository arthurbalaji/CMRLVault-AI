import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Shield, AlertTriangle, Eye, Users, Activity, Brain,
    TrendingUp, RefreshCw, Zap, CheckCircle, XCircle,
    Radio, AlertCircle, Bot, FileSearch, Lock, Scale,
    ChevronDown, ChevronUp, Play, TestTube, BarChart3, Target
} from 'lucide-react'
import { 
    agentsApi, activityApi, SecurityCenterData, RealtimeStats, 
    AgentInfo, ComplianceReport, OptimizationRecommendation, 
    ActivityLog, documentsApi 
} from '../api/index'
import { useAuthStore } from '../store/authStore'
import { getSeverityBadge, formatDate } from '../lib/utils'
import toast from 'react-hot-toast'

type SubTab = 'overview' | 'agents' | 'activity' | 'recommendations'

const threatColors = {
    LOW: 'bg-green-100 text-green-700 border-green-200',
    MEDIUM: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    HIGH: 'bg-orange-100 text-orange-700 border-orange-200',
    CRITICAL: 'bg-red-100 text-red-700 border-red-200'
}

const decisionColors = {
    GRANT: 'text-green-600',
    CONDITIONAL: 'text-yellow-600',
    ESCALATE: 'text-orange-600',
    DENY: 'text-red-600'
}

const agentIcons: Record<string, React.ElementType> = {
    SANITIZER: Shield,
    CLASSIFIER: FileSearch,
    EMERGENCY_JUDGE: Scale,
    SENTINEL: Eye,
    REDACTOR: Lock,
    ADAPTIVE_PERMISSION: Brain,
    AUDIT_COMPLIANCE: Activity,
    LEARNING_OPTIMIZER: TrendingUp
}

const agentColors: Record<string, string> = {
    SANITIZER: 'from-green-500 to-emerald-600',
    CLASSIFIER: 'from-blue-500 to-indigo-600',
    EMERGENCY_JUDGE: 'from-amber-500 to-orange-600',
    SENTINEL: 'from-red-500 to-rose-600',
    REDACTOR: 'from-purple-500 to-violet-600',
    ADAPTIVE_PERMISSION: 'from-cyan-500 to-teal-600',
    AUDIT_COMPLIANCE: 'from-pink-500 to-fuchsia-600',
    LEARNING_OPTIMIZER: 'from-yellow-500 to-amber-600'
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
    UPLOAD: <FileSearch className="w-4 h-4" />,
    DELETE: <FileSearch className="w-4 h-4" />,
    VIEW: <Eye className="w-4 h-4" />,
    LOGIN: <Users className="w-4 h-4" />,
    LOGOUT: <Users className="w-4 h-4" />,
    REGISTER: <Users className="w-4 h-4" />,
    EMERGENCY_GRANTED: <AlertTriangle className="w-4 h-4" />,
    EMERGENCY_DENIED: <AlertTriangle className="w-4 h-4" />,
    USER_SUSPENDED: <Users className="w-4 h-4" />,
    USER_FLAGGED: <Users className="w-4 h-4" />,
    AI_ANALYSIS: <Brain className="w-4 h-4" />,
    OVERRIDE: <Brain className="w-4 h-4" />,
}

export default function CommandCenter() {
    const { user } = useAuthStore()
    const [activeSubTab, setActiveSubTab] = useState<SubTab>('overview')
    const [securityData, setSecurityData] = useState<SecurityCenterData | null>(null)
    const [realtimeStats, setRealtimeStats] = useState<RealtimeStats | null>(null)
    const [agents, setAgents] = useState<AgentInfo[]>([])
    const [activities, setActivities] = useState<ActivityLog[]>([])
    const [complianceReport, setComplianceReport] = useState<ComplianceReport | null>(null)
    const [recommendations, setRecommendations] = useState<OptimizationRecommendation[]>([])
    const [competition, setCompetition] = useState<{ name: string; code: string; title: string } | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [autoRefresh, setAutoRefresh] = useState(true)
    const [expandedAgent, setExpandedAgent] = useState<string | null>(null)
    const [isAnalyzing, setIsAnalyzing] = useState(false)
    const [testResult, setTestResult] = useState<{ agent: string; result: unknown } | null>(null)
    const [isTesting, setIsTesting] = useState<string | null>(null)

    const isAdmin = user?.role === 'DIRECTOR' || user?.role === 'SUPERVISOR'

    useEffect(() => {
        loadAllData()
        
        let interval: ReturnType<typeof setInterval> | undefined
        if (autoRefresh) {
            interval = setInterval(loadAllData, 30000)
        }
        
        return () => {
            if (interval) clearInterval(interval)
        }
    }, [autoRefresh])

    const loadAllData = async () => {
        try {
            const [security, realtime, agentStatus, activityData] = await Promise.all([
                agentsApi.getSecurityCenter().catch(() => null),
                agentsApi.getRealtimeStats(),
                agentsApi.getStatus(),
                activityApi.list().catch(() => [])
            ])
            setSecurityData(security)
            setRealtimeStats(realtime)
            setAgents(agentStatus.agents)
            setCompetition(agentStatus.competition)
            setActivities(activityData)
            
            if (isAdmin) {
                const [compliance, optimize] = await Promise.all([
                    agentsApi.getComplianceReport().catch(() => null),
                    agentsApi.getOptimizationRecommendations().catch(() => ({ recommendations: [] }))
                ])
                setComplianceReport(compliance)
                setRecommendations(optimize.recommendations || [])
            }
        } catch (error) {
            console.error('Failed to load command center data:', error)
        } finally {
            setIsLoading(false)
        }
    }

    const handleRefresh = async () => {
        setIsRefreshing(true)
        await loadAllData()
        setIsRefreshing(false)
        toast.success('Command Center refreshed')
    }

    const runAuditAnalysis = async () => {
        setIsAnalyzing(true)
        try {
            toast.loading('Running audit analysis...', { id: 'audit' })
            const result = await agentsApi.analyzeAudit(7, undefined, true)
            toast.dismiss('audit')
            toast.success(`Audit complete: ${result.analysis.complianceStatus}`)
            setTestResult({ agent: 'AUDIT_COMPLIANCE', result })
            loadAllData()
        } catch {
            toast.dismiss('audit')
            toast.error('Audit analysis failed')
        } finally {
            setIsAnalyzing(false)
        }
    }

    const runOptimization = async () => {
        setIsAnalyzing(true)
        try {
            toast.loading('Running optimization analysis...', { id: 'optimize' })
            const result = await agentsApi.analyzeOptimization('FULL', undefined, 30)
            toast.dismiss('optimize')
            toast.success(`Found ${result.analysis.recommendations?.length || 0} recommendations`)
            setTestResult({ agent: 'LEARNING_OPTIMIZER', result })
            loadAllData()
        } catch {
            toast.dismiss('optimize')
            toast.error('Optimization analysis failed')
        } finally {
            setIsAnalyzing(false)
        }
    }

    const testAdaptivePermission = async () => {
        setIsTesting('ADAPTIVE_PERMISSION')
        try {
            toast.loading('Testing Adaptive Permission Agent...', { id: 'adaptive' })
            const docs = await documentsApi.list()
            if (docs.length === 0) {
                toast.dismiss('adaptive')
                toast.error('No documents available for testing')
                return
            }
            const result = await agentsApi.evaluateAdaptivePermission(
                docs[0].id,
                'DOCUMENT',
                'VIEW',
                { testMode: true }
            )
            toast.dismiss('adaptive')
            toast.success(`Decision: ${result.evaluation.accessDecision} (${result.evaluation.confidence}% confidence)`)
            setTestResult({ agent: 'ADAPTIVE_PERMISSION', result })
            loadAllData()
        } catch {
            toast.dismiss('adaptive')
            toast.error('Adaptive Permission test failed')
        } finally {
            setIsTesting(null)
        }
    }

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'CRITICAL': return 'bg-red-100 text-red-700 border-red-200'
            case 'HIGH': return 'bg-orange-100 text-orange-700 border-orange-200'
            case 'MEDIUM': return 'bg-yellow-100 text-yellow-700 border-yellow-200'
            default: return 'bg-blue-100 text-blue-700 border-blue-200'
        }
    }

    const getActionColor = (action: string) => {
        if (action.includes('DENIED') || action.includes('SUSPENDED')) return 'text-red-500'
        if (action.includes('GRANTED') || action.includes('APPROVED')) return 'text-green-500'
        if (action.includes('FLAGGED') || action.includes('WARNING')) return 'text-amber-500'
        return 'text-blue-500'
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
            </div>
        )
    }

    const subTabs = [
        { id: 'overview' as SubTab, label: 'Overview', icon: Eye },
        { id: 'agents' as SubTab, label: 'AI Agents', icon: Bot },
        { id: 'activity' as SubTab, label: 'Activity', icon: Activity },
        ...(isAdmin ? [{ id: 'recommendations' as SubTab, label: 'Recommendations', icon: Target }] : []),
    ]

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
                        <Shield className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Command Center</h2>
                        <p className="text-sm text-gray-500">AI Agents • Security • Activity Monitoring</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm text-gray-600">
                        <input
                            type="checkbox"
                            checked={autoRefresh}
                            onChange={(e) => setAutoRefresh(e.target.checked)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        Auto-refresh
                    </label>
                    <button
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                    >
                        <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Sub-tabs */}
            <div className="flex gap-1 p-1 bg-gray-100 rounded-lg w-fit">
                {subTabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveSubTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition text-sm font-medium ${
                            activeSubTab === tab.id
                                ? 'bg-white text-blue-600 shadow-sm'
                                : 'text-gray-600 hover:text-gray-900'
                        }`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Real-time Stats Row - Always visible */}
            {realtimeStats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="glass-card p-4 bg-gradient-to-br from-blue-50 to-indigo-50"
                    >
                        <div className="flex items-center justify-between">
                            <Brain className="w-8 h-8 text-blue-500" />
                            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Today</span>
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mt-2">{realtimeStats.stats.decisionsToday}</p>
                        <p className="text-sm text-gray-600">AI Decisions</p>
                        <p className="text-xs text-blue-600 mt-1">+{realtimeStats.stats.decisionsLastHour} last hour</p>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="glass-card p-4 bg-gradient-to-br from-green-50 to-emerald-50"
                    >
                        <div className="flex items-center justify-between">
                            <Users className="w-8 h-8 text-green-500" />
                            <Radio className="w-4 h-4 text-green-500 animate-pulse" />
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mt-2">{realtimeStats.stats.activeUsersToday}</p>
                        <p className="text-sm text-gray-600">Active Users</p>
                        <p className="text-xs text-green-600 mt-1">Currently online</p>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className={`glass-card p-4 ${realtimeStats.stats.highSeverityToday > 0 ? 'bg-gradient-to-br from-red-50 to-orange-50' : 'bg-gradient-to-br from-gray-50 to-slate-50'}`}
                    >
                        <div className="flex items-center justify-between">
                            <AlertTriangle className={`w-8 h-8 ${realtimeStats.stats.highSeverityToday > 0 ? 'text-red-500' : 'text-gray-400'}`} />
                            {realtimeStats.stats.highSeverityToday > 0 && (
                                <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded animate-pulse">Alert</span>
                            )}
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mt-2">{realtimeStats.stats.highSeverityToday}</p>
                        <p className="text-sm text-gray-600">High Severity Events</p>
                        <p className={`text-xs mt-1 ${realtimeStats.stats.highSeverityToday > 0 ? 'text-red-600' : 'text-gray-500'}`}>
                            {realtimeStats.stats.highSeverityToday > 0 ? 'Requires attention' : 'All clear'}
                        </p>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="glass-card p-4 bg-gradient-to-br from-purple-50 to-violet-50"
                    >
                        <div className="flex items-center justify-between">
                            <Bot className="w-8 h-8 text-purple-500" />
                            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">8 Active</span>
                        </div>
                        <p className="text-3xl font-bold text-gray-900 mt-2">
                            {Object.values(realtimeStats.agentActivity).reduce((a, b) => a + b, 0)}
                        </p>
                        <p className="text-sm text-gray-600">Agent Calls Today</p>
                        <p className="text-xs text-purple-600 mt-1">All systems operational</p>
                    </motion.div>
                </div>
            )}

            {/* Tab Content */}
            <AnimatePresence mode="wait">
                {/* Overview Tab */}
                {activeSubTab === 'overview' && (
                    <motion.div
                        key="overview"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-6"
                    >
                        {/* Competition Header */}
                        {competition && (
                            <div className="glass-card p-4 bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
                                            <Bot className="w-6 h-6 text-white" />
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-bold text-gray-900">{competition.name}</h2>
                                            <p className="text-sm text-gray-600">{competition.code}: {competition.title}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="flex items-center gap-2">
                                            <CheckCircle className="w-5 h-5 text-green-500" />
                                            <span className="font-semibold text-green-600">8/8 Agents Active</span>
                                        </div>
                                        <p className="text-xs text-gray-500">All competition requirements met</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Main Content Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Threat Summary */}
                            {isAdmin && securityData && (
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="glass-card p-4"
                                >
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                                        <Eye className="w-5 h-5 text-red-500" />
                                        Threat Summary (24h)
                                    </h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        {Object.entries(securityData.threatSummary).map(([level, count]) => (
                                            <div
                                                key={level}
                                                className={`p-3 rounded-lg border ${threatColors[level as keyof typeof threatColors]}`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="font-medium">{level}</span>
                                                    <span className="text-2xl font-bold">{count}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    
                                    {/* User Risk Overview */}
                                    <div className="mt-4 pt-4 border-t border-gray-200">
                                        <h4 className="text-sm font-medium text-gray-700 mb-3">User Risk Overview</h4>
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-gray-600">High Risk Users</span>
                                                <span className={`font-semibold ${securityData.userRiskOverview.highRiskUsers > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                                    {securityData.userRiskOverview.highRiskUsers}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-gray-600">Flagged Users</span>
                                                <span className={`font-semibold ${securityData.userRiskOverview.flaggedUsers > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                                                    {securityData.userRiskOverview.flaggedUsers}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-gray-600">Suspended Users</span>
                                                <span className="font-semibold text-gray-700">
                                                    {securityData.userRiskOverview.suspendedUsers}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* Permission Decisions */}
                            {isAdmin && securityData && (
                                <motion.div
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="glass-card p-4"
                                >
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                                        <Brain className="w-5 h-5 text-cyan-500" />
                                        Adaptive Permission Decisions (24h)
                                    </h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        {Object.entries(securityData.permissionSummary).map(([decision, count]) => (
                                            <div key={decision} className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        {decision === 'GRANT' && <CheckCircle className="w-4 h-4 text-green-500" />}
                                                        {decision === 'CONDITIONAL' && <AlertCircle className="w-4 h-4 text-yellow-500" />}
                                                        {decision === 'ESCALATE' && <TrendingUp className="w-4 h-4 text-orange-500" />}
                                                        {decision === 'DENY' && <XCircle className="w-4 h-4 text-red-500" />}
                                                        <span className={`font-medium ${decisionColors[decision as keyof typeof decisionColors]}`}>
                                                            {decision}
                                                        </span>
                                                    </div>
                                                    <span className="text-2xl font-bold text-gray-700">{count}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </div>

                        {/* Recent Events Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Recent Threats */}
                            {realtimeStats && realtimeStats.recentThreats.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="glass-card p-4"
                                >
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                                        <Zap className="w-5 h-5 text-orange-500" />
                                        Recent Sentinel Alerts
                                    </h3>
                                    <div className="space-y-3">
                                        {realtimeStats.recentThreats.slice(0, 5).map((threat) => (
                                            <div
                                                key={threat.id}
                                                className={`p-3 rounded-lg border ${threatColors[threat.threatLevel as keyof typeof threatColors]}`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <p className="font-medium">{threat.userEmail}</p>
                                                        <p className="text-xs opacity-75">
                                                            {new Date(threat.timestamp).toLocaleString()}
                                                        </p>
                                                    </div>
                                                    <span className="font-bold">{threat.threatLevel}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}

                            {/* Recent Permission Decisions */}
                            {realtimeStats && realtimeStats.recentPermissionDecisions.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 }}
                                    className="glass-card p-4"
                                >
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                                        <Brain className="w-5 h-5 text-purple-500" />
                                        Recent Permission Decisions
                                    </h3>
                                    <div className="space-y-2">
                                        {realtimeStats.recentPermissionDecisions.slice(0, 5).map((decision) => (
                                            <div
                                                key={decision.id}
                                                className="p-3 rounded-lg bg-gray-50 border border-gray-100"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <p className="font-medium text-sm truncate" title={decision.documentName}>
                                                            {decision.documentName || 'Document'}
                                                        </p>
                                                        <p className="text-xs text-gray-500">{decision.userEmail}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className={`font-semibold text-sm ${decisionColors[decision.decision as keyof typeof decisionColors] || 'text-gray-600'}`}>
                                                            {decision.decision}
                                                        </span>
                                                        <p className="text-xs text-gray-400">{decision.confidence}%</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </div>

                        {/* Non-admin view */}
                        {!isAdmin && (
                            <div className="glass-card p-8 text-center">
                                <Shield className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-lg font-semibold text-gray-700">Limited Access</h3>
                                <p className="text-gray-500 mt-2">
                                    Full security details require Supervisor or Director role.
                                </p>
                            </div>
                        )}
                    </motion.div>
                )}

                {/* Agents Tab */}
                {activeSubTab === 'agents' && (
                    <motion.div
                        key="agents"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-6"
                    >
                        {/* Compliance Overview - Admin Only */}
                        {complianceReport && isAdmin && (
                            <div className="glass-card p-4">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                        <BarChart3 className="w-5 h-5 text-blue-500" />
                                        Compliance Dashboard
                                    </h3>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={runAuditAnalysis}
                                            disabled={isAnalyzing}
                                            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition disabled:opacity-50"
                                        >
                                            <Activity className="w-4 h-4" />
                                            Run Audit
                                        </button>
                                        {user?.role === 'DIRECTOR' && (
                                            <button
                                                onClick={runOptimization}
                                                disabled={isAnalyzing}
                                                className="flex items-center gap-2 px-3 py-1.5 text-sm bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 transition disabled:opacity-50"
                                            >
                                                <TrendingUp className="w-4 h-4" />
                                                Optimize
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="p-3 rounded-lg bg-blue-50 border border-blue-100">
                                        <p className="text-2xl font-bold text-blue-600">{complianceReport.complianceScore}</p>
                                        <p className="text-xs text-gray-600">Compliance Score</p>
                                    </div>
                                    <div className={`p-3 rounded-lg border ${
                                        complianceReport.riskLevel === 'LOW' ? 'bg-green-50 border-green-100' :
                                        complianceReport.riskLevel === 'MEDIUM' ? 'bg-yellow-50 border-yellow-100' :
                                        'bg-red-50 border-red-100'
                                    }`}>
                                        <p className={`text-2xl font-bold ${
                                            complianceReport.riskLevel === 'LOW' ? 'text-green-600' :
                                            complianceReport.riskLevel === 'MEDIUM' ? 'text-yellow-600' :
                                            'text-red-600'
                                        }`}>{complianceReport.riskLevel}</p>
                                        <p className="text-xs text-gray-600">Risk Level</p>
                                    </div>
                                    <div className="p-3 rounded-lg bg-gray-50 border border-gray-100">
                                        <p className="text-2xl font-bold text-gray-700">{complianceReport.metrics.activitiesLast7Days}</p>
                                        <p className="text-xs text-gray-600">Activities (7d)</p>
                                    </div>
                                    <div className="p-3 rounded-lg bg-orange-50 border border-orange-100">
                                        <p className="text-2xl font-bold text-orange-600">{complianceReport.metrics.accessDenialsLast7Days}</p>
                                        <p className="text-xs text-gray-600">Access Denials (7d)</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Test Results Panel */}
                        {testResult && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="glass-card p-4 border-l-4 border-cyan-500"
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                        <TestTube className="w-5 h-5 text-cyan-500" />
                                        Test Result: {testResult.agent.replace('_', ' ')}
                                    </h3>
                                    <button
                                        onClick={() => setTestResult(null)}
                                        className="text-gray-400 hover:text-gray-600"
                                    >
                                        ✕
                                    </button>
                                </div>
                                <pre className="bg-gray-900 text-green-400 p-3 rounded-lg text-xs overflow-auto max-h-60">
                                    {JSON.stringify(testResult.result, null, 2)}
                                </pre>
                            </motion.div>
                        )}

                        {/* Agent Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {agents.map((agent) => {
                                const IconComponent = agentIcons[agent.code] || Bot
                                const colorClass = agentColors[agent.code] || 'from-gray-500 to-gray-600'
                                const isCompetitionRequired = agent.competitionRole.includes('★')

                                return (
                                    <motion.div
                                        key={agent.id}
                                        layout
                                        className={`glass-card overflow-hidden ${
                                            isCompetitionRequired ? 'ring-2 ring-yellow-400 ring-offset-2' : ''
                                        }`}
                                    >
                                        <div
                                            className="p-4 cursor-pointer"
                                            onClick={() => setExpandedAgent(expandedAgent === agent.code ? null : agent.code)}
                                        >
                                            <div className="flex items-start justify-between">
                                                <div className={`p-2.5 rounded-xl bg-gradient-to-br ${colorClass}`}>
                                                    <IconComponent className="w-5 h-5 text-white" />
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    {isCompetitionRequired && (
                                                        <span className="text-yellow-500 text-xs">★</span>
                                                    )}
                                                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                                                        agent.status === 'ACTIVE' 
                                                            ? 'bg-green-100 text-green-700' 
                                                            : 'bg-red-100 text-red-700'
                                                    }`}>
                                                        {agent.status}
                                                    </span>
                                                </div>
                                            </div>

                                            <h4 className="font-semibold text-gray-900 mt-3 text-sm">{agent.name}</h4>
                                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{agent.description}</p>

                                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                                                <div className="text-xs text-gray-500">
                                                    <span className="font-medium text-gray-700">{agent.totalCalls}</span> calls
                                                </div>
                                                {expandedAgent === agent.code ? (
                                                    <ChevronUp className="w-4 h-4 text-gray-400" />
                                                ) : (
                                                    <ChevronDown className="w-4 h-4 text-gray-400" />
                                                )}
                                            </div>
                                        </div>

                                        <AnimatePresence>
                                            {expandedAgent === agent.code && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="border-t border-gray-100 bg-gray-50 px-4 py-3"
                                                >
                                                    <div className="space-y-2 text-xs">
                                                        <div className="flex justify-between">
                                                            <span className="text-gray-500">Role:</span>
                                                            <span className="font-medium text-gray-700">{agent.role}</span>
                                                        </div>
                                                        <div className="flex justify-between">
                                                            <span className="text-gray-500">Last Used:</span>
                                                            <span className="font-medium text-gray-700">
                                                                {agent.lastUsed 
                                                                    ? new Date(agent.lastUsed).toLocaleDateString()
                                                                    : 'Never'}
                                                            </span>
                                                        </div>
                                                        <div className="pt-2">
                                                            <p className="text-gray-500 text-xs">{agent.competitionRole}</p>
                                                        </div>
                                                        
                                                        {/* Test Buttons */}
                                                        {(agent.code === 'ADAPTIVE_PERMISSION' || agent.code === 'AUDIT_COMPLIANCE' || agent.code === 'LEARNING_OPTIMIZER') && (
                                                            <div className="pt-3 mt-2 border-t border-gray-200">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        if (agent.code === 'ADAPTIVE_PERMISSION') testAdaptivePermission()
                                                                        else if (agent.code === 'AUDIT_COMPLIANCE') runAuditAnalysis()
                                                                        else if (agent.code === 'LEARNING_OPTIMIZER') runOptimization()
                                                                    }}
                                                                    disabled={isTesting === agent.code || isAnalyzing}
                                                                    className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition bg-gradient-to-r ${colorClass} text-white hover:opacity-90 disabled:opacity-50`}
                                                                >
                                                                    {(isTesting === agent.code || isAnalyzing) ? (
                                                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                                                    ) : (
                                                                        <Play className="w-3.5 h-3.5" />
                                                                    )}
                                                                    Test Agent
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>
                                )
                            })}
                        </div>

                        {/* Agent Architecture Info */}
                        <div className="glass-card p-4">
                            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                                <Zap className="w-5 h-5 text-yellow-500" />
                                Agentic AI Architecture
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                <div className="p-3 rounded-lg bg-blue-50 border border-blue-100">
                                    <p className="font-semibold text-blue-700">Access Decision Layer</p>
                                    <p className="text-xs text-gray-600 mt-1">
                                        Agents 3, 5, 6 work together to evaluate and grant/deny access with context-aware decisions
                                    </p>
                                </div>
                                <div className="p-3 rounded-lg bg-red-50 border border-red-100">
                                    <p className="font-semibold text-red-700">Security & Monitoring Layer</p>
                                    <p className="text-xs text-gray-600 mt-1">
                                        Agents 1, 4, 7 provide continuous monitoring, threat detection, and compliance
                                    </p>
                                </div>
                                <div className="p-3 rounded-lg bg-purple-50 border border-purple-100">
                                    <p className="font-semibold text-purple-700">Intelligence & Optimization Layer</p>
                                    <p className="text-xs text-gray-600 mt-1">
                                        Agents 2, 8 classify content and continuously optimize permissions using ML
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* Activity Tab */}
                {activeSubTab === 'activity' && (
                    <motion.div
                        key="activity"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-4"
                    >
                        {/* Empty state */}
                        {activities.length === 0 && (
                            <div className="text-center py-12">
                                <Activity className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Activity</h3>
                                <p className="text-gray-500">Activity will appear here as users interact with the system</p>
                            </div>
                        )}

                        {/* Activity list */}
                        <div className="space-y-2">
                            {activities.map((activity, index) => (
                                <motion.div
                                    key={activity.id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.02 }}
                                    className="glass-card p-4"
                                >
                                    <div className="flex items-start gap-3">
                                        {/* Icon */}
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${activity.severity === 'CRITICAL' ? 'bg-red-50' :
                                                activity.severity === 'HIGH' ? 'bg-orange-50' :
                                                    activity.severity === 'MEDIUM' ? 'bg-amber-50' :
                                                        'bg-blue-50'
                                            } ${getActionColor(activity.action)}`}>
                                            {ACTION_ICONS[activity.action] || <Activity className="w-4 h-4" />}
                                        </div>

                                        {/* Content */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className={`font-medium ${getActionColor(activity.action)}`}>
                                                    {activity.action.replace(/_/g, ' ')}
                                                </span>
                                                {activity.severity && (
                                                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${getSeverityBadge(activity.severity)}`}>
                                                        {activity.severity}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-sm text-gray-600 mt-1">
                                                {activity.userEmail && (
                                                    <span className="text-gray-500">{activity.userEmail}</span>
                                                )}
                                                {activity.resourceName && (
                                                    <>
                                                        <span className="text-gray-400 mx-1">→</span>
                                                        <span className="text-gray-900">{activity.resourceName}</span>
                                                    </>
                                                )}
                                            </p>

                                            {/* Details */}
                                            {activity.details && Object.keys(activity.details).length > 0 && (
                                                <div className="mt-2 flex flex-wrap gap-2">
                                                    {Object.entries(activity.details).slice(0, 4).map(([key, value]) => (
                                                        <span key={key} className="px-2 py-0.5 rounded bg-gray-100 text-xs text-gray-500">
                                                            {key}: {typeof value === 'object' ? JSON.stringify(value).slice(0, 30) : String(value).slice(0, 30)}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Timestamp */}
                                        <span className="text-xs text-gray-400 flex-shrink-0">
                                            {formatDate(activity.timestamp)}
                                        </span>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* Recommendations Tab (Admin Only) */}
                {activeSubTab === 'recommendations' && isAdmin && (
                    <motion.div
                        key="recommendations"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-6"
                    >
                        <div className="glass-card p-4">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                    <Target className="w-5 h-5 text-purple-500" />
                                    AI Permission Optimizer
                                    <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Agent 8</span>
                                </h3>
                                <button
                                    onClick={runOptimization}
                                    disabled={isAnalyzing}
                                    className="flex items-center gap-2 px-4 py-2 bg-purple-50 text-purple-600 border border-purple-200 rounded-lg hover:bg-purple-100 transition disabled:opacity-50"
                                >
                                    {isAnalyzing ? (
                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <TrendingUp className="w-4 h-4" />
                                    )}
                                    Analyze Permissions
                                </button>
                            </div>
                            
                            {recommendations.length > 0 ? (
                                <div className="space-y-3">
                                    {recommendations.map((rec, index) => (
                                        <div 
                                            key={index} 
                                            className={`p-4 rounded-lg border ${getPriorityColor(rec.priority)}`}
                                        >
                                            <div className="flex items-start justify-between">
                                                <div>
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                                                            rec.priority === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                                                            rec.priority === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                                                            rec.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700' :
                                                            'bg-blue-100 text-blue-700'
                                                        }`}>
                                                            {rec.priority}
                                                        </span>
                                                        <span className="text-xs text-gray-500">{rec.type}</span>
                                                    </div>
                                                    <p className="font-medium text-gray-900">{rec.title}</p>
                                                    <p className="text-sm text-gray-600 mt-1">{rec.description}</p>
                                                    <p className="text-xs text-gray-500 mt-2 italic">
                                                        💡 {rec.action}
                                                    </p>
                                                </div>
                                                <AlertTriangle className="w-5 h-5 flex-shrink-0 opacity-50" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-gray-500">
                                    <Brain className="w-16 h-16 mx-auto mb-4 opacity-30" />
                                    <h3 className="text-lg font-semibold text-gray-700">No Recommendations</h3>
                                    <p className="text-sm mt-2">Click "Analyze Permissions" to scan for optimization opportunities</p>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
