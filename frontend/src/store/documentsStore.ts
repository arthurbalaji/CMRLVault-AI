import { create } from 'zustand'
import { documentsApi, Document } from '../api/documents'
import { emergencyApi, EmergencyAccess } from '../api/index'

interface DocumentsState {
    documents: Document[]
    selectedDocument: Document | null
    emergencyGrants: EmergencyAccess[]
    isLoading: boolean
    error: string | null

    fetchDocuments: () => Promise<void>
    uploadDocument: (file: File) => Promise<Document>
    deleteDocument: (id: string) => Promise<void>
    selectDocument: (doc: Document | null) => void

    requestEmergencyAccess: (documentId: string, justification: string) => Promise<EmergencyAccess>
    fetchEmergencyGrants: () => Promise<void>

    clearError: () => void
}

export const useDocumentsStore = create<DocumentsState>()((set) => ({
    documents: [],
    selectedDocument: null,
    emergencyGrants: [],
    isLoading: false,
    error: null,

    fetchDocuments: async () => {
        set({ isLoading: true, error: null })
        try {
            const documents = await documentsApi.list()
            set({ documents, isLoading: false })
        } catch (error: unknown) {
            const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to load documents'
            set({ error: message, isLoading: false })
        }
    },

    uploadDocument: async (file: File) => {
        set({ isLoading: true, error: null })
        try {
            const document = await documentsApi.upload(file)
            // Don't add to state directly - fetch fresh list to avoid duplicates
            const documents = await documentsApi.list()
            set({ documents, isLoading: false })
            return document
        } catch (error: unknown) {
            const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Upload failed'
            set({ error: message, isLoading: false })
            throw error
        }
    },

    deleteDocument: async (id: string) => {
        try {
            await documentsApi.delete(id)
            set((state) => ({
                documents: state.documents.filter((doc) => doc.id !== id),
                selectedDocument: state.selectedDocument?.id === id ? null : state.selectedDocument,
            }))
        } catch (error: unknown) {
            const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Delete failed'
            set({ error: message })
            throw error
        }
    },

    selectDocument: (doc) => {
        set({ selectedDocument: doc })
    },

    requestEmergencyAccess: async (documentId, justification) => {
        set({ isLoading: true, error: null })
        try {
            const grant = await emergencyApi.request({
                document_id: documentId,
                justification,
            })
            set((state) => ({
                emergencyGrants: [grant, ...state.emergencyGrants],
                isLoading: false,
            }))
            return grant
        } catch (error: unknown) {
            const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Emergency request failed'
            set({ error: message, isLoading: false })
            throw error
        }
    },

    fetchEmergencyGrants: async () => {
        try {
            const grants = await emergencyApi.getActive()
            set({ emergencyGrants: grants })
        } catch {
            // Silent fail for non-critical
        }
    },

    clearError: () => set({ error: null }),
}))
