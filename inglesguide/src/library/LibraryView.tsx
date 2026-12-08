import "./library.css";
import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { Cloud, Download, FilePlus2, FolderPlus, FolderX, RefreshCw, Search, TriangleAlert, X, Link2 } from "lucide-react";
import { getDb } from "../db";
import { useNav } from "../nav/navStore";
import { TONES, toneOfMedia } from "../ui/activity";
import { fmtClock } from "../ui/format";
import { addFiles, addFolder, forgetFolder, MEDIA_EXTENSIONS, relocateItem, rescanAll } from "./libraryActions";
import { useDownloads } from "../youtube/downloadsStore";
import { YoutubeAdd } from "../youtube/YoutubeAdd";
import { collectionItems, getSetting, isPdfShelf, listCollections, listMedia, PDF_SHELF, type Collection, type MediaItem, type MediaKind } from "./libraryRepo";

type Filter = "all" | "lists" | "pdf" | "av" | "youtube";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "lists", label: "Listas" },
  { id: "pdf", label: "PDFs" },
  { id: "av", label: "Videos y audios" },
  { id: "youtube", label: "YouTube" },
];

function openItem(m: MediaItem) {
  if (m.kind === "pdf") useNav.getState().go({ name: "pdf", mediaId: m.id, page: "last" });
  else useNav.getState().go({ name: "player", mediaId: m.id });
}

function progressText(m: MediaItem): string {
  if (m.status === "done") return "Terminado";
  if (m.last_position <= 0) return "Sin empezar";
  if (m.kind === "pdf") return `p. ${Math.round(m.last_position)}${m.total_units ? ` / ${m.total_units}` : ""}`;
  return `${fmtClock(m.last_position)}${m.total_units ? ` / ${fmtClock(m.total_units)}` : ""}`;
}

const baseName = (p: string) => p.slice(p.lastIndexOf("/") + 1);

