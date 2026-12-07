import "./player.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Captions, CaptionsOff, Check, NotebookPen, SkipBack, SkipForward } from "lucide-react";
import { NotesPanel, type InsertRequest } from "../notes/NotesPanel";
import { formatStamp } from "../notes/stamps";
import { findSubtitles, hasSubtitles } from "../lib/tauriCommands";
import { noteKeyFor } from "../notes/notesRepo";
import { useNotesPanel } from "../notes/useNotesPanel";
import { useNav } from "../nav/navStore";
import { TONES, toneOfMedia } from "../ui/activity";
import { mediaSrc } from "../lib/localMedia";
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
import { CAPTURE_PAUSE_KEY, capturedText, cueAt, cueWords, parseSubtitles, type Cue } from "./subtitles";
import { SubLine, Transcript, type Capture, type CueActions } from "./Transcript";
import { CaptureCard } from "./CaptureCard";
import { fmtClock } from "../ui/format";
import { AutoSubs } from "./AutoSubs";
import { AUTO_MARK, useAutoSubs } from "./autoSubs";
import { YoutubeFrame } from "./YoutubeFrame";
import { YT_ENDED, YT_PAUSED, YT_PLAYING, youtubeEngine } from "./youtubeEngine";
import { videoIdOf } from "../youtube/youtubeRepo";

const YT_POLL_MS = 200;

