import { useState, useRef, useEffect, useCallback, type FC, type FormEvent } from 'react'
import { Card, Button, Input } from '@/components/ui'
import {
  Sparkles,
  Camera,
  X,
  RotateCcw,
  Check,
  AlertCircle,
  FlipHorizontal,
  VideoOff,
} from 'lucide-react'
import { useTaskStore } from '@/features/tasks'

interface ExtraTaskModalProps {
  isOpen: boolean
  onClose: () => void
  userId: string
}

export const ExtraTaskModal: FC<ExtraTaskModalProps> = ({
  isOpen,
  onClose,
  userId,
}) => {
  const submitExtraTask = useTaskStore((s) => s.submitExtraTask)

  // Form states
  const [titulo, setTitulo] = useState('')
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraRequested, setCameraRequested] = useState(false)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [cameraError, setCameraError] = useState<string | null>(null)

  // Photo states
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null)
  const [compressedSizeKb, setCompressedSizeKb] = useState<number | null>(null)
  const [isCompressing, setIsCompressing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Video & Canvas references
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // Stop camera tracks cleanly
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setIsCameraActive(false)
  }, [])

  // Start live camera stream
  const startCameraStream = useCallback(async (mode: 'environment' | 'user') => {
    stopCameraStream()
    setCameraError(null)
    setError(null)

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Tu dispositivo no permite acceso directo a la cámara.')
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }

      setIsCameraActive(true)
    } catch (err) {
      console.warn('[Camera Extra] Error:', err)
      setIsCameraActive(false)
      setCameraError('No se pudo activar la cámara. Revisa los permisos de tu navegador.')
    }
  }, [stopCameraStream])

  // Initialize camera only if requested by user
  useEffect(() => {
    if (isOpen && cameraRequested && !previewUrl) {
      startCameraStream(facingMode)
    }

    return () => {
      stopCameraStream()
    }
  }, [isOpen, cameraRequested, previewUrl, facingMode, startCameraStream, stopCameraStream])

  // Reset all modal state on close
  useEffect(() => {
    if (!isOpen) {
      stopCameraStream()
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
      setTitulo('')
      setCameraRequested(false)
      setPreviewUrl(null)
      setCompressedBlob(null)
      setCompressedSizeKb(null)
      setIsCompressing(false)
      setIsSubmitting(false)
      setError(null)
      setCameraError(null)
    }
  }, [isOpen, previewUrl, stopCameraStream])

  if (!isOpen) return null

  // Compress Blob helper using dynamic import
  const processAndCompressBlob = async (blob: Blob) => {
    setIsCompressing(true)
    setError(null)

    try {
      const { default: imageCompression } = await import('browser-image-compression')
      const file = new File([blob], 'evidencia_extra.jpg', { type: 'image/jpeg' })
      const options = {
        maxSizeMB: 0.3,
        maxWidthOrHeight: 1024,
        useWebWorker: true,
        initialQuality: 0.7,
      }

      const compressedFile = await imageCompression(file, options)
      const finalBlob = new Blob([compressedFile], { type: 'image/jpeg' })

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }

      const newPreview = URL.createObjectURL(finalBlob)
      setPreviewUrl(newPreview)
      setCompressedBlob(finalBlob)
      setCompressedSizeKb(Math.round(finalBlob.size / 1024))
      stopCameraStream()
    } catch (err) {
      console.error('Error al comprimir foto:', err)
      setError('No se pudo procesar la foto tomada.')
    } finally {
      setIsCompressing(false)
    }
  }

  // Snap photo from viewfinder
  const handleSnapPhoto = () => {
    if (!videoRef.current || !canvasRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current

    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      async (blob) => {
        if (blob) {
          await processAndCompressBlob(blob)
        }
      },
      'image/jpeg',
      0.9
    )
  }

  const handleToggleFacingMode = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment'
    setFacingMode(nextMode)
    startCameraStream(nextMode)
  }

  const handleRetake = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    setCompressedBlob(null)
    setCompressedSizeKb(null)
    setCameraRequested(true)
    startCameraStream(facingMode)
  }

  const handleRemovePhoto = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    setCompressedBlob(null)
    setCompressedSizeKb(null)
    setCameraRequested(false)
    stopCameraStream()
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    const cleanTitle = titulo.trim()
    if (!cleanTitle) {
      setError('Por favor escribe qué actividad realizaste')
      return
    }

    setIsSubmitting(true)
    setError(null)

    const result = await submitExtraTask(userId, cleanTitle, compressedBlob || undefined)
    setIsSubmitting(false)

    if (result.success) {
      onClose()
    } else {
      setError(result.error || 'Error al guardar la actividad extra')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <Card className="w-full max-w-md p-5 sm:p-6 shadow-2xl border-gray-200 dark:border-gray-800 space-y-4 max-h-[92vh] overflow-y-auto bg-white dark:bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                Registrar Actividad Extra
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Solo para lo que realizaste hoy fuera de la lista
              </p>
            </div>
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

        {/* Hidden Canvas */}
        <canvas ref={canvasRef} className="hidden" />

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title Input */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
              ¿Qué actividad o ayuda realizaste hoy? <span className="text-red-500">*</span>
            </label>
            <Input
              id="extraTaskTitle"
              type="text"
              placeholder="Ej. Lavé los platos del almuerzo, Limpié el jardín..."
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value)
                setError(null)
              }}
              autoFocus
              required
              className="text-xs sm:text-sm"
            />
          </div>

          {/* Optional Photo Section */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
              Foto de evidencia <span className="text-gray-400 font-normal">(Opcional)</span>
            </label>

            {!cameraRequested && !previewUrl ? (
              <button
                type="button"
                onClick={() => setCameraRequested(true)}
                className="w-full p-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 bg-gray-50/70 dark:bg-gray-800/40 text-gray-600 dark:text-gray-300 flex items-center justify-center gap-2 text-xs font-semibold active:scale-[0.99] transition-all"
              >
                <Camera className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Tomar foto con la cámara (opcional)</span>
              </button>
            ) : null}

            {/* Live Camera Viewfinder */}
            {cameraRequested && !previewUrl ? (
              <div className="space-y-2.5">
                <div className="relative w-full h-56 rounded-2xl overflow-hidden bg-black flex items-center justify-center border border-gray-200 dark:border-gray-800">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className={`w-full h-full object-cover ${
                      isCameraActive ? 'block' : 'hidden'
                    } ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                  />

                  {isCameraActive && (
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleFacingMode}
                        className="p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md transition-all shadow-md active:scale-95"
                        title="Alternar cámara"
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {!isCameraActive && (
                    <div className="flex flex-col items-center justify-center text-center p-4 space-y-2 text-gray-300">
                      <VideoOff className="w-6 h-6 text-gray-400" />
                      <p className="text-xs">{cameraError || 'Iniciando cámara...'}</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => startCameraStream(facingMode)}
                        className="text-xs text-white border-gray-700 bg-gray-800"
                      >
                        <RotateCcw className="w-3 h-3 mr-1" /> Reintentar
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-3">
                  {isCameraActive && (
                    <button
                      type="button"
                      onClick={handleSnapPhoto}
                      disabled={isCompressing}
                      className="w-13 h-13 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex items-center justify-center shadow-md shadow-blue-500/30 ring-4 ring-blue-100 dark:ring-blue-950 transition-all"
                      title="Capturar Foto"
                    >
                      <Camera className="w-6 h-6" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="text-xs text-gray-500 dark:text-gray-400 hover:text-red-500"
                  >
                    Omitir foto
                  </button>
                </div>
              </div>
            ) : null}

            {/* Photo Preview */}
            {previewUrl ? (
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden bg-black border border-gray-200 dark:border-gray-800 flex items-center justify-center max-h-56">
                  <img
                    src={previewUrl}
                    alt="Evidencia tomada"
                    className="w-full h-full object-contain max-h-56"
                  />
                  {compressedSizeKb !== null && (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-black/75 text-white">
                      {compressedSizeKb} KB
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRetake}
                    disabled={isSubmitting}
                    className="text-xs gap-1.5 flex-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Cambiar foto
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemovePhoto}
                    disabled={isSubmitting}
                    className="text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                  >
                    Quitar foto
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          {isCompressing && (
            <div className="flex items-center justify-center gap-2 text-xs text-blue-600 py-1">
              <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span>Optimizando imagen...</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-2.5 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-xs rounded-xl border border-red-200 dark:border-red-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs"
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting || isCompressing || !titulo.trim()}
              className="gap-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" /> Guardar Actividad
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export default ExtraTaskModal
