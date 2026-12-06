import type { ReactNode, RefObject } from "react";
import { Maximize, Pause, Play, X } from "lucide-react";
import { fmtClock } from "../ui/format";
import type { MediaEngine } from "./engine";
import type { Loop } from "./loop";
import { usePlayer } from "./playerStore";
import { SPEEDS } from "./speed";

export const SEEK_STEP = 5;

const SHORTCUTS: [string, string][] = [
  ["Espacio", "Reproducir o pausar"],
  ["← / →", "−5 s / +5 s"],
  ["A / B", "Marcar inicio / fin del bucle"],
  ["Esc", "Quitar el bucle"],
  ["R", "Repetir la frase actual"],
  [", / .", "Bajar / subir la velocidad"],
  ["S", "Mostrar u ocultar subtítulos"],
];

/** Controles comunes a audio, video y YouTube. */
export function PlayerBar({ engineRef, duration, playing, loop, rate, rates, onRate, onClearLoop, onFullscreen, extra }: {
  engineRef: RefObject<MediaEngine | null>;
  duration: number;
  playing: boolean;
  loop: Loop;
  rate: number;
  rates?: number[];
  onRate: (r: number) => void;
  onClearLoop: () => void;
  onFullscreen?: () => void;
  extra?: ReactNode;
}) {
  const engine = () => engineRef.current;
  const speeds = rates ? SPEEDS.filter((s) => rates.includes(s)) : SPEEDS;
  return (
    <div className="player-bar">
      <div className="audio-bar">
        <button className="btn primary icon lg play" onClick={() => (engine()?.paused() ? engine()?.play() : engine()?.pause())} aria-label={playing ? "Pausar" : "Reproducir"}>
          {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </button>
        <button className="btn" onClick={() => engine()?.seek(engine()!.time() - SEEK_STEP)} title="Retroceder 5 s (←)">
          −5 s
        </button>
        <Scrubber duration={duration} loop={loop} onSeek={(t) => engine()?.seek(t)} />
      </div>
      <div className="player-tools">
        <label className="field speed">
          Velocidad
          <select className="select" value={rate} onChange={(e) => onRate(Number(e.target.value))}>
            {speeds.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        {loop.a !== null && (
          <span className="loop-chip">
            Bucle {fmtClock(loop.a)} – {loop.b !== null ? fmtClock(loop.b) : "marca B"}
            <button className="btn ghost icon" aria-label="Quitar bucle (Esc)" onClick={onClearLoop}>
              <X aria-hidden />
            </button>
          </span>
        )}
        {loop.a === null && <span className="muted hint">A y B marcan un bucle</span>}
        {extra}
        {onFullscreen && (
          <button className="btn ghost" onClick={onFullscreen}>
            <Maximize aria-hidden /> Pantalla completa
          </button>
        )}
        <details className="shortcuts">
          <summary>Atajos</summary>
          <dl>
            {SHORTCUTS.map(([k, v]) => (
              <div key={k}>
                <dt><kbd>{k}</kbd></dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </div>
  );
}

/** Barra de avance con el tramo del bucle; solo ella (y el reloj) se re-renderiza con el tiempo. */
function Scrubber({ duration, loop, onSeek }: { duration: number; loop: Loop; onSeek: (t: number) => void }) {
  const t = usePlayer((s) => s.activeMediaTimeSec);
  const pct = duration ? (t / duration) * 100 : 0;
  const band = duration && loop.a !== null && loop.b !== null ? { left: `${(loop.a / duration) * 100}%`, width: `${((loop.b - loop.a) / duration) * 100}%` } : null;
  return (
    <div className="scrub-wrap">
      {band && <i className="loop-band" style={band} aria-hidden />}
      <input
        type="range"
        className="scrubber"
        aria-label="Posición"
        min={0}
        max={duration || 0}
        step={0.1}
        value={Math.min(t, duration)}
        disabled={!duration}
        onChange={(e) => onSeek(Number(e.target.value))}
        style={{ "--pct": `${pct}%` } as React.CSSProperties}
      />
    </div>
  );
}
