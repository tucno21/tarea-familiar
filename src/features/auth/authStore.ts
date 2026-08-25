import { create } from 'zustand'
import { db, seedInitialUsers, hashPassword } from '@/db'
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
      const inputHash = await hashPassword(password.trim())

      const user = await db.users
        .where('username')
        .equals(normalizedUsername)
        .first()

      if (!user || user.passwordHash !== inputHash) {
        return {
          success: false,
          error: 'Usuario o contraseña incorrectos',
        }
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
