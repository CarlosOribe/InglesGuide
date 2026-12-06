import { CircleCheck, Download, TriangleAlert, X } from "lucide-react";
import { useDownloads } from "./downloadsStore";

/** Estado de la descarga, visible desde cualquier vista (barra superior). */
export function DownloadIndicator() {
  const { active, result, error, cancel, dismiss } = useDownloads();
  if (active)
    return (
      <div className="dl-indicator" role="status" title={active.title || active.label}>
        <Download aria-hidden />
        <span className="dl-name">{active.title || active.label}</span>
        <span className="dl-num">
          {Math.round(active.percent)} %{active.count > 1 && ` · ${active.index} de ${active.count}`}
        </span>
        <button className="btn ghost icon" aria-label="Cancelar descarga" title="Cancelar descarga" onClick={cancel}>
          <X aria-hidden />
        </button>
      </div>
    );
  if (error)
    return (
      <div className="dl-indicator is-error" role="alert">
        <TriangleAlert aria-hidden />
        <span className="dl-name">{error}</span>
        <button className="btn ghost icon" aria-label="Cerrar aviso" onClick={dismiss}>
          <X aria-hidden />
        </button>
      </div>
    );
  if (result)
    return (
      <div className="dl-indicator is-done" role="status">
        <CircleCheck aria-hidden />
        <span className="dl-name">
          Descarga lista{result.failed.length > 0 && ` · Faltaron ${result.failed.length}: ${result.failed.join(", ")}`}
        </span>
        <button className="btn ghost icon" aria-label="Cerrar aviso" onClick={dismiss}>
          <X aria-hidden />
        </button>
      </div>
    );
  return null;
}
