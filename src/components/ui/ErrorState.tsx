import type { FC } from 'react'
import { Card, Button } from '@/components/ui'
import { AlertCircle, RotateCcw } from 'lucide-react'

export interface ErrorStateProps {
  title?: string
  message?: string
  onRetry?: () => void
}

export const ErrorState: FC<ErrorStateProps> = ({
  title = 'Ha ocurrido un error',
  message = 'No se pudo completar la operación. Por favor intenta de nuevo.',
  onRetry,
}) => {
  return (
    <Card className="p-8 text-center space-y-4 border-red-200 dark:border-red-900/50 bg-red-50/20 dark:bg-red-950/10">
      <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h3 className="font-bold text-sm text-gray-900 dark:text-white">{title}</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto">{message}</p>
      </div>
      {onRetry && (
        <div className="pt-2">
          <Button size="sm" variant="outline" onClick={onRetry} className="gap-2 text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Reintentar
          </Button>
        </div>
      )}
    </Card>
  )
}

export default ErrorState
