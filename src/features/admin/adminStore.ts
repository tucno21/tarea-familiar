import { create } from 'zustand'
import { db, hashPassword } from '@/db'
import { isTaskAssignedToChild } from '@/lib/utils'
import { useAuthStore } from '@/features/auth'
import { awardStarsForCompletion } from '@/features/stars'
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
  users: User[]
  hijos: User[]
  adminUser: User | null
  pendingCompletions: EnrichedCompletion[]
  allCompletions: EnrichedCompletion[]
  isLoading: boolean
  error: string | null

  // User Management
  loadUsers: () => Promise<void>
  createChild: (data: {
    nombre: string
    username: string
    password: string
    avatarColor?: string
  }) => Promise<{ success: boolean; error?: string }>
  updateChild: (
    id: string,
    data: {
      nombre?: string
      username?: string
      password?: string
      avatarColor?: string
    }
  ) => Promise<{ success: boolean; error?: string }>
  deleteChild: (id: string) => Promise<{ success: boolean; error?: string }>
  updateAdminProfile: (data: {
    nombre: string
    username: string
    password?: string
    avatarColor?: string
  }) => Promise<{ success: boolean; error?: string }>

  // Task actions
  loadTasks: () => Promise<void>
  loadHijos: () => Promise<void>
  createTask: (data: {
    titulo: string
    descripcion?: string
    frecuencia: Frequency
    diasSemana?: number[]
    asignadoA: string | string[]
    requiereFoto?: boolean
    estrellas?: number
  }) => Promise<{ success: boolean; taskId?: string; error?: string }>
  updateTask: (
    id: string,
    updates: Partial<Omit<Task, 'id' | 'createdAt'>>
  ) => Promise<{ success: boolean; error?: string }>
  deleteTask: (id: string) => Promise<{ success: boolean; error?: string }>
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
  users: [],
  hijos: [],
  adminUser: null,
  pendingCompletions: [],
  allCompletions: [],
  isLoading: false,
  error: null,

  // Vercel Best Practice: js-combine-iterations - Single pass partitioning
  loadUsers: async () => {
    try {
      const allUsers = await db.users.toArray()
      const hijos: User[] = []
      let adminUser: User | null = null

      for (const u of allUsers) {
        if (u.role === 'hijo') {
          hijos.push(u)
        } else if (u.role === 'admin' && !adminUser) {
          adminUser = u
        }
      }

      set({ users: allUsers, hijos, adminUser })
    } catch (err) {
      console.error('Error loading users in adminStore:', err)
    }
  },

  createChild: async (data) => {
    try {
      const normalizedUsername = data.username.trim().toLowerCase()
      if (!normalizedUsername) {
        return { success: false, error: 'El nombre de usuario es obligatorio' }
      }
      if (!data.nombre.trim()) {
        return { success: false, error: 'El nombre del hijo es obligatorio' }
      }
      if (!data.password.trim()) {
        return { success: false, error: 'La contraseña es obligatoria' }
      }

      // Check if username already exists
      const existing = await db.users
        .where('username')
        .equals(normalizedUsername)
        .first()

      if (existing) {
        return { success: false, error: `El usuario "${normalizedUsername}" ya existe` }
      }

      const pHash = await hashPassword(data.password.trim())
      const newChild: User = {
        id: `user-hijo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        username: normalizedUsername,
        passwordHash: pHash,
        role: 'hijo',
        nombre: data.nombre.trim(),
        avatarColor: data.avatarColor || '#10b981',
      }

      const syncItem: SyncQueueItem = {
        id: `sync-user-add-${newChild.id}`,
        tipo: 'user',
        payload: { action: 'create', user: newChild },
        intentos: 0,
      }

      // Vercel Best Practice: async-parallel - Write in parallel
      await Promise.all([
        db.users.add(newChild),
        db.syncQueue.add(syncItem),
      ])

      await get().loadUsers()
      return { success: true }
    } catch (err) {
      console.error('Error creating child:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al crear hijo',
      }
    }
  },

  updateChild: async (id, data) => {
    try {
      const user = await db.users.get(id)
      if (!user) {
        return { success: false, error: 'Usuario no encontrado' }
      }
      if (user.role !== 'hijo') {
        return { success: false, error: 'Solo se pueden editar usuarios con rol hijo desde esta opción' }
      }

      const updates: Partial<User> = {}

      if (data.nombre && data.nombre.trim()) {
        updates.nombre = data.nombre.trim()
      }

      if (data.username && data.username.trim()) {
        const norm = data.username.trim().toLowerCase()
        if (norm !== user.username) {
          const existing = await db.users.where('username').equals(norm).first()
          if (existing) {
            return { success: false, error: `El usuario "${norm}" ya está en uso` }
          }
          updates.username = norm
        }
      }

      if (data.password && data.password.trim()) {
        updates.passwordHash = await hashPassword(data.password.trim())
      }

      if (data.avatarColor) {
        updates.avatarColor = data.avatarColor
      }

      const syncItem: SyncQueueItem = {
        id: `sync-user-upd-${id}-${Date.now()}`,
        tipo: 'user',
        payload: { action: 'update', userId: id, updates },
        intentos: 0,
      }

      await Promise.all([
        db.users.update(id, updates),
        db.syncQueue.add(syncItem),
      ])

      await get().loadUsers()
      return { success: true }
    } catch (err) {
      console.error('Error updating child:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al actualizar hijo',
      }
    }
  },

  deleteChild: async (id) => {
    try {
      const user = await db.users.get(id)
      if (!user) {
        return { success: false, error: 'Usuario no encontrado' }
      }
      if (user.role === 'admin') {
        return { success: false, error: 'No se puede eliminar la cuenta del administrador' }
      }

      // Deactivate solely-assigned tasks instead of breaking relational data
      const allTasks = await db.tasks.toArray()
      const childTasks = allTasks.filter((t) => isTaskAssignedToChild(t, id, user.username))
      const deactivations = childTasks.map((t) => db.tasks.update(t.id, { activo: false }))

      const syncItem: SyncQueueItem = {
        id: `sync-user-del-${id}-${Date.now()}`,
        tipo: 'user',
        payload: { action: 'delete', userId: id },
        intentos: 0,
      }

      await Promise.all([
        ...deactivations,
        db.users.delete(id),
        db.syncQueue.add(syncItem),
      ])

      await get().loadUsers()
      return { success: true }
    } catch (err) {
      console.error('Error deleting child:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al eliminar hijo',
      }
    }
  },

  updateAdminProfile: async (data) => {
    try {
      const allUsers = await db.users.toArray()
      const admin = allUsers.find((u) => u.role === 'admin')
      if (!admin) {
        return { success: false, error: 'Cuenta de administrador no encontrada' }
      }

      const updates: Partial<User> = {}

      if (data.nombre && data.nombre.trim()) {
        updates.nombre = data.nombre.trim()
      }

      if (data.username && data.username.trim()) {
        const norm = data.username.trim().toLowerCase()
        if (norm !== admin.username) {
          const existing = await db.users.where('username').equals(norm).first()
          if (existing && existing.id !== admin.id) {
            return { success: false, error: `El usuario "${norm}" ya está en uso` }
          }
          updates.username = norm
        }
      }

      if (data.password && data.password.trim()) {
        updates.passwordHash = await hashPassword(data.password.trim())
      }

      if (data.avatarColor) {
        updates.avatarColor = data.avatarColor
      }

      // Update current session user in authStore
      const updatedUser: User = {
        ...admin,
        ...updates,
      }
      useAuthStore.setState({ currentUser: updatedUser })

      const syncItem: SyncQueueItem = {
        id: `sync-user-upd-${admin.id}-${Date.now()}`,
        tipo: 'user',
        payload: { action: 'update', userId: admin.id, updates },
        intentos: 0,
      }

      await Promise.all([
        db.users.update(admin.id, updates),
        db.syncQueue.add(syncItem),
      ])

      await get().loadUsers()
      return { success: true }
    } catch (err) {
      console.error('Error updating admin profile:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al actualizar perfil',
      }
    }
  },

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
        requiereFoto: data.requiereFoto !== false,
        estrellas: Math.max(1, Math.min(5, data.estrellas || 1)),
        createdAt: now,
        updatedAt: now,
      }

      const syncItem: SyncQueueItem = {
        id: `sync-task-${newTask.id}`,
        tipo: 'task',
        payload: { action: 'create', task: newTask },
        intentos: 0,
      }

      await Promise.all([
        db.tasks.add(newTask),
        db.syncQueue.add(syncItem),
      ])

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

      const syncItem: SyncQueueItem = {
        id: `sync-task-upd-${id}-${Date.now()}`,
        tipo: 'task',
        payload: { action: 'update', taskId: id, updates: payload },
        intentos: 0,
      }

      await Promise.all([
        db.tasks.update(id, payload),
        db.syncQueue.add(syncItem),
      ])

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

  deleteTask: async (id) => {
    try {
      const syncItem: SyncQueueItem = {
        id: `sync-task-del-${id}-${Date.now()}`,
        tipo: 'task',
        payload: { action: 'delete', taskId: id },
        intentos: 0,
      }

      await Promise.all([
        db.tasks.delete(id),
        db.syncQueue.add(syncItem),
      ])

      await get().loadTasks()
      return { success: true }
    } catch (err) {
      console.error('Error deleting task:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al eliminar la tarea',
      }
    }
  },

  toggleTaskActive: async (id) => {
    try {
      const task = await db.tasks.get(id)
      if (!task) return

      const updatedActivo = !task.activo
      const now = new Date().toISOString()

      const syncItem: SyncQueueItem = {
        id: `sync-task-toggle-${id}-${Date.now()}`,
        tipo: 'task',
        payload: { action: 'toggleActive', taskId: id, activo: updatedActivo },
        intentos: 0,
      }

      await Promise.all([
        db.tasks.update(id, { activo: updatedActivo, updatedAt: now }),
        db.syncQueue.add(syncItem),
      ])

      await get().loadTasks()
    } catch (err) {
      console.error('Error toggling task active status:', err)
    }
  },

  loadPendingCompletions: async () => {
    set({ isLoading: true, error: null })
    try {
      // Vercel Best Practice: async-parallel - Parallel DB queries
      const [completions, tasks, users] = await Promise.all([
        db.completions.where('estado').equals('pendiente_revision').toArray(),
        db.tasks.toArray(),
        db.users.toArray(),
      ])

      // Vercel Best Practice: js-set-map-lookups - O(1) lookups with Maps
      const taskMap = new Map(tasks.map((t) => [t.id, t]))
      const userMap = new Map(users.map((u) => [u.id, u]))

      const enriched: EnrichedCompletion[] = completions.map((comp) => {
        let task = taskMap.get(comp.taskId)
        if (!task && (comp.tituloActividadExtra || comp.taskId?.startsWith('extra-'))) {
          task = {
            id: comp.taskId,
            titulo: comp.tituloActividadExtra || 'Actividad Extra',
            descripcion: 'Actividad espontánea registrada por el hijo',
            frecuencia: 'diaria',
            asignadoA: comp.userId,
            activo: true,
            requiereFoto: Boolean(comp.fotoLocalBlob || comp.fotoRemotaUrl),
            createdAt: comp.createdAt,
            updatedAt: comp.createdAt,
          }
        }
        return {
          completion: comp,
          task,
          user: userMap.get(comp.userId),
        }
      })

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
      const comp = await db.completions.get(completionId)
      let taskTitle = 'Actividad'
      let estrellas = 1

      if (comp) {
        if (comp.taskId) {
          const t = await db.tasks.get(comp.taskId)
          if (t) {
            taskTitle = t.titulo
            estrellas = Math.max(1, Math.min(5, t.estrellas || 1))
          }
        }
        if (comp.tituloActividadExtra) {
          taskTitle = comp.tituloActividadExtra
        }

        // Award stars transaction for the child
        await awardStarsForCompletion(
          completionId,
          comp.userId,
          estrellas,
          taskTitle,
          comp.fecha
        )
      }

      const syncItem: SyncQueueItem = {
        id: `sync-review-appr-${completionId}-${Date.now()}`,
        tipo: 'completion',
        payload: {
          action: 'review',
          completionId,
          estado: 'aprobado',
          estrellasGanadas: estrellas,
        },
        intentos: 0,
      }

      await Promise.all([
        db.completions.update(completionId, {
          estado: 'aprobado',
          estrellasGanadas: estrellas,
          sincronizado: false,
        }),
        db.syncQueue.add(syncItem),
      ])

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

      await Promise.all([
        db.completions.update(completionId, {
          estado: 'rechazado',
          comentarioAdmin: comentarioAdmin?.trim() || undefined,
          sincronizado: false,
        }),
        db.syncQueue.add(syncItem),
      ])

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

      const enriched: EnrichedCompletion[] = completions.map((comp) => {
        let task = taskMap.get(comp.taskId)
        if (!task && (comp.tituloActividadExtra || comp.taskId?.startsWith('extra-'))) {
          task = {
            id: comp.taskId,
            titulo: comp.tituloActividadExtra || 'Actividad Extra',
            descripcion: 'Actividad espontánea registrada por el hijo',
            frecuencia: 'diaria',
            asignadoA: comp.userId,
            activo: true,
            requiereFoto: Boolean(comp.fotoLocalBlob || comp.fotoRemotaUrl),
            createdAt: comp.createdAt,
            updatedAt: comp.createdAt,
          }
        }
        return {
          completion: comp,
          task,
          user: userMap.get(comp.userId),
        }
      })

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

  // Vercel Best Practice: js-combine-iterations & js-set-map-lookups
  getWeeklyStats: async () => {
    try {
      const [hijos, tasks, completions] = await Promise.all([
        db.users.where('role').equals('hijo').toArray(),
        db.tasks.toArray(),
        db.completions.toArray(),
      ])

      // Group completions by child in a single O(N) pass
      const statsByChild = new Map<string, { approved: number; pending: number; rejected: number }>()
      for (const c of completions) {
        let entry = statsByChild.get(c.userId)
        if (!entry) {
          entry = { approved: 0, pending: 0, rejected: 0 }
          statsByChild.set(c.userId, entry)
        }
        if (c.estado === 'aprobado') entry.approved++
        else if (c.estado === 'pendiente_revision') entry.pending++
        else if (c.estado === 'rechazado') entry.rejected++
      }

      // Calculate stats for each child (supporting tasks assigned to multiple children)
      const stats: ChildComplianceStats[] = hijos.map((hijo) => {
        const counts = statsByChild.get(hijo.id) || { approved: 0, pending: 0, rejected: 0 }
        const hijoTasks = tasks.filter(
          (t) => t.activo && isTaskAssignedToChild(t, hijo.id, hijo.username)
        )

        const estimatedWeekly = hijoTasks.reduce((acc, t) => {
          if (t.frecuencia === 'diaria') return acc + 7
          if (t.frecuencia === 'dias_especificos' && t.diasSemana) {
            return acc + t.diasSemana.length
          }
          return acc + 1
        }, 0)

        const totalExpected = Math.max(estimatedWeekly, counts.approved + counts.pending + counts.rejected, 1)
        const compliancePercentage = Math.round((counts.approved / totalExpected) * 100)

        return {
          userId: hijo.id,
          userName: hijo.nombre,
          totalExpected,
          totalApproved: counts.approved,
          totalPendingReview: counts.pending,
          totalRejected: counts.rejected,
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
