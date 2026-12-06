import { open } from "@tauri-apps/plugin-dialog";
import { getDb } from "../db";
import { relocateItem } from "./libraryActions";
import type { MediaItem } from "./libraryRepo";

/** Aviso de archivo movido o borrado, con opción de elegir su nueva ubicación. */
export function MissingFile({ item, onRelocated }: { item: MediaItem; onRelocated: () => void }) {
  async function relocate() {
    const picked = await open({ defaultPath: item.folder ?? undefined });
    if (typeof picked !== "string") return;
    await relocateItem(getDb(), item.id, picked);
    onRelocated();
  }
  return (
    <div role="alert">
      <p>
        Archivo no encontrado: <code>{item.path}</code>
      </p>
      <p>Tus datos (progreso, notas) se conservan. Si lo moviste, indica su nueva ubicación.</p>
      <button onClick={relocate}>Relocalizar</button>
    </div>
  );
}
