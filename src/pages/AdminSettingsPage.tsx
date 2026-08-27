import { useState, useEffect, type FC } from 'react'
import { Card, Button, Input, useToast } from '@/components/ui'
import {
  Settings,
  RefreshCw,
  Trash2,
  Save,
  BookOpen,
  Copy,
  Check,
  AlertTriangle,
  ShieldAlert,
  X,
  Link as LinkIcon,
  Database,
  Sparkles,
  Info,
} from 'lucide-react'
import { getAppsScriptUrl, setAppsScriptUrl } from '@/lib/apiClient'
import { useSyncStore } from '@/features/sync'
import { useAuthStore } from '@/features/auth'
import { SYNC_STATES_GUIDE } from '@/components/sync/SyncHelpModal'
import { db, seedInitialUsers } from '@/db'

const APP_VERSION = 'v1.2.0 (PWA Offline-First)'

// Script template for Google Apps Script Code.gs with AUTO-CREATION of Sheets and Columns
const GOOGLE_APPS_SCRIPT_CODE = `/**
 * =========================================================================
 * BACKEND GOOGLE APPS SCRIPT PARA TAREAS FAMILIARES
 * =========================================================================
 * ¡CREACIÓN Y CONFIGURACIÓN 100% AUTOMÁTICA DE HOJAS Y COLUMNAS!
 *
 * Instrucciones:
 * 1. En tu Google Sheet en blanco, ve a Extensiones > Apps Script.
 * 2. Borra todo lo que haya y pega este código completo.
 * 3. Si tienes una carpeta de Google Drive para fotos, pega su ID en FOLDER_ID_DRIVE.
 * 4. Haz clic en "Implementar" > "Nueva implementación" > Tipo: "Aplicación web".
 *    - Ejecutar como: "Yo" (tu cuenta)
 *    - Quién tiene acceso: "Cualquier usuario" (Anyone)
 * 5. Copia la URL terminada en /exec y pégala en la app.
 * =========================================================================
 */

// ID opcional de la carpeta en Google Drive para fotos (si está vacío, las guarda en tu unidad principal)
const FOLDER_ID_DRIVE = "";

/**
 * Se ejecuta automáticamente al abrir la hoja de cálculo o al recibir la primera petición
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu("🚀 Tareas Familia")
    .addItem("Inicializar / Reparar Estructura", "setupInitialSheets")
    .addToUi();
}

/**
 * Crea automáticamente las 3 pestañas con sus columnas, colores y usuarios iniciales
 */
function setupInitialSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Pestaña Usuarios
  const sheetUsers = getOrCreateSheet(ss, "Usuarios", [
    "id", "username", "passwordHash", "role", "nombre", "avatarColor"
  ], "#2563eb");
  
  // Semilla inicial si está vacía
  if (sheetUsers.getLastRow() <= 1) {
    sheetUsers.appendRow([
      "user-admin-coach",
      "coach",
      "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9", // admin123 (SHA-256)
      "admin",
      "Coach",
      "#3b82f6"
    ]);
    sheetUsers.appendRow([
      "user-hijo-1",
      "hijo1",
      "b936224745a345b0e36811fae9599d0b88ad4a3edcbdd2a4079f88cbad825f25", // hijo123 (SHA-256)
      "hijo",
      "Hijo 1",
      "#10b981"
    ]);
  }

  // 2. Pestaña Tareas
  const sheetTasks = getOrCreateSheet(ss, "Tareas", [
    "id", "titulo", "descripcion", "frecuencia", "diasSemana", "asignadoA", "activo", "requiereFoto", "createdAt", "updatedAt"
  ], "#1e293b");

  if (sheetTasks.getLastRow() <= 1) {
    const nowStr = new Date().toISOString();
    sheetTasks.appendRow([
      "task-ordenar-cuarto",
      "Ordenar Cuarto",
      "Dejar el cuarto limpio, la cama tendida y las cosas en su lugar.",
      "diaria",
      "",
      "user-hijo-1",
      true,
      true,
      nowStr,
      nowStr
    ]);
  }

  // 3. Pestaña Completions
  getOrCreateSheet(ss, "Completions", [
    "id", "taskId", "userId", "fecha", "horaCompletado", "fotoRemotaUrl", "estado", "comentarioAdmin", "createdAt", "tituloActividadExtra", "estrellasGanadas"
  ], "#059669");

  // 4. Pestaña StarTransactions
  getOrCreateSheet(ss, "StarTransactions", [
    "id", "userId", "tipo", "cantidad", "motivo", "fecha", "createdAt", "completionId"
  ], "#f59e0b");

  // Eliminar Hoja 1 por defecto si existe y está vacía
  const defaultSheet = ss.getSheetByName("Hoja 1") || ss.getSheetByName("Sheet1");
  if (defaultSheet && ss.getSheets().length > 1) {
    try { ss.deleteSheet(defaultSheet); } catch (e) {}
  }
}

function doPost(e) {
  try {
    // Asegurar que las hojas existen
    setupInitialSheets();

    const rawContents = e.postData.contents;
    const request = JSON.parse(rawContents);
    const action = request.action;
    const payload = request.payload || {};

    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "getUsers") {
      const sheet = ss.getSheetByName("Usuarios");
      const users = sheetToObjects(sheet).map(u => {
        let pHash = String(u.passwordHash || "").trim();
        // Si el password en la hoja está en texto plano, lo hashea automáticamente a SHA-256
        if (pHash && (pHash.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(pHash))) {
          pHash = hashSha256(pHash);
        }
        return {
          ...u,
          username: String(u.username || "").trim().toLowerCase(),
          passwordHash: pHash
        };
      });
      return jsonResponse({ success: true, data: users });
    }

    if (action === "createUser") {
      const sheet = ss.getSheetByName("Usuarios");
      let pHash = String(payload.passwordHash || "").trim();
      if (pHash && (pHash.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(pHash))) {
        pHash = hashSha256(pHash);
      }

      const data = sheet.getDataRange().getDisplayValues();
      const headers = data.length > 0 ? data[0] : [];
      const idIndex = headers.indexOf("id");
      const usernameIndex = headers.indexOf("username");
      let existingRow = -1;

      for (let i = 1; i < data.length; i++) {
        if ((idIndex !== -1 && data[i][idIndex] === payload.id) ||
            (usernameIndex !== -1 && String(data[i][usernameIndex]).toLowerCase() === String(payload.username).toLowerCase())) {
          existingRow = i + 1;
          break;
        }
      }

      if (existingRow !== -1) {
        updateRowById(sheet, payload.id, {
          username: String(payload.username || "").trim().toLowerCase(),
          passwordHash: pHash,
          role: payload.role,
          nombre: payload.nombre,
          avatarColor: payload.avatarColor || "#10b981"
        });
      } else {
        sheet.appendRow([
          payload.id,
          String(payload.username || "").trim().toLowerCase(),
          pHash,
          payload.role,
          payload.nombre,
          payload.avatarColor || "#10b981"
        ]);
      }
      return jsonResponse({ success: true });
    }

    if (action === "updateUser") {
      const sheet = ss.getSheetByName("Usuarios");
      const updates = { ...(payload.updates || {}) };
      if (updates.passwordHash) {
        let pHash = String(updates.passwordHash).trim();
        if (pHash && (pHash.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(pHash))) {
          updates.passwordHash = hashSha256(pHash);
        }
      }
      if (updates.username) {
        updates.username = String(updates.username).trim().toLowerCase();
      }
      updateRowById(sheet, payload.userId, updates);
      return jsonResponse({ success: true });
    }

    if (action === "deleteUser") {
      const sheet = ss.getSheetByName("Usuarios");
      deleteRowById(sheet, payload.userId);
      return jsonResponse({ success: true });
    }

    if (action === "getTasks") {
      const sheet = ss.getSheetByName("Tareas");
      const tasks = sheetToObjects(sheet).map(t => {
        let dias = undefined;
        if (t.diasSemana && String(t.diasSemana).trim()) {
          try { dias = JSON.parse(t.diasSemana); } catch (e) {}
        }
        return {
          ...t,
          activo: t.activo === true || t.activo === "true" || t.activo === "TRUE",
          requiereFoto: t.requiereFoto === undefined || String(t.requiereFoto).trim() === "" ? true : (t.requiereFoto === true || String(t.requiereFoto).toLowerCase() === "true"),
          diasSemana: dias
        };
      });
      return jsonResponse({ success: true, data: tasks });
    }

    if (action === "getCompletions") {
      const sheet = ss.getSheetByName("Completions");
      const completions = sheetToObjects(sheet);
      return jsonResponse({ success: true, data: completions });
    }

    if (action === "createTask") {
      const sheet = ss.getSheetByName("Tareas");
      const data = sheet.getDataRange().getDisplayValues();
      const headers = data.length > 0 ? data[0] : [];
      const idIndex = headers.indexOf("id");
      let existingRow = -1;

      if (idIndex !== -1) {
        for (let i = 1; i < data.length; i++) {
          if (data[i][idIndex] === payload.id) {
            existingRow = i + 1;
            break;
          }
        }
      }

      const asignadoAVal = Array.isArray(payload.asignadoA)
        ? JSON.stringify(payload.asignadoA)
        : (payload.asignadoA || "");

      if (existingRow !== -1) {
        updateRowById(sheet, payload.id, {
          titulo: payload.titulo,
          descripcion: payload.descripcion || "",
          frecuencia: payload.frecuencia,
          diasSemana: payload.diasSemana ? (Array.isArray(payload.diasSemana) ? JSON.stringify(payload.diasSemana) : payload.diasSemana) : "",
          asignadoA: asignadoAVal,
          activo: payload.activo,
          requiereFoto: payload.requiereFoto !== false,
          updatedAt: payload.updatedAt || new Date().toISOString()
        });
      } else {
        sheet.appendRow([
          payload.id,
          payload.titulo,
          payload.descripcion || "",
          payload.frecuencia,
          payload.diasSemana ? (Array.isArray(payload.diasSemana) ? JSON.stringify(payload.diasSemana) : payload.diasSemana) : "",
          asignadoAVal,
          payload.activo,
          payload.requiereFoto !== false,
          payload.createdAt || new Date().toISOString(),
          payload.updatedAt || new Date().toISOString()
        ]);
      }
      return jsonResponse({ success: true });
    }

    if (action === "updateTask") {
      const sheet = ss.getSheetByName("Tareas");
      const updates = { ...(payload.updates || {}) };
      if (updates.diasSemana !== undefined) {
        updates.diasSemana = Array.isArray(updates.diasSemana) ? JSON.stringify(updates.diasSemana) : updates.diasSemana;
      }
      if (updates.asignadoA !== undefined) {
        updates.asignadoA = Array.isArray(updates.asignadoA) ? JSON.stringify(updates.asignadoA) : updates.asignadoA;
      }
      if (updates.requiereFoto !== undefined) {
        updates.requiereFoto = updates.requiereFoto !== false;
      }
      if (!updates.updatedAt) {
        updates.updatedAt = new Date().toISOString();
      }
      updateRowById(sheet, payload.taskId, updates);
      return jsonResponse({ success: true });
    }

    if (action === "deleteTask") {
      const sheet = ss.getSheetByName("Tareas");
      deleteRowById(sheet, payload.taskId);
      return jsonResponse({ success: true });
    }

    if (action === "submitCompletion") {
      let fotoUrl = "";
      if (payload.fotoBase64) {
        try {
          const decodedBlob = Utilities.newBlob(
            Utilities.base64Decode(payload.fotoBase64),
            "image/jpeg",
            "evidencia_" + payload.completionId + ".jpg"
          );
          let folder;
          if (FOLDER_ID_DRIVE && FOLDER_ID_DRIVE.trim()) {
            folder = DriveApp.getFolderById(FOLDER_ID_DRIVE.trim());
          } else {
            folder = DriveApp.getRootFolder();
          }
          const file = folder.createFile(decodedBlob);
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          fotoUrl = "https://lh3.googleusercontent.com/d/" + file.getId();
        } catch (imgErr) {
          fotoUrl = "";
        }
      }

      const sheet = ss.getSheetByName("Completions");
      const data = sheet.getDataRange().getDisplayValues();
      const headers = data.length > 0 ? data[0] : [];
      const idIndex = headers.indexOf("id");
      const taskIndex = headers.indexOf("taskId");
      const userIndex = headers.indexOf("userId");
      const fechaIndex = headers.indexOf("fecha");
      let existingRow = -1;

      for (let i = 1; i < data.length; i++) {
        const matchId = idIndex !== -1 && data[i][idIndex] === payload.completionId;
        const matchTaskUserDate = taskIndex !== -1 && userIndex !== -1 && fechaIndex !== -1 &&
                                  data[i][taskIndex] === payload.taskId &&
                                  data[i][userIndex] === payload.userId &&
                                  data[i][fechaIndex] === payload.fecha;
        if (matchId || matchTaskUserDate) {
          existingRow = i + 1;
          break;
        }
      }

      if (existingRow !== -1) {
        const targetId = idIndex !== -1 ? data[existingRow - 1][idIndex] : payload.completionId;
        updateRowById(sheet, targetId, {
          taskId: payload.taskId,
          userId: payload.userId,
          fecha: payload.fecha,
          horaCompletado: payload.horaCompletado,
          fotoRemotaUrl: fotoUrl || undefined,
          estado: payload.estado || "pendiente_revision",
          tituloActividadExtra: payload.tituloActividadExtra || ""
        });
      } else {
        sheet.appendRow([
          payload.completionId,
          payload.taskId,
          payload.userId,
          payload.fecha,
          payload.horaCompletado,
          fotoUrl,
          payload.estado || "pendiente_revision",
          "",
          new Date().toISOString(),
          payload.tituloActividadExtra || ""
        ]);
      }

      return jsonResponse({ success: true, fotoRemotaUrl: fotoUrl });
    }

    if (action === "reviewCompletion") {
      const sheet = ss.getSheetByName("Completions");
      updateRowById(sheet, payload.completionId, {
        estado: payload.estado,
        comentarioAdmin: payload.comentarioAdmin || ""
      });
      return jsonResponse({ success: true });
    }

    if (action === "getStarTransactions") {
      const sheet = ss.getSheetByName("StarTransactions");
      const stars = sheetToObjects(sheet);
      return jsonResponse({ success: true, data: stars });
    }

    if (action === "createStarTransaction") {
      const sheet = ss.getSheetByName("StarTransactions");
      const data = sheet.getDataRange().getDisplayValues();
      let existingRow = -1;
      let idIndex = -1;

      if (data.length > 0) {
        idIndex = data[0].indexOf("id");
        if (idIndex !== -1 && payload.id) {
          for (let i = 1; i < data.length; i++) {
            if (data[i][idIndex] === payload.id) {
              existingRow = i + 1;
              break;
            }
          }
        }
      }

      if (existingRow !== -1) {
        updateRowById(sheet, payload.id, {
          userId: payload.userId,
          tipo: payload.tipo,
          cantidad: payload.cantidad,
          motivo: payload.motivo,
          fecha: payload.fecha,
          completionId: payload.completionId || ""
        });
      } else {
        sheet.appendRow([
          payload.id,
          payload.userId,
          payload.tipo,
          payload.cantidad,
          payload.motivo,
          payload.fecha,
          payload.createdAt || new Date().toISOString(),
          payload.completionId || ""
        ]);
      }

      return jsonResponse({ success: true });
    }

    return jsonResponse({ success: false, error: "Acción no reconocida: " + action });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

function doGet(e) {
  setupInitialSheets();
  return jsonResponse({
    success: true,
    status: "online",
    message: "Servicio de backend activo y estructura de hojas verificada"
  });
}

function getOrCreateSheet(ss, name, headers, headerColor) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    
    // Formato visual profesional del encabezado
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground(headerColor || "#2563eb");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontWeight("bold");
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

function sheetToObjects(sheet) {
  const data = sheet.getDataRange().getDisplayValues();
  if (data.length <= 1) return [];
  const headers = data[0];
  const rows = data.slice(1);
  return rows.map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function updateRowById(sheet, id, updates) {
  const data = sheet.getDataRange().getDisplayValues();
  if (data.length <= 1) return;
  const headers = data[0];
  const idIndex = headers.indexOf("id");
  if (idIndex === -1) return;

  for (let i = 1; i < data.length; i++) {
    if (data[i][idIndex] === id) {
      for (const [key, value] of Object.entries(updates)) {
        const colIndex = headers.indexOf(key);
        if (colIndex !== -1 && value !== undefined) {
          sheet.getRange(i + 1, colIndex + 1).setValue(value);
        }
      }
      break;
    }
  }
}

function deleteRowById(sheet, id) {
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return;
  const headers = data[0];
  const idIndex = headers.indexOf("id");
  if (idIndex === -1) return;

  for (let i = 1; i < data.length; i++) {
    if (data[i][idIndex] === id) {
      sheet.deleteRow(i + 1);
      break;
    }
  }
}

function hashSha256(str) {
  const rawHash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(str),
    Utilities.Charset.UTF_8
  );
  return rawHash.map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`

