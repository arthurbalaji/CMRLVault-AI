import axios from 'axios'
import { useAuthStore } from '../store/authStore'

// In production (Docker), use relative URL which nginx proxies to backend
// In development, use the backend URL directly
const API_URL = import.meta.env.VITE_API_URL || ''

export const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    // Important: ensure blob responses work correctly
    timeout: 60000,
})

// Request interceptor to add auth token
api.interceptors.request.use(
    (config) => {
        const token = useAuthStore.getState().token
        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }
        return config
    },
    (error) => {
        return Promise.reject(error)
    }
)

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Token expired or invalid
            useAuthStore.getState().logout()
        }
        return Promise.reject(error)
    }
)

export default api
