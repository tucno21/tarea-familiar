export type UserRole = 'admin' | 'hijo'

export interface User {
  id: string
  name: string
  role: UserRole
  pin: string
  avatar?: string
  color?: string
  createdAt?: string
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0: Sunday, 1: Monday, ...

export interface Task {
  id: string
  title: string
  description?: string
  assignedTo: string // userId or 'all'
  daysOfWeek: DayOfWeek[] // empty array or all days for daily
  points?: number
  createdAt: string
  updatedAt: string
}

export type CompletionStatus = 'pending_review' | 'approved' | 'rejected'

export interface TaskCompletion {
  id: string
  taskId: string
  userId: string
  date: string // YYYY-MM-DD
  photoUrl?: string
  photoBlob?: Blob
  status: CompletionStatus
  submittedAt: string
  reviewedAt?: string
  feedback?: string
  syncStatus: 'synced' | 'pending_upload' | 'failed'
}
