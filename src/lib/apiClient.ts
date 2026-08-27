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
 * Valida si una URL tiene el formato legítimo de una Web App de Google Apps Script.
 */
export function isValidAppsScriptUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false
  const clean = url.trim()
  try {
    const parsed = new URL(clean)
    return (
      (parsed.hostname === 'script.google.com' || parsed.hostname === 'script.googleusercontent.com') &&
      parsed.pathname.includes('/macros/s/') &&
      parsed.pathname.endsWith('/exec')
    )
  } catch {
    return false
  }
}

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
  timeout: 30000, // 30s default timeout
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
    return {
      success: false,
      error: 'No se ha configurado la URL de Google Apps Script.',
    }
  }

  if (!isValidAppsScriptUrl(currentBaseUrl)) {
    return {
      success: false,
      error: 'La URL no es válida. Debe terminar en /exec y pertenecer a script.google.com.',
    }
  }

  // Adjust timeout dynamically: 45s for photo uploads/evidence, 30s for standard operations
  const hasPhotoPayload = Boolean(payload?.fotoBase64)
  const operationTimeoutMs = hasPhotoPayload ? 45000 : 30000

  try {
    const body = JSON.stringify({
      action,
      payload,
    })

    const response = await apiClient.post<ScriptResponse<T> | string>('', body, {
      baseURL: currentBaseUrl,
      timeout: operationTimeoutMs,
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
    })

    if (response.status !== 200) {
      return {
        success: false,
        error: `El servidor respondió con código HTTP ${response.status}`,
      }
    }

    let parsedData: unknown = response.data

    // If response was returned as string, parse it
    if (typeof parsedData === 'string') {
      const trimmed = parsedData.trim()

      // Detect HTML error/login page from Google
      if (
        trimmed.startsWith('<!DOCTYPE') ||
        trimmed.startsWith('<html') ||
        trimmed.includes('Google Accounts') ||
        trimmed.includes('<title>Error</title>')
      ) {
        return {
          success: false,
          error:
            'La URL devolvió una página HTML en lugar de datos JSON. Verifica que la Web App esté publicada con acceso para "Cualquier persona" (Anyone).',
        }
      }

      try {
        parsedData = JSON.parse(trimmed)
      } catch {
        return {
          success: false,
          error: 'No se pudo interpretar la respuesta del servidor como JSON.',
        }
      }
    }

    if (!parsedData || typeof parsedData !== 'object') {
      return {
        success: false,
        error: 'Respuesta vacía o inválida de Google Apps Script.',
      }
    }

    const scriptResp = parsedData as ScriptResponse<T>

    if (scriptResp.success === false) {
      return {
        success: false,
        error: scriptResp.error || scriptResp.message || 'Error reportado por el backend.',
      }
    }

    if (scriptResp.success !== true) {
      return {
        success: false,
        error: scriptResp.error || 'Respuesta no autorizada o formato desconocido.',
      }
    }

    return scriptResp
  } catch (error) {
    console.warn(`[Sync API] Error posting action "${action}":`, error)

    let errorMsg = 'Error de comunicación con Google Apps Script'

    if (axios.isAxiosError(error)) {
      if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        errorMsg = `Tiempo de espera agotado (${Math.round(operationTimeoutMs / 1000)}s). El servidor no respondió a tiempo.`
      } else if (error.response) {
        errorMsg = `Error del servidor HTTP ${error.response.status}`
      } else if (error.request) {
        errorMsg = 'No se pudo conectar a la URL. Verifica que exista y tenga permisos públicos.'
      } else {
        errorMsg = error.message
      }
    } else if (error instanceof Error) {
      errorMsg = error.message
    }

    return {
      success: false,
      error: errorMsg,
    }
  }
}
