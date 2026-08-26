import { useState, useEffect, memo, type FC } from 'react'
import { Card } from '@/components/ui'
import { Clock, CheckCircle2, XCircle, Image as ImageIcon } from 'lucide-react'
import { formatTimeOnly } from '@/lib/utils'
import type { Task, Completion } from '@/types'

interface CompletedTaskItemProps {
  task: Task
  completion: Completion
}

const STATUS_CONFIG = {
  pendiente_revision: {
    label: 'En revisión',
    icon: Clock,
    colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  },
  aprobado: {
    label: 'Aprobada',
    icon: CheckCircle2,
    colorClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
  },
  rechazado: {
    label: 'Rechazada',
    icon: XCircle,
    colorClass: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900',
  },
} as const

export const CompletedTaskItem: FC<CompletedTaskItemProps> = memo(({ task, completion }) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [showFullPhoto, setShowFullPhoto] = useState(false)

  useEffect(() => {
    let url: string | null = null

    if (completion.fotoLocalBlob) {
      url = URL.createObjectURL(completion.fotoLocalBlob)
      setPhotoUrl(url)
    } else if (completion.fotoRemotaUrl) {
      setPhotoUrl(completion.fotoRemotaUrl)
    }

    return () => {
      if (url) {
        URL.revokeObjectURL(url)
      }
    }
  }, [completion.fotoLocalBlob, completion.fotoRemotaUrl])

  const currentStatus = STATUS_CONFIG[completion.estado] || STATUS_CONFIG.pendiente_revision
  const StatusIcon = currentStatus.icon

  return (
    <>
      <Card className="p-3.5 sm:p-4 border-gray-200/70 dark:border-gray-800/70 bg-white dark:bg-gray-900/60 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {photoUrl ? (
              <button
                type="button"
                onClick={() => setShowFullPhoto(true)}
                className="relative shrink-0 w-11 h-11 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 group hover:ring-2 hover:ring-blue-500 active:scale-95 transition-all"
                title="Ver evidencia fotográfica"
              >
                <img
                  src={photoUrl}
                  alt={task.titulo}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              </button>
            ) : (
              <div className="shrink-0 w-11 h-11 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
                <ImageIcon className="w-4.5 h-4.5" />
              </div>
            )}

            <div className="min-w-0 space-y-0.5">
              <h4 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                {task.titulo}
              </h4>
              <p className="text-[11px] text-gray-400">
                Enviada a las {formatTimeOnly(completion.horaCompletado)}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${currentStatus.colorClass}`}
          >
            <StatusIcon className="w-3 h-3" />
            <span>{currentStatus.label}</span>
          </span>
        </div>

        {completion.estado === 'rechazado' && completion.comentarioAdmin ? (
          <div className="p-2 rounded-lg bg-red-50/80 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            <span className="font-semibold">Nota:</span> {completion.comentarioAdmin}
          </div>
        ) : null}
      </Card>

      {showFullPhoto && photoUrl ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setShowFullPhoto(false)}
        >
          <div className="max-w-lg w-full bg-transparent p-2 text-right space-y-2">
            <button
              onClick={() => setShowFullPhoto(false)}
              className="px-3 py-1 bg-white/20 hover:bg-white/30 text-white rounded-full text-xs font-medium backdrop-blur-md"
            >
              Cerrar ✕
            </button>
            <img
              src={photoUrl}
              alt="Evidencia completa"
              className="w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            />
          </div>
        </div>
      ) : null}
    </>
  )
})

CompletedTaskItem.displayName = 'CompletedTaskItem'

export default CompletedTaskItem
