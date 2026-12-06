import "./notes.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { getDb } from "../db";
import { getMedia } from "../library/libraryRepo";
import { useNav } from "../nav/navStore";
import { toneOfMedia } from "../ui/activity";
import { NoteEditor } from "./NotesPanel";
import { GENERAL, listNotes, type NoteSummary } from "./notesRepo";
import type { Stamp } from "./stamps";

const DAY = 86_400_000;

function relative(updatedAt: string): string {
  const then = new Date(updatedAt.replace(" ", "T") + "Z");
  const days = Math.floor((startOfDay(new Date()) - startOfDay(then)) / DAY);
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  return `hace ${days} días`;
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const mediaIdOf = (key: string) => (key.startsWith("media:") ? Number(key.slice(6)) : null);

/** Abre el recurso de una nota, opcionalmente en el punto de una marca. */
async function openResource(key: string, stamp?: Stamp) {
  const id = mediaIdOf(key);
  const m = id === null ? null : await getMedia(getDb(), id);
  if (!m || m.removed) return;
  const go = useNav.getState().go;
  if (m.kind === "pdf") go({ name: "pdf", mediaId: m.id, page: stamp?.kind === "page" ? stamp.page : "last" });
  else go(stamp?.kind === "time" ? { name: "player", mediaId: m.id, at: stamp.seconds } : { name: "player", mediaId: m.id });
}

export function NotebookView({ initialKey }: { initialKey?: string }) {
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [selected, setSelected] = useState(initialKey ?? GENERAL);
  const [loaded, setLoaded] = useState(false);

  /** Selecciona una nota y la recuerda en la vista, para que "Volver" desde una marca regrese a ella. */
  function select(key: string) {
    setSelected(key);
    if (useNav.getState().view.name === "notebook") useNav.setState({ view: { name: "notebook", key } });
  }

  const refresh = useCallback(async () => {
    setNotes(await listNotes(getDb(), q));
    setLoaded(true);
  }, [q]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // "General" siempre está, aunque todavía no tenga texto.
  const general: NoteSummary = { key: GENERAL, title: "General", kind: null, removed: false, updated_at: "", excerpt: "" };
  const list = q.trim() ? notes : notes.some((n) => n.key === GENERAL) ? notes : [general, ...notes];
  // La nota abierta sigue abierta aunque, al editarla, deje de coincidir con la búsqueda o quede vacía.
  const lastSeen = useRef<NoteSummary | null>(null);
  const found = list.find((n) => n.key === selected) ?? (selected === GENERAL ? general : null);
  if (found) lastSeen.current = found;
  const current = found ?? (lastSeen.current?.key === selected ? lastSeen.current : null);
  const canOpen = !!current && current.key !== GENERAL && !!current.kind && !current.removed;

  return (
    <div className="notebook page">
      <section className="nb-list" aria-labelledby="nb-title">
        <h1 id="nb-title">Cuaderno</h1>
        <label className="search">
          <Search aria-hidden />
          <input type="search" className="input" aria-label="Buscar en las notas" placeholder="Buscar en las notas" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <ul aria-label="Notas">
          {list.map((n) => (
            <li key={n.key} className={n.kind ? `tone-${toneOfMedia(n.kind)}` : "tone-general"}>
              <button aria-current={n.key === selected ? "true" : undefined} onClick={() => select(n.key)}>
                <span className="nb-swatch" aria-hidden />
                <span className="nb-title">{n.title}</span>
                <span className="nb-meta">{n.removed ? "Quitado de la biblioteca" : n.updated_at ? relative(n.updated_at) : "vacía"}</span>
                {n.excerpt && <span className="nb-excerpt">{n.excerpt}</span>}
              </button>
            </li>
          ))}
        </ul>
        {loaded && !q.trim() && notes.length === 0 && <p className="muted nb-empty">Todavía no tomaste notas. Abre un PDF o un episodio y pulsa Notas.</p>}
        {loaded && q.trim() && notes.length === 0 && <p className="muted nb-empty">Ninguna nota contiene «{q}».</p>}
      </section>

      {current && (
        <section className="nb-editor" aria-label={`Nota: ${current.title}`}>
          <header className="nb-editor-head">
            <div>
              <h2>Notas · {current.title}</h2>
              {current.removed && <p className="cover-note is-warn">Quitado de la biblioteca</p>}
            </div>
            {current.key !== GENERAL && (
              <button
                className="btn"
                disabled={!canOpen}
                title={current.removed ? "Vuelve a agregar su carpeta para abrirlo; sus respuestas y notas se conservan" : undefined}
                onClick={() => openResource(current.key)}
              >
                <ExternalLink aria-hidden /> Abrir recurso
              </button>
            )}
          </header>
          <NoteEditor
            key={current.key}
            noteKey={current.key}
            source={null}
            noStampReason={current.key === GENERAL ? "Las marcas se guardan en la nota de un recurso" : "Las marcas se insertan desde el lector o el reproductor"}
            onJump={canOpen ? (s) => openResource(current.key, s) : undefined}
            onSaved={refresh}
          />
        </section>
      )}
    </div>
  );
}
