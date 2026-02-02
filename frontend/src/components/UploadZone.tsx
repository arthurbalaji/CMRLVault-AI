import { useCallback, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useDropzone } from 'react-dropzone'
import {
    Upload, X, FileText, Loader2, CheckCircle, AlertCircle,
    Shield, Brain, Search, Sparkles, FileImage, FileSpreadsheet,
    Presentation, File, FileType, Clock
} from 'lucide-react'
import { useDocumentsStore } from '../store/documentsStore'
import toast from 'react-hot-toast'

interface Props {
    onClose: () => void
}

type ProcessingStage = 'queued' | 'uploading' | 'scanning' | 'sanitizing' | 'classifying' | 'complete' | 'error'

interface FileUpload {
    id: string
    file: File
    stage: ProcessingStage
    error?: string
    documentName?: string
    securityLevel?: number
    classification?: string
    piiFound?: number
}

// File type configuration
const ACCEPTED_FILE_TYPES = {
    'application/pdf': ['.pdf'],
    'text/plain': ['.txt'],
    'text/markdown': ['.md'],
    'text/csv': ['.csv'],
    'application/json': ['.json'],
    // Word documents
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    'application/msword': ['.doc'],
    // PowerPoint
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
    'application/vnd.ms-powerpoint': ['.ppt'],
    // Excel
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
    'application/vnd.ms-excel': ['.xls'],
    // Images
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/gif': ['.gif'],
    'image/webp': ['.webp'],
    'image/bmp': ['.bmp'],
    'image/svg+xml': ['.svg'],
}

// Get icon for file type
const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase() || ''
    
    if (['pdf'].includes(ext)) return <FileText className="w-5 h-5 text-red-500" />
    if (['doc', 'docx'].includes(ext)) return <FileType className="w-5 h-5 text-blue-500" />
    if (['ppt', 'pptx'].includes(ext)) return <Presentation className="w-5 h-5 text-orange-500" />
    if (['xls', 'xlsx', 'csv'].includes(ext)) return <FileSpreadsheet className="w-5 h-5 text-green-500" />
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return <FileImage className="w-5 h-5 text-purple-500" />
    return <File className="w-5 h-5 text-gray-400" />
}

// Processing stage configuration
const STAGES: { key: ProcessingStage; label: string; icon: React.ReactNode; bgColor: string; textColor: string }[] = [
    { key: 'uploading', label: 'Upload', icon: <Upload className="w-3.5 h-3.5" />, bgColor: 'bg-blue-50', textColor: 'text-blue-600' },
    { key: 'scanning', label: 'Scan', icon: <Search className="w-3.5 h-3.5" />, bgColor: 'bg-cyan-50', textColor: 'text-cyan-600' },
    { key: 'sanitizing', label: 'Sanitize', icon: <Shield className="w-3.5 h-3.5" />, bgColor: 'bg-amber-50', textColor: 'text-amber-600' },
    { key: 'classifying', label: 'Classify', icon: <Brain className="w-3.5 h-3.5" />, bgColor: 'bg-purple-50', textColor: 'text-purple-600' },
    { key: 'complete', label: 'Ready', icon: <Sparkles className="w-3.5 h-3.5" />, bgColor: 'bg-green-50', textColor: 'text-green-600' },
]

const getStageIndex = (stage: ProcessingStage): number => {
    const idx = STAGES.findIndex(s => s.key === stage)
    return idx >= 0 ? idx : 0
}

