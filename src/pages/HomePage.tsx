import { useState, useEffect, useMemo, useCallback, lazy, Suspense, type FC } from 'react'
import { Card } from '@/components/ui'
import { CheckCircle2, Clock, Sparkles, CheckCheck } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '@/features/auth'
import { useTaskStore } from '@/features/tasks'
import { TaskCard, CompletedTaskItem } from '@/components/tasks'
import { cn } from '@/lib/utils'
import type { Task } from '@/types'

// Vercel Best Practice: bundle-dynamic-imports - Lazy load heavy modal
const PhotoCaptureModal = lazy(() => import('@/components/tasks/PhotoCaptureModal'))

export const HomePage: FC = () => {
  const currentUser = useAuthStore((s) => s.currentUser)
  const pendingTasks = useTaskStore((s) => s.pendingTasks)
  const completedTasks = useTaskStore((s) => s.completedTasks)
  const isLoading = useTaskStore((s) => s.isLoading)
  const loadTodayTasks = useTaskStore((s) => s.loadTodayTasks)

  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false)

  // Memoize formatted date
  const todayFormatted = useMemo(
    () => format(new Date(), "EEEE, d 'de' MMMM", { locale: es }),
    []
  )

  useEffect(() => {
    if (currentUser?.id) {
      loadTodayTasks(currentUser.id)
    }
  }, [currentUser?.id, loadTodayTasks])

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
  const progressPercent = totalToday > 0 ? Math.round((completedCount / totalToday) * 100) : 0

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      {/* 1. COMPACT MINIMALIST HEADER */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 capitalize tracking-tight block">
            {todayFormatted}
          </span>
          <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight leading-snug truncate">
            ¡Hola, {currentUser?.nombre || 'Hijo'}! 👋
          </h1>
        </div>

        {/* Minimalist Status Badge */}
        <div className="shrink-0">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition-colors',
              pendingCount === 0 && totalToday > 0
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/50'
            )}
          >
            {pendingCount === 0 && totalToday > 0 ? (
              <>
                <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>¡Todo listo!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                <span>
                  {pendingCount} {pendingCount === 1 ? 'pendiente' : 'pendientes'}
                </span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* 2. UNIFIED MINIMALIST PROGRESS WIDGET (Single Bar for Pending & Completed) */}
      {totalToday > 0 ? (
        <div className="p-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-800/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-700 dark:text-gray-300">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{completedCount} completadas</span>
              </span>
              <span className="text-gray-300 dark:text-gray-700">•</span>
              <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Clock className="w-3.5 h-3.5" />
                <span>{pendingCount} pendientes</span>
              </span>
            </div>

            <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">
              {progressPercent}%
            </span>
          </div>

          {/* Clean Thin Progress Bar */}
          <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                progressPercent === 100
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-blue-500 to-emerald-500'
              )}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Loading state */}
      {isLoading ? (
        <div className="py-6 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Actualizando tareas de hoy...</span>
        </div>
      ) : null}

      {/* 3. SECTION: PENDING TASKS */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between pt-1">
          <h2 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-gray-600 dark:text-gray-400">
            Tareas de Hoy
          </h2>
          <span className="text-xs font-bold text-gray-400">
            {pendingCount} por hacer
          </span>
        </div>

        {pendingTasks.length > 0 ? (
          <div className="space-y-2.5">
            {pendingTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onComplete={handleOpenPhotoCapture}
              />
            ))}
          </div>
        ) : (
          <Card className="p-6 text-center space-y-2 border-dashed border-gray-200 dark:border-gray-800">
            <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white">
              {completedCount > 0
                ? '¡Buen trabajo! Todas las tareas completadas 🎉'
                : 'No tienes tareas programadas para hoy'}
            </h3>
            <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
              {completedCount > 0
                ? 'Tus evidencias fueron enviadas a Papá para su revisión.'
                : 'Disfruta tu día.'}
            </p>
          </Card>
        )}
      </div>

      {/* 4. SECTION: COMPLETED TASKS */}
      {completedTasks.length > 0 ? (
        <div className="space-y-2.5 pt-3 border-t border-gray-200/70 dark:border-gray-800/70">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-gray-600 dark:text-gray-400">
              Completadas ({completedCount})
            </h2>
          </div>

          <div className="space-y-2">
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
      {isPhotoModalOpen && currentUser ? (
        <Suspense fallback={null}>
          <PhotoCaptureModal
            task={selectedTask}
            isOpen={isPhotoModalOpen}
            onClose={handleClosePhotoCapture}
            userId={currentUser.id}
          />
        </Suspense>
      ) : null}
    </div>
  )
}

export default HomePage
