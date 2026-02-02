import api from './client'

export const adminApi = {
    resetSystem: async (): Promise<void> => {
        await api.post('/api/admin/reset-system')
    }
}
