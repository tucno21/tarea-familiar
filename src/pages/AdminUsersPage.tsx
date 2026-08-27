import { useState, useEffect, type FC, type FormEvent } from 'react'
import { Card, Button, Input, useToast } from '@/components/ui'
import {
  Users,
  UserCheck,
  UserPlus,
  Edit2,
  Trash2,
  Shield,
  X,
  Palette,
  AlertTriangle,
  Star,
} from 'lucide-react'
import { useAdminStore } from '@/features/admin'
import { useSyncStore } from '@/features/sync'
import { useStarStore } from '@/features/stars'
import { StarAdjustmentModal } from '@/components/stars'
import type { User } from '@/types'

const AVATAR_COLORS = [
  { label: 'Azul', value: '#3b82f6' },
  { label: 'Verde', value: '#10b981' },
  { label: 'Morado', value: '#8b5cf6' },
  { label: 'Ámbar', value: '#f59e0b' },
  { label: 'Rosa', value: '#ec4899' },
  { label: 'Índigo', value: '#6366f1' },
  { label: 'Rojo', value: '#ef4444' },
  { label: 'Cian', value: '#06b6d4' },
]

export const AdminUsersPage: FC = () => {
  const { addToast } = useToast()
  const { syncNow } = useSyncStore()
  const {
    hijos,
    adminUser,
    loadUsers,
    createChild,
    updateChild,
    deleteChild,
    updateAdminProfile,
  } = useAdminStore()

  const { summaries, loadAllChildrenStars } = useStarStore()

  // Modal States
  const [showAdminModal, setShowAdminModal] = useState(false)
  const [showCreateChildModal, setShowCreateChildModal] = useState(false)
  const [editingChild, setEditingChild] = useState<User | null>(null)
  const [deletingChild, setDeletingChild] = useState<User | null>(null)
  const [starChild, setStarChild] = useState<User | null>(null)

  // Form States - Admin Profile
  const [adminNombre, setAdminNombre] = useState('')
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminColor, setAdminColor] = useState('#3b82f6')
  const [isAdminSubmitting, setIsAdminSubmitting] = useState(false)

  // Form States - Create Child
  const [childNombre, setChildNombre] = useState('')
  const [childUsername, setChildUsername] = useState('')
  const [childPassword, setChildPassword] = useState('')
  const [childColor, setChildColor] = useState('#10b981')
  const [isChildSubmitting, setIsChildSubmitting] = useState(false)

  // Form States - Edit Child
  const [editNombre, setEditNombre] = useState('')
  const [editUsername, setEditUsername] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [editColor, setEditColor] = useState('#10b981')
  const [isEditSubmitting, setIsEditSubmitting] = useState(false)

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  useEffect(() => {
    if (hijos.length > 0) {
      loadAllChildrenStars(hijos.map((h) => h.id))
    }
  }, [hijos, loadAllChildrenStars])

  // Open Admin Profile Modal
  const handleOpenAdminModal = () => {
    if (adminUser) {
      setAdminNombre(adminUser.nombre)
      setAdminUsername(adminUser.username)
      setAdminPassword('')
      setAdminColor(adminUser.avatarColor || '#3b82f6')
    }
    setShowAdminModal(true)
  }

  // Save Admin Profile
  const handleSaveAdminProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (!adminNombre.trim() || !adminUsername.trim()) {
      addToast('El nombre y el usuario no pueden estar vacíos', 'error')
      return
    }

    setIsAdminSubmitting(true)
    const res = await updateAdminProfile({
      nombre: adminNombre.trim(),
      username: adminUsername.trim(),
      password: adminPassword.trim() ? adminPassword.trim() : undefined,
      avatarColor: adminColor,
    })
    setIsAdminSubmitting(false)

    if (res.success) {
      addToast('Perfil de Administrador actualizado con éxito', 'success')
      setShowAdminModal(false)
      syncNow()
    } else {
      addToast(res.error || 'Error al actualizar perfil', 'error')
    }
  }

  // Open Create Child Modal
  const handleOpenCreateChild = () => {
    setChildNombre('')
    setChildUsername('')
    setChildPassword('')
    setChildColor(AVATAR_COLORS[(hijos.length + 1) % AVATAR_COLORS.length].value)
    setShowCreateChildModal(true)
  }

  // Submit Create Child
  const handleCreateChild = async (e: FormEvent) => {
    e.preventDefault()
    if (!childNombre.trim() || !childUsername.trim() || !childPassword.trim()) {
      addToast('Por favor completa todos los campos del hijo', 'error')
      return
    }

    setIsChildSubmitting(true)
    const res = await createChild({
      nombre: childNombre.trim(),
      username: childUsername.trim(),
      password: childPassword.trim(),
      avatarColor: childColor,
    })
    setIsChildSubmitting(false)

    if (res.success) {
      addToast(`Hijo "${childNombre.trim()}" creado exitosamente`, 'success')
      setShowCreateChildModal(false)
      syncNow()
    } else {
      addToast(res.error || 'Error al crear hijo', 'error')
    }
  }

  // Open Edit Child Modal
  const handleOpenEditChild = (child: User) => {
    setEditingChild(child)
    setEditNombre(child.nombre)
    setEditUsername(child.username)
    setEditPassword('')
    setEditColor(child.avatarColor || '#10b981')
  }

  // Submit Edit Child
  const handleSaveEditChild = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingChild) return
    if (!editNombre.trim() || !editUsername.trim()) {
      addToast('El nombre y el usuario no pueden estar vacíos', 'error')
      return
    }

    setIsEditSubmitting(true)
    const res = await updateChild(editingChild.id, {
      nombre: editNombre.trim(),
      username: editUsername.trim(),
      password: editPassword.trim() ? editPassword.trim() : undefined,
      avatarColor: editColor,
    })
    setIsEditSubmitting(false)

    if (res.success) {
      addToast('Datos del hijo actualizados con éxito', 'success')
      setEditingChild(null)
      syncNow()
    } else {
      addToast(res.error || 'Error al actualizar hijo', 'error')
    }
  }

  // Confirm Delete Child
  const handleConfirmDeleteChild = async () => {
    if (!deletingChild) return
    const res = await deleteChild(deletingChild.id)
    if (res.success) {
      addToast(`Hijo "${deletingChild.nombre}" eliminado`, 'success')
      setDeletingChild(null)
      syncNow()
    } else {
      addToast(res.error || 'Error al eliminar', 'error')
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-gray-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Gestión Familiar y Usuarios
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            Administra los datos de acceso del Coach y gestiona a los Hijos de la familia
          </p>
        </div>

        <Button
          onClick={handleOpenCreateChild}
          className="gap-2 self-start sm:self-auto bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold"
        >
          <UserPlus className="w-4 h-4" /> + Nuevo Hijo
        </Button>
      </div>

      {/* SECTION 1: COACH / ADMIN PROFILE */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Perfil del Administrador (Coach)</span>
        </div>

        {adminUser ? (
          <Card className="p-5 border-blue-200 dark:border-blue-900/50 bg-blue-50/20 dark:bg-blue-950/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow-md shrink-0"
                style={{ backgroundColor: adminUser.avatarColor || '#3b82f6' }}
              >
                {adminUser.nombre.charAt(0).toUpperCase()}
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-base text-gray-900 dark:text-white">
                    {adminUser.nombre}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                    👑 Coach / Administrador
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Usuario de acceso: <strong className="text-gray-700 dark:text-gray-200">@{adminUser.username}</strong>
                </p>
                <p className="text-[11px] text-gray-400">
                  ID del sistema: {adminUser.id}
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenAdminModal}
              className="gap-2 self-start sm:self-auto text-xs font-semibold border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100/50"
            >
              <Edit2 className="w-3.5 h-3.5" /> Editar Mis Datos
            </Button>
          </Card>
        ) : (
          <Card className="p-4 text-xs text-gray-400">Cargando datos del administrador...</Card>
        )}
      </div>

      {/* SECTION 2: HIJOS / CHILDREN MANAGEMENT */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Hijos Registrados ({hijos.length})</span>
          </div>
        </div>

        {hijos.length === 0 ? (
          <Card className="p-8 text-center space-y-3 border-dashed border-2 border-gray-200 dark:border-gray-800">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 mx-auto flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm text-gray-900 dark:text-white">
              No hay hijos registrados
            </h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto">
              Registra a tus hijos para poder asignarles tareas diarias y supervisar sus evidencias.
            </p>
            <Button
              size="sm"
              onClick={handleOpenCreateChild}
              className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold"
            >
              <UserPlus className="w-4 h-4" /> Registrar Primer Hijo
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {hijos.map((hijo) => (
              <Card
                key={hijo.id}
                className="p-5 flex items-center justify-between gap-3 border-gray-200 dark:border-gray-800 hover:border-emerald-300 dark:hover:border-emerald-800 transition-all shadow-xs"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-lg font-bold shadow-xs shrink-0"
                    style={{ backgroundColor: hijo.avatarColor || '#10b981' }}
                  >
                    {hijo.nombre.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                        {hijo.nombre}
                      </h3>
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-900 flex items-center gap-1 shrink-0">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        <span>{summaries[hijo.id]?.saldoActual ?? 0} ⭐</span>
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      Usuario: <strong className="text-gray-700 dark:text-gray-200">@{hijo.username}</strong>
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>Hijo Activo</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setStarChild(hijo)}
                    className="p-2 h-8 w-8 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 border-amber-200 dark:border-amber-900/60"
                    title="Gestionar / Canjear estrellas"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenEditChild(hijo)}
                    className="p-2 h-8 w-8 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                    title="Editar datos del hijo"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeletingChild(hijo)}
                    className="p-2 h-8 w-8 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    title="Eliminar hijo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* MODAL 1: EDIT ADMIN PROFILE */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-5 border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  Actualizar Datos de Coach (Admin)
                </h3>
              </div>
              <button
                onClick={() => setShowAdminModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdminProfile} className="space-y-4 text-xs sm:text-sm">
              <div className="space-y-1">
                <Input
                  id="adminNombre"
                  label="Nombre para mostrar (Bloqueado)"
                  placeholder="Coach"
                  value={adminNombre}
                  disabled
                  className="opacity-75 bg-gray-100 dark:bg-gray-800/80 cursor-not-allowed select-none"
                />
                <p className="text-[10px] text-gray-400 dark:text-gray-500">
                  El nombre de la cuenta principal está fijado por el sistema.
                </p>
              </div>

              <div className="space-y-1">
                <Input
                  id="adminUsername"
                  label="Nombre de Usuario - Login (Bloqueado)"
                  placeholder="coach"
                  value={adminUsername}
                  disabled
                  className="opacity-75 bg-gray-100 dark:bg-gray-800/80 cursor-not-allowed select-none"
                />
                <p className="text-[10px] text-gray-400 dark:text-gray-500">
                  El usuario de acceso de la cuenta principal está fijado por el sistema.
                </p>
              </div>

              <div className="space-y-1">
                <Input
                  id="adminPassword"
                  type="password"
                  label="Nueva Contraseña (Opcional)"
                  placeholder="Dejar en blanco para mantener la actual"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                />
                <p className="text-[11px] text-gray-400">
                  Si deseas cambiar tu contraseña, escribe la nueva aquí.
                </p>
              </div>

              {/* Avatar Color Picker */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" /> Color del Avatar
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setAdminColor(c.value)}
                      className={`w-7 h-7 rounded-xl transition-all ${
                        adminColor === c.value
                          ? 'ring-2 ring-blue-600 ring-offset-2 scale-110'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAdminModal(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isAdminSubmitting}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isAdminSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL 2: CREATE CHILD */}
      {showCreateChildModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-5 border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  Registrar Nuevo Hijo
                </h3>
              </div>
              <button
                onClick={() => setShowCreateChildModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateChild} className="space-y-4 text-xs sm:text-sm">
              <Input
                id="childNombre"
                label="Nombre del Hijo"
                placeholder="Ej. Lucas, Mateo, Sofía"
                value={childNombre}
                onChange={(e) => setChildNombre(e.target.value)}
                required
              />

              <Input
                id="childUsername"
                label="Nombre de Usuario (para Login)"
                placeholder="Ej. lucas, hijo2"
                value={childUsername}
                onChange={(e) => setChildUsername(e.target.value)}
                required
              />

              <Input
                id="childPassword"
                type="password"
                label="Contraseña de Acceso"
                placeholder="Ej. lucas123"
                value={childPassword}
                onChange={(e) => setChildPassword(e.target.value)}
                required
              />

              {/* Avatar Color Picker */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" /> Color del Avatar
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setChildColor(c.value)}
                      className={`w-7 h-7 rounded-xl transition-all ${
                        childColor === c.value
                          ? 'ring-2 ring-emerald-600 ring-offset-2 scale-110'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateChildModal(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isChildSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {isChildSubmitting ? 'Creando...' : 'Crear Hijo'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL 3: EDIT CHILD */}
      {editingChild && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-5 border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  Editar Datos de {editingChild.nombre}
                </h3>
              </div>
              <button
                onClick={() => setEditingChild(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditChild} className="space-y-4 text-xs sm:text-sm">
              <Input
                id="editNombre"
                label="Nombre"
                value={editNombre}
                onChange={(e) => setEditNombre(e.target.value)}
                required
              />

              <Input
                id="editUsername"
                label="Usuario (Login)"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                required
              />

              <div className="space-y-1">
                <Input
                  id="editPassword"
                  type="password"
                  label="Nueva Contraseña (Opcional)"
                  placeholder="Dejar en blanco para mantener la actual"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                />
                <p className="text-[11px] text-gray-400">
                  Si dejas este campo vacío, la contraseña del hijo no cambiará.
                </p>
              </div>

              {/* Avatar Color Picker */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" /> Color del Avatar
                </label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {AVATAR_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setEditColor(c.value)}
                      className={`w-7 h-7 rounded-xl transition-all ${
                        editColor === c.value
                          ? 'ring-2 ring-blue-600 ring-offset-2 scale-110'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingChild(null)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isEditSubmitting}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isEditSubmitting ? 'Guardando...' : 'Guardar Cambios'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* MODAL 4: CONFIRM DELETE CHILD */}
      {deletingChild && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-4 border-red-200 dark:border-red-900">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-red-600">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  ¿Eliminar a {deletingChild.nombre}?
                </h3>
              </div>
              <button
                onClick={() => setDeletingChild(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300">
              ¿Estás seguro de que deseas eliminar al usuario <strong>@{deletingChild.username}</strong> ({deletingChild.nombre})? Las tareas asociadas se desactivarán para preservar el historial.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingChild(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleConfirmDeleteChild}
                className="gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Sí, Eliminar Hijo
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* MODAL 5: STAR ADJUSTMENT MODAL */}
      {starChild && (
        <StarAdjustmentModal
          isOpen={Boolean(starChild)}
          onClose={() => {
            setStarChild(null)
            if (hijos.length > 0) {
              loadAllChildrenStars(hijos.map((h) => h.id))
            }
          }}
          child={starChild}
        />
      )}
    </div>
  )
}

export default AdminUsersPage
