import { motion } from 'framer-motion'

interface SkeletonProps {
    className?: string
    animate?: boolean
}

export function Skeleton({ className = '', animate = true }: SkeletonProps) {
    return (
        <div
            className={`bg-slate-700/50 rounded ${animate ? 'animate-pulse' : ''} ${className}`}
        />
    )
}

export function DocumentCardSkeleton() {
    return (
        <div className="glass-card p-4">
            {/* Header */}
            <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-3">
                    <Skeleton className="w-10 h-10 rounded-lg" />
                    <div>
                        <Skeleton className="w-32 h-4 mb-2" />
                        <Skeleton className="w-16 h-3" />
                    </div>
                </div>
                <Skeleton className="w-2 h-2 rounded-full" />
            </div>

            {/* Security Level */}
            <div className="flex items-center gap-2 mb-3">
                <Skeleton className="w-20 h-6 rounded" />
                <Skeleton className="w-16 h-6 rounded" />
            </div>

            {/* Summary */}
            <Skeleton className="w-full h-10 mb-3" />

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-700">
                <Skeleton className="w-24 h-4" />
                <div className="flex gap-1">
                    <Skeleton className="w-7 h-7 rounded-lg" />
                    <Skeleton className="w-7 h-7 rounded-lg" />
                </div>
            </div>
        </div>
    )
}

export function DocumentGridSkeleton({ count = 6 }: { count?: number }) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: count }).map((_, i) => (
                <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                >
                    <DocumentCardSkeleton />
                </motion.div>
            ))}
        </div>
    )
}

export function UserRowSkeleton() {
    return (
        <div className="glass-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div>
                    <Skeleton className="w-40 h-4 mb-2" />
                    <div className="flex items-center gap-2">
                        <Skeleton className="w-16 h-3" />
                        <Skeleton className="w-12 h-3" />
                    </div>
                </div>
            </div>
            <Skeleton className="w-16 h-6 rounded" />
        </div>
    )
}

export function UserListSkeleton({ count = 5 }: { count?: number }) {
    return (
        <div className="space-y-3">
            {Array.from({ length: count }).map((_, i) => (
                <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                >
                    <UserRowSkeleton />
                </motion.div>
            ))}
        </div>
    )
}

export function ActivityItemSkeleton() {
    return (
        <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-800/30">
            <Skeleton className="w-8 h-8 rounded-lg flex-shrink-0" />
            <div className="flex-1 min-w-0">
                <Skeleton className="w-48 h-4 mb-2" />
                <Skeleton className="w-32 h-3" />
            </div>
            <Skeleton className="w-24 h-3" />
        </div>
    )
}

export function AIDecisionSkeleton() {
    return (
        <div className="glass-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <Skeleton className="w-20 h-6 rounded" />
                <div>
                    <Skeleton className="w-32 h-4 mb-2" />
                    <Skeleton className="w-48 h-3" />
                </div>
            </div>
            <Skeleton className="w-5 h-5 rounded" />
        </div>
    )
}

export function StatCardSkeleton() {
    return (
        <div className="text-center">
            <Skeleton className="w-12 h-6 mx-auto mb-1" />
            <Skeleton className="w-20 h-3 mx-auto" />
        </div>
    )
}

export function StatsBarSkeleton() {
    return (
        <div className="bg-slate-800/50 border-b border-slate-700">
            <div className="max-w-7xl mx-auto px-4 py-3">
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
                    {Array.from({ length: 7 }).map((_, i) => (
                        <StatCardSkeleton key={i} />
                    ))}
                </div>
            </div>
        </div>
    )
}
