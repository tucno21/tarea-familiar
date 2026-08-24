import type { FC } from 'react'
import { Outlet } from 'react-router-dom'
import { Navbar } from './Navbar'
import { BottomNav } from './BottomNav'

export const AppShell: FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 pb-24">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
