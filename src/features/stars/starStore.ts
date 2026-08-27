import { create } from 'zustand'
import { db } from '@/db'
import type { StarTransaction, ChildStarSummary } from '@/types'
import {
  calculateChildStarSummary,
  adjustChildStars,
  resetChildStarsCounter,
} from './starService'
import { useSyncStore } from '@/features/sync/syncStore'

interface StarState {
  summaries: Record<string, ChildStarSummary> // keyed by userId
  transactions: Record<string, StarTransaction[]> // keyed by userId
  isLoading: boolean
  error: string | null

  loadChildStars: (userId: string) => Promise<ChildStarSummary>
  loadAllChildrenStars: (userIds: string[]) => Promise<void>
  adjustStars: (
    userId: string,
    cantidad: number,
    motivo: string,
    tipo?: 'penalidad' | 'ajuste_manual'
  ) => Promise<{ success: boolean; error?: string }>
  resetStars: (
    userId: string,
    motivo?: string
  ) => Promise<{ success: boolean; error?: string }>
}

export const useStarStore = create<StarState>((set, get) => ({
  summaries: {},
  transactions: {},
  isLoading: false,
  error: null,

  loadChildStars: async (userId: string) => {
    try {
      const summary = await calculateChildStarSummary(userId)
      const txs = await db.starTransactions
        .where('userId')
        .equals(userId)
        .reverse()
        .sortBy('createdAt')

      set((state) => ({
        summaries: { ...state.summaries, [userId]: summary },
        transactions: { ...state.transactions, [userId]: txs },
      }))

      return summary
    } catch (err) {
      console.error(`Error loading stars for user ${userId}:`, err)
      const fallback: ChildStarSummary = {
        userId,
        saldoActual: 0,
        ganadasHoy: 0,
        ganadasSemana: 0,
        ganadasMes: 0,
        totalHistorico: 0,
        penalidadesMes: 0,
        canjesRealizados: 0,
      }
      return fallback
    }
  },

  loadAllChildrenStars: async (userIds: string[]) => {
    set({ isLoading: true, error: null })
    try {
      const newSummaries: Record<string, ChildStarSummary> = {}
      const newTxs: Record<string, StarTransaction[]> = {}

      await Promise.all(
        userIds.map(async (uid) => {
          const summary = await calculateChildStarSummary(uid)
          const txs = await db.starTransactions
            .where('userId')
            .equals(uid)
            .reverse()
            .sortBy('createdAt')

          newSummaries[uid] = summary
          newTxs[uid] = txs
        })
      )

      set({
        summaries: newSummaries,
        transactions: newTxs,
        isLoading: false,
      })
    } catch (err) {
      console.error('Error loading all children stars:', err)
      set({ isLoading: false, error: 'Error al calcular estrellas' })
    }
  },

  adjustStars: async (userId, cantidad, motivo, tipo = 'ajuste_manual') => {
    try {
      await adjustChildStars(userId, cantidad, motivo, tipo)
      await get().loadChildStars(userId)

      // Trigger sync in background if online
      useSyncStore.getState().syncNow().catch(() => {})

      return { success: true }
    } catch (err) {
      console.error('Error adjusting stars:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al ajustar estrellas',
      }
    }
  },

  resetStars: async (userId, motivo) => {
    try {
      const res = await resetChildStarsCounter(userId, motivo)
      if (!res) {
        return { success: false, error: 'El hijo ya tiene 0 estrellas para reiniciar.' }
      }

      await get().loadChildStars(userId)

      // Trigger sync in background if online
      useSyncStore.getState().syncNow().catch(() => {})

      return { success: true }
    } catch (err) {
      console.error('Error resetting stars:', err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Error al reiniciar estrellas',
      }
    }
  },
}))
