import type { FC, InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export const Input: FC<InputProps> = ({
  className,
  label,
  error,
  id,
  ...props
}) => {
  return (
    <div className="w-full space-y-1">
      {label ? (
        <label htmlFor={id} className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className={cn(
          'w-full px-3.5 py-2.5 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all',
          error && 'border-red-500 focus:ring-red-500/20 focus:border-red-500',
          className
        )}
        {...props}
      />
      {error ? <p className="text-[11px] font-medium text-red-500">{error}</p> : null}
    </div>
  )
}
