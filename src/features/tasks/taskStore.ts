import { create } from 'zustand'
import { format, getDay } from 'date-fns'
import { db } from '@/db'
import type { Task, Completion, SyncQueueItem } from '@/types'

export interface CompletedTaskEntry {
  task: Task
  completion: Completion
}

interface TaskState {
  pendingTasks: Task[]
  completedTasks: CompletedTaskEntry[]
  isLoading: boolean
  error: string | null
  loadTodayTasks: (userId: string) => Promise<void>
  completeTask: (taskId: string, userId: string, photoBlob: Blob) => Promise<{ success: boolean; error?: string }>
}

export const useTaskStore = create<TaskState>((set, get) => ({
  pendingTasks: [],
  completedTasks: [],
  isLoading: false,
  error: null,

  loadTodayTasks: async (userId: string) => {
    set({ isLoading: true, error: null })
    try {
      const now = new Date()
      const todayDate = format(now, 'yyyy-MM-dd')
      const currentDayOfWeek = getDay(now) // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado

      // Vercel Best Practice: async-parallel - Eliminate waterfalls with Promise.all
      const [userTasks, todayCompletions] = await Promise.all([
        db.tasks
          .where('asignadoA')
          .equals(userId)
          .filter((task) => task.activo)
          .toArray(),
        db.completions
          .where('userId')
          .equals(userId)
          .filter((comp) => comp.fecha === todayDate)
          .toArray(),
      ])

      // Vercel Best Practice: js-set-map-lookups - O(1) Map lookup
      const completionMap = new Map<string, Completion>()
      for (const comp of todayCompletions) {
        completionMap.set(comp.taskId, comp)
      }

      // Vercel Best Practice: js-combine-iterations - Filter and partition in a single pass
      const pending: Task[] = []
      const completed: CompletedTaskEntry[] = []

      for (const task of userTasks) {
        const isForToday =
          task.frecuencia === 'diaria' ||
          (task.frecuencia === 'dias_especificos' &&
            Array.isArray(task.diasSemana) &&
            task.diasSemana.includes(currentDayOfWeek))

        if (isForToday) {
          const completion = completionMap.get(task.id)
          if (completion) {
            completed.push({ task, completion })
          } else {
            pending.push(task)
          }
        }
      }

      set({
        pendingTasks: pending,
        completedTasks: completed,
        isLoading: false,
      })
    } catch (err) {
      console.error('Error loading today tasks:', err)
      set({
        isLoading: false,
        error: 'No se pudieron cargar las tareas del día',
      })
    }
  },

  completeTask: async (taskId: string, userId: string, photoBlob: Blob) => {
    try {
      const now = new Date()
      const fecha = format(now, 'yyyy-MM-dd')
      const horaCompletado = format(now, 'HH:mm:ss')
      const completionId = `comp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`

      // 1. Create Completion in Dexie IndexedDB
      const newCompletion: Completion = {
        id: completionId,
        taskId,
        userId,
        fecha,
        horaCompletado,
        fotoLocalBlob: photoBlob,
        estado: 'pendiente_revision',
        sincronizado: false,
        createdAt: now.toISOString(),
      }

      // 2. Enqueue item in syncQueue for remote sync
      const syncItem: SyncQueueItem = {
        id: `sync-comp-${completionId}`,
        tipo: 'completion',
        payload: {
          completionId,
          taskId,
          userId,
          fecha,
          horaCompletado,
        },
        intentos: 0,
      }

      // Vercel Best Practice: async-parallel - Write completion and syncQueue in parallel
      await Promise.all([
        db.completions.add(newCompletion),
        db.syncQueue.add(syncItem),
      ])

      // 3. Refresh today tasks in memory
      await get().loadTodayTasks(userId)

      return { success: true }
    } catch (err) {
      console.error('Error completing task:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al registrar el cumplimiento',
      }
    }
  },
}))
