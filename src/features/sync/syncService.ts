import { db, hashPassword } from '@/db'
import { postToScript, getAppsScriptUrl } from '@/lib/apiClient'
import type { Task, Completion, User, StarTransaction } from '@/types'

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
 * Normaliza cualquier formato de fecha proveniente de Google Sheets o JSON a 'YYYY-MM-DD'.
 */
export function normalizeDateString(dateVal: unknown): string {
  if (!dateVal) return ''
  const str = String(dateVal).trim()
  if (str.includes('T')) return str.split('T')[0]

  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`
  }

  try {
    const d = new Date(str)
    if (!isNaN(d.getTime())) {
      const yyyy = d.getFullYear()
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      return `${yyyy}-${mm}-${dd}`
    }
  } catch {}

  return str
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
        fecha: normalizeDateString(completion.fecha),
        horaCompletado: completion.horaCompletado,
        fotoBase64,
        tituloActividadExtra: completion.tituloActividadExtra || '',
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
 * Sincroniza las tareas creadas o modificadas por el Administrador hacia Google Apps Script.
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
        const taskPayload = {
          ...item.payload.task,
          asignadoA: Array.isArray(item.payload.task?.asignadoA)
            ? JSON.stringify(item.payload.task.asignadoA)
            : item.payload.task?.asignadoA,
        }
        response = await postToScript('createTask', taskPayload)
      } else if (actionType === 'delete') {
        response = await postToScript('deleteTask', { taskId: item.payload.taskId })
      } else if (actionType === 'toggleActive') {
        response = await postToScript('updateTask', {
          taskId: item.payload.taskId,
          updates: { activo: item.payload.activo },
        })
      } else if (actionType === 'update') {
        const updatesPayload = {
          ...(item.payload.updates || {}),
        }
        if (Array.isArray(updatesPayload.asignadoA)) {
          updatesPayload.asignadoA = JSON.stringify(updatesPayload.asignadoA)
        }
        response = await postToScript('updateTask', {
          taskId: item.payload.taskId,
          updates: updatesPayload,
        })
      }

      if (response && response.success) {
        await db.syncQueue.delete(item.id)
        synced++
      } else {
        throw new Error(response?.error || 'Error al actualizar tarea en Apps Script')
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
 * Sincroniza las transacciones de estrellas pendientes hacia Google Apps Script (hoja StarTransactions).
 */
export async function syncStarTransactions(): Promise<{ synced: number; failed: number }> {
  let synced = 0
  let failed = 0

  const items = await db.syncQueue
    .where('tipo')
    .equals('starTransaction')
    .toArray()

  for (const item of items) {
    try {
      const tx = item.payload?.transaction as StarTransaction
      if (!tx || !tx.id) {
        await db.syncQueue.delete(item.id)
        continue
      }

      const response = await postToScript('createStarTransaction', {
        id: tx.id,
        userId: tx.userId,
        tipo: tx.tipo,
        cantidad: tx.cantidad,
        motivo: tx.motivo,
        completionId: tx.completionId || '',
        fecha: normalizeDateString(tx.fecha),
        createdAt: tx.createdAt,
      })

      if (response && response.success) {
        await db.starTransactions.update(tx.id, { sincronizado: true })
        await db.syncQueue.delete(item.id)
        synced++
      } else {
        throw new Error(response?.error || 'Error al guardar transacción de estrellas en Apps Script')
      }
    } catch (err) {
      console.warn(`[Sync] Error al sincronizar transacción de estrellas ${item.id}:`, err)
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
 * Descarga datos remotos desde Google Sheets ('getUsers', 'getTasks', 'getCompletions', 'getStarTransactions')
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
    if (!usersResp.success) {
      throw new Error(usersResp.error || 'No se pudieron obtener los usuarios desde Google Sheets.')
    }

    if (Array.isArray(usersResp.data) && usersResp.data.length > 0) {
      const pendingUserSyncs = await db.syncQueue.where('tipo').equals('user').toArray()
      const pendingUserIds = new Set(
        pendingUserSyncs.map((item) => item.payload?.userId || item.payload?.user?.id).filter(Boolean)
      )

      for (const remoteUser of usersResp.data) {
        if (remoteUser && remoteUser.id && remoteUser.username) {
          // Do not overwrite user if there is a pending local change in queue
          if (pendingUserIds.has(remoteUser.id)) {
            continue
          }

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
    if (!tasksResp.success) {
      throw new Error(tasksResp.error || 'No se pudieron obtener las tareas desde Google Sheets.')
    }

    if (Array.isArray(tasksResp.data)) {
      const remoteTasks = tasksResp.data
      const remoteTaskIds = new Set(remoteTasks.map((t) => t?.id).filter(Boolean))

      // Collect all pending task sync item IDs and pending creations from queue
      const pendingTaskSyncs = await db.syncQueue.where('tipo').equals('task').toArray()
      const pendingTaskIds = new Set(
        pendingTaskSyncs.map((item) => item.payload?.taskId || item.payload?.task?.id).filter(Boolean)
      )
      const pendingCreateIds = new Set(
        pendingTaskSyncs
          .filter((item) => item.payload?.action === 'create')
          .map((item) => item.payload?.task?.id)
          .filter(Boolean)
      )

      // RECONCILIATION: If a local task is no longer in remote tasks and is NOT pending creation,
      // it was deleted on another device or in Google Sheets. Delete it from local IndexedDB!
      const localTasks = await db.tasks.toArray()
      for (const local of localTasks) {
        if (!remoteTaskIds.has(local.id) && !pendingCreateIds.has(local.id)) {
          await db.tasks.delete(local.id)
        }
      }

      for (const remoteTask of remoteTasks) {
        if (remoteTask && remoteTask.id) {
          // NEVER overwrite a local task that is currently in the sync queue!
          if (pendingTaskIds.has(remoteTask.id)) {
            continue
          }

          const localTask = await db.tasks.get(remoteTask.id)
          if (localTask) {
            // If local task was updated more recently than remote, keep local version
            if (localTask.updatedAt && remoteTask.updatedAt && localTask.updatedAt > remoteTask.updatedAt) {
              continue
            }
          }

          const rawDias = remoteTask.diasSemana as unknown
          let parsedDias: number[] | undefined
          if (Array.isArray(rawDias)) {
            parsedDias = rawDias
          } else if (typeof rawDias === 'string' && rawDias.trim()) {
            try {
              parsedDias = JSON.parse(rawDias)
            } catch {}
          }

          const rawAsignado = remoteTask.asignadoA as unknown
          let parsedAsignado: string | string[] = ''
          if (Array.isArray(rawAsignado)) {
            parsedAsignado = rawAsignado
          } else if (
            typeof rawAsignado === 'string' &&
            rawAsignado.trim().startsWith('[') &&
            rawAsignado.trim().endsWith(']')
          ) {
            try {
              const p = JSON.parse(rawAsignado)
              parsedAsignado = Array.isArray(p) ? p : rawAsignado
            } catch {
              parsedAsignado = rawAsignado
            }
          } else {
            parsedAsignado = String(rawAsignado || '')
          }

          await db.tasks.put({
            ...remoteTask,
            asignadoA: parsedAsignado,
            activo: remoteTask.activo === true || String(remoteTask.activo).toLowerCase() === 'true',
            requiereFoto:
              remoteTask.requiereFoto === undefined || String(remoteTask.requiereFoto).trim() === ''
                ? true
                : remoteTask.requiereFoto === true || String(remoteTask.requiereFoto).toLowerCase() === 'true',
            estrellas: Math.max(1, Math.min(5, Number(remoteTask.estrellas) || 1)),
            diasSemana: Array.isArray(parsedDias) ? parsedDias : undefined,
          })
        }
      }
    }

    // 3. Pull Completions
    const completionsResp = await postToScript<Completion[]>('getCompletions')
    if (!completionsResp.success) {
      throw new Error(completionsResp.error || 'No se pudieron obtener las evidencias desde Google Sheets.')
    }

    if (Array.isArray(completionsResp.data)) {
      const pendingCompSyncs = await db.syncQueue.where('tipo').equals('completion').toArray()
      const pendingCompIds = new Set(
        pendingCompSyncs.map((item) => item.payload?.completionId || item.id.replace('sync-comp-', '')).filter(Boolean)
      )

      for (const remoteComp of completionsResp.data) {
        if (remoteComp && remoteComp.id) {
          if (pendingCompIds.has(remoteComp.id)) {
            continue
          }

          const cleanFecha = normalizeDateString(remoteComp.fecha)
          const local = await db.completions.get(remoteComp.id)

          if (!local) {
            await db.completions.put({
              ...remoteComp,
              fecha: cleanFecha,
              tituloActividadExtra: remoteComp.tituloActividadExtra || (remoteComp as unknown as { taskTitulo?: string }).taskTitulo,
              sincronizado: true,
            })
          } else {
            // Update status, comments, remote photo URL, and extra title from Google Sheets
            await db.completions.update(remoteComp.id, {
              fecha: cleanFecha || local.fecha,
              estado: remoteComp.estado || local.estado,
              fotoRemotaUrl: remoteComp.fotoRemotaUrl || local.fotoRemotaUrl,
              comentarioAdmin: remoteComp.comentarioAdmin || local.comentarioAdmin,
              tituloActividadExtra: remoteComp.tituloActividadExtra || local.tituloActividadExtra,
              sincronizado: true,
            })
          }
        }
      }
    }

    // 4. Pull Star Transactions
    const starsResp = await postToScript<StarTransaction[]>('getStarTransactions')
    if (!starsResp.success) {
      throw new Error(starsResp.error || 'No se pudieron obtener las estrellas desde Google Sheets.')
    }

    if (Array.isArray(starsResp.data)) {
      const pendingStarSyncs = await db.syncQueue.where('tipo').equals('starTransaction').toArray()
      const pendingStarIds = new Set(
        pendingStarSyncs.map((item) => item.payload?.transaction?.id).filter(Boolean)
      )

      for (const remoteStar of starsResp.data) {
        if (remoteStar && remoteStar.id) {
          if (pendingStarIds.has(remoteStar.id)) {
            continue
          }

          const cleanFecha = normalizeDateString(remoteStar.fecha)
          await db.starTransactions.put({
            ...remoteStar,
            fecha: cleanFecha,
            cantidad: Number(remoteStar.cantidad) || 0,
            sincronizado: true,
          })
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
 * Ejecuta una sincronización completa en orden correcto:
 * 1. Envía usuarios creados/modificados primero (push users)
 * 2. Envía tareas modificadas/creadas (push tasks)
 * 3. Envía revisiones de admin (push reviews)
 * 4. Envía evidencias y fotos comprimidas (push completions)
 * 5. Envía transacciones de estrellas (push stars)
 * 6. Descarga datos actualizados desde Google Apps Script (pull)
 */
export async function runFullSync(): Promise<{
  success: boolean
  pendingItemsRemaining: number
  message?: string
}> {
  try {
    // 1. PUSH local pending changes FIRST so Google Sheets has latest edits
    const uResult = await syncUsers()
    if (uResult.failed > 0) {
      throw new Error(`Falló el envío de ${uResult.failed} usuario(s) a Google Sheets.`)
    }

    const tResult = await syncTasks()
    if (tResult.failed > 0) {
      throw new Error(`Falló el envío de ${tResult.failed} tarea(s) a Google Sheets.`)
    }

    const rResult = await syncReviews()
    if (rResult.failed > 0) {
      throw new Error(`Falló el envío de ${rResult.failed} revisión(es) a Google Sheets.`)
    }

    const cResult = await syncCompletions()
    if (cResult.failed > 0) {
      throw new Error(`Falló el envío de ${cResult.failed} evidencia(s) a Google Sheets.`)
    }

    const sResult = await syncStarTransactions()
    if (sResult.failed > 0) {
      throw new Error(`Falló el envío de ${sResult.failed} transacción(es) de estrellas a Google Sheets.`)
    }

    // 2. PULL remote data AFTER local changes have been successfully committed to Sheets
    const pullResult = await pullRemoteData()
    if (!pullResult.success) {
      throw new Error(pullResult.message || 'Error al descargar datos desde Google Sheets.')
    }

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
