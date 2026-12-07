import { Captions, TriangleAlert, X } from "lucide-react";
import { useAutoSubs } from "./autoSubs";

/** Subtítulos generándose, visible desde cualquier vista (barra superior). */
export function SubsIndicator() {
  const { job, batch, error, cancel } = useAutoSubs();
  if (job)
    return (
      <div className="dl-indicator" role="status" title="Generando subtítulos">
        <Captions aria-hidden />
        <span className="dl-name">Subtítulos{batch && batch.total > 1 && ` · ${batch.done + 1} de ${batch.total}`}</span>
        <span className="dl-num">{job.phase === "audio" ? "…" : `${job.percent} %`}</span>
        <button className="btn ghost icon" aria-label="Cancelar subtítulos" title="Cancelar (también los que esperan)" onClick={cancel}>
          <X aria-hidden />
        </button>
      </div>
    );
  if (error)
    return (
      <div className="dl-indicator is-error" role="alert">
        <TriangleAlert aria-hidden />
        <span className="dl-name" title={error.path}>
          {error.path.split("/").pop()}: {error.message}
        </span>
        <button className="btn ghost icon" aria-label="Cerrar aviso" onClick={() => useAutoSubs.setState({ error: null })}>
          <X aria-hidden />
        </button>
      </div>
    );
  return null;
}
