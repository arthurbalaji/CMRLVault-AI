import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authApi, User, LoginRequest, RegisterRequest } from '../api/auth'

interface AuthState {
    token: string | null
    user: User | null
    isAuthenticated: boolean
    isLoading: boolean
    error: string | null

    login: (data: LoginRequest) => Promise<void>
    register: (data: RegisterRequest) => Promise<void>
    logout: () => void
    refreshUser: () => Promise<void>
    clearError: () => void
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            token: null,
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,

            login: async (data: LoginRequest) => {
                set({ isLoading: true, error: null })
                try {
                    const response = await authApi.login(data)
                    set({
                        token: response.access_token,
                        user: response.user,
                        isAuthenticated: true,
                        isLoading: false,
                    })
                } catch (error: unknown) {
                    const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Login failed'
                    set({ error: message, isLoading: false })
                    throw error
                }
            },

            register: async (data: RegisterRequest) => {
                set({ isLoading: true, error: null })
                try {
                    const response = await authApi.register(data)
                    set({
                        token: response.access_token,
                        user: response.user,
                        isAuthenticated: true,
                        isLoading: false,
                    })
                } catch (error: unknown) {
                    const message = (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Registration failed'
                    set({ error: message, isLoading: false })
                    throw error
                }
            },

            logout: () => {
                authApi.logout().catch(() => { })
                set({
                    token: null,
                    user: null,
                    isAuthenticated: false,
                })
            },

            refreshUser: async () => {
                const { token } = get()
                if (!token) return

                try {
                    const user = await authApi.getMe()
                    set({ user })
                } catch {
                    set({
                        token: null,
                        user: null,
                        isAuthenticated: false,
                    })
                }
            },

            clearError: () => set({ error: null }),
        }),
        {
            name: 'cmrl-auth',
            partialize: (state) => ({
                token: state.token,
                user: state.user,
                isAuthenticated: state.isAuthenticated,
            }),
        }
    )
)
