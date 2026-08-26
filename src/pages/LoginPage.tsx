import { useState, useEffect, type FC, type FormEvent } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { Card, Button, Input } from '@/components/ui'
import { CheckCircle2, LogIn, AlertCircle, Sun, Moon } from 'lucide-react'
import { useAuthStore } from '@/features/auth'

export const LoginPage: FC = () => {
  const navigate = useNavigate()
  const { isAuthenticated, currentUser, login } = useAuthStore()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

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

  const toggleDarkMode = () => {
    setIsDark((prev) => !prev)
  }

  // Redirect if already logged in
  if (isAuthenticated && currentUser) {
    return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/hoy'} replace />
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password.trim()) {
      setError('Por favor completa todos los campos')
      return
    }

    setIsSubmitting(true)
    setError('')

    const result = await login(username, password)
    setIsSubmitting(false)

    if (result.success && result.user) {
      if (result.user.role === 'admin') {
        navigate('/admin', { replace: true })
      } else {
        navigate('/hoy', { replace: true })
      }
    } else {
      setError(result.error || 'Credenciales incorrectas')
    }
  }

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors">
      {/* Top-Right Theme Toggle */}
      <div className="absolute top-4 right-4">
        <button
          onClick={toggleDarkMode}
          className="p-2.5 rounded-xl text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 dark:text-gray-400 transition-colors"
          title="Alternar tema oscuro"
          aria-label="Alternar tema oscuro"
        >
          {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-gray-600" />}
        </button>
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-blue-600 text-white shadow-xl shadow-blue-500/20">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tareas Familia</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Ingresa tus credenciales para continuar
            </p>
          </div>
        </div>

        {/* Login Form Card */}
        <Card className="p-6 shadow-xl border-gray-200/80 dark:border-gray-800 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <Input
                id="username"
                type="text"
                label="Usuario"
                placeholder="Ej. papa, hijo1"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  setError('')
                }}
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="space-y-1">
              <Input
                id="password"
                type="password"
                label="Contraseña"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setError('')
                }}
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-xs rounded-xl border border-red-200 dark:border-red-900">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 text-base gap-2 mt-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Iniciando sesión...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" /> Ingresar
                </>
              )}
            </Button>
          </form>

          {/* Quick Credential Hints */}
          <div className="pt-3 border-t border-gray-100 dark:border-gray-800 text-center space-y-1">
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              Credenciales iniciales de prueba:
            </p>
            <div className="flex justify-center gap-4 text-xs text-gray-400 dark:text-gray-500">
              <span className="cursor-pointer hover:text-blue-500" onClick={() => { setUsername('papa'); setPassword('admin123'); }}>
                👑 <strong>papa</strong> / admin123
              </span>
              <span className="cursor-pointer hover:text-emerald-500" onClick={() => { setUsername('hijo1'); setPassword('hijo123'); }}>
                👦 <strong>hijo1</strong> / hijo123
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}

export default LoginPage
