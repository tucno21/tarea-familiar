import type { FC } from 'react'
import { Card, Button } from '@/components/ui'
import {
  CloudOff,
  WifiOff,
  RefreshCw,
  CloudUpload,
  AlertCircle,
  CloudCheck,
  X,
  Info,
} from 'lucide-react'

interface SyncHelpModalProps {
  isOpen: boolean
  onClose: () => void
}

export const SYNC_STATES_GUIDE = [
  {
    state: 'Modo Local',
    icon: CloudOff,
    badgeColor: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-700',
    title: 'Sin Conectar (Modo Local)',
    desc: 'No se ha configurado la URL de Google Sheets. La app funciona 100% en este dispositivo pero no envía datos a la nube.',
    actionText: 'El Coach puede ingresar a Ajustes y pegar la URL de su Google Apps Script.',
  },
  {
    state: 'Sin Conexión',
    icon: WifiOff,
    badgeColor: 'bg-gray-100 dark:bg-gray-800 text-gray-500 border-gray-300 dark:border-gray-700',
    title: 'Sin Internet (Offline)',
    desc: 'Tu teléfono o computadora perdió la conexión a internet.',
    actionText: 'Puedes seguir usando la app normalmente; los datos y fotos se guardan en el dispositivo y se subirán al reconectarte.',
  },
  {
    state: 'Sincronizando',
    icon: RefreshCw,
    iconSpin: true,
    badgeColor: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 border-blue-200 dark:border-blue-800',
    title: 'Sincronización en Progreso',
    desc: 'La app está comunicándose con Google Sheets para enviar fotos o descargar nuevas tareas.',
    actionText: 'Espera unos segundos a que termine el proceso.',
  },
  {
    state: 'Pendientes',
    icon: CloudUpload,
    badgeColor: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    title: 'Cambios Pendientes por Subir',
    desc: 'Tienes tareas, revisiones o fotos guardadas localmente esperando enviarse a Google Sheets.',
    actionText: 'Haz clic en el botón para forzar la subida inmediata de los datos pendientes.',
  },
  {
    state: 'Error Sync',
    icon: AlertCircle,
    badgeColor: 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800',
    title: 'Error de Sincronización',
    desc: 'Google Sheets o Google Apps Script rechazó la conexión o hubo un corte de red durante la subida.',
    actionText: 'Toca el botón para reintentar la conexión o revisa la URL en Ajustes.',
  },
  {
    state: 'Al Día',
    icon: CloudCheck,
    badgeColor: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    title: 'Todo Sincronizado y Al Día',
    desc: 'Todos los datos locales coinciden perfectamente con tu Google Sheets en la nube.',
    actionText: 'Toca el botón para comprobar si otros familiares subieron actividades recientes.',
  },
] as const

export const SyncHelpModal: FC<SyncHelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <Card className="w-full max-w-lg p-5 sm:p-6 shadow-2xl border-gray-200 dark:border-gray-800 space-y-4 max-h-[92vh] overflow-y-auto bg-white dark:bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-xs">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                Estados de Sincronización
              </h2>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                Guía interactiva de iconos y conexión a Google Sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* States List */}
        <div className="space-y-3">
          {SYNC_STATES_GUIDE.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.state}
                className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 flex items-start gap-3"
              >
                {/* Badge Icon */}
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs ${item.badgeColor}`}
                >
                  <Icon className={`w-4.5 h-4.5 ${'iconSpin' in item && item.iconSpin ? 'animate-spin' : ''}`} />
                </div>

                {/* Content */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white">
                      {item.title}
                    </h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${item.badgeColor}`}>
                      {item.state}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-snug">
                    {item.desc}
                  </p>
                  <p className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                    👉 {item.actionText}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-gray-100 dark:border-gray-800">
          <Button type="button" size="sm" onClick={onClose} className="text-xs font-semibold">
            Entendido
          </Button>
        </div>
      </Card>
    </div>
  )
}

export default SyncHelpModal
