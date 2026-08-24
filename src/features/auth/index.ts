import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { db, initDatabase } from '@/db'
import type { User, UserRole } from '@/types'

interface AuthState {
  currentUser: User | null
  isAuthenticated: boolean
  availableUsers: User[]
  isLoadingUsers: boolean
  loadUsers: () => Promise<void>
  setUser: (user: User | null) => void
  loginWithPin: (userId: string, pin: string) => Promise<{ success: boolean; error?: string }>
  loginByRoleAndPin: (role: UserRole, pin: string) => Promise<{ success: boolean; user?: User; error?: string }>
  logout: () => void
  addUser: (user: Omit<User, 'id' | 'createdAt'>) => Promise<User>
  updateUser: (id: string, updates: Partial<Omit<User, 'id'>>) => Promise<void>
  deleteUser: (id: string) => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isAuthenticated: false,
      availableUsers: [],
      isLoadingUsers: false,

      loadUsers: async () => {
        set({ isLoadingUsers: true })
        try {
          await initDatabase()
          const users = await db.users.toArray()
          set({ availableUsers: users, isLoadingUsers: false })

          // Update currentUser if modified in DB
          const current = get().currentUser
          if (current) {
            const updatedCurrent = users.find((u) => u.id === current.id)
            if (updatedCurrent) {
              set({ currentUser: updatedCurrent })
            }
          }
        } catch (err) {
          console.error('Error loading users:', err)
          set({ isLoadingUsers: false })
        }
      },

      setUser: (user) => set({ currentUser: user, isAuthenticated: Boolean(user) }),

      loginWithPin: async (userId: string, pin: string) => {
        await initDatabase()
        const user = await db.users.get(userId)
        if (!user) {
          return { success: false, error: 'Usuario no encontrado' }
        }

        if (user.pin !== pin) {
          return { success: false, error: 'PIN incorrecto. Intenta de nuevo.' }
        }

        set({ currentUser: user, isAuthenticated: true })
        return { success: true }
      },

      loginByRoleAndPin: async (role: UserRole, pin: string) => {
        await initDatabase()
        const users = await db.users.where('role').equals(role).toArray()
        
        // Find user with matching PIN
        const matchedUser = users.find((u) => u.pin === pin)
        
        if (!matchedUser) {
          return {
            success: false,
            error: role === 'admin' 
              ? 'PIN de Administrador (Padre) incorrecto' 
              : 'PIN no reconocido. Verifica con tus padres.',
          }
        }

        set({ currentUser: matchedUser, isAuthenticated: true })
        return { success: true, user: matchedUser }
      },

      logout: () => set({ currentUser: null, isAuthenticated: false }),

      addUser: async (userData) => {
        const newUser: User = {
          ...userData,
          id: `user-hijo-${Date.now()}`,
          createdAt: new Date().toISOString(),
        }
        await db.users.add(newUser)
        await get().loadUsers()
        return newUser
      },

      updateUser: async (id, updates) => {
        await db.users.update(id, updates)
        await get().loadUsers()
      },

      deleteUser: async (id) => {
        await db.users.delete(id)
        await get().loadUsers()
      },
    }),
    {
      name: 'family-auth-storage',
      partialize: (state) => ({
        currentUser: state.currentUser,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
