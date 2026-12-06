import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { getDb } from "../db";
import { relocateItem } from "./libraryActions";
import type { MediaItem } from "./libraryRepo";

/** Aviso de archivo movido o borrado, con opción de elegir su nueva ubicación. */
export function MissingFile({ item, onRelocated }: { item: MediaItem; onRelocated: () => void }) {
  const [error, setError] = useState("");
  async function relocate() {
    const picked = await open({ defaultPath: item.folder ?? undefined });
    if (typeof picked !== "string") return;
    try {
      await relocateItem(getDb(), item.id, picked);
      onRelocated();
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <div role="alert">
      <p>
        Archivo no encontrado: <code>{item.path}</code>
      </p>
      <p>Tus datos (progreso, notas) se conservan. Si lo moviste, indica su nueva ubicación.</p>
      <button onClick={relocate}>Relocalizar</button>
      {error && <p>No se pudo relocalizar: {error}</p>}
    </div>
  );
}
