import "../today/today.css";
import "./settings.css";
import { getDb } from "../db";
import type { Tone } from "../ui/activity";
import { MOTIONS, SPINE_STYLES, setMotion, setSpineStyle, useAppearance } from "./appearance";

const SAMPLE: { tone: Tone; title: string; meta: string }[] = [
  { tone: "pdf", title: "Gramática", meta: "08:00" },
  { tone: "audio", title: "Podcast", meta: "09:30" },
  { tone: "anki", title: "Vocabulario", meta: "Anki" },
];

export function SettingsView() {
  const { spine, motion } = useAppearance();
  const fail = (e: unknown) => console.error("No se pudo guardar la configuración", e);

  return (
    <div className="settings page">
      <header className="settings-head">
        <h1>Configuración</h1>
        <p className="muted">El aspecto de la app. Los cambios se aplican y se guardan al instante.</p>
      </header>

      <section aria-labelledby="spines-title">
        <h2 id="spines-title" className="section-title">Lomos</h2>
        <div className="spine-options" role="radiogroup" aria-labelledby="spines-title">
          {SPINE_STYLES.map((s) => (
            <label key={s.id} className={`spine-option${spine === s.id ? " is-on" : ""}`}>
              <input type="radio" name="spine" value={s.id} checked={spine === s.id} onChange={() => setSpineStyle(getDb(), s.id).catch(fail)} />
              <ol className="shelf is-preview spine-sample" data-spine={s.id} aria-hidden>
                {SAMPLE.map((b, i) => (
                  <li key={b.tone} className={`spine tone-${b.tone}`}>
                    <div className="spine-face">
                      <span className="spine-num">{i + 1}</span>
                      <span className="spine-title">{b.title}</span>
                      <span className="spine-meta">{b.meta}</span>
                    </div>
                  </li>
                ))}
              </ol>
              <span className="spine-option-label">{s.label}</span>
              <span className="muted spine-option-hint">{s.hint}</span>
            </label>
          ))}
        </div>
      </section>

      <section aria-labelledby="motion-title">
        <h2 id="motion-title" className="section-title">Animaciones</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="motion-title">
          {MOTIONS.map((m) => (
            <label key={m.id} className={motion === m.id ? "is-on" : ""}>
              <input type="radio" name="motion" value={m.id} checked={motion === m.id} onChange={() => setMotion(getDb(), m.id).catch(fail)} />
              {m.label}
            </label>
          ))}
        </div>
        <p className="muted settings-note">«Reducidas» quita el lomo que sube al pasar el mouse, la tapa que sale del estante y las transiciones.</p>
      </section>
    </div>
  );
}
