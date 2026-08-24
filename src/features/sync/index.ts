import { apiClient } from '@/lib/axios'

export interface SyncResult {
  success: boolean
  message?: string
}

export async function syncPendingData(): Promise<SyncResult> {
  try {
    // Sync logic will be implemented in future prompt
    const hasUrl = Boolean(apiClient.defaults.baseURL)
    return {
      success: true,
      message: hasUrl ? 'Backend configurado' : 'Modo local (sin backend configurado)',
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Error desconocido al sincronizar',
    }
  }
}
