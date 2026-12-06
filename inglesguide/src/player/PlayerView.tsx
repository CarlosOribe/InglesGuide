import "./player.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, NotebookPen, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { NotesPanel } from "../notes/NotesPanel";
import { noteKeyFor } from "../notes/notesRepo";
import { useNotesPanel } from "../notes/useNotesPanel";
import { useNav } from "../nav/navStore";
import { TONES, toneOfMedia } from "../ui/activity";
import { convertFileSrc } from "@tauri-apps/api/core";
import { getDb } from "../db";
import { MissingFile } from "../library/MissingFile";
import { RemovedResource } from "../library/RemovedResource";
import { markIfMissing } from "../library/libraryActions";
import {
  collectionItems, collectionOf, getMedia, getSetting, isPdfShelf, listCollections, setProgress, setSetting,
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

export function PlayerView({ mediaId, collectionId, at }: { mediaId?: number; collectionId?: number; at?: number }) {
  const current = usePlayer((s) => s.queue[s.index] as MediaItem | undefined);
  const hasPrev = usePlayer((s) => s.index > 0);
  const hasNext = usePlayer((s) => s.index < s.queue.length - 1);
  const autoAdvance = usePlayer((s) => s.autoAdvance);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState<MediaItem | null>(null);
  // Tiempo pedido al abrir (p. ej. desde una marca [MM:SS]); se usa una sola vez, para el ítem pedido.
  const startAt = useRef<{ id?: number; t?: number }>({ id: mediaId, t: at });
  const media = useRef<HTMLMediaElement | null>(null);
  const playOnLoad = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const notes = useNotesPanel();

  async function loadQueue(mId?: number, cId?: number) {
    const q = await queueFor(mId, cId);
    usePlayer.getState().load(q.items, q.start);
    setSelected(q.collectionId);
  }

  useEffect(() => {
    loadQueue(mediaId, collectionId);
    listCollections(getDb()).then((cs) => setCollections(cs.filter((c) => !isPdfShelf(c))));
    getSetting(getDb(), AUTO_ADVANCE_KEY, true).then((v) => usePlayer.getState().setAutoAdvance(v));
  }, [mediaId, collectionId]);

  // Datos frescos del ítem actual (posición guardada, si falta en disco).
  useEffect(() => {
    setError("");
    setMissing(null);
    if (current) getMedia(getDb(), current.id).then((m) => m?.is_missing && !m.removed && setMissing(m));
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
    setDuration(Number.isFinite(el.duration) ? el.duration : 0);
    const fresh = await getMedia(getDb(), current.id);
    const req = startAt.current;
    if (req.t !== undefined && req.id === current.id) {
      el.currentTime = req.t;
      startAt.current = {};
    } else if (fresh && fresh.status !== "done" && fresh.last_position < el.duration - 1) el.currentTime = fresh.last_position;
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
    // Al desmontar (cambio de pista o de vista) guarda la posición del elemento saliente.
    ref: (el: HTMLMediaElement | null) => {
      if (!el) save();
      media.current = el;
    },
    src,
    onLoadedMetadata: onLoaded,
    onPlay: () => setPlaying(true),
    onPause: () => {
      setPlaying(false);
      save();
    },
    onEnded,
    onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => usePlayer.getState().setTime(e.currentTarget.currentTime),
    // Nunca se intenta un respaldo (YouTube u otro): solo se informa.
    onError: async () => {
      if (!current) return;
      if (await markIfMissing(getDb(), current.id)) setMissing(await getMedia(getDb(), current.id));
      else setError(`No se pudo reproducir este archivo (formato o códec no soportado por el sistema): ${current.path}`);
    },
  };

  const tone = current ? toneOfMedia(current.kind) : "audio";
  const list = collections.find((c) => c.id === selected);

  return (
    <section className={`player page tone-${tone}${notes.open && current ? " with-notes" : ""}`} aria-label="Reproductor">
      <div className="player-main">
      <div className="player-top">
        <button className="btn ghost" onClick={() => useNav.getState().back()}>
          <ArrowLeft aria-hidden /> Volver
        </button>
        <label className="field player-list">
          Lista
          <select className="select" value={selected ?? ""} onChange={(e) => e.target.value && loadQueue(undefined, Number(e.target.value))}>
            <option value="">Sin lista</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {current && (
          <button className="btn ghost" aria-pressed={notes.open} title="Notas (Ctrl+.)" onClick={() => notes.setOpen(!notes.open)}>
            <NotebookPen aria-hidden /> Notas
          </button>
        )}
      </div>

      {!current ? (
        <div className="shelf-empty">
          <h2>Nada para reproducir</h2>
          <p className="muted">Elige una lista arriba, o abre un audio o video desde la Biblioteca.</p>
          <button className="btn primary" onClick={() => useNav.getState().go({ name: "library", kind: "av" })}>Ir a la Biblioteca</button>
        </div>
      ) : (
        <article className="player-cover">
          <div className="cover-band" />
          <header className="player-head">
            <div>
              <h1>{current.title}</h1>
              <p className="muted">
                {TONES[tone].label}
                {list && <> · {list.name}</>}
              </p>
            </div>
            <MediaClock duration={duration} />
          </header>
          {current.removed ? (
            <RemovedResource item={current} />
          ) : missing ? (
            <MissingFile item={missing} onRelocated={() => loadQueue(missing.id, selected ?? undefined)} />
          ) : current.kind === "video_local" ? (
            <video key={current.id} {...common} controls className="video" />
          ) : (
            <>
              <audio key={current.id} {...common} />
              <div className="audio-bar">
                <button
                  className="btn primary icon lg play"
                  onClick={() => (media.current?.paused ? media.current.play().catch(() => {}) : media.current?.pause())}
                  aria-label={playing ? "Pausar" : "Reproducir"}
                >
                  {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
                </button>
                <Scrubber duration={duration} onSeek={(t) => media.current && (media.current.currentTime = t)} />
              </div>
            </>
          )}
          {error && (
            <p className="cover-note is-warn" role="alert">
              {error}
            </p>
          )}
          <div className="player-controls">
            <button className="btn" onClick={() => usePlayer.getState().prev()} disabled={!hasPrev}>
              <SkipBack aria-hidden /> Anterior
            </button>
            <button className="btn" onClick={() => usePlayer.getState().next()} disabled={!hasNext}>
              Siguiente <SkipForward aria-hidden />
            </button>
            <label className="check">
              <input type="checkbox" checked={autoAdvance} onChange={(e) => toggleAutoAdvance(e.target.checked)} /> Pasar solo al siguiente
            </label>
          </div>
        </article>
      )}

      <PlayerQueue />
      </div>
      {notes.open && current && (
        // La nota sigue a la pista que suena: al cambiar de pista se guarda la saliente.
        <NotesPanel
          resourceKey={noteKeyFor(current.id)}
          resourceTitle={current.title}
          source={{
            now: () => ({ kind: "time", seconds: media.current?.currentTime ?? usePlayer.getState().activeMediaTimeSec }),
            jump: (s) => {
              if (s.kind === "time" && media.current) media.current.currentTime = s.seconds;
            },
          }}
          onClose={() => notes.setOpen(false)}
        />
      )}
    </section>
  );
}

/** Barra de avance propia; el único componente (junto al reloj) que se re-renderiza con el tiempo. */
function Scrubber({ duration, onSeek }: { duration: number; onSeek: (t: number) => void }) {
  const t = usePlayer((s) => s.activeMediaTimeSec);
  const pct = duration ? (t / duration) * 100 : 0;
  return (
    <input
      type="range"
      className="scrubber"
      aria-label="Posición"
      min={0}
      max={duration || 0}
      step={1}
      value={Math.min(t, duration)}
      disabled={!duration}
      onChange={(e) => onSeek(Number(e.target.value))}
      style={{ "--pct": `${pct}%` } as React.CSSProperties}
    />
  );
}

function PlayerQueue() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  if (queue.length < 2) return null;
  // La lista como estante: un lomo por episodio.
  return (
    <section className="queue-wrap" aria-labelledby="queue-title">
      <h2 id="queue-title" className="section-title">
        Episodios · {queue.filter((m) => m.status === "done").length} de {queue.length} terminados
      </h2>
      <ol className="queue">
        {queue.map((m, i) => (
          <li key={m.id} className={`ep tone-${toneOfMedia(m.kind)}${m.status === "done" ? " is-done" : ""}`}>
            <button aria-current={i === index ? "true" : undefined} onClick={() => usePlayer.setState({ index: i, activeMediaTimeSec: 0 })} title={m.title}>
              <span className="ep-num">{i + 1}</span>
              <span className="ep-title">{m.title}</span>
              {m.status === "done" && <Check aria-label="terminado" />}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
