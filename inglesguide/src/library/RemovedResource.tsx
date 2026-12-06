import { FolderX } from "lucide-react";
import { useNav } from "../nav/navStore";
import type { MediaItem } from "./libraryRepo";

/** Recurso quitado con "Quitar carpeta": no se abre, pero nada de lo escrito se perdió. */
export function RemovedResource({ item }: { item: MediaItem }) {
  return (
    <div className="notice" role="alert">
      <FolderX aria-hidden />
      <h2>«{item.title}» fue quitado de la biblioteca</h2>
      <p>Vuelve a agregar su carpeta para abrirlo; sus respuestas y notas se conservan.</p>
      <div className="actions">
        <button className="btn primary" onClick={() => useNav.getState().go({ name: "library" })}>
          Ir a la Biblioteca
        </button>
      </div>
    </div>
  );
}
