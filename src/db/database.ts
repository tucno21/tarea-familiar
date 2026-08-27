import Dexie, { type EntityTable } from 'dexie'
import type { User, Task, Completion, StarTransaction, SyncQueueItem } from '@/types'

/**
 * =========================================================================================
 * ARQUITECTURA DE EVIDENCIAS FOTOGRÁFICAS (fotoLocalBlob vs fotoRemotaUrl):
 * -----------------------------------------------------------------------------------------
 * Se separan "fotoLocalBlob" y "fotoRemotaUrl" por las siguientes razones clave:
 *
 * 1. `fotoLocalBlob`:
 *    - Se guarda directamente en IndexedDB como un objeto Blob binario comprimido en el navegador.
 *    - Garantiza una experiencia "Offline First": el hijo puede tomar y registrar su evidencia
 *      incluso sin conexión a internet y visualizarla al instante en su dispositivo.
 *    - La imagen local NUNCA sale del dispositivo de forma innecesaria; solo se lee cuando el
 *      módulo de sincronización la empaqueta para subirla al backend.
 *
 * 2. `fotoRemotaUrl`:
 *    - Es la URL persistente devuelta por Google Drive una vez que Google Apps Script procesa
 *      y almacena la imagen en la nube.
 *    - Permite al administrador (papá) revisar las evidencias desde cualquier otro dispositivo
 *      sin depender del almacenamiento local del teléfono del hijo.
 *    - Facilita estrategias de limpieza de caché local para no saturar el almacenamiento del
 *      navegador a largo plazo.
 * =========================================================================================
 */

export class AppDatabase extends Dexie {
  users!: EntityTable<User, 'id'>
  tasks!: EntityTable<Task, 'id'>
  completions!: EntityTable<Completion, 'id'>
  starTransactions!: EntityTable<StarTransaction, 'id'>
  syncQueue!: EntityTable<SyncQueueItem, 'id'>

  constructor() {
    super('AppDatabase')

    this.version(1).stores({
      users: 'id, username, role',
      tasks: 'id, asignadoA, activo, frecuencia',
      completions: 'id, taskId, userId, fecha, estado, sincronizado, [userId+fecha], [taskId+fecha]',
      syncQueue: 'id, tipo, intentos',
    })

    this.version(2).stores({
      users: 'id, username, role',
      tasks: 'id, asignadoA, activo, frecuencia',
      completions: 'id, taskId, userId, fecha, estado, sincronizado, [userId+fecha], [taskId+fecha]',
      starTransactions: 'id, userId, tipo, fecha, completionId, createdAt',
      syncQueue: 'id, tipo, intentos',
    })
  }
}

export const db = new AppDatabase()

