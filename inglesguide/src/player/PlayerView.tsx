import { useEffect, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { getDb } from "../db";
import { MissingFile } from "../library/MissingFile";
import { markIfMissing } from "../library/libraryActions";
import {
  collectionItems, collectionOf, getMedia, getSetting, listCollections, setProgress, setSetting,
  type Collection, type MediaItem,
} from "../library/libraryRepo";
import { MediaClock } from "./MediaClock";
import { firstUnfinished, usePlayer } from "./playerStore";

const SAVE_EVERY_MS = 15_000;
const AUTO_ADVANCE_KEY = "player_auto_advance";

async function queueFor(mediaId?: number, collectionId?: number): Promise<{ items: MediaItem[]; start: number; collectionId: number | null }> {
  const db = getDb();
  const colId = collectionId ?? (mediaId !== undefined ? await collectionOf(db, mediaId) : null);
  if (colId !== null) {
    const items = await collectionItems(db, colId);
    const i = items.findIndex((m) => m.id === mediaId);
    return { items, start: i >= 0 ? i : firstUnfinished(items), collectionId: colId };
  }
  const item = mediaId !== undefined ? await getMedia(db, mediaId) : null;
  return { items: item ? [item] : [], start: 0, collectionId: null };
}

export function PlayerView({ mediaId, collectionId }: { mediaId?: number; collectionId?: number }) {
  const current = usePlayer((s) => s.queue[s.index] as MediaItem | undefined);
  const hasPrev = usePlayer((s) => s.index > 0);
  const hasNext = usePlayer((s) => s.index < s.queue.length - 1);
  const autoAdvance = usePlayer((s) => s.autoAdvance);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState<MediaItem | null>(null);
  const media = useRef<HTMLMediaElement | null>(null);
  const playOnLoad = useRef(false);

  async function loadQueue(mId?: number, cId?: number) {
    const q = await queueFor(mId, cId);
    usePlayer.getState().load(q.items, q.start);
    setSelected(q.collectionId);
  }

  useEffect(() => {
    loadQueue(mediaId, collectionId);
    listCollections(getDb()).then(setCollections);
    getSetting(getDb(), AUTO_ADVANCE_KEY, true).then((v) => usePlayer.getState().setAutoAdvance(v));
  }, [mediaId, collectionId]);

  // Datos frescos del ítem actual (posición guardada, si falta en disco).
  useEffect(() => {
    setError("");
    setMissing(null);
    if (current) getMedia(getDb(), current.id).then((m) => m?.is_missing && setMissing(m));
  }, [current?.id]);

  const save = () => {
    const el = media.current;
    if (el && current && el.currentTime > 0) setProgress(getDb(), current.id, el.currentTime, Number.isFinite(el.duration) ? el.duration : undefined);
  };

  useEffect(() => {
    const id = setInterval(() => media.current && !media.current.paused && save(), SAVE_EVERY_MS);
    return () => clearInterval(id);
  }, [current?.id]);

  async function onLoaded() {
    const el = media.current;
    if (!el || !current) return;
    const fresh = await getMedia(getDb(), current.id);
    if (fresh && fresh.status !== "done" && fresh.last_position < el.duration - 1) el.currentTime = fresh.last_position;
    if (playOnLoad.current) {
      playOnLoad.current = false;
      el.play().catch(() => {});
    }
  }

  async function onEnded() {
    const el = media.current;
    if (!el || !current) return;
    await setProgress(getDb(), current.id, el.duration, el.duration);
    if (usePlayer.getState().autoAdvance && hasNext) {
      playOnLoad.current = true;
      usePlayer.getState().next();
    }
  }

  function toggleAutoAdvance(v: boolean) {
    usePlayer.getState().setAutoAdvance(v);
    setSetting(getDb(), AUTO_ADVANCE_KEY, v);
  }

  const src = current ? convertFileSrc(current.path) : "";
  const common = {
    key: current?.id,
    // Al desmontar (cambio de pista o de vista) guarda la posición del elemento saliente.
    ref: (el: HTMLMediaElement | null) => {
      if (!el) save();
      media.current = el;
    },
    src,
    controls: true,
    onLoadedMetadata: onLoaded,
    onPause: save,
    onEnded,
    onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => usePlayer.getState().setTime(e.currentTarget.currentTime),
    // Nunca se intenta un respaldo (YouTube u otro): solo se informa.
    onError: async () => {
      if (!current) return;
      if (await markIfMissing(getDb(), current.id)) setMissing(await getMedia(getDb(), current.id));
      else setError(`No se pudo reproducir este archivo (formato o códec no soportado por el sistema): ${current.path}`);
    },
  };

  return (
    <section className="player">
      <div className="toolbar">
        <label>
          Lista{" "}
          <select value={selected ?? ""} onChange={(e) => e.target.value && loadQueue(undefined, Number(e.target.value))}>
            <option value="">—</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => usePlayer.getState().prev()} disabled={!hasPrev}>Anterior</button>
        <button onClick={() => usePlayer.getState().next()} disabled={!hasNext}>Siguiente</button>
        <label>
          <input type="checkbox" checked={autoAdvance} onChange={(e) => toggleAutoAdvance(e.target.checked)} /> Auto-avanzar
        </label>
        <MediaClock />
      </div>

      {!current && <p>Elige una lista o un archivo desde la Biblioteca.</p>}
      {current && <h2>{current.title}</h2>}
      {missing ? (
        <MissingFile item={missing} onRelocated={() => loadQueue(missing.id, selected ?? undefined)} />
      ) : current?.kind === "video_local" ? (
        <video {...common} className="video" />
      ) : current ? (
        <audio {...common} />
      ) : null}
      {error && <p role="alert">{error}</p>}

      <PlayerQueue />
    </section>
  );
}

function PlayerQueue() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  if (queue.length < 2) return null;
  return (
    <ol className="queue">
      {queue.map((m, i) => (
        <li key={m.id} aria-current={i === index ? "true" : undefined}>
          <button className="link" onClick={() => usePlayer.setState({ index: i, activeMediaTimeSec: 0 })}>
            {m.title}
          </button>{" "}
          {m.status === "done" && <small>✓</small>}
        </li>
      ))}
    </ol>
  );
}
