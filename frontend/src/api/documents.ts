import api from './client'
import { useAuthStore } from '../store/authStore'

export interface Document {
    id: string
    name: string
    type?: string
    fileType?: string
    size?: number
    storagePath?: string
    storageUrl?: string
    securityLevel: number
    classification?: string
    department?: string
    summary: string[]
    keywords: string[]
    status: 'SCANNING' | 'SANITIZING' | 'CLASSIFYING' | 'READY' | 'ERROR'
    sanitized: boolean
    uploadedBy?: string
    uploadedByEmail?: string
    aiClassification?: Record<string, unknown>
    uploadedAt?: string
    createdAt?: string
}

export interface DocumentContent {
    id: string
    name: string
    content: string
    accessLevel: 'FULL' | 'PARTIAL' | 'REDACTED' | 'HEAVILY_REDACTED' | 'DENIED'
    accessDescription?: string
    redactedSections?: Array<{
        category: string
        count: number
        requiredClearance: number
        clearanceName: string
    }>
    totalRedactions: number
    originalFileType?: string  // MIME type of original file or 'application/pdf' for redacted
    expiresAt?: string  // ISO timestamp for emergency access expiry
}

export const documentsApi = {
    list: async (): Promise<Document[]> => {
        const response = await api.get('/api/documents')
        return response.data
    },

    get: async (id: string): Promise<Document> => {
        const response = await api.get(`/api/documents/${id}`)
        return response.data
    },

    upload: async (file: File): Promise<Document> => {
        const formData = new FormData()
        formData.append('file', file)
        const response = await api.post('/api/documents/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        })
        return response.data
    },

    delete: async (id: string): Promise<void> => {
        await api.delete(`/api/documents/${id}`)
    },

    getContent: async (id: string): Promise<DocumentContent> => {
        const response = await api.get(`/api/documents/${id}/content`)
        return response.data
    },

    download: async (id: string): Promise<Blob> => {
        console.log('Download: Starting download for document', id)
        
        // Bypass axios completely - use native fetch with manual blob handling
        const token = useAuthStore.getState().token
        
        try {
            const response = await fetch(`/api/documents/${id}/download`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/pdf, application/octet-stream, */*',
                },
                cache: 'no-store', // Force no caching
                credentials: 'same-origin',
            })
            
            console.log('Download: Response status:', response.status)
            console.log('Download: Response headers:', Object.fromEntries(response.headers.entries()))
            console.log('Download: Response ok:', response.ok)
            console.log('Download: Response type:', response.type)
            console.log('Download: Response bodyUsed:', response.bodyUsed)
            
            // 204 means No Content - this should NOT happen for downloads
            if (response.status === 204) {
                console.error('Download: Received 204 No Content - this is wrong!')
                throw new Error('Download failed: Server returned 204 No Content')
            }
            
            if (!response.ok || response.status !== 200) {
                const text = await response.text()
                console.error('Download: Error response:', text)
                throw new Error(`Download failed: ${response.status} - ${text}`)
            }
            
            // Check content-length header
            const contentLength = response.headers.get('content-length')
            console.log('Download: Content-Length header:', contentLength)
            
            // Get the blob
            const blob = await response.blob()
            console.log('Download: Blob created:', blob.type, blob.size)
            
            if (blob.size === 0) {
                console.error('Download: Received empty blob despite 200 OK')
                throw new Error('Download failed: empty response despite 200 OK')
            }
            
            return blob
        } catch (error: any) {
            console.error('Download: Exception occurred:', error)
            throw error
        }
    },

    // Direct download via new window/tab (bypasses JS blob handling)
    downloadDirect: (id: string): void => {
        const token = useAuthStore.getState().token
        // Create a form to POST to the download endpoint
        const url = `/api/documents/${id}/download`
        
        // Use a link with token in URL for direct download (temporary solution)
        // Note: This is less secure but guaranteed to work
        const link = window.document.createElement('a')
        link.href = url
        link.download = ''
        
        // Create a temporary iframe for the download with auth header
        const iframe = window.document.createElement('iframe')
        iframe.style.display = 'none'
        iframe.src = 'about:blank'
        window.document.body.appendChild(iframe)
        
        // Build request with auth
        const form = iframe.contentDocument?.createElement('form') || window.document.createElement('form')
        form.method = 'GET'
        form.action = url
        
        // We can't add headers to form, so let's use fetch and trigger download differently
        fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        }).then(response => response.blob())
        .then(blob => {
            const blobUrl = URL.createObjectURL(blob)
            const a = window.document.createElement('a')
            a.href = blobUrl
            a.download = 'document'
            a.click()
            URL.revokeObjectURL(blobUrl)
        }).finally(() => {
            window.document.body.removeChild(iframe)
        })
    },
}
