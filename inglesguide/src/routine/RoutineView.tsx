import "./routine.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Save, TriangleAlert } from "lucide-react";
import { getDb } from "../db";
import { TONES, toneOfLink, listTones, type Tone } from "../ui/activity";
import { listCollections, listMedia, type Collection, type MediaItem } from "../library/libraryRepo";
import { DAY_LABELS, localDate } from "./dates";
import { parseRoutine } from "./parseRoutine";
import { activateTemplate, createTemplate, listTemplates, saveTemplate, type RoutineTemplate } from "./routineRepo";
import { suggestLinks, type LinkSuggestion } from "./suggestLinks";
import { continueList } from "./listContinuation";
import { ankiDecks } from "../lib/tauriCommands";

const PLACEHOLDER = `## Lun–Vie
- [ ] 09:30 Gramática Unidad 14 @pdf:12#last
## Sáb
- [ ] Podcast @playlist:3
## Lun–Dom
- [ ] Leer 10 min @libre`;

async function loadTemplates(): Promise<RoutineTemplate[]> {
  const db = getDb();
  if ((await listTemplates(db)).length === 0) {
    // En StrictMode el efecto corre dos veces: la segunda creación choca con UNIQUE(name) y se ignora.
    await createTemplate(db, "Rutina Principal").catch(() => {});
  }
  return listTemplates(db);
}

