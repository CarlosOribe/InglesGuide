import "../today/today.css";
import "./settings.css";
import { useEffect, useState } from "react";
import { getDb } from "../db";
import { getSetting, setSetting } from "../library/libraryRepo";
import { CAPTURE_PAUSE_KEY } from "../player/subtitles";
import { RotateCcw } from "lucide-react";
import { TONES, type Tone } from "../ui/activity";
import { DESIGNS, DEFAULT_COLORS, MOTIONS, PAPERS, SPINE_STYLES, WALLS, WOODS, resetColors, setDesign, setFurniture, setMotion, setPaper, setSpineStyle, setThickSpines, setToneColor, useAppearance } from "./appearance";
import { Bookend, Decor, useShelfLook } from "../today/ShelfDecor";

const SAMPLE: { tone: Tone; title: string; meta: string }[] = [
  { tone: "pdf", title: "Gramática", meta: "08:00" },
  { tone: "audio", title: "Podcast", meta: "09:30" },
  { tone: "anki", title: "Vocabulario", meta: "Anki" },
];

export function SettingsView() {
  const { design, spine, motion, colors, thick, paper, furniture } = useAppearance();
  const look = useShelfLook();
  const fail = (e: unknown) => console.error("No se pudo guardar la configuración", e);
  const [capturePause, setCapturePause] = useState(false);
  useEffect(() => {
    getSetting(getDb(), CAPTURE_PAUSE_KEY, false).then(setCapturePause).catch(fail);
  }, []);

  return (
    <div className="settings page">
      <header className="settings-head">
        <h1>Configuración</h1>
        <p className="muted">El aspecto de la app. Los cambios se aplican y se guardan al instante.</p>
      </header>

      <section aria-labelledby="design-title">
        <h2 id="design-title" className="section-title">Diseño</h2>
        <div className="design-options" role="radiogroup" aria-labelledby="design-title">
          {DESIGNS.map((d) => (
            <label key={d.id} className={`spine-option${design === d.id ? " is-on" : ""}`}>
              <input type="radio" name="design" value={d.id} checked={design === d.id} onChange={() => setDesign(getDb(), d.id).catch(fail)} />
              <DesignThumb id={d.id} />
              <span className="spine-option-label">{d.label}</span>
              <span className="muted spine-option-hint">{d.hint}</span>
            </label>
          ))}
        </div>
        <p className="muted settings-note">Cambia el aspecto de toda la app; las tareas, notas y botones siguen igual. Clásico, Curso en casete y El fichero tienen tema claro u oscuro (el botón de arriba); Tablero y Pizarra son oscuros. Las opciones de lomos y estante son del diseño Clásico.</p>
      </section>

      {design === "clasico" && (<>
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
        <label className="check settings-check">
          <input type="checkbox" checked={thick} onChange={(e) => setThickSpines(getDb(), e.target.checked).catch(fail)} />
          Grosor según el tamaño: un PDF largo o una lista de muchas pistas se ve más gordo
        </label>
      </section>

      <section aria-labelledby="furniture-title">
        <h2 id="furniture-title" className="section-title">Estante</h2>
        <ol className="shelf is-preview furniture-sample" data-spine={spine} {...look.attrs} aria-hidden>
          {look.bookends && <Bookend side="start" />}
          {SAMPLE.map((b, i) => (
            <li key={b.tone} className={`spine tone-${b.tone}`}>
              <div className="spine-face">
                <span className="spine-num">{i + 1}</span>
                <span className="spine-title">{b.title}</span>
                <span className="spine-meta">{b.meta}</span>
              </div>
            </li>
          ))}
          {look.bookends && <Bookend side="end" />}
          {look.decor && <Decor />}
        </ol>
        <div className="furniture-rows">
          <span className="muted">Mueble</span>
          <div className="segmented" role="radiogroup" aria-label="Mueble">
            {WOODS.map((w) => (
              <label key={w.id} className={furniture.wood === w.id ? "is-on" : ""}>
                <input type="radio" name="wood" value={w.id} checked={furniture.wood === w.id} onChange={() => setFurniture(getDb(), { wood: w.id }).catch(fail)} />
                {w.label}
              </label>
            ))}
          </div>
          <span className="muted">Pared</span>
          <div className="segmented" role="radiogroup" aria-label="Pared">
            {WALLS.map((w) => (
              <label key={w.id} className={furniture.wall === w.id ? "is-on" : ""}>
                <input type="radio" name="wall" value={w.id} checked={furniture.wall === w.id} onChange={() => setFurniture(getDb(), { wall: w.id }).catch(fail)} />
                {w.label}
              </label>
            ))}
          </div>
        </div>
        <label className="check settings-check">
          <input type="checkbox" checked={furniture.bookends} onChange={(e) => setFurniture(getDb(), { bookends: e.target.checked }).catch(fail)} />
          Sujetalibros a los costados
        </label>
        <label className="check settings-check">
          <input type="checkbox" checked={furniture.decor} onChange={(e) => setFurniture(getDb(), { decor: e.target.checked }).catch(fail)} />
          Adornos en el hueco libre (una planta, una taza, libros acostados)
        </label>
      </section>

      </>)}

      <section aria-labelledby="colors-title">
        <div className="colors-head">
          <h2 id="colors-title" className="section-title">Colores por actividad</h2>
          <button className="btn ghost sm" onClick={() => resetColors(getDb()).catch(fail)} disabled={!Object.keys(colors).length}>
            <RotateCcw aria-hidden /> Restablecer todos
          </button>
        </div>
        <ul className="tone-colors">
          {(Object.keys(TONES) as Tone[]).map((t) => {
            const { label, Icon } = TONES[t];
            const value = colors[t] ?? DEFAULT_COLORS[t];
            return (
              <li key={t} className={`tone-${t}`}>
                <input
                  type="color"
                  id={`color-${t}`}
                  value={value}
                  onChange={(e) => setToneColor(getDb(), t, e.target.value).catch(fail)}
                />
                <label htmlFor={`color-${t}`}>
                  <Icon aria-hidden /> {label}
                </label>
                <span className="tone-chip" aria-hidden>Aa</span>
                <code className="muted">{value}</code>
                <button className="btn ghost sm" onClick={() => setToneColor(getDb(), t, null).catch(fail)} disabled={!colors[t]} aria-label={`Restablecer el color de ${label}`}>
                  Restablecer
                </button>
              </li>
            );
          })}
        </ul>
        <p className="muted settings-note">El texto sobre cada lomo pasa solo a blanco o a azul oscuro para que siempre se lea.</p>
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

      <section aria-labelledby="paper-title">
        <h2 id="paper-title" className="section-title">Lector de PDF</h2>
        <div className="segmented" role="radiogroup" aria-labelledby="paper-title">
          {PAPERS.map((p) => (
            <label key={p.id} className={paper === p.id ? "is-on" : ""}>
              <input type="radio" name="paper" value={p.id} checked={paper === p.id} onChange={() => setPaper(getDb(), p.id).catch(fail)} />
              {p.label}
            </label>
          ))}
        </div>
        <p className="muted settings-note">«Sepia» da un tono cálido de papel; «Noche» oscurece la página para leer sin encandilarte. Tus subrayados conservan su color. También se cambia desde el lector.</p>
      </section>

      <section aria-labelledby="player-title">
        <h2 id="player-title" className="section-title">Reproductor</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={capturePause}
            onChange={(e) => {
              setCapturePause(e.target.checked);
              setSetting(getDb(), CAPTURE_PAUSE_KEY, e.target.checked).catch(fail);
            }}
          />
          Pausar al elegir una palabra del subtítulo (CC)
        </label>
        <p className="muted settings-note">Apagado, el audio sigue mientras completas la tarjeta para tus notas o Anki.</p>
      </section>
    </div>
  );
}

