import { db, hashPassword } from '@/db'
import { postToScript, getAppsScriptUrl } from '@/lib/apiClient'
import type { Task, Completion, User } from '@/types'

/**
 * Convierte un objeto Blob de imagen a una cadena Base64 para enviarla en JSON a Apps Script.
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = reader.result as string
      // Extrae la parte base64 después de 'data:image/...;base64,'
      const base64 = result.includes(',') ? result.split(',')[1] : result
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

/**
 * Sincroniza los usuarios creados, editados o eliminados hacia Google Apps Script.
 */
export async function syncUsers(): Promise<{ synced: number; failed: number }> {
  let synced = 0
  let failed = 0

  const items = await db.syncQueue.where('tipo').equals('user').toArray()

  for (const item of items) {
    try {
      const actionType = item.payload?.action
      let response

      if (actionType === 'create') {
        response = await postToScript('createUser', item.payload.user)
      } else if (actionType === 'update') {
        response = await postToScript('updateUser', {
          userId: item.payload?.userId,
          updates: item.payload?.updates,
        })
      } else if (actionType === 'delete') {
        response = await postToScript('deleteUser', {
          userId: item.payload?.userId,
        })
      }

      if (response && response.success) {
        await db.syncQueue.delete(item.id)
        synced++
      } else {
        throw new Error(response?.error || 'Error al sincronizar usuario en Apps Script')
      }
    } catch (err) {
      console.warn(`[Sync] Error al sincronizar usuario ${item.id}:`, err)
      failed++
      await db.syncQueue.update(item.id, {
        intentos: (item.intentos || 0) + 1,
        ultimoIntento: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Error de sincronización',
      })
    }
  }

  return { synced, failed }
}

/**
 * Sincroniza las evidencias de cumplimiento pendientes hacia Google Apps Script (Drive y Sheets).
 */
export async function syncCompletions(): Promise<{ synced: number; failed: number }> {
  let synced = 0
  let failed = 0

  const items = await db.syncQueue
    .where('tipo')
    .equals('completion')
    .toArray()

  for (const item of items) {
    // Skip if it's an admin review action
    if (item.payload?.action === 'review') {
      continue
    }

    const completionId = item.payload?.completionId || item.id.replace('sync-comp-', '')
    const completion = await db.completions.get(completionId)

    if (!completion) {
      // If completion was deleted, remove from queue
      await db.syncQueue.delete(item.id)
      continue
    }

    try {
      let fotoBase64 = ''
      if (completion.fotoLocalBlob) {
        fotoBase64 = await blobToBase64(completion.fotoLocalBlob)
      }

      const response = await postToScript('submitCompletion', {
        completionId: completion.id,
        taskId: completion.taskId,
        userId: completion.userId,
        fecha: completion.fecha,
        horaCompletado: completion.horaCompletado,
        fotoBase64,
      })

      if (response.success) {
        const remoteUrl = response.fotoRemotaUrl || (response.data as { fotoRemotaUrl?: string })?.fotoRemotaUrl

        await db.completions.update(completion.id, {
          sincronizado: true,
          ...(remoteUrl ? { fotoRemotaUrl: remoteUrl } : {}),
        })

        await db.syncQueue.delete(item.id)
        synced++
      } else {
        throw new Error(response.error || 'Error reportado por Apps Script')
      }
    } catch (err) {
      console.warn(`[Sync] Error al sincronizar completion ${completionId}:`, err)
      failed++
      await db.syncQueue.update(item.id, {
        intentos: (item.intentos || 0) + 1,
        ultimoIntento: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Error de sincronización',
      })
    }
  }

  return { synced, failed }
}

/**
 * Sincroniza las tareas creadas o modificadas por el Administrador.
 */
export async function syncTasks(): Promise<{ synced: number; failed: number }> {
  let synced = 0
  let failed = 0

  const items = await db.syncQueue.where('tipo').equals('task').toArray()

  for (const item of items) {
    try {
      const actionType = item.payload?.action
      let response

      if (actionType === 'create') {
        response = await postToScript('createTask', item.payload.task)
      } else {
        response = await postToScript('updateTask', {
          taskId: item.payload?.taskId,
          updates: item.payload?.updates || item.payload,
        })
      }

      if (response.success) {
        await db.syncQueue.delete(item.id)
        synced++
      } else {
        throw new Error(response.error || 'Error al actualizar tarea en Apps Script')
      }
    } catch (err) {
      console.warn(`[Sync] Error al sincronizar tarea ${item.id}:`, err)
      failed++
      await db.syncQueue.update(item.id, {
        intentos: (item.intentos || 0) + 1,
        ultimoIntento: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Error de sincronización',
      })
    }
  }

  // Double check: if local has tasks not yet present in remote, push them
  try {
    const remoteResp = await postToScript<Task[]>('getTasks')
    if (remoteResp.success && Array.isArray(remoteResp.data)) {
      const remoteIds = new Set(remoteResp.data.map((t) => t.id))
      const localTasks = await db.tasks.toArray()

      for (const localTask of localTasks) {
        if (!remoteIds.has(localTask.id)) {
          const payload = {
            id: localTask.id,
            titulo: localTask.titulo,
            descripcion: localTask.descripcion || '',
            frecuencia: localTask.frecuencia,
            diasSemana: localTask.diasSemana,
            asignadoA: localTask.asignadoA,
            activo: localTask.activo,
            createdAt: localTask.createdAt,
            updatedAt: localTask.updatedAt,
          }
          const createResp = await postToScript('createTask', payload)
          if (createResp.success) {
            synced++
          }
        }
      }
    }
  } catch (err) {
    console.warn('[Sync] Error al cotejar tareas locales con remotas:', err)
  }

  return { synced, failed }
}

