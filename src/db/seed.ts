import { db } from './database'
import type { User, Task } from '@/types'

/**
 * Implementación de fallback de SHA-256 en puro JavaScript
 * para entornos no seguros (como HTTP en red local móvil donde crypto.subtle es bloqueado por el navegador).
 */
function jsSha256(ascii: string): string {
  function rightRotate(value: number, amount: number) {
    return (value >>> amount) | (value << (32 - amount))
  }

  const mathPow = Math.pow
  const maxWord = mathPow(2, 32)
  const lengthProperty = 'length'
  let i, j
  let result = ''

  const words: number[] = []
  const asciiBitLength = ascii[lengthProperty] * 8

  let hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]

  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]

  let compositeClear = ascii
  compositeClear += '\x80'
  while ((compositeClear[lengthProperty] % 64) - 56) compositeClear += '\x00'
  for (i = 0; i < compositeClear[lengthProperty]; i++) {
    j = compositeClear.charCodeAt(i)
    if (j >> 8) return ''
    words[i >> 2] |= j << (((3 - i) % 4) * 8)
  }
  words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0
  words[words[lengthProperty]] = asciiBitLength

  for (j = 0; j < words[lengthProperty]; ) {
    const w = words.slice(j, (j += 16))
    const oldHash = hash
    hash = hash.slice(0, 8)

    for (i = 0; i < 64; i++) {
      const w15 = w[i - 15],
        w2 = w[i - 2]
      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10)
      w[i] =
        i < 16
          ? w[i]
          : (w[i - 16] + s0 + w[i - 7] + s1) | 0

      const s0Maj = rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22)
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2])
      const t2 = (s0Maj + maj) | 0
      const s1Ch = rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25)
      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6])
      const t1 = (hash[7] + s1Ch + ch + k[i] + w[i]) | 0

      hash = [(t1 + t2) | 0].concat(hash)
      hash[4] = (hash[4] + t1) | 0
      hash.length = 8
    }

    for (i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0
    }
  }

  for (i = 0; i < 8; i++) {
    for (j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255
      result += (b < 16 ? '0' : '') + b.toString(16)
    }
  }
  return result
}

/**
 * Genera un hash SHA-256 usando Web Crypto API con fallback robusto en JS puro.
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder()
      const data = encoder.encode(password)
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
    }
  } catch (e) {
    console.warn('[Crypto] subtle no disponible, usando fallback JS:', e)
  }

  return jsSha256(password)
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
        id: 'user-admin-coach',
        username: 'coach',
        passwordHash: adminHash,
        role: 'admin',
        nombre: 'Coach',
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
      if (uname === 'papa' || uname === 'coach') {
        if (
          !u.passwordHash ||
          u.passwordHash === 'admin123' ||
          u.passwordHash.includes('512a208ab9e5')
        ) {
          await db.users.update(u.id, { passwordHash: adminHash })
        }
        // Update username and name to coach if legacy papa
        if (uname === 'papa') {
          await db.users.update(u.id, {
            username: 'coach',
            nombre: u.nombre === 'Papá' ? 'Coach' : u.nombre,
          })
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

  // Seed sample initial tasks for hijo1 ONLY locally (without enqueuing to syncQueue to avoid remote duplicates)
  const taskCount = await db.tasks.count()
  if (taskCount === 0) {
    const now = new Date().toISOString()
    const sampleTasks: Task[] = [
      {
        id: 'task-ordenar-cuarto',
        titulo: 'Ordenar Cuarto',
        descripcion: 'Dejar el cuarto limpio, la cama tendida y las cosas en su lugar.',
        frecuencia: 'diaria',
        asignadoA: 'user-hijo-1',
        activo: true,
        requiereFoto: true,
        createdAt: now,
        updatedAt: now,
      },
    ]

    await db.tasks.bulkAdd(sampleTasks)
  } else {
    // Auto-update legacy task titles if they still have old default names
    const existingTasks = await db.tasks.toArray()
    for (const t of existingTasks) {
      if (t.titulo === 'Tender la cama') {
        await db.tasks.update(t.id, {
          titulo: 'Ordenar Cuarto',
          descripcion: 'Dejar el cuarto limpio, la cama tendida y las cosas en su lugar.',
        })
      }
    }
  }
}
