import { useState, useEffect, type FC } from 'react'
import { Card, Button } from '@/components/ui'
import { Download, X, Smartphone } from 'lucide-react'

// Define BeforeInstallPromptEvent interface
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

export const InstallPrompt: FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isDismissed, setIsDismissed] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)

  useEffect(() => {
    // Check if already running in standalone mode (installed PWA)
    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window.navigator as any).standalone === true
    ) {
      setIsInstalled(true)
      return
    }

    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    window.addEventListener('beforeinstallprompt', handler)

    window.addEventListener('appinstalled', () => {
      setIsInstalled(true)
      setDeferredPrompt(null)
    })

    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
    }
  }, [])

  const handleInstallClick = async () => {
    if (!deferredPrompt) return

    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice

    if (outcome === 'accepted') {
      setIsInstalled(true)
    }
    setDeferredPrompt(null)
  }

  if (!deferredPrompt || isDismissed || isInstalled) {
    return null
  }

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md animate-in slide-in-from-top-2 duration-200">
      <Card className="p-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xl border-none flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-xs leading-tight">Instalar Tareas Familia</p>
            <p className="text-[11px] text-blue-100 truncate">Accede más rápido y úsala sin conexión</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            onClick={handleInstallClick}
            className="bg-white text-blue-700 hover:bg-blue-50 text-xs py-1.5 px-3 font-bold border-none shadow-xs gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Instalar
          </Button>

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            className="p-1 text-white/80 hover:text-white rounded-md"
            aria-label="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </Card>
    </div>
  )
}

export default InstallPrompt
