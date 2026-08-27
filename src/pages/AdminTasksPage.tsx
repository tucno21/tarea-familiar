import { useState, useEffect, type FC } from 'react'
import { Link } from 'react-router-dom'
import { Card, Button, useToast } from '@/components/ui'
import {
  CheckSquare,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Calendar,
  Filter,
  AlertTriangle,
  X,
} from 'lucide-react'
import { useAdminStore } from '@/features/admin'
import { useSyncStore } from '@/features/sync'
import { formatTaskFrequency, isTaskAssignedToChild, getAssignedChildrenIds } from '@/lib/utils'
import type { Task } from '@/types'

export const AdminTasksPage: FC = () => {
  const { addToast } = useToast()
  const { syncNow } = useSyncStore()
  const { tasks, hijos, loadTasks, loadHijos, toggleTaskActive, deleteTask, isLoading } = useAdminStore()

  const [selectedHijoFilter, setSelectedHijoFilter] = useState<string>('all')
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    loadTasks()
    loadHijos()
  }, [loadTasks, loadHijos])

  const hijoMap = new Map(hijos.map((h) => [h.id, h]))

  const handleConfirmDeleteTask = async () => {
    if (!deletingTask) return
    setIsDeleting(true)
    const res = await deleteTask(deletingTask.id)
    setIsDeleting(false)

    if (res.success) {
      addToast(`Tarea "${deletingTask.titulo}" eliminada exitosamente`, 'success')
      setDeletingTask(null)
      syncNow()
    } else {
      addToast(res.error || 'Error al eliminar la tarea', 'error')
    }
  }

  // Filter tasks
  const filteredTasks = tasks.filter((task) => {
    if (
      selectedHijoFilter !== 'all' &&
      !isTaskAssignedToChild(task, selectedHijoFilter, hijoMap.get(selectedHijoFilter)?.username)
    ) {
      return false
    }
    if (selectedStatusFilter === 'active' && !task.activo) {
      return false
    }
    if (selectedStatusFilter === 'inactive' && task.activo) {
      return false
    }
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Gestión de Tareas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Crea, edita y programa las tareas asignadas a tus hijos
          </p>
        </div>
        <Link to="/admin/tareas/nueva">
          <Button className="gap-2 self-start bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4" /> Nueva Tarea
          </Button>
        </Link>
      </div>

      {/* Filters Bar */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white dark:bg-gray-900 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
          <Filter className="w-4 h-4" /> Filtros:
        </div>

        <div className="flex flex-wrap gap-2.5">
          {/* Filter by Child */}
          <select
            value={selectedHijoFilter}
            onChange={(e) => setSelectedHijoFilter(e.target.value)}
            className="text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todos los hijos ({hijos.length})</option>
            {hijos.map((hijo) => (
              <option key={hijo.id} value={hijo.id}>
                {hijo.nombre}
              </option>
            ))}
          </select>

          {/* Filter by Status */}
          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Solo activas</option>
            <option value="inactive">Solo inactivas</option>
          </select>
        </div>
      </Card>

      {/* Task List */}
      {isLoading ? (
        <div className="py-12 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
          <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Cargando tareas...</span>
        </div>
      ) : filteredTasks.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5">
          {filteredTasks.map((task) => {
            return (
              <Card
                key={task.id}
                className={`p-5 transition-all ${
                  task.activo
                    ? 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-xs'
                    : 'border-gray-200 dark:border-gray-800/60 bg-gray-50/70 dark:bg-gray-900/30 opacity-75'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-base text-gray-900 dark:text-white">
                        {task.titulo}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          task.activo
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        {task.activo ? 'Activa' : 'Inactiva'}
                      </span>
                    </div>

                    {task.descripcion && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                        {task.descripcion}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 pt-1 flex-wrap">
                      {/* Assigned Children Chips */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {getAssignedChildrenIds(task, hijos.map((h) => h.id)).length === hijos.length && hijos.length > 1 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            👥 Todos los hijos ({hijos.length})
                          </span>
                        ) : (
                          getAssignedChildrenIds(task, hijos.map((h) => h.id)).map((childId) => {
                            const assignedChild = hijoMap.get(childId)
                            if (!assignedChild) return null
                            return (
                              <div
                                key={childId}
                                className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800/80 px-2 py-0.5 rounded-full text-[11px]"
                              >
                                <div
                                  className="w-3.5 h-3.5 rounded-full text-white flex items-center justify-center text-[9px] font-bold shrink-0"
                                  style={{ backgroundColor: assignedChild.avatarColor || '#10b981' }}
                                >
                                  {assignedChild.nombre.charAt(0).toUpperCase()}
                                </div>
                                <span className="font-medium text-gray-700 dark:text-gray-300">
                                  {assignedChild.nombre}
                                </span>
                              </div>
                            )
                          })
                        )}
                      </div>

                      {/* Frequency */}
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-blue-500" />
                        <span>{formatTaskFrequency(task)}</span>
                      </div>

                      {/* Photo requirement badge */}
                      <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                        {task.requiereFoto !== false ? '📷 Con foto' : '⚡ Sin foto'}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleTaskActive(task.id)}
                      className={`p-2 rounded-xl border transition-all ${
                        task.activo
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 shadow-2xs'
                          : 'border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700'
                      }`}
                      title={
                        task.activo
                          ? 'Tarea visible / activa (Clic para ocultar/desactivar)'
                          : 'Tarea oculta / inactiva (Clic para activar/mostrar)'
                      }
                      aria-label={task.activo ? 'Desactivar tarea' : 'Activar tarea'}
                    >
                      {task.activo ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>

                    <Link to={`/admin/tareas/${task.id}/editar`}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 text-xs py-1.5 px-3"
                        title="Editar tarea"
                      >
                        <Edit2 className="w-3.5 h-3.5" /> Editar
                      </Button>
                    </Link>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeletingTask(task)}
                      className="gap-1.5 text-xs py-1.5 px-3 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Eliminar tarea definitivamente"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="p-12 text-center space-y-3 border-dashed border-gray-300 dark:border-gray-800">
          <div className="w-14 h-14 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center mx-auto">
            <CheckSquare className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-base text-gray-900 dark:text-white">
              No se encontraron tareas
            </h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              {tasks.length === 0
                ? 'Aún no has creado ninguna tarea para tus hijos. Empieza creando la primera.'
                : 'No hay tareas que coincidan con los filtros seleccionados.'}
            </p>
          </div>
          <Link to="/admin/tareas/nueva" className="inline-block pt-2">
            <Button className="gap-2">
              <Plus className="w-4 h-4" /> Crear Tarea
            </Button>
          </Link>
        </Card>
      )}

      {/* CONFIRM DELETE TASK MODAL */}
      {deletingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-4 border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <Trash2 className="w-5 h-5" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  ¿Eliminar Tarea?
                </h3>
              </div>
              <button
                onClick={() => setDeletingTask(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
              <p>
                ¿Estás seguro de que deseas eliminar permanentemente la tarea{' '}
                <strong className="text-gray-900 dark:text-white">"{deletingTask.titulo}"</strong>?
              </p>
              <div className="p-3 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-red-700 dark:text-red-300 text-xs font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Esta acción eliminará la tarea de este dispositivo, de la base de datos de Google Sheets y de todos los demás celulares/computadoras sincronizados.
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingTask(null)}
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmDeleteTask}
                className="bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, Eliminar Tarea'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

export default AdminTasksPage
