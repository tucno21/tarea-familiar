# 📱 Tasks — Progressive Web App (PWA) Offline-First

**Tasks** es una Aplicación Web Progresiva (PWA) moderna, rápida y segura diseñada para la gestión, cumplimiento y supervisión de tareas y hábitos en el hogar. Cuenta con soporte completo **Offline-First**, validación fotográfica en vivo con la cámara, compresión inteligente de imágenes en el cliente, resolución de conflictos multi-dispositivo y sincronización bidireccional contra un backend serverless en **Google Apps Script** (utilizando **Google Sheets** como base de datos y **Google Drive** para almacenamiento de evidencias fotográficas).

---

## 📑 Tabla de Contenidos

1. [🌟 Características Principales](#-características-principales)
2. [🛠️ Stack Tecnológico](#️-stack-tecnológico)
3. [🚀 Arquitectura Offline-First y Sincronización](#-arquitectura-offline-first-y-sincronización)
4. [👥 Roles y Credenciales Predefinidas](#-roles-y-credenciales-predefinidas)
5. [📱 Módulos y Experiencia de Usuario (UI/UX)](#-módulos-y-experiencia-de-usuario-uiux)
6. [☁️ Configuración de Google Sheets & Google Apps Script](#️-configuración-de-google-sheets--google-apps-script)
7. [⚙️ Instalación, Desarrollo y Compilación](#️-instalación-desarrollo-y-compilación)
8. [🚀 Despliegue en Vercel](#-despliegue-en-vercel)
9. [📂 Estructura del Proyecto (Referencia para Desarrolladores e IA)](#-estructura-del-proyecto-referencia-para-desarrolladores-e-ia)

---

## 🌟 Características Principales

- **⚡ 100% Offline-First:** La aplicación lee y escribe instantáneamente en IndexedDB mediante Dexie.js. Funciona con o sin conexión a internet sin bloqueos.
- **📸 Evidencia Fotográfica en Vivo:** Captura de fotos exclusivamente a través de la cámara en tiempo real (`getUserMedia`) para garantizar veracidad. Compresión automática (< ~300KB) antes de la subida a Google Drive.
- **🎯 Tareas con o sin Foto Opcional:** Configuración individual por tarea (`requiereFoto`). Si no requiere foto, se completa en 1 solo tap (`[✓ Listo]`).
- **👑 Panel Coach (Administrador):**
  - **Monitoreo Diario en Vivo (`/admin`):** Vista de actividades del día por hijo con selector rápido, progreso diario, inspección de fotos y aprobación/rechazo en un clic.
  - **Gestión de Tareas (`/admin/tareas`):** Crear, editar, alternar estado activo/inactivo y eliminar tareas con frecuencias diarias o días específicos de la semana.
  - **Revisión de Evidencias (`/admin/revision`):** Bandeja de revisiones pendientes con zoom de fotos, fecha/hora y notas de retroalimentación.
  - **Historial Completo (`/admin/historial`):** Filtros por hijo, rango de fechas y estados de cumplimiento.
  - **Gestión de Hijos (`/admin/usuarios`):** Crear hijos, asignar colores de avatar y cambiar contraseñas.
  - **Ajustes y Configuración PWA (`/admin/configuracion`):** Conexión con Google Apps Script, prueba de conectividad, tutorial interactivo, botón para copiar código de backend, actualización de versión PWA y restablecimiento de datos.
- **👦 Panel Hijo (`/hoy` e `/historial`):**
  - Lista de actividades diarias con tarjetas interactivas, barra de progreso y badges de estado (`Pendiente`, `Esperando Revisión`, `Aprobado`, `Rechazado`).
  - Historial personal de actividades con fotos y comentarios del Coach.
- **🔄 Sincronización Multi-Dispositivo Inteligente:**
  - **Last-Write-Wins (LWW):** Resolución automática de conflictos basada en marcas de tiempo ISO (`updatedAt`).
  - **Push-Before-Pull:** Garantiza que los cambios locales nunca se sobreescriban con datos antiguos de la nube.
  - **Deduplicación Idempotente:** Google Apps Script actualiza filas existentes en lugar de duplicarlas.
  - **Onboarding Automático:** Dispositivos secundarios descargan automáticamente los datos existentes de Google Sheets sin contaminar la nube con semillas locales.
- **📲 PWA Instalable:** Compatible con Android, iOS (Safari "Agregar al inicio"), Windows, Mac y Chrome/Edge. Incluye banner de instalación nativo y modo oscuro persistente.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend Core** | [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Vite](https://vitejs.dev/) |
| **Diseño y Estilos** | [Tailwind CSS v4](https://tailwindcss.com/) (`@tailwindcss/vite`), Modo Oscuro / Claro automático y manual |
| **Iconografía y UI** | [Lucide React](https://lucide.dev/), Componentes modulares accesibles con Tailwind |
| **Enrutamiento** | [React Router v7](https://reactrouter.com/) con rutas protegidas por rol y Lazy Loading |
| **Gestión de Estado** | [Zustand](https://github.com/pmndrs/zustand) (stores independientes: `authStore`, `taskStore`, `adminStore`, `syncStore`) |
| **Base de Datos Local** | [IndexedDB](https://developer.mozilla.org/es/docs/Web/API/IndexedDB_API) mediante [Dexie.js v4](https://dexie.org/) |
| **Cámara y Compresión** | Web Media Streams (`getUserMedia`) + `browser-image-compression` |
| **PWA & Service Worker** | `vite-plugin-pwa` + [Workbox](https://developer.chrome.com/docs/workbox/) con estrategias `NetworkFirst` (API) y `CacheFirst` (recursos estáticos e imágenes) |
| **Backend Serverless** | [Google Apps Script](https://developers.google.com/apps-script) + **Google Sheets** (BD relacional) + **Google Drive** (imágenes públicas) |
| **Despliegue** | [Vercel](https://vercel.com/) con reglas de reescritura SPA en `vercel.json` |

---

## 🚀 Arquitectura Offline-First y Sincronización

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Cliente PWA (React + Dexie)                     │
│                                                                        │
│   ┌───────────────────┐               ┌────────────────────────────┐   │
│   │    UI / Vistas    │ <===========> │     IndexedDB (Dexie)      │   │
│   │   (Coach / Hijo)  │  (Inmediato)  │    [Fuente de Verdad]      │   │
│   └───────────────────┘               └────────────────────────────┘   │
│                                                     │                  │
│                                                     ▼                  │
│                                       ┌────────────────────────────┐   │
│                                       │     db.syncQueue (Cola)    │   │
│                                       └────────────────────────────┘   │
└─────────────────────────────────────────────────────┬──────────────────┘
                                                      │
                       POST text/plain (CORS sin preflight OPTIONS)
                                                      │
                                                      ▼
                        ┌──────────────────────────────────────────────┐
                        │          Google Apps Script Backend          │
                        │                                              │
                        │    ┌──────────────────┐  ┌────────────────┐  │
                        │    │  Google Sheets   │  │  Google Drive  │  │
                        │    │  (Base de Datos) │  │  (Fotos CDN)   │  │
                        │    └──────────────────┘  └────────────────┘  │
                        └──────────────────────────────────────────────┘
```

### Ciclo de Sincronización Robusto:
1. **Push Primero:** Se envían los elementos pendientes en `db.syncQueue` (`syncUsers`, `syncTasks`, `syncReviews`, `syncCompletions`).
2. **Pull Después:** Se descargan las novedades de Google Sheets (`getUsers`, `getTasks`, `getCompletions`).
3. **Protección de Datos Locales:** Si una tarea o usuario tiene cambios pendientes en la cola o su marca de tiempo `updatedAt` local es más reciente que la de la nube, la descarga **no sobreescribe** la edición local.

---

## 👥 Roles y Credenciales Predefinidas

El sistema incluye seguridad mediante hash criptográfico **SHA-256** nativo (Web Crypto API):

| Rol | Usuario | Contraseña por defecto | Nombre en Pantalla | Vista de Entrada |
| :--- | :--- | :--- | :--- | :--- |
| **Administrador** | `coach` | `admin123` *(o `coach123`)* | **Coach** | `/admin` (Monitoreo de Actividades) |
| **Hijo** | `hijo1` | `hijo123` | **Hijo 1** | `/hoy` (Tareas del Día) |

*(Nota: En la pantalla de inicio de sesión `/login` existen botones de acceso rápido para pruebas con 1 solo clic).*

---

## 📱 Módulos y Experiencia de Usuario (UI/UX)

### 1. Panel de Coach
- **Drawer Lateral (Menú Desplegable):** Acceso a todas las secciones administrativas, tarjeta de perfil con color personalizado, alternador de tema oscuro y botón de cerrar sesión.
- **Barra Inferior Móvil (3 Pestañas Clave):**
  1. `Hoy` (`/admin`): Monitoreo de actividades de los hijos en tiempo real.
  2. `Revisión` (`/admin/revision`): Aprobación/rechazo de evidencias fotográficas.
  3. `Historial` (`/admin/historial`): Registro histórico de cumplimientos.
- **Otras Vistas Administrativas (Vía Drawer o Enlaces):**
  - `Métricas` (`/admin/dashboard`): Estadísticas de cumplimiento semanal y resumen global.
  - `Tareas` (`/admin/tareas`): Listado de tareas con toggle activo/inactivo y botón para crear nueva tarea.
  - `Hijos` (`/admin/usuarios`): Administración de cuentas de hijos.
  - `Ajustes` (`/admin/configuracion`): Configuración de URL de Google Apps Script y mantenimiento PWA.

### 2. Panel del Hijo
- **Actividades de Hoy (`/hoy`):** Tarjetas interactivas que muestran la tarea, si requiere foto, su estado y el botón para completarla (con cámara en vivo o botón directo de listo).
- **Mi Historial (`/historial`):** Resumen de tareas completadas, fotos enviadas y retroalimentación del Coach.

---

## ☁️ Configuración de Google Sheets & Google Apps Script

Puedes configurar tu propio backend en menos de 3 minutos:

1. Crea una hoja nueva en [Google Sheets](https://sheets.new).
2. Ve a **Extensiones ➔ Apps Script**.
3. En la app **Tasks**, ve a **Menú Lateral ➔ Configuración y PWA** (`/admin/configuracion`) y pulsa **"Copiar Código Completo"**.
4. Pega el código en el editor de Apps Script y guarda (`Ctrl + S`).
5. Haz clic en **Implementar ➔ Nueva implementación**:
   - **Tipo:** Aplicación web
   - **Ejecutar como:** *Yo (tu cuenta de Google)*
   - **Quién tiene acceso:** *Cualquier usuario (Anyone)*
6. Copia la **URL de la aplicación web** (terminada en `/exec`).
7. Pégala en el campo de configuración de la app **Tasks** y pulsa **"Guardar y Probar Conexión"**.

---

## ⚙️ Instalación, Desarrollo y Compilación

### Requisitos Previos:
- Node.js 18+ y npm / pnpm / yarn.

### 1. Instalar Dependencias:
```bash
npm install
```

### 2. Ejecutar en Servidor Local de Desarrollo:
```bash
npm run dev
```
Accede a `http://localhost:5173`. Para probar en dispositivos móviles en la misma red Wi-Fi, Vite expone la dirección IP local (ej. `http://192.168.1.X:5173`).

### 3. Compilar para Producción:
```bash
npm run build
```
Genera los bundles optimizados en la carpeta `dist/` junto con el Service Worker y el manifiesto PWA.

### 4. Probar la Versión Compilada:
```bash
npm run preview
```

---

## 🚀 Despliegue en Vercel

El proyecto incluye el archivo de configuración [vercel.json](file:///D:/proyectoreact/tareahijo/vercel.json) listo para producción:

1. Sube el repositorio a GitHub / GitLab / Bitbucket.
2. Importa el proyecto en [Vercel](https://vercel.com/).
3. Framework Preset: **Vite**.
4. Build Command: `npm run build`.
5. Output Directory: `dist`.
6. Haz clic en **Deploy**.

Las rutas de React Router y la caché del Service Worker funcionarán de forma óptima sin configuraciones adicionales.

---

## 📂 Estructura del Proyecto (Referencia para Desarrolladores e IA)

```
tareahijo/
├── public/
│   ├── icons/
│   │   ├── icon-192x192.png           # Icono PWA estándar
│   │   ├── icon-512x512.png           # Icono PWA alta resolución
│   │   └── icon-maskable-512x512.png  # Icono PWA adaptable (maskable)
│   └── favicon.svg                    # Favicon del navegador
├── src/
│   ├── app/
│   │   └── router.tsx                 # Enrutador React Router v7 con lazy loading y guards
│   ├── components/
│   │   ├── layout/
│   │   │   └── AppShell.tsx           # Shell principal con Drawer lateral y barra inferior de 3 tabs
│   │   ├── tasks/
│   │   │   ├── TaskCard.tsx           # Tarjeta interactiva de tarea para el hijo
│   │   │   └── PhotoCaptureModal.tsx  # Modal con cámara en vivo (getUserMedia) y compresión
│   │   └── ui/                        # Componentes UI reutilizables (Button, Card, Input, Toast, etc.)
│   ├── db/
│   │   ├── database.ts                # Esquema IndexedDB Dexie (users, tasks, completions, syncQueue)
│   │   └── seed.ts                    # Semilla inicial (Coach, Hijo 1, Tarea 'Ordenar Cuarto') y hashing
│   ├── features/
│   │   ├── admin/
│   │   │   └── adminStore.ts          # Store de administración (CRUD tareas, usuarios, revisiones)
│   │   ├── auth/
│   │   │   └── authStore.ts           # Store de autenticación, login y restauración de sesión
│   │   ├── sync/
│   │   │   ├── syncService.ts         # Servicio push-before-pull, deduplicación y conversión Base64
│   │   │   └── syncStore.ts           # Store de estado de sincronización y eventos online/offline
│   │   └── tasks/
│   │       └── taskStore.ts           # Store de tareas para la vista del hijo
│   ├── lib/
│   │   └── apiClient.ts               # Cliente Axios text/plain para Google Apps Script
│   ├── pages/
│   │   ├── AdminChildMonitoringPage.tsx # Monitoreo de actividades diarias por hijo (Vista principal /admin)
│   │   ├── AdminDashboardPage.tsx       # Métricas y estadísticas semanales (/admin/dashboard)
│   │   ├── AdminHistoryPage.tsx         # Historial global de cumplimientos con filtros (/admin/historial)
│   │   ├── AdminReviewPage.tsx          # Bandeja de revisión y aprobación de evidencias (/admin/revision)
│   │   ├── AdminSettingsPage.tsx        # Configuración Apps Script, tutorial y PWA (/admin/configuracion)
│   │   ├── AdminTaskFormPage.tsx        # Formulario de creación/edición de tareas (/admin/tareas/nueva)
│   │   ├── AdminTasksPage.tsx           # Listado y gestión de tareas (/admin/tareas)
│   │   ├── AdminUsersPage.tsx           # Gestión de cuentas de hijos (/admin/usuarios)
│   │   ├── HistoryPage.tsx              # Historial personal del hijo (/historial)
│   │   ├── HomePage.tsx                 # Tareas del día del hijo (/hoy)
│   │   ├── LoginPage.tsx                # Inicio de sesión con botones de prueba rápida (/login)
│   │   └── NotFoundPage.tsx             # Manejo de rutas 404
│   ├── types/
│   │   └── index.ts                   # Interfaces TypeScript (User, Task, Completion, SyncQueueItem)
│   ├── App.tsx                        # Componente raíz con AuthProvider y ToastProvider
│   ├── index.css                      # Tailwind CSS v4 y estilos de animación
│   └── main.tsx                       # Entrada de React y registro explícito del Service Worker PWA
├── index.html                         # Plantilla HTML con meta tags para iOS/Android y tema
├── vercel.json                        # Configuración de reescritura de rutas SPA y cabeceras PWA para Vercel
├── vite.config.ts                     # Configuración Vite, Tailwind v4 y plugin VitePWA con Workbox
├── tsconfig.json                      # Configuración TypeScript del proyecto
└── package.json                       # Dependencias y scripts de ejecución
```

---

## 📄 Licencia

Este proyecto está disponible bajo la licencia MIT.
