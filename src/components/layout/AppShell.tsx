import { useState, useEffect, Suspense, type FC } from 'react'
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom'
import {
  CheckCircle,
  Moon,
  Sun,
  LogOut,
  Calendar,
  History,
  LayoutDashboard,
  CheckSquare,
  Users,
  Camera,
  Settings,
  RefreshCw,
  WifiOff,
  CloudCheck,
  CloudUpload,
} from 'lucide-react'
import { useAuthStore } from '@/features/auth'
import { useSyncStore } from '@/features/sync'
import { ToastContainer, InstallPrompt, useToast } from '@/components/ui'
import { cn } from '@/lib/utils'

export const AppShell: FC = () => {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('family_tasks_theme')
    if (saved) return saved === 'dark'
    return document.documentElement.classList.contains('dark')
  })

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('family_tasks_theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('family_tasks_theme', 'light')
    }
  }, [isDark])

  const currentUser = useAuthStore((s) => s.currentUser)
  const logout = useAuthStore((s) => s.logout)
  const { isSyncing, pendingCount, isOnline, setOnline, syncNow, updatePendingCount } =
    useSyncStore()
  const { addToast } = useToast()

  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    updatePendingCount()
    if (navigator.onLine) {
      syncNow()
    }

    const handleOnline = () => {
      setOnline(true)
      addToast('Conexión reestablecida. Sincronizando...', 'info')
    }

    const handleOffline = () => {
      setOnline(false)
      addToast('Modo offline activo. Datos guardados en el dispositivo.', 'info')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [setOnline, syncNow, updatePendingCount, addToast])

  const handleManualSync = async () => {
    if (isSyncing) return
    const result = await syncNow()
    if (result.success) {
      addToast('Sincronización completada con éxito', 'success')
    } else {
      addToast(result.message || 'Error al sincronizar', 'error')
    }
  }

  const toggleDarkMode = () => {
    setIsDark((prev) => !prev)
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const isAdmin = currentUser?.role === 'admin'

  // Navigation tabs for Hijo
  const hijoNavItems = [
    { label: 'Hoy', href: '/hoy', icon: Calendar },
    { label: 'Historial', href: '/historial', icon: History },
  ]

  // Navigation tabs for Admin
  const adminNavItems = [
    { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { label: 'Tareas', href: '/admin/tareas', icon: CheckSquare },
    { label: 'Familia', href: '/admin/usuarios', icon: Users },
    { label: 'Revisión', href: '/admin/revision', icon: Camera },
    { label: 'Historial', href: '/admin/historial', icon: History },
    { label: 'Ajustes', href: '/admin/configuracion', icon: Settings },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors">
      {/* Toast Notifications */}
      <ToastContainer />

      {/* PWA Install Prompt Banner */}
      <InstallPrompt />

      {/* Top Header */}
      <header className="sticky top-0 z-30 w-full border-b border-gray-200/70 dark:border-gray-800/70 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-4 h-13 sm:h-14 flex items-center justify-between gap-2">
          {/* Logo & Desktop Nav */}
          <div className="flex items-center gap-3">
            <Link
              to={isAdmin ? '/admin' : '/hoy'}
              className="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400 shrink-0 text-sm sm:text-base tracking-tight"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
                <CheckCircle className="w-4 h-4" />
              </div>
              <span className="text-gray-900 dark:text-white font-bold">
                Tareas Familia
              </span>
            </Link>

            {/* Desktop Navigation Links for Admin */}
            {isAdmin ? (
              <nav className="hidden md:flex items-center gap-1 ml-4">
                {adminNavItems.map((item) => {
                  const isActive =
                    item.href === '/admin'
                      ? location.pathname === '/admin'
                      : location.pathname.startsWith(item.href)
                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      className={cn(
                        'px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                          : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800/60'
                      )}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </nav>
            ) : null}
          </div>

          {/* Right Header Actions & Sync Status */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Sync & Connection Status Button */}
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              title={
                !isOnline
                  ? 'Sin conexión (Modo offline)'
                  : pendingCount > 0
                  ? `${pendingCount} cambio(s) pendientes. Toca para sincronizar.`
                  : 'Todo sincronizado. Toca para actualizar.'
              }
              className={cn(
                'flex items-center gap-1 text-[11px] sm:text-xs px-2 sm:px-2.5 py-1 rounded-full border transition-all active:scale-95 font-medium',
                !isOnline
                  ? 'bg-gray-100 dark:bg-gray-800 text-gray-500 border-gray-200 dark:border-gray-700'
                  : isSyncing
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 border-blue-200 dark:border-blue-800'
                  : pendingCount > 0
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              )}
            >
              {isSyncing ? (
                <RefreshCw className="w-3 h-3 animate-spin text-blue-600 dark:text-blue-400" />
              ) : !isOnline ? (
                <WifiOff className="w-3 h-3 text-gray-400" />
              ) : pendingCount > 0 ? (
                <CloudUpload className="w-3 h-3 text-amber-500" />
              ) : (
                <CloudCheck className="w-3 h-3 text-emerald-500" />
              )}

              <span className="hidden sm:inline">
                {isSyncing
                  ? 'Sincronizando'
                  : !isOnline
                  ? 'Offline'
                  : pendingCount > 0
                  ? `${pendingCount} pend.`
                  : 'Sincronizado'}
              </span>
            </button>

            {/* Current user badge */}
            {currentUser ? (
              <div className="hidden sm:flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-800/80 rounded-full text-gray-700 dark:text-gray-300 font-semibold">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: currentUser.avatarColor || '#10b981' }}
                />
                <span>{currentUser.nombre}</span>
              </div>
            ) : null}

            {/* Dark mode button */}
            <button
              onClick={toggleDarkMode}
              className="p-1.5 sm:p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800/70 dark:text-gray-400 transition-colors"
              title="Alternar tema oscuro"
              aria-label="Alternar tema oscuro"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl transition-colors"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3.5 sm:p-5 pb-24">
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center">
              <div className="w-7 h-7 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
              <p className="text-xs text-gray-400 font-medium">Cargando...</p>
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      {/* Bottom Navigation for Mobile (Docked, Sleek with Safe Area) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200/80 dark:border-gray-800/80 bg-white/95 dark:bg-gray-950/95 backdrop-blur-lg pb-safe">
        <div className="max-w-4xl mx-auto flex items-center justify-around h-14 sm:h-15 px-1 sm:px-2">
          {(isAdmin ? adminNavItems : hijoNavItems).map((item) => {
            const Icon = item.icon
            const isActive =
              item.href === '/admin' || item.href === '/hoy'
                ? location.pathname === item.href
                : location.pathname.startsWith(item.href)

            return (
              <Link
                key={item.href}
                to={item.href}
                className={cn(
                  'flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all duration-150 active:scale-95',
                  isActive
                    ? 'text-blue-600 dark:text-blue-400 font-bold'
                    : 'text-gray-400 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-300 font-medium'
                )}
              >
                <div
                  className={cn(
                    'p-1 rounded-lg transition-all',
                    isActive ? 'bg-blue-50 dark:bg-blue-950/70' : 'bg-transparent'
                  )}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <span className="text-[10px] sm:text-[11px] leading-tight mt-0.5 tracking-tight">
                  {item.label}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export default AppShell
