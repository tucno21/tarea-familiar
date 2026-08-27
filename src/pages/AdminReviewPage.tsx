import { useState, useEffect, useCallback, memo, type FC } from 'react'
import { Card, Button } from '@/components/ui'
import {
  Camera,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  X,
  Star,
} from 'lucide-react'
import { useAdminStore, type EnrichedCompletion } from '@/features/admin'
import { formatDateTimeFriendly } from '@/lib/utils'

export const AdminReviewPage: FC = () => {
  // Vercel Best Practice: rerender-defer-reads - Selectors
  const pendingCompletions = useAdminStore((s) => s.pendingCompletions)
  const loadPendingCompletions = useAdminStore((s) => s.loadPendingCompletions)
  const approveCompletion = useAdminStore((s) => s.approveCompletion)
  const rejectCompletion = useAdminStore((s) => s.rejectCompletion)
  const isLoading = useAdminStore((s) => s.isLoading)

  // State for rejection modal
  const [rejectingItem, setRejectingItem] = useState<EnrichedCompletion | null>(null)
  const [rejectionComment, setRejectionComment] = useState('')
  const [isProcessingId, setIsProcessingId] = useState<string | null>(null)
  const [notification, setNotification] = useState<string | null>(null)

  useEffect(() => {
    loadPendingCompletions()
  }, [loadPendingCompletions])

  // Vercel Best Practice: rerender-functional-setstate - Stable callbacks
  const handleApprove = useCallback(
    async (completionId: string, taskTitle?: string) => {
      setIsProcessingId(completionId)
      const result = await approveCompletion(completionId)
      setIsProcessingId(null)

      if (result.success) {
        setNotification(`Tarea "${taskTitle || 'Completada'}" aprobada con éxito.`)
        setTimeout(() => setNotification(null), 3500)
      }
    },
    [approveCompletion]
  )

  const handleOpenRejectModal = useCallback((item: EnrichedCompletion) => {
    setRejectingItem(item)
    setRejectionComment('')
  }, [])

  const handleConfirmReject = useCallback(async () => {
    if (!rejectingItem) return

    const completionId = rejectingItem.completion.id
    setIsProcessingId(completionId)

    const result = await rejectCompletion(completionId, rejectionComment)
    setIsProcessingId(null)
    setRejectingItem(null)

    if (result.success) {
      setNotification('Cumplimiento marcado como rechazado.')
      setTimeout(() => setNotification(null), 3500)
    }
  }, [rejectingItem, rejectionComment, rejectCompletion])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Revisión de Evidencias</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Valida fotográficamente el cumplimiento de las tareas familiares
          </p>
        </div>

        <span className="self-start sm:self-auto text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900">
          {pendingCompletions.length} {pendingCompletions.length === 1 ? 'pendiente' : 'pendientes'}
        </span>
      </div>

      {notification ? (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-medium rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>{notification}</span>
        </div>
      ) : null}

      {/* Review List */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Cargando evidencias pendientes...</span>
        </div>
      ) : pendingCompletions.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {pendingCompletions.map((item) => (
            <ReviewCard
              key={item.completion.id}
              item={item}
              onApprove={() => handleApprove(item.completion.id, item.task?.titulo)}
              onReject={() => handleOpenRejectModal(item)}
              isProcessing={isProcessingId === item.completion.id}
            />
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center space-y-3 border-dashed border-gray-300 dark:border-gray-800">
          <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-base text-gray-900 dark:text-white">
              ¡Al día con las revisiones! 🎉
            </h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              No hay evidencias fotográficas pendientes por revisar en este momento.
            </p>
          </div>
        </Card>
      )}

      {/* Rejection Modal with Comment */}
      {rejectingItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <XCircle className="w-5 h-5" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  Rechazar Evidencia
                </h3>
              </div>
              <button
                onClick={() => setRejectingItem(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              ¿Por qué no se aprueba esta evidencia para{' '}
              <strong>{rejectingItem.user?.nombre || 'el hijo'}</strong> en la tarea "
              {rejectingItem.task?.titulo}"?
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="rejection-comment"
                className="block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Motivo / Retroalimentación (opcional):
              </label>
              <textarea
                id="rejection-comment"
                rows={3}
                placeholder="Ej. La foto se ve borrosa, por favor vuelve a tomarla..."
                value={rejectionComment}
                onChange={(e) => setRejectionComment(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500"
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
                disabled={isProcessingId === rejectingItem.completion.id}
                className="gap-1.5"
              >
                <XCircle className="w-4 h-4" /> Confirmar Rechazo
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  )
}

// Vercel Best Practice: rerender-memo - Memoize list items
const ReviewCard = memo<{
  item: EnrichedCompletion
  onApprove: () => void
  onReject: () => void
  isProcessing: boolean
}>(({ item, onApprove, onReject, isProcessing }) => {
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

  return (
    <Card className="p-5 flex flex-col justify-between border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm space-y-4">
      <div className="space-y-3">
        {/* Child & Task Info */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-full text-white flex items-center justify-center font-bold text-sm shadow-xs"
              style={{ backgroundColor: user?.avatarColor || '#10b981' }}
            >
              {user?.nombre.charAt(0).toUpperCase() || 'H'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                  {user?.nombre || 'Hijo'}
                </h3>
                <span className="text-xs font-bold text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-900 flex items-center gap-1">
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                  <span>+{task?.estrellas || 1} ⭐</span>
                </span>
              </div>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {task?.titulo || 'Tarea'}
              </p>
            </div>
          </div>

          <div className="text-right text-[11px] text-gray-400">
            <span className="font-medium text-gray-600 dark:text-gray-300 block">
              {formatDateTimeFriendly(completion.fecha, completion.horaCompletado)}
            </span>
          </div>
        </div>

        {task?.descripcion ? (
          <p className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/40 p-2.5 rounded-lg border border-gray-100 dark:border-gray-800">
            {task.descripcion}
          </p>
        ) : null}

        {/* Photo Container */}
        <div
          onClick={() => setShowFullPhoto(true)}
          className="relative w-full h-56 rounded-xl overflow-hidden bg-black/5 dark:bg-black/40 border border-gray-200 dark:border-gray-800 cursor-pointer group flex items-center justify-center"
          title="Toca para ampliar foto"
        >
          {photoUrl ? (
            <>
              <img
                src={photoUrl}
                alt={`Evidencia de ${task?.titulo || 'Tarea'}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
              <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md text-[10px] font-semibold bg-black/70 text-white backdrop-blur-xs">
                Toca para ver en grande 🔍
              </span>
            </>
          ) : (
            <div className="flex flex-col items-center text-gray-400 text-xs gap-1">
              <Camera className="w-6 h-6" />
              <span>Cargando foto...</span>
            </div>
          )}
        </div>
      </div>

      {/* Approve / Reject Actions */}
      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-800">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onReject}
          disabled={isProcessing}
          className="gap-1.5 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 border-red-200 dark:border-red-900"
        >
          <XCircle className="w-4 h-4" /> Rechazar
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={onApprove}
          disabled={isProcessing}
          className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500 font-semibold"
        >
          <CheckCircle2 className="w-4 h-4" /> Aprobar
        </Button>
      </div>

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

ReviewCard.displayName = 'ReviewCard'

export default AdminReviewPage
