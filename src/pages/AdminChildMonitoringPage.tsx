import { useState, useEffect, useMemo, useCallback, memo, type FC } from 'react'
import { Card, Button } from '@/components/ui'
import {
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  Sparkles,
  CheckCheck,
  Calendar,
  Check,
  X,
  Eye,
  Star,
} from 'lucide-react'
import { format, getDay } from 'date-fns'
import { es } from 'date-fns/locale'
import { db } from '@/db'
import { useAdminStore } from '@/features/admin'
import { useStarStore } from '@/features/stars'
import { StarAdjustmentModal } from '@/components/stars'
import { formatTimeOnly, cn, isTaskAssignedToChild } from '@/lib/utils'
import { normalizeDateString } from '@/features/sync/syncService'
import type { Task, Completion } from '@/types'

interface ChildTaskItem {
  task: Task
  completion?: Completion
}

const STATUS_CONFIG = {
  pendiente_revision: {
    label: 'En revisión',
    icon: Clock,
    badgeClass:
      'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  },
  aprobado: {
    label: 'Aprobada',
    icon: CheckCircle2,
    badgeClass:
      'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
  },
  rechazado: {
    label: 'Rechazada',
    icon: XCircle,
    badgeClass:
      'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900',
  },
} as const

export const AdminChildMonitoringPage: FC = () => {
  const hijos = useAdminStore((s) => s.hijos)
  const loadHijos = useAdminStore((s) => s.loadHijos)
  const approveCompletion = useAdminStore((s) => s.approveCompletion)
  const rejectCompletion = useAdminStore((s) => s.rejectCompletion)

  const { summaries, loadChildStars } = useStarStore()

  const [selectedChildId, setSelectedChildId] = useState<string>('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [completions, setCompletions] = useState<Completion[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isStarModalOpen, setIsStarModalOpen] = useState(false)

  // Rejection modal state
  const [rejectingItem, setRejectingItem] = useState<{ completionId: string; taskTitle: string } | null>(null)
  const [rejectionComment, setRejectionComment] = useState('')
  const [isProcessingId, setIsProcessingId] = useState<string | null>(null)

  const todayFormatted = useMemo(
    () => format(new Date(), "EEEE, d 'de' MMMM", { locale: es }),
    []
  )

  const todayDateStr = useMemo(() => format(new Date(), 'yyyy-MM-dd'), [])
  const currentDayOfWeek = useMemo(() => getDay(new Date()), [])

  useEffect(() => {
    loadHijos()
  }, [loadHijos])

  // Select first child by default when children load
  useEffect(() => {
    if (!selectedChildId && hijos.length > 0) {
      setSelectedChildId(hijos[0].id)
    }
  }, [selectedChildId, hijos])

  // Load today's tasks and completions for the selected child
  const loadChildTodayData = useCallback(async () => {
    if (!selectedChildId) return
    setIsLoading(true)
    try {
      const selectedChild = hijos.find((h) => h.id === selectedChildId)
      const username = selectedChild?.username?.toLowerCase()

      const [allTasks, allCompletions] = await Promise.all([
        db.tasks.toArray(),
        db.completions.toArray(),
      ])

      // 1. Filter tasks for this child (supports multiple assigned children)
      const childTasks = allTasks.filter((t) => {
        if (!t.activo) return false
        return isTaskAssignedToChild(t, selectedChildId, username)
      })

      // 2. Filter today's completions for this child
      const childCompletions = allCompletions.filter((c) => {
        const cUser = c.userId?.toLowerCase()
        const isUser = c.userId === selectedChildId || (username && cUser === username)
        const cFecha = normalizeDateString(c.fecha)
        const isToday = cFecha === todayDateStr || cFecha.startsWith(todayDateStr)
        return isUser && isToday
      })

      setTasks(childTasks)
      setCompletions(childCompletions)
      loadChildStars(selectedChildId)
    } catch (err) {
      console.error('Error al cargar datos del hijo:', err)
    } finally {
      setIsLoading(false)
    }
  }, [selectedChildId, hijos, todayDateStr, loadChildStars])

  useEffect(() => {
    loadChildTodayData()
  }, [loadChildTodayData])

  const selectedChild = useMemo(
    () => hijos.find((h) => h.id === selectedChildId),
    [hijos, selectedChildId]
  )

  // Map today's tasks & completions into a single unified list
  const { unifiedList, pendingCount, completedCount, inReviewCount, approvedCount, rejectedCount, totalToday } =
    useMemo(() => {
      const completionMap = new Map<string, Completion>()
      for (const comp of completions) {
        completionMap.set(comp.taskId, comp)
      }

      const pending: ChildTaskItem[] = []
      const completed: ChildTaskItem[] = []

      let inRev = 0
      let app = 0
      let rej = 0

      for (const task of tasks) {
        const isForToday =
          task.frecuencia === 'diaria' ||
          (task.frecuencia === 'dias_especificos' &&
            Array.isArray(task.diasSemana) &&
            task.diasSemana.includes(currentDayOfWeek))

        if (isForToday) {
          const comp = completionMap.get(task.id)
          if (comp) {
            completed.push({ task, completion: comp })
            if (comp.estado === 'pendiente_revision') inRev++
            else if (comp.estado === 'aprobado') app++
            else if (comp.estado === 'rechazado') rej++
          } else {
            pending.push({ task })
          }
        }
      }

      // Also add spontaneous extra activities completed today
      for (const comp of completions) {
        if (comp.tituloActividadExtra || comp.taskId?.startsWith('extra-')) {
          const extraTask: Task = {
            id: comp.taskId,
            titulo: comp.tituloActividadExtra || 'Actividad Extra',
            descripcion: 'Actividad espontánea registrada por el hijo',
            frecuencia: 'diaria',
            asignadoA: selectedChildId,
            activo: true,
            requiereFoto: Boolean(comp.fotoLocalBlob || comp.fotoRemotaUrl),
            createdAt: comp.createdAt,
            updatedAt: comp.createdAt,
          }
          completed.push({ task: extraTask, completion: comp })
          if (comp.estado === 'pendiente_revision') inRev++
          else if (comp.estado === 'aprobado') app++
          else if (comp.estado === 'rechazado') rej++
        }
      }

      const total = pending.length + completed.length

      return {
        unifiedList: [...pending, ...completed],
        pendingCount: pending.length,
        completedCount: completed.length,
        inReviewCount: inRev,
        approvedCount: app,
        rejectedCount: rej,
        totalToday: total,
      }
    }, [tasks, completions, currentDayOfWeek, selectedChildId])

  const progressPercent = totalToday > 0 ? Math.round((completedCount / totalToday) * 100) : 0

  // Approve action directly from monitoring
  const handleApprove = async (completionId: string) => {
    setIsProcessingId(completionId)
    await approveCompletion(completionId)
    await loadChildTodayData()
    setIsProcessingId(null)
  }

  // Reject action
  const handleOpenReject = (completionId: string, taskTitle: string) => {
    setRejectingItem({ completionId, taskTitle })
    setRejectionComment('')
  }

  const handleConfirmReject = async () => {
    if (!rejectingItem) return
    setIsProcessingId(rejectingItem.completionId)
    await rejectCompletion(rejectingItem.completionId, rejectionComment.trim() || undefined)
    setRejectingItem(null)
    await loadChildTodayData()
    setIsProcessingId(null)
  }

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200/80 dark:border-gray-800/80 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Actividades de Hoy por Hijo
            </h1>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Vista en vivo del progreso diario y cumplimiento de cada hijo
          </p>
        </div>
      </div>

      {/* 2. CHILD SELECTOR (Selector de Hijo en Píldoras / Dropdown) */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" /> Selecciona un hijo:
        </label>

        {hijos.length > 0 ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {hijos.map((hijo) => {
              const isSelected = hijo.id === selectedChildId
              return (
                <button
                  key={hijo.id}
                  type="button"
                  onClick={() => setSelectedChildId(hijo.id)}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-2xl border transition-all shrink-0 active:scale-95 text-xs font-bold',
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-500/20'
                      : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'
                  )}
                >
                  <div
                    className={cn(
                      'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white',
                      isSelected ? 'ring-2 ring-white/50' : ''
                    )}
                    style={{ backgroundColor: hijo.avatarColor || '#10b981' }}
                  >
                    {hijo.nombre.charAt(0).toUpperCase()}
                  </div>
                  <span>{hijo.nombre}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <Card className="p-4 text-center text-xs text-gray-400">
            No hay hijos registrados en el sistema.
          </Card>
        )}
      </div>

      {/* 3. CHILD SUMMARY (Exact view as the child sees it) */}
      {selectedChild && (
        <Card className="p-4 bg-white dark:bg-gray-900 border-gray-200/80 dark:border-gray-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold text-base shadow-xs shrink-0"
                style={{ backgroundColor: selectedChild.avatarColor || '#10b981' }}
              >
                {selectedChild.nombre.charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0 space-y-0.5">
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 capitalize block">
                  {todayFormatted}
                </span>
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">
                  {selectedChild.nombre} (@{selectedChild.username})
                </h2>
              </div>
            </div>

            {/* Status Pill */}
            <div className="shrink-0">
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border',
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
                    <span>{pendingCount} por hacer</span>
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Star Reward Bar for the child */}
          <div className="p-3 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-amber-500/10 rounded-2xl border border-amber-200/70 dark:border-amber-900/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 bg-amber-500 text-white rounded-xl shadow-2xs shrink-0">
                <Star className="w-4 h-4 fill-white" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-gray-900 dark:text-white flex items-center gap-1">
                  <span>{summaries[selectedChild.id]?.saldoActual ?? 0} ⭐ disponibles</span>
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400 block truncate">
                  Hoy: <strong className="text-emerald-600 dark:text-emerald-400">+{summaries[selectedChild.id]?.ganadasHoy ?? 0}</strong> · Sem: <strong className="text-blue-600 dark:text-blue-400">+{summaries[selectedChild.id]?.ganadasSemana ?? 0}</strong> · Mes: <strong className="text-amber-600 dark:text-amber-400">+{summaries[selectedChild.id]?.ganadasMes ?? 0}</strong>
                </span>
              </div>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsStarModalOpen(true)}
              className="text-xs gap-1 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100/50 dark:hover:bg-amber-900/30 shrink-0 font-bold"
            >
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>Ajustar / Canjear</span>
            </Button>
          </div>

          {/* Progress Bar & Breakdown */}
          {totalToday > 0 ? (
            <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-600 dark:text-gray-300">
                <div className="flex items-center gap-2 flex-wrap text-[11px]">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    ✓ {approvedCount} aprobadas
                  </span>
                  {inReviewCount > 0 && (
                    <>
                      <span className="text-gray-300 dark:text-gray-700">•</span>
                      <span className="text-amber-600 dark:text-amber-400 font-bold">
                        ⏳ {inReviewCount} por revisar
                      </span>
                    </>
                  )}
                  {pendingCount > 0 && (
                    <>
                      <span className="text-gray-300 dark:text-gray-700">•</span>
                      <span className="text-gray-500 dark:text-gray-400">
                        ⚡ {pendingCount} pendientes
                      </span>
                    </>
                  )}
                  {rejectedCount > 0 && (
                    <>
                      <span className="text-gray-300 dark:text-gray-700">•</span>
                      <span className="text-red-600 dark:text-red-400 font-medium">
                        ✕ {rejectedCount} rechazadas
                      </span>
                    </>
                  )}
                </div>

                <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400">
                  {progressPercent}%
                </span>
              </div>

              {/* Progress Line */}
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
        </Card>
      )}

      {/* 4. UNIFIED TASK LIST */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pt-1">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Tareas de Hoy ({totalToday})
          </h3>
          {inReviewCount > 0 && (
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
              {inReviewCount} {inReviewCount === 1 ? 'requiere tu revisión' : 'requieren tu revisión'}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="py-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span>Cargando actividades de hoy...</span>
          </div>
        ) : unifiedList.length > 0 ? (
          <div className="space-y-3">
            {unifiedList.map(({ task, completion }) => (
              <MonitoringTaskCard
                key={task.id}
                task={task}
                completion={completion}
                onApprove={handleApprove}
                onReject={handleOpenReject}
                isProcessing={isProcessingId === completion?.id}
              />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center space-y-2 border-dashed border-gray-200 dark:border-gray-800">
            <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
              <CheckCheck className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-sm text-gray-900 dark:text-white">
              No hay tareas programadas para hoy
            </h4>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              {selectedChild?.nombre} no tiene tareas asignadas para el día de hoy.
            </p>
          </Card>
        )}
      </div>

      {/* 5. REJECTION COMMENT MODAL */}
      {rejectingItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-5 bg-white dark:bg-gray-900 shadow-2xl border-gray-200 dark:border-gray-800 space-y-4">
            <div>
              <h3 className="font-bold text-base text-gray-900 dark:text-white">
                Rechazar Evidencia de Tarea
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Tarea: <strong>{rejectingItem.taskTitle}</strong>
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rejection-comment"
                className="block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Motivo / Retroalimentación para el hijo:
              </label>
              <textarea
                id="rejection-comment"
                rows={3}
                placeholder="Ej. La cama no quedó bien estirada, por favor vuelve a tenderla..."
                value={rejectionComment}
                onChange={(e) => setRejectionComment(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectingItem(null)}
              >
                Cancelar
              </Button>

              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={handleConfirmReject}
                disabled={isProcessingId === rejectingItem.completionId}
                className="gap-1.5"
              >
                <XCircle className="w-4 h-4" /> Confirmar Rechazo
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Star Adjustment Modal */}
      {selectedChild && isStarModalOpen ? (
        <StarAdjustmentModal
          isOpen={isStarModalOpen}
          onClose={() => setIsStarModalOpen(false)}
          child={selectedChild}
        />
      ) : null}
    </div>
  )
}

// Child Task Card Item inside Monitoring View
const MonitoringTaskCard = memo<{
  task: Task
  completion?: Completion
  onApprove: (completionId: string) => void
  onReject: (completionId: string, taskTitle: string) => void
  isProcessing: boolean
}>(({ task, completion, onApprove, onReject, isProcessing }) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [showFullPhoto, setShowFullPhoto] = useState(false)

  const isCompleted = Boolean(completion)
  const isPendingReview = completion?.estado === 'pendiente_revision'
  const isApproved = completion?.estado === 'aprobado'
  const isRejected = completion?.estado === 'rechazado'

  useEffect(() => {
    let url: string | null = null

    if (completion?.fotoLocalBlob) {
      url = URL.createObjectURL(completion.fotoLocalBlob)
      setPhotoUrl(url)
    } else if (completion?.fotoRemotaUrl) {
      setPhotoUrl(completion.fotoRemotaUrl)
    }

    return () => {
      if (url) {
        URL.revokeObjectURL(url)
      }
    }
  }, [completion?.fotoLocalBlob, completion?.fotoRemotaUrl])

  const statusConfig = completion
    ? STATUS_CONFIG[completion.estado] || STATUS_CONFIG.pendiente_revision
    : null
  const StatusIcon = statusConfig?.icon

  return (
    <>
      <Card
        className={cn(
          'transition-all shadow-xs p-3.5 sm:p-4 space-y-3',
          isCompleted
            ? isPendingReview
              ? 'bg-amber-50/30 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/60 ring-1 ring-amber-500/20'
              : isRejected
              ? 'bg-red-50/20 dark:bg-red-950/10 border-red-200/70 dark:border-red-900/50'
              : 'bg-gray-50/70 dark:bg-gray-900/40 border-gray-200/60 dark:border-gray-800/60'
            : 'bg-white dark:bg-gray-900 border-gray-200/90 dark:border-gray-800/90'
        )}
      >
        {/* Main Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Left Status Indicator */}
            <div className="shrink-0">
              {isCompleted ? (
                isPendingReview ? (
                  <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center animate-pulse">
                    <Clock className="w-4.5 h-4.5" />
                  </div>
                ) : isRejected ? (
                  <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center">
                    <XCircle className="w-4.5 h-4.5" />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-4.5 h-4.5" />
                  </div>
                )
              ) : (
                <div className="w-8 h-8 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Center Content */}
            <div className="min-w-0 space-y-0.5 flex-1">
              <h4
                className={cn(
                  'font-bold text-sm sm:text-base leading-tight truncate',
                  isApproved
                    ? 'text-gray-700 dark:text-gray-300 line-through opacity-80'
                    : 'text-gray-900 dark:text-white'
                )}
              >
                {task.titulo}
              </h4>

              {task.descripcion ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate leading-normal">
                  {task.descripcion}
                </p>
              ) : null}

              {/* Badges */}
              <div className="flex items-center gap-2 pt-0.5 flex-wrap text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                  <Calendar className="w-3 h-3" />
                  <span>{task.frecuencia === 'diaria' ? 'Diaria' : 'Días selec.'}</span>
                </span>

                {isCompleted && completion && statusConfig && StatusIcon ? (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full border ${statusConfig.badgeClass}`}
                  >
                    <StatusIcon className="w-3 h-3" />
                    <span>{statusConfig.label}</span>
                    <span className="text-gray-400 font-normal">
                      · {formatTimeOnly(completion.horaCompletado)}
                    </span>
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-gray-400">
                    Falta por realizar
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Thumbnail or Status Indicator */}
          <div className="shrink-0">
            {photoUrl ? (
              <button
                type="button"
                onClick={() => setShowFullPhoto(true)}
                className="relative w-12 h-12 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 group hover:ring-2 hover:ring-blue-500 active:scale-95 transition-all shadow-2xs"
                title="Toca para ver foto ampliada"
              >
                <img
                  src={photoUrl}
                  alt={task.titulo}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs">
                  🔍
                </div>
              </button>
            ) : isCompleted ? (
              <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
                <Check className="w-5 h-5 text-emerald-500" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800/60 flex items-center justify-center text-gray-400 text-[10px] font-semibold text-center leading-none p-1">
                Por hacer
              </div>
            )}
          </div>
        </div>

        {/* Rejection comment note if any */}
        {isRejected && completion?.comentarioAdmin && (
          <div className="p-2.5 rounded-xl bg-red-50/80 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
            <span className="font-bold block text-[11px]">Motivo del rechazo:</span>
            <p>{completion.comentarioAdmin}</p>
          </div>
        )}

        {/* Quick Review Buttons for Papá (Only shown when pending review) */}
        {isPendingReview && completion && (
          <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/40 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onReject(completion.id, task.titulo)}
              disabled={isProcessing}
              className="py-1 px-3 text-xs text-red-600 border-red-200 hover:bg-red-50 dark:text-red-400 dark:border-red-900 dark:hover:bg-red-950/40 gap-1 font-semibold"
            >
              <XCircle className="w-3.5 h-3.5" /> Rechazar
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => onApprove(completion.id)}
              disabled={isProcessing}
              className="py-1 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 gap-1 font-bold shadow-xs"
            >
              <Check className="w-3.5 h-3.5" /> Aprobar Evidencia
            </Button>
          </div>
        )}
      </Card>

      {/* Full Photo Modal Preview */}
      {showFullPhoto && photoUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setShowFullPhoto(false)}
        >
          <div className="max-w-lg w-full bg-transparent p-2 text-right space-y-2">
            <button
              onClick={() => setShowFullPhoto(false)}
              className="px-3 py-1 bg-white/20 hover:bg-white/30 text-white rounded-full text-xs font-medium backdrop-blur-md inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Cerrar
            </button>
            <img
              src={photoUrl}
              alt="Evidencia ampliada"
              className="w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            />
          </div>
        </div>
      ) : null}
    </>
  )
})

MonitoringTaskCard.displayName = 'MonitoringTaskCard'

export default AdminChildMonitoringPage
