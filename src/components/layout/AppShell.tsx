import { useState, useEffect, useCallback, Suspense, type FC } from 'react'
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
  CloudOff,
  AlertCircle,
  HelpCircle,
  Menu,
  X,
  Shield,
  Eye,
} from 'lucide-react'
import { useAuthStore } from '@/features/auth'
import { useSyncStore } from '@/features/sync'
import { useAdminStore } from '@/features/admin'
import { ToastContainer, InstallPrompt, useToast } from '@/components/ui'
import { SyncHelpModal } from '@/components/sync/SyncHelpModal'
import { cn } from '@/lib/utils'

export const AppShell: FC = () => {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('family_tasks_theme')
    if (saved) return saved === 'dark'
    return document.documentElement.classList.contains('dark')
  })

  // Side Drawer Open State
  const [isSideMenuOpen, setIsSideMenuOpen] = useState(false)
  const [isSyncHelpOpen, setIsSyncHelpOpen] = useState(false)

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

  const isSyncing = useSyncStore((s) => s.isSyncing)
  const pendingCount = useSyncStore((s) => s.pendingCount)
  const isOnline = useSyncStore((s) => s.isOnline)
  const hasScriptUrl = useSyncStore((s) => s.hasScriptUrl)
  const checkScriptUrl = useSyncStore((s) => s.checkScriptUrl)
  const syncError = useSyncStore((s) => s.syncError)
  const setOnline = useSyncStore((s) => s.setOnline)
  const syncNow = useSyncStore((s) => s.syncNow)
  const updatePendingCount = useSyncStore((s) => s.updatePendingCount)

  const pendingCompletions = useAdminStore((s) => s.pendingCompletions)
  const loadPendingCompletions = useAdminStore((s) => s.loadPendingCompletions)

  const { addToast } = useToast()
  const location = useLocation()
  const navigate = useNavigate()

  const isAdmin = currentUser?.role === 'admin'

  // Close side menu on route change & verify script url
  useEffect(() => {
    setIsSideMenuOpen(false)
    checkScriptUrl()
  }, [location.pathname, checkScriptUrl])

  // Close side menu on ESC key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSideMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    checkScriptUrl()
    updatePendingCount()
    if (isAdmin) {
      loadPendingCompletions()
    }
    if (navigator.onLine) {
      syncNow()
    }

    const handleOnline = () => {
      setOnline(true)
      addToast('Conexión restablecida. Sincronizando...', 'info')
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
  }, [setOnline, syncNow, updatePendingCount, addToast, isAdmin, loadPendingCompletions, checkScriptUrl])

  const handleManualSync = useCallback(async () => {
    if (isSyncing) return

    if (!hasScriptUrl) {
      if (isAdmin) {
        addToast('Configura la URL de Google Apps Script en Ajustes para sincronizar.', 'info')
        navigate('/admin/configuracion')
      } else {
        addToast('Operando en modo local (sin URL de Google Sheets).', 'info')
      }
      return
    }

    if (!isOnline) {
      addToast('Sin conexión a internet. Los datos están guardados en tu dispositivo.', 'info')
      return
    }

    const result = await syncNow()
    if (result.success) {
      addToast('Sincronización completada con éxito', 'success')
    } else {
      addToast(result.message || 'Error al sincronizar con Google Sheets', 'error')
    }
  }, [isSyncing, hasScriptUrl, isAdmin, isOnline, navigate, syncNow, addToast])

  // Compute exact visual synchronization state
  let syncBadge = {
    icon: CloudCheck,
    label: 'Al Día',
    colorClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    iconSpin: false,
    tooltip: 'Todo sincronizado. Toca para actualizar.',
    showCount: 0,
  }

  if (!hasScriptUrl) {
    syncBadge = {
      icon: CloudOff,
      label: 'Modo Local',
      colorClass: 'bg-gray-100 dark:bg-gray-800 text-gray-500 border-gray-300 dark:border-gray-700',
      iconSpin: false,
      tooltip: isAdmin
        ? 'Sin conectar a Google Sheets. Toca para configurar la URL.'
        : 'Operando en modo local del dispositivo.',
      showCount: 0,
    }
  } else if (!isOnline) {
    syncBadge = {
      icon: WifiOff,
      label: 'Sin Conexión',
      colorClass: 'bg-gray-100 dark:bg-gray-800 text-gray-500 border-gray-300 dark:border-gray-700',
      iconSpin: false,
      tooltip: 'Sin internet. Los datos se guardan en el dispositivo y se subirán al reconectarte.',
      showCount: pendingCount,
    }
  } else if (isSyncing) {
    syncBadge = {
      icon: RefreshCw,
      label: 'Sincronizando',
      colorClass: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 border-blue-200 dark:border-blue-800',
      iconSpin: true,
      tooltip: 'Sincronizando con Google Sheets...',
      showCount: 0,
    }
  } else if (syncError) {
    syncBadge = {
      icon: AlertCircle,
      label: 'Reintentar Sync',
      colorClass: 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 animate-pulse',
      iconSpin: false,
      tooltip: `Error al sincronizar (${syncError}). Toca para reintentar.`,
      showCount: pendingCount,
    }
  } else if (pendingCount > 0) {
    syncBadge = {
      icon: CloudUpload,
      label: `${pendingCount} pend.`,
      colorClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      iconSpin: false,
      tooltip: `${pendingCount} cambio(s) pendientes por subir. Toca para sincronizar.`,
      showCount: pendingCount,
    }
  }

  const toggleDarkMode = useCallback(() => {
    setIsDark((prev) => !prev)
  }, [])

  const handleLogout = useCallback(() => {
    setIsSideMenuOpen(false)
    logout()
    navigate('/login', { replace: true })
  }, [logout, navigate])

  const pendingReviewCount = pendingCompletions.length

  // ALL Admin Navigation Items (used in the Left Side Drawer)
  const fullAdminNavItems = [
    { label: 'Actividades de Hoy', href: '/admin', icon: Eye, badge: null },
    { label: 'Panel de Control', href: '/admin/dashboard', icon: LayoutDashboard, badge: null },
    {
      label: 'Revisión de Fotos',
      href: '/admin/revision',
      icon: Camera,
      badge: pendingReviewCount > 0 ? `${pendingReviewCount}` : null,
      badgeColor: 'bg-amber-500 text-white',
    },
    { label: 'Gestión de Tareas', href: '/admin/tareas', icon: CheckSquare, badge: null },
    { label: 'Familia e Hijos', href: '/admin/usuarios', icon: Users, badge: null },
    { label: 'Historial Global', href: '/admin/historial', icon: History, badge: null },
    { label: 'Configuración y PWA', href: '/admin/configuracion', icon: Settings, badge: null },
  ]

  // BOTTOM NAVIGATION (Exactly 3 items for Admin: Hoy, Revisión, Historial)
  const adminBottomNavItems = [
    { label: 'Hoy', href: '/admin', icon: Eye, badge: null },
    {
      label: 'Revisión',
      href: '/admin/revision',
      icon: Camera,
      badge: pendingReviewCount > 0 ? `${pendingReviewCount}` : null,
    },
    { label: 'Historial', href: '/admin/historial', icon: History, badge: null },
  ]

  // BOTTOM NAVIGATION for Hijo (2 items: Hoy, Historial)
  const hijoBottomNavItems = [
    { label: 'Hoy', href: '/hoy', icon: Calendar, badge: null },
    { label: 'Historial', href: '/historial', icon: History, badge: null },
  ]

  const bottomNavItems = isAdmin ? adminBottomNavItems : hijoBottomNavItems

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors">
      {/* Toast Notifications */}
      <ToastContainer />

      {/* PWA Install Prompt Banner */}
      <InstallPrompt />

      {/* 1. TOP HEADER */}
      <header className="sticky top-0 z-30 w-full border-b border-gray-200/70 dark:border-gray-800/70 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-4 h-13 sm:h-14 flex items-center justify-between gap-2">
          {/* Left: Hamburger Button (for side menu) + Logo */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Hamburger Button for Admin */}
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setIsSideMenuOpen(true)}
                className="p-2 -ml-1.5 rounded-xl text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800/80 active:scale-95 transition-all"
                title="Abrir menú lateral"
                aria-label="Abrir menú lateral"
              >
                <Menu className="w-5 h-5" />
              </button>
            ) : null}

            <Link
              to={isAdmin ? '/admin' : '/hoy'}
              className="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400 shrink-0 text-sm sm:text-base tracking-tight"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
                <CheckCircle className="w-4 h-4" />
              </div>
              <span className="text-gray-900 dark:text-white font-bold tracking-tight text-base sm:text-lg">
                Tasks
              </span>
            </Link>
          </div>

          {/* Right Header Actions & Sync Status */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Sync Status Button with 6 Smart States */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                title={syncBadge.tooltip}
                className={cn(
                  'flex items-center gap-1.5 text-[11px] sm:text-xs p-1.5 sm:px-2.5 sm:py-1 rounded-full border transition-all active:scale-95 font-semibold shadow-2xs',
                  syncBadge.colorClass
                )}
              >
                <syncBadge.icon
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    syncBadge.iconSpin && 'animate-spin'
                  )}
                />

                <span className="hidden sm:inline">{syncBadge.label}</span>
              </button>

              {/* Quick Info / Legend Trigger Modal */}
              <button
                type="button"
                onClick={() => setIsSyncHelpOpen(true)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800/80 transition-colors"
                title="Ver guía de iconos de sincronización"
                aria-label="Ayuda de sincronización"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Current user pill */}
            {currentUser ? (
              <div className="flex items-center gap-1.5 text-xs px-2 sm:px-2.5 py-1 bg-gray-100 dark:bg-gray-800/80 rounded-full text-gray-700 dark:text-gray-300 font-semibold">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: currentUser.avatarColor || '#10b981' }}
                />
                <span className="truncate max-w-[80px] sm:max-w-none">{currentUser.nombre}</span>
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

            {/* Logout button (for Hijo or quick logout) */}
            {!isAdmin ? (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl transition-colors"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* 2. LEFT SIDE DRAWER (Menu Lateral para Admin) */}
      {isAdmin ? (
        <>
          {/* Backdrop Overlay */}
          <div
            className={cn(
              'fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity duration-200',
              isSideMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            )}
            onClick={() => setIsSideMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Slide-over Drawer Panel */}
          <aside
            className={cn(
              'fixed top-0 bottom-0 left-0 z-50 w-72 sm:w-80 bg-white dark:bg-gray-900 shadow-2xl border-r border-gray-200/80 dark:border-gray-800/80 flex flex-col justify-between transition-transform duration-200 ease-out transform',
              isSideMenuOpen ? 'translate-x-0' : '-translate-x-full'
            )}
            aria-label="Menú principal de administración"
          >
            {/* Drawer Top Header */}
            <div>
              <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-bold text-sm text-gray-900 dark:text-white leading-tight">
                      Tasks
                    </h2>
                    <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      Panel de Administración
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSideMenuOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  title="Cerrar menú"
                  aria-label="Cerrar menú"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Papá Profile Section in Drawer */}
              {currentUser ? (
                <div className="p-3.5 mx-3 my-3 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shadow-xs shrink-0"
                    style={{ backgroundColor: currentUser.avatarColor || '#3b82f6' }}
                  >
                    {currentUser.nombre.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                        {currentUser.nombre}
                      </span>
                      <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    </div>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400 block truncate">
                      @{currentUser.username} (Coach)
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Navigation Links List */}
              <nav className="px-3 py-1 space-y-1">
                <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                  Navegación
                </span>

                {fullAdminNavItems.map((item) => {
                  const Icon = item.icon
                  const isActive =
                    item.href === '/admin'
                      ? location.pathname === '/admin'
                      : location.pathname.startsWith(item.href)

                  return (
                    <Link
                      key={item.href}
                      to={item.href}
                      className={cn(
                        'flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all active:scale-[0.98]',
                        isActive
                          ? 'bg-blue-600 text-white shadow-xs font-bold'
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800/70'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Icon
                          className={cn(
                            'w-4.5 h-4.5 shrink-0',
                            isActive ? 'text-white' : 'text-gray-500 dark:text-gray-400'
                          )}
                        />
                        <span>{item.label}</span>
                      </div>

                      {item.badge ? (
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-bold',
                            isActive
                              ? 'bg-white text-blue-700'
                              : item.badgeColor || 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300'
                          )}
                        >
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  )
                })}
              </nav>
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-3 border-t border-gray-100 dark:border-gray-800 space-y-2">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800/70 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  {isDark ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-gray-600" />
                  )}
                  <span>Tema {isDark ? 'Oscuro' : 'Claro'}</span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-500">
                  {isDark ? 'Activo' : 'Inactivo'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 bg-red-50/80 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors active:scale-[0.98]"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </aside>
        </>
      ) : null}

      {/* 3. MAIN CONTENT AREA */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-3.5 sm:p-5 pb-28 sm:pb-30">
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

      {/* 4. BOTTOM NAVIGATION (Docked on Mobile/Desktop with 3 items for Admin and 2 for Hijo) */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200/80 dark:border-gray-800/80 bg-white/95 dark:bg-gray-950/95 backdrop-blur-lg pb-safe">
        <div className="max-w-md mx-auto flex items-center justify-around h-14 sm:h-15 px-2">
          {bottomNavItems.map((item) => {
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
                  'relative flex flex-col items-center justify-center flex-1 py-1 rounded-xl transition-all duration-150 active:scale-95',
                  isActive
                    ? 'text-blue-600 dark:text-blue-400 font-bold'
                    : 'text-gray-400 hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-300 font-medium'
                )}
              >
                <div
                  className={cn(
                    'relative p-1 rounded-lg transition-all',
                    isActive ? 'bg-blue-50 dark:bg-blue-950/70' : 'bg-transparent'
                  )}
                >
                  <Icon className="w-5 h-5" />
                  {item.badge ? (
                    <span className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-xs">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="text-[11px] leading-tight mt-0.5 tracking-tight font-medium">
                  {item.label}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Sync Help and States Legend Modal */}
      <SyncHelpModal
        isOpen={isSyncHelpOpen}
        onClose={() => setIsSyncHelpOpen(false)}
      />
    </div>
  )
}

export default AppShell
