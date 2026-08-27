import { db } from '@/db'
import type { StarTransaction, StarTransactionType, ChildStarSummary } from '@/types'
import { format, subDays, startOfMonth } from 'date-fns'

/**
 * Calcula el resumen de estrellas para un hijo específico:
 * - Saldo Actual (suma total de todas las transacciones, respetando canjes y penalidades)
 * - Ganadas Hoy (+ solo en la fecha de hoy)
 * - Ganadas Esta Semana (+ en los últimos 7 días)
 * - Ganadas Este Mes (+ desde el primer día del mes actual)
 * - Total Histórico (+ acumuladas de por vida)
 * - Penalidades del Mes
 * - Canjes Realizados (número de reinicios/canjes)
 */
export async function calculateChildStarSummary(userId: string): Promise<ChildStarSummary> {
  const transactions = await db.starTransactions.where('userId').equals(userId).toArray()

  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const sevenDaysAgoStr = format(subDays(new Date(), 6), 'yyyy-MM-dd')
  const monthStartStr = format(startOfMonth(new Date()), 'yyyy-MM-dd')

  let saldoActual = 0
  let ganadasHoy = 0
  let ganadasSemana = 0
  let ganadasMes = 0
  let totalHistorico = 0
  let penalidadesMes = 0
  let canjesRealizados = 0

  for (const tx of transactions) {
    saldoActual += tx.cantidad

    if (tx.cantidad > 0) {
      totalHistorico += tx.cantidad

      if (tx.fecha === todayStr) {
        ganadasHoy += tx.cantidad
      }
      if (tx.fecha >= sevenDaysAgoStr && tx.fecha <= todayStr) {
        ganadasSemana += tx.cantidad
      }
      if (tx.fecha >= monthStartStr) {
        ganadasMes += tx.cantidad
      }
    } else {
      if (tx.tipo === 'penalidad' && tx.fecha >= monthStartStr) {
        penalidadesMes += Math.abs(tx.cantidad)
      }
      if (tx.tipo === 'reinicio_canje') {
        canjesRealizados += 1
      }
    }
  }

  return {
    userId,
    saldoActual: Math.max(0, saldoActual),
    ganadasHoy,
    ganadasSemana,
    ganadasMes,
    totalHistorico,
    penalidadesMes,
    canjesRealizados,
  }
}

/**
 * Registra una transacción de estrellas en Dexie y la encola para sincronizar con Google Sheets.
 */
export async function recordStarTransaction(params: {
  userId: string
  tipo: StarTransactionType
  cantidad: number
  motivo: string
  completionId?: string
  fecha?: string
}): Promise<StarTransaction> {
  const now = new Date()
  const fecha = params.fecha || format(now, 'yyyy-MM-dd')

  const randomSuffix = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
  const tx: StarTransaction = {
    id: `star-${randomSuffix}`,
    userId: params.userId,
    tipo: params.tipo,
    cantidad: params.cantidad,
    motivo: params.motivo,
    completionId: params.completionId,
    fecha,
    createdAt: now.toISOString(),
    sincronizado: false,
  }

  await db.starTransactions.put(tx)

  // Queue for sync with Google Sheets
  await db.syncQueue.put({
    id: `sync-star-${tx.id}`,
    tipo: 'starTransaction',
    payload: {
      transaction: tx,
    },
    intentos: 0,
    ultimoIntento: undefined,
    error: undefined,
  })

  return tx
}

/**
 * Otorga estrellas por cumplimiento de tarea aprobado (evita duplicados con completionId).
 */
export async function awardStarsForCompletion(
  completionId: string,
  userId: string,
  cantidadEstrellas: number,
  taskTitle: string,
  completionFecha: string
): Promise<StarTransaction | null> {
  // Check if stars were already awarded for this completion
  const existing = await db.starTransactions
    .where('completionId')
    .equals(completionId)
    .first()

  if (existing) {
    return existing
  }

  return recordStarTransaction({
    userId,
    tipo: 'ganancia_tarea',
    cantidad: Math.max(1, Math.min(5, cantidadEstrellas)),
    motivo: `Tarea cumplida: ${taskTitle}`,
    completionId,
    fecha: completionFecha,
  })
}

/**
 * Aplica una penalidad o bonificación manual por el Coach.
 */
export async function adjustChildStars(
  userId: string,
  cantidad: number,
  motivo: string,
  tipo: 'penalidad' | 'ajuste_manual' = 'ajuste_manual'
): Promise<StarTransaction> {
  return recordStarTransaction({
    userId,
    tipo,
    cantidad,
    motivo,
  })
}

/**
 * Reinicia el contador de estrellas de un hijo (por ejemplo por canje de premio al alcanzar la meta).
 */
export async function resetChildStarsCounter(
  userId: string,
  motivo?: string
): Promise<StarTransaction | null> {
  const summary = await calculateChildStarSummary(userId)
  if (summary.saldoActual <= 0) {
    return null
  }

  return recordStarTransaction({
    userId,
    tipo: 'reinicio_canje',
    cantidad: -summary.saldoActual, // Deducts exact current balance to reach 0
    motivo: motivo?.trim() || `Premio canjeado: Meta de ${summary.saldoActual} estrellas alcanzada`,
  })
}
