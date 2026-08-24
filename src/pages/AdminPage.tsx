import { useState, useEffect, type FC, type FormEvent } from 'react'
import { Card, Button, Input } from '@/components/ui'
import { Users, UserPlus, ShieldAlert, KeyRound, Edit2, Trash2, CheckCircle2, ShieldCheck, X } from 'lucide-react'
import { useAuthStore } from '@/features/auth'
import type { User } from '@/types'

export const AdminPage: FC = () => {
  const { availableUsers, loadUsers, addUser, updateUser, deleteUser } = useAuthStore()

  const [isAdding, setIsAdding] = useState(false)
  const [editingUserId, setEditingUserId] = useState<string | null>(null)
  
  // Form state
  const [formName, setFormName] = useState('')
  const [formPin, setFormPin] = useState('')
  const [formError, setFormError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const hijos = availableUsers.filter((u) => u.role === 'hijo')
  const admins = availableUsers.filter((u) => u.role === 'admin')

  const resetForm = () => {
    setFormName('')
    setFormPin('')
    setFormError('')
    setIsAdding(false)
    setEditingUserId(null)
  }

  const handleStartAdd = () => {
    resetForm()
    setIsAdding(true)
  }

  const handleStartEdit = (user: User) => {
    resetForm()
    setEditingUserId(user.id)
    setFormName(user.name)
    setFormPin(user.pin)
  }

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')

    if (!formName.trim()) {
      setFormError('El nombre es obligatorio')
      return
    }

    if (!formPin.trim() || formPin.length < 4) {
      setFormError('El PIN debe tener al menos 4 dígitos numéricos')
      return
    }

    // Check PIN uniqueness among users of same role
    const editingRole = editingUserId ? availableUsers.find(u => u.id === editingUserId)?.role || 'hijo' : 'hijo'
    const duplicatePin = availableUsers.find(
      (u) => u.id !== editingUserId && u.role === editingRole && u.pin === formPin.trim()
    )

    if (duplicatePin) {
      setFormError(`El PIN ya está en uso por "${duplicatePin.name}". Cada usuario debe tener un PIN único.`)
      return
    }

    try {
      if (editingUserId) {
        await updateUser(editingUserId, {
          name: formName.trim(),
          pin: formPin.trim(),
        })
        setSuccessMsg(`Usuario ${formName} actualizado correctamente`)
      } else {
        await addUser({
          name: formName.trim(),
          role: 'hijo',
          pin: formPin.trim(),
          color: '#10b981',
        })
        setSuccessMsg(`Hijo ${formName} agregado con éxito`)
      }
      resetForm()
      setTimeout(() => setSuccessMsg(''), 4000)
    } catch (err) {
      setFormError('Error al guardar el usuario')
      console.error(err)
    }
  }

  const handleDeleteUser = async (id: string, name: string) => {
    if (confirm(`¿Estás seguro de eliminar el acceso para "${name}"?`)) {
      await deleteUser(id)
      setSuccessMsg(`Usuario ${name} eliminado`)
      setTimeout(() => setSuccessMsg(''), 4000)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Panel de Administración</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Gestiona los accesos de tus hijos y supervisa el cumplimiento
          </p>
        </div>
        <Button onClick={handleStartAdd} className="gap-2 self-start">
          <UserPlus className="w-4 h-4" /> Agregar Hijo
        </Button>
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Modal / Card to Add or Edit User */}
      {(isAdding || editingUserId) && (
        <Card className="p-5 border-blue-200 dark:border-blue-900/60 bg-blue-50/30 dark:bg-blue-950/20 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-600" />
              {editingUserId ? 'Editar acceso de Usuario' : 'Crear nuevo acceso para Hijo'}
            </h3>
            <button
              onClick={resetForm}
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveUser} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                id="form-name"
                label="Nombre del hijo"
                placeholder="Ej. Lucas, Mateo, Sofia..."
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
              />

              <Input
                id="form-pin"
                type="text"
                maxLength={6}
                label="PIN numérico de acceso (4-6 dígitos)"
                placeholder="Ej. 1234, 5555..."
                value={formPin}
                onChange={(e) => setFormPin(e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>

            {formError && (
              <p className="text-xs text-red-500">{formError}</p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancelar
              </Button>
              <Button type="submit">
                {editingUserId ? 'Guardar Cambios' : 'Crear Perfil'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Children List Management */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-semibold text-gray-800 dark:text-gray-200">
              Perfiles de Hijos Configurados ({hijos.length})
            </h2>
          </div>
        </div>

        <div className="space-y-3">
          {hijos.length === 0 ? (
            <div className="py-6 text-center text-sm text-gray-500">
              No hay hijos configurados. Haz clic en "Agregar Hijo" arriba.
            </div>
          ) : (
            hijos.map((hijo) => (
              <div
                key={hijo.id}
                className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-gray-300 dark:hover:border-gray-700 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-sm">
                    {hijo.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-gray-900 dark:text-white">{hijo.name}</h4>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span>PIN asignado: <strong className="font-mono text-gray-700 dark:text-gray-300">{hijo.pin}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleStartEdit(hijo)}
                    title="Editar nombre o PIN"
                  >
                    <Edit2 className="w-4 h-4 text-gray-500" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeleteUser(hijo.id, hijo.name)}
                    className="text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title="Eliminar hijo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Admin Profile Details */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-3">
          <ShieldCheck className="w-5 h-5 text-blue-600" />
          <h2 className="font-semibold text-gray-800 dark:text-gray-200">Perfil del Administrador</h2>
        </div>
        {admins.map((admin) => (
          <div key={admin.id} className="flex items-center justify-between text-sm py-1">
            <div>
              <span className="font-medium text-gray-900 dark:text-white">{admin.name}</span>
              <span className="text-xs text-gray-500 ml-2">(PIN actual: {admin.pin})</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => handleStartEdit(admin)}>
              Cambiar PIN de Papá
            </Button>
          </div>
        ))}
      </Card>

      {/* Evidences Section placeholder for next prompts */}
      <Card className="space-y-4">
        <h2 className="font-semibold text-gray-800 dark:text-gray-200">Evidencias fotográficas por revisar</h2>
        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
          <ShieldAlert className="w-8 h-8 mx-auto mb-2 text-gray-400" />
          <p className="text-sm">No hay evidencias pendientes en este momento.</p>
        </div>
      </Card>
    </div>
  )
}
