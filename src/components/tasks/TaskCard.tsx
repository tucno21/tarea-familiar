import { memo, type FC } from 'react'
import { Card, Button } from '@/components/ui'
import { Camera, Calendar } from 'lucide-react'
import type { Task } from '@/types'

interface TaskCardProps {
  task: Task
  onComplete: (task: Task) => void
}

export const TaskCard: FC<TaskCardProps> = memo(({ task, onComplete }) => {
  return (
    <Card className="p-4 sm:p-5 border-gray-200/80 dark:border-gray-800/80 hover:border-blue-300 dark:hover:border-blue-900/60 transition-all shadow-xs space-y-3.5">
      <div className="flex items-start justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <h3 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white leading-snug">
            {task.titulo}
          </h3>
          {task.descripcion ? (
            <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
              {task.descripcion}
            </p>
          ) : null}
        </div>

        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40">
          <Calendar className="w-3 h-3" />
          <span>{task.frecuencia === 'diaria' ? 'Diaria' : 'Días selec.'}</span>
        </span>
      </div>

      <div className="pt-2 border-t border-gray-100 dark:border-gray-800/60 flex justify-end">
        <Button
          onClick={() => onComplete(task)}
          className="w-full sm:w-auto gap-2 py-2 px-4 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 focus:ring-emerald-500 shadow-xs"
        >
          <Camera className="w-4 h-4" /> Marcar como hecha
        </Button>
      </div>
    </Card>
  )
})

TaskCard.displayName = 'TaskCard'

export default TaskCard
