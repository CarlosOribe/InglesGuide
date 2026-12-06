import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { FileQuestion } from "lucide-react";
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
    <div className="notice error" role="alert">
      <FileQuestion aria-hidden />
      <h2>No encuentro «{item.title}»</h2>
      <p>
        Lo buscaba en <code>{item.path}</code>. Tu progreso se conserva: si lo moviste o renombraste, indícame dónde está ahora.
      </p>
      <div className="actions">
        <button className="btn primary" onClick={relocate}>Relocalizar archivo</button>
      </div>
      {error && <p>No se pudo relocalizar: {error}</p>}
    </div>
  );
}
