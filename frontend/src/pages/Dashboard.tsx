import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Shield, LogOut, Upload, FileText, Users, Brain, AlertTriangle,
    ChevronDown, Menu, X, Zap
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { useDocumentsStore } from '../store/documentsStore'
import { activityApi, Stats, sentinelApi, agentsApi, RealtimeStats } from '../api/index'
import UploadZone from '../components/UploadZone'
import DocumentGrid from '../components/DocumentGrid'
import AdminPanel from '../components/AdminPanel'
import CommandCenter from '../components/CommandCenter'
import toast from 'react-hot-toast'

type Tab = 'documents' | 'command-center' | 'admin'

export default function Dashboard() {
    const { user, logout } = useAuthStore()
    const { fetchDocuments, fetchEmergencyGrants } = useDocumentsStore()
    const [activeTab, setActiveTab] = useState<Tab>('documents')
    const [stats, setStats] = useState<Stats | null>(null)
    const [realtimeStats, setRealtimeStats] = useState<RealtimeStats | null>(null)
    const [showUserMenu, setShowUserMenu] = useState(false)
    const [showMobileNav, setShowMobileNav] = useState(false)
    const [showUpload, setShowUpload] = useState(false)

    const isAdmin = user?.role === 'DIRECTOR' || user?.role === 'SUPERVISOR'

    useEffect(() => {
        fetchDocuments()
        fetchEmergencyGrants()
        
        // Load realtime stats for header
        agentsApi.getRealtimeStats().then(setRealtimeStats).catch(() => {})

        if (isAdmin) {
            activityApi.getStats().then(setStats).catch(() => { })
        }
        
        // Refresh realtime stats every 60 seconds
        const interval = setInterval(() => {
            agentsApi.getRealtimeStats().then(setRealtimeStats).catch(() => {})
        }, 60000)
        
        return () => clearInterval(interval)
    }, [fetchDocuments, fetchEmergencyGrants, isAdmin])

    const handleLogout = () => {
        logout()
        toast.success('Logged out successfully')
    }

    const handleSimulateThreat = async () => {
        if (!confirm('⚠️ THREAT SIMULATION\n\nThis will:\n• Generate 8 suspicious activity logs\n• Trigger Sentinel AI analysis\n• Suspend your account\n\nYour account will need admin reactivation.\n\nContinue?')) return

        try {
            toast.loading('Generating suspicious activities...', { id: 'threat-sim' })
            
            const result = await sentinelApi.simulateThreat()
            
            toast.dismiss('threat-sim')
            
            // Show detailed threat assessment
            const assessment = result.threatAssessment as {
                threatLevel?: string
                threatScore?: number
                patternsDetected?: number
            }
            
            toast.error(
                `🚨 CRITICAL THREAT DETECTED\n\nThreat Level: ${assessment.threatLevel || 'CRITICAL'}\nScore: ${assessment.threatScore || 95}/100\nPatterns: ${assessment.patternsDetected || 5} detected\n\nAccount suspended. Logging out...`,
                { duration: 5000 }
            )
            
            // Force logout after showing the message
            setTimeout(() => {
                logout()
                window.location.reload()
            }, 3000)
            
        } catch (error) {
            toast.dismiss('threat-sim')
            toast.error('Failed to simulate threat')
        }
    }

    const navItems = [
        { id: 'documents' as Tab, label: 'Documents', icon: FileText },
        { id: 'command-center' as Tab, label: 'Command Center', icon: Shield },
        ...(isAdmin ? [
            { id: 'admin' as Tab, label: 'Administration', icon: Users },
        ] : []),
    ]

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            {/* Header */}
            <header className="glass sticky top-0 z-50 bg-white">
                <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
                    {/* Logo */}
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                            <Shield className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-gray-900">CMRLVault AI</h1>
                            <p className="text-xs text-gray-500">Document Security Platform</p>
                        </div>
                        {/* AI Activity Badge */}
                        {realtimeStats && (
                            <div className="hidden lg:flex items-center gap-2 ml-4 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-full">
                                <Brain className="w-4 h-4 text-purple-500" />
                                <span className="text-xs font-medium text-gray-700">
                                    8 AI Agents
                                </span>
                                <span className="text-xs text-gray-400">|</span>
                                <span className="text-xs font-bold text-blue-600">
                                    {realtimeStats.stats.decisionsToday} decisions today
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Desktop Nav */}
                    <nav className="hidden md:flex items-center gap-1">
                        {navItems.map((item) => (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${activeTab === item.id
                                    ? 'bg-blue-50 text-blue-600'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                                    }`}
                            >
                                <item.icon className="w-4 h-4" />
                                <span className="text-sm font-medium">{item.label}</span>
                            </button>
                        ))}
                    </nav>

                    {/* Actions */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setShowUpload(true)}
                            className="hidden sm:flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg hover:from-blue-600 hover:to-purple-700 transition"
                        >
                            <Upload className="w-4 h-4" />
                            <span className="text-sm font-medium">Upload</span>
                        </button>

                        {/* Simulate Threat Button (All Users) */}
                        <button
                            onClick={handleSimulateThreat}
                            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition"
                            title="Simulate a security threat - generates suspicious activity logs and suspends account"
                        >
                            <Zap className="w-5 h-5" />
                            <span className="hidden sm:inline">Demo Threat</span>
                        </button>

                        {/* User Menu */}
                        <div className="relative">
                            <button
                                onClick={() => setShowUserMenu(!showUserMenu)}
                                className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-100 transition"
                            >
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-medium text-sm">
                                    {user?.email[0].toUpperCase()}
                                </div>
                                <div className="hidden sm:block text-left">
                                    <p className="text-sm font-medium text-gray-900">{user?.role}</p>
                                    <p className="text-xs text-gray-500">Level {user?.clearanceLevel}</p>
                                </div>
                                <ChevronDown className="w-4 h-4 text-gray-500 hidden sm:block" />
                            </button>

                            <AnimatePresence>
                                {showUserMenu && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 10 }}
                                        className="absolute right-0 top-full mt-2 w-64 glass-card py-2"
                                    >
                                        <div className="px-4 py-3 border-b border-gray-200">
                                            <p className="text-sm font-medium text-gray-900">{user?.email}</p>
                                            <p className="text-xs text-gray-500 mt-1">
                                                {user?.role} • Clearance Level {user?.clearanceLevel}
                                            </p>
                                            {user?.suspended && (
                                                <div className="mt-2 flex items-center gap-2 text-red-600 text-xs">
                                                    <AlertTriangle className="w-3 h-3" />
                                                    Account Suspended
                                                </div>
                                            )}
                                            {user?.flagged && (
                                                <div className="mt-2 flex items-center gap-2 text-amber-600 text-xs">
                                                    <AlertTriangle className="w-3 h-3" />
                                                    Account Flagged
                                                </div>
                                            )}
                                        </div>
                                        <button
                                            onClick={handleLogout}
                                            className="w-full flex items-center gap-3 px-4 py-3 text-left text-red-600 hover:bg-gray-50 transition"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            <span className="text-sm">Logout</span>
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Mobile menu toggle */}
                        <button
                            onClick={() => setShowMobileNav(!showMobileNav)}
                            className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition"
                        >
                            {showMobileNav ? <X className="w-5 h-5 text-gray-700" /> : <Menu className="w-5 h-5 text-gray-700" />}
                        </button>
                    </div>
                </div>

                {/* Mobile Nav */}
                <AnimatePresence>
                    {showMobileNav && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="md:hidden border-t border-gray-200 overflow-hidden"
                        >
                            <div className="px-4 py-2 space-y-1">
                                {navItems.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => {
                                            setActiveTab(item.id)
                                            setShowMobileNav(false)
                                        }}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === item.id
                                            ? 'bg-blue-50 text-blue-600'
                                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                                            }`}
                                    >
                                        <item.icon className="w-5 h-5" />
                                        <span className="font-medium">{item.label}</span>
                                    </button>
                                ))}
                                <button
                                    onClick={() => {
                                        setShowUpload(true)
                                        setShowMobileNav(false)
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-gradient-to-r from-blue-500 to-purple-600 text-white"
                                >
                                    <Upload className="w-5 h-5" />
                                    <span className="font-medium">Upload Document</span>
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </header>

            {/* Stats Bar (Admin only) */}
            {isAdmin && stats && (
                <div className="bg-white border-b border-gray-200 shadow-sm">
                    <div className="max-w-7xl mx-auto px-4 py-3">
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                            <StatCard label="Documents" value={stats.totalDocuments} />
                            <StatCard label="Active Users" value={stats.activeUsers} />
                            <StatCard label="AI Classifications" value={stats.aiClassifications} />
                            <StatCard label="Access Requests" value={stats.accessRequests} />
                            <StatCard label="Violations" value={stats.totalViolations} color={stats.totalViolations > 0 ? 'yellow' : 'green'} />
                            <StatCard label="High Risk Users" value={stats.highRiskUsers} color={stats.highRiskUsers > 0 ? 'red' : 'green'} />
                            <StatCard label="System Health" value={`${stats.systemHealth}%`} color={stats.systemHealth < 80 ? 'yellow' : 'green'} />
                        </div>
                    </div>
                </div>
            )}

            {/* Main Content */}
            <main className="flex-1 max-w-7xl mx-auto px-4 py-6 w-full">
                <AnimatePresence mode="wait">
                    {activeTab === 'documents' && (
                        <motion.div
                            key="documents"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                        >
                            <DocumentGrid />
                        </motion.div>
                    )}
                    {activeTab === 'command-center' && (
                        <motion.div
                            key="command-center"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                        >
                            <CommandCenter />
                        </motion.div>
                    )}
                    {activeTab === 'admin' && (
                        <motion.div
                            key="admin"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                        >
                            <AdminPanel />
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* Upload Modal */}
            <AnimatePresence>
                {showUpload && (
                    <UploadZone onClose={() => setShowUpload(false)} />
                )}
            </AnimatePresence>
        </div>
    )
}

function StatCard({ label, value, color = 'blue' }: { label: string; value: number | string; color?: 'blue' | 'green' | 'yellow' | 'red' }) {
    const colorClasses = {
        blue: 'text-blue-600',
        green: 'text-green-600',
        yellow: 'text-amber-600',
        red: 'text-red-600',
    }

    return (
        <div className="text-center">
            <p className={`text-xl font-bold ${colorClasses[color]}`}>{value}</p>
            <p className="text-xs text-gray-500">{label}</p>
        </div>
    )
}
