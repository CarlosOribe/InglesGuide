import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { openTauriDb } from "./db/tauriDb";
import { setDb } from "./db";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTimer } from "./timer/timerStore";
import { restoreAssetScope } from "./library/libraryActions";
import { refreshMissing } from "./library/libraryRepo";
import { pathsExist } from "./lib/tauriCommands";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);

openTauriDb()
  .then((db) => {
    setDb(db);
    restoreAssetScope(db)
      .then(() => refreshMissing(db, pathsExist)) // detecta archivos movidos desde la última sesión
      .catch((e) => console.error("No se pudo revisar la biblioteca", e));
    // Guarda la sesión en curso antes de cerrar la ventana.
    getCurrentWindow().onCloseRequested(() => useTimer.getState().stop().catch(console.error));
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  })
  .catch((e) => root.render(<p role="alert">No se pudo abrir la base de datos: {String(e)}</p>));
