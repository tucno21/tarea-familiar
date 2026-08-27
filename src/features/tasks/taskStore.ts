import { create } from 'zustand'
import { format, getDay } from 'date-fns'
import { db } from '@/db'
import { normalizeDateString } from '@/features/sync/syncService'
import { isTaskAssignedToChild } from '@/lib/utils'
import type { Task, Completion, CompletionStatus, SyncQueueItem } from '@/types'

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
  completeTask: (taskId: string, userId: string, photoBlob?: Blob) => Promise<{ success: boolean; error?: string }>
  submitExtraTask: (userId: string, titulo: string, photoBlob?: Blob) => Promise<{ success: boolean; error?: string }>
}

function isDateToday(compFecha: unknown, todayDate: string): boolean {
  if (!compFecha || !todayDate) return false
  const clean = normalizeDateString(compFecha)
  return clean === todayDate || clean.startsWith(todayDate)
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

      // Lookup user info to support matching by either id or username
      const user = await db.users.get(userId)
      const username = user?.username?.toLowerCase()

      // Fetch all tasks and completions in parallel
      const [allTasks, allCompletions] = await Promise.all([
        db.tasks.toArray(),
        db.completions.toArray(),
      ])

      // 1. Filter tasks for this user (supports multiple children assignment)
      const userTasks = allTasks.filter((t) => {
        if (!t.activo) return false
        return isTaskAssignedToChild(t, userId, username)
      })

      // 2. Filter completions for this user on today's date
      const todayCompletions = allCompletions.filter((comp) => {
        const compUser = comp.userId?.toLowerCase()
        const userMatch = comp.userId === userId || (username && compUser === username)
        const dateMatch = isDateToday(comp.fecha, todayDate)
        return userMatch && dateMatch
      })

      // O(1) Map lookup of taskId -> completion
      const completionMap = new Map<string, Completion>()
      for (const comp of todayCompletions) {
        completionMap.set(comp.taskId, comp)
      }

      // 3. Partition into pending and completed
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

      // 4. Also add spontaneous extra activities completed today
      for (const comp of todayCompletions) {
        if (comp.tituloActividadExtra || comp.taskId.startsWith('extra-')) {
          const extraTask: Task = {
            id: comp.taskId,
            titulo: comp.tituloActividadExtra || 'Actividad Extra',
            descripcion: 'Actividad espontánea registrada hoy',
            frecuencia: 'diaria',
            asignadoA: userId,
            activo: true,
            requiereFoto: Boolean(comp.fotoLocalBlob || comp.fotoRemotaUrl),
            createdAt: comp.createdAt,
            updatedAt: comp.createdAt,
          }
          completed.push({ task: extraTask, completion: comp })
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

  completeTask: async (taskId: string, userId: string, photoBlob?: Blob) => {
    try {
      const now = new Date()
      const fecha = format(now, 'yyyy-MM-dd')
      const horaCompletado = format(now, 'HH:mm:ss')
      const completionId = `comp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`

      const task = await db.tasks.get(taskId)
      const hasPhoto = Boolean(photoBlob)
      const estado: CompletionStatus = !hasPhoto && task?.requiereFoto === false ? 'aprobado' : 'pendiente_revision'

      // 1. Create Completion in Dexie IndexedDB
      const newCompletion: Completion = {
        id: completionId,
        taskId,
        userId,
        fecha,
        horaCompletado,
        fotoLocalBlob: photoBlob,
        estado,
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

  submitExtraTask: async (userId: string, titulo: string, photoBlob?: Blob) => {
    try {
      const cleanTitle = titulo.trim()
      if (!cleanTitle) {
        return { success: false, error: 'Por favor describe la actividad realizada' }
      }

      const now = new Date()
      const fecha = format(now, 'yyyy-MM-dd')
      const horaCompletado = format(now, 'HH:mm:ss')
      const completionId = `comp-extra-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
      const taskId = `extra-${Date.now()}`

      // 1. Create Completion in Dexie IndexedDB with custom title
      const newCompletion: Completion = {
        id: completionId,
        taskId,
        userId,
        fecha,
        horaCompletado,
        fotoLocalBlob: photoBlob,
        estado: 'pendiente_revision',
        sincronizado: false,
        tituloActividadExtra: cleanTitle,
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
          tituloActividadExtra: cleanTitle,
        },
        intentos: 0,
      }

      await Promise.all([
        db.completions.add(newCompletion),
        db.syncQueue.add(syncItem),
      ])

      // 3. Refresh today tasks in memory
      await get().loadTodayTasks(userId)

      return { success: true }
    } catch (err) {
      console.error('Error submitting extra task:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al registrar actividad extra',
      }
    }
  },
}))
