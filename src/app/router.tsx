import { lazy, type FC } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell, ProtectedRoute } from '@/components/layout'
import { useAuthStore } from '@/features/auth'

// Lazy loaded page components
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const HomePage = lazy(() => import('@/pages/HomePage'))
const HistoryPage = lazy(() => import('@/pages/HistoryPage'))
const AdminDashboardPage = lazy(() => import('@/pages/AdminDashboardPage'))
const AdminTasksPage = lazy(() => import('@/pages/AdminTasksPage'))
const AdminTaskFormPage = lazy(() => import('@/pages/AdminTaskFormPage'))
const AdminReviewPage = lazy(() => import('@/pages/AdminReviewPage'))
const AdminHistoryPage = lazy(() => import('@/pages/AdminHistoryPage'))
const AdminUsersPage = lazy(() => import('@/pages/AdminUsersPage'))
const AdminSettingsPage = lazy(() => import('@/pages/AdminSettingsPage'))
const AdminChildMonitoringPage = lazy(() => import('@/pages/AdminChildMonitoringPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

// Root Redirect Component according to role
const RootRedirect: FC = () => {
  const { isAuthenticated, currentUser, isLoading } = useAuthStore()

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-950">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Cargando aplicación...</p>
      </div>
    )
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />
  }

  return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/hoy'} replace />
}

export const router = createBrowserRouter([
  // Public Route
  {
    path: '/login',
    element: <LoginPage />,
  },

  // Root redirect
  {
    path: '/',
    element: <RootRedirect />,
  },

  // Hijo Protected Routes (AppShell + allowedRoles=['hijo'])
  {
    element: <ProtectedRoute allowedRoles={['hijo']} />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: '/hoy',
            element: <HomePage />,
          },
          {
            path: '/historial',
            element: <HistoryPage />,
          },
        ],
      },
    ],
  },

  // Admin Protected Routes (AppShell + allowedRoles=['admin'])
  {
    element: <ProtectedRoute allowedRoles={['admin']} />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: '/admin',
            element: <AdminChildMonitoringPage />,
          },
          {
            path: '/admin/dashboard',
            element: <AdminDashboardPage />,
          },
          {
            path: '/admin/monitoreo',
            element: <Navigate to="/admin" replace />,
          },
          {
            path: '/admin/revision',
            element: <AdminReviewPage />,
          },
          {
            path: '/admin/tareas',
            element: <AdminTasksPage />,
          },
          {
            path: '/admin/tareas/nueva',
            element: <AdminTaskFormPage />,
          },
          {
            path: '/admin/tareas/:taskId/editar',
            element: <AdminTaskFormPage />,
          },
          {
            path: '/admin/historial',
            element: <AdminHistoryPage />,
          },
          {
            path: '/admin/usuarios',
            element: <AdminUsersPage />,
          },
          {
            path: '/admin/configuracion',
            element: <AdminSettingsPage />,
          },
        ],
      },
    ],
  },

  // Wildcard 404 Route
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
