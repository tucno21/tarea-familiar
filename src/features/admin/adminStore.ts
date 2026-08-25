import { create } from 'zustand'
import { db } from '@/db'
import type { Task, Completion, User, SyncQueueItem, Frequency } from '@/types'

export interface EnrichedCompletion {
  completion: Completion
  task?: Task
  user?: User
}

export interface ChildComplianceStats {
  userId: string
  userName: string
  totalExpected: number
  totalApproved: number
  totalPendingReview: number
  totalRejected: number
  compliancePercentage: number
}

interface AdminState {
  tasks: Task[]
  hijos: User[]
  pendingCompletions: EnrichedCompletion[]
  allCompletions: EnrichedCompletion[]
  isLoading: boolean
  error: string | null

  // Task actions
  loadTasks: () => Promise<void>
  loadHijos: () => Promise<void>
  createTask: (data: {
    titulo: string
    descripcion?: string
    frecuencia: Frequency
    diasSemana?: number[]
    asignadoA: string
  }) => Promise<{ success: boolean; taskId?: string; error?: string }>
  updateTask: (
    id: string,
    updates: Partial<Omit<Task, 'id' | 'createdAt'>>
  ) => Promise<{ success: boolean; error?: string }>
  toggleTaskActive: (id: string) => Promise<void>

  // Review & Completion actions
  loadPendingCompletions: () => Promise<void>
  loadAllCompletions: () => Promise<void>
  approveCompletion: (completionId: string) => Promise<{ success: boolean; error?: string }>
  rejectCompletion: (
    completionId: string,
    comentarioAdmin?: string
  ) => Promise<{ success: boolean; error?: string }>

  // Analytics
  getWeeklyStats: () => Promise<ChildComplianceStats[]>
}

