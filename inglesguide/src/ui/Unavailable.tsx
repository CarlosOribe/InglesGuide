import { CircleSlash } from "lucide-react";
import { useNav } from "../nav/navStore";

export function Unavailable({ reason }: { reason: string }) {
  return (
    <section className="page narrow">
      <div className="notice" role="alert">
        <CircleSlash aria-hidden />
        <h2>No se puede abrir</h2>
        <p>{reason}</p>
        <div className="actions">
          <button className="btn primary" onClick={() => useNav.getState().go({ name: "today" })}>
            Volver a Hoy
          </button>
        </div>
      </div>
    </section>
  );
}
