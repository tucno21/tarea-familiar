# 📱 Tareas Familia — Progressive Web App (PWA)

Aplicación Web Progresiva (PWA) para la gestión y seguimiento del cumplimiento de tareas familiares con soporte **Offline-First**, validación fotográfica de evidencias, compresión de imágenes en el cliente y sincronización bidireccional contra un backend en **Google Apps Script** (usando Google Sheets como base de datos relacional y Google Drive para almacenamiento de fotos).

---

## 🛠️ Stack Tecnológico

- **Frontend Core:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vitejs.dev/)
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com/) + `@tailwindcss/vite` con soporte de modo oscuro integrado
- **Enrutamiento:** [React Router v6](https://reactrouter.com/) con Lazy Loading (`React.lazy` y `<Suspense>`) y rutas protegidas por rol
- **Manejo de Estado:** [Zustand](https://zustand-demo.pmnd.rs/) (stores modulares para `auth`, `tasks`, `admin` y `sync`)
- **Persistencia Local:** [IndexedDB](https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API) mediante [Dexie.js v4](https://dexie.org/) como fuente primaria de verdad
- **Cámara & Compresión:** Transmisión en vivo con `getUserMedia` y compresión con `browser-image-compression` (< ~300KB)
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
5. **Configuración Dinámica desde la App:** La URL de Google Apps Script se puede configurar y guardar directamente desde la vista de **Ajustes** del Administrador (`/admin/configuracion`) sin necesidad de editar archivos `.env`.

---

## ⚙️ Instalación y Ejecución

### 1. Clonar e Instalar Dependencias

```bash
git clone <url-del-repositorio>
cd tareahijo
npm install
```

### 2. Ejecución en Desarrollo

```bash
npm run dev
```

### 3. Compilación para Producción y Verificación PWA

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

## ☁️ Configuración de Google Sheets & Google Apps Script

Puedes ver el tutorial completo paso a paso y copiar el código de Google Apps Script directamente desde la vista **Ajustes** (`/admin/configuracion`) dentro de la app:

1. Crea una hoja en Google Sheets con 3 pestañas: `Usuarios`, `Tareas`, `Completions`.
2. Ve a **Extensiones > Apps Script** y pega el código provisto en el tutorial.
3. Despliega como **Aplicación web** (*Ejecutar como:* **Yo**, *Acceso:* **Cualquier usuario**).
4. Copia la URL terminada en `/exec` y pégala en el campo de configuración de la app.

---

## 📋 Funcionalidades y Herramientas de Mantenimiento

- **Actualizar Versión PWA:** Limpia la caché de archivos (HTML, JS, CSS) para descargar la última versión sin afectar la base de datos local.
- **Restablecer Base de Datos:** Limpia todas las tablas locales de IndexedDB y reinstala los datos iniciales tras confirmación en alerta de seguridad.
- **Tutorial Integrado:** Guía interactiva paso a paso con botón para copiar el código del backend con un solo clic.
