import { create } from 'zustand'
import { db, seedInitialUsers, hashPassword } from '@/db'
import { pullRemoteData } from '@/features/sync/syncService'
import type { User } from '@/types'

const SESSION_STORAGE_KEY = 'family_tasks_session_user_id'

interface AuthState {
  currentUser: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (username: string, password: string) => Promise<{ success: boolean; user?: User; error?: string }>
  logout: () => void
  restoreSession: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  currentUser: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (username: string, password: string) => {
    try {
      await seedInitialUsers()

      const normalizedUsername = username.trim().toLowerCase()
      const cleanPassword = password.trim()
      const inputHash = await hashPassword(cleanPassword)

      // Query user in Dexie by username (auto-seed if DB was reset)
      let allUsers = await db.users.toArray()
      if (allUsers.length === 0) {
        await seedInitialUsers()
        allUsers = await db.users.toArray()
      }
      let user = allUsers.find((u) => u.username?.trim().toLowerCase() === normalizedUsername)

      // Check if credentials match
      const checkCredentials = (u: User) => {
        const uHash = (u.passwordHash || '').trim()
        if (!uHash) return false
        if (uHash === inputHash) return true
        if (uHash === cleanPassword) return true // Legacy plaintext matching
        return false
      }

      // If user not found or password doesn't match locally, try pulling latest users from Google Sheets
      if (!user || !checkCredentials(user)) {
        try {
          await pullRemoteData()
          allUsers = await db.users.toArray()
          user = allUsers.find((u) => u.username?.trim().toLowerCase() === normalizedUsername)
        } catch {
          // Continue if offline
        }
      }

      if (!user) {
        return {
          success: false,
          error: 'Usuario no encontrado',
        }
      }

      if (!checkCredentials(user)) {
        return {
          success: false,
          error: 'Usuario o contraseña incorrectos',
        }
      }

      // Upgrade plaintext password to SHA-256 in local DB if it was unhashed
      if (user.passwordHash === cleanPassword && cleanPassword !== inputHash) {
        await db.users.update(user.id, { passwordHash: inputHash })
        user.passwordHash = inputHash
      }

      // Save only user id reference in localStorage (no credentials)
      localStorage.setItem(SESSION_STORAGE_KEY, user.id)

      set({
        currentUser: user,
        isAuthenticated: true,
        isLoading: false,
      })

      return { success: true, user }
    } catch (err) {
      console.error('Error during login:', err)
      return {
        success: false,
        error: 'Ocurrió un error al iniciar sesión. Inténtalo nuevamente.',
      }
    }
  },

  logout: () => {
    localStorage.removeItem(SESSION_STORAGE_KEY)
    set({
      currentUser: null,
      isAuthenticated: false,
      isLoading: false,
    })
  },

  restoreSession: async () => {
    set({ isLoading: true })
    try {
      await seedInitialUsers()
      const savedUserId = localStorage.getItem(SESSION_STORAGE_KEY)

      if (savedUserId) {
        const user = await db.users.get(savedUserId)
        if (user) {
          set({
            currentUser: user,
            isAuthenticated: true,
            isLoading: false,
          })
          return
        }
      }

      // No session or user not found
      localStorage.removeItem(SESSION_STORAGE_KEY)
      set({
        currentUser: null,
        isAuthenticated: false,
        isLoading: false,
      })
    } catch (err) {
      console.error('Error restoring session:', err)
      localStorage.removeItem(SESSION_STORAGE_KEY)
      set({
        currentUser: null,
        isAuthenticated: false,
        isLoading: false,
      })
    }
  },
}))
