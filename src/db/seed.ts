import { db } from './database'
import type { User, Task } from '@/types'

/**
 * Genera un hash SHA-256 usando exclusivamente la Web Crypto API nativa del navegador.
 * No requiere librerías externas.
 */
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * =========================================================================================
 * NOTA SOBRE EL SEED DE USUARIOS Y TAREAS:
 * -----------------------------------------------------------------------------------------
 * En entorno de producción, la lista oficial de usuarios y tareas debería venir
 * sincronizada desde la hoja de cálculo de Google Sheets la primera vez que el
 * dispositivo disponga de conexión a internet.
 *
 * Esta función `seedInitialUsers` actúa estrictamente como mecanismo de fallback y configuración
 * inicial para que la aplicación sea 100% utilizable y permita el inicio de sesión offline
 * desde el primer arranque, incluso si el dispositivo nunca se ha conectado a internet.
 * =========================================================================================
 */
export async function seedInitialUsers(): Promise<void> {
  const userCount = await db.users.count()
  if (userCount === 0) {
    const [adminHash, hijoHash] = await Promise.all([
      hashPassword('admin123'),
      hashPassword('hijo123'),
    ])

    const initialUsers: User[] = [
      {
        id: 'user-admin-papa',
        username: 'papa',
        passwordHash: adminHash,
        role: 'admin',
        nombre: 'Papá',
        avatarColor: '#3b82f6',
      },
      {
        id: 'user-hijo-1',
        username: 'hijo1',
        passwordHash: hijoHash,
        role: 'hijo',
        nombre: 'Hijo 1',
        avatarColor: '#10b981',
      },
    ]

    await db.users.bulkAdd(initialUsers)
  }

  // Seed sample initial tasks for hijo1 if none exist
  const taskCount = await db.tasks.count()
  if (taskCount === 0) {
    const now = new Date().toISOString()
    const sampleTasks: Task[] = [
      {
        id: 'task-tender-cama',
        titulo: 'Tender la cama',
        descripcion: 'Dejar la cama ordenada y las sábanas bien estiradas.',
        frecuencia: 'diaria',
        asignadoA: 'user-hijo-1',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'task-deberes-escolares',
        titulo: 'Hacer tareas escolares',
        descripcion: 'Completar los deberes escolares del día y alistar la mochila.',
        frecuencia: 'diaria',
        asignadoA: 'user-hijo-1',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
    ]

    await db.tasks.bulkAdd(sampleTasks)
  }
}
