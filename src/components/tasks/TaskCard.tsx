import { useState, useEffect, memo, type FC } from 'react'
import { Card, Button } from '@/components/ui'
import {
  Camera,
  Calendar,
  CheckCircle2,
  Clock,
  XCircle,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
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
        className={`transition-all shadow-xs space-y-3 p-4 sm:p-5 ${
          isCompleted
            ? isRejected
              ? 'bg-red-50/20 dark:bg-red-950/10 border-red-200/70 dark:border-red-900/50'
              : 'bg-gray-50/70 dark:bg-gray-900/40 border-gray-200/60 dark:border-gray-800/60'
            : 'bg-white dark:bg-gray-900 border-gray-200/90 dark:border-gray-800/90 hover:border-blue-300 dark:hover:border-blue-900/60'
        }`}
      >
        {/* Main Row: Status Icon + Title & Details + Right Thumbnail / Frequency */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Left Status Icon Indicator */}
            <div className="pt-0.5 shrink-0">
              {isCompleted ? (
                isRejected ? (
                  <div className="w-7 h-7 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center">
                    <XCircle className="w-4.5 h-4.5" />
                  </div>
                ) : (
                  <div className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <CheckCircle2 className="w-4.5 h-4.5" />
                  </div>
                )
              ) : (
                <div className="w-7 h-7 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Title & Description */}
            <div className="min-w-0 space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  className={`font-bold text-sm sm:text-base leading-snug ${
                    isCompleted
                      ? 'text-gray-700 dark:text-gray-300 line-through opacity-80'
                      : 'text-gray-900 dark:text-white'
                  }`}
                >
                  {task.titulo}
                </h3>
              </div>

              {task.descripcion ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                  {task.descripcion}
                </p>
              ) : null}

              {/* Badges / Timestamps */}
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
                      · {completion.horaCompletado}
                    </span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Right Area: Thumbnail if completed */}
          {isCompleted && (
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
                  <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    🔍
                  </div>
                </button>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rejected Feedback Note */}
        {isRejected && completion?.comentarioAdmin ? (
          <div className="p-2.5 rounded-xl bg-red-50/80 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 space-y-1">
            <span className="font-bold block">Comentario de Papá:</span>
            <p>{completion.comentarioAdmin}</p>
          </div>
        ) : null}

        {/* Action Button: Visible for Pending tasks or Rejected tasks (to re-take) */}
        {!isCompleted ? (
          <div className="pt-2 border-t border-gray-100 dark:border-gray-800/60 flex justify-end">
            <Button
              onClick={() => onComplete(task)}
              className="w-full sm:w-auto gap-2 py-2 px-4 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 focus:ring-emerald-500 shadow-xs"
            >
              <Camera className="w-4 h-4" /> Tomar Foto de Evidencia
            </Button>
          </div>
        ) : isRejected ? (
          <div className="pt-2 border-t border-red-100 dark:border-red-900/40 flex justify-end">
            <Button
              onClick={() => onComplete(task)}
              className="w-full sm:w-auto gap-2 py-1.5 px-3.5 text-xs font-bold bg-red-600 hover:bg-red-700 active:bg-red-800 focus:ring-red-500 shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Volver a tomar evidencia
            </Button>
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
