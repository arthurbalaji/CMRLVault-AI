import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { X, FileText, Shield, Loader2, Eye, EyeOff, Download, FileImage, FileType, File, Send, AlertTriangle, Brain } from 'lucide-react'
import { Document, DocumentContent, documentsApi } from '../api/documents'
import { escalationsApi } from '../api/index'
import { getSecurityLevelColor, getSecurityLevelLabel } from '../lib/utils'
import CountdownTimer from './CountdownTimer'
import toast from 'react-hot-toast'

interface Props {
    document: Document
    onClose: () => void
}

// Get file type icon based on extension
const getFileIcon = (fileType: string | undefined) => {
    const type = fileType?.toLowerCase() || ''
    if (type.includes('pdf')) return <FileText className="w-5 h-5 text-red-500" />
    if (type.includes('image') || type.includes('jpg') || type.includes('jpeg') || type.includes('png') || type.includes('gif')) {
        return <FileImage className="w-5 h-5 text-green-500" />
    }
    if (type.includes('word') || type.includes('doc')) return <FileType className="w-5 h-5 text-blue-500" />
    return <File className="w-5 h-5 text-gray-400" />
}

// Check if file is previewable in browser
const isPreviewable = (fileType: string | undefined): 'pdf' | 'image' | 'office' | 'text' | null => {
    const type = fileType?.toLowerCase() || ''
    if (type.includes('pdf')) return 'pdf'
    if (type.includes('image') || type.includes('jpg') || type.includes('jpeg') || type.includes('png') || type.includes('gif') || type.includes('webp')) {
        return 'image'
    }
    // Office documents - can't preview in browser but should download original
    if (type.includes('word') || type.includes('doc') || type.includes('officedocument.wordprocessing')) return 'office'
    if (type.includes('powerpoint') || type.includes('ppt') || type.includes('presentation')) return 'office'
    if (type.includes('excel') || type.includes('xls') || type.includes('spreadsheet')) return 'office'
    if (type.includes('text') || type.includes('txt') || type.includes('csv')) return 'text'
    return null
}

