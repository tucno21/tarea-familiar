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
 * SEED DE USUARIOS Y AUTO-REPARACIÓN DE HASHES
 * =========================================================================================
 */
export async function seedInitialUsers(): Promise<void> {
  const [adminHash, hijoHash] = await Promise.all([
    hashPassword('admin123'),
    hashPassword('hijo123'),
  ])

  const userCount = await db.users.count()
  if (userCount === 0) {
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
  } else {
    // Auto-repair known legacy hashes or plaintext passwords in existing DB
    const users = await db.users.toArray()
    for (const u of users) {
      const uname = u.username?.toLowerCase()
      if (uname === 'papa') {
        if (
          !u.passwordHash ||
          u.passwordHash === 'admin123' ||
          u.passwordHash.includes('512a208ab9e5')
        ) {
          await db.users.update(u.id, { passwordHash: adminHash })
        }
      } else if (uname === 'hijo1') {
        if (
          !u.passwordHash ||
          u.passwordHash === 'hijo123' ||
          u.passwordHash.includes('9f29ee44249a')
        ) {
          await db.users.update(u.id, { passwordHash: hijoHash })
        }
      }
    }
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

    // Enqueue initial tasks to syncQueue so they get pushed to Google Sheets automatically
    for (const task of sampleTasks) {
      await db.syncQueue.put({
        id: `sync-task-seed-${task.id}`,
        tipo: 'task',
        payload: { action: 'create', task },
        intentos: 0,
      })
    }
  }
}
