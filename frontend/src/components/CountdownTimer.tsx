import { useState, useEffect } from 'react'
import { Clock, AlertTriangle } from 'lucide-react'

interface Props {
    expiresAt: string // ISO timestamp
    className?: string
}

export default function CountdownTimer({ expiresAt, className = '' }: Props) {
    const [timeLeft, setTimeLeft] = useState<string>('')
    const [isExpired, setIsExpired] = useState(false)
    const [isCritical, setIsCritical] = useState(false)

    useEffect(() => {
        const calculateTimeLeft = () => {
            const now = new Date().getTime()
            const expiry = new Date(expiresAt).getTime()
            const diff = expiry - now

            if (diff <= 0) {
                setIsExpired(true)
                setTimeLeft('Expired')
                return
            }

            // Calculate time components
            const hours = Math.floor(diff / (1000 * 60 * 60))
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
            const seconds = Math.floor((diff % (1000 * 60)) / 1000)

            // Mark as critical if less than 5 minutes remaining
            setIsCritical(diff < 5 * 60 * 1000)

            // Format time string
            if (hours > 0) {
                setTimeLeft(`${hours}h ${minutes}m ${seconds}s`)
            } else if (minutes > 0) {
                setTimeLeft(`${minutes}m ${seconds}s`)
            } else {
                setTimeLeft(`${seconds}s`)
            }
        }

        // Calculate immediately
        calculateTimeLeft()

        // Update every second
        const interval = setInterval(calculateTimeLeft, 1000)

        return () => clearInterval(interval)
    }, [expiresAt])

    if (isExpired) {
        return (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 border border-red-200 ${className}`}>
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <span className="text-sm font-medium text-red-600">Access Expired</span>
            </div>
        )
    }

    return (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
            isCritical 
                ? 'bg-orange-50 border border-orange-200 animate-pulse' 
                : 'bg-blue-50 border border-blue-200'
        } ${className}`}>
            <Clock className={`w-4 h-4 ${isCritical ? 'text-orange-500' : 'text-blue-500'}`} />
            <div className="flex flex-col">
                <span className="text-xs text-gray-500">Emergency Access Expires In</span>
                <span className={`text-sm font-mono font-bold ${
                    isCritical ? 'text-orange-600' : 'text-blue-600'
                }`}>
                    {timeLeft}
                </span>
            </div>
        </div>
    )
}
