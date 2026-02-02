import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, Lock, Mail, Loader2, AlertCircle } from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import toast from 'react-hot-toast'

export default function Login() {
    const navigate = useNavigate()
    const { login, isLoading, error, clearError } = useAuthStore()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        clearError()

        try {
            await login({ email, password })
            toast.success('Welcome back!')
            navigate('/dashboard')
        } catch {
            // Error is handled by store
        }
    }

    const demoAccounts = [
        { role: 'DIRECTOR', email: 'director@cmrl.gov.in', level: 5 },
        { role: 'SUPERVISOR', email: 'supervisor@cmrl.gov.in', level: 4 },
        { role: 'ENGINEER', email: 'engineer@cmrl.gov.in', level: 3 },
        { role: 'ANALYST', email: 'analyst@cmrl.gov.in', level: 2 },
        { role: 'STAFF', email: 'staff@cmrl.gov.in', level: 1 },
    ]

    const handleDemoLogin = async (demoEmail: string) => {
        clearError()
        try {
            await login({ email: demoEmail, password: 'demo123' })
            toast.success('Welcome! Logged in with demo account.')
            navigate('/dashboard')
        } catch {
            // Error is handled by store
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-md"
            >
                {/* Logo & Header */}
                <div className="text-center mb-8">
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
                        className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 mb-4"
                    >
                        <Shield className="w-10 h-10 text-white" />
                    </motion.div>
                    <h1 className="text-3xl font-bold gradient-text">CMRLVault AI</h1>
                    <p className="text-gray-500 mt-2">Zero-Touch Document Security Platform</p>
                </div>

                {/* Login Card */}
                <div className="glass-card p-8">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {error && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600"
                            >
                                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                                <span className="text-sm">{error}</span>
                            </motion.div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Email Address
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="your@email.com"
                                    required
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition text-gray-900 placeholder:text-gray-400"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Password
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    required
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition text-gray-900 placeholder:text-gray-400"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full py-3 px-4 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-white transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Signing in...
                                </>
                            ) : (
                                'Sign In'
                            )}
                        </button>
                    </form>

                    <div className="mt-6 text-center">
                        <p className="text-gray-500">
                            Don't have an account?{' '}
                            <Link to="/signup" className="text-blue-600 hover:text-blue-500 transition">
                                Sign up
                            </Link>
                        </p>
                    </div>
                </div>

                {/* Demo Accounts */}
                <div className="mt-8 glass-card p-6">
                    <h3 className="text-center text-sm font-medium text-gray-500 mb-4">
                        Demo Accounts (Password: demo123)
                    </h3>
                    <div className="grid grid-cols-1 gap-2">
                        {demoAccounts.map((account) => (
                            <button
                                key={account.email}
                                onClick={() => handleDemoLogin(account.email)}
                                disabled={isLoading}
                                className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-100 transition disabled:opacity-50"
                            >
                                <div className="flex items-center gap-3">
                                    <span className={`px-2 py-1 text-xs font-medium rounded ${account.level >= 4 ? 'bg-red-50 text-red-600' :
                                        account.level >= 3 ? 'bg-amber-50 text-amber-600' :
                                            'bg-green-50 text-green-600'
                                        }`}>
                                        Level {account.level}
                                    </span>
                                    <span className="text-gray-900 font-medium">{account.role}</span>
                                </div>
                                <span className="text-sm text-gray-500">{account.email}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </motion.div>
        </div>
    )
}
