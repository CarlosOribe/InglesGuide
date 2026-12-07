import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { openTauriDb } from "./db/tauriDb";
import { setDb } from "./db";
import type { Db } from "./db/db";
import { restoreAssetScope } from "./library/libraryActions";
import { rebuildFolderCollections, refreshMissing } from "./library/libraryRepo";
import { pathsExist } from "./lib/tauriCommands";
import { flushAllNotes } from "./notes/pendingSaves";
import { useTimer } from "./timer/timerStore";
import { loadAppearance } from "./settings/appearance";
import { initMediaServer } from "./lib/localMedia";
import { applyTheme, loadThemePref, resolveTheme, systemDark } from "./ui/theme";

// Tema del sistema desde el primer cuadro; la preferencia guardada se aplica al abrir la base.
applyTheme(resolveTheme("system", systemDark()));

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
const inTauri = "__TAURI_INTERNALS__" in window;

async function open(): Promise<Db> {
  if (!inTauri && import.meta.env.DEV) return (await import("./dev/preview")).startPreview();
  const db = await openTauriDb();
  await initMediaServer();
  // Guarda la sesión en curso antes de cerrar la ventana.
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  (await import("./youtube/downloadsStore")).initDownloads().catch((e) => console.error("Sin eventos de descarga", e));
  (await import("./player/autoSubs")).initAutoSubs().catch((e) => console.error("Sin eventos de subtítulos", e));
  getCurrentWindow().onCloseRequested(() =>
    Promise.all([useTimer.getState().stop(), flushAllNotes()]).then(() => undefined).catch(console.error),
  );
  return db;
}

open()
  .then(async (db) => {
    setDb(db);
    applyTheme(resolveTheme(await loadThemePref().catch(() => "system" as const), systemDark()));
    await loadAppearance(db);
    restoreAssetScope(db)
      .then(() => refreshMissing(db, pathsExist)) // detecta archivos movidos desde la última sesión
      .then(() => rebuildFolderCollections(db)) // al actualizar, crea los estantes de PDFs sin re-escanear
      .catch((e) => console.error("No se pudo revisar la biblioteca", e));
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  })
  .catch((e) => root.render(<p role="alert">No se pudo abrir la base de datos: {String(e)}</p>));
