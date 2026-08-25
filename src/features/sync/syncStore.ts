import { create } from 'zustand'
import { db } from '@/db'
import { runFullSync } from './syncService'

interface SyncState {
  isSyncing: boolean
  pendingCount: number
  lastSyncTime: string | null
  syncError: string | null
  isOnline: boolean
  setOnline: (online: boolean) => void
  updatePendingCount: () => Promise<void>
  syncNow: () => Promise<{ success: boolean; message?: string }>
}

export const useSyncStore = create<SyncState>((set, get) => ({
  isSyncing: false,
  pendingCount: 0,
  lastSyncTime: null,
  syncError: null,
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,

  setOnline: (isOnline: boolean) => {
    set({ isOnline })
    if (isOnline) {
      // Automatically trigger sync when coming back online
      get().syncNow()
    }
  },

  updatePendingCount: async () => {
    try {
      const count = await db.syncQueue.count()
      set({ pendingCount: count })
    } catch {
      set({ pendingCount: 0 })
    }
  },

  syncNow: async () => {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
    if (!isOnline) {
      await get().updatePendingCount()
      return {
        success: false,
        message: 'Sin conexión a internet. Los cambios se guardaron localmente.',
      }
    }

    set({ isSyncing: true, syncError: null })

    try {
      const result = await runFullSync()
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

      set({
        isSyncing: false,
        pendingCount: result.pendingItemsRemaining,
        lastSyncTime: now,
        syncError: result.success ? null : result.message || 'Sincronización parcial',
      })

      return result
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error de sincronización'
      set({
        isSyncing: false,
        syncError: errorMsg,
      })
      await get().updatePendingCount()
      return { success: false, message: errorMsg }
    }
  },
}))
