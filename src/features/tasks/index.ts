import { create } from 'zustand'
import type { Task, TaskCompletion } from '@/types'

interface TasksState {
  tasks: Task[]
  completions: TaskCompletion[]
  selectedDate: string
  setTasks: (tasks: Task[]) => void
  setCompletions: (completions: TaskCompletion[]) => void
  setSelectedDate: (date: string) => void
}

export const useTasksStore = create<TasksState>((set) => ({
  tasks: [],
  completions: [],
  selectedDate: new Date().toISOString().split('T')[0],
  setTasks: (tasks) => set({ tasks }),
  setCompletions: (completions) => set({ completions }),
  setSelectedDate: (date) => set({ selectedDate: date }),
}))
