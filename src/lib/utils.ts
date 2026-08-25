import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Task } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const DAYS_OF_WEEK = [
  { value: 1, short: 'Lun', label: 'Lunes' },
  { value: 2, short: 'Mar', label: 'Martes' },
  { value: 3, short: 'Mié', label: 'Miércoles' },
  { value: 4, short: 'Jue', label: 'Jueves' },
  { value: 5, short: 'Vie', label: 'Viernes' },
  { value: 6, short: 'Sáb', label: 'Sábado' },
  { value: 0, short: 'Dom', label: 'Domingo' },
]

export function formatTaskFrequency(task: Task): string {
  if (task.frecuencia === 'diaria') {
    return 'Diaria'
  }

  if (task.frecuencia === 'dias_especificos' && Array.isArray(task.diasSemana) && task.diasSemana.length > 0) {
    if (task.diasSemana.length === 7) return 'Todos los días'
    if (task.diasSemana.length === 5 && !task.diasSemana.includes(0) && !task.diasSemana.includes(6)) {
      return 'Lunes a Viernes'
    }
    if (task.diasSemana.length === 2 && task.diasSemana.includes(0) && task.diasSemana.includes(6)) {
      return 'Fines de semana'
    }

    const dayMap: Record<number, string> = {
      1: 'Lun',
      2: 'Mar',
      3: 'Mié',
      4: 'Jue',
      5: 'Vie',
      6: 'Sáb',
      0: 'Dom',
    }

    // Sort Monday through Sunday
    const sorted = [...task.diasSemana].sort((a, b) => {
      const orderA = a === 0 ? 7 : a
      const orderB = b === 0 ? 7 : b
      return orderA - orderB
    })

    return sorted.map((d) => dayMap[d] || `${d}`).join(', ')
  }

  return 'No especificada'
}
