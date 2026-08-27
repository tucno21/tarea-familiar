import { useState, useEffect, useMemo, type FC } from 'react'
import { Link } from 'react-router-dom'
import { Card, Button } from '@/components/ui'
import {
  Camera,
  CheckSquare,
  TrendingUp,
  Users,
  ArrowRight,
  Star,
  Award,
  AlertTriangle,
  Calendar,
  Flame,
  CheckCircle2,
} from 'lucide-react'
import { format, subDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { db } from '@/db'
import { useAdminStore, type ChildComplianceStats } from '@/features/admin'
import { useStarStore } from '@/features/stars'
import { StarAdjustmentModal } from '@/components/stars'
import { normalizeDateString } from '@/features/sync/syncService'
import type { User, Task, Completion } from '@/types'

interface DailyTrendItem {
  dateStr: string
  dayName: string
  formattedDate: string
  approvedCount: number
  totalExpected: number
  percentage: number
  isToday: boolean
}

interface TaskInsightItem {
  taskId: string
  titulo: string
  estrellas: number
  approvedCount: number
  rejectedCount: number
  totalAttempts: number
  approvalRate: number
}

export const AdminDashboardPage: FC = () => {
  const { tasks, pendingCompletions, hijos, loadTasks, loadPendingCompletions, loadHijos, getWeeklyStats } =
    useAdminStore()

  const { summaries, loadAllChildrenStars } = useStarStore()
  const [weeklyStats, setWeeklyStats] = useState<ChildComplianceStats[]>([])
  const [allDbCompletions, setAllDbCompletions] = useState<Completion[]>([])
  const [selectedChildForStars, setSelectedChildForStars] = useState<User | null>(null)

  useEffect(() => {
    loadTasks()
    loadPendingCompletions()
    loadHijos()
    getWeeklyStats().then((stats) => {
      setWeeklyStats(stats)
      loadAllChildrenStars(stats.map((s) => s.userId))
    })

    db.completions.toArray().then(setAllDbCompletions)
  }, [loadTasks, loadPendingCompletions, loadHijos, getWeeklyStats, loadAllChildrenStars])

  const activeTasksCount = tasks.filter((t) => t.activo).length
  const pendingReviewCount = pendingCompletions.length

  // 1. Global KPIs
  const { totalExpectedAll, totalApprovedAll, globalCompliancePercent, totalCirculatingStars } = useMemo(() => {
    const expected = weeklyStats.reduce((acc, s) => acc + s.totalExpected, 0)
    const approved = weeklyStats.reduce((acc, s) => acc + s.totalApproved, 0)
    const percent = expected > 0 ? Math.round((approved / expected) * 100) : 0
    const starsTotal = Object.values(summaries).reduce((acc, s) => acc + s.saldoActual, 0)

    return {
      totalExpectedAll: expected,
      totalApprovedAll: approved,
      globalCompliancePercent: percent,
      totalCirculatingStars: starsTotal,
    }
  }, [weeklyStats, summaries])

  // 2. 7-Day Productivity Trend (Lunes a Domingo)
  const dailyTrends = useMemo<DailyTrendItem[]>(() => {
    const today = new Date()
    const todayStr = format(today, 'yyyy-MM-dd')
    const days: DailyTrendItem[] = []

    for (let i = 6; i >= 0; i--) {
      const d = subDays(today, i)
      const dateStr = format(d, 'yyyy-MM-dd')
      const dayName = format(d, 'EEE', { locale: es }).replace('.', '').toUpperCase()
      const formattedDate = format(d, 'd MMM', { locale: es })

      const dayCompletions = allDbCompletions.filter((c) => {
        const cleanFecha = normalizeDateString(c.fecha)
        return cleanFecha === dateStr
      })

      const approvedCount = dayCompletions.filter((c) => c.estado === 'aprobado').length
      // Target is at least number of active tasks * number of children
      const totalExpected = Math.max(1, activeTasksCount * Math.max(1, hijos.length))
      const percentage = Math.min(100, Math.round((approvedCount / totalExpected) * 100))

      days.push({
        dateStr,
        dayName,
        formattedDate,
        approvedCount,
        totalExpected,
        percentage,
        isToday: dateStr === todayStr,
      })
    }

    return days
  }, [allDbCompletions, activeTasksCount, hijos.length])

  // 3. Task Diagnostics (Top Habits vs Friction Tasks)
  const { topHabits, frictionHabits } = useMemo(() => {
    const taskMap = new Map<string, Task>()
    tasks.forEach((t) => taskMap.set(t.id, t))

    const insights: Record<string, { approved: number; rejected: number; total: number }> = {}

    for (const c of allDbCompletions) {
      if (!c.taskId || c.taskId.startsWith('extra-')) continue
      if (!insights[c.taskId]) {
        insights[c.taskId] = { approved: 0, rejected: 0, total: 0 }
      }
      insights[c.taskId].total++
      if (c.estado === 'aprobado') insights[c.taskId].approved++
      if (c.estado === 'rechazado') insights[c.taskId].rejected++
    }

    const insightItems: TaskInsightItem[] = Object.entries(insights)
      .map(([taskId, data]) => {
        const task = taskMap.get(taskId)
        const rate = data.total > 0 ? Math.round((data.approved / data.total) * 100) : 0
        return {
          taskId,
          titulo: task?.titulo || 'Tarea',
          estrellas: task?.estrellas || 1,
          approvedCount: data.approved,
          rejectedCount: data.rejected,
          totalAttempts: data.total,
          approvalRate: rate,
        }
      })
      .filter((item) => item.totalAttempts >= 1)

    const top = [...insightItems].sort((a, b) => b.approvedCount - a.approvedCount).slice(0, 3)
    const friction = [...insightItems]
      .filter((item) => item.rejectedCount > 0 || item.approvalRate < 75)
      .sort((a, b) => b.rejectedCount - a.rejectedCount || a.approvalRate - b.approvalRate)
      .slice(0, 3)

    return { topHabits: top, frictionHabits: friction }
  }, [tasks, allDbCompletions])

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <span>Panel de Control</span>
            <Flame className="w-5 h-5 text-amber-500 fill-amber-500" />
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            Inteligencia de hábitos familiares, rendimiento y gestión de recompensas
          </p>
        </div>

        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-3 py-1.5 rounded-full self-start sm:self-auto capitalize">
          {format(new Date(), "EEEE, d 'de' MMMM", { locale: es })}
        </span>
      </div>

      {/* 1. Main KPI Cards (Salud del Hogar en 4 métricas clave) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Global Compliance */}
        <Card className="p-4 sm:p-5 border-blue-200/70 dark:border-blue-900/50 bg-gradient-to-br from-blue-50/50 via-white to-blue-50/20 dark:from-blue-950/20 dark:via-gray-900 dark:to-blue-950/10 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
              Cumplimiento Familiar
            </span>
            <div className="p-2 bg-blue-500 text-white rounded-xl shadow-2xs">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
              {globalCompliancePercent}%
            </span>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              {totalApprovedAll} de {totalExpectedAll} tareas semanales
            </p>
          </div>
        </Card>

        {/* Stars in Circulation */}
        <Card className="p-4 sm:p-5 border-amber-200/70 dark:border-amber-900/50 bg-gradient-to-br from-amber-50/50 via-white to-amber-50/20 dark:from-amber-950/20 dark:via-gray-900 dark:to-amber-950/10 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
              Estrellas Acumuladas
            </span>
            <div className="p-2 bg-amber-500 text-white rounded-xl shadow-2xs">
              <Star className="w-4 h-4 fill-white" />
            </div>
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-1">
              <span>{totalCirculatingStars}</span>
              <span className="text-xl">⭐</span>
            </span>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Listas para canje de metas
            </p>
          </div>
        </Card>

        {/* Pending Reviews */}
        <Link to="/admin/revision" className="block group">
          <Card className="p-4 sm:p-5 border-gray-200 dark:border-gray-800 hover:border-amber-400 transition-all shadow-xs flex flex-col justify-between h-full bg-white dark:bg-gray-900">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Cola de Revisión
              </span>
              <div className="p-2 bg-amber-500 text-white rounded-xl shadow-2xs group-hover:scale-105 transition-transform">
                <Camera className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-end justify-between">
              <div>
                <span className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  {pendingReviewCount}
                </span>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                  {pendingReviewCount === 1 ? 'Foto por revisar' : 'Fotos por revisar'}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition-transform" />
            </div>
          </Card>
        </Link>

        {/* Active Tasks & Habits */}
        <Link to="/admin/tareas" className="block group">
          <Card className="p-4 sm:p-5 border-gray-200 dark:border-gray-800 hover:border-blue-400 transition-all shadow-xs flex flex-col justify-between h-full bg-white dark:bg-gray-900">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Hábitos Activos
              </span>
              <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-2xs group-hover:scale-105 transition-transform">
                <CheckSquare className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-end justify-between">
              <div>
                <span className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                  {activeTasksCount}
                </span>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                  {hijos.length} {hijos.length === 1 ? 'hijo asignado' : 'hijos asignados'}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition-transform" />
            </div>
          </Card>
        </Link>
      </div>

      {/* 2. Rendimiento & Estrellas por Hijo */}
      <Card className="p-5 sm:p-6 space-y-4 border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-bold text-base text-gray-900 dark:text-white">
              Cumplimiento & Estrellas por Hijo
            </h2>
          </div>
          <span className="text-xs text-gray-400">Últimos 7 días</span>
        </div>

        {weeklyStats.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-6">
            Cargando estadísticas de los hijos...
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {weeklyStats.map((stat) => {
              const matchedHijo = hijos.find((h) => h.id === stat.userId)
              const childSummary = summaries[stat.userId] || {
                saldoActual: 0,
                ganadasHoy: 0,
                ganadasSemana: 0,
                ganadasMes: 0,
              }

              return (
                <div
                  key={stat.userId}
                  className="p-4 rounded-2xl border border-gray-200/80 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/40 space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0"
                        style={{ backgroundColor: matchedHijo?.avatarColor || '#10b981' }}
                      >
                        {stat.userName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                          {stat.userName}
                        </h3>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          +{childSummary.ganadasSemana} ⭐ esta semana · +{childSummary.ganadasMes} ⭐ este mes
                        </p>
                      </div>
                    </div>

                    {/* Star Pill with Quick Adjust Action */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (matchedHijo) setSelectedChildForStars(matchedHijo)
                      }}
                      className="gap-1 text-xs py-1 px-2.5 h-auto border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-black hover:bg-amber-100/80 shadow-2xs shrink-0"
                      title="Gestionar, penalizar o canjear estrellas"
                    >
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      <span>{childSummary.saldoActual} ⭐</span>
                    </Button>
                  </div>

                  {/* Compliance Progress & Breakdown */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">
                        <strong className="text-emerald-600 dark:text-emerald-400">{stat.totalApproved}</strong> hechas · <strong className="text-amber-600 dark:text-amber-400">{stat.totalPendingReview}</strong> en revisión · <strong className="text-red-500">{stat.totalRejected}</strong> rechazadas
                      </span>
                      <span className="font-black text-gray-900 dark:text-white">
                        {stat.compliancePercentage}%
                      </span>
                    </div>

                    <div className="w-full bg-gray-200 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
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
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* 3. Tendencia de Productividad Semanal (Mini Gráfico de Barras) */}
      <Card className="p-5 sm:p-6 space-y-4 border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-base text-gray-900 dark:text-white">
              Tendencia de Cumplimiento Semanal
            </h2>
          </div>
          <span className="text-xs text-gray-400">Últimos 7 días</span>
        </div>

        <div className="grid grid-cols-7 gap-2 pt-2">
          {dailyTrends.map((day) => (
            <div
              key={day.dateStr}
              className={`p-2 sm:p-3 rounded-xl border flex flex-col items-center justify-between text-center transition-all ${
                day.isToday
                  ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 shadow-2xs font-bold'
                  : 'border-gray-100 dark:border-gray-800 bg-gray-50/40 dark:bg-gray-900/30'
              }`}
            >
              <span className={`text-[10px] sm:text-xs uppercase ${day.isToday ? 'text-blue-600 dark:text-blue-400 font-black' : 'text-gray-400'}`}>
                {day.dayName}
              </span>

              {/* Bar Visual */}
              <div className="w-full bg-gray-200 dark:bg-gray-800 h-16 sm:h-20 rounded-lg flex items-end overflow-hidden my-2 p-0.5">
                <div
                  className={`w-full rounded-md transition-all duration-500 ${
                    day.percentage >= 80
                      ? 'bg-emerald-500'
                      : day.percentage >= 50
                      ? 'bg-blue-500'
                      : day.percentage > 0
                      ? 'bg-amber-500'
                      : 'bg-transparent'
                  }`}
                  style={{ height: `${Math.max(day.percentage > 0 ? 15 : 0, day.percentage)}%` }}
                />
              </div>

              <span className="text-xs sm:text-sm font-black text-gray-900 dark:text-white">
                {day.approvedCount}
              </span>
              <span className="text-[9px] text-gray-400 truncate">
                {day.formattedDate}
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* 4. Diagnóstico de Hábitos & Tareas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Habits */}
        <Card className="p-5 space-y-3.5 border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-2.5">
            <Award className="w-4 h-4 text-emerald-500" />
            <h3>Hábitos Más Consolidados</h3>
          </div>

          {topHabits.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">
              Aún no hay suficientes tareas evaluadas.
            </p>
          ) : (
            <div className="space-y-2.5">
              {topHabits.map((item, idx) => (
                <div
                  key={item.taskId}
                  className="p-3 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-emerald-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 dark:text-white truncate">
                        {item.titulo}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {item.approvedCount} veces aprobada · ⭐ {item.estrellas} pts
                      </p>
                    </div>
                  </div>

                  <span className="font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 rounded-md text-[11px] shrink-0">
                    {item.approvalRate}% éxito
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Friction Habits */}
        <Card className="p-5 space-y-3.5 border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h3>Hábitos con Mayor Fricción</h3>
          </div>

          {frictionHabits.length === 0 ? (
            <div className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-900/40 text-center text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>¡Excelente! No hay tareas con alta tasa de rechazo.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {frictionHabits.map((item) => (
                <div
                  key={item.taskId}
                  className="p-3 rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white truncate">
                      {item.titulo}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      {item.rejectedCount} rechazos · {item.approvedCount} aprobaciones
                    </p>
                  </div>

                  <span className="font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 rounded-md text-[11px] shrink-0">
                    {item.approvalRate}% éxito
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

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

