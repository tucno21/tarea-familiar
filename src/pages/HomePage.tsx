import type { FC } from 'react'
import { Card, Button } from '@/components/ui'
import { CheckCircle2, Calendar, Sparkles, Wifi } from 'lucide-react'
import { useOnlineStatus } from '@/hooks'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

export const HomePage: FC = () => {
  const isOnline = useOnlineStatus()
  const todayFormatted = format(new Date(), "EEEE, d 'de' MMMM", { locale: es })

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-blue-100 text-sm font-medium mb-1">
              <Calendar className="w-4 h-4" />
              <span className="capitalize">{todayFormatted}</span>
            </div>
            <h1 className="text-2xl font-bold">¡Hola! Listo para tus tareas</h1>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur-xs rounded-full text-xs font-medium">
            <Wifi className="w-3.5 h-3.5" />
            <span>{isOnline ? 'En línea' : 'Modo Offline'}</span>
          </div>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="flex flex-col items-center justify-center p-5 text-center">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-xl mb-2">
            <Sparkles className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold text-gray-900 dark:text-white">0 / 0</span>
          <span className="text-xs text-gray-500 dark:text-gray-400">Completadas hoy</span>
        </Card>

        <Card className="flex flex-col items-center justify-center p-5 text-center">
          <div className="p-3 bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400 rounded-xl mb-2">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold text-gray-900 dark:text-white">0</span>
          <span className="text-xs text-gray-500 dark:text-gray-400">Puntos acumulados</span>
        </Card>
      </div>

      {/* Task List Placeholder */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <h2 className="font-semibold text-gray-800 dark:text-gray-200">Tareas del Día</h2>
          <Button size="sm" variant="outline">Ver calendario</Button>
        </div>

        <div className="py-8 text-center text-gray-500 dark:text-gray-400 space-y-2">
          <p className="text-sm">Configuración inicial lista. Las tareas aparecerán aquí.</p>
        </div>
      </Card>
    </div>
  )
}