/** Miniatura fija de cada diseño (no depende del diseño activo). */
function DesignThumb({ id }: { id: string }) {
  if (id === "pizarra")
    return (
      <span className="design-thumb is-pizarra" aria-hidden>
        <b>Monday</b>
        <i className="is-now" />
        <i />
        <i />
      </span>
    );
  if (id === "fichero")
    return (
      <span className="design-thumb is-fichero" aria-hidden>
        <span className="thumb-rail" />
        <span className="thumb-cards">
          {(["pdf", "audio"] as const).map((t, i) => (
            <span key={t} className={i === 0 ? "is-now" : undefined}>
              <b style={{ background: `var(--c-${t})` }} />
              <i />
            </span>
          ))}
        </span>
      </span>
    );
  if (id === "casete")
    return (
      <span className="design-thumb is-casete" aria-hidden>
        <span className="thumb-stripes">
          {["pdf", "anki", "libre", "audio", "video"].map((t) => (
            <i key={t} style={{ background: `var(--c-${t})` }} />
          ))}
        </span>
        <span className="thumb-sides">
          {["A", "B"].map((side) => (
            <span key={side}>
              <b>Lado {side}</b>
              <i />
              <i />
            </span>
          ))}
        </span>
      </span>
    );
  if (id === "salidas")
    return (
      <span className="design-thumb is-salidas" aria-hidden>
        {[["08:00", "pdf", "on"], ["09:30", "audio", ""], ["10:00", "anki", ""]].map(([t, tone, on]) => (
          <i key={t} className={on ? "is-on" : ""}>
            <b>{t}</b>
            <span style={{ background: `var(--c-${tone})` }} />
          </i>
        ))}
      </span>
    );
  return (
    <span className="design-thumb is-clasico" aria-hidden>
      {["pdf", "audio", "anki", "video"].map((t) => (
        <i key={t} style={{ background: `var(--c-${t})` }} />
      ))}
    </span>
  );
}
