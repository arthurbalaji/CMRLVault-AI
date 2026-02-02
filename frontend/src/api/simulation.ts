import api from './client'

export interface AttackResponse {
    message: string
    logs_generated: number
}

export const simulationApi = {
    triggerAttack: async (attackType: 'rapid_access' | 'unauthorized_download' | 'geo_anomaly'): Promise<AttackResponse> => {
        const response = await api.post('/api/simulation/attack', { attack_type: attackType })
        return response.data
    }
}
