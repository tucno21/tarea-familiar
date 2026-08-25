import type { FC } from 'react'
import { cn } from '@/lib/utils'

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  label?: string
}

export const Spinner: FC<SpinnerProps> = ({ size = 'md', className, label }) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-10 h-10 border-3',
  }

  return (
    <div className="flex flex-col items-center justify-center gap-2 p-2">
      <div
        className={cn(
          'border-blue-600 border-t-transparent rounded-full animate-spin',
          sizeClasses[size],
          className
        )}
        role="status"
        aria-label="Cargando"
      />
      {label && <span className="text-xs text-gray-500 dark:text-gray-400">{label}</span>}
    </div>
  )
}

export default Spinner
