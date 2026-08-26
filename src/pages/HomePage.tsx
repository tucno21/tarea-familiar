import { useState, useEffect, useMemo, useCallback, lazy, Suspense, type FC } from 'react'
import { Card } from '@/components/ui'
import { Calendar, CheckCircle2, Clock, Sparkles, CheckCheck } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '@/features/auth'
import { useTaskStore } from '@/features/tasks'
import { TaskCard, CompletedTaskItem } from '@/components/tasks'
import type { Task } from '@/types'

// Vercel Best Practice: bundle-dynamic-imports - Lazy load heavy modal
const PhotoCaptureModal = lazy(() => import('@/components/tasks/PhotoCaptureModal'))

export const HomePage: FC = () => {
  // Vercel Best Practice: rerender-defer-reads - Subscribe with precise selectors
  const currentUser = useAuthStore((s) => s.currentUser)
  const pendingTasks = useTaskStore((s) => s.pendingTasks)
  const completedTasks = useTaskStore((s) => s.completedTasks)
  const isLoading = useTaskStore((s) => s.isLoading)
  const loadTodayTasks = useTaskStore((s) => s.loadTodayTasks)

  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false)

  // Vercel Best Practice: js-cache-function-results - Memoize date string
  const todayFormatted = useMemo(
    () => format(new Date(), "EEEE, d 'de' MMMM", { locale: es }),
    []
  )

  useEffect(() => {
    if (currentUser?.id) {
      loadTodayTasks(currentUser.id)
    }
  }, [currentUser?.id, loadTodayTasks])

  // Vercel Best Practice: rerender-functional-setstate - Stable callbacks
  const handleOpenPhotoCapture = useCallback((task: Task) => {
    setSelectedTask(task)
    setIsPhotoModalOpen(true)
  }, [])

  const handleClosePhotoCapture = useCallback(() => {
    setSelectedTask(null)
    setIsPhotoModalOpen(false)
  }, [])

  const totalToday = pendingTasks.length + completedTasks.length
  const completedCount = completedTasks.length
  const pendingCount = pendingTasks.length

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 rounded-2xl p-6 text-white shadow-lg shadow-blue-500/10">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-blue-100 text-xs font-medium">
            <Calendar className="w-3.5 h-3.5" />
            <span className="capitalize">{todayFormatted}</span>
          </div>
          <h1 className="text-2xl font-bold">
            ¡Hola, {currentUser?.nombre || 'Hijo'}! 👋
          </h1>
          <p className="text-xs sm:text-sm text-blue-100">
            {pendingCount > 0
              ? `Tienes ${pendingCount} ${pendingCount === 1 ? 'tarea pendiente' : 'tareas pendientes'} para hoy.`
              : '¡Todo listo por hoy! No te quedan tareas pendientes.'}
          </p>
        </div>
      </div>

      {/* Progress Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="flex flex-col items-center justify-center p-4 text-center">
          <div className="p-2.5 bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 rounded-xl mb-1.5">
            <Clock className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold text-gray-900 dark:text-white">
            {pendingCount}
          </span>
          <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
            Pendientes
          </span>
        </Card>

        <Card className="flex flex-col items-center justify-center p-4 text-center">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-xl mb-1.5">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <span className="text-xl font-bold text-gray-900 dark:text-white">
            {completedCount} / {totalToday}
          </span>
          <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
            Completadas
          </span>
        </Card>
      </div>

      {/* Loading state */}
      {isLoading ? (
        <div className="py-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Actualizando tareas de hoy...</span>
        </div>
      ) : null}

      {/* Section 1: Pending Tasks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="font-bold text-base text-gray-800 dark:text-gray-200">
              Tareas Pendientes de Hoy
            </h2>
          </div>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
            {pendingCount}
          </span>
        </div>

        {pendingTasks.length > 0 ? (
          <div className="space-y-3">
            {pendingTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onComplete={handleOpenPhotoCapture}
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center space-y-2 border-dashed border-gray-300 dark:border-gray-800">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCheck className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-sm text-gray-800 dark:text-gray-200">
              {completedCount > 0
                ? '¡Buen trabajo! Todas las tareas completadas 🎉'
                : 'No tienes tareas programadas para hoy'}
            </h3>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              {completedCount > 0
                ? 'Tus evidencias fueron enviadas y están listas para revisión.'
                : 'Disfruta tu día o consulta con tus padres si hay alguna actividad adicional.'}
            </p>
          </Card>
        )}
      </div>

      {/* Section 2: Completed Tasks (at the bottom) */}
      {completedTasks.length > 0 ? (
        <div className="space-y-3 pt-4 border-t border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-bold text-base text-gray-800 dark:text-gray-200">
                Completadas Hoy
              </h2>
            </div>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              {completedCount}
            </span>
          </div>

          <div className="space-y-2.5">
            {completedTasks.map(({ task, completion }) => (
              <CompletedTaskItem
                key={completion.id}
                task={task}
                completion={completion}
              />
            ))}
          </div>
        </div>
      ) : null}

      {/* Photo Capture Modal (Lazy with Suspense) */}
      {isPhotoModalOpen && currentUser && (
        <Suspense fallback={null}>
          <PhotoCaptureModal
            task={selectedTask}
            isOpen={isPhotoModalOpen}
            onClose={handleClosePhotoCapture}
            userId={currentUser.id}
          />
        </Suspense>
      )}
    </div>
  )
}

export default HomePage