/** `folder`: muestra solo los recursos de esa carpeta (al abrir un estante de PDFs). */
export function LibraryView({ kind, folder: initialFolder }: { kind?: MediaKind | "av"; folder?: string }) {
  const [filter, setFilterState] = useState<Filter>(kind === "pdf" ? "pdf" : kind === "av" ? "av" : "all");
  const [folder, setFolder] = useState<string | null>(initialFolder ?? null);
  const setFilter = (f: Filter) => {
    setFilterState(f);
    setFolder(null);
  };
  const [q, setQ] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [collections, setCollections] = useState<(Collection & { items: MediaItem[] })[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [addingYt, setAddingYt] = useState(false);
  const downloadsDone = useDownloads((s) => s.completed);
  const downloading = useDownloads((s) => !!s.active);

  const load = useCallback(async () => {
    const db = getDb();
    const media = await listMedia(db, { kind: filter === "pdf" || filter === "av" || filter === "youtube" ? filter : undefined, q });
    setItems(folder ? media.filter((m) => m.folder === folder) : media);
    const cols = await listCollections(db);
    setCollections(await Promise.all(cols.map(async (c) => ({ ...c, items: await collectionItems(db, c.id) }))));
    setFolders(await getSetting<string[]>(db, "watched_folders", []));
    setLoaded(true);
  }, [filter, q, folder, downloadsDone]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy("");
      await load();
    }
  }

  async function pickFolder() {
    const dir = await open({ directory: true });
    if (typeof dir === "string") await run("Escaneando carpeta…", () => addFolder(getDb(), dir));
  }

  async function pickFiles() {
    const picked = await open({ multiple: true, filters: [{ name: "Medios", extensions: MEDIA_EXTENSIONS }] });
    if (picked?.length) await run("Agregando archivos…", () => addFiles(getDb(), picked));
  }

  async function relocateIt(m: MediaItem) {
    const ext = m.path.slice(m.path.lastIndexOf(".") + 1);
    const picked = await open({ defaultPath: m.folder ?? undefined, filters: [{ name: TONES[toneOfMedia(m.kind)].label, extensions: [ext.toLowerCase(), ext.toUpperCase()] }] });
    if (typeof picked === "string") await run("Relocalizando…", () => relocateItem(getDb(), m.id, picked));
  }

  const shownCollections = q ? collections.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())) : collections;
  const missing = items.filter((m) => m.is_missing).length;
  const empty = loaded && !q && filter === "all" && items.length === 0;

  return (
    <div className="library page">
      <header className="library-head">
        <div>
          <h1>Biblioteca</h1>
          <p className="muted">
            {items.length} {filter === "lists" ? "recursos" : "recursos en esta vista"} · {collections.length} listas · {folders.length} carpetas conectadas
          </p>
        </div>
        <div className="library-actions">
          <button className="btn primary" onClick={pickFolder} disabled={!!busy}>
            <FolderPlus aria-hidden /> Agregar carpeta
          </button>
          <button className="btn" onClick={pickFiles} disabled={!!busy}>
            <FilePlus2 aria-hidden /> Agregar archivos
          </button>
          <button className="btn" onClick={() => setAddingYt(true)} aria-expanded={addingYt}>
            <Link2 aria-hidden /> Agregar de internet
          </button>
          <button className="btn" onClick={() => run("Re-escaneando…", () => rescanAll(getDb()))} disabled={!!busy || !folders.length}>
            <RefreshCw aria-hidden className={busy ? "spin" : undefined} /> Re-escanear
          </button>
        </div>
      </header>

      {addingYt && <YoutubeAdd onClose={() => setAddingYt(false)} onSaved={load} />}
      <p role="status" className="busy">{busy}</p>
      {error && (
        <div className="notice error" role="alert">
          <TriangleAlert aria-hidden />
          <h2>No se pudo completar la acción</h2>
          <p>{error}</p>
        </div>
      )}

      {empty ? (
        <div className="library-empty">
          <h2>Tu biblioteca está vacía</h2>
          <p className="muted">
            Conecta la carpeta donde guardas tus libros, audios o videos de inglés. InglesGuide solo guarda dónde están y por dónde vas: nunca copia ni modifica tus archivos.
          </p>
          <button className="btn primary lg" onClick={pickFolder}>
            <FolderPlus aria-hidden /> Agregar carpeta
          </button>
        </div>
      ) : (
        <>
          <div className="library-bar">
            <div className="tabs" role="group" aria-label="Filtrar">
              {FILTERS.map((f) => (
                <button key={f.id} className="tab" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
            <label className="search">
              <Search aria-hidden />
              <input type="search" className="input" aria-label="Buscar" placeholder="Buscar por nombre o ruta" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          </div>

          {missing > 0 && filter !== "lists" && (
            <p className="missing-hint">
              <TriangleAlert aria-hidden /> {missing === 1 ? "Un archivo no se encuentra en su carpeta; aparece primero. Relocalízalo" : `${missing} archivos no se encuentran en su carpeta; aparecen primero. Relocalízalos`} para seguir donde ibas.
            </p>
          )}

          {filter === "lists" ? (
            <ul className="boxes">
              {shownCollections.map((c) => {
                const done = c.items.filter((m) => m.status === "done").length;
                const tone = c.items[0] ? toneOfMedia(c.items[0].kind) : "audio";
                const shelf = isPdfShelf(c);
                const open = () =>
                  useNav.getState().go(shelf ? { name: "library", kind: "pdf", folder: c.description!.slice(PDF_SHELF.length) } : { name: "player", collectionId: c.id });
                return (
                  <li key={c.id}>
                    <button className={`box tone-${tone}`} onClick={open}>
                      <span className="box-spines" aria-hidden>
                        {c.items.slice(0, 14).map((m) => (
                          <i key={m.id} className={m.status === "done" ? "is-done" : undefined} />
                        ))}
                      </span>
                      <span className="box-name">{c.name}</span>
                      <span className="box-meta">
                        {done} de {c.items.length} {shelf ? "terminados" : tone === "video" ? "vistos" : "escuchados"}
                      </span>
                    </button>
                  </li>
                );
              })}
              {shownCollections.length === 0 && <li className="muted">No hay listas. Agrega una carpeta (cada carpeta se convierte en una lista) o guarda videos de YouTube.</li>}
            </ul>
          ) : (
            <>
            {folder && (
              <button className="btn folder-chip" aria-label={`Carpeta: ${baseName(folder)} · quitar filtro`} onClick={() => setFolder(null)}>
                Carpeta: {baseName(folder)} <X aria-hidden />
              </button>
            )}
            <ul className="covers">
              {[...items].sort((a, b) => b.is_missing - a.is_missing).map((m) => {
                const tone = toneOfMedia(m.kind);
                const { Icon, label } = TONES[tone];
                const ratio = m.total_units ? Math.min(1, m.last_position / m.total_units) : 0;
                return (
                  <li key={m.id} className={`mini-cover tone-${tone}${m.is_missing ? " is-missing" : ""}`}>
                    <span className="mini-band" aria-hidden />
                    <button className="mini-open" onClick={() => openItem(m)} disabled={!!m.is_missing}>
                      <span className="mini-title">{m.title}</span>
                    </button>
                    <span className="mini-meta">
                      {m.kind === "youtube" ? (
                        <>
                          <Cloud aria-hidden /> Enlace de YouTube · #{m.id}
                        </>
                      ) : (
                        <>
                          <Icon aria-hidden /> {label} · #{m.id}
                        </>
                      )}
                    </span>
                    {m.kind === "youtube" && (
                      <button
                        className="btn ghost mini-download"
                        aria-label={`Descargar ${m.title}`}
                        title={downloading ? "Ya hay una descarga en curso" : "Descargar para verlo sin internet (conserva avance y notas)"}
                        disabled={downloading}
                        onClick={() => useDownloads.getState().start(m.path, null, { label: m.title, linkId: m.id })}
                      >
                        <Download aria-hidden /> Descargar
                      </button>
                    )}
                    {m.is_missing ? (
                      <button className="btn relocate" onClick={() => relocateIt(m)}>
                        <TriangleAlert aria-hidden /> Relocalizar
                      </button>
                    ) : (
                      <span className="mini-progress">
                        <span>{progressText(m)}</span>
                        <span className="progress" aria-hidden>
                          <i style={{ width: `${ratio * 100}%` }} />
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
              {items.length === 0 && <li className="muted no-results">Nada coincide con «{q}».</li>}
            </ul>
            </>
          )}

          {folders.length > 0 && (
            <details className="folders">
              <summary>Carpetas conectadas ({folders.length})</summary>
              <ul>
                {folders.map((f) => (
                  <li key={f}>
                    <code>{f}</code>
                    <button className="btn ghost danger" onClick={() => run("Quitando…", () => forgetFolder(getDb(), f))} title="Quita la carpeta de la biblioteca; no borra archivos del disco">
                      <FolderX aria-hidden /> Quitar
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted">Quitar una carpeta solo la saca de la biblioteca: los archivos del disco no se tocan.</p>
            </details>
          )}
        </>
      )}
    </div>
  );
}
