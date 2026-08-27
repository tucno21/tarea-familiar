import { useState, useEffect, type FC, type FormEvent } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, Button, Input } from '@/components/ui'
import { ArrowLeft, Check, Calendar, AlertCircle, Star } from 'lucide-react'
import { useAdminStore } from '@/features/admin'
import { DAYS_OF_WEEK, getAssignedChildrenIds } from '@/lib/utils'
import type { Frequency } from '@/types'

export const AdminTaskFormPage: FC = () => {
  const { taskId } = useParams<{ taskId?: string }>()
  const navigate = useNavigate()
  const { tasks, hijos, loadTasks, loadHijos, createTask, updateTask } = useAdminStore()

  const isEditing = Boolean(taskId)

  // Form states
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [frecuencia, setFrecuencia] = useState<Frequency>('diaria')
  const [diasSemana, setDiasSemana] = useState<number[]>([1, 2, 3, 4, 5]) // Default Mon-Fri
  const [asignadosA, setAsignadosA] = useState<string[]>([])
  const [requiereFoto, setRequiereFoto] = useState(true)
  const [estrellas, setEstrellas] = useState<number>(1)

  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    loadTasks()
    loadHijos()
  }, [loadTasks, loadHijos])

  // Populate data when editing
  useEffect(() => {
    if (isEditing && taskId && tasks.length > 0) {
      const existing = tasks.find((t) => t.id === taskId)
      if (existing) {
        setTitulo(existing.titulo)
        setDescripcion(existing.descripcion || '')
        setFrecuencia(existing.frecuencia)
        if (existing.diasSemana) {
          setDiasSemana(existing.diasSemana)
        }
        setAsignadosA(getAssignedChildrenIds(existing, hijos.map((h) => h.id)))
        setRequiereFoto(existing.requiereFoto !== false)
        setEstrellas(Math.max(1, Math.min(5, existing.estrellas || 1)))
      }
    }
  }, [isEditing, taskId, tasks, hijos])

  // Default to all children on new task creation if not set yet
  useEffect(() => {
    if (!isEditing && asignadosA.length === 0 && hijos.length > 0) {
      setAsignadosA(hijos.map((h) => h.id))
    }
  }, [isEditing, asignadosA.length, hijos])

  const toggleChild = (childId: string) => {
    setError(null)
    if (asignadosA.includes(childId)) {
      setAsignadosA(asignadosA.filter((id) => id !== childId))
    } else {
      setAsignadosA([...asignadosA, childId])
    }
  }

  const toggleDay = (dayValue: number) => {
    setError(null)
    if (diasSemana.includes(dayValue)) {
      setDiasSemana(diasSemana.filter((d) => d !== dayValue))
    } else {
      setDiasSemana([...diasSemana, dayValue])
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!titulo.trim()) {
      setError('El título de la tarea es obligatorio.')
      return
    }

    if (asignadosA.length === 0) {
      setError('Debes seleccionar al menos a un hijo para asignarle esta tarea.')
      return
    }

    if (frecuencia === 'dias_especificos' && diasSemana.length === 0) {
      setError('Selecciona al menos un día de la semana para la tarea.')
      return
    }

    setIsSubmitting(true)

    try {
      if (isEditing && taskId) {
        const result = await updateTask(taskId, {
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || undefined,
          frecuencia,
          diasSemana: frecuencia === 'dias_especificos' ? diasSemana : undefined,
          asignadoA: asignadosA,
          requiereFoto,
          estrellas,
        })

        if (!result.success) {
          setError(result.error || 'Error al actualizar la tarea')
          setIsSubmitting(false)
          return
        }
      } else {
        const result = await createTask({
          titulo: titulo.trim(),
          descripcion: descripcion.trim() || undefined,
          frecuencia,
          diasSemana: frecuencia === 'dias_especificos' ? diasSemana : undefined,
          asignadoA: asignadosA,
          requiereFoto,
          estrellas,
        })

        if (!result.success) {
          setError(result.error || 'Error al crear la tarea')
          setIsSubmitting(false)
          return
        }
      }

      navigate('/admin/tareas', { replace: true })
    } catch (err) {
      console.error(err)
      setError('Error inesperado al guardar la tarea.')
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Link to="/admin/tareas">
          <Button variant="ghost" size="sm" className="p-2">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {isEditing ? 'Editar Tarea' : 'Nueva Tarea'}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            {isEditing
              ? 'Modifica las condiciones y asignación de la tarea'
              : 'Configura una nueva tarea para tus hijos'}
          </p>
        </div>
      </div>

      <Card className="p-6 shadow-sm border-gray-200 dark:border-gray-800 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Title */}
          <Input
            id="titulo"
            label="Título de la tarea *"
            placeholder="Ej. Tender la cama, Lavar los platos..."
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value)
              setError(null)
            }}
            required
            autoFocus
          />

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="descripcion"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Descripción / Instrucciones (opcional)
            </label>
            <textarea
              id="descripcion"
              rows={3}
              placeholder="Explica brevemente qué se espera o detalles a tener en cuenta para la foto..."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Assigned Children (Multi-select Checkboxes) */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                ¿A quiénes aplica esta tarea? *
              </label>
              {hijos.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    if (asignadosA.length === hijos.length) {
                      setAsignadosA([])
                    } else {
                      setAsignadosA(hijos.map((h) => h.id))
                    }
                  }}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {asignadosA.length === hijos.length ? 'Deseleccionar todos' : 'Marcar todos los hijos'}
                </button>
              )}
            </div>

            {hijos.length === 0 ? (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900 text-xs text-amber-700 dark:text-amber-300">
                No hay hijos registrados aún. Registra primero a tus hijos en Gestión Familiar.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {hijos.map((hijo) => {
                  const isSelected = asignadosA.includes(hijo.id)
                  return (
                    <button
                      key={hijo.id}
                      type="button"
                      onClick={() => toggleChild(hijo.id)}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-all ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 text-gray-900 dark:text-white shadow-2xs'
                          : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-7 h-7 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0"
                          style={{ backgroundColor: hijo.avatarColor || '#10b981' }}
                        >
                          {hijo.nombre.charAt(0).toUpperCase()}
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {hijo.nombre}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate">@{hijo.username}</p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-gray-300 dark:border-gray-600 bg-transparent'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Frequency Selector */}
          <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-gray-800">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Frecuencia de cumplimiento *
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFrecuencia('diaria')}
                className={`p-3.5 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all ${
                  frecuencia === 'diaria'
                    ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold shadow-xs'
                    : 'border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-700'
                }`}
              >
                <Calendar className="w-5 h-5" />
                <span className="text-xs sm:text-sm">Todos los días (Diaria)</span>
              </button>

              <button
                type="button"
                onClick={() => setFrecuencia('dias_especificos')}
                className={`p-3.5 rounded-xl border-2 flex flex-col items-center gap-1.5 transition-all ${
                  frecuencia === 'dias_especificos'
                    ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold shadow-xs'
                    : 'border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-700'
                }`}
              >
                <Calendar className="w-5 h-5" />
                <span className="text-xs sm:text-sm">Días específicos</span>
              </button>
            </div>
          </div>

          {/* Specific Days Pills */}
          {frecuencia === 'dias_especificos' && (
            <div className="space-y-2 p-4 bg-gray-50 dark:bg-gray-900/60 rounded-xl border border-gray-200 dark:border-gray-800 animate-in fade-in duration-150">
              <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                Selecciona los días de la semana en que aplica esta tarea:
              </span>

              <div className="flex flex-wrap gap-2 pt-1">
                {DAYS_OF_WEEK.map((day) => {
                  const isSelected = diasSemana.includes(day.value)
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      {day.label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Estrellas / Recompensa (1 a 5 estrellas) */}
          <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  <span>Estrellas ganadas por cumplir</span>
                </label>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  ¿Cuántas estrellas gana el hijo al aprobarse esta tarea? (Mín 1, Máx 5)
                </p>
              </div>
              <span className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-300 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-900 shadow-2xs">
                ⭐ {estrellas} {estrellas === 1 ? 'estrella' : 'estrellas'}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2 pt-1">
              {[1, 2, 3, 4, 5].map((starNum) => (
                <button
                  key={starNum}
                  type="button"
                  onClick={() => setEstrellas(starNum)}
                  className={`py-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    estrellas >= starNum
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-bold shadow-2xs'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-400 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <Star
                    className={`w-4.5 h-4.5 ${
                      estrellas >= starNum
                        ? 'text-amber-500 fill-amber-500'
                        : 'text-gray-300 dark:text-gray-600'
                    }`}
                  />
                  <span className="text-[11px]">{starNum}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Requiere Foto Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40">
            <div className="space-y-0.5 pr-3">
              <label className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white block">
                📷 Requiere foto de evidencia
              </label>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {requiereFoto
                  ? 'El hijo debe tomar una foto en vivo con la cámara para completar la tarea.'
                  : 'El hijo podrá marcar la tarea como hecha con un solo toque (sin abrir la cámara).'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={requiereFoto}
              onClick={() => setRequiereFoto((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                requiereFoto ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  requiereFoto ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-xs rounded-xl border border-red-200 dark:border-red-900">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <Link to="/admin/tareas">
              <Button type="button" variant="outline" disabled={isSubmitting}>
                Cancelar
              </Button>
            </Link>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="gap-2 bg-blue-600 hover:bg-blue-700 font-semibold"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  {isEditing ? 'Guardar Cambios' : 'Crear Tarea'}
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

export default AdminTaskFormPage
