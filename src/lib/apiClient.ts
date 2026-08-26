import axios from 'axios'

/**
 * =========================================================================================
 * GOOGLE APPS SCRIPT WEB APP - COMUNICACIÓN SIN PREFLIGHT CORS (OPTIONS):
 * -----------------------------------------------------------------------------------------
 * Las aplicaciones Web de Google Apps Script (exec) NO responden a peticiones de preflight
 * CORS (método HTTP OPTIONS).
 *
 * Para evitar que el navegador envíe OPTIONS previa:
 * 1. La petición POST usa `Content-Type: text/plain;charset=utf-8`.
 * 2. El cuerpo se serializa manualmente a cadena de texto con `JSON.stringify({ action, payload })`.
 * 3. El script de Google Apps Script recibe el texto plano y ejecuta `JSON.parse(e.postData.contents)`.
 * =========================================================================================
 */

export const APPS_SCRIPT_URL_STORAGE_KEY = 'family_tasks_apps_script_url'

/**
 * Obtiene la URL configurada para Apps Script (guardada por el Administrador en la app o fallback).
 */
export function getAppsScriptUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(APPS_SCRIPT_URL_STORAGE_KEY)
    if (saved && saved.trim()) {
      return saved.trim()
    }
  }
  return import.meta.env.VITE_APPS_SCRIPT_URL || ''
}

/**
 * Guarda o actualiza la URL de Google Apps Script ingresada por el Administrador.
 */
export function setAppsScriptUrl(url: string): void {
  if (typeof window !== 'undefined') {
    if (url && url.trim()) {
      localStorage.setItem(APPS_SCRIPT_URL_STORAGE_KEY, url.trim())
    } else {
      localStorage.removeItem(APPS_SCRIPT_URL_STORAGE_KEY)
    }
  }
}

export const apiClient = axios.create({
  headers: {
    'Content-Type': 'text/plain;charset=utf-8',
  },
})

export interface ScriptResponse<T = unknown> {
  success: boolean
  data?: T
  fotoRemotaUrl?: string
  error?: string
  message?: string
}

/**
 * Helper para enviar acciones al backend de Google Apps Script en formato compatible con CORS.
 */
export async function postToScript<T = unknown>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<ScriptResponse<T>> {
  const currentBaseUrl = getAppsScriptUrl()

  if (!currentBaseUrl) {
    // Si no hay URL configurada, opera de forma local
    return {
      success: true,
      message: 'Modo local (sin backend remoto configurado)',
    }
  }

  try {
    const body = JSON.stringify({
      action,
      payload,
    })

    const response = await apiClient.post<ScriptResponse<T> | string>('', body, {
      baseURL: currentBaseUrl,
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
    })

    let data = response.data
    // If response was returned as string, parse it
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data)
      } catch {
        // Keep as string if parsing fails
      }
    }

    return (data as ScriptResponse<T>) || { success: true }
  } catch (error) {
    console.warn(`[Sync API] Error posting action "${action}":`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error de comunicación con Apps Script',
    }
  }
}
