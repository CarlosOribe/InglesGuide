import { useEffect, useRef, useState } from "react";
import { getDb } from "../db";
import { listCollections, listMedia, type Collection, type MediaItem } from "../library/libraryRepo";
import { localDate } from "./dates";
import type { ParseResult } from "./parseRoutine";
import { activateTemplate, createTemplate, listTemplates, saveTemplate, type RoutineTemplate } from "./routineRepo";
import { suggestLinks, type LinkSuggestion } from "./suggestLinks";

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
  const [errors, setErrors] = useState<ParseResult["errors"]>([]);
  const [status, setStatus] = useState("");
  const [newName, setNewName] = useState("");
  const [catalog, setCatalog] = useState<{ media: MediaItem[]; collections: Collection[] }>({ media: [], collections: [] });
  const [suggestions, setSuggestions] = useState<LinkSuggestion[]>([]);
  const [highlight, setHighlight] = useState(0);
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
  }, []);

  async function save() {
    if (!active) return;
    dirty.current = false;
    const result = await saveTemplate(getDb(), active.id, text, localDate());
    setErrors(result.errors);
    setStatus(`Guardado · ${result.blocks.length} tareas en la semana`);
    setTemplates(await listTemplates(getDb()));
  }

  async function choose(id: number) {
    if (dirty.current) await save();
    await activateTemplate(getDb(), id, localDate());
    setErrors([]);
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

  const wordAtCaret = (el: HTMLTextAreaElement) => /@\S*$/.exec(el.value.slice(0, el.selectionStart))?.[0] ?? "";

  function onChange(ev: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(ev.target.value);
    dirty.current = true;
    setStatus("");
    setSuggestions(suggestLinks(wordAtCaret(ev.target), catalog.media, catalog.collections));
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
    requestAnimationFrame(() => {
      const pos = caret - word.length + s.insert.length + 1;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  }

  function onKeyDown(ev: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "s") {
      ev.preventDefault();
      save();
      return;
    }
    if (!suggestions.length) return;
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
    <section className="routine">
      <div className="profiles">
        <label>
          Perfil{" "}
          <select value={active?.id ?? ""} onChange={(e) => choose(Number(e.target.value))}>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <form onSubmit={create}>
          <input aria-label="Nombre del nuevo perfil" placeholder="Nuevo perfil" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button type="submit">Crear perfil</button>
        </form>
      </div>

      <label htmlFor="routine-editor">Rutina (Markdown)</label>
      <textarea
        id="routine-editor"
        ref={editor}
        rows={20}
        spellCheck={false}
        placeholder={PLACEHOLDER}
        value={text}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setSuggestions([]), 150)}
        aria-controls="link-suggestions"
        aria-autocomplete="list"
      />
      {suggestions.length > 0 && (
        <ul id="link-suggestions" role="listbox" className="suggestions">
          {suggestions.map((s, i) => (
            <li key={s.insert} role="option" aria-selected={i === highlight} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(s)}>
              {s.label} <small>{s.insert}</small>
            </li>
          ))}
        </ul>
      )}

      <div>
        <button onClick={save}>Guardar</button> <small>Ctrl+S</small> <span role="status">{status}</span>
      </div>
      {errors.length > 0 && (
        <ul className="errors">
          {errors.map((e) => (
            <li key={e.line + e.message}>
              Línea {e.line}: {e.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
