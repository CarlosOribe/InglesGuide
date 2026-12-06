import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { openTauriDb } from "./db/tauriDb";
import { setDb } from "./db";

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);

openTauriDb()
  .then((db) => {
    setDb(db);
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  })
  .catch((e) => root.render(<p role="alert">No se pudo abrir la base de datos: {String(e)}</p>));
