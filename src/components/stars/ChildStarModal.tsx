import { type FC } from 'react'
import { Card, Button } from '@/components/ui'
import { X, Star, Sparkles, History } from 'lucide-react'
import type { ChildStarSummary, StarTransaction } from '@/types'
import { formatTimeOnly } from '@/lib/utils'

interface ChildStarModalProps {
  isOpen: boolean
  onClose: () => void
  summary: ChildStarSummary
  transactions: StarTransaction[]
  childName: string
}

export const ChildStarModal: FC<ChildStarModalProps> = ({
  isOpen,
  onClose,
  summary,
  transactions,
  childName,
}) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <Card className="w-full max-w-md overflow-hidden border-gray-200 dark:border-gray-800 shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-xs">
              <Star className="w-6 h-6 fill-white" />
            </div>
            <div>
              <h2 className="font-bold text-base text-gray-900 dark:text-white">
                Mis Estrellas ⭐
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                ¡Hola {childName}! Mira tus logros y ganancias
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

        {/* Big Balance Banner */}
        <div className="p-5 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border-b border-amber-200/50 dark:border-amber-900/40 text-center space-y-2">
          <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            Saldo de Estrellas Disponibles
          </span>
          <div className="flex items-center justify-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-500 animate-pulse" />
            <span className="text-4xl font-black text-gray-900 dark:text-white tracking-tight">
              {summary.saldoActual}
            </span>
            <span className="text-3xl">⭐</span>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            {summary.saldoActual > 0
              ? '¡Sigue cumpliendo tus tareas para alcanzar tu meta y ganar tu premio!'
              : 'Completa tus tareas de hoy para ganar tus primeras estrellas.'}
          </p>
        </div>

        {/* Metric Triplet (Hoy, Semana, Mes) */}
        <div className="grid grid-cols-3 p-3 bg-gray-50 dark:bg-gray-900/60 border-b border-gray-100 dark:border-gray-800 gap-2 text-center">
          <div className="p-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700/60">
            <span className="text-[10px] font-semibold text-gray-400 block">Hoy</span>
            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
              +{summary.ganadasHoy} ⭐
            </span>
          </div>

          <div className="p-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700/60">
            <span className="text-[10px] font-semibold text-gray-400 block">Esta Semana</span>
            <span className="text-sm font-black text-blue-600 dark:text-blue-400">
              +{summary.ganadasSemana} ⭐
            </span>
          </div>

          <div className="p-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700/60">
            <span className="text-[10px] font-semibold text-gray-400 block">Este Mes</span>
            <span className="text-sm font-black text-amber-600 dark:text-amber-400">
              +{summary.ganadasMes} ⭐
            </span>
          </div>
        </div>

        {/* History Ledger List */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          <div className="flex items-center justify-between text-xs font-bold text-gray-700 dark:text-gray-300">
            <span className="flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-blue-500" />
              <span>Historial de Ganancias y Canjes</span>
            </span>
            <span className="text-[10px] font-normal text-gray-400">
              Total histórico: {summary.totalHistorico} ⭐
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-6">
              Aún no tienes movimientos registrados.
            </p>
          ) : (
            <div className="space-y-2">
              {transactions.map((tx) => {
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
                      className={`font-black text-xs shrink-0 px-2 py-0.5 rounded-lg ${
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

        {/* Footer */}
        <div className="p-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-900/40 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Entendido
          </Button>
        </div>
      </Card>
    </div>
  )
}
