import axios from 'axios'

/**
 * =========================================================================================
 * GOOGLE APPS SCRIPT WEB APP - COMUNICACIÓN SIN PREFLIGHT CORS (OPTIONS):
 * -----------------------------------------------------------------------------------------
 * Las aplicaciones Web de Google Apps Script (exec) NO responden correctamente a peticiones
 * de preflight CORS (método HTTP OPTIONS).
 *
 * Para evitar que el navegador envíe una petición OPTIONS previa:
 * 1. La petición POST debe usar el header `Content-Type: text/plain;charset=utf-8`
 *    (considerado un "simple header" por la especificación CORS del W3C).
 * 2. El cuerpo se serializa manualmente a cadena de texto con `JSON.stringify({ action, payload })`.
 * 3. El script de Google Apps Script recibe el texto plano y ejecuta `JSON.parse(e.postData.contents)`.
 * =========================================================================================
 */

const baseURL = import.meta.env.VITE_APPS_SCRIPT_URL || ''

export const apiClient = axios.create({
  baseURL,
  // Using text/plain prevents CORS OPTIONS preflight in browsers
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
  const currentBaseUrl = import.meta.env.VITE_APPS_SCRIPT_URL || apiClient.defaults.baseURL

  if (!currentBaseUrl) {
    // Return mock successful offline fallback if no backend URL is configured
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
