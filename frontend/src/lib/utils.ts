import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export function getSecurityLevelColor(level: number): string {
    switch (level) {
        case 1: return 'bg-green-100 text-green-800 border-green-300'
        case 2: return 'bg-blue-100 text-blue-800 border-blue-300'
        case 3: return 'bg-yellow-100 text-yellow-800 border-yellow-300'
        case 4: return 'bg-orange-100 text-orange-800 border-orange-300'
        case 5: return 'bg-red-100 text-red-800 border-red-300'
        default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
}

export function getSecurityLevelLabel(level: number): string {
    switch (level) {
        case 1: return 'PUBLIC'
        case 2: return 'INTERNAL'
        case 3: return 'CONFIDENTIAL'
        case 4: return 'RESTRICTED'
        case 5: return 'SECRET'
        default: return 'UNKNOWN'
    }
}

export function formatDate(date: string | Date): string {
    return new Date(date).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

export function formatTimeRemaining(expiresAt: Date | string): string {
    const diff = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
    const mins = Math.floor(diff / 60)
    const secs = diff % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function isExpired(expiresAt: Date | string): boolean {
    return new Date(expiresAt).getTime() <= Date.now()
}

export function getRiskBadgeColor(riskScore: number): string {
    if (riskScore >= 80) return 'bg-red-100 text-red-800 border-red-300'
    if (riskScore >= 50) return 'bg-orange-100 text-orange-800 border-orange-300'
    if (riskScore >= 30) return 'bg-yellow-100 text-yellow-800 border-yellow-300'
    return 'bg-green-100 text-green-800 border-green-300'
}

export function getSeverityBadge(severity: string): string {
    switch (severity) {
        case 'CRITICAL': return 'bg-red-600 text-white'
        case 'HIGH': return 'bg-red-500 text-white'
        case 'MEDIUM': return 'bg-orange-500 text-white'
        case 'LOW': return 'bg-yellow-500 text-black'
        default: return 'bg-gray-500 text-white'
    }
}

export function getAgentBadgeColor(agentType: string): string {
    switch (agentType) {
        case 'CLASSIFIER': return 'bg-blue-100 text-blue-800'
        case 'EMERGENCY': return 'bg-orange-100 text-orange-800'
        case 'SENTINEL': return 'bg-red-100 text-red-800'
        case 'REDACTOR': return 'bg-purple-100 text-purple-800'
        case 'SANITIZER': return 'bg-green-100 text-green-800'
        default: return 'bg-gray-100 text-gray-800'
    }
}

export function countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length
}

export function getStatusColor(status: string): string {
    switch (status) {
        case 'READY': return 'bg-green-500'
        case 'SCANNING': return 'bg-blue-500'
        case 'SANITIZING': return 'bg-purple-500'
        case 'CLASSIFYING': return 'bg-yellow-500'
        case 'ERROR': return 'bg-red-500'
        default: return 'bg-gray-500'
    }
}