const SUBS_VISIBLE_KEY = "subs_visible";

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
  const [rates, setRates] = useState<number[] | undefined>(undefined);
  const rateRef = useRef(1);
  const videoWrap = useRef<HTMLDivElement>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const cuesRef = useRef<Cue[]>([]);
  const [autoCues, setAutoCues] = useState(false);
  const [capture, setCapture] = useState<Capture | null>(null);
  const pauseOnCapture = useRef(false);
  const pausedByCapture = useRef(false);
  const subsFinished = useAutoSubs((s) => s.finished);
  const [subsVisible, setSubsVisible] = useState(true);
  const [sideTab, setSideTab] = useState<"transcript" | "notes">("transcript");
  const [insertReq, setInsertReq] = useState<InsertRequest | null>(null);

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

  useEffect(() => {
    getSetting(getDb(), SUBS_VISIBLE_KEY, true).then(setSubsVisible);
    getSetting(getDb(), CAPTURE_PAUSE_KEY, false).then((v) => (pauseOnCapture.current = v));
  }, []);

  // Subtítulos del ítem actual (solo se leen; sin archivo no hay nada que mostrar).
  useEffect(() => {
    cuesRef.current = [];
    setCues([]);
    if (!current || current.removed) return;
    let live = true;
    findSubtitles(current.path)
      .then((t) => {
        if (!live) return;
        cuesRef.current = t ? parseSubtitles(t) : [];
        setCues(cuesRef.current);
        setAutoCues(!!t?.includes(AUTO_MARK));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [current?.id, subsFinished]);

  useEffect(() => {
    if (notes.open) setSideTab("notes");
  }, [notes.open]);

  function toggleSubs() {
    setSubsVisible((v) => {
      setSetting(getDb(), SUBS_VISIBLE_KEY, !v).catch(console.error);
      return !v;
    });
  }

  // Solo usan refs y setters: CueList no se re-renderiza cuando cambian de identidad.
  const cueActions: CueActions = {
    onJump: (i) => engine.current?.seek(cuesRef.current[i].start),
    onRepeat: (i) => {
      const c = cuesRef.current[i];
      setLoop({ a: c.start, b: c.end });
      engine.current?.seek(c.start);
      engine.current?.play();
    },
    onToNotes: (i) => {
      const c = cuesRef.current[i];
      notes.setOpen(true);
      setSideTab("notes");
      setInsertReq({ text: `${formatStamp({ kind: "time", seconds: c.start })} ${c.text}`, nonce: Date.now() });
    },
    onCapture: (i, from, to) => {
      const eng = engine.current;
      if (pauseOnCapture.current && eng && !eng.paused()) {
        eng.pause(); // opcional (Configuración): la frase no se escapa mientras eliges
        pausedByCapture.current = true;
      }
      setCapture({ cue: i, from: from ?? 0, to: to ?? cueWords(cuesRef.current[i].text).length - 1 });
    },
  };

  function closeCapture() {
    setCapture(null);
    if (pausedByCapture.current) engine.current?.play();
    pausedByCapture.current = false;
  }

  function captureToNotes(front: string, back: string) {
    const c = capture && cuesRef.current[capture.cue];
    if (!c) return;
    notes.setOpen(true);
    setSideTab("notes");
    const phrase = front === c.text ? "" : ` («${c.text}»)`;
    setInsertReq({ text: `${formatStamp({ kind: "time", seconds: c.start })} ${front}${back ? ` — ${back}` : ""}${phrase}`, nonce: Date.now() });
    closeCapture();
  }

  // Datos frescos del ítem actual (posición guardada, si falta en disco).
  useEffect(() => {
    setError("");
    setMissing(null);
    setLoop(NO_LOOP); // el bucle es del momento: no pasa a otra pista
    setCapture(null);
    setRates(undefined);
    if (current) getMedia(getDb(), current.id).then((m) => m?.is_missing && !m.removed && setMissing(m));
  }, [current?.id]);

  /** Guarda la posición; `eng` permite guardar la del reproductor saliente al cambiar de pista. */
  const save = (eng = engine.current) => {
    if (eng && current && eng.time() > 0) setProgress(getDb(), current.id, eng.time(), eng.duration() || undefined);
  };

  useEffect(() => {
    const id = setInterval(() => engine.current && !engine.current.paused() && save(), SAVE_EVERY_MS);
    return () => clearInterval(id);
  }, [current?.id]);

  // YouTube no avisa del tiempo: se sondea para el reloj, el bucle y los subtítulos.
  const isYoutube = current?.kind === "youtube";
  useEffect(() => {
    if (!isYoutube) return;
    const id = setInterval(() => {
      const eng = engine.current;
      if (!eng) return;
      const back = loopTarget(loopRef.current, eng.time());
      if (back !== null) eng.seek(back);
      usePlayer.getState().setTime(eng.time());
    }, YT_POLL_MS);
    return () => clearInterval(id);
  }, [current?.id, isYoutube]);

  function ytState(state: number) {
    if (state === YT_PLAYING) setPlaying(true);
    else if (state === YT_PAUSED) {
      setPlaying(false);
      save();
    } else if (state === YT_ENDED) {
      setPlaying(false);
      onEnded();
    }
  }

  function ytError(code: number) {
    setError(
      code === -1
        ? "No se pudo cargar YouTube. Este video es un enlace: necesita conexión a internet."
        : `YouTube no deja reproducir este video aquí (código ${code}). Puedes descargarlo desde la Biblioteca.`,
    );
  }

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
        case "repeatLine": {
          const i = cueAt(cuesRef.current, eng.time());
          if (i < 0) return;
          cueActions.onRepeat(i);
          break;
        }
        case "toggleSubs":
          if (!cuesRef.current.length) return;
          toggleSubs();
          break;
      }
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current?.id]);

  /** Con el medio listo (archivo o YouTube): duración, velocidad guardada y punto de partida. */
  async function onLoaded() {
    const eng = engine.current;
    if (!eng || !current) return;
    const d = eng.duration();
    setDuration(d);
    setRates(eng.rates());
    applyRate(await getSetting(getDb(), `speed:${current.id}`, 1));
    const fresh = await getMedia(getDb(), current.id);
    const req = startAt.current;
    if (req.t !== undefined && req.id === current.id) {
      eng.seek(req.t);
      startAt.current = {};
    } else if (fresh && fresh.status !== "done" && fresh.last_position > 0 && fresh.last_position < d - 1) eng.seek(fresh.last_position);
    if (playOnLoad.current) {
      playOnLoad.current = false;
      eng.play();
    }
  }

  async function onEnded() {
    const eng = engine.current;
    if (!eng || !current) return;
    await setProgress(getDb(), current.id, eng.duration(), eng.duration());
    if (usePlayer.getState().autoAdvance && hasNext) {
      playOnLoad.current = true;
      usePlayer.getState().next();
    }
  }

  function toggleAutoAdvance(v: boolean) {
    usePlayer.getState().setAutoAdvance(v);
    setSetting(getDb(), AUTO_ADVANCE_KEY, v);
  }

  const src = current ? mediaSrc(current.path) : "";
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
  const side = cues.length > 0 || notes.open;
  const showNotes = notes.open && (cues.length === 0 || sideTab === "notes");
  const list = collections.find((c) => c.id === selected);

  return (
    <section className={`player page tone-${tone}${side && current ? " with-notes" : ""}`} aria-label="Reproductor">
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
              {current.kind === "youtube" ? (
                <div className="video-wrap yt-wrap" ref={videoWrap}>
                  <YoutubeFrame
                    key={current.id}
                    videoId={videoIdOf(current.path) ?? ""}
                    onReady={(p) => {
                      engine.current = youtubeEngine(p);
                      onLoaded();
                    }}
                    onState={ytState}
                    onError={ytError}
                    onBeforeDestroy={(p) => {
                      // Al pasar a un archivo, React ya asignó el motor nuevo: solo se suelta el propio.
                      const own = engine.current?.owner === p;
                      save(youtubeEngine(p));
                      if (own) engine.current = null;
                    }}
                  />
                </div>
              ) : current.kind === "video_local" ? (
                <div className="video-wrap" ref={videoWrap}>
                  <video key={current.id} {...common} className="video" onClick={() => (media.current?.paused ? engine.current?.play() : engine.current?.pause())} />
                </div>
              ) : (
                <audio key={current.id} {...common} />
              )}
              {current.kind !== "youtube" && (cues.length === 0 || (autoCues && !cues.some((c) => c.words))) && (
                <AutoSubs path={current.path} regenerate={cues.length > 0} />
              )}
              <PlayerBar
                engineRef={engine}
                duration={duration}
                playing={playing}
                loop={loop}
                rate={rate}
                rates={rates}
                onRate={changeRate}
                onClearLoop={() => setLoop(NO_LOOP)}
                onFullscreen={current.kind !== "audio_local" ? () => videoWrap.current?.requestFullscreen?.().catch(() => {}) : undefined}
                extra={
                  cues.length > 0 && (
                    <button
                      className={`btn ghost cc-toggle${subsVisible ? " is-on" : ""}`}
                      aria-pressed={subsVisible}
                      aria-label={subsVisible ? "Ocultar subtítulos (CC)" : "Mostrar subtítulos (CC)"}
                      onClick={toggleSubs}
                      title={`Mostrar u ocultar subtítulos (S)${autoCues ? " · automáticos" : ""}`}
                    >
                      {subsVisible ? <Captions aria-hidden /> : <CaptionsOff aria-hidden />} CC
                      {autoCues && <span className="muted"> · auto</span>}
                    </button>
                  )
                }
              />
              {cues.length > 0 && subsVisible && <SubLine cues={cues} actions={cueActions} capture={capture} hold={pausedByCapture.current} />}
              {capture && cues[capture.cue] && (
                <CaptureCard
                  text={capturedText(cueWords(cues[capture.cue].text), capture.from, capture.to)}
                  context={`«${cues[capture.cue].text}» · ${current.title}, ${fmtClock(cues[capture.cue].start)}`}
                  onToNotes={captureToNotes}
                  onClose={closeCapture}
                />
              )}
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
      {side && current && (
        <div className="player-side">
          {cues.length > 0 && notes.open && (
            <div className="notes-tabs side-tabs" role="tablist" aria-label="Panel lateral">
              <button role="tab" aria-selected={!showNotes} onClick={() => setSideTab("transcript")}>
                Transcripción
              </button>
              <button role="tab" aria-selected={showNotes} onClick={() => setSideTab("notes")}>
                Notas
              </button>
            </div>
          )}
          {showNotes ? (
            // La nota sigue a la pista que suena: al cambiar de pista se guarda la saliente.
            <NotesPanel
              resourceKey={noteKeyFor(current.id)}
              resourceTitle={current.title}
              source={{
                now: () => ({ kind: "time", seconds: engine.current?.time() ?? usePlayer.getState().activeMediaTimeSec }),
                jump: (s) => {
                  if (s.kind === "time") engine.current?.seek(s.seconds);
                },
              }}
              onClose={() => notes.setOpen(false)}
              insertRequest={insertReq}
              onInserted={() => setInsertReq(null)}
            />
          ) : (
            <Transcript cues={cues} hidden={!subsVisible} actions={cueActions} />
          )}
        </div>
      )}
    </section>
  );
}

