import { useState, useEffect, type FC } from 'react'
import { Link } from 'react-router-dom'
import { Card, Button } from '@/components/ui'
import {
  Camera,
  CheckSquare,
  History,
  PlusCircle,
  TrendingUp,
  Users,
  Settings,
  ArrowRight,
  Eye,
} from 'lucide-react'
import { useAdminStore, type ChildComplianceStats } from '@/features/admin'

export const AdminDashboardPage: FC = () => {
  const { tasks, pendingCompletions, loadTasks, loadPendingCompletions, getWeeklyStats } =
    useAdminStore()

  const [weeklyStats, setWeeklyStats] = useState<ChildComplianceStats[]>([])

  useEffect(() => {
    loadTasks()
    loadPendingCompletions()
    getWeeklyStats().then(setWeeklyStats)
  }, [loadTasks, loadPendingCompletions, getWeeklyStats])

  const activeTasksCount = tasks.filter((t) => t.activo).length
  const pendingReviewCount = pendingCompletions.length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Panel de Control</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Resumen de cumplimiento familiar y cola de revisión
          </p>
        </div>
        <Link to="/admin/tareas/nueva">
          <Button className="gap-2 self-start bg-blue-600 hover:bg-blue-700">
            <PlusCircle className="w-4 h-4" /> Nueva Tarea
          </Button>
        </Link>
      </div>

      {/* Main Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Pending Reviews Card */}
        <Link to="/admin/revision" className="block group">
          <Card className="p-5 border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 group-hover:border-amber-400 transition-all flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-amber-500 text-white rounded-xl shadow-xs">
                <Camera className="w-6 h-6" />
              </div>
              <div>
                <span className="text-2xl font-black text-gray-900 dark:text-white">
                  {pendingReviewCount}
                </span>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  Pendientes de revisión
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-600 dark:text-amber-400 group-hover:translate-x-1 transition-transform" />
          </Card>
        </Link>

        {/* Active Tasks Card */}
        <Link to="/admin/tareas" className="block group">
          <Card className="p-5 border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 group-hover:border-blue-400 transition-all flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-blue-600 text-white rounded-xl shadow-xs">
                <CheckSquare className="w-6 h-6" />
              </div>
              <div>
                <span className="text-2xl font-black text-gray-900 dark:text-white">
                  {activeTasksCount}
                </span>
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  Tareas activas
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform" />
          </Card>
        </Link>

        {/* Total Children Configured */}
        <Link to="/admin/usuarios" className="block group">
          <Card className="p-5 border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 group-hover:border-emerald-400 transition-all flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="p-3 bg-emerald-600 text-white rounded-xl shadow-xs">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <span className="text-2xl font-black text-gray-900 dark:text-white">
                  {weeklyStats.length}
                </span>
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Hijos registrados
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:translate-x-1 transition-transform" />
          </Card>
        </Link>
      </div>

      {/* Compliance Stats per Child */}
      <Card className="p-6 space-y-5 border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-bold text-base text-gray-900 dark:text-white">
              Cumplimiento Semanal por Hijo
            </h2>
          </div>
          <span className="text-xs text-gray-400">Últimos 7 días</span>
        </div>

        {weeklyStats.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-6">
            Cargando estadísticas de cumplimiento...
          </p>
        ) : (
          <div className="space-y-4">
            {weeklyStats.map((stat) => (
              <div
                key={stat.userId}
                className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs">
                      {stat.userName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-gray-900 dark:text-white">
                        {stat.userName}
                      </h3>
                      <p className="text-[11px] text-gray-400">
                        {stat.totalApproved} aprobadas · {stat.totalPendingReview} por revisar ·{' '}
                        {stat.totalRejected} rechazadas
                      </p>
                    </div>
                  </div>

                  <span className="text-base font-black text-gray-900 dark:text-white">
                    {stat.compliancePercentage}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-gray-200 dark:bg-gray-800 h-2.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      stat.compliancePercentage >= 80
                        ? 'bg-emerald-500'
                        : stat.compliancePercentage >= 50
                        ? 'bg-blue-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${stat.compliancePercentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-3 border-blue-200/80 dark:border-blue-900/50 bg-blue-50/30 dark:bg-blue-950/20">
          <div className="flex items-center gap-2 font-bold text-sm text-gray-900 dark:text-white">
            <Eye className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3>Actividades de Hoy</h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Monitorea en tiempo real las tareas pendientes y completadas de cada hijo.
          </p>
          <Link to="/admin/monitoreo" className="inline-block pt-1">
            <Button size="sm" className="gap-1.5 text-xs bg-blue-600 hover:bg-blue-700">
              Ver por hijo
            </Button>
          </Link>
        </Card>

        <Card className="p-5 space-y-3 border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 font-bold text-sm text-gray-900 dark:text-white">
            <Camera className="w-4 h-4 text-amber-500" />
            <h3>Cola de Revisión</h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Aprueba o rechaza las fotos de las tareas que tus hijos han enviado hoy.
          </p>
          <Link to="/admin/revision" className="inline-block pt-1">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs">
              Ir a revisar ({pendingReviewCount})
            </Button>
          </Link>
        </Card>

        <Card className="p-5 space-y-3 border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 font-bold text-sm text-gray-900 dark:text-white">
            <History className="w-4 h-4 text-blue-500" />
            <h3>Historial Global</h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Audita el registro histórico de todas las tareas y evidencias evaluadas.
          </p>
          <Link to="/admin/historial" className="inline-block pt-1">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs">
              Ver historial completo
            </Button>
          </Link>
        </Card>

        <Card className="p-5 space-y-3 border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 font-bold text-sm text-gray-900 dark:text-white">
            <Settings className="w-4 h-4 text-indigo-500" />
            <h3>Configuración</h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Gestiona la URL de Google Apps Script, tutorial, y actualización de la PWA.
          </p>
          <Link to="/admin/configuracion" className="inline-block pt-1">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs">
              Abrir ajustes
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  )
}

export default AdminDashboardPage
