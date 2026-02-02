import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Users, AlertTriangle, Ban, Flag, RefreshCw, ChevronDown, ChevronUp,
    UserX, UserCheck, Zap, Clock, Radio, Play, Brain, TrendingUp,
    Settings, Edit2, CheckCircle, Save, X, ThumbsUp, ThumbsDown
} from 'lucide-react'
import { usersApi, escalationsApi, sentinelApi, agentsApi, aiApi, User, Escalation, OptimizationRecommendation, AIDecision } from '../api/index'
import { adminApi } from '../api/admin'
import { useAuthStore } from '../store/authStore'
import { getRiskBadgeColor, getAgentBadgeColor, formatDate } from '../lib/utils'
import toast from 'react-hot-toast'

type SubTab = 'users' | 'ai-decisions' | 'escalations' | 'settings'

interface MonitorStatus {
    isRunning: boolean
    intervalMinutes: number
    lastCheckTime: string | null
    description: string
}

interface OverrideFormData {
    decisionId: string
    editedDecision: Record<string, any>
    notes: string
}

const AGENT_TYPES = ['ALL', 'CLASSIFIER', 'SANITIZER', 'EMERGENCY', 'SENTINEL', 'REDACTOR']

export default function AdminPanel() {
    const { user: currentUser } = useAuthStore()
    const [activeSubTab, setActiveSubTab] = useState<SubTab>('users')
    
    // Users state
    const [users, setUsers] = useState<User[]>([])
    const [escalations, setEscalations] = useState<Escalation[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [expandedUser, setExpandedUser] = useState<string | null>(null)
    const [filter, setFilter] = useState<'all' | 'flagged' | 'suspended'>('all')
    const [monitorStatus, setMonitorStatus] = useState<MonitorStatus | null>(null)
    const [recommendations, setRecommendations] = useState<OptimizationRecommendation[]>([])
    const [isOptimizing, setIsOptimizing] = useState(false)
    
    // AI Decisions state
    const [decisions, setDecisions] = useState<AIDecision[]>([])
    const [selectedAgent, setSelectedAgent] = useState('ALL')
    const [expandedDecision, setExpandedDecision] = useState<string | null>(null)
    const [editingDecision, setEditingDecision] = useState<string | null>(null)
    const [overrideForm, setOverrideForm] = useState<OverrideFormData | null>(null)

    useEffect(() => {
        loadData()
        loadMonitorStatus()
        loadOptimizationRecommendations()
    }, [])

    useEffect(() => {
        if (activeSubTab === 'ai-decisions') {
            loadDecisions()
        }
    }, [activeSubTab, selectedAgent])

    const loadData = async () => {
        setIsLoading(true)
        try {
            const [usersData, escalationsData] = await Promise.all([
                usersApi.list(),
                escalationsApi.getPending().catch(() => [])
            ])
            setUsers(usersData)
            setEscalations(escalationsData)
        } catch (error) {
            toast.error('Failed to load data')
        } finally {
            setIsLoading(false)
        }
    }
    
    const loadMonitorStatus = async () => {
        try {
            const status = await sentinelApi.getMonitorStatus()
            setMonitorStatus(status)
        } catch {
            // Director-only endpoint
        }
    }
    
    const loadOptimizationRecommendations = async () => {
        try {
            const result = await agentsApi.getOptimizationRecommendations()
            setRecommendations(result.recommendations)
        } catch {
            // Director-only endpoint
        }
    }

    const loadDecisions = async () => {
        try {
            const data = await aiApi.list(selectedAgent)
            setDecisions(data)
        } catch (error) {
            toast.error('Failed to load AI decisions')
        }
    }
    
    const handleRunOptimization = async () => {
        setIsOptimizing(true)
        try {
            toast.loading('Agent 8: Analyzing permission patterns...', { id: 'optimize' })
            const result = await agentsApi.analyzeOptimization('FULL', undefined, 30)
            toast.dismiss('optimize')
            toast.success(`Analysis complete: Found ${result.analysis.recommendations?.length || 0} recommendations`)
            loadOptimizationRecommendations()
        } catch {
            toast.dismiss('optimize')
            toast.error('Optimization analysis failed')
        } finally {
            setIsOptimizing(false)
        }
    }
    
    const handleTriggerMonitor = async () => {
        if (!confirm('This will analyze all user activity and may flag/suspend accounts.\n\nContinue?')) return
        
        try {
            toast.loading('Analyzing activity logs...', { id: 'monitor-trigger' })
            const result = await sentinelApi.triggerMonitor()
            toast.dismiss('monitor-trigger')
            toast.success(result.message)
            loadMonitorStatus()
            loadData()
        } catch {
            toast.dismiss('monitor-trigger')
            toast.error('Failed to trigger monitor')
        }
    }

    const filteredUsers = users.filter(user => {
        if (filter === 'flagged') return user.flagged
        if (filter === 'suspended') return user.suspended
        return true
    })

    const handleSuspend = async (userId: string) => {
        const reason = prompt('Enter suspension reason:')
        if (!reason) return

        try {
            const updated = await usersApi.suspend(userId, reason)
            setUsers(prev => prev.map(u => u.id === userId ? updated : u))
            toast.success('User suspended')
        } catch (error) {
            toast.error('Failed to suspend user')
        }
    }

    const handleUnsuspend = async (userId: string) => {
        try {
            const updated = await usersApi.unsuspend(userId)
            setUsers(prev => prev.map(u => u.id === userId ? updated : u))
            toast.success('User unsuspended')
        } catch (error) {
            toast.error('Failed to unsuspend user')
        }
    }

    const handleFlag = async (userId: string) => {
        const reason = prompt('Enter flag reason:')
        if (!reason) return

        try {
            const updated = await usersApi.flag(userId, reason)
            setUsers(prev => prev.map(u => u.id === userId ? updated : u))
            toast.success('User flagged')
        } catch (error) {
            toast.error('Failed to flag user')
        }
    }

    const handleUnflag = async (userId: string) => {
        try {
            const updated = await usersApi.unflag(userId)
            setUsers(prev => prev.map(u => u.id === userId ? updated : u))
            toast.success('User unflagged')
        } catch (error) {
            toast.error('Failed to unflag user')
        }
    }

    const handleResetViolations = async (userId: string) => {
        if (!confirm('Reset all violations for this user?')) return

        try {
            const updated = await usersApi.resetViolations(userId)
            setUsers(prev => prev.map(u => u.id === userId ? updated : u))
            toast.success('Violations reset')
        } catch (error) {
            toast.error('Failed to reset violations')
        }
    }

    const handleSystemReset = async () => {
        if (!confirm('DANGER: This will delete ALL documents, logs, and user data except demo accounts. This cannot be undone. Are you sure?')) return
        if (prompt('Type "RESET" to confirm:') !== 'RESET') return

        try {
            await adminApi.resetSystem()
            toast.success('System reset successfully')
            window.location.reload()
        } catch (error) {
            toast.error('Failed to reset system')
        }
    }

    const handleResolveEscalation = async (id: string, approved: boolean) => {
        const notes = prompt(approved ? 'Approval notes (optional):' : 'Denial reason:')

        try {
            await escalationsApi.resolve(id, approved, approved ? 'redacted' : undefined, 60, notes || undefined)
            setEscalations(prev => prev.filter(e => e.id !== id))
            toast.success(approved ? 'Escalation approved' : 'Escalation denied')
        } catch (error) {
            toast.error('Failed to resolve escalation')
        }
    }

    const handleSimulateThreat = async () => {
        if (!confirm('⚠️ THREAT SIMULATION\n\nThis will:\n• Generate 8 suspicious activity logs\n• Trigger Sentinel AI analysis\n• Suspend your account\n\nContinue?')) return

        try {
            toast.loading('Generating suspicious activities...', { id: 'threat-sim' })
            const result = await sentinelApi.simulateThreat()
            toast.dismiss('threat-sim')
            
            const assessment = result.threatAssessment as {
                threatLevel?: string
                threatScore?: number
                patternsDetected?: number
            }
            
            toast.error(
                `🚨 CRITICAL THREAT DETECTED\n\nThreat Level: ${assessment.threatLevel || 'CRITICAL'}\nScore: ${assessment.threatScore || 95}/100\nPatterns: ${assessment.patternsDetected || 5} detected\n\nAccount suspended. Logging out...`,
                { duration: 5000 }
            )
            
            setTimeout(() => {
                window.location.reload()
            }, 3000)
            
        } catch (error) {
            toast.dismiss('threat-sim')
            toast.error('Failed to simulate threat')
        }
    }

    // AI Decisions handlers
    const handleMarkReviewed = async (id: string) => {
        try {
            await aiApi.markReviewed(id)
            setDecisions(prev => prev.map(d =>
                d.id === id ? { ...d, reviewed: true } : d
            ))
            toast.success('Marked as reviewed')
        } catch (error) {
            toast.error('Failed to mark as reviewed')
        }
    }

    const startEditing = (decision: AIDecision) => {
        setEditingDecision(decision.id)
        setOverrideForm({
            decisionId: decision.id,
            editedDecision: JSON.parse(JSON.stringify(decision.decision)),
            notes: ''
        })
    }

    const cancelEditing = () => {
        setEditingDecision(null)
        setOverrideForm(null)
    }

    const handleOverrideSave = async () => {
        if (!overrideForm) return

        try {
            const updated = await aiApi.override(
                overrideForm.decisionId,
                overrideForm.editedDecision,
                overrideForm.notes || undefined
            )
            setDecisions(prev => prev.map(d =>
                d.id === overrideForm.decisionId ? updated : d
            ))
            toast.success('Decision overridden successfully')
            cancelEditing()
        } catch (error) {
            toast.error('Failed to override decision')
        }
    }

    const handleQuickApprove = async (decision: AIDecision) => {
        try {
            const newDecision = { ...decision.decision, approved: true, adminOverride: true }
            const updated = await aiApi.override(decision.id, newDecision, 'Quick approved by admin')
            setDecisions(prev => prev.map(d => d.id === decision.id ? updated : d))
            toast.success('Decision approved')
        } catch (error) {
            toast.error('Failed to approve decision')
        }
    }

    const handleQuickReject = async (decision: AIDecision) => {
        try {
            const newDecision = { ...decision.decision, approved: false, adminOverride: true }
            const updated = await aiApi.override(decision.id, newDecision, 'Quick rejected by admin')
            setDecisions(prev => prev.map(d => d.id === decision.id ? updated : d))
            toast.success('Decision rejected')
        } catch (error) {
            toast.error('Failed to reject decision')
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
            </div>
        )
    }

    const subTabs = [
        { id: 'users' as SubTab, label: 'Users', icon: Users, count: users.length },
        { id: 'ai-decisions' as SubTab, label: 'AI Decisions', icon: Brain, count: decisions.length },
        { id: 'escalations' as SubTab, label: 'Escalations', icon: Clock, count: escalations.length },
        { id: 'settings' as SubTab, label: 'Settings', icon: Settings },
    ]

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600">
                        <Users className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Administration</h2>
                        <p className="text-sm text-gray-500">Users • AI Decisions • Escalations • Settings</p>
                    </div>
                </div>
                <button
                    onClick={loadData}
                    className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                >
                    <RefreshCw className="w-4 h-4" />
                    Refresh
                </button>
            </div>

            {/* Sub-tabs */}
            <div className="flex gap-1 p-1 bg-gray-100 rounded-lg w-fit flex-wrap">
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
                        {tab.count !== undefined && tab.count > 0 && (
                            <span className={`px-1.5 py-0.5 text-xs rounded-full ${
                                activeSubTab === tab.id ? 'bg-blue-100 text-blue-600' : 'bg-gray-200 text-gray-600'
                            }`}>
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <AnimatePresence mode="wait">
                {/* Users Tab */}
                {activeSubTab === 'users' && (
                    <motion.div
                        key="users"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-6"
                    >
                        {/* Background Monitor Status - Director Only */}
                        {currentUser?.role === 'DIRECTOR' && monitorStatus && (
                            <div className="p-4 glass-card border border-blue-200">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className={`p-2 rounded-full ${monitorStatus.isRunning ? 'bg-green-100' : 'bg-red-100'}`}>
                                            <Radio className={`w-5 h-5 ${monitorStatus.isRunning ? 'text-green-600 animate-pulse' : 'text-red-600'}`} />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                                                Sentinel Monitor
                                                <span className={`text-xs px-2 py-0.5 rounded-full ${monitorStatus.isRunning ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                    {monitorStatus.isRunning ? 'ACTIVE' : 'STOPPED'}
                                                </span>
                                            </h3>
                                            <p className="text-sm text-gray-500">
                                                {monitorStatus.description}
                                                {monitorStatus.lastCheckTime && (
                                                    <span className="ml-2">
                                                        · Last check: {new Date(monitorStatus.lastCheckTime).toLocaleTimeString()}
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleTriggerMonitor}
                                        className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-100 transition"
                                    >
                                        <Play className="w-4 h-4" />
                                        Analyze Now
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Agent 8: Recommendations */}
                        {currentUser?.role === 'DIRECTOR' && recommendations.length > 0 && (
                            <div className="glass-card p-4 border border-purple-200">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                                        <Brain className="w-5 h-5 text-purple-500" />
                                        AI Recommendations
                                        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">Agent 8</span>
                                    </h3>
                                    <button
                                        onClick={handleRunOptimization}
                                        disabled={isOptimizing}
                                        className="flex items-center gap-2 px-4 py-2 bg-purple-50 text-purple-600 border border-purple-200 rounded-lg hover:bg-purple-100 transition disabled:opacity-50"
                                    >
                                        {isOptimizing ? (
                                            <RefreshCw className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <TrendingUp className="w-4 h-4" />
                                        )}
                                        Analyze
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {recommendations.slice(0, 3).map((rec, index) => (
                                        <div 
                                            key={index} 
                                            className={`p-3 rounded-lg border ${
                                                rec.priority === 'CRITICAL' ? 'bg-red-50 border-red-200' :
                                                rec.priority === 'HIGH' ? 'bg-orange-50 border-orange-200' :
                                                rec.priority === 'MEDIUM' ? 'bg-yellow-50 border-yellow-200' :
                                                'bg-blue-50 border-blue-200'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 mb-1">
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
                                            <p className="font-medium text-gray-900 text-sm">{rec.title}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* User Filters */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={handleSimulateThreat}
                                    className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition text-sm"
                                >
                                    <Zap className="w-4 h-4" />
                                    Simulate Threat
                                </button>
                            </div>

                            <div className="flex gap-1">
                                {(['all', 'flagged', 'suspended'] as const).map(f => (
                                    <button
                                        key={f}
                                        onClick={() => setFilter(f)}
                                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${filter === f
                                            ? 'bg-blue-500 text-white'
                                            : 'bg-gray-100 text-gray-600 hover:text-gray-900 hover:bg-gray-200'
                                        }`}
                                    >
                                        {f.charAt(0).toUpperCase() + f.slice(1)}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Users List */}
                        <div className="space-y-3">
                            {filteredUsers.map(user => (
                                <motion.div
                                    key={user.id}
                                    layout
                                    className="glass-card overflow-hidden"
                                >
                                    <div
                                        className="p-4 flex items-center justify-between cursor-pointer"
                                        onClick={() => setExpandedUser(expandedUser === user.id ? null : user.id)}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${user.suspended ? 'bg-red-50' : user.flagged ? 'bg-amber-50' : 'bg-blue-50'}`}>
                                                {user.suspended ? (
                                                    <UserX className="w-5 h-5 text-red-500" />
                                                ) : user.flagged ? (
                                                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                                                ) : (
                                                    <UserCheck className="w-5 h-5 text-blue-500" />
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-gray-900 font-medium">{user.email}</p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-xs text-gray-500">{user.role}</span>
                                                    <span className="text-xs text-gray-400">Level {user.clearanceLevel}</span>
                                                    {user.violationCount > 0 && (
                                                        <span className="px-1.5 py-0.5 text-xs rounded bg-red-50 text-red-600">
                                                            {user.violationCount} violations
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskBadgeColor(user.riskScore)}`}>
                                                Risk: {user.riskScore}
                                            </span>
                                            {expandedUser === user.id ? (
                                                <ChevronUp className="w-5 h-5 text-gray-400" />
                                            ) : (
                                                <ChevronDown className="w-5 h-5 text-gray-400" />
                                            )}
                                        </div>
                                    </div>

                                    <AnimatePresence>
                                        {expandedUser === user.id && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="border-t border-gray-200"
                                            >
                                                <div className="p-4 space-y-4">
                                                    {user.suspended && (
                                                        <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                                                            <p className="text-sm text-red-600 font-medium">Suspended</p>
                                                            <p className="text-xs text-red-500 mt-1">{user.suspensionReason}</p>
                                                        </div>
                                                    )}
                                                    {user.flagged && (
                                                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                                                            <p className="text-sm text-amber-600 font-medium">Flagged for Review</p>
                                                            <p className="text-xs text-amber-500 mt-1">{user.flaggedReason}</p>
                                                        </div>
                                                    )}

                                                    <div className="flex flex-wrap gap-2">
                                                        {user.suspended ? (
                                                            <button
                                                                onClick={() => handleUnsuspend(user.id)}
                                                                className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition"
                                                            >
                                                                <UserCheck className="w-4 h-4" />
                                                                Unsuspend
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => handleSuspend(user.id)}
                                                                disabled={user.id === currentUser?.id}
                                                                className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition disabled:opacity-50"
                                                            >
                                                                <Ban className="w-4 h-4" />
                                                                Suspend
                                                            </button>
                                                        )}

                                                        {user.flagged ? (
                                                            <button
                                                                onClick={() => handleUnflag(user.id)}
                                                                className="flex items-center gap-2 px-3 py-2 bg-gray-500 text-white rounded-lg text-sm hover:bg-gray-600 transition"
                                                            >
                                                                <Flag className="w-4 h-4" />
                                                                Remove Flag
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => handleFlag(user.id)}
                                                                className="flex items-center gap-2 px-3 py-2 bg-amber-500 text-white rounded-lg text-sm hover:bg-amber-600 transition"
                                                            >
                                                                <Flag className="w-4 h-4" />
                                                                Flag User
                                                            </button>
                                                        )}

                                                        {user.violationCount > 0 && (
                                                            <button
                                                                onClick={() => handleResetViolations(user.id)}
                                                                className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition"
                                                            >
                                                                <RefreshCw className="w-4 h-4" />
                                                                Reset Violations
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* AI Decisions Tab */}
                {activeSubTab === 'ai-decisions' && (
                    <motion.div
                        key="ai-decisions"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-4"
                    >
                        {/* Agent filter */}
                        <div className="flex gap-1 flex-wrap">
                            {AGENT_TYPES.map(type => (
                                <button
                                    key={type}
                                    onClick={() => setSelectedAgent(type)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${selectedAgent === type
                                        ? 'bg-blue-500 text-white'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>

                        {/* Empty state */}
                        {decisions.length === 0 && (
                            <div className="text-center py-12">
                                <Brain className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-xl font-semibold text-gray-900 mb-2">No AI Decisions</h3>
                                <p className="text-gray-500">AI decisions will appear here after document processing</p>
                            </div>
                        )}

                        {/* Decisions list */}
                        <div className="space-y-3">
                            {decisions.map(decision => (
                                <motion.div
                                    key={decision.id}
                                    layout
                                    className="glass-card overflow-hidden"
                                >
                                    <div className="p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                <span className={`px-2 py-1 rounded text-xs font-medium ${getAgentBadgeColor(decision.agentType)}`}>
                                                    {decision.agentType}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-gray-900 font-medium truncate">{decision.documentName || 'N/A'}</p>
                                                    <p className="text-xs text-gray-500">
                                                        {decision.userEmail} • {formatDate(decision.timestamp)}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                {decision.reviewed && (
                                                    <span className="flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-green-50 text-green-600">
                                                        <CheckCircle className="w-3 h-3" />
                                                        Reviewed
                                                    </span>
                                                )}
                                                {decision.overridden && (
                                                    <span className="flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-orange-50 text-orange-600">
                                                        <AlertTriangle className="w-3 h-3" />
                                                        Overridden
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Decision summary */}
                                        <div className="mt-3 p-3 rounded-lg bg-gray-50">
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                                                {decision.agentType === 'CLASSIFIER' && (decision.decision as any).securityLevel && (
                                                    <div>
                                                        <span className="text-gray-500 text-xs">Security Level:</span>
                                                        <p className="text-gray-900 font-medium">Level {(decision.decision as any).securityLevel}</p>
                                                    </div>
                                                )}
                                                {decision.agentType === 'EMERGENCY' && (decision.decision as any).approved !== undefined && (
                                                    <>
                                                        <div>
                                                            <span className="text-gray-500 text-xs">Status:</span>
                                                            <p className={`font-medium ${(decision.decision as any).approved ? 'text-green-600' : 'text-red-600'}`}>
                                                                {(decision.decision as any).approved ? 'Approved' : 'Rejected'}
                                                            </p>
                                                        </div>
                                                        {(decision.decision as any).legitimacyScore !== undefined && (
                                                            <div>
                                                                <span className="text-gray-500 text-xs">Legitimacy:</span>
                                                                <p className="text-gray-900 font-medium">{(decision.decision as any).legitimacyScore}%</p>
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                                {decision.agentType === 'SENTINEL' && (
                                                    <>
                                                        {(decision.decision as any).threatDetected !== undefined && (
                                                            <div>
                                                                <span className="text-gray-500 text-xs">Threat:</span>
                                                                <p className={`font-medium ${(decision.decision as any).threatDetected ? 'text-red-600' : 'text-green-600'}`}>
                                                                    {(decision.decision as any).threatDetected ? 'Detected' : 'None'}
                                                                </p>
                                                            </div>
                                                        )}
                                                        {(decision.decision as any).riskScore !== undefined && (
                                                            <div>
                                                                <span className="text-gray-500 text-xs">Risk Score:</span>
                                                                <p className="text-gray-900 font-medium">{(decision.decision as any).riskScore}%</p>
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                                {decision.agentType === 'SANITIZER' && (decision.decision as any).piiRemoved !== undefined && (
                                                    <div>
                                                        <span className="text-gray-500 text-xs">PII Removed:</span>
                                                        <p className="text-gray-900 font-medium">{(decision.decision as any).piiRemoved}</p>
                                                    </div>
                                                )}
                                                {decision.agentType === 'REDACTOR' && (decision.decision as any).sectionsRedacted !== undefined && (
                                                    <div>
                                                        <span className="text-gray-500 text-xs">Sections Redacted:</span>
                                                        <p className="text-gray-900 font-medium">{(decision.decision as any).sectionsRedacted}</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Override history */}
                                        {decision.overridden && decision.originalDecision && (
                                            <div className="mt-3 p-3 rounded-lg bg-orange-50 border border-orange-200">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <AlertTriangle className="w-4 h-4 text-orange-500" />
                                                    <p className="text-xs text-orange-600 font-medium">Admin Override Applied</p>
                                                </div>
                                                {decision.notes && (
                                                    <p className="text-xs text-gray-700 mb-2">"{decision.notes}"</p>
                                                )}
                                            </div>
                                        )}

                                        {/* Editor panel */}
                                        {editingDecision === decision.id && overrideForm && (
                                            <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
                                                <div className="flex items-center justify-between mb-3">
                                                    <h4 className="text-sm font-semibold text-gray-900">Override Decision</h4>
                                                    <button
                                                        onClick={cancelEditing}
                                                        className="p-1 rounded hover:bg-gray-200 transition"
                                                    >
                                                        <X className="w-4 h-4 text-gray-500" />
                                                    </button>
                                                </div>

                                                {/* Notes */}
                                                <div>
                                                    <label className="block text-xs text-gray-500 mb-1">Override Notes *</label>
                                                    <textarea
                                                        value={overrideForm.notes}
                                                        onChange={(e) => setOverrideForm({ ...overrideForm, notes: e.target.value })}
                                                        placeholder="Explain why you're overriding this decision..."
                                                        className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-gray-900 text-sm focus:border-blue-500 focus:outline-none resize-none"
                                                        rows={3}
                                                    />
                                                </div>

                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={handleOverrideSave}
                                                        disabled={!overrideForm.notes.trim()}
                                                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        <Save className="w-4 h-4" />
                                                        Save Override
                                                    </button>
                                                    <button
                                                        onClick={cancelEditing}
                                                        className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm hover:bg-gray-200 transition"
                                                    >
                                                        <X className="w-4 h-4" />
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Action buttons */}
                                        {editingDecision !== decision.id && (
                                            <div className="mt-4 flex flex-wrap gap-2">
                                                {decision.agentType === 'EMERGENCY' && !decision.overridden && (
                                                    <>
                                                        <button
                                                            onClick={() => handleQuickApprove(decision)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs hover:bg-green-700 transition"
                                                        >
                                                            <ThumbsUp className="w-3.5 h-3.5" />
                                                            Approve
                                                        </button>
                                                        <button
                                                            onClick={() => handleQuickReject(decision)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs hover:bg-red-700 transition"
                                                        >
                                                            <ThumbsDown className="w-3.5 h-3.5" />
                                                            Reject
                                                        </button>
                                                    </>
                                                )}

                                                <button
                                                    onClick={() => startEditing(decision)}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs hover:bg-blue-700 transition"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                    Edit
                                                </button>

                                                {!decision.reviewed && (
                                                    <button
                                                        onClick={() => handleMarkReviewed(decision.id)}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-xs hover:bg-gray-200 transition"
                                                    >
                                                        <CheckCircle className="w-3.5 h-3.5" />
                                                        Mark Reviewed
                                                    </button>
                                                )}

                                                <button
                                                    onClick={() => setExpandedDecision(expandedDecision === decision.id ? null : decision.id)}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs hover:bg-gray-200 transition"
                                                >
                                                    {expandedDecision === decision.id ? 'Hide' : 'View'} Raw
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* Expanded raw JSON */}
                                    <AnimatePresence>
                                        {expandedDecision === decision.id && editingDecision !== decision.id && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="border-t border-gray-200"
                                            >
                                                <div className="p-4 bg-gray-50">
                                                    <pre className="text-xs text-gray-700 font-mono bg-white p-3 rounded-lg overflow-x-auto border border-gray-200">
                                                        {JSON.stringify(decision.decision, null, 2)}
                                                    </pre>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* Escalations Tab */}
                {activeSubTab === 'escalations' && (
                    <motion.div
                        key="escalations"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-4"
                    >
                        {escalations.length === 0 ? (
                            <div className="text-center py-12">
                                <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Pending Escalations</h3>
                                <p className="text-gray-500">Escalation requests will appear here when users request access to restricted documents</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {escalations.map(esc => (
                                    <div key={esc.id} className="glass-card p-4">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <p className="text-gray-900 font-medium">{esc.documentName}</p>
                                                <p className="text-sm text-gray-500">
                                                    Requested by {esc.requesterEmail} ({esc.requesterRole})
                                                </p>
                                                <p className="text-xs text-gray-400 mt-2">{esc.justification}</p>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => handleResolveEscalation(esc.id, true)}
                                                    className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition"
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    onClick={() => handleResolveEscalation(esc.id, false)}
                                                    className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition"
                                                >
                                                    Deny
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </motion.div>
                )}

                {/* Settings Tab */}
                {activeSubTab === 'settings' && (
                    <motion.div
                        key="settings"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-6"
                    >
                        {currentUser?.role === 'DIRECTOR' && (
                            <div className="p-6 glass-card border border-red-200">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-xl font-bold text-red-600 mb-2">Danger Zone</h3>
                                        <p className="text-gray-500">Irreversible actions for system maintenance.</p>
                                    </div>
                                    <button
                                        onClick={handleSystemReset}
                                        className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition"
                                    >
                                        <AlertTriangle className="w-5 h-5" />
                                        Reset System Data
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="glass-card p-6">
                            <h3 className="text-lg font-semibold text-gray-900 mb-4">System Information</h3>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="text-gray-500">Total Users:</span>
                                    <span className="ml-2 font-medium">{users.length}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Pending Escalations:</span>
                                    <span className="ml-2 font-medium">{escalations.length}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Flagged Users:</span>
                                    <span className="ml-2 font-medium">{users.filter(u => u.flagged).length}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Suspended Users:</span>
                                    <span className="ml-2 font-medium">{users.filter(u => u.suspended).length}</span>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