function PlayerQueue() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const missing = useMissingSubs(queue);
  const jobPath = useAutoSubs((s) => s.job?.path);
  const waiting = useAutoSubs((s) => s.queue);
  const todo = missing.filter((p) => p !== jobPath && !waiting.includes(p));
  if (queue.length < 2) return null;
  // La lista como estante: un lomo por episodio.
  return (
    <section className="queue-wrap" aria-labelledby="queue-title">
      <h2 id="queue-title" className="section-title">
        Episodios · {queue.filter((m) => m.status === "done").length} de {queue.length} terminados
      </h2>
      {todo.length > 0 && (
        <button className="btn ghost sm queue-subs" onClick={() => useAutoSubs.getState().generate(...todo)}>
          <Captions aria-hidden /> Generar subtítulos de la lista ({todo.length} sin subtítulos)
        </button>
      )}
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

/** Rutas de la lista (audio o video local) que todavía no tienen subtítulos; se revisa al terminar cada uno. */
function useMissingSubs(queue: { path: string; kind: string }[]) {
  const finished = useAutoSubs((s) => s.finished);
  const [missing, setMissing] = useState<string[]>([]);
  const local = queue.filter((m) => m.kind !== "youtube").map((m) => m.path);
  const key = local.join("\n");
  useEffect(() => {
    let live = true;
    hasSubtitles(local)
      .then((has) => live && setMissing(local.filter((_, i) => !has[i])))
      .catch(() => live && setMissing([]));
    return () => {
      live = false;
    };
  }, [key, finished]);
  return missing;
}
