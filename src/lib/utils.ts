import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, isToday, isYesterday, subDays, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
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

/**
 * Limpia y formatea la hora en formato 12h am/pm (ej: "2:15 p.m.", "9:30 a.m.").
 * Convierte strings como "1899-12-30T14:15:35.000Z", "14:15:35", "14:15" en "2:15 p.m.".
 */
export function formatTimeOnly(timeVal: unknown): string {
  if (!timeVal) return ''
  const str = String(timeVal).trim()

  let hoursStr = ''
  let minutesStr = ''

  // If contains T (e.g. 1899-12-30T14:15:35.000Z), extract time part
  if (str.includes('T')) {
    const timePart = str.split('T')[1]
    const match = timePart.match(/^(\d{1,2}):(\d{2})/)
    if (match) {
      hoursStr = match[1]
      minutesStr = match[2]
    }
  } else {
    // If time format HH:mm:ss or HH:mm
    const timeMatch = str.match(/^(\d{1,2}):(\d{2})/)
    if (timeMatch) {
      hoursStr = timeMatch[1]
      minutesStr = timeMatch[2]
    }
  }

  if (hoursStr && minutesStr) {
    let hours = parseInt(hoursStr, 10)
    const minutes = minutesStr.padStart(2, '0')
    const period = hours >= 12 ? 'p.m.' : 'a.m.'
    hours = hours % 12
    if (hours === 0) hours = 12
    return `${hours}:${minutes} ${period}`
  }

  return str
}

/**
 * Formatea una fecha y hora de manera amigable para el Historial (ej: "Hoy · 14:15", "Ayer · 10:30" o "24 de ago · 16:00").
 */
export function formatDateTimeFriendly(fechaVal: unknown, horaVal?: unknown): string {
  if (!fechaVal) return ''
  const fechaStr = String(fechaVal).trim().split('T')[0]
  const timeStr = horaVal ? formatTimeOnly(horaVal) : ''

  try {
    const dateObj = parseISO(fechaStr)
    if (!isNaN(dateObj.getTime())) {
      let dateLabel = ''
      if (isToday(dateObj)) {
        dateLabel = 'Hoy'
      } else if (isYesterday(dateObj)) {
        dateLabel = 'Ayer'
      } else {
        dateLabel = format(dateObj, "d 'de' MMM", { locale: es })
      }

      return timeStr ? `${dateLabel} · ${timeStr}` : dateLabel
    }
  } catch {}

  return timeStr ? `${fechaStr} · ${timeStr}` : fechaStr
}

/**
 * Verifica si una fecha cae dentro de los últimos N días (por defecto 7 días).
 */
export function isWithinDays(fechaVal: unknown, days = 7): boolean {
  if (!fechaVal) return false
  const fechaStr = String(fechaVal).trim().split('T')[0]
  try {
    const dateObj = parseISO(fechaStr)
    if (!isNaN(dateObj.getTime())) {
      const cutoff = subDays(new Date(), days)
      // Reset cutoff time to start of day
      cutoff.setHours(0, 0, 0, 0)
      return dateObj.getTime() >= cutoff.getTime()
    }
  } catch {}
  return true
}