/**
 * Sincroniza las revisiones (aprobado / rechazado) efectuadas por el Administrador.
 */
export async function syncReviews(): Promise<{ synced: number; failed: number }> {
  let synced = 0
  let failed = 0

  const items = await db.syncQueue.where('tipo').equals('completion').toArray()
  const reviewItems = items.filter((item) => item.payload?.action === 'review')

  for (const item of reviewItems) {
    try {
      const response = await postToScript('reviewCompletion', {
        completionId: item.payload.completionId,
        estado: item.payload.estado,
        comentarioAdmin: item.payload.comentarioAdmin,
      })

      if (response.success) {
        await db.completions.update(item.payload.completionId, {
          sincronizado: true,
        })
        await db.syncQueue.delete(item.id)
        synced++
      } else {
        throw new Error(response.error || 'Error al enviar revisión')
      }
    } catch (err) {
      console.warn(`[Sync] Error al sincronizar revisión ${item.id}:`, err)
      failed++
      await db.syncQueue.update(item.id, {
        intentos: (item.intentos || 0) + 1,
        ultimoIntento: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Error de sincronización',
      })
    }
  }

  return { synced, failed }
}

/**
 * Descarga datos remotos desde Google Sheets ('getUsers', 'getTasks', 'getCompletions')
 * y realiza un merge inteligente en Dexie.
 */
export async function pullRemoteData(): Promise<{ success: boolean; message?: string }> {
  const currentUrl = getAppsScriptUrl()
  if (!currentUrl) {
    return {
      success: true,
      message: 'Modo local activo (sin URL de Apps Script configurada)',
    }
  }

  try {
    // 1. Pull Users
    const usersResp = await postToScript<User[]>('getUsers')
    if (usersResp.success && Array.isArray(usersResp.data)) {
      for (const remoteUser of usersResp.data) {
        if (remoteUser && remoteUser.id && remoteUser.username) {
          let pHash = String(remoteUser.passwordHash || '').trim()

          // If typed plaintext in sheet (not a 64-char hex SHA-256), auto-hash it
          if (pHash && (pHash.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(pHash))) {
            pHash = await hashPassword(pHash)
          }

          await db.users.put({
            ...remoteUser,
            username: remoteUser.username.trim().toLowerCase(),
            passwordHash: pHash,
          })
        }
      }
    }

    // 2. Pull Tasks
    const tasksResp = await postToScript<Task[]>('getTasks')
    if (tasksResp.success && Array.isArray(tasksResp.data)) {
      for (const remoteTask of tasksResp.data) {
        if (remoteTask && remoteTask.id) {
          const local = await db.tasks.get(remoteTask.id)
          if (
            !local ||
            !local.updatedAt ||
            (remoteTask.updatedAt && new Date(remoteTask.updatedAt) > new Date(local.updatedAt))
          ) {
            await db.tasks.put(remoteTask)
          }
        }
      }
    }

    // 3. Pull Completions
    const completionsResp = await postToScript<Completion[]>('getCompletions')
    if (completionsResp.success && Array.isArray(completionsResp.data)) {
      for (const remoteComp of completionsResp.data) {
        if (remoteComp && remoteComp.id) {
          const local = await db.completions.get(remoteComp.id)
          if (!local) {
            await db.completions.put({
              ...remoteComp,
              sincronizado: true,
            })
          } else {
            // Update status and remote photo URL if local has changed
            await db.completions.update(remoteComp.id, {
              estado: remoteComp.estado || local.estado,
              fotoRemotaUrl: remoteComp.fotoRemotaUrl || local.fotoRemotaUrl,
              comentarioAdmin: remoteComp.comentarioAdmin || local.comentarioAdmin,
              sincronizado: true,
            })
          }
        }
      }
    }

    return { success: true }
  } catch (err) {
    console.warn('[Sync] Error en pullRemoteData:', err)
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Error al obtener datos remotos',
    }
  }
}

/**
 * Ejecuta una sincronización completa en orden:
 * 1. Descarga datos nuevos desde Google Apps Script (pull)
 * 2. Envía usuarios creados/modificados (push users)
 * 3. Envía tareas modificadas (push tasks)
 * 4. Envía revisiones de admin (push reviews)
 * 5. Envía evidencias y fotos comprimidas (push completions)
 */
export async function runFullSync(): Promise<{
  success: boolean
  pendingItemsRemaining: number
  message?: string
}> {
  try {
    // 1. Pull remote data first
    await pullRemoteData()

    // 2. Push local pending changes in order
    await syncUsers()
    await syncTasks()
    await syncReviews()
    await syncCompletions()

    const remaining = await db.syncQueue.count()

    return {
      success: remaining === 0,
      pendingItemsRemaining: remaining,
      message:
        remaining === 0
          ? 'Todos los datos están sincronizados con la nube.'
          : `Quedan ${remaining} elemento(s) pendientes de sincronizar.`,
    }
  } catch (err) {
    const remaining = await db.syncQueue.count()
    return {
      success: false,
      pendingItemsRemaining: remaining,
      message: err instanceof Error ? err.message : 'Error al ejecutar sincronización completa',
    }
  }
}
