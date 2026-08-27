import { useState, useEffect, useMemo, useCallback, lazy, Suspense, type FC } from 'react'
import { Card } from '@/components/ui'
import { Sparkles, CheckCheck, ListTodo, Star } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useAuthStore } from '@/features/auth'
import { useTaskStore } from '@/features/tasks'
import { useStarStore } from '@/features/stars'
import { TaskCard } from '@/components/tasks'
import { ChildStarModal } from '@/components/stars'
import { cn } from '@/lib/utils'
import type { Task, Completion } from '@/types'

// Vercel Best Practice: bundle-dynamic-imports - Lazy load heavy modal
const PhotoCaptureModal = lazy(() => import('@/components/tasks/PhotoCaptureModal'))
const ExtraTaskModal = lazy(() => import('@/components/tasks/ExtraTaskModal'))

interface UnifiedTaskItem {
  id: string
  task: Task
  completion?: Completion
}

export const HomePage: FC = () => {
  const currentUser = useAuthStore((s) => s.currentUser)
  const pendingTasks = useTaskStore((s) => s.pendingTasks)
  const completedTasks = useTaskStore((s) => s.completedTasks)
  const isLoading = useTaskStore((s) => s.isLoading)
  const loadTodayTasks = useTaskStore((s) => s.loadTodayTasks)
  const completeTask = useTaskStore((s) => s.completeTask)

  const { summaries, transactions, loadChildStars } = useStarStore()

  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false)
  const [isExtraModalOpen, setIsExtraModalOpen] = useState(false)
  const [isStarModalOpen, setIsStarModalOpen] = useState(false)

  // Memoize formatted date
  const todayFormatted = useMemo(
    () => format(new Date(), "EEEE, d 'de' MMMM", { locale: es }),
    []
  )

  useEffect(() => {
    if (currentUser?.id) {
      loadTodayTasks(currentUser.id)
      loadChildStars(currentUser.id)
    }
  }, [currentUser?.id, loadTodayTasks, loadChildStars])

  const handleTaskAction = useCallback(
    async (task: Task) => {
      if (task.requiereFoto === false && currentUser?.id) {
        // Direct completion without camera
        await completeTask(task.id, currentUser.id)
      } else {
        // Live camera capture modal
        setSelectedTask(task)
        setIsPhotoModalOpen(true)
      }
    },
    [currentUser?.id, completeTask]
  )

  const handleClosePhotoCapture = useCallback(() => {
    setSelectedTask(null)
    setIsPhotoModalOpen(false)
  }, [])

  const totalToday = pendingTasks.length + completedTasks.length
  const completedCount = completedTasks.length
  const pendingCount = pendingTasks.length
  const progressPercent = totalToday > 0 ? Math.round((completedCount / totalToday) * 100) : 0

  // Combine into single unified list: pending tasks first, then completed tasks at the bottom
  const unifiedTasks = useMemo<UnifiedTaskItem[]>(() => {
    const pendingList: UnifiedTaskItem[] = pendingTasks.map((task) => ({
      id: `pending-${task.id}`,
      task,
    }))

    const completedList: UnifiedTaskItem[] = completedTasks.map(({ task, completion }) => ({
      id: `completed-${completion.id}`,
      task,
      completion,
    }))

    return [...pendingList, ...completedList]
  }, [pendingTasks, completedTasks])

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      {/* 1. COMPACT CLEAN HEADER */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-300 capitalize tracking-tight block">
              {todayFormatted}
            </span>
          </div>

          {/* Minimalist Status Badge */}
          <div className="shrink-0">
            {totalToday > 0 ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors',
                  pendingCount === 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/50'
                )}
              >
                {pendingCount === 0 ? (
                  <>
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>¡Todo listo! ({completedCount}/{totalToday})</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                    <span>{completedCount} de {totalToday} listas ({progressPercent}%)</span>
                  </>
                )}
              </span>
            ) : null}
          </div>
        </div>

        {/* Discreet Slim Progress Line */}
        {totalToday > 0 && (
          <div className="w-full bg-gray-200/80 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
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
        )}
      </div>

      {/* 2. ACTION ROW: STARS PILL & EXTRA ACTIVITY BUTTON */}
      <div className="flex items-center gap-2.5">
        {currentUser && (
          <button
            type="button"
            onClick={() => setIsStarModalOpen(true)}
            className="py-2.5 px-3.5 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/40 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 active:bg-amber-100/90 dark:active:bg-amber-900/60 text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-black shadow-2xs transition-all duration-150 active:scale-[0.98] outline-none focus:outline-none select-none shrink-0"
            title="Ver estadísticas de estrellas y logros"
          >
            <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
            <span>{summaries[currentUser.id]?.ganadasHoy ?? 0}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsExtraModalOpen(true)}
          className="flex-1 py-2.5 px-4 rounded-xl border border-dashed border-amber-300 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-100/60 dark:hover:bg-amber-900/30 active:bg-amber-100/90 dark:active:bg-amber-900/50 text-amber-800 dark:text-amber-300 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold shadow-2xs transition-all duration-150 active:scale-[0.98] outline-none focus:outline-none select-none truncate"
        >
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="truncate">+ Registrar Actividad Extra</span>
        </button>
      </div>

      {/* Loading state */}
      {isLoading ? (
        <div className="py-6 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Actualizando tareas de hoy...</span>
        </div>
      ) : null}

      {/* 3. UNIFIED LIST OF TASKS (Pending first, completed automatically at bottom) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
            <ListTodo className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Lista de Tareas de Hoy</span>
          </div>

          {totalToday > 0 && (
            <span className="text-[11px] font-semibold text-gray-400">
              {completedCount} de {totalToday} listas
            </span>
          )}
        </div>

        {unifiedTasks.length > 0 ? (
          <div className="space-y-3">
            {unifiedTasks.map(({ id, task, completion }) => (
              <TaskCard
                key={id}
                task={task}
                completion={completion}
                onComplete={handleTaskAction}
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center space-y-2 border-dashed border-gray-200 dark:border-gray-800">
            <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
              <CheckCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-gray-900 dark:text-white">
              No tienes tareas asignadas para hoy
            </h3>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              ¡Disfruta tu día libre! Si realizaste alguna actividad adicional, puedes registrarla con el botón de arriba.
            </p>
          </Card>
        )}
      </div>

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

      {/* Extra Task Modal (Lazy with Suspense) */}
      {isExtraModalOpen && currentUser ? (
        <Suspense fallback={null}>
          <ExtraTaskModal
            isOpen={isExtraModalOpen}
            onClose={() => setIsExtraModalOpen(false)}
            userId={currentUser.id}
          />
        </Suspense>
      ) : null}

      {/* Child Star Rewards Details Modal */}
      {isStarModalOpen && currentUser ? (
        <ChildStarModal
          isOpen={isStarModalOpen}
          onClose={() => setIsStarModalOpen(false)}
          summary={
            summaries[currentUser.id] || {
              userId: currentUser.id,
              saldoActual: 0,
              ganadasHoy: 0,
              ganadasSemana: 0,
              ganadasMes: 0,
              totalHistorico: 0,
              penalidadesMes: 0,
              canjesRealizados: 0,
            }
          }
          transactions={transactions[currentUser.id] || []}
          childName={currentUser.nombre}
        />
      ) : null}
    </div>
  )
}

export default HomePage
