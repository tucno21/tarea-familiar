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
  estrellas?: number // (1 a 5 estrellas otorgadas por cumplimiento, default: 1)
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
  estrellasGanadas?: number
  createdAt: string
}

export type StarTransactionType =
  | 'ganancia_tarea'
  | 'penalidad'
  | 'reinicio_canje'
  | 'ajuste_manual'

export interface StarTransaction {
  id: string
  userId: string
  tipo: StarTransactionType
  cantidad: number // positivo (+1..+5 o bono) o negativo (-N para penalidad o canje/reinicio)
  motivo: string
  completionId?: string
  fecha: string // (YYYY-MM-DD)
  createdAt: string
  sincronizado?: boolean
}

export interface ChildStarSummary {
  userId: string
  saldoActual: number
  ganadasHoy: number
  ganadasSemana: number
  ganadasMes: number
  totalHistorico: number
  penalidadesMes: number
  canjesRealizados: number
}

export interface SyncQueueItem {
  id: string
  tipo: 'completion' | 'task' | 'user' | 'starTransaction'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: any
  intentos: number
  ultimoIntento?: string
  error?: string
}
