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
export function AutoSubs({ path, regenerate = false }: { path: string; regenerate?: boolean }) {
  const { job, queue, error, generate, cancel } = useAutoSubs();
  const [modelReady, setModelReady] = useState(true);
  useEffect(() => {
    subsModelReady().then(setModelReady).catch(() => {});
  }, [job === null]);

  if (job?.path === path) {
    return (
      <div className="auto-subs" role="status">
        <span>{PHASES[job.phase]} {job.phase !== "audio" && `${job.percent}%`}</span>
        <progress max={100} value={job.phase === "audio" ? undefined : job.percent} aria-label="Avance" />
        <button className="btn ghost sm" onClick={cancel}>{queue.length ? "Cancelar todo" : "Cancelar"}</button>
      </div>
    );
  }
  return (
    <div className="auto-subs">
      <button className="btn" onClick={() => generate(path)} disabled={queue.includes(path)}>
        <Captions aria-hidden /> {regenerate ? "Regenerar palabra por palabra" : "Generar subtítulos"}
      </button>
      <span className="muted">
        {queue.includes(path)
          ? `En cola: faltan ${queue.indexOf(path) + 1} antes de este.`
          : job
          ? "Se están generando los de otro archivo; este se suma a la cola."
          : regenerate
          ? "Estos subtítulos son de antes: regenerados, cada palabra se ilumina justo cuando se dice."
          : `En inglés, en tu equipo y sin internet; tarda cerca de la mitad de lo que dura.${modelReady ? "" : " La primera vez baja el modelo de voz (unos 490 MB)."}`}
      </span>
      {error?.path === path && <p className="cover-note is-warn" role="alert">{error.message}</p>}
    </div>
  );
}