export const AdminSettingsPage: FC = () => {
  const { addToast } = useToast()
  const { syncNow, isSyncing } = useSyncStore()

  const [scriptUrl, setScriptUrl] = useState('')
  const [isUpdatingApp, setIsUpdatingApp] = useState(false)
  const [showDeleteDbModal, setShowDeleteDbModal] = useState(false)
  const [isDeletingDb, setIsDeletingDb] = useState(false)
  const [showTutorialModal, setShowTutorialModal] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  useEffect(() => {
    const currentUrl = getAppsScriptUrl()
    setScriptUrl(currentUrl)
  }, [])

  // 1. Update Application / Clear PWA Cache
  const handleUpdateApp = async () => {
    setIsUpdatingApp(true)
    addToast('Borrando caché de la aplicación y buscando actualizaciones...', 'info')

    try {
      // Clear Service Worker Cache (HTML, CSS, JS) without touching IndexedDB
      if ('caches' in window) {
        const cacheNames = await caches.keys()
        await Promise.all(cacheNames.map((name) => caches.delete(name)))
      }

      // Unregister service workers to force immediate reload with fresh files
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations()
        for (const reg of registrations) {
          await reg.update()
        }
      }

      addToast('Aplicación actualizada. Recargando...', 'success')

      setTimeout(() => {
        window.location.reload()
      }, 1000)
    } catch (err) {
      console.error('Error al actualizar app:', err)
      addToast('No se pudo limpiar la caché por completo', 'error')
      setIsUpdatingApp(false)
    }
  }

  // 2. Clear Database (Reset local IndexedDB, clear localStorage/URL, logout and redirect to login)
  const handleConfirmDeleteDb = async () => {
    setIsDeletingDb(true)
    try {
      // 1. Clear all IndexedDB local tables
      await Promise.all([
        db.users.clear(),
        db.tasks.clear(),
        db.completions.clear(),
        db.syncQueue.clear(),
      ])

      // 2. Drop and re-open database to remove any stale index locks
      await db.delete()
      await db.open()

      // 3. Immediately re-seed factory default users and task
      await seedInitialUsers()

      // 4. Wipe all browser storage (localStorage, sessionStorage, caches)
      localStorage.clear()
      sessionStorage.clear()

      if ('caches' in window) {
        try {
          const cacheKeys = await caches.keys()
          await Promise.all(cacheKeys.map((k) => caches.delete(k)))
        } catch {}
      }

      // 5. Reset auth state
      useAuthStore.getState().logout()

      setShowDeleteDbModal(false)
      setIsDeletingDb(false)
      addToast('Datos locales y URL eliminados por completo. Redirigiendo...', 'success')

      setTimeout(() => {
        window.location.href = '/login'
      }, 500)
    } catch (err) {
      console.error('Error al restablecer base de datos:', err)
      addToast('Error al restablecer la base de datos', 'error')
      setIsDeletingDb(false)
      setShowDeleteDbModal(false)
    }
  }

  // 3. Save Apps Script URL
  const handleSaveUrl = async () => {
    setAppsScriptUrl(scriptUrl.trim())
    addToast('URL de Google Apps Script guardada correctamente', 'success')

    if (scriptUrl.trim()) {
      addToast('Probando conexión y sincronizando con Google Sheets...', 'info')
      await syncNow()
    }
  }

  // Copy Code to Clipboard
  const handleCopyCode = () => {
    navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE)
    setCopiedCode(true)
    addToast('Código de Google Apps Script copiado al portapapeles', 'success')
    setTimeout(() => setCopiedCode(false), 3000)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header with App Version */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-200 dark:border-gray-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Configuración y Sistema
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            Administra la conexión con Google, caché de la PWA y base de datos local
          </p>
        </div>

        {/* App Version Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{APP_VERSION}</span>
        </div>
      </div>

      {/* SECTION 1: Google Apps Script Backend URL */}
      <Card className="p-6 space-y-5 border-gray-200 dark:border-gray-800 shadow-xs">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-lg">
              <LinkIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-gray-900 dark:text-white">
                Sincronización con Google Apps Script
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Pega la URL de tu aplicación web para sincronizar fotos y tareas con Google Sheets
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <Input
            id="scriptUrl"
            label="URL de la Web App de Google Apps Script"
            placeholder="https://script.google.com/macros/s/.../exec"
            value={scriptUrl}
            onChange={(e) => setScriptUrl(e.target.value)}
          />

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowTutorialModal(true)}
              className="gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            >
              <BookOpen className="w-4 h-4" /> Ver Tutorial Paso a Paso
            </Button>

            <Button
              type="button"
              onClick={handleSaveUrl}
              disabled={isSyncing}
              className="gap-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700"
            >
              <Save className="w-4 h-4" /> Guardar URL
            </Button>
          </div>
        </div>
      </Card>

      {/* SECTION 1.5: Estados y Leyenda de Sincronización */}
      <Card className="p-6 space-y-4 border-gray-200 dark:border-gray-800 shadow-xs">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-lg">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-gray-900 dark:text-white">
                Leyenda de Estados de Sincronización
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Significado de los iconos e indicadores en la barra superior
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SYNC_STATES_GUIDE.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.state}
                className="p-3.5 rounded-xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 flex flex-col justify-between space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 shadow-2xs ${item.badgeColor}`}
                  >
                    <Icon className={`w-4 h-4 ${'iconSpin' in item && item.iconSpin ? 'animate-spin' : ''}`} />
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${item.badgeColor}`}>
                    {item.state}
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="font-bold text-xs text-gray-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">
                    {item.desc}
                  </p>
                </div>

                <p className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold pt-1 border-t border-gray-100 dark:border-gray-800/60">
                  👉 {item.actionText}
                </p>
              </div>
            )
          })}
        </div>
      </Card>

      {/* SECTION 2: Maintenance & PWA Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Actualizar PWA (Limpiar JS, HTML, CSS sin tocar BD) */}
        <Card className="p-5 flex flex-col justify-between space-y-4 border-gray-200 dark:border-gray-800">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-gray-900 dark:text-white">
              <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3>Actualizar Aplicación</h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Elimina los archivos en caché (HTML, JS, CSS) para descargar la última versión de la
              PWA. <strong>Tus tareas, fotos y base de datos local se conservan intactas.</strong>
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleUpdateApp}
            disabled={isUpdatingApp}
            className="w-full gap-2 text-xs font-semibold"
          >
            {isUpdatingApp ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                Actualizando...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" /> Actualizar Versión PWA
              </>
            )}
          </Button>
        </Card>

        {/* Card 2: Restablecer Base de Datos Local */}
        <Card className="p-5 flex flex-col justify-between space-y-4 border-red-200 dark:border-red-900/40 bg-red-50/20 dark:bg-red-950/10">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-red-600 dark:text-red-400">
              <Database className="w-4 h-4" />
              <h3>Eliminar Base de Datos Local</h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Borra todos los datos guardados en este dispositivo (tareas, evidencias y colas) y deja
              la aplicación como nueva con los usuarios iniciales.
            </p>
          </div>

          <Button
            type="button"
            variant="danger"
            onClick={() => setShowDeleteDbModal(true)}
            className="w-full gap-2 text-xs font-semibold"
          >
            <Trash2 className="w-4 h-4" /> Restablecer Base de Datos
          </Button>
        </Card>
      </div>

      {/* ALERT MODAL: CONFIRM DATABASE RESET */}
      {showDeleteDbModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <Card className="w-full max-w-md p-6 shadow-2xl space-y-4 border-red-200 dark:border-red-900">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <ShieldAlert className="w-6 h-6" />
                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  ¿Restablecer Base de Datos?
                </h3>
              </div>
              <button
                onClick={() => setShowDeleteDbModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-gray-600 dark:text-gray-300">
              <div className="p-3 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-red-700 dark:text-red-300 font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Esta acción eliminará <strong>absolutamente todo</strong> de este dispositivo:
                  tareas, evidencias, usuarios modificados, la URL de Google Sheets y cerrará tu sesión.
                </span>
              </div>
              <p>
                La aplicación quedará completamente limpia como si fuera la primera vez que se abre
                (usuarios de fábrica: <strong>coach</strong> y <strong>hijo1</strong>) y te redirigirá a la pantalla de inicio de sesión.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDeleteDbModal(false)}
                disabled={isDeletingDb}
              >
                Cancelar
              </Button>

              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleConfirmDeleteDb}
                disabled={isDeletingDb}
                className="gap-1.5"
              >
                {isDeletingDb ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Borrando...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" /> Sí, Eliminar Todo
                  </>
                )}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TUTORIAL MODAL: STEP-BY-STEP APPS SCRIPT GUIDE */}
      {showTutorialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <Card className="w-full max-w-2xl p-5 sm:p-6 shadow-2xl border-gray-200 dark:border-gray-800 space-y-5 max-h-[90vh] overflow-y-auto bg-white dark:bg-gray-900">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h2 className="font-bold text-lg text-gray-900 dark:text-white">
                  Tutorial: Configuración Automática de Google Sheets y Apps Script
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowTutorialModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Steps Content */}
            <div className="space-y-4 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
              {/* Step 1 */}
              <div className="p-4 bg-blue-50/60 dark:bg-blue-950/30 rounded-xl space-y-2 border border-blue-200 dark:border-blue-900/60">
                <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">
                    1
                  </span>
                  Crear un Google Sheet en Blanco
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold">
                    <Sparkles className="w-3 h-3" /> ¡100% Automático!
                  </span>
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-300">
                  Solo entra a <a href="https://sheets.new" target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-400 underline font-semibold">Google Sheets (sheets.new)</a> y crea una hoja nueva (puedes nombrarla <em>"BD Tareas Familiares"</em>).
                </p>
                <div className="p-3 bg-white dark:bg-gray-900 rounded-lg border border-blue-100 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200 space-y-1">
                  <p className="font-semibold">✨ No necesitas crear pestañas ni escribir columnas a mano.</p>
                  <p className="text-gray-500 dark:text-gray-400">
                    El código de Apps Script creará automáticamente las 3 pestañas (<strong>Usuarios</strong>, <strong>Tareas</strong>, <strong>Completions</strong>), les dará formato de colores a los encabezados, congelará las filas superiores y registrará a los usuarios iniciales.
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl space-y-2 border border-gray-100 dark:border-gray-800">
                <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">
                    2
                  </span>
                  Carpeta en Google Drive para Fotos (Opcional)
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Crea una carpeta en Google Drive llamada <em>"Fotos Evidencias Tareas"</em>. Copia el ID de la URL y pégalo en la variable <code>FOLDER_ID_DRIVE</code> del script. Si la dejas vacía, las fotos se guardarán automáticamente en tu unidad principal de Google Drive.
                </p>
              </div>

              {/* Step 3: Script Code */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl space-y-3 border border-gray-100 dark:border-gray-800">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">
                      3
                    </span>
                    Pegar el Código en Google Apps Script
                  </h3>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCopyCode}
                    className="gap-1.5 text-xs py-1 px-2.5 bg-white dark:bg-gray-900"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copiar Código
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  En tu hoja de cálculo ve a <strong>Extensiones &gt; Apps Script</strong>, borra cualquier texto existente y pega el siguiente código:
                </p>

                <div className="relative">
                  <pre className="text-[11px] font-mono bg-gray-950 text-gray-100 p-3.5 rounded-xl overflow-x-auto max-h-56 border border-gray-800">
                    {GOOGLE_APPS_SCRIPT_CODE}
                  </pre>
                </div>
              </div>

              {/* Step 4 */}
              <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl space-y-2 border border-gray-100 dark:border-gray-800">
                <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">
                    4
                  </span>
                  Desplegar como Aplicación Web
                </h3>
                <ol className="list-decimal list-inside text-xs space-y-1 text-gray-600 dark:text-gray-400">
                  <li>Haz clic en el botón azul superior <strong>Implementar &gt; Nueva implementación</strong>.</li>
                  <li>Selecciona tipo <strong>Aplicación web</strong> (ícono de engranaje).</li>
                  <li>En <em>Ejecutar como</em>: selecciona <strong>"Yo (tu correo)"</strong>.</li>
                  <li>En <em>Quién tiene acceso</em>: selecciona <strong>"Cualquier usuario" (Anyone)</strong>.</li>
                  <li>Haz clic en <strong>Implementar</strong> y autoriza los permisos de tu cuenta de Google.</li>
                </ol>
              </div>

              {/* Step 5 */}
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl space-y-2 border border-emerald-200 dark:border-emerald-900">
                <h3 className="font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs">
                    5
                  </span>
                  Pegar la URL en la Aplicación
                </h3>
                <p className="text-xs text-emerald-800 dark:text-emerald-400">
                  Copia la URL generada que termina en <code>/exec</code> y pégala en el campo de texto de arriba. Luego presiona <strong>"Guardar URL"</strong>. ¡El script creará todas las pestañas y columnas al instante!
                </p>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end pt-2 border-t border-gray-100 dark:border-gray-800">
              <Button type="button" onClick={() => setShowTutorialModal(false)} className="text-xs">
                Entendido, cerrar tutorial
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  )
}

export default AdminSettingsPage
