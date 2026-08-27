import { useState, useEffect, memo, type FC } from 'react'
import { Card } from '@/components/ui'
import {
  Camera,
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
  Check,
  X,
  Star,
} from 'lucide-react'
import { formatTimeOnly } from '@/lib/utils'
import type { Task, Completion } from '@/types'

interface TaskCardProps {
  task: Task
  completion?: Completion
  onComplete: (task: Task) => void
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

export const TaskCard: FC<TaskCardProps> = memo(({ task, completion, onComplete }) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [showFullPhoto, setShowFullPhoto] = useState(false)

  const isCompleted = Boolean(completion)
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
        className={`transition-all shadow-xs p-3.5 sm:p-4 space-y-2.5 ${
          isCompleted
            ? isRejected
              ? 'bg-red-50/20 dark:bg-red-950/10 border-red-200/70 dark:border-red-900/50'
              : 'bg-gray-50/70 dark:bg-gray-900/40 border-gray-200/60 dark:border-gray-800/60'
            : 'bg-white dark:bg-gray-900 border-gray-200/90 dark:border-gray-800/90 hover:border-blue-300 dark:hover:border-blue-900/60'
        }`}
      >
        {/* Symmetrical Single-Row Layout: Left Icon + Center Info + Right Action/Thumbnail */}
        <div className="flex items-center justify-between gap-3">
          {/* Left + Center Area */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Left Status Indicator */}
            <div className="shrink-0">
              {isCompleted ? (
                isRejected ? (
                  <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center">
                    <XCircle className="w-4.5 h-4.5" />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-4.5 h-4.5" />
                  </div>
                )
              ) : (
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Center Content: Title, Description & Badge */}
            <div className="min-w-0 space-y-0.5 flex-1">
              <h3
                className={`font-bold text-sm sm:text-base leading-tight truncate ${
                  isCompleted
                    ? 'text-gray-700 dark:text-gray-300'
                    : 'text-gray-900 dark:text-white'
                }`}
              >
                {task.titulo}
              </h3>

              {task.descripcion ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate leading-normal">
                  {task.descripcion}
                </p>
              ) : null}

              {/* Badges / Timestamps */}
              <div className="flex items-center gap-2 pt-0.5 flex-wrap text-[11px]">
                {/* Star Reward Badge */}
                <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/60">
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                  <span>+{task.estrellas || 1}</span>
                </span>

                {completion?.tituloActividadExtra || task.id.startsWith('extra-') ? (
                  <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Actividad Extra</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                    <Calendar className="w-3 h-3" />
                    <span>{task.frecuencia === 'diaria' ? 'Diaria' : 'Días selec.'}</span>
                  </span>
                )}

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
                  <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                    Pendiente por hacer
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Action / Thumbnail Area (Exact same 48px square container for all cards) */}
          <div className="shrink-0">
            {!isCompleted ? (
              task.requiereFoto === false ? (
                /* PENDING NO-PHOTO TASK: Instant Complete Button */
                <button
                  type="button"
                  onClick={() => onComplete(task)}
                  className="w-12 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex flex-col items-center justify-center shadow-xs transition-all ring-2 ring-blue-500/20"
                  title="Marcar como completada"
                  aria-label="Marcar como completada"
                >
                  <Check className="w-5 h-5" />
                  <span className="text-[9px] font-bold mt-0.5 leading-none">Listo</span>
                </button>
              ) : (
                /* PENDING PHOTO TASK: Camera Action Button */
                <button
                  type="button"
                  onClick={() => onComplete(task)}
                  className="w-12 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white flex flex-col items-center justify-center shadow-xs transition-all ring-2 ring-emerald-500/20"
                  title="Tomar foto de evidencia"
                  aria-label="Tomar foto de evidencia"
                >
                  <Camera className="w-5 h-5" />
                  <span className="text-[9px] font-bold mt-0.5 leading-none">Foto</span>
                </button>
              )
            ) : isRejected ? (
              /* REJECTED TASK: Thumbnail with Retry Overlay */
              <button
                type="button"
                onClick={() => onComplete(task)}
                className="relative w-12 h-12 rounded-xl overflow-hidden border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950 text-red-600 flex flex-col items-center justify-center active:scale-95 transition-all shadow-xs"
                title="Volver a tomar foto de evidencia"
                aria-label="Volver a tomar foto de evidencia"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="text-[9px] font-bold mt-0.5 leading-none">Rehacer</span>
              </button>
            ) : (
              /* COMPLETED / APPROVED / IN REVIEW TASK: Photo Thumbnail */
              photoUrl ? (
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
              ) : (
                <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )
            )}
          </div>
        </div>

        {/* Rejected Feedback Note (Only shown when rejected) */}
        {isRejected && completion?.comentarioAdmin ? (
          <div className="p-2.5 rounded-xl bg-red-50/80 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 space-y-0.5">
            <span className="font-bold block text-[11px]">Comentario de Papá:</span>
            <p>{completion.comentarioAdmin}</p>
          </div>
        ) : null}
      </Card>

      {/* Full Photo Modal */}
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

TaskCard.displayName = 'TaskCard'

export default TaskCard
