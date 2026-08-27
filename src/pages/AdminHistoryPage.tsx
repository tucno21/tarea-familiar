import { useState, useEffect, useMemo, memo, type FC } from 'react'
import { Card } from '@/components/ui'
import {
  History,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Image as ImageIcon,
} from 'lucide-react'
import { useAdminStore, type EnrichedCompletion } from '@/features/admin'
import { format, startOfWeek, startOfMonth } from 'date-fns'
import { formatDateTimeFriendly } from '@/lib/utils'

// Vercel Best Practice: rendering-hoist-jsx - Hoist static configuration
const STATUS_CONFIG = {
  pendiente_revision: {
    label: 'Pendiente',
    icon: Clock,
    colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  },
  aprobado: {
    label: 'Aprobado',
    icon: CheckCircle2,
    colorClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
  },
  rechazado: {
    label: 'Rechazado',
    icon: XCircle,
    colorClass: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900',
  },
} as const

export const AdminHistoryPage: FC = () => {
  // Vercel Best Practice: rerender-defer-reads - Individual selectors
  const allCompletions = useAdminStore((s) => s.allCompletions)
  const hijos = useAdminStore((s) => s.hijos)
  const loadAllCompletions = useAdminStore((s) => s.loadAllCompletions)
  const loadHijos = useAdminStore((s) => s.loadHijos)
  const isLoading = useAdminStore((s) => s.isLoading)

  // Filters (default to last 7 days)
  const [selectedHijo, setSelectedHijo] = useState<string>('all')
  const [selectedEstado, setSelectedEstado] = useState<string>('all')
  const [selectedDateRange, setSelectedDateRange] = useState<'all' | 'today' | 'week' | 'month'>('week')

  useEffect(() => {
    loadAllCompletions()
    loadHijos()
  }, [loadAllCompletions, loadHijos])

  // Vercel Best Practice: js-cache-function-results - Cache date thresholds
  const dateThresholds = useMemo(() => {
    const now = new Date()
    return {
      todayStr: format(now, 'yyyy-MM-dd'),
      weekStartStr: format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
      monthStartStr: format(startOfMonth(now), 'yyyy-MM-dd'),
    }
  }, [])

  // Vercel Best Practice: rerender-derived-state-no-effect - useMemo for filtering
  const filteredCompletions = useMemo(() => {
    const { todayStr, weekStartStr, monthStartStr } = dateThresholds

    return allCompletions.filter(({ completion }) => {
      // 1. Filter by child
      if (selectedHijo !== 'all' && completion.userId !== selectedHijo) {
        return false
      }

      // 2. Filter by status
      if (selectedEstado !== 'all' && completion.estado !== selectedEstado) {
        return false
      }

      // 3. Filter by date range
      if (selectedDateRange === 'today' && completion.fecha !== todayStr) {
        return false
      }
      if (selectedDateRange === 'week' && completion.fecha < weekStartStr) {
        return false
      }
      if (selectedDateRange === 'month' && completion.fecha < monthStartStr) {
        return false
      }

      return true
    })
  }, [allCompletions, selectedHijo, selectedEstado, selectedDateRange, dateThresholds])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Historial de Cumplimientos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Registro global de evidencias fotográficas y estado de revisión
          </p>
        </div>

        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 self-start sm:self-auto">
          {filteredCompletions.length} registros
        </span>
      </div>

      {/* Filter Controls Bar */}
      <Card className="p-4 space-y-3 bg-white dark:bg-gray-900 shadow-xs border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-400">
          <Filter className="w-4 h-4" /> Filtros de búsqueda:
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Filter Child */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-gray-500">Hijo:</label>
            <select
              value={selectedHijo}
              onChange={(e) => setSelectedHijo(e.target.value)}
              className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Todos los hijos ({hijos.length})</option>
              {hijos.map((hijo) => (
                <option key={hijo.id} value={hijo.id}>
                  {hijo.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Status */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-gray-500">Estado de revisión:</label>
            <select
              value={selectedEstado}
              onChange={(e) => setSelectedEstado(e.target.value)}
              className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Todos los estados</option>
              <option value="aprobado">Aprobados</option>
              <option value="pendiente_revision">Pendientes de revisión</option>
              <option value="rechazado">Rechazados</option>
            </select>
          </div>

          {/* Filter Date Preset */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-gray-500">Rango de fecha:</label>
            <select
              value={selectedDateRange}
              onChange={(e) => setSelectedDateRange(e.target.value as 'all' | 'today' | 'week' | 'month')}
              className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Histórico completo</option>
              <option value="today">Solo hoy</option>
              <option value="week">Esta semana</option>
              <option value="month">Este mes</option>
            </select>
          </div>
        </div>
      </Card>

      {/* History Items List */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Cargando historial...</span>
        </div>
      ) : filteredCompletions.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredCompletions.map((item) => (
            <HistoryRowCard key={item.completion.id} item={item} />
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center space-y-3 border-dashed border-gray-300 dark:border-gray-800">
          <div className="w-14 h-14 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-400 flex items-center justify-center mx-auto">
            <History className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-base text-gray-900 dark:text-white">
              No hay registros que coincidan
            </h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              Prueba cambiando o limpiando los filtros para ver otros cumplimientos.
            </p>
          </div>
        </Card>
      )}
    </div>
  )
}

// Vercel Best Practice: rerender-memo - Memoize list items
const HistoryRowCard = memo<{ item: EnrichedCompletion }>(({ item }) => {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [showFullPhoto, setShowFullPhoto] = useState(false)

  const { completion, task, user } = item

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
          {/* Photo Thumbnail */}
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
            <div className="flex items-center gap-1.5 min-w-0">
              <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                {completion.tituloActividadExtra || task?.titulo || 'Actividad Extra'}
              </h4>
              {completion.tituloActividadExtra && (
                <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300">
                  Extra
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 flex-wrap">
              <span className="font-semibold text-gray-800 dark:text-gray-200">
                {user?.nombre || 'Hijo'}
              </span>
              <span>•</span>
              <span>{formatDateTimeFriendly(completion.fecha, completion.horaCompletado)}</span>
            </div>
          </div>
        </div>

        {/* Status Badge */}
        <span
          className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${currentStatus.colorClass}`}
        >
          <StatusIcon className="w-3.5 h-3.5" />
          <span>{currentStatus.label}</span>
        </span>
      </div>

      {/* Rejection comment */}
      {completion.estado === 'rechazado' && completion.comentarioAdmin ? (
        <div className="p-2.5 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
          <span className="font-semibold">Motivo del rechazo:</span> {completion.comentarioAdmin}
        </div>
      ) : null}

      {/* Full Photo Modal */}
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

HistoryRowCard.displayName = 'HistoryRowCard'

export default AdminHistoryPage