// Large Processing Pipeline for main view
function LargeProcessingPipeline({ currentStage, fileName }: { currentStage: ProcessingStage; fileName: string }) {
    const currentIdx = getStageIndex(currentStage)
    
    return (
        <div className="flex flex-col items-center py-8">
            {/* File info */}
            <div className="flex items-center gap-3 mb-8">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center border border-gray-200">
                    {getFileIcon(fileName)}
                </div>
                <div>
                    <p className="text-lg text-gray-900 font-medium">{fileName}</p>
                    <p className="text-sm text-gray-500">Processing document...</p>
                </div>
            </div>
            
            {/* Large stage indicators */}
            <div className="flex items-center gap-2 w-full max-w-lg">
                {STAGES.map((stage, idx) => {
                    const isActive = currentStage === stage.key
                    const isComplete = currentIdx > idx
                    const isPending = currentIdx < idx
                    
                    return (
                        <div key={stage.key} className="flex items-center flex-1">
                            <motion.div
                                className={`flex flex-col items-center gap-2 flex-1 p-3 rounded-xl transition-all ${
                                    isActive 
                                        ? `${stage.bgColor} ring-2 ring-current ${stage.textColor}` 
                                        : isComplete 
                                            ? 'bg-green-50 text-green-600'
                                            : 'bg-gray-100 text-gray-400'
                                }`}
                                animate={isActive ? { scale: [1, 1.02, 1] } : {}}
                                transition={{ repeat: isActive ? Infinity : 0, duration: 1.5 }}
                            >
                                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-current/10">
                                    {isActive && <Loader2 className="w-5 h-5 animate-spin" />}
                                    {isComplete && <CheckCircle className="w-5 h-5" />}
                                    {isPending && <Clock className="w-5 h-5 opacity-50" />}
                                    {!isActive && !isComplete && !isPending && stage.icon}
                                </div>
                                <span className="text-xs font-medium">{stage.label}</span>
                            </motion.div>
                            {idx < STAGES.length - 1 && (
                                <div className={`w-4 h-1 rounded ${currentIdx > idx ? 'bg-green-500' : 'bg-gray-200'}`} />
                            )}
                        </div>
                    )
                })}
            </div>
            
            {/* Current action description */}
            <motion.p 
                key={currentStage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 text-sm text-gray-500 text-center"
            >
                {currentStage === 'uploading' && 'Uploading document to secure server...'}
                {currentStage === 'scanning' && 'Scanning document for content analysis...'}
                {currentStage === 'sanitizing' && 'Detecting and redacting sensitive PII data...'}
                {currentStage === 'classifying' && 'AI analyzing and classifying document...'}
                {currentStage === 'complete' && 'Document processed successfully!'}
            </motion.p>
        </div>
    )
}

export default function UploadZone({ onClose }: Props) {
    const { uploadDocument, fetchDocuments } = useDocumentsStore()
    const [uploads, setUploads] = useState<FileUpload[]>([])

    const simulateStages = async (uploadId: string) => {
        // Simulate stage progression with delays to show UI
        const stages: ProcessingStage[] = ['uploading', 'scanning', 'sanitizing', 'classifying']
        
        for (const stage of stages) {
            setUploads(prev => prev.map(u => 
                u.id === uploadId ? { ...u, stage } : u
            ))
            // Small delay to show each stage (actual processing happens in backend)
            await new Promise(resolve => setTimeout(resolve, 700))
        }
    }

    const processFile = async (fileUpload: FileUpload) => {
        try {
            // Start simulating stages in background
            simulateStages(fileUpload.id)

            // Actually upload and process (this takes time)
            const doc = await uploadDocument(fileUpload.file)

            // Mark as complete with details
            const piiCount = typeof doc.aiClassification?.piiCount === 'number' 
                ? doc.aiClassification.piiCount 
                : 0
            setUploads(prev => prev.map(u =>
                u.id === fileUpload.id ? {
                    ...u,
                    stage: 'complete' as ProcessingStage,
                    documentName: doc.name,
                    securityLevel: doc.securityLevel,
                    classification: doc.classification,
                    piiFound: piiCount
                } : u
            ))

            toast.success(`"${doc.name}" processed successfully!`)
        } catch (error: unknown) {
            const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Upload failed'
            setUploads(prev => prev.map(u =>
                u.id === fileUpload.id ? { ...u, stage: 'error' as ProcessingStage, error: message } : u
            ))
            toast.error(message)
        }
    }

    const onDrop = useCallback((acceptedFiles: File[]) => {
        const newUploads: FileUpload[] = acceptedFiles.map(file => ({
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            file,
            stage: 'queued' as ProcessingStage,
        }))

        setUploads(prev => [...prev, ...newUploads])

        // Process each file
        newUploads.forEach(processFile)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: ACCEPTED_FILE_TYPES,
        maxSize: 50 * 1024 * 1024, // 50MB
        maxFiles: 1, // One file at a time for better UX
        multiple: false,
    })

    const handleClose = () => {
        fetchDocuments()
        onClose()
    }

    const hasActiveUploads = uploads.some(u => 
        !['complete', 'error', 'queued'].includes(u.stage)
    )
    const currentUpload = uploads[uploads.length - 1] // Get the current/latest upload
    const isProcessing = currentUpload && !['complete', 'error', 'queued'].includes(currentUpload.stage)

    // Auto-close after successful completion
    useEffect(() => {
        if (currentUpload?.stage === 'complete') {
            const timer = setTimeout(() => {
                handleClose()
            }, 1500) // Close after 1.5 seconds to show success
            return () => clearTimeout(timer)
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentUpload?.stage])

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === e.currentTarget && !hasActiveUploads) handleClose()
            }}
        >
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-2xl glass-card p-6 max-h-[90vh] flex flex-col"
            >
                {/* Header - Only show when not processing */}
                {!isProcessing && (
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                <Upload className="w-5 h-5 text-blue-500" />
                                Upload Document
                            </h2>
                            <p className="text-sm text-gray-500 mt-1">
                                AI-powered document processing pipeline
                            </p>
                        </div>
                        <button
                            onClick={handleClose}
                            className="p-2 rounded-lg hover:bg-gray-100 transition"
                        >
                            <X className="w-5 h-5 text-gray-500" />
                        </button>
                    </div>
                )}

                {/* Processing View - Main focus when processing */}
                {isProcessing && currentUpload && (
                    <AnimatePresence>
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex-1"
                        >
                            <div className="text-center mb-4">
                                <h2 className="text-xl font-bold text-gray-900">Processing Document</h2>
                            </div>
                            <LargeProcessingPipeline 
                                currentStage={currentUpload.stage} 
                                fileName={currentUpload.file.name} 
                            />
                        </motion.div>
                    </AnimatePresence>
                )}

                {/* Success View */}
                {currentUpload?.stage === 'complete' && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="flex flex-col items-center py-12"
                    >
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                            className="w-20 h-20 rounded-full bg-green-50 flex items-center justify-center mb-4"
                        >
                            <CheckCircle className="w-10 h-10 text-green-500" />
                        </motion.div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2">Document Ready!</h2>
                        <p className="text-sm text-gray-500 mb-4">{currentUpload.file.name}</p>
                        <div className="flex flex-wrap justify-center gap-2">
                            {currentUpload.securityLevel && (
                                <span className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                                    currentUpload.securityLevel >= 4 ? 'bg-red-50 text-red-600' :
                                    currentUpload.securityLevel >= 3 ? 'bg-amber-50 text-amber-600' :
                                    'bg-green-50 text-green-600'
                                }`}>
                                    Security Level {currentUpload.securityLevel}
                                </span>
                            )}
                            {currentUpload.classification && (
                                <span className="px-3 py-1.5 rounded-lg text-sm font-medium bg-blue-50 text-blue-600">
                                    {currentUpload.classification}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-400 mt-4">Closing automatically...</p>
                    </motion.div>
                )}

                {/* Error View */}
                {currentUpload?.stage === 'error' && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col items-center py-12"
                    >
                        <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mb-4">
                            <AlertCircle className="w-10 h-10 text-red-500" />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2">Upload Failed</h2>
                        <p className="text-sm text-red-500 mb-4">{currentUpload.error}</p>
                        <button
                            onClick={() => setUploads([])}
                            className="px-6 py-2 rounded-lg font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition"
                        >
                            Try Again
                        </button>
                    </motion.div>
                )}

                {/* Dropzone - Only show when no uploads in progress */}
                {!currentUpload && (
                    <>
                        <div
                            {...getRootProps()}
                            className={`border-2 border-dashed rounded-xl p-8 text-center transition cursor-pointer ${
                                isDragActive
                                    ? 'border-blue-500 bg-blue-50'
                                    : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'
                            }`}
                        >
                            <input {...getInputProps()} />
                            
                            <motion.div
                                animate={isDragActive ? { scale: 1.1 } : { scale: 1 }}
                                className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${
                                    isDragActive ? 'bg-blue-100' : 'bg-gray-100'
                                }`}
                            >
                                <Upload className={`w-8 h-8 ${isDragActive ? 'text-blue-500' : 'text-gray-400'}`} />
                            </motion.div>

                            {isDragActive ? (
                                <p className="text-blue-600 font-medium text-lg">Drop file here...</p>
                            ) : (
                                <>
                                    <p className="text-gray-900 font-medium text-lg">Drag & drop a file here</p>
                                    <p className="text-gray-500 text-sm mt-1">or click to browse</p>
                                </>
                            )}

                            {/* Supported file types */}
                            <div className="mt-6 flex flex-wrap justify-center gap-2">
                                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-red-50 text-red-600 border border-red-200">
                                    <FileText className="w-3 h-3" /> PDF
                                </span>
                                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-blue-50 text-blue-600 border border-blue-200">
                                    <FileType className="w-3 h-3" /> Word
                                </span>
                                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-orange-50 text-orange-600 border border-orange-200">
                                    <Presentation className="w-3 h-3" /> PowerPoint
                                </span>
                                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-green-50 text-green-600 border border-green-200">
                                    <FileSpreadsheet className="w-3 h-3" /> Excel
                                </span>
                                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-purple-50 text-purple-600 border border-purple-200">
                                    <FileImage className="w-3 h-3" /> Images
                                </span>
                                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-gray-50 text-gray-600 border border-gray-200">
                                    <File className="w-3 h-3" /> Text/CSV
                                </span>
                            </div>

                            <p className="text-gray-400 text-xs mt-4">
                                Max file size: 50MB
                            </p>
                        </div>

                        {/* Processing Pipeline Info */}
                        <div className="mt-4 p-3 rounded-lg bg-gradient-to-r from-gray-50 to-white border border-gray-200">
                            <div className="flex items-center justify-center gap-2 text-xs">
                                <span className="flex items-center gap-1 text-blue-600">
                                    <Upload className="w-3 h-3" /> Upload
                                </span>
                                <span className="text-gray-300">→</span>
                                <span className="flex items-center gap-1 text-cyan-600">
                                    <Search className="w-3 h-3" /> Scan
                                </span>
                                <span className="text-gray-300">→</span>
                                <span className="flex items-center gap-1 text-amber-600">
                                    <Shield className="w-3 h-3" /> Sanitize PII
                                </span>
                                <span className="text-gray-300">→</span>
                                <span className="flex items-center gap-1 text-purple-600">
                                    <Brain className="w-3 h-3" /> AI Classify
                                </span>
                                <span className="text-gray-300">→</span>
                                <span className="flex items-center gap-1 text-green-600">
                                    <Sparkles className="w-3 h-3" /> Ready
                                </span>
                            </div>
                        </div>
                    </>
                )}
            </motion.div>
        </motion.div>
    )
}
