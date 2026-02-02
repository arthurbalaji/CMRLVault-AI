import api from './client'

export interface LoginRequest {
    email: string
    password: string
}

export interface RegisterRequest {
    email: string
    password: string
    role: string
    department?: string
    location?: string
}

export interface AuthResponse {
    access_token: string
    token_type: string
    user: User
}

export interface User {
    id: string
    email: string
    role: string
    roles: string[]
    clearanceLevel: number
    department?: string
    location?: string
    suspended: boolean
    suspensionReason?: string
    flagged: boolean
    flaggedReason?: string
    violationCount: number
    riskScore: number
    createdAt: string
    lastLoginAt?: string
}

export const authApi = {
    login: async (data: LoginRequest): Promise<AuthResponse> => {
        const response = await api.post('/api/auth/login', data)
        return response.data
    },

    register: async (data: RegisterRequest): Promise<AuthResponse> => {
        const response = await api.post('/api/auth/register', data)
        return response.data
    },

    logout: async (): Promise<void> => {
        await api.post('/api/auth/logout')
    },

    getMe: async (): Promise<User> => {
        const response = await api.get('/api/auth/me')
        return response.data
    },

    refresh: async (): Promise<AuthResponse> => {
        const response = await api.post('/api/auth/refresh')
        return response.data
    },
}
