import { useState, useEffect, type FC, type FormEvent } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { Card, Button, Input } from '@/components/ui'
import { ShieldCheck, User as UserIcon, Lock, Sparkles, ArrowRight } from 'lucide-react'
import { useAuthStore } from '@/features/auth'
import type { UserRole } from '@/types'

export const LoginPage: FC = () => {
  const navigate = useNavigate()
  const { isAuthenticated, currentUser, loadUsers, loginByRoleAndPin } = useAuthStore()

  const [role, setRole] = useState<UserRole>('hijo')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  // If already logged in, redirect to home/admin
  if (isAuthenticated && currentUser) {
    return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/'} replace />
  }

  const handleRoleChange = (newRole: UserRole) => {
    setRole(newRole)
    setPin('')
    setError('')
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!pin.trim()) {
      setError('Por favor ingresa tu PIN')
      return
    }

    setIsSubmitting(true)
    setError('')

    const result = await loginByRoleAndPin(role, pin.trim())
    setIsSubmitting(false)

    if (result.success && result.user) {
      if (result.user.role === 'admin') {
        navigate('/admin', { replace: true })
      } else {
        navigate('/', { replace: true })
      }
    } else {
      setError(result.error || 'PIN incorrecto')
      setPin('')
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-xl shadow-blue-500/20">
            <Sparkles className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Tareas Familia</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Accede a tu cuenta familiar con tu PIN
            </p>
          </div>
        </div>

        {/* Login Form Card */}
        <Card className="p-6 shadow-xl border-gray-200/80 dark:border-gray-800 space-y-6">
          {/* Role Selector Buttons */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Tipo de Acceso
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleRoleChange('hijo')}
                className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${
                  role === 'hijo'
                    ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-semibold shadow-xs'
                    : 'border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-700'
                }`}
              >
                <UserIcon className="w-6 h-6" />
                <span className="text-sm">Hijo</span>
              </button>

              <button
                type="button"
                onClick={() => handleRoleChange('admin')}
                className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${
                  role === 'admin'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold shadow-xs'
                    : 'border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-700'
                }`}
              >
                <ShieldCheck className="w-6 h-6" />
                <span className="text-sm">Padre (Admin)</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Input
                id="pin"
                type="password"
                inputMode="numeric"
                label={role === 'hijo' ? 'PIN personal de Hijo' : 'PIN de Administrador (Papá)'}
                placeholder="Ingresa tu PIN numérico"
                maxLength={8}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, ''))
                  setError('')
                }}
                autoFocus
                className="text-lg tracking-widest text-center"
              />
              <p className="text-xs text-gray-400 text-center">
                {role === 'hijo'
                  ? 'El sistema detectará automáticamente quién eres con tu PIN personal'
                  : 'PIN administrativo de control total'}
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-xs rounded-xl border border-red-200 dark:border-red-900 text-center">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting || !pin}
              className={`w-full py-3 text-base gap-2 ${
                role === 'hijo'
                  ? 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500'
                  : 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
              }`}
            >
              <Lock className="w-4 h-4" />
              {isSubmitting ? 'Identificando usuario...' : 'Ingresar'}
              <ArrowRight className="w-4 h-4 ml-auto" />
            </Button>
          </form>

          <div className="pt-2 border-t border-gray-100 dark:border-gray-800 text-center">
            <p className="text-[11px] text-gray-400">
              💡 PINs iniciales de prueba: <strong>1111</strong> (Hijo) · <strong>1234</strong> (Padre)
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
