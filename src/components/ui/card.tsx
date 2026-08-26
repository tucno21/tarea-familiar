import type { FC, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const Card: FC<HTMLAttributes<HTMLDivElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        'bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800/80 rounded-2xl shadow-xs transition-colors p-4 sm:p-5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
