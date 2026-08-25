import { useState, useRef, useEffect, type FC, type ChangeEvent } from 'react'
import imageCompression from 'browser-image-compression'
import { Card, Button } from '@/components/ui'
import { Camera, X, RotateCcw, Check, AlertCircle } from 'lucide-react'
import { useTaskStore } from '@/features/tasks'
import type { Task } from '@/types'

interface PhotoCaptureModalProps {
  task: Task | null
  isOpen: boolean
  onClose: () => void
  userId: string
}

export const PhotoCaptureModal: FC<PhotoCaptureModalProps> = ({
  task,
  isOpen,
  onClose,
  userId,
}) => {
  const { completeTask } = useTaskStore()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null)
  const [compressedSizeKb, setCompressedSizeKb] = useState<number | null>(null)
  const [isCompressing, setIsCompressing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset modal state when task changes or closes
  useEffect(() => {
    if (!isOpen) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
      setPreviewUrl(null)
      setCompressedBlob(null)
      setCompressedSizeKb(null)
      setIsCompressing(false)
      setIsSubmitting(false)
      setError(null)
    }
  }, [isOpen])

  if (!isOpen || !task) {
    return null
  }

  const handleTriggerCamera = () => {
    setError(null)
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsCompressing(true)
    setError(null)

    try {
      // Configuration for mobile-optimized photos (< ~300KB, max 1024px)
      const options = {
        maxSizeMB: 0.3,
        maxWidthOrHeight: 1024,
        useWebWorker: true,
        initialQuality: 0.7,
      }

      const compressedFile = await imageCompression(file, options)
      const blob = new Blob([compressedFile], { type: compressedFile.type || 'image/jpeg' })

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }

      const newPreview = URL.createObjectURL(blob)
      setPreviewUrl(newPreview)
      setCompressedBlob(blob)
      setCompressedSizeKb(Math.round(blob.size / 1024))
    } catch (err) {
      console.error('Error compressing image:', err)
      setError('No se pudo procesar la foto. Intenta tomarla nuevamente.')
    } finally {
      setIsCompressing(false)
      // Reset input value so same photo can be retaken if needed
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleConfirm = async () => {
    if (!compressedBlob) {
      setError('Por favor toma una foto de la evidencia')
      return
    }

    setIsSubmitting(true)
    setError(null)

    const result = await completeTask(task.id, userId, compressedBlob)
    setIsSubmitting(false)

    if (result.success) {
      onClose()
    } else {
      setError(result.error || 'Error al guardar la evidencia')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <Card className="w-full max-w-lg p-6 shadow-2xl border-gray-200 dark:border-gray-800 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Evidencia de Tarea
            </span>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
              {task.titulo}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden File Input configured for native camera capture */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Camera / Preview Area */}
        {!previewUrl ? (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl text-center space-y-4 bg-gray-50 dark:bg-gray-900/50">
            <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-sm">
              <Camera className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="font-semibold text-sm text-gray-800 dark:text-gray-200">
                Toma una foto como evidencia
              </h3>
              <p className="text-xs text-gray-400 max-w-xs">
                Asegúrate de que la tarea completada sea claramente visible.
              </p>
            </div>

            <Button
              type="button"
              onClick={handleTriggerCamera}
              disabled={isCompressing}
              className="gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 font-semibold"
            >
              {isCompressing ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Procesando imagen...
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" /> Abrir Cámara / Tomar Foto
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Image Preview */}
            <div className="relative rounded-2xl overflow-hidden bg-black/5 dark:bg-black/40 border border-gray-200 dark:border-gray-800 flex items-center justify-center max-h-72">
              <img
                src={previewUrl}
                alt="Vista previa de evidencia"
                className="w-full h-full object-contain max-h-72"
              />
              {compressedSizeKb !== null && (
                <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-black/70 text-white backdrop-blur-xs">
                  {compressedSizeKb} KB (optimizado)
                </span>
              )}
            </div>

            {/* Actions for retaking or submitting */}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleTriggerCamera}
                disabled={isSubmitting || isCompressing}
                className="flex-1 gap-2 text-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Volver a tomar
              </Button>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-xs rounded-xl border border-red-200 dark:border-red-900">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Bottom Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-xs"
          >
            Cancelar
          </Button>

          {previewUrl && (
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting || isCompressing || !compressedBlob}
              className="gap-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" /> Confirmar y Enviar
                </>
              )}
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}

export default PhotoCaptureModal
