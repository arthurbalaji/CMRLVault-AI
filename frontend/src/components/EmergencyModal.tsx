import { useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, Shield, Loader2, CheckCircle, Clock, FileText } from 'lucide-react'
import { Document } from '../api/documents'
import { useDocumentsStore } from '../store/documentsStore'
import { useAuthStore } from '../store/authStore'
import { getSecurityLevelLabel, countWords } from '../lib/utils'
import toast from 'react-hot-toast'

interface Props {
    document: Document
    onClose: () => void
    onSuccess: () => void
}

type AccessType = 'FULL' | 'REDACTED'
type DurationOption = { label: string; minutes: number }

const DURATION_OPTIONS: DurationOption[] = [
    { label: '15 minutes', minutes: 15 },
    { label: '30 minutes', minutes: 30 },
    { label: '1 hour', minutes: 60 },
    { label: '4 hours', minutes: 240 },
]

export default function EmergencyModal({ document, onClose, onSuccess }: Props) {
    const { user } = useAuthStore()
    const { requestEmergencyAccess, isLoading } = useDocumentsStore()
    const [justification, setJustification] = useState('')
    const [accessType, setAccessType] = useState<AccessType>('REDACTED')
    const [duration, setDuration] = useState<number>(30)
    const [step, setStep] = useState<'form' | 'processing' | 'success' | 'denied'>('form')
    const [result, setResult] = useState<{
        approved: boolean
        reason?: string
        accessType?: string
        expiresAt?: string
    } | null>(null)

    const wordCount = countWords(justification)
    const minWords = 10
    const isValidJustification = wordCount >= minWords

    const clearanceGap = document.securityLevel - (user?.clearanceLevel || 1)
    const getSeverityLevel = () => {
        if (clearanceGap >= 3) return { level: 'CRITICAL', color: 'red' }
        if (clearanceGap >= 2) return { level: 'HIGH', color: 'orange' }
        return { level: 'MEDIUM', color: 'yellow' }
    }
    const severity = getSeverityLevel()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!isValidJustification) {
            toast.error(`Justification must be at least ${minWords} words`)
            return
        }

        setStep('processing')

        try {
            const grant = await requestEmergencyAccess(document.id, justification)
            setResult({
                approved: true,
                accessType: grant.accessType || accessType,
                expiresAt: grant.expiresAt,
                reason: grant.aiReason,
            })
            setStep('success')
            toast.success('Emergency access granted!')

            // Auto-close after 3 seconds and open document
            setTimeout(() => {
                onSuccess()
            }, 3000)
        } catch (error: unknown) {
            const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Request denied'
            setResult({
                approved: false,
                reason: message,
            })
            setStep('denied')
        }
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={(e) => e.target === e.currentTarget && step !== 'processing' && onClose()}
        >
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-lg glass-card p-6"
            >
                {step === 'form' && (
                    <>
                        {/* Warning Header */}
                        <div className="flex items-center gap-3 mb-6">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-${severity.color}-50`}>
                                <AlertTriangle className={`w-6 h-6 text-${severity.color}-500`} />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">Emergency Access</h2>
                                <p className="text-sm text-gray-500">Break-Glass Protocol</p>
                            </div>
                        </div>

                        {/* Document Info */}
                        <div className="mb-6 p-4 rounded-lg bg-gray-50 border border-gray-200">
                            <div className="flex items-center gap-3 mb-3">
                                <FileText className="w-5 h-5 text-blue-500" />
                                <span className="font-medium text-gray-900 truncate">{document.name}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                    <span className="text-gray-500">Document Level:</span>
                                    <span className="ml-2 text-red-600 font-medium">
                                        {getSecurityLevelLabel(document.securityLevel)}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500">Your Level:</span>
                                    <span className="ml-2 text-blue-600 font-medium">
                                        {user?.clearanceLevel || 1}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Warning */}
                        <div className={`mb-6 p-3 rounded-lg bg-${severity.color}-50 border border-${severity.color}-200`}>
                            <p className={`text-sm text-${severity.color}-600`}>
                                ⚠️ This action will be logged, reviewed by AI, and may affect your account if denied.
                                Requesting access {clearanceGap} level(s) above your clearance.
                            </p>
                        </div>

                        {/* Form */}
                        <form onSubmit={handleSubmit}>
                            {/* Access Type Selection */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Access Type
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setAccessType('FULL')}
                                        className={`p-3 rounded-lg border text-left transition ${accessType === 'FULL'
                                            ? 'bg-green-50 border-green-500 text-green-700'
                                            : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300'
                                            }`}
                                    >
                                        <div className="font-medium">Full Access</div>
                                        <div className="text-xs mt-1 opacity-75">View original document</div>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAccessType('REDACTED')}
                                        className={`p-3 rounded-lg border text-left transition ${accessType === 'REDACTED'
                                            ? 'bg-amber-50 border-amber-500 text-amber-700'
                                            : 'bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300'
                                            }`}
                                    >
                                        <div className="font-medium">Redacted Access</div>
                                        <div className="text-xs mt-1 opacity-75">Sensitive info hidden</div>
                                    </button>
                                </div>
                            </div>

                            {/* Duration Selection */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    <Clock className="w-4 h-4 inline mr-1" />
                                    Access Duration
                                </label>
                                <div className="grid grid-cols-4 gap-2">
                                    {DURATION_OPTIONS.map((opt) => (
                                        <button
                                            key={opt.minutes}
                                            type="button"
                                            onClick={() => setDuration(opt.minutes)}
                                            className={`py-2 px-3 rounded-lg text-sm font-medium transition ${duration === opt.minutes
                                                ? 'bg-blue-500 text-white'
                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Justification */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Justification (minimum {minWords} words)
                                </label>
                                <textarea
                                    value={justification}
                                    onChange={(e) => setJustification(e.target.value)}
                                    placeholder="Explain why you need emergency access to this document..."
                                    rows={3}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-gray-900 placeholder:text-gray-400 resize-none"
                                />
                                <div className="flex justify-end mt-1">
                                    <span className={`text-xs ${wordCount >= minWords ? 'text-green-600' : 'text-gray-400'}`}>
                                        {wordCount}/{minWords} words
                                    </span>
                                </div>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="flex-1 py-2.5 px-4 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={!isValidJustification || isLoading}
                                    className={`flex-1 py-2.5 px-4 rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${severity.level === 'CRITICAL'
                                        ? 'bg-red-600 hover:bg-red-700 text-white'
                                        : severity.level === 'HIGH'
                                            ? 'bg-orange-600 hover:bg-orange-700 text-white'
                                            : 'bg-amber-600 hover:bg-amber-700 text-white'
                                        }`}
                                >
                                    Request Access
                                </button>
                            </div>
                        </form>
                    </>
                )}

                {step === 'processing' && (
                    <div className="text-center py-8">
                        <Loader2 className="w-16 h-16 text-blue-500 animate-spin mx-auto mb-4" />
                        <h2 className="text-xl font-bold text-gray-900 mb-2">AI Evaluating Request</h2>
                        <p className="text-gray-500">Emergency Judge Agent is analyzing your justification...</p>
                        <div className="mt-4 text-sm text-gray-400">
                            <p>Requested: {accessType} access for {DURATION_OPTIONS.find(d => d.minutes === duration)?.label}</p>
                        </div>
                    </div>
                )}

                {step === 'success' && result && (
                    <div className="text-center py-6">
                        <div className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                            <CheckCircle className="w-10 h-10 text-green-500" />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2">Access Granted</h2>
                        <p className="text-gray-500 mb-4">{result.reason}</p>

                        <div className="text-sm text-gray-700 mb-4 space-y-1">
                            <p>Access Type: <span className="text-blue-600 font-medium">{result.accessType?.toUpperCase()}</span></p>
                            <p>Expires: <span className="text-amber-600">{new Date(result.expiresAt!).toLocaleString()}</span></p>
                        </div>

                        <p className="text-xs text-gray-400">Opening document...</p>
                    </div>
                )}

                {step === 'denied' && result && (
                    <div className="text-center py-6">
                        <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
                            <Shield className="w-10 h-10 text-red-500" />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2">Access Denied</h2>
                        <p className="text-red-600 mb-4">{result.reason}</p>

                        <div className="text-sm p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 mb-4">
                            This violation has been logged. Repeated attempts may result in account suspension.
                        </div>

                        <button
                            onClick={onClose}
                            className="px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                        >
                            Close
                        </button>
                    </div>
                )}
            </motion.div>
        </motion.div>
    )
}
