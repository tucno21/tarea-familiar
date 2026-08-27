import { useState, useEffect, type FC, type FormEvent } from 'react'
import { Card, Button, Input } from '@/components/ui'
import {
  X,
  Star,
  MinusCircle,
  PlusCircle,
  RotateCcw,
  Gift,
  AlertTriangle,
  History,
  Check,
} from 'lucide-react'
import { useStarStore } from '@/features/stars'
import type { User } from '@/types'
import { formatTimeOnly } from '@/lib/utils'

interface StarAdjustmentModalProps {
  isOpen: boolean
  onClose: () => void
  child: User
}

type TabMode = 'penalidad' | 'bono' | 'reinicio' | 'historial'

export const StarAdjustmentModal: FC<StarAdjustmentModalProps> = ({
  isOpen,
  onClose,
  child,
}) => {
  const { summaries, transactions, loadChildStars, adjustStars, resetStars } = useStarStore()

  const [activeTab, setActiveTab] = useState<TabMode>('penalidad')
  const [cantidad, setCantidad] = useState<number>(1)
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  )

  useEffect(() => {
    if (isOpen && child.id) {
      loadChildStars(child.id)
      setFeedback(null)
      setMotivo('')
      setCantidad(1)
    }
  }, [isOpen, child.id, loadChildStars])

  if (!isOpen) return null

  const summary = summaries[child.id] || {
    userId: child.id,
    saldoActual: 0,
    ganadasHoy: 0,
    ganadasSemana: 0,
    ganadasMes: 0,
    totalHistorico: 0,
    penalidadesMes: 0,
    canjesRealizados: 0,
  }

  const userTxs = transactions[child.id] || []

  const handleAdjustSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFeedback(null)

    if (!motivo.trim()) {
      setFeedback({ type: 'error', message: 'Por favor ingresa un motivo para el registro.' })
      return
    }

    setIsSubmitting(true)

    try {
      if (activeTab === 'penalidad') {
        const res = await adjustStars(
          child.id,
          -Math.abs(cantidad),
          motivo.trim(),
          'penalidad'
        )
        if (res.success) {
          setFeedback({ type: 'success', message: `Penalidad de -${cantidad} estrella(s) aplicada.` })
          setMotivo('')
          setCantidad(1)
        } else {
          setFeedback({ type: 'error', message: res.error || 'Error al aplicar penalidad.' })
        }
      } else if (activeTab === 'bono') {
        const res = await adjustStars(
          child.id,
          Math.abs(cantidad),
          motivo.trim(),
          'ajuste_manual'
        )
        if (res.success) {
          setFeedback({ type: 'success', message: `Bono de +${cantidad} estrella(s) otorgado.` })
          setMotivo('')
          setCantidad(1)
        } else {
          setFeedback({ type: 'error', message: res.error || 'Error al otorgar bono.' })
        }
      } else if (activeTab === 'reinicio') {
        const res = await resetStars(child.id, motivo.trim())
        if (res.success) {
          setFeedback({
            type: 'success',
            message: `Contador reiniciado con éxito por canje de premio.`,
          })
          setMotivo('')
        } else {
          setFeedback({ type: 'error', message: res.error || 'Error al reiniciar contador.' })
        }
      }
    } catch {
      setFeedback({ type: 'error', message: 'Ocurrió un error inesperado.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <Card className="w-full max-w-lg overflow-hidden border-gray-200 dark:border-gray-800 shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full text-white flex items-center justify-center font-black text-sm shadow-xs"
              style={{ backgroundColor: child.avatarColor || '#10b981' }}
            >
              {child.nombre.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-bold text-base text-gray-900 dark:text-white flex items-center gap-1.5">
                <span>Estrellas de {child.nombre}</span>
                <span className="text-amber-500">⭐</span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Gestionar saldo, penalidades, bonos y premios
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Balance Bar */}
        <div className="p-4 bg-amber-500/10 dark:bg-amber-950/30 border-b border-amber-200/50 dark:border-amber-900/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-500 text-white rounded-xl shadow-xs">
              <Star className="w-5 h-5 fill-white" />
            </div>
            <div>
              <span className="text-xs text-amber-800 dark:text-amber-300 font-semibold block">
                Saldo Disponible
              </span>
              <span className="text-2xl font-black text-gray-900 dark:text-white">
                {summary.saldoActual} ⭐
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-right">
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Hoy</span>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                +{summary.ganadasHoy}
              </span>
            </div>
            <div className="h-6 w-px bg-amber-200 dark:bg-amber-800/50" />
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Semana</span>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                +{summary.ganadasSemana}
              </span>
            </div>
            <div className="h-6 w-px bg-amber-200 dark:bg-amber-800/50" />
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Mes</span>
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                +{summary.ganadasMes}
              </span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="grid grid-cols-4 border-b border-gray-100 dark:border-gray-800 text-xs font-semibold bg-gray-50/50 dark:bg-gray-900/50 p-1 gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('penalidad')
              setFeedback(null)
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'penalidad'
                ? 'bg-white dark:bg-gray-800 text-red-600 dark:text-red-400 shadow-2xs font-bold'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <MinusCircle className="w-3.5 h-3.5" />
            <span>Penalidad</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('bono')
              setFeedback(null)
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'bono'
                ? 'bg-white dark:bg-gray-800 text-emerald-600 dark:text-emerald-400 shadow-2xs font-bold'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Bono</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('reinicio')
              setFeedback(null)
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'reinicio'
                ? 'bg-white dark:bg-gray-800 text-amber-600 dark:text-amber-400 shadow-2xs font-bold'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Canje / Reinicio</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('historial')
              setFeedback(null)
            }}
            className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'historial'
                ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-2xs font-bold'
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Historial</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {activeTab === 'penalidad' && (
            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div className="p-3 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-100 dark:border-red-900/40 text-xs text-red-700 dark:text-red-300 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <MinusCircle className="w-3.5 h-3.5" /> Aplicar penalidad de estrellas
                </p>
                <p className="text-[11px] opacity-90">
                  Resta estrellas del contador del hijo por conductas o faltas acordadas.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Cantidad de estrellas a descontar:
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 5, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCantidad(num)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                        cantidad === num
                          ? 'bg-red-600 text-white border-red-600 shadow-xs'
                          : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-red-300'
                      }`}
                    >
                      -{num} ⭐
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label="Motivo de la penalidad *"
                placeholder="Ej. Desobedecer al apagar la tele, no recoger juguetes..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                required
              />

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-bold gap-2"
              >
                <MinusCircle className="w-4 h-4" />
                {isSubmitting ? 'Aplicando...' : `Descontar -${cantidad} ⭐`}
              </Button>
            </form>
          )}

          {activeTab === 'bono' && (
            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/40 text-xs text-emerald-700 dark:text-emerald-300 space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <PlusCircle className="w-3.5 h-3.5" /> Bonificación de estrellas
                </p>
                <p className="text-[11px] opacity-90">
                  Otorga estrellas sorpresa por excelente actitud, esfuerzo o iniciativa.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                  Cantidad de estrellas a bonificar:
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 5, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCantidad(num)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                        cantidad === num
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-emerald-300'
                      }`}
                    >
                      +{num} ⭐
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label="Motivo del bono *"
                placeholder="Ej. Ayudó a su hermano con la tarea, excelente actitud..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                required
              />

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                {isSubmitting ? 'Otorgando...' : `Bonificar +${cantidad} ⭐`}
              </Button>
            </form>
          )}

          {activeTab === 'reinicio' && (
            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
                <p className="font-bold flex items-center gap-1.5 text-amber-900 dark:text-amber-100">
                  <Gift className="w-4 h-4 text-amber-600" /> Reinicio por Canje de Premio
                </p>
                <p className="text-[11px] leading-relaxed">
                  Cuando tu hijo alcanza su meta y recibe su premio acordado (ej. salida al cine, juguete, paseo), puedes reiniciar el saldo a <strong>0 estrellas</strong> para comenzar un nuevo ciclo.
                </p>
                <div className="pt-1 font-bold text-amber-700 dark:text-amber-300">
                  Saldo actual a reiniciar: {summary.saldoActual} ⭐
                </div>
              </div>

              <Input
                label="Premio o meta canjeada (opcional)"
                placeholder="Ej. Salida al cine, Tarde de videojuegos, Juguete..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />

              <Button
                type="submit"
                disabled={isSubmitting || summary.saldoActual <= 0}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                {isSubmitting
                  ? 'Reiniciando...'
                  : summary.saldoActual <= 0
                  ? 'El saldo ya es 0 ⭐'
                  : `Canjear Premio y Reiniciar Contador a 0 ⭐`}
              </Button>
            </form>
          )}

          {activeTab === 'historial' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pb-1 border-b border-gray-100 dark:border-gray-800">
                <span>Movimiento</span>
                <span>Puntos / Fecha</span>
              </div>

              {userTxs.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">
                  No hay transacciones de estrellas registradas aún.
                </p>
              ) : (
                <div className="space-y-2">
                  {userTxs.map((tx) => {
                    const isPositive = tx.cantidad > 0
                    const isReset = tx.tipo === 'reinicio_canje'
                    return (
                      <div
                        key={tx.id}
                        className="p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/30 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 dark:text-white truncate">
                            {tx.motivo}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {tx.fecha} · {formatTimeOnly(tx.createdAt)}
                          </p>
                        </div>

                        <span
                          className={`font-black text-sm shrink-0 px-2 py-0.5 rounded-lg ${
                            isReset
                              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300'
                              : isPositive
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                              : 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {isPositive ? `+${tx.cantidad}` : tx.cantidad} ⭐
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-gray-100 dark:border-gray-800 flex justify-end bg-gray-50/40 dark:bg-gray-900/40">
          <Button variant="outline" onClick={onClose} size="sm">
            Cerrar
          </Button>
        </div>
      </Card>
    </div>
  )
}
