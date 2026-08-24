import Dexie, { type EntityTable } from 'dexie'
import type { Task, TaskCompletion, User } from '@/types'

export interface SyncQueueItem {
  id: string
  action: 'create_task' | 'update_task' | 'submit_completion' | 'review_completion'
  payload: Record<string, unknown>
  createdAt: string
  retryCount: number
}

// Initial seed users (1 Admin + 1 Hijo inicial)
export const DEFAULT_USERS: User[] = [
  {
    id: 'user-admin',
    name: 'Papá',
    role: 'admin',
    pin: '1234',
    color: '#3b82f6',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'user-hijo-1',
    name: 'Hijo 1',
    role: 'hijo',
    pin: '1111',
    color: '#10b981',
    createdAt: new Date().toISOString(),
  },
]

// IndexedDB database definition using Dexie
export class FamilyTasksDB extends Dexie {
  users!: EntityTable<User, 'id'>
  tasks!: EntityTable<Task, 'id'>
  completions!: EntityTable<TaskCompletion, 'id'>
  syncQueue!: EntityTable<SyncQueueItem, 'id'>

  constructor() {
    super('FamilyTasksDB')
    this.version(1).stores({
      users: 'id, role',
      tasks: 'id, assignedTo',
      completions: 'id, taskId, userId, date, status, syncStatus',
      syncQueue: 'id, action, createdAt',
    })
  }
}

export const db = new FamilyTasksDB()

// Initialize and seed default users if none exist
export async function initDatabase(): Promise<void> {
  const userCount = await db.users.count()
  if (userCount === 0) {
    await db.users.bulkAdd(DEFAULT_USERS)
  }
}
