import type { FC } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CheckSquare, Settings } from 'lucide-react'
import { useAuthStore } from '@/features/auth'
import { cn } from '@/lib/utils'

export const BottomNav: FC = () => {
  const location = useLocation()
  const { currentUser } = useAuthStore()

  const navItems = [
    { label: 'Mis Tareas', href: '/', icon: CheckSquare, show: true },
    { label: 'Panel Admin', href: '/admin', icon: Settings, show: currentUser?.role === 'admin' },
  ].filter((item) => item.show)

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 dark:border-gray-800 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md pb-safe">
      <div className="max-w-4xl mx-auto flex items-center justify-around h-16 px-2">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.href
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                'flex flex-col items-center justify-center w-full py-1 text-xs font-medium transition-colors',
                isActive
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
              )}
            >
              <Icon className="w-5 h-5 mb-1" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
