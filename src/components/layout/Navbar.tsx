import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, Moon, Sun, LogOut } from 'lucide-react'
import { useAuthStore } from '@/features/auth'

export const Navbar: FC = () => {
  const [isDark, setIsDark] = useState(false)
  const { currentUser, logout } = useAuthStore()
  const navigate = useNavigate()

  const toggleDarkMode = () => {
    setIsDark(!isDark)
    document.documentElement.classList.toggle('dark')
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 w-full border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md">
      <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-blue-600 dark:text-blue-400">
          <CheckCircle className="w-5 h-5" />
          <span className="text-gray-900 dark:text-white font-bold">Tareas Familia</span>
        </div>

        <div className="flex items-center gap-2">
          {currentUser && (
            <div className="text-xs px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-full text-gray-700 dark:text-gray-300 font-medium">
              {currentUser.nombre} ({currentUser.role === 'admin' ? 'Papá' : 'Hijo'})
            </div>
          )}

          <button
            onClick={toggleDarkMode}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 dark:text-gray-400 transition-colors"
            aria-label="Alternar modo oscuro"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {currentUser && (
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
