import { useEffect, useState } from "react";
import { Captions } from "lucide-react";
import { subsModelReady } from "../lib/tauriCommands";
import { useAutoSubs, type AutoPhase } from "./autoSubs";

const PHASES: Record<AutoPhase, string> = {
  modelo: "Descargando el modelo de voz (solo esta vez)…",
  audio: "Preparando el audio…",
  texto: "Escribiendo los subtítulos…",
};

/** Para un audio o video local sin subtítulos: generarlos con whisper.cpp en el equipo. */
export function AutoSubs({ path }: { path: string }) {
  const { job, error, generate, cancel } = useAutoSubs();
  const [modelReady, setModelReady] = useState(true);
  useEffect(() => {
    subsModelReady().then(setModelReady).catch(() => {});
  }, [job === null]);

  if (job?.path === path) {
    return (
      <div className="auto-subs" role="status">
        <span>{PHASES[job.phase]} {job.phase !== "audio" && `${job.percent}%`}</span>
        <progress max={100} value={job.phase === "audio" ? undefined : job.percent} aria-label="Avance" />
        <button className="btn ghost sm" onClick={cancel}>Cancelar</button>
      </div>
    );
  }
  return (
    <div className="auto-subs">
      <button className="btn" onClick={() => generate(path)} disabled={job !== null}>
        <Captions aria-hidden /> Generar subtítulos
      </button>
      <span className="muted">
        {job
          ? "Ya se están generando los de otro archivo."
          : `En inglés, en tu equipo y sin internet; tarda cerca de un cuarto de lo que dura.${modelReady ? "" : " La primera vez baja el modelo de voz (unos 490 MB)."}`}
      </span>
      {error?.path === path && <p className="cover-note is-warn" role="alert">{error.message}</p>}
    </div>
  );
}