export const useAdminStore = create<AdminState>((set, get) => ({
  tasks: [],
  hijos: [],
  pendingCompletions: [],
  allCompletions: [],
  isLoading: false,
  error: null,

  loadHijos: async () => {
    try {
      const hijos = await db.users.where('role').equals('hijo').toArray()
      set({ hijos })
    } catch (err) {
      console.error('Error loading hijos:', err)
    }
  },

  loadTasks: async () => {
    set({ isLoading: true, error: null })
    try {
      const tasks = await db.tasks.toArray()
      set({ tasks, isLoading: false })
    } catch (err) {
      console.error('Error loading tasks:', err)
      set({ isLoading: false, error: 'Error al cargar tareas' })
    }
  },

  createTask: async (data) => {
    try {
      const now = new Date().toISOString()
      const newTask: Task = {
        id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        titulo: data.titulo.trim(),
        descripcion: data.descripcion?.trim() || undefined,
        frecuencia: data.frecuencia,
        diasSemana: data.frecuencia === 'dias_especificos' ? data.diasSemana : undefined,
        asignadoA: data.asignadoA,
        activo: true,
        createdAt: now,
        updatedAt: now,
      }

      await db.tasks.add(newTask)

      // Enqueue sync item
      const syncItem: SyncQueueItem = {
        id: `sync-task-${newTask.id}`,
        tipo: 'task',
        payload: { action: 'create', task: newTask },
        intentos: 0,
      }
      await db.syncQueue.add(syncItem)

      await get().loadTasks()
      return { success: true, taskId: newTask.id }
    } catch (err) {
      console.error('Error creating task:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al crear la tarea',
      }
    }
  },

  updateTask: async (id, updates) => {
    try {
      const now = new Date().toISOString()
      const payload = {
        ...updates,
        updatedAt: now,
      }
      await db.tasks.update(id, payload)

      // Enqueue sync item
      const syncItem: SyncQueueItem = {
        id: `sync-task-upd-${id}-${Date.now()}`,
        tipo: 'task',
        payload: { action: 'update', taskId: id, updates: payload },
        intentos: 0,
      }
      await db.syncQueue.add(syncItem)

      await get().loadTasks()
      return { success: true }
    } catch (err) {
      console.error('Error updating task:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al actualizar la tarea',
      }
    }
  },

  toggleTaskActive: async (id) => {
    try {
      const task = await db.tasks.get(id)
      if (!task) return

      const updatedActivo = !task.activo
      const now = new Date().toISOString()

      await db.tasks.update(id, {
        activo: updatedActivo,
        updatedAt: now,
      })

      const syncItem: SyncQueueItem = {
        id: `sync-task-toggle-${id}-${Date.now()}`,
        tipo: 'task',
        payload: { action: 'toggleActive', taskId: id, activo: updatedActivo },
        intentos: 0,
      }
      await db.syncQueue.add(syncItem)

      await get().loadTasks()
    } catch (err) {
      console.error('Error toggling task active status:', err)
    }
  },

  loadPendingCompletions: async () => {
    set({ isLoading: true, error: null })
    try {
      const [completions, tasks, users] = await Promise.all([
        db.completions.where('estado').equals('pendiente_revision').toArray(),
        db.tasks.toArray(),
        db.users.toArray(),
      ])

      const taskMap = new Map(tasks.map((t) => [t.id, t]))
      const userMap = new Map(users.map((u) => [u.id, u]))

      const enriched: EnrichedCompletion[] = completions.map((comp) => ({
        completion: comp,
        task: taskMap.get(comp.taskId),
        user: userMap.get(comp.userId),
      }))

      // Sort newest first
      enriched.sort((a, b) => {
        const timeA = new Date(`${a.completion.fecha}T${a.completion.horaCompletado || '00:00:00'}`).getTime()
        const timeB = new Date(`${b.completion.fecha}T${b.completion.horaCompletado || '00:00:00'}`).getTime()
        return timeB - timeA
      })

      set({ pendingCompletions: enriched, isLoading: false })
    } catch (err) {
      console.error('Error loading pending completions:', err)
      set({ isLoading: false, error: 'Error al cargar revisiones pendientes' })
    }
  },

  approveCompletion: async (completionId) => {
    try {
      await db.completions.update(completionId, {
        estado: 'aprobado',
        sincronizado: false,
      })

      const syncItem: SyncQueueItem = {
        id: `sync-review-appr-${completionId}-${Date.now()}`,
        tipo: 'completion',
        payload: { action: 'review', completionId, estado: 'aprobado' },
        intentos: 0,
      }
      await db.syncQueue.add(syncItem)

      await get().loadPendingCompletions()
      return { success: true }
    } catch (err) {
      console.error('Error approving completion:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al aprobar',
      }
    }
  },

  rejectCompletion: async (completionId, comentarioAdmin) => {
    try {
      await db.completions.update(completionId, {
        estado: 'rechazado',
        comentarioAdmin: comentarioAdmin?.trim() || undefined,
        sincronizado: false,
      })

      const syncItem: SyncQueueItem = {
        id: `sync-review-rej-${completionId}-${Date.now()}`,
        tipo: 'completion',
        payload: {
          action: 'review',
          completionId,
          estado: 'rechazado',
          comentarioAdmin: comentarioAdmin?.trim(),
        },
        intentos: 0,
      }
      await db.syncQueue.add(syncItem)

      await get().loadPendingCompletions()
      return { success: true }
    } catch (err) {
      console.error('Error rejecting completion:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al rechazar',
      }
    }
  },

  loadAllCompletions: async () => {
    set({ isLoading: true, error: null })
    try {
      const [completions, tasks, users] = await Promise.all([
        db.completions.toArray(),
        db.tasks.toArray(),
        db.users.toArray(),
      ])

      const taskMap = new Map(tasks.map((t) => [t.id, t]))
      const userMap = new Map(users.map((u) => [u.id, u]))

      const enriched: EnrichedCompletion[] = completions.map((comp) => ({
        completion: comp,
        task: taskMap.get(comp.taskId),
        user: userMap.get(comp.userId),
      }))

      // Sort newest first
      enriched.sort((a, b) => {
        const timeA = new Date(`${a.completion.fecha}T${a.completion.horaCompletado || '00:00:00'}`).getTime()
        const timeB = new Date(`${b.completion.fecha}T${b.completion.horaCompletado || '00:00:00'}`).getTime()
        return timeB - timeA
      })

      set({ allCompletions: enriched, isLoading: false })
    } catch (err) {
      console.error('Error loading all completions:', err)
      set({ isLoading: false, error: 'Error al cargar el historial' })
    }
  },

  getWeeklyStats: async () => {
    try {
      const [hijos, tasks, completions] = await Promise.all([
        db.users.where('role').equals('hijo').toArray(),
        db.tasks.where('activo').equals(1).toArray(), // or filter(t => t.activo)
        db.completions.toArray(),
      ])

      // Calculate stats for each child over recent days
      const stats: ChildComplianceStats[] = hijos.map((hijo) => {
        const hijoCompletions = completions.filter((c) => c.userId === hijo.id)
        const totalApproved = hijoCompletions.filter((c) => c.estado === 'aprobado').length
        const totalPendingReview = hijoCompletions.filter((c) => c.estado === 'pendiente_revision').length
        const totalRejected = hijoCompletions.filter((c) => c.estado === 'rechazado').length

        // Estimate expected based on active tasks
        const hijoTasks = tasks.filter((t) => t.asignadoA === hijo.id && t.activo)
        // Approximate 7 days for daily tasks
        const estimatedWeekly = hijoTasks.reduce((acc, t) => {
          if (t.frecuencia === 'diaria') return acc + 7
          if (t.frecuencia === 'dias_especificos' && t.diasSemana) {
            return acc + t.diasSemana.length
          }
          return acc + 1
        }, 0)

        const totalExpected = Math.max(estimatedWeekly, totalApproved + totalPendingReview + totalRejected, 1)
        const compliancePercentage = Math.round((totalApproved / totalExpected) * 100)

        return {
          userId: hijo.id,
          userName: hijo.nombre,
          totalExpected,
          totalApproved,
          totalPendingReview,
          totalRejected,
          compliancePercentage: Math.min(compliancePercentage, 100),
        }
      })

      return stats
    } catch (err) {
      console.error('Error calculating weekly stats:', err)
      return []
    }
  },
}))