export default function DocumentViewer({ document, onClose }: Props) {
    const [content, setContent] = useState<DocumentContent | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [isBlobLoading, setIsBlobLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [showRedactionDetails, setShowRedactionDetails] = useState(false)
    const [blobUrl, setBlobUrl] = useState<string | null>(null)
    
    // Escalation request state
    const [showEscalationForm, setShowEscalationForm] = useState(false)
    const [escalationJustification, setEscalationJustification] = useState('')
    const [isSubmittingEscalation, setIsSubmittingEscalation] = useState(false)
    const [escalationSubmitted, setEscalationSubmitted] = useState(false)

    // Determine preview type based on content response (not document metadata)
    // For REDACTED access, the file is always a PDF regardless of original type
    const getEffectivePreviewType = (): 'pdf' | 'image' | 'office' | 'text' | null => {
        if (!content) return null
        
        // For REDACTED access, it's always a generated PDF
        if (content.accessLevel === 'REDACTED') {
            return 'pdf'
        }
        
        // For FULL access, use the original file type
        const fileType = content.originalFileType || document.fileType || document.type || ''
        return isPreviewable(fileType)
    }

    useEffect(() => {
        const fetchContent = async () => {
            setIsLoading(true)
            setIsBlobLoading(false)
            setError(null)

            // Clean up previous blob
            if (blobUrl) URL.revokeObjectURL(blobUrl)
            setBlobUrl(null)

            try {
                // 1. Get access metadata and text content
                const data = await documentsApi.getContent(document.id)
                setContent(data)
                setIsLoading(false)

                // 2. If access granted, fetch the file blob (Authenticated)
                if (data.accessLevel === 'FULL' || data.accessLevel === 'REDACTED') {
                    setIsBlobLoading(true)
                    try {
                        console.log('Fetching blob for document:', document.id)
                        const blob = await documentsApi.download(document.id)
                        console.log('Blob received:', blob.type, blob.size)
                        if (blob && blob.size > 0) {
                            const url = URL.createObjectURL(blob)
                            console.log('Blob URL created:', url)
                            setBlobUrl(url)
                        } else {
                            console.error('Blob is empty or null')
                        }
                    } catch (downloadError) {
                        console.error('Failed to download file blob:', downloadError)
                        // Don't fail the whole view, just the preview
                    } finally {
                        setIsBlobLoading(false)
                    }
                }

            } catch (err: unknown) {
                const message = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to load content'
                setError(message)
                setIsLoading(false)
            }
        }

        fetchContent()

        // Cleanup on unmount
        return () => {
            if (blobUrl) URL.revokeObjectURL(blobUrl)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [document.id])

    const handleDownload = async () => {
        const fileName = content?.accessLevel === 'REDACTED' ? `REDACTED_${document.name}` : document.name
        
        if (blobUrl) {
            // Use existing blob URL
            const link = window.document.createElement('a')
            link.href = blobUrl
            link.download = fileName
            link.click()
        } else {
            // Fallback: Re-fetch and download directly
            try {
                const blob = await documentsApi.download(document.id)
                if (blob && blob.size > 0) {
                    const url = URL.createObjectURL(blob)
                    const link = window.document.createElement('a')
                    link.href = url
                    link.download = fileName
                    link.click()
                    URL.revokeObjectURL(url)
                } else {
                    console.error('Downloaded blob is empty')
                }
            } catch (err) {
                console.error('Download failed:', err)
            }
        }
    }

    const handleSubmitEscalation = async () => {
        if (!escalationJustification.trim()) {
            toast.error('Please provide a justification for your request')
            return
        }
        
        setIsSubmittingEscalation(true)
        try {
            await escalationsApi.create(document.id, escalationJustification)
            toast.success('Escalation request submitted! An admin will review your request.')
            setEscalationSubmitted(true)
            setShowEscalationForm(false)
        } catch (err: unknown) {
            const message = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to submit escalation request'
            toast.error(message)
        } finally {
            setIsSubmittingEscalation(false)
        }
    }

    const getAccessLevelColor = (level: string) => {
        switch (level) {
            case 'FULL': return 'bg-green-50 text-green-600 border-green-200'
            case 'PARTIAL': return 'bg-blue-50 text-blue-600 border-blue-200'
            case 'REDACTED': return 'bg-amber-50 text-amber-600 border-amber-200'
            case 'HEAVILY_REDACTED': return 'bg-orange-50 text-orange-600 border-orange-200'
            case 'DENIED': return 'bg-red-50 text-red-600 border-red-200'
            default: return 'bg-gray-50 text-gray-600 border-gray-200'
        }
    }

    // Render file preview based on type
    const renderFilePreview = () => {
        if (!content || content.accessLevel === 'DENIED') return null

        const effectivePreviewType = getEffectivePreviewType()

        // If we have a blob URL (for FULL or REDACTED access)
        if (blobUrl) {
            // 1. REDACTED access - Always show as PDF (generated redacted PDF)
            if (content.accessLevel === 'REDACTED') {
                return (
                    <div className="relative">
                        <div className="absolute top-2 left-2 z-10 px-3 py-1 rounded bg-amber-500 text-white text-xs font-bold">
                            🔒 REDACTED VIEW
                        </div>
                        {content.expiresAt && (
                            <div className="absolute top-2 right-2 z-10">
                                <CountdownTimer expiresAt={content.expiresAt} className="shadow-lg" />
                            </div>
                        )}
                        <iframe
                            src={blobUrl}
                            className="w-full h-[500px] rounded-lg border-2 border-amber-300 bg-white"
                            title={`REDACTED - ${document.name}`}
                        />
                    </div>
                )
            }

            // 2. FULL access - PDF Preview (Original PDF)
            if (content.accessLevel === 'FULL' && effectivePreviewType === 'pdf') {
                return (
                    <iframe
                        src={blobUrl}
                        className="w-full h-[500px] rounded-lg border border-gray-200 bg-white"
                        title={document.name}
                    />
                )
            }

            // 3. FULL access - Image Preview (Original Image)
            if (content.accessLevel === 'FULL' && effectivePreviewType === 'image') {
                return (
                    <div className="flex justify-center">
                        <img
                            src={blobUrl}
                            alt={document.name}
                            className="max-w-full max-h-[500px] rounded-lg border border-gray-200 object-contain"
                        />
                    </div>
                )
            }

            // 4. FULL access - Office Documents (Word, PPT, Excel) - Show download prompt
            if (content.accessLevel === 'FULL' && effectivePreviewType === 'office') {
                const getOfficeIcon = () => {
                    const type = (content.originalFileType || document.fileType || '').toLowerCase()
                    if (type.includes('word') || type.includes('doc')) return '📄'
                    if (type.includes('powerpoint') || type.includes('ppt')) return '📊'
                    if (type.includes('excel') || type.includes('xls')) return '📈'
                    return '📁'
                }
                
                return (
                    <div className="flex flex-col items-center justify-center py-12 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="text-6xl mb-4">{getOfficeIcon()}</div>
                        <h3 className="text-xl font-semibold text-gray-900 mb-2">{document.name}</h3>
                        <p className="text-gray-500 mb-6 text-center max-w-md">
                            This document type cannot be previewed in the browser. 
                            You have full access - download to view in the appropriate application.
                        </p>
                        <button
                            onClick={handleDownload}
                            className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg transition font-medium"
                        >
                            <Download className="w-5 h-5" />
                            Download Original File
                        </button>
                        <p className="text-xs text-gray-400 mt-4">
                            File type: {content.originalFileType || document.fileType}
                        </p>
                    </div>
                )
            }
        }

        // Fallback: Text Content Display (for text files or when blob not available)
        if (content.content && content.accessLevel === 'FULL' && effectivePreviewType === 'text') {
            return (
                <pre className="whitespace-pre-wrap text-sm text-gray-700 font-mono bg-gray-50 p-4 rounded-lg overflow-x-auto max-h-[500px] overflow-y-auto border border-gray-200">
                    {content.content}
                </pre>
            )
        }

        // For redacted without blob, show text content with warning
        if (content.content && content.accessLevel === 'REDACTED') {
            return (
                <div className="relative">
                    <div className="mb-2 px-3 py-2 rounded bg-amber-50 border border-amber-200 text-amber-700 text-sm">
                        ⚠️ Redacted content preview. Download for full PDF with watermarks.
                    </div>
                    <pre className="whitespace-pre-wrap text-sm text-gray-700 font-mono bg-gray-50 p-4 rounded-lg overflow-x-auto max-h-[400px] overflow-y-auto border-2 border-amber-200">
                        {content.content}
                    </pre>
                </div>
            )
        }

        // FULL access but blob still loading
        if (content.accessLevel === 'FULL' && !blobUrl && isBlobLoading) {
            return (
                <div className="flex flex-col items-center justify-center py-12 bg-gray-50 rounded-lg border border-gray-200">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-4" />
                    <p className="text-gray-500">Loading file preview...</p>
                </div>
            )
        }

        // FULL access but blob failed - show download option with extracted text preview
        if (content.accessLevel === 'FULL' && !blobUrl && !isBlobLoading) {
            return (
                <div className="space-y-4">
                    <div className="flex flex-col items-center justify-center py-8 bg-gray-50 rounded-lg border border-gray-200">
                        <File className="w-12 h-12 text-gray-400 mb-3" />
                        <p className="text-gray-600 mb-4">Preview not available - download the original file</p>
                        <button
                            onClick={async () => {
                                try {
                                    const blob = await documentsApi.download(document.id)
                                    const url = URL.createObjectURL(blob)
                                    const link = window.document.createElement('a')
                                    link.href = url
                                    link.download = document.name
                                    link.click()
                                    URL.revokeObjectURL(url)
                                } catch (e) {
                                    console.error('Download failed', e)
                                }
                            }}
                            className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg transition font-medium"
                        >
                            <Download className="w-5 h-5" />
                            Download Original File
                        </button>
                    </div>
                    {content.content && (
                        <div>
                            <p className="text-sm text-gray-500 mb-2">Extracted text preview:</p>
                            <pre className="whitespace-pre-wrap text-sm text-gray-700 font-mono bg-gray-50 p-4 rounded-lg overflow-x-auto max-h-[300px] overflow-y-auto border border-gray-200">
                                {content.content.substring(0, 2000)}{content.content.length > 2000 ? '...' : ''}
                            </pre>
                        </div>
                    )}
                </div>
            )
        }

        return (
            <div className="flex flex-col items-center justify-center py-8 text-gray-500 bg-gray-50 rounded-lg border border-gray-200">
                <File className="w-12 h-12 mb-3 opacity-50" />
                <p className="mb-4">No preview available for this file type</p>
                {blobUrl && content.accessLevel === 'FULL' && (
                    <button
                        onClick={handleDownload}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition"
                    >
                        <Download className="w-4 h-4" />
                        Download to View
                    </button>
                )}
            </div>
        )
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-4xl max-h-[90vh] glass-card flex flex-col"
            >
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                            {getFileIcon(document.fileType || document.type)}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg font-bold text-gray-900 truncate">{document.name}</h2>
                            <div className="flex items-center gap-2 mt-1">
                                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${getSecurityLevelColor(document.securityLevel)}`}>
                                    {getSecurityLevelLabel(document.securityLevel)}
                                </span>
                                {content && (
                                    <span className={`px-2 py-0.5 rounded text-xs font-medium border ${getAccessLevelColor(content.accessLevel)}`}>
                                        {content.accessLevel.replace('_', ' ')} ACCESS
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Emergency Access Timer */}
                        {content?.expiresAt && content.accessLevel !== 'DENIED' && (
                            <CountdownTimer expiresAt={content.expiresAt} />
                        )}
                        <button
                            onClick={onClose}
                            className="p-2 rounded-lg hover:bg-gray-100 transition"
                        >
                            <X className="w-5 h-5 text-gray-500" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4">
                    {isLoading ? (
                        <div className="flex items-center justify-center h-64">
                            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center py-12">
                            {/* Check if denial is from Adaptive Permission Agent */}
                            {error.toLowerCase().includes('adaptive permission') ? (
                                <>
                                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-100 to-teal-100 flex items-center justify-center mb-4">
                                        <Brain className="w-10 h-10 text-cyan-600" />
                                    </div>
                                    <p className="text-xl font-semibold text-cyan-700 mb-2">AI Security Decision</p>
                                    <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-4 mb-6 max-w-md">
                                        <p className="text-sm text-cyan-800 text-center">
                                            <span className="font-semibold">Adaptive Permission Agent</span> has analyzed your access request and determined it cannot be granted at this time.
                                        </p>
                                        <p className="text-sm text-cyan-600 mt-2 text-center italic">
                                            "{error.replace('Access denied by Adaptive Permission Agent: ', '')}"
                                        </p>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <Shield className="w-16 h-16 text-red-400 mb-4" />
                                    <p className="text-xl font-semibold text-red-600 mb-2">Access Denied</p>
                                    <p className="text-sm text-gray-500 mb-6 text-center max-w-md">{error}</p>
                                </>
                            )}
                            
                            {/* Escalation Request Section */}
                            {escalationSubmitted ? (
                                <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-center max-w-md">
                                    <div className="w-12 h-12 mx-auto mb-3 bg-green-100 rounded-full flex items-center justify-center">
                                        <Send className="w-6 h-6 text-green-600" />
                                    </div>
                                    <h3 className="text-green-800 font-semibold mb-1">Request Submitted!</h3>
                                    <p className="text-green-600 text-sm">
                                        Your escalation request has been sent to administrators for review.
                                        You'll be notified once it's approved.
                                    </p>
                                </div>
                            ) : showEscalationForm ? (
                                <div className="w-full max-w-md p-4 bg-amber-50 border border-amber-200 rounded-lg">
                                    <div className="flex items-center gap-2 mb-3">
                                        <AlertTriangle className="w-5 h-5 text-amber-600" />
                                        <h3 className="text-amber-800 font-semibold">Request Access Escalation</h3>
                                    </div>
                                    <p className="text-sm text-amber-700 mb-4">
                                        Explain why you need access to this document. An administrator will review your request.
                                    </p>
                                    <textarea
                                        value={escalationJustification}
                                        onChange={(e) => setEscalationJustification(e.target.value)}
                                        placeholder="I need access to this document because..."
                                        className="w-full p-3 border border-amber-300 rounded-lg text-sm resize-none focus:ring-2 focus:ring-amber-400 focus:border-transparent"
                                        rows={4}
                                    />
                                    <div className="flex gap-2 mt-3">
                                        <button
                                            onClick={handleSubmitEscalation}
                                            disabled={isSubmittingEscalation || !escalationJustification.trim()}
                                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-500 transition disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {isSubmittingEscalation ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Send className="w-4 h-4" />
                                            )}
                                            Submit Request
                                        </button>
                                        <button
                                            onClick={() => setShowEscalationForm(false)}
                                            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-3">
                                    <p className="text-sm text-gray-500">Need access to this document?</p>
                                    <button
                                        onClick={() => setShowEscalationForm(true)}
                                        className="flex items-center gap-2 px-6 py-3 bg-amber-600 text-white rounded-lg hover:bg-amber-500 transition font-medium"
                                    >
                                        <Send className="w-5 h-5" />
                                        Request Access Escalation
                                    </button>
                                    <p className="text-xs text-gray-400 text-center max-w-sm mt-2">
                                        Submit a request to an administrator explaining why you need access.
                                        They can grant you temporary access to this document.
                                    </p>
                                </div>
                            )}
                        </div>
                    ) : content ? (
                        <>
                            {/* Access description */}
                            {content.accessDescription && (
                                <div className="mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-600">
                                    {content.accessDescription}
                                </div>
                            )}

                            {/* Redaction summary */}
                            {content.totalRedactions > 0 && (
                                <div className="mb-4">
                                    <button
                                        onClick={() => setShowRedactionDetails(!showRedactionDetails)}
                                        className="flex items-center gap-2 text-sm text-amber-600 hover:text-amber-500 transition"
                                    >
                                        {showRedactionDetails ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        {content.totalRedactions} sections redacted
                                    </button>

                                    {showRedactionDetails && content.redactedSections && (
                                        <div className="mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                                            <div className="space-y-2">
                                                {content.redactedSections.map((section, i) => (
                                                    <div key={i} className="flex items-center justify-between text-sm">
                                                        <span className="text-gray-700">{section.category}</span>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-gray-500">{section.count} items</span>
                                                            <span className="px-2 py-0.5 rounded bg-gray-100 text-xs text-gray-600">
                                                                Requires Level {section.requiredClearance}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* File Preview */}
                            <div className="prose max-w-none">
                                {renderFilePreview()}
                            </div>
                        </>
                    ) : null}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-gray-200 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        {content && (content.accessLevel === 'FULL' || content.accessLevel === 'REDACTED') && blobUrl && (
                            <button
                                onClick={handleDownload}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${
                                    content.accessLevel === 'REDACTED' 
                                        ? 'bg-amber-500 hover:bg-amber-400 text-white font-medium' 
                                        : 'bg-green-600 hover:bg-green-500 text-white'
                                }`}
                            >
                                <Download className="w-4 h-4" />
                                {content.accessLevel === 'REDACTED' 
                                    ? 'Download Redacted PDF' 
                                    : 'Download Original File'}
                            </button>
                        )}
                        {content?.accessLevel === 'REDACTED' && content.expiresAt && (
                            <span className="text-xs text-amber-600">
                                Access expires: {new Date(content.expiresAt).toLocaleString()}
                            </span>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                    >
                        Close
                    </button>
                </div>
            </motion.div>
        </motion.div>
    )
}
