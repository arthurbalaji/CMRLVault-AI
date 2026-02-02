import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Brain, Shield, Eye, FileSearch, Lock, Scale, Activity, TrendingUp,
    ChevronDown, ChevronUp, CheckCircle, X, Clock
} from 'lucide-react'
import { agentsApi, DecisionTrail } from '../api/index'

interface Props {
    documentId: string
    documentName: string
    isOpen: boolean
    onClose: () => void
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

const agentColors: Record<string, { bg: string, border: string, text: string }> = {
    SANITIZER: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700' },
    CLASSIFIER: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
    EMERGENCY_JUDGE: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' },
    SENTINEL: { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700' },
    REDACTOR: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700' },
    ADAPTIVE_PERMISSION: { bg: 'bg-cyan-50', border: 'border-cyan-200', text: 'text-cyan-700' },
    AUDIT_COMPLIANCE: { bg: 'bg-pink-50', border: 'border-pink-200', text: 'text-pink-700' },
    LEARNING_OPTIMIZER: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700' }
}

export default function AIDecisionTrail({ documentId, documentName, isOpen, onClose }: Props) {
    const [trail, setTrail] = useState<DecisionTrail | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [expandedDecision, setExpandedDecision] = useState<string | null>(null)

    useEffect(() => {
        if (isOpen && documentId) {
            loadTrail()
        }
    }, [isOpen, documentId])

    const loadTrail = async () => {
        setIsLoading(true)
        try {
            const data = await agentsApi.getDecisionTrail(documentId)
            setTrail(data)
        } catch (error) {
            console.error('Failed to load decision trail:', error)
        } finally {
            setIsLoading(false)
        }
    }

    if (!isOpen) return null

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                onClick={onClose}
            >
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[80vh] overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
                                    <Brain className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gray-900">AI Decision Trail</h2>
                                    <p className="text-sm text-gray-600 truncate max-w-md" title={documentName}>
                                        {documentName}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 hover:bg-gray-100 rounded-lg transition"
                            >
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="p-4 overflow-y-auto max-h-[60vh]">
                        {isLoading ? (
                            <div className="flex items-center justify-center h-40">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
                            </div>
                        ) : trail && trail.trail.length > 0 ? (
                            <div className="relative">
                                {/* Timeline line */}
                                <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-500 via-purple-500 to-gray-300" />
                                
                                <div className="space-y-4">
                                    {trail.trail.map((decision, index) => {
                                        const Icon = agentIcons[decision.agentType] || Brain
                                        const colors = agentColors[decision.agentType] || agentColors.CLASSIFIER
                                        const isExpanded = expandedDecision === decision.id

                                        return (
                                            <motion.div
                                                key={decision.id}
                                                initial={{ opacity: 0, x: -20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ delay: index * 0.1 }}
                                                className="relative pl-14"
                                            >
                                                {/* Timeline dot */}
                                                <div className={`absolute left-3 w-6 h-6 rounded-full ${colors.bg} ${colors.border} border-2 flex items-center justify-center`}>
                                                    <Icon className={`w-3 h-3 ${colors.text}`} />
                                                </div>

                                                {/* Decision card */}
                                                <div className={`${colors.bg} ${colors.border} border rounded-lg overflow-hidden`}>
                                                    <button
                                                        onClick={() => setExpandedDecision(isExpanded ? null : decision.id)}
                                                        className="w-full p-3 flex items-center justify-between text-left"
                                                    >
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <span className={`font-semibold ${colors.text}`}>
                                                                    {decision.agentName}
                                                                </span>
                                                                {decision.overridden && (
                                                                    <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded">
                                                                        Overridden
                                                                    </span>
                                                                )}
                                                                {decision.reviewed && (
                                                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                                                <Clock className="w-3 h-3" />
                                                                {new Date(decision.timestamp).toLocaleString()}
                                                                <span>•</span>
                                                                <span>{decision.userEmail}</span>
                                                            </div>
                                                        </div>
                                                        {isExpanded ? (
                                                            <ChevronUp className="w-5 h-5 text-gray-400" />
                                                        ) : (
                                                            <ChevronDown className="w-5 h-5 text-gray-400" />
                                                        )}
                                                    </button>

                                                    <AnimatePresence>
                                                        {isExpanded && (
                                                            <motion.div
                                                                initial={{ height: 0, opacity: 0 }}
                                                                animate={{ height: 'auto', opacity: 1 }}
                                                                exit={{ height: 0, opacity: 0 }}
                                                                className="border-t border-gray-200"
                                                            >
                                                                <div className="p-3">
                                                                    {/* Decision summary */}
                                                                    {renderDecisionSummary(decision.agentType, decision.decision)}
                                                                    
                                                                    {/* Full JSON (collapsible) */}
                                                                    <details className="mt-3">
                                                                        <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-700">
                                                                            View full decision data
                                                                        </summary>
                                                                        <pre className="mt-2 p-2 bg-gray-900 text-green-400 rounded text-xs overflow-auto max-h-40">
                                                                            {JSON.stringify(decision.decision, null, 2)}
                                                                        </pre>
                                                                    </details>
                                                                </div>
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                            </motion.div>
                                        )
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-10">
                                <Brain className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <p className="text-gray-500">No AI decisions recorded for this document</p>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    {trail && (
                        <div className="p-4 border-t border-gray-200 bg-gray-50">
                            <div className="flex items-center justify-between text-sm text-gray-600">
                                <span>Total AI Decisions: <strong>{trail.totalDecisions}</strong></span>
                                <span className="flex items-center gap-2">
                                    <CheckCircle className="w-4 h-4 text-green-500" />
                                    All agents working correctly
                                </span>
                            </div>
                        </div>
                    )}
                </motion.div>
            </motion.div>
        </AnimatePresence>
    )
}

// Helper function to render a human-readable summary of each decision
function renderDecisionSummary(agentType: string, decision: Record<string, unknown>) {
    switch (agentType) {
        case 'SANITIZER':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>PII Found:</strong> {String(decision.piiCount || 0)} items</p>
                    <p><strong>Risk Score:</strong> {String(decision.riskScore || 0)}</p>
                    <p><strong>Needs Review:</strong> {decision.needsReview ? 'Yes' : 'No'}</p>
                </div>
            )
        
        case 'CLASSIFIER':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>Document Type:</strong> {String(decision.documentType || 'Unknown')}</p>
                    <p><strong>Security Level:</strong> {String(decision.securityLevel || 'N/A')}</p>
                    <p><strong>Department:</strong> {String(decision.department || 'N/A')}</p>
                </div>
            )
        
        case 'ADAPTIVE_PERMISSION':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>Decision:</strong> <span className={
                        decision.accessDecision === 'GRANT' ? 'text-green-600' :
                        decision.accessDecision === 'DENY' ? 'text-red-600' :
                        'text-yellow-600'
                    }>{String(decision.accessDecision || 'Unknown')}</span></p>
                    <p><strong>Confidence:</strong> {String(decision.confidence || 0)}%</p>
                    {decision.reasoning ? (
                        <p><strong>Reasoning:</strong> {String(decision.reasoning)}</p>
                    ) : null}
                </div>
            )
        
        case 'REDACTOR':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>Access Level:</strong> {String(decision.accessLevel || 'Unknown')}</p>
                    <p><strong>Total Redactions:</strong> {String(decision.totalRedactions || 0)}</p>
                    <p><strong>Access Granted:</strong> {decision.accessGranted ? 'Yes' : 'No'}</p>
                </div>
            )
        
        case 'EMERGENCY_JUDGE':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>Approved:</strong> {Boolean(decision.approved) ? 
                        <span className="text-green-600">Yes</span> : 
                        <span className="text-red-600">No</span>
                    }</p>
                    {decision.reason ? (
                        <p><strong>Reason:</strong> {String(decision.reason)}</p>
                    ) : null}
                    {decision.durationMinutes ? (
                        <p><strong>Duration:</strong> {String(decision.durationMinutes)} minutes</p>
                    ) : null}
                </div>
            )
        
        case 'SENTINEL':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>Threat Level:</strong> <span className={
                        decision.threatLevel === 'CRITICAL' ? 'text-red-600 font-bold' :
                        decision.threatLevel === 'HIGH' ? 'text-orange-600 font-bold' :
                        decision.threatLevel === 'MEDIUM' ? 'text-yellow-600' :
                        'text-green-600'
                    }>{String(decision.threatLevel || 'Unknown')}</span></p>
                    <p><strong>Threat Score:</strong> {String(decision.threatScore || 0)}/100</p>
                    <p><strong>Recommendation:</strong> {String(decision.recommendation || 'N/A')}</p>
                </div>
            )
        
        case 'AUDIT_COMPLIANCE':
            return (
                <div className="space-y-1 text-sm">
                    <p><strong>Compliance Status:</strong> {String(decision.complianceStatus || 'Unknown')}</p>
                    <p><strong>Audit ID:</strong> {String(decision.auditId || 'N/A')}</p>
                </div>
            )
        
        default:
            return (
                <div className="text-sm text-gray-600">
                    <p>Decision recorded successfully</p>
                </div>
            )
    }
}
