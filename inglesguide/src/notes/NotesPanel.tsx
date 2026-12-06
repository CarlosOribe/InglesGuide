import "./notes.css";
import { useEffect, useRef, useState } from "react";
import { Bookmark, X } from "lucide-react";
import { GENERAL } from "./notesRepo";
import { formatStamp, insertStamp, stampAt, type Stamp } from "./stamps";
import { useNoteEditor } from "./useNoteEditor";

/** De dónde sale la marca y a dónde salta: el tiempo del reproductor o la página del lector. */
export interface StampSource {
  now(): Stamp;
  jump(s: Stamp): void;
}

const NO_STAMPS = "Las marcas se guardan en la nota de un recurso";

export function NotesPanel({ resourceKey, resourceTitle, source, onClose }: {
  resourceKey: string; resourceTitle: string; source: StampSource; onClose: () => void;
}) {
  const [tab, setTab] = useState<"resource" | "general">("resource");
  const general = tab === "general";

  return (
    <aside className="notes-panel" aria-label="Notas">
      <header className="notes-head">
        <h2>{general ? "Notas · General" : `Notas · ${resourceTitle}`}</h2>
        <button className="btn ghost icon" aria-label="Cerrar notas" title="Cerrar (Ctrl+.)" onClick={onClose}>
          <X aria-hidden />
        </button>
      </header>
      <div className="notes-tabs" role="tablist">
        <button role="tab" aria-selected={!general} onClick={() => setTab("resource")}>
          Este recurso
        </button>
        <button role="tab" aria-selected={general} onClick={() => setTab("general")}>
          General
        </button>
      </div>
      {/* Un editor por nota: al cambiar de pista no se mezcla el texto de una con la otra. */}
      <NoteEditor key={general ? GENERAL : resourceKey} noteKey={general ? GENERAL : resourceKey} source={general ? null : source} />
    </aside>
  );
}

/** Editor de una nota. Sin `source` (cuaderno General) no hay marcas ni saltos. */
export function NoteEditor({ noteKey, source, onJump, noStampReason = NO_STAMPS, onSaved }: {
  noteKey: string;
  source: StampSource | null;
  onJump?: (s: Stamp) => void;
  noStampReason?: string;
  onSaved?: () => void;
}) {
  const { body, setBody, status, loaded } = useNoteEditor(noteKey);
  const wasSaving = useRef(false);
  useEffect(() => {
    if (status === "saving") wasSaving.current = true;
    else if (wasSaving.current) {
      wasSaving.current = false;
      onSaved?.();
    }
  }, [status, onSaved]);
  const jump = onJump ?? source?.jump;

  function insert(el: HTMLTextAreaElement) {
    if (!source || !loaded) return;
    const { text, caret } = insertStamp(el.value, el.selectionStart, formatStamp(source.now()));
    setBody(text);
    el.value = text; // para dejar el cursor en su lugar antes del próximo render
    el.focus();
    el.setSelectionRange(caret, caret);
  }

  return (
    <div className="note-editor">
      <textarea
        id={`note-${noteKey}`}
        aria-label="Nota"
        readOnly={!loaded}
        className="textarea note-text"
        placeholder={source ? "Apuntes de este recurso. Ctrl+M inserta una marca." : "Apuntes que no son de un recurso en particular."}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "m") {
            e.preventDefault();
            insert(e.currentTarget);
          }
        }}
        onClick={(e) => {
          if (!(e.ctrlKey || e.metaKey) || !jump) return;
          const s = stampAt(e.currentTarget.value, e.currentTarget.selectionStart);
          if (s) jump(s);
        }}
      />
      <div className="note-foot">
        <button
          className="btn"
          disabled={!source}
          title={source ? "Insertar marca (Ctrl+M)" : noStampReason}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => insert(document.getElementById(`note-${noteKey}`) as HTMLTextAreaElement)}
        >
          <Bookmark aria-hidden /> Insertar marca
        </button>
        <span role="status" className="muted">
          {status === "saving" ? "Guardando…" : status === "error" ? "No se pudo guardar; se reintentará" : "Guardado"}
        </span>
      </div>
      {jump && <p className="note-hint muted">Ctrl+clic en una marca para saltar a ese punto.</p>}
    </div>
  );
}
