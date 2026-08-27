import { useState, useEffect, memo, type FC } from 'react'
import { Card } from '@/components/ui'
import { History, Clock, CheckCircle2, XCircle, Image as ImageIcon } from 'lucide-react'
import { db } from '@/db'
import { useAuthStore } from '@/features/auth'
import { formatDateTimeFriendly, isWithinDays } from '@/lib/utils'
import type { Completion, Task } from '@/types'

interface ChildHistoryEntry {
  completion: Completion
  task?: Task
}

const STATUS_CONFIG = {
  pendiente_revision: {
    label: 'En revisión',
    icon: Clock,
    colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  },
  aprobado: {
    label: 'Aprobado por Papá',
    icon: CheckCircle2,
    colorClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
  },
  rechazado: {
    label: 'Rechazado',
    icon: XCircle,
    colorClass: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900',
  },
} as const

export const HistoryPage: FC = () => {
  const currentUserId = useAuthStore((s) => s.currentUser?.id)
  const currentUsername = useAuthStore((s) => s.currentUser?.username?.toLowerCase())
  const [historyItems, setHistoryItems] = useState<ChildHistoryEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadHistory() {
      if (!currentUserId) return
      setIsLoading(true)
      try {
        const [allCompletions, tasks] = await Promise.all([
          db.completions.toArray(),
          db.tasks.toArray(),
        ])

        // Filter completions for this user AND within last 7 days only
        const userCompletions = allCompletions.filter((c) => {
          const cUser = c.userId?.toLowerCase()
          const isUser = c.userId === currentUserId || (currentUsername && cUser === currentUsername)
          const isRecent = isWithinDays(c.fecha, 7)
          return isUser && isRecent
        })

        const taskMap = new Map(tasks.map((t) => [t.id, t]))

        const entries: ChildHistoryEntry[] = userCompletions.map((c) => ({
          completion: c,
          task: taskMap.get(c.taskId),
        }))

        // Sort newest first
        entries.sort((a, b) => {
          const timeA = new Date(`${cDate(a.completion.fecha)}T${cTime(a.completion.horaCompletado)}`).getTime()
          const timeB = new Date(`${cDate(b.completion.fecha)}T${cTime(b.completion.horaCompletado)}`).getTime()
          return timeB - timeA
        })

        setHistoryItems(entries)
      } catch (err) {
        console.error('Error loading child history:', err)
      } finally {
        setIsLoading(false)
      }
    }

    loadHistory()
  }, [currentUserId, currentUsername])

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Mi Historial</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Últimos 7 días de tareas enviadas y su revisión
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900">
          {historyItems.length} {historyItems.length === 1 ? 'registro' : 'registros'}
        </span>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Cargando tu historial...</span>
        </div>
      ) : historyItems.length > 0 ? (
        <div className="space-y-2.5">
          {historyItems.map((entry) => (
            <ChildHistoryCard key={entry.completion.id} entry={entry} />
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center space-y-2 border-dashed border-gray-200 dark:border-gray-800">
          <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center mx-auto">
            <History className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-sm text-gray-900 dark:text-white">
              Sin registros en los últimos 7 días
            </h3>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              A medida que completes tus tareas con fotos, se irán registrando aquí con su estado de aprobación.
            </p>
          </div>
        </Card>
      )}
    </div>
  )
}

function cDate(f: unknown) {
  const str = String(f || '').split('T')[0]
  return str || '2000-01-01'
}

function cTime(h: unknown) {
  if (!h) return '00:00:00'
  const str = String(h)
  if (str.includes('T')) return str.split('T')[1].split('.')[0]
  return str
}

// Memoized Card Item
const ChildHistoryCard = memo<{ entry: ChildHistoryEntry }>(({ entry }) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [showFullPhoto, setShowFullPhoto] = useState(false)
  const { completion, task } = entry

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
    <Card className="p-3.5 sm:p-4 border-gray-200/80 dark:border-gray-800/80 bg-white dark:bg-gray-900 shadow-xs space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {photoUrl ? (
            <button
              type="button"
              onClick={() => setShowFullPhoto(true)}
              className="relative shrink-0 w-11 h-11 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 group hover:ring-2 hover:ring-blue-500 active:scale-95 transition-all shadow-2xs"
              title="Ver foto de evidencia"
            >
              <img
                src={photoUrl}
                alt={task?.titulo || 'Evidencia'}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            </button>
          ) : (
            <div className="shrink-0 w-11 h-11 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
              <ImageIcon className="w-4.5 h-4.5" />
            </div>
          )}

          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <h4 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                {completion.tituloActividadExtra || task?.titulo || 'Actividad Extra'}
              </h4>
              {completion.tituloActividadExtra && (
                <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300">
                  Extra
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
              {formatDateTimeFriendly(completion.fecha, completion.horaCompletado)}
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
        <div className="p-2 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
          <span className="font-semibold">Comentario de Papá:</span> {completion.comentarioAdmin}
        </div>
      ) : null}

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
              alt="Evidencia ampliada"
              className="w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl border border-white/10"
            />
          </div>
        </div>
      ) : null}
    </Card>
  )
})

ChildHistoryCard.displayName = 'ChildHistoryCard'

export default HistoryPage