export function RoutineView() {
  const [templates, setTemplates] = useState<RoutineTemplate[]>([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [newName, setNewName] = useState("");
  const [catalog, setCatalog] = useState<{ media: MediaItem[]; collections: Collection[] }>({ media: [], collections: [] });
  const [suggestions, setSuggestions] = useState<LinkSuggestion[]>([]);
  const [highlight, setHighlight] = useState(0);
  const [listToneMap, setListToneMap] = useState<Map<string, Tone>>(new Map());
  const [ankiHint, setAnkiHint] = useState(false);
  const decksRef = useRef<string[]>([]);
  const fetchingDecks = useRef(false);
  const editor = useRef<HTMLTextAreaElement>(null);

  const active = templates.find((t) => t.is_active);
  // Último texto y perfil, para guardar cambios pendientes al salir de la vista.
  const dirty = useRef(false);
  const latest = useRef({ text, id: active?.id });
  latest.current = { text, id: active?.id };

  useEffect(
    () => () => {
      const { text, id } = latest.current;
      if (dirty.current && id !== undefined) saveTemplate(getDb(), id, text, localDate()).catch(console.error);
    },
    [],
  );

  async function reload() {
    const ts = await loadTemplates();
    setTemplates(ts);
    setText(ts.find((t) => t.is_active)?.markdown ?? "");
  }

  useEffect(() => {
    reload();
    Promise.all([listMedia(getDb()), listCollections(getDb())]).then(([media, collections]) => setCatalog({ media, collections }));
    listTones(getDb()).then(setListToneMap);
  }, []);

  const isAnkiWord = (w: string) => /^@(a|an|ank|anki)(:.*)?$/i.test(w);

  /** Pide los mazos a Anki cada vez que se empieza un enlace: Anki puede abrirse después de entrar aquí. */
  function refreshDecks() {
    if (fetchingDecks.current) return;
    fetchingDecks.current = true;
    ankiDecks()
      .then((d) => (Array.isArray(d) ? d : []))
      .catch(() => [] as string[])
      .then((d) => {
        fetchingDecks.current = false;
        decksRef.current = d;
        const el = editor.current;
        if (!el) return;
        const w = wordAtCaret(el);
        setAnkiHint(isAnkiWord(w) && d.length === 0);
        if (w.startsWith("@")) setSuggestions(suggestLinks(w, catalog.media, catalog.collections, d));
      });
  }

  async function save() {
    if (!active) return;
    dirty.current = false;
    const result = await saveTemplate(getDb(), active.id, text, localDate());
    setStatus(result.errors.length ? "Guardado, con errores para revisar" : "Guardado");
    setTemplates(await listTemplates(getDb()));
  }

  async function choose(id: number) {
    if (dirty.current) await save();
    await activateTemplate(getDb(), id, localDate());
    setStatus("");
    await reload();
  }

  async function create(ev: React.FormEvent) {
    ev.preventDefault();
    const name = newName.trim();
    if (!name) return;
    try {
      const id = await createTemplate(getDb(), name);
      setNewName("");
      await choose(id);
    } catch {
      setStatus(`Ya existe un perfil llamado "${name}"`);
    }
  }

  // La vista semanal y los errores se calculan en vivo mientras escribes.
  const parsed = useMemo(() => parseRoutine(text), [text]);
  const byDay = useMemo(() => DAY_LABELS.map((_, d) => parsed.blocks.filter((b) => b.dayOfWeek === d)), [parsed]);

  function goToLine(line: number) {
    const el = editor.current;
    if (!el) return;
    const start = el.value.split("\n").slice(0, line - 1).join("\n").length + (line > 1 ? 1 : 0);
    const end = el.value.indexOf("\n", start);
    el.focus();
    el.setSelectionRange(start, end === -1 ? el.value.length : end);
  }

  // El enlace bajo el cursor; un nombre entre comillas todavía abiertas puede tener espacios (@seccion:pdfs:"gimnasia gra).
  const wordAtCaret = (el: HTMLTextAreaElement) => /@(?:[^\s"]|"[^"]*")*(?:"[^"]*)?$/.exec(el.value.slice(0, el.selectionStart))?.[0] ?? "";

  function onChange(ev: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(ev.target.value);
    dirty.current = true;
    setStatus("");
    const word = wordAtCaret(ev.target);
    setSuggestions(suggestLinks(word, catalog.media, catalog.collections, decksRef.current));
    setAnkiHint(isAnkiWord(word) && decksRef.current.length === 0);
    if (word.startsWith("@")) refreshDecks();
    setHighlight(0);
  }

  function insert(s: LinkSuggestion) {
    const el = editor.current!;
    const word = wordAtCaret(el);
    const caret = el.selectionStart;
    const next = el.value.slice(0, caret - word.length) + s.insert + " " + el.value.slice(caret);
    setText(next);
    dirty.current = true;
    setSuggestions([]);
    setAnkiHint(false);
    requestAnimationFrame(() => {
      const pos = caret - word.length + s.insert.length + 1;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  /** Enter dentro de una lista: sigue con "- [ ] " (o sale si la línea quedó vacía), como en Obsidian. */
  function continueOnEnter(ev: React.KeyboardEvent<HTMLTextAreaElement>) {
    const el = ev.currentTarget;
    const edit = continueList(el.value, el.selectionStart);
    if (!edit) return;
    ev.preventDefault();
    el.setSelectionRange(edit.from, edit.to);
    // insertText deja la edición en la pila de deshacer nativa (Ctrl+Z) y dispara onChange.
    const native = edit.insert ? document.execCommand?.("insertText", false, edit.insert) : document.execCommand?.("delete");
    if (!native) {
      const next = el.value.slice(0, edit.from) + edit.insert + el.value.slice(edit.to);
      el.value = next;
      setText(next);
      dirty.current = true;
      setStatus("");
    }
    el.setSelectionRange(edit.caret, edit.caret);
  }

  function onKeyDown(ev: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "s") {
      ev.preventDefault();
      save();
      return;
    }
    if (!suggestions.length) {
      if (ev.key === "Enter" && !ev.shiftKey && !ev.ctrlKey && !ev.altKey && !ev.metaKey) continueOnEnter(ev);
      return;
    }
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      const d = ev.key === "ArrowDown" ? 1 : -1;
      setHighlight((h) => (h + d + suggestions.length) % suggestions.length);
    } else if (ev.key === "Enter" || ev.key === "Tab") {
      ev.preventDefault();
      insert(suggestions[highlight]);
    } else if (ev.key === "Escape") {
      setSuggestions([]);
    }
  }

  return (
    <div className="routine page">
      <section className="routine-editor" aria-labelledby="routine-title">
        <header className="routine-head">
          <h1 id="routine-title">Rutina</h1>
          <div className="profiles">
            <label className="field">
              Perfil
              <select className="select" value={active?.id ?? ""} onChange={(e) => choose(Number(e.target.value))}>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <form className="new-profile" onSubmit={create}>
              <input className="input" aria-label="Nombre del nuevo perfil" placeholder="Nuevo perfil" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <button type="submit" className="btn">
                <Plus aria-hidden /> Crear perfil
              </button>
            </form>
          </div>
        </header>

        <label className="field" htmlFor="routine-editor">
          Rutina (Markdown)
        </label>
        <div className="editor-wrap">
          <textarea
            id="routine-editor"
            className="textarea editor"
            ref={editor}
            spellCheck={false}
            placeholder={PLACEHOLDER}
            value={text}
            onChange={onChange}
            onKeyDown={onKeyDown}
            onBlur={() => setTimeout(() => setSuggestions([]), 150)}
            aria-controls="link-suggestions"
            aria-autocomplete="list"
            aria-describedby="routine-errors"
          />
          {ankiHint && <p className="suggest-hint muted">Abre Anki para ver tus mazos aquí.</p>}
          {suggestions.length > 0 && (
            <ul id="link-suggestions" role="listbox" className="suggestions" aria-label="Enlaces sugeridos">
              {suggestions.map((s, i) => (
                <li key={s.insert} role="option" aria-selected={i === highlight} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(s)}>
                  <span>{s.label}</span> <code>{s.insert}</code>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="save-row">
          <button className="btn primary" onClick={save}>
            <Save aria-hidden /> Guardar
          </button>
          <kbd>Ctrl+S</kbd>
          <span role="status" className="muted">
            {status}
          </span>
        </div>

        <div id="routine-errors">
          {parsed.errors.length > 0 && (
            <ul className="errors" aria-label="Errores">
              {parsed.errors.map((e) => (
                <li key={e.line + e.message}>
                  <TriangleAlert aria-hidden />
                  <button className="link-btn" onClick={() => goToLine(e.line)}>
                    Línea {e.line}
                  </button>
                  <span>{e.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <details className="syntax">
          <summary>Cómo se escribe</summary>
          <dl>
            <dt><code>## Lun–Vie</code></dt>
            <dd>Días de las tareas que siguen: un día, un rango, una lista con comas o <code>Lun–Dom</code>.</dd>
            <dt><code>- [ ] 09:30 Título @enlace</code></dt>
            <dd>Una tarea: hora opcional, título y un enlace opcional al final.</dd>
            <dt><code>@seccion:pdfs</code> · <code>@seccion:videos</code></dt>
            <dd>Abre esa sección de la Biblioteca, para elegir ahí qué leer, ver o escuchar.</dd>
            <dt><code>@seccion:pdfs:"Nombre del libro"</code></dt>
            <dd>Un PDF por su nombre: se abre en la última página que leíste. Si cambias el nombre del archivo, la tarea avisa y te lleva a la sección.</dd>
            <dt><code>@seccion:videos:"Nombre"</code></dt>
            <dd>Un audio o video (también de YouTube) por su nombre: sigue desde donde lo dejaste.</dd>
            <dt><code>@pdf:12#last</code> · <code>@pdf:12#p29</code></dt>
            <dd>Un PDF por su número, en la última página leída o en una página fija (<code>#p29</code>).</dd>
            <dt><code>@audio:5</code> · <code>@video:4</code> · <code>@playlist:3</code></dt>
            <dd>Un archivo por su número, o una lista o carpeta entera (sigue con lo que no terminaste).</dd>
            <dt><code>@anki:"Mazo"</code></dt>
            <dd>Abre ese mazo en Anki. Con Anki abierto, tus mazos aparecen en las sugerencias.</dd>
            <dt><code>@libre</code></dt>
            <dd>Una tarea sin recurso; también vale no poner enlace.</dd>
            <dt>Autocompletado</dt>
            <dd>
              Escribe <code>@</code> y elige de la lista, o ve por pasos: <code>@seccion:</code> → <code>pdfs</code> o <code>videos</code> → <code>:</code> y
              las primeras letras del nombre. Enter o clic completa el enlace; ↑ ↓ para moverte y Esc para cerrar.
            </dd>
          </dl>
        </details>
      </section>

      <section className="routine-week" aria-labelledby="week-preview-title">
        <h2 id="week-preview-title">Así queda tu semana</h2>
        <p className="muted">{parsed.blocks.length} tareas en total · se actualiza mientras escribes.</p>
        <ol className="week-stacks">
          {byDay.map((blocks, d) => (
            <li key={d}>
              <h3>
                {DAY_LABELS[d]} <span className="muted">{blocks.length}</span>
              </h3>
              <ul className="stack">
                {blocks.map((b) => {
                  const tone = toneOfLink(b.link?.kind ?? null, b.link?.target ?? null, listToneMap);
                  return (
                    <li key={b.blockKey} className={`book tone-${tone}`} title={`${b.time ? b.time + " · " : ""}${b.title} · ${TONES[tone].label}`}>
                      {b.time && <span className="book-time">{b.time}</span>}
                      <span className="book-title">{b.title}</span>
                    </li>
                  );
                })}
                {blocks.length === 0 && <li className="stack-empty">Libre</li>}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
