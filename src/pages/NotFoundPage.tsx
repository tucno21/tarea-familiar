import type { FC } from 'react'
import { Link } from 'react-router-dom'
import { Card, Button } from '@/components/ui'
import { FileQuestion, Home } from 'lucide-react'
import { useAuthStore } from '@/features/auth'

export const NotFoundPage: FC = () => {
  const { currentUser } = useAuthStore()
  const homePath = currentUser?.role === 'admin' ? '/admin' : '/hoy'

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 flex items-center justify-center mx-auto">
          <FileQuestion className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Página no encontrada</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          La ruta a la que intentas acceder no existe o fue movida.
        </p>
        <div className="pt-2">
          <Link to={homePath}>
            <Button className="gap-2">
              <Home className="w-4 h-4" /> Volver al inicio
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  )
}

export default NotFoundPage
