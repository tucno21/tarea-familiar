import { useState, useEffect, memo, type FC } from 'react'
import { Card } from '@/components/ui'
import { History, Clock, CheckCircle2, XCircle, Image as ImageIcon } from 'lucide-react'
import { db } from '@/db'
import { useAuthStore } from '@/features/auth'
import type { Completion, Task } from '@/types'

interface ChildHistoryEntry {
  completion: Completion
  task?: Task
}

// Vercel Best Practice: rendering-hoist-jsx / js-cache-property-access - Static status config hoisted
const STATUS_CONFIG = {
  pendiente_revision: {
    label: 'Pendiente de revisión',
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
  // Vercel Best Practice: rerender-defer-reads - Select only userId
  const currentUserId = useAuthStore((s) => s.currentUser?.id)
  const [historyItems, setHistoryItems] = useState<ChildHistoryEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadHistory() {
      if (!currentUserId) return
      setIsLoading(true)
      try {
        // Vercel Best Practice: async-parallel - Parallel queries
        const [completions, tasks] = await Promise.all([
          db.completions.where('userId').equals(currentUserId).toArray(),
          db.tasks.toArray(),
        ])

        // Vercel Best Practice: js-index-maps - O(1) task Map lookup
        const taskMap = new Map(tasks.map((t) => [t.id, t]))

        const entries: ChildHistoryEntry[] = completions.map((c) => ({
          completion: c,
          task: taskMap.get(c.taskId),
        }))

        // Sort newest first
        entries.sort((a, b) => {
          const timeA = new Date(`${a.completion.fecha}T${a.completion.horaCompletado || '00:00:00'}`).getTime()
          const timeB = new Date(`${b.completion.fecha}T${b.completion.horaCompletado || '00:00:00'}`).getTime()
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
  }, [currentUserId])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Mi Historial</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Registro de todas tus tareas completadas y su revisión
          </p>
        </div>
        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900">
          {historyItems.length} registros
        </span>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Cargando tu historial...</span>
        </div>
      ) : historyItems.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5">
          {historyItems.map((entry) => (
            <ChildHistoryCard key={entry.completion.id} entry={entry} />
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center space-y-3 border-dashed border-gray-300 dark:border-gray-800">
          <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center mx-auto">
            <History className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-base text-gray-900 dark:text-white">
              Aún no tienes historial de tareas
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

// Vercel Best Practice: rerender-memo - Memoize list items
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
    <Card className="p-4 border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {photoUrl ? (
            <button
              type="button"
              onClick={() => setShowFullPhoto(true)}
              className="relative shrink-0 w-12 h-12 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 group hover:ring-2 hover:ring-blue-500 transition-all"
              title="Ver foto de evidencia"
            >
              <img
                src={photoUrl}
                alt={task?.titulo || 'Evidencia'}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            </button>
          ) : (
            <div className="shrink-0 w-12 h-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
              <ImageIcon className="w-5 h-5" />
            </div>
          )}

          <div className="min-w-0 space-y-0.5">
            <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
              {task?.titulo || 'Tarea'}
            </h4>
            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span>{completion.fecha}</span>
              <span>•</span>
              <span>{completion.horaCompletado}</span>
            </div>
          </div>
        </div>

        <span
          className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${currentStatus.colorClass}`}
        >
          <StatusIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{currentStatus.label}</span>
        </span>
      </div>

      {completion.estado === 'rechazado' && completion.comentarioAdmin ? (
        <div className="p-2.5 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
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
