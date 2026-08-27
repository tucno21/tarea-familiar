export type UserRole = 'admin' | 'hijo'

export interface User {
  id: string
  username: string
  passwordHash: string
  role: UserRole
  nombre: string
  avatarColor?: string
}

export type Frequency = 'diaria' | 'dias_especificos'

export interface Task {
  id: string
  titulo: string
  descripcion?: string
  frecuencia: Frequency
  diasSemana?: number[] // (0=domingo...6=sábado, solo si frecuencia es 'dias_especificos')
  asignadoA: string | string[] // (userId del hijo o array de userIds/todos)
  activo: boolean
  requiereFoto?: boolean // true by default; if false, child can complete with 1 tap without camera
  createdAt: string
  updatedAt: string
}

export type CompletionStatus = 'pendiente_revision' | 'aprobado' | 'rechazado'

export interface Completion {
  id: string
  taskId: string
  userId: string
  fecha: string // (YYYY-MM-DD)
  horaCompletado: string
  fotoLocalBlob?: Blob
  fotoRemotaUrl?: string
  estado: CompletionStatus
  sincronizado: boolean
  comentarioAdmin?: string
  tituloActividadExtra?: string
  createdAt: string
}

export interface SyncQueueItem {
  id: string
  tipo: 'completion' | 'task' | 'user'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: any
  intentos: number
  ultimoIntento?: string
  error?: string
}
