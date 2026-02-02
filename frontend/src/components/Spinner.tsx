import { motion } from 'framer-motion'

interface SpinnerProps {
    size?: 'sm' | 'md' | 'lg'
    color?: 'blue' | 'purple' | 'white'
    text?: string
}

export default function Spinner({ size = 'md', color = 'blue', text }: SpinnerProps) {
    const sizeClasses = {
        sm: 'w-5 h-5',
        md: 'w-8 h-8',
        lg: 'w-12 h-12',
    }

    const colorClasses = {
        blue: 'border-blue-500',
        purple: 'border-purple-500',
        white: 'border-white',
    }

    return (
        <div className="flex flex-col items-center justify-center gap-3">
            <motion.div
                className={`${sizeClasses[size]} rounded-full border-2 border-t-transparent ${colorClasses[color]}`}
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            />
            {text && (
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-sm text-slate-400"
                >
                    {text}
                </motion.p>
            )}
        </div>
    )
}

export function LoadingOverlay({ text = 'Loading...' }: { text?: string }) {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm"
        >
            <div className="flex flex-col items-center gap-4">
                <motion.div
                    className="w-16 h-16 rounded-full border-4 border-t-transparent border-blue-500"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                />
                <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="text-lg text-white font-medium"
                >
                    {text}
                </motion.p>
            </div>
        </motion.div>
    )
}

export function PulsingDot({ color = 'green' }: { color?: 'green' | 'yellow' | 'red' | 'blue' }) {
    const colorClasses = {
        green: 'bg-green-500',
        yellow: 'bg-yellow-500',
        red: 'bg-red-500',
        blue: 'bg-blue-500',
    }

    return (
        <span className="relative flex h-3 w-3">
            <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full ${colorClasses[color]} opacity-75`}
            />
            <span
                className={`relative inline-flex rounded-full h-3 w-3 ${colorClasses[color]}`}
            />
        </span>
    )
}

export function ProcessingIndicator({ steps, currentStep }: { steps: string[]; currentStep: number }) {
    return (
        <div className="space-y-3">
            {steps.map((step, index) => (
                <motion.div
                    key={step}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`flex items-center gap-3 ${index <= currentStep ? 'text-white' : 'text-slate-500'}`}
                >
                    <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-colors ${index < currentStep
                                ? 'bg-green-500 text-white'
                                : index === currentStep
                                    ? 'bg-blue-500 text-white animate-pulse'
                                    : 'bg-slate-700 text-slate-400'
                            }`}
                    >
                        {index < currentStep ? '✓' : index + 1}
                    </div>
                    <span className="text-sm">{step}</span>
                </motion.div>
            ))}
        </div>
    )
}
