import { useState, useRef, useEffect, useCallback, type FC, type ChangeEvent } from 'react'
import { Card, Button } from '@/components/ui'
import {
  Camera,
  X,
  RotateCcw,
  Check,
  AlertCircle,
  FlipHorizontal,
  FolderOpen,
  VideoOff,
} from 'lucide-react'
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
  const completeTask = useTaskStore((s) => s.completeTask)

  // Video & Canvas references for live camera stream
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Camera states
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)

  // Capture & Compression states
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null)
  const [compressedSizeKb, setCompressedSizeKb] = useState<number | null>(null)
  const [isCompressing, setIsCompressing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
        throw new Error('Tu navegador o dispositivo no soporta acceso directo a cámara.')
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
      console.warn('[Camera] Error al acceder a la cámara:', err)
      setIsCameraActive(false)
      setCameraError(
        'No se pudo activar la cámara directamente (posiblemente falta de permisos o cámara en uso). Puedes usar el selector de archivos o galería.'
      )
    }
  }, [stopCameraStream])

  // Initialize camera when modal opens and preview is empty
  useEffect(() => {
    if (isOpen && !previewUrl) {
      startCameraStream(facingMode)
    }

    return () => {
      stopCameraStream()
    }
  }, [isOpen, previewUrl, facingMode, startCameraStream, stopCameraStream])

  // Cleanup on close
  useEffect(() => {
    if (!isOpen) {
      stopCameraStream()
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
      setPreviewUrl(null)
      setCompressedBlob(null)
      setCompressedSizeKb(null)
      setIsCompressing(false)
      setIsSubmitting(false)
      setError(null)
      setCameraError(null)
    }
  }, [isOpen, previewUrl, stopCameraStream])

  if (!isOpen || !task) {
    return null
  }

  // Compress Blob helper using dynamic import (Vercel rule: bundle-dynamic-imports)
  const processAndCompressBlob = async (blob: Blob) => {
    setIsCompressing(true)
    setError(null)

    try {
      const { default: imageCompression } = await import('browser-image-compression')
      const file = new File([blob], 'evidencia.jpg', { type: 'image/jpeg' })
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

  // Capture frame directly from live video stream
  const handleSnapPhoto = () => {
    if (!videoRef.current || !canvasRef.current) return

    const video = videoRef.current
    const canvas = canvasRef.current

    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // If using front camera ('user'), flip horizontally so it's a natural mirror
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

  // Fallback file input change (gallery or native picker)
  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    await processAndCompressBlob(file)

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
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
    startCameraStream(facingMode)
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <Card className="w-full max-w-lg p-5 sm:p-6 shadow-2xl border-gray-200 dark:border-gray-800 space-y-4 max-h-[95vh] overflow-y-auto bg-white dark:bg-gray-900">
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

        {/* Hidden Canvas for capturing video snapshot */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Hidden File Input for fallback gallery/file upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* CAMERA VIEWFINDER & PREVIEW AREA */}
        {!previewUrl ? (
          <div className="space-y-3">
            <div className="relative w-full h-72 sm:h-80 rounded-2xl overflow-hidden bg-black flex items-center justify-center border border-gray-200 dark:border-gray-800">
              {/* Live Video Stream Viewfinder */}
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover ${
                  isCameraActive ? 'block' : 'hidden'
                } ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />

              {/* Viewfinder Overlay Controls */}
              {isCameraActive && (
                <div className="absolute top-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleFacingMode}
                    className="p-2 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md transition-all shadow-md active:scale-95"
                    title="Alternar cámara trasera / frontal"
                  >
                    <FlipHorizontal className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Camera loading or error placeholder */}
              {!isCameraActive && (
                <div className="flex flex-col items-center justify-center text-center p-6 space-y-3 text-gray-300">
                  <div className="w-14 h-14 rounded-full bg-gray-800/80 flex items-center justify-center text-gray-400">
                    <VideoOff className="w-7 h-7" />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <p className="text-xs font-medium text-gray-200">
                      {cameraError || 'Iniciando cámara...'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => startCameraStream(facingMode)}
                    className="text-xs gap-1.5 text-white border-gray-700 bg-gray-800 hover:bg-gray-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reintentar cámara
                  </Button>
                </div>
              )}
            </div>

            {/* Shutter Action & Alternative Upload */}
            <div className="flex flex-col items-center gap-3 pt-1">
              {isCameraActive && (
                <button
                  type="button"
                  onClick={handleSnapPhoto}
                  disabled={isCompressing}
                  className="w-16 h-16 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 ring-4 ring-blue-100 dark:ring-blue-950 transition-all"
                  title="Tomar Foto"
                >
                  <Camera className="w-7 h-7" />
                </button>
              )}

              {/* Gallery / Native File Picker Fallback */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isCompressing}
                className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 py-1 transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>O elegir una foto desde la galería</span>
              </button>
            </div>
          </div>
        ) : (
          /* PREVIEW OF COMPRESSED PHOTO */
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-black border border-gray-200 dark:border-gray-800 flex items-center justify-center max-h-72 sm:max-h-80">
              <img
                src={previewUrl}
                alt="Vista previa de evidencia"
                className="w-full h-full object-contain max-h-72 sm:max-h-80"
              />
              {compressedSizeKb !== null && (
                <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-black/75 text-white backdrop-blur-xs">
                  {compressedSizeKb} KB (optimizado)
                </span>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleRetake}
              disabled={isSubmitting || isCompressing}
              className="w-full gap-2 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Volver a tomar foto
            </Button>
          </div>
        )}

        {isCompressing && (
          <div className="flex items-center justify-center gap-2 text-xs text-blue-600 dark:text-blue-400 py-1">
            <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span>Optimizando tamaño de foto...</span>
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
