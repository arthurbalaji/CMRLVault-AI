import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { FileText, Lock, Clock, Eye, AlertTriangle, Trash2, Search, Brain, Shield } from 'lucide-react'
import { useDocumentsStore } from '../store/documentsStore'
import { useAuthStore } from '../store/authStore'
import { Document } from '../api/documents'
import { formatFileSize, getSecurityLevelColor, getSecurityLevelLabel, formatDate, getStatusColor } from '../lib/utils'
import DocumentViewer from './DocumentViewer'
import EmergencyModal from './EmergencyModal'
import CountdownTimer from './CountdownTimer'
import AIDecisionTrail from './AIDecisionTrail'
import toast from 'react-hot-toast'

export default function DocumentGrid() {
    const { user } = useAuthStore()
    const { documents, isLoading, deleteDocument, emergencyGrants } = useDocumentsStore()
    const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
    const [emergencyDoc, setEmergencyDoc] = useState<Document | null>(null)
    const [trailDoc, setTrailDoc] = useState<Document | null>(null)
    const [searchQuery, setSearchQuery] = useState('')
    const [filterLevel, setFilterLevel] = useState<number | null>(null)

    const filteredDocs = documents.filter(doc => {
        const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            doc.classification?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            doc.keywords?.some(k => k.toLowerCase().includes(searchQuery.toLowerCase()))

        const matchesLevel = filterLevel === null || doc.securityLevel === filterLevel

        return matchesSearch && matchesLevel
    })

    const canAccessDocument = (doc: Document): boolean => {
        if (user?.role === 'DIRECTOR') return true
        if (user?.clearanceLevel && user.clearanceLevel >= doc.securityLevel) return true
        // Check emergency grants
        return emergencyGrants.some(g => g.documentId === doc.id && new Date(g.expiresAt) > new Date())
    }

    const getActiveGrant = (docId: string) => {
        return emergencyGrants.find(g => g.documentId === docId && new Date(g.expiresAt) > new Date())
    }

    const handleView = (doc: Document) => {
        if (canAccessDocument(doc)) {
            setSelectedDoc(doc)
        } else {
            setEmergencyDoc(doc)
        }
    }

    const handleDelete = async (doc: Document) => {
        if (!confirm(`Delete "${doc.name}"? This cannot be undone.`)) return

        try {
            await deleteDocument(doc.id)
            toast.success('Document deleted')
        } catch {
            // Error handled by store
        }
    }

    if (isLoading && documents.length === 0) {
        return (
            <div>
                {/* Filters skeleton */}
                <div className="flex flex-col sm:flex-row gap-4 mb-6">
                    <div className="flex-1 h-10 bg-gray-100 rounded-lg animate-pulse" />
                    <div className="flex gap-2">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <div key={i} className="w-10 h-10 bg-gray-100 rounded-lg animate-pulse" />
                        ))}
                    </div>
                </div>
                {/* Grid skeleton */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <div key={i} className="glass-card p-4 animate-pulse">
                            <div className="flex items-center gap-3 mb-3">
                                <div className="w-10 h-10 rounded-lg bg-gray-100" />
                                <div className="flex-1">
                                    <div className="w-32 h-4 bg-gray-100 rounded mb-2" />
                                    <div className="w-16 h-3 bg-gray-100 rounded" />
                                </div>
                            </div>
                            <div className="flex gap-2 mb-3">
                                <div className="w-20 h-6 bg-gray-100 rounded" />
                                <div className="w-16 h-6 bg-gray-100 rounded" />
                            </div>
                            <div className="w-full h-10 bg-gray-100 rounded mb-3" />
                            <div className="flex justify-between pt-3 border-t border-gray-200">
                                <div className="w-24 h-4 bg-gray-100 rounded" />
                                <div className="flex gap-1">
                                    <div className="w-7 h-7 bg-gray-100 rounded-lg" />
                                    <div className="w-7 h-7 bg-gray-100 rounded-lg" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        )
    }

    return (
        <div>
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search documents..."
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-gray-900 placeholder:text-gray-400"
                    />
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setFilterLevel(null)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium transition ${filterLevel === null ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:text-gray-900 hover:bg-gray-200'
                            }`}
                    >
                        All
                    </button>
                    {[1, 2, 3, 4, 5].map(level => (
                        <button
                            key={level}
                            onClick={() => setFilterLevel(filterLevel === level ? null : level)}
                            className={`px-3 py-2 rounded-lg text-sm font-medium transition ${filterLevel === level ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600 hover:text-gray-900 hover:bg-gray-200'
                                }`}
                        >
                            L{level}
                        </button>
                    ))}
                </div>
            </div>

            {/* Empty state */}
            {filteredDocs.length === 0 && (
                <div className="text-center py-12">
                    <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No Documents Found</h3>
                    <p className="text-gray-500">
                        {documents.length === 0
                            ? 'Upload your first document to get started'
                            : 'No documents match your search criteria'}
                    </p>
                </div>
            )}

            {/* Document Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                    {filteredDocs.map((doc, index) => (
                        <motion.div
                            key={doc.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ delay: index * 0.05 }}
                            className="glass-card p-4 card-hover"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-2 mb-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${canAccessDocument(doc) ? 'bg-blue-50' : 'bg-red-50'
                                        }`}>
                                        {canAccessDocument(doc) ? (
                                            <FileText className="w-5 h-5 text-blue-600" />
                                        ) : (
                                            <Lock className="w-5 h-5 text-red-500" />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-gray-900 font-medium truncate">{doc.name}</h3>
                                        <p className="text-xs text-gray-500">{formatFileSize(doc.size || 0)}</p>
                                    </div>
                                </div>

                                {/* Status indicator */}
                                <div className={`w-2 h-2 rounded-full ${getStatusColor(doc.status)}`} title={doc.status} />
                            </div>

                            {/* Security Level Badge */}
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                                <span className={`px-2 py-1 rounded text-xs font-medium border ${getSecurityLevelColor(doc.securityLevel)}`}>
                                    {getSecurityLevelLabel(doc.securityLevel)}
                                </span>
                                {doc.classification && (
                                    <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-600">
                                        {doc.classification}
                                    </span>
                                )}
                                {/* AI Processed Badge */}
                                {doc.status === 'READY' && (
                                    <span className="px-2 py-1 rounded text-xs font-medium bg-purple-50 text-purple-600 border border-purple-200 flex items-center gap-1">
                                        <Brain className="w-3 h-3" />
                                        AI Processed
                                    </span>
                                )}
                                {doc.sanitized && (
                                    <span className="px-2 py-1 rounded text-xs font-medium bg-green-50 text-green-600 border border-green-200 flex items-center gap-1">
                                        <Shield className="w-3 h-3" />
                                        PII Redacted
                                    </span>
                                )}
                            </div>

                            {/* Summary */}
                            {doc.summary && doc.summary.length > 0 && (
                                <p className="text-sm text-gray-500 line-clamp-2 mb-3">
                                    {doc.summary[0]}
                                </p>
                            )}

                            {/* Keywords */}
                            {doc.keywords && doc.keywords.length > 0 && (
                                <div className="flex flex-wrap gap-1 mb-3">
                                    {doc.keywords.slice(0, 3).map((kw, i) => (
                                        <span key={i} className="px-1.5 py-0.5 rounded text-xs bg-gray-100 text-gray-500">
                                            {kw}
                                        </span>
                                    ))}
                                    {doc.keywords.length > 3 && (
                                        <span className="px-1.5 py-0.5 rounded text-xs bg-gray-100 text-gray-500">
                                            +{doc.keywords.length - 3}
                                        </span>
                                    )}
                                </div>
                            )}

                            {/* Emergency Access Timer */}
                            {getActiveGrant(doc.id) && (
                                <div className="mb-3">
                                    <CountdownTimer 
                                        expiresAt={getActiveGrant(doc.id)!.expiresAt} 
                                        className="w-full text-center"
                                    />
                                </div>
                            )}

                            {/* Footer */}
                            <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                                <div className="flex items-center gap-1 text-xs text-gray-500">
                                    <Clock className="w-3 h-3" />
                                    <span>{formatDate(doc.uploadedAt || doc.createdAt || new Date())}</span>
                                </div>

                                <div className="flex items-center gap-1">
                                    {/* AI Decision Trail Button */}
                                    <button
                                        onClick={() => setTrailDoc(doc)}
                                        className="p-1.5 rounded-lg hover:bg-purple-50 text-purple-600 transition"
                                        title="View AI Decision Trail"
                                    >
                                        <Brain className="w-4 h-4" />
                                    </button>
                                    
                                    <button
                                        onClick={() => handleView(doc)}
                                        className={`p-1.5 rounded-lg transition ${canAccessDocument(doc)
                                            ? 'hover:bg-blue-50 text-blue-600'
                                            : 'hover:bg-amber-50 text-amber-600'
                                            }`}
                                        title={canAccessDocument(doc) ? 'View document' : 'Request emergency access'}
                                    >
                                        {canAccessDocument(doc) ? (
                                            <Eye className="w-4 h-4" />
                                        ) : (
                                            <AlertTriangle className="w-4 h-4" />
                                        )}
                                    </button>

                                    {(doc.uploadedBy === user?.id || user?.role === 'DIRECTOR') && (
                                        <button
                                            onClick={() => handleDelete(doc)}
                                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition"
                                            title="Delete document"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            {/* Document Viewer Modal */}
            <AnimatePresence>
                {selectedDoc && (
                    <DocumentViewer
                        document={selectedDoc}
                        onClose={() => setSelectedDoc(null)}
                    />
                )}
            </AnimatePresence>

            {/* Emergency Access Modal */}
            <AnimatePresence>
                {emergencyDoc && (
                    <EmergencyModal
                        document={emergencyDoc}
                        onClose={() => setEmergencyDoc(null)}
                        onSuccess={() => {
                            setEmergencyDoc(null)
                            setSelectedDoc(emergencyDoc)
                        }}
                    />
                )}
            </AnimatePresence>

            {/* AI Decision Trail Modal */}
            {trailDoc && (
                <AIDecisionTrail
                    documentId={trailDoc.id}
                    documentName={trailDoc.name}
                    isOpen={!!trailDoc}
                    onClose={() => setTrailDoc(null)}
                />
            )}
        </div>
    )
}
