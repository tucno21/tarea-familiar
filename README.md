# 📱 Tareas Familia — Progressive Web App (PWA)

Aplicación Web Progresiva (PWA) para la gestión y seguimiento del cumplimiento de tareas familiares con soporte **Offline-First**, validación fotográfica de evidencias, compresión de imágenes en el cliente y sincronización bidireccional contra un backend en **Google Apps Script** (usando Google Sheets como base de datos relacional y Google Drive para almacenamiento de fotos).

---

## 🛠️ Stack Tecnológico

- **Frontend Core:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vitejs.dev/)
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com/) + `@tailwindcss/vite` con soporte de modo oscuro integrado
- **Enrutamiento:** [React Router v6](https://reactrouter.com/) con Lazy Loading (`React.lazy` y `<Suspense>`) y rutas protegidas por rol
- **Manejo de Estado:** [Zustand](https://zustand-demo.pmnd.rs/) (stores modulares para `auth`, `tasks`, `admin` y `sync`)
- **Persistencia Local:** [IndexedDB](https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API) mediante [Dexie.js v4](https://dexie.org/) como fuente primaria de verdad
- **Compresión de Imágenes:** `browser-image-compression` (redimensionamiento a máx. 1024px y calidad optimizada para móvil < ~300KB)
- **PWA & Offline:** `vite-plugin-pwa` + [Workbox](https://developer.chrome.com/docs/workbox/) con Service Worker autogenerado y estrategias `NetworkFirst` (API) y `CacheFirst` (estáticos)
- **Fechas & Utilidades:** `date-fns` con localización en español (`es`) y `lucide-react` para iconografía

---

## 🚀 Arquitectura Offline-First

```
+-------------------------------------------------------------+
|                      Cliente (PWA)                          |
|                                                             |
|  +------------------+             +----------------------+  |
|  |   UI / Vistas    | <=========> |   IndexedDB (Dexie)  |  |
|  |  (Hijo / Admin)  |             |  [Fuente de Verdad]  |  |
|  +------------------+             +----------------------+  |
|                                              |              |
|                                              v              |
|                                    +---------------------+  |
|                                    |      SyncQueue      |  |
|                                    +---------------------+  |
+-----------------------------------------------|-------------+
                                                |
                              (postToScript con text/plain)
                                                |
                                                v
                    +---------------------------------------+
                    |       Google Apps Script Backend      |
                    |                                       |
                    |  +----------------+  +-------------+  |
                    |  | Google Sheets  |  | Google Drive|  |
                    |  | (Base de Datos)|  |   (Fotos)   |  |
                    |  +----------------+  +-------------+  |
                    +---------------------------------------+
```

1. **Lecturas y Escrituras Inmediatas:** Toda acción (crear tarea, capturar foto, aprobar revisión) se guarda de inmediato en **IndexedDB**.
2. **Cola de Sincronización (`syncQueue`):** Cada cambio genera un ítem en la cola local.
3. **CORS sin Preflight en Apps Script:** Para evitar el bloqueo por peticiones `OPTIONS`, las peticiones HTTP POST se envían con `Content-Type: text/plain;charset=utf-8` serializando el cuerpo con `JSON.stringify`.
4. **Reconexión Automática:** El Service Worker y los event listeners `online`/`offline` detectan el regreso de la conexión y disparan la sincronización completa (`runFullSync`).

---

## ⚙️ Instalación y Configuración

### 1. Clonar e Instalar Dependencias

```bash
git clone <url-del-repositorio>
cd tareahijo
npm install
```

### 2. Configuración de Variables de Entorno

Copia el archivo de ejemplo `.env.example` a `.env`:

```bash
cp .env.example .env
```

Edita `.env` y coloca la URL de tu Web App de Google Apps Script:

```env
VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/AKfycb.../exec
```

> **Nota:** Si se deja vacío `VITE_APPS_SCRIPT_URL`, la app funcionará en modo 100% local/offline utilizando IndexedDB.

### 3. Ejecución en Desarrollo

```bash
npm run dev
```

### 4. Compilación para Producción y Verificación PWA

```bash
npm run build
npm run preview
```

---

## 🔐 Seguridad y Credenciales Predefinidas

- **Criptografía Web Nativa:** Las contraseñas se procesan mediante la Web Crypto API (`crypto.subtle.digest('SHA-256')`). **Nunca se almacenan ni transmiten contraseñas en texto plano**.
- **Sesión Ligera:** Solo se persiste el identificador `userId` en `localStorage` (`family_tasks_session_user_id`), recuperando los datos del usuario directamente desde la base de datos local.

### Usuarios de Semilla Offline (Primer Arranque)

| Rol | Usuario | Contraseña por defecto | Ruta Principal |
| :--- | :--- | :--- | :--- |
| **Administrador (Papá)** | `papa` | `admin123` | `/admin` |
| **Hijo** | `hijo1` | `hijo123` | `/hoy` |

---

## ☁️ Configuración del Backend (Google Apps Script)

1. Crea un nuevo proyecto en [Google Apps Script](https://script.google.com/).
2. Crea una hoja de cálculo en Google Sheets con las pestañas: `Usuarios`, `Tareas`, `Completions`.
3. Crea una carpeta en Google Drive para almacenar las imágenes de evidencia.
4. Implementa la función `doPost(e)` que procese `JSON.parse(e.postData.contents)` para las siguientes acciones:
   - `getUsers`, `getTasks`, `getCompletions`
   - `createTask`, `updateTask`
   - `submitCompletion` (guarda la foto en base64 en Drive y registra la URL en Sheets)
   - `reviewCompletion` (actualiza el estado de la tarea y comentarios)
5. Despliega el script como **Aplicación Web**:
   - *Ejecutar como:* **Yo (tu cuenta de Google)**.
   - *Quién tiene acceso:* **Cualquiera (Anyone)**.
6. Copia la URL de la aplicación web resultante y pégala en `VITE_APPS_SCRIPT_URL` dentro de tu `.env`.

---

## 📋 Checklist de Entrega y Roadmap

### ✅ Funcionalidades Implementadas (100% Completadas)
- [x] Configuración modular Vite + React 19 + TypeScript + Tailwind CSS v4 con dark mode.
- [x] PWA instalable con manifest, Service Worker (`vite-plugin-pwa`), caché Workbox y banner no intrusivo (`InstallPrompt`).
- [x] Íconos PWA generados (192x192, 512x512 y 512x512 maskable).
- [x] Esquema completo de IndexedDB con Dexie.js (`users`, `tasks`, `completions`, `syncQueue`).
- [x] Autenticación local segura con SHA-256, Zustand store y protección de rutas por rol.
- [x] Vista del Hijo (`/hoy`): tareas del día filtradas por fecha y frecuencia (diaria/días específicos).
- [x] Captura de fotos con cámara nativa móvil (`capture="environment"`) y compresión en el cliente con `browser-image-compression`.
- [x] Vista de historial propio del hijo (`/historial`) con miniaturas de fotos y comentarios de retroalimentación.
- [x] Panel de Administración (`/admin`): métricas de revisión, estadísticas semanales por hijo y accesos rápidos.
- [x] CRUD de Tareas de Administrador (`/admin/tareas`, `/admin/tareas/nueva`, `/admin/tareas/:taskId/editar`) con desactivación lógica (`activo=false`).
- [x] Cola de Revisión de Evidencias (`/admin/revision`) con visualización de fotos, aprobación y rechazo con feedback.
- [x] Historial Global de Administrador (`/admin/historial`) con filtros combinados (hijo, estado, fechas).
- [x] Capa de sincronización con Google Apps Script sin preflight CORS (`text/plain`), push/pull y manejo de reintentos.
- [x] Indicador persistente de conectividad (Online/Offline) y estado de sincronización con botón manual y auto-sync.
- [x] Sistema de Toast Notifications ligero y componentes reutilizables (`Spinner`, `ErrorState`).
- [x] Arquitectura multi-hijo completamente escalable basada en la tabla `users` (sin nombres ni IDs hardcodeados).

### 🔮 Mejoras Futuras Sugeridas
- [ ] Notificaciones Push Web cuando el administrador aprueba/rechaza una evidencia o cuando se asigna una nueva tarea.
- [ ] Gestión CRUD de usuarios (Hijos) directamente desde la interfaz del Administrador.
- [ ] Sistema de recompensas/puntos acumulables canjeables por premios familiares.
- [ ] Exportación de reportes de cumplimiento a PDF o Excel desde la vista de Historial.
- [ ] Edición/recorte de fotos antes de enviar la evidencia.
