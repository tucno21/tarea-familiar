import { useState, useEffect, type FC } from 'react'
import { Link } from 'react-router-dom'
import { Card, Button } from '@/components/ui'
import {
  Camera,
  CheckSquare,
  TrendingUp,
  Users,
  ArrowRight,
  Star,
} from 'lucide-react'
import { useAdminStore, type ChildComplianceStats } from '@/features/admin'
import { useStarStore } from '@/features/stars'
import { StarAdjustmentModal } from '@/components/stars'
import type { User } from '@/types'

export const AdminDashboardPage: FC = () => {
  const { tasks, pendingCompletions, hijos, loadTasks, loadPendingCompletions, loadHijos, getWeeklyStats } =
    useAdminStore()

  const { summaries, loadAllChildrenStars } = useStarStore()
  const [weeklyStats, setWeeklyStats] = useState<ChildComplianceStats[]>([])
  const [selectedChildForStars, setSelectedChildForStars] = useState<User | null>(null)

  useEffect(() => {
    loadTasks()
    loadPendingCompletions()
    loadHijos()
    getWeeklyStats().then((stats) => {
      setWeeklyStats(stats)
      loadAllChildrenStars(stats.map((s) => s.userId))
    })
  }, [loadTasks, loadPendingCompletions, loadHijos, getWeeklyStats, loadAllChildrenStars])

  const activeTasksCount = tasks.filter((t) => t.activo).length
  const pendingReviewCount = pendingCompletions.length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Panel de Control</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Resumen de cumplimiento familiar y cola de revisión
        </p>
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
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {stat.userName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                          {stat.userName}
                        </h3>
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-900 flex items-center gap-1 shrink-0">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          <span>{summaries[stat.userId]?.saldoActual ?? 0} ⭐</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400">
                        {stat.totalApproved} aprobadas · {stat.totalPendingReview} por revisar ·{' '}
                        {stat.totalRejected} rechazadas
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const matchedHijo = hijos.find((h) => h.id === stat.userId)
                        if (matchedHijo) {
                          setSelectedChildForStars(matchedHijo)
                        }
                      }}
                      className="text-xs gap-1 py-1 px-2.5 h-auto text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    >
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      <span className="hidden sm:inline">Estrellas</span>
                    </Button>
                    <span className="text-base font-black text-gray-900 dark:text-white">
                      {stat.compliancePercentage}%
                    </span>
                  </div>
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

      {/* Star Adjustment Modal */}
      {selectedChildForStars ? (
        <StarAdjustmentModal
          isOpen={Boolean(selectedChildForStars)}
          onClose={() => {
            setSelectedChildForStars(null)
            loadAllChildrenStars(weeklyStats.map((s) => s.userId))
          }}
          child={selectedChildForStars}
        />
      ) : null}
    </div>
  )
}

export default AdminDashboardPage

