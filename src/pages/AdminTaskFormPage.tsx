import { useState, useEffect, type FC, type FormEvent } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, Button, Input } from '@/components/ui'
import { ArrowLeft, Check, Calendar, AlertCircle } from 'lucide-react'
import { useAdminStore } from '@/features/admin'
import { DAYS_OF_WEEK } from '@/lib/utils'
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
  const [asignadoA, setAsignadoA] = useState<string>('')
  const [requiereFoto, setRequiereFoto] = useState(true)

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
        setAsignadoA(existing.asignadoA)
        setRequiereFoto(existing.requiereFoto !== false)
      }
    }
  }, [isEditing, taskId, tasks])

  // Set default assigned child if not set
  useEffect(() => {
    if (!asignadoA && hijos.length > 0) {
      setAsignadoA(hijos[0].id)
    }
  }, [asignadoA, hijos])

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

    if (!asignadoA) {
      setError('Debes asignar la tarea a un hijo.')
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
          asignadoA,
          requiereFoto,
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
          asignadoA,
          requiereFoto,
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

          {/* Assigned Child */}
          <div className="space-y-1.5">
            <label
              htmlFor="asignadoA"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Asignar a hijo *
            </label>
            <select
              id="asignadoA"
              value={asignadoA}
              onChange={(e) => {
                setAsignadoA(e.target.value)
                setError(null)
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              {hijos.length === 0 ? (
                <option value="">No hay hijos registrados en la base de datos</option>
              ) : (
                hijos.map((hijo) => (
                  <option key={hijo.id} value={hijo.id}>
                    {hijo.nombre} (@{hijo.username})
                  </option>
                ))
              )}
            </select>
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
