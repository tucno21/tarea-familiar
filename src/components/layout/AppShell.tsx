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
  const { currentUser, logout } = useAuthStore()
  const { isSyncing, pendingCount, isOnline, setOnline, syncNow, updatePendingCount } =
    useSyncStore()
  const { addToast } = useToast()

  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    // Initial sync count check and auto-sync on mount
    updatePendingCount()
    if (navigator.onLine) {
      syncNow()
    }

    const handleOnline = () => {
      setOnline(true)
      addToast('Conexión reestablecida. Sincronizando datos...', 'info')
    }

    const handleOffline = () => {
      setOnline(false)
      addToast('Modo offline activo. Los cambios se guardan localmente.', 'info')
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
      <header className="sticky top-0 z-30 w-full border-b border-gray-200 dark:border-gray-800 bg-white/85 dark:bg-gray-900/85 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          {/* Logo & Desktop Nav */}
          <div className="flex items-center gap-3">
            <Link
              to={isAdmin ? '/admin' : '/hoy'}
              className="flex items-center gap-2 font-semibold text-blue-600 dark:text-blue-400 shrink-0"
            >
              <CheckCircle className="w-5 h-5" />
              <span className="text-gray-900 dark:text-white font-bold text-sm sm:text-base">
                Tareas Familia
              </span>
            </Link>

            {/* Desktop Navigation Links for Admin */}
            {isAdmin && (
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
                        'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                      )}
                    >
                      {item.label}
                    </Link>
                  )
                })}
              </nav>
            )}
          </div>

          {/* Right Header Actions & Sync Status */}
          <div className="flex items-center gap-2">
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
                'flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all active:scale-95',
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
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
              ) : !isOnline ? (
                <WifiOff className="w-3.5 h-3.5 text-gray-400" />
              ) : pendingCount > 0 ? (
                <CloudUpload className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <CloudCheck className="w-3.5 h-3.5 text-emerald-500" />
              )}

              <span className="hidden sm:inline font-medium">
                {isSyncing
                  ? 'Sincronizando...'
                  : !isOnline
                  ? 'Offline'
                  : pendingCount > 0
                  ? `${pendingCount} pendiente(s)`
                  : 'Sincronizado'}
              </span>
            </button>

            {/* Current user badge */}
            {currentUser && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-full text-gray-700 dark:text-gray-300 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{currentUser.nombre}</span>
              </div>
            )}

            {/* Dark mode button */}
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400 transition-colors"
              title="Alternar tema oscuro"
              aria-label="Alternar tema oscuro"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-lg transition-colors"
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
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 pb-24">
        <Suspense
          fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-xs text-gray-400">Cargando...</p>
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      {/* Bottom Navigation for Mobile (Role Specific) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 dark:border-gray-800 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md pb-safe">
        <div className="max-w-4xl mx-auto flex items-center justify-around h-16 px-2">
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
                  'flex flex-col items-center justify-center w-full py-1 text-xs font-medium transition-colors',
                  isActive
                    ? 'text-blue-600 dark:text-blue-400 font-semibold'
                    : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
                )}
              >
                <Icon className="w-5 h-5 mb-1" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}

export default AppShell
