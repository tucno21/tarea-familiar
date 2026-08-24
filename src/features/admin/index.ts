import { create } from 'zustand'
import type { TaskCompletion } from '@/types'

interface AdminState {
  pendingReviews: TaskCompletion[]
  setPendingReviews: (reviews: TaskCompletion[]) => void
}

export const useAdminStore = create<AdminState>((set) => ({
  pendingReviews: [],
  setPendingReviews: (reviews) => set({ pendingReviews: reviews }),
}))
