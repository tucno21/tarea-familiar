import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell, ProtectedRoute } from '@/components/layout'
import { HomePage, LoginPage, AdminPage } from '@/pages'

export const router = createBrowserRouter([
  // Standalone Public Route (Main entry when unauthenticated)
  {
    path: '/login',
    element: <LoginPage />,
  },

  // Authenticated App Shell & Protected Routes
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: '/',
            element: <HomePage />,
          },
          {
            element: <ProtectedRoute allowedRoles={['admin']} />,
            children: [
              {
                path: '/admin',
                element: <AdminPage />,
              },
            ],
          },
        ],
      },
    ],
  },

  // Catch-all
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
])
