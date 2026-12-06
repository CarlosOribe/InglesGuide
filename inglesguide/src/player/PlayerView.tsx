import "./player.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, NotebookPen, SkipBack, SkipForward } from "lucide-react";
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
import { htmlEngine, type MediaEngine } from "./engine";
import { loopTarget, mark, NO_LOOP, type Loop } from "./loop";
import { PlayerBar, SEEK_STEP } from "./PlayerBar";
import { playerAction } from "./shortcuts";
import { stepSpeed } from "./speed";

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
  const engine = useRef<MediaEngine | null>(null);
  const [loop, setLoopState] = useState<Loop>(NO_LOOP);
  const loopRef = useRef<Loop>(NO_LOOP);
  const setLoop = (l: Loop) => {
    loopRef.current = l;
    setLoopState(l);
  };
  const [rate, setRateState] = useState(1);
  const rateRef = useRef(1);
  const videoWrap = useRef<HTMLDivElement>(null);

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
    setLoop(NO_LOOP); // el bucle es del momento: no pasa a otra pista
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

  function applyRate(r: number) {
    rateRef.current = r;
    setRateState(r);
    engine.current?.setRate(r);
  }

  function changeRate(r: number) {
    applyRate(r);
    if (current) setSetting(getDb(), `speed:${current.id}`, r).catch(console.error);
  }

  // Atajos del reproductor; nunca mientras se escribe (lo filtra playerAction).
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      const eng = engine.current;
      const action = playerAction(e);
      if (!eng || !action) return;
      switch (action) {
        case "toggle":
          eng.paused() ? eng.play() : eng.pause();
          break;
        case "back":
        case "fwd":
          eng.seek(eng.time() + (action === "back" ? -SEEK_STEP : SEEK_STEP));
          break;
        case "markA":
        case "markB":
          setLoop(mark(loopRef.current, action === "markA" ? "a" : "b", eng.time()));
          break;
        case "clearLoop":
          setLoop(NO_LOOP);
          break;
        case "slower":
        case "faster":
          changeRate(stepSpeed(rateRef.current, action === "slower" ? -1 : 1, eng.rates()));
          break;
        default:
          return; // repeatLine y toggleSubs: los maneja la parte de subtítulos
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current?.id]);

  async function onLoaded() {
    const el = media.current;
    if (!el || !current) return;
    setDuration(Number.isFinite(el.duration) ? el.duration : 0);
    applyRate(await getSetting(getDb(), `speed:${current.id}`, 1));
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
      engine.current = el ? htmlEngine(el) : null;
    },
    src,
    onLoadedMetadata: onLoaded,
    onPlay: () => setPlaying(true),
    onPause: () => {
      setPlaying(false);
      save();
    },
    onEnded,
    onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => {
      const el = e.currentTarget;
      const back = loopTarget(loopRef.current, el.currentTime);
      if (back !== null) el.currentTime = back;
      usePlayer.getState().setTime(el.currentTime);
    },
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
          ) : (
            <>
              {current.kind === "video_local" ? (
                <div className="video-wrap" ref={videoWrap}>
                  <video key={current.id} {...common} className="video" onClick={() => (media.current?.paused ? engine.current?.play() : engine.current?.pause())} />
                </div>
              ) : (
                <audio key={current.id} {...common} />
              )}
              <PlayerBar
                engineRef={engine}
                duration={duration}
                playing={playing}
                loop={loop}
                rate={rate}
                rates={engine.current?.rates()}
                onRate={changeRate}
                onClearLoop={() => setLoop(NO_LOOP)}
                onFullscreen={current.kind === "video_local" ? () => videoWrap.current?.requestFullscreen?.().catch(() => {}) : undefined}
              />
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
