import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { getDb } from "../db";
import { useNav } from "../nav/navStore";
import { addFiles, addFolder, forgetFolder, MEDIA_EXTENSIONS, relocateItem, rescanAll } from "./libraryActions";
import { getSetting, listCollections, listMedia, type Collection, type MediaItem, type MediaKind } from "./libraryRepo";

type Filter = "all" | "lists" | "pdf" | "av";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "lists", label: "Listas por carpeta" },
  { id: "pdf", label: "PDFs" },
  { id: "av", label: "Videos/Audios" },
];

const KIND_LABEL: Record<MediaKind, string> = { pdf: "PDF", video_local: "Video", audio_local: "Audio", youtube: "YouTube" };

function openItem(m: MediaItem) {
  if (m.kind === "pdf") useNav.getState().go({ name: "pdf", mediaId: m.id, page: "last" });
  else useNav.getState().go({ name: "player", mediaId: m.id });
}

export function LibraryView({ kind }: { kind?: MediaKind | "av" }) {
  const [filter, setFilter] = useState<Filter>(kind === "pdf" ? "pdf" : kind === "av" ? "av" : "all");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const db = getDb();
    setItems(await listMedia(db, { kind: filter === "pdf" || filter === "av" ? filter : undefined, q }));
    setCollections(await listCollections(db));
    setFolders(await getSetting<string[]>(db, "watched_folders", []));
  }, [filter, q]);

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
    const picked = await open({ filters: [{ name: KIND_LABEL[m.kind], extensions: [ext.toLowerCase(), ext.toUpperCase()] }] });
    if (typeof picked === "string") await run("Relocalizando…", () => relocateItem(getDb(), m.id, picked));
  }

  const shownCollections = q ? collections.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())) : collections;

  return (
    <section className="library">
      <div className="toolbar">
        <button onClick={pickFolder} disabled={!!busy}>Agregar carpeta</button>
        <button onClick={pickFiles} disabled={!!busy}>Agregar archivos</button>
        <button onClick={() => run("Re-escaneando…", () => rescanAll(getDb()))} disabled={!!busy}>Re-escanear</button>
        <span role="status">{busy}</span>
      </div>
      {error && <p role="alert">{error}</p>}

      {folders.length > 0 && (
        <details>
          <summary>Carpetas conectadas ({folders.length})</summary>
          <ul>
            {folders.map((f) => (
              <li key={f}>
                {f}{" "}
                <button onClick={() => run("Quitando…", () => forgetFolder(getDb(), f))} title="Quita la carpeta de la biblioteca; no borra archivos del disco">
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="filters">
        {FILTERS.map((f) => (
          <button key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
        <button disabled title="Llega en la fase 4">YouTube</button>
        <input type="search" aria-label="Buscar" placeholder="Buscar por nombre o ruta" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {filter === "lists" ? (
        <ul className="items">
          {shownCollections.map((c) => (
            <li key={c.id}>
              <button className="link" onClick={() => useNav.getState().go({ name: "player", collectionId: c.id })}>
                {c.name}
              </button>{" "}
              <small>{c.description}</small>
            </li>
          ))}
          {shownCollections.length === 0 && <li>No hay listas. Agrega una carpeta con videos o audios.</li>}
        </ul>
      ) : (
        <ul className="items">
          {items.map((m) => (
            <li key={m.id} className={m.is_missing ? "missing" : undefined}>
              <small>{KIND_LABEL[m.kind]} · #{m.id}</small>{" "}
              <button className="link" onClick={() => openItem(m)} disabled={!!m.is_missing}>
                {m.title}
              </button>{" "}
              <small title={m.path}>{m.path}</small>
              {m.is_missing ? (
                <>
                  {" "}
                  <strong>No encontrado</strong> <button onClick={() => relocateIt(m)}>Relocalizar</button>
                </>
              ) : null}
            </li>
          ))}
          {items.length === 0 && <li>La biblioteca está vacía. Agrega una carpeta o archivos.</li>}
        </ul>
      )}
    </section>
  );
}
