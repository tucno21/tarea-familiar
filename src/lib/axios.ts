import axios from 'axios'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_APPS_SCRIPT_URL || '',
  headers: {
    'Content-Type': 'application/json',
  },
})
