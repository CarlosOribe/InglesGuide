// Vista previa en navegador (solo `pnpm dev`, fuera de Tauri): SQLite en memoria con datos de
// ejemplo SINTÉTICOS y comandos de Tauri simulados. Nunca entra al build de producción.
import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { mockIPC } from "@tauri-apps/api/mocks";
import { PRAGMAS, type Db } from "../db/db";
import { migrate } from "../db/migrate";
import { MIGRATIONS } from "../db/schema";
import { importScan, listCollections, listMedia, rebuildFolderCollections, setProgress, setSetting } from "../library/libraryRepo";
import type { ScannedFile } from "../lib/tauriCommands";
import { localDate } from "../routine/dates";
import { createTemplate, entriesFor, materializeDay, setCompleted } from "../routine/routineRepo";
import { recordSession } from "../timer/sessionsRepo";
import { createAnnotation } from "../pdf/annotationsRepo";
import { noteKeyFor, saveNote } from "../notes/notesRepo";
import { useNav, type View } from "../nav/navStore";
import pdfUrl from "./demo/sample.pdf?url";
import mp3Url from "./demo/sample.mp3?url";
import webmUrl from "./demo/sample.webm?url";

const ROOT = "/home/usuario/Inglés";

const f = (path: string, kind: ScannedFile["kind"]): ScannedFile => {
  const i = path.lastIndexOf("/");
  return { path, folder: path.slice(0, i), name: path.slice(i + 1), kind };
};

const FILES: ScannedFile[] = [
  f(`${ROOT}/Libros/English Grammar in Use.pdf`, "pdf"),
  f(`${ROOT}/Libros/Oxford Word Skills Intermediate.pdf`, "pdf"),
  f(`${ROOT}/Libros/Phrasal Verbs in Use.pdf`, "pdf"),
  f(`${ROOT}/Lecturas graduadas/The Canterville Ghost.pdf`, "pdf"),
  ...Array.from({ length: 12 }, (_, i) => f(`${ROOT}/Podcasts/6 Minute English/ep${i + 1}.mp3`, "audio_local")),
  ...Array.from({ length: 6 }, (_, i) => f(`${ROOT}/Series/Friends T1/Friends S01E0${i + 1}.mkv`, "video_local")),
  ...Array.from({ length: 5 }, (_, i) => f(`${ROOT}/Audiolibros/Canterville/Capítulo ${i + 1}.mp3`, "audio_local")),
];

function sqlJsDb(raw: import("sql.js").Database): Db {
  const bind = (params: unknown[] = []) => params.map((p) => (p === undefined ? null : p)) as import("sql.js").BindParams;
  return {
    async select<T>(sql: string, params?: unknown[]) {
      const stmt = raw.prepare(sql);
      stmt.bind(bind(params));
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
    async execute(sql: string, params?: unknown[]) {
      raw.run(sql, bind(params));
      const rowsAffected = raw.getRowsModified();
      const lastInsertId = Number(raw.exec("SELECT last_insert_rowid()")[0]?.values[0][0] ?? 0);
      return { rowsAffected, lastInsertId };
    },
  };
}

const DEMO_SUBS = `WEBVTT

00:00:00.500 --> 00:00:02.400
There's nothing to tell! He's just some guy I work with!

00:00:02.400 --> 00:00:04.600
C'mon, you're going out with the guy!

00:00:04.600 --> 00:00:06.800
There's gotta be something wrong with him!

00:00:06.800 --> 00:00:09.000
So does he have a hump? A hump and a hairpiece?

00:00:09.000 --> 00:00:11.500
Wait, does he eat chalk?`;

function mockTauri(missing: Set<string>) {
  mockIPC((cmd, args) => {
    const a = args as Record<string, unknown>;
    if (cmd === "scan_folder") return [];
    if (cmd === "paths_exist") return (a.paths as string[]).map((p) => !missing.has(p));
    if (cmd === "allow_asset_path") return null;
    if (cmd === "plugin:dialog|open") return null;
    if (cmd === "yt_probe") return { id: "PLdemo", title: "Learn English with Friends · Lista", playlist: true, entries: [{ id: "aaaaaaaaaaa", title: "Episodio 1" }, { id: "bbbbbbbbbbb", title: "Episodio 2" }], approxBytes: null };
    if (cmd === "yt_download_root") return "/home/demo/Vídeos/InglesGuide";
    if (cmd === "yt_fetch_subs") return false;
    if (cmd === "subs_model_ready") return false;
    if (cmd === "cover_art") return null;
    if (cmd === "media_extent") return String(a.path).endsWith(".pdf") ? 320 : 1500;
    if (cmd === "has_subtitles") return (a.paths as string[]).map((p) => p.includes("Friends"));
    if (cmd === "anki_decks") return ["Inglés", "Inglés::Phrasal verbs"];
    if (cmd === "subs_generate" || cmd === "subs_cancel") return null;
    if (cmd === "find_subtitles") return String(a.mediaPath).includes("Friends") ? DEMO_SUBS : null;
    return null;
  });
  const internals = (window as unknown as { __TAURI_INTERNALS__: { convertFileSrc: (p: string) => string } }).__TAURI_INTERNALS__;
  internals.convertFileSrc = (p: string) => (p.endsWith(".pdf") ? pdfUrl : p.endsWith(".mp3") ? mp3Url : webmUrl);
}

async function seed(db: Db) {
  await importScan(db, FILES);
  await rebuildFolderCollections(db);
  await setSetting(db, "watched_folders", [`${ROOT}/Libros`, `${ROOT}/Lecturas graduadas`, `${ROOT}/Podcasts`, `${ROOT}/Series`, `${ROOT}/Audiolibros`]);

  const media = await listMedia(db);
  const id = (title: string) => media.find((m) => m.title === title)!.id;
  const cols = await listCollections(db);
  const col = (name: string) => cols.find((c) => c.name === name)!.id;

  await setProgress(db, id("English Grammar in Use"), 29, 120);
  await setProgress(db, id("Oxford Word Skills Intermediate"), 64, 200);
  for (const n of [1, 2, 3]) await setProgress(db, id(`ep${n}`), 360, 360);
  // Fase 2: respuestas escritas y un resaltado en la página 1 del libro, y notas con marcas.
  const grammar = id("English Grammar in Use");
  const answer = (x: number, y: number, text: string) =>
    createAnnotation(db, { media_id: grammar, page: 1, kind: "text", rects: [[x, y, 0.2, 0.019]], text, color: "ink" });
  await answer(0.143, 0.257, "has been raining");
  await answer(0.137, 0.291, "have been studying");
  await answer(0.27, 0.325, "has been working");
  await createAnnotation(db, { media_id: grammar, page: 1, kind: "highlight", rects: [[0.1, 0.228, 0.5, 0.022]], text: null, color: "yellow" });
  await saveNote(db, noteKeyFor(id("ep4")), "Tema: inventos que cambiaron el mundo\n[01:10] come up with = idear, ocurrírsele algo\n[03:14] it dawned on me = me di cuenta de pronto\nRepasar la pronunciación de «thorough».");
  await saveNote(db, noteKeyFor(grammar), "Unit 14 — present perfect continuous\n[p. 1] ejercicio 14.1: acción que empezó en el pasado y sigue.");
  await saveNote(db, "general", "Palabras para Anki: come up with, thorough, dawn on.");
  await setProgress(db, id("ep4"), 194, 362);
  for (const n of [1, 2]) await setProgress(db, id(`Friends S01E0${n}`), 1320, 1320);
  await db.execute("UPDATE media_items SET is_missing = 1 WHERE title = 'The Canterville Ghost'");

  await createTemplate(
    db,
    "Rutina principal",
    `## Lun–Dom
- [ ] 08:00 Gramática · Unidad 14 @pdf:${id("English Grammar in Use")}#last
- [ ] 09:30 6 Minute English @playlist:${col("6 Minute English")}
- [ ] 10:00 Repaso de phrasal verbs @anki:"Inglés::Phrasal verbs"
- [ ] Leer 10 min @libre
## Lun–Vie
- [ ] 18:00 Friends sin subtítulos @playlist:${col("Friends T1")}
## Sáb–Dom
- [ ] 11:00 The Canterville Ghost @pdf:${id("The Canterville Ghost")}#last
`,
  );
  await createTemplate(db, "Semana corta", `## Lun–Vie\n- [ ] 08:30 Vocabulario @pdf:${id("Oxford Word Skills Intermediate")}#last\n- [ ] 6 Minute English @playlist:${col("6 Minute English")}\n`);

  const today = localDate();
  await materializeDay(db, today);
  const leer = (await entriesFor(db, today)).find((e) => e.title === "Leer 10 min")!;
  await setCompleted(db, leer.id, true);
  await recordSession(db, { entryId: leer.id, activity: "custom", startedAt: `${today}T07:30:00`, seconds: 660 });
  const gram = (await entriesFor(db, today)).find((e) => e.title.startsWith("Gramática"))!;
  await recordSession(db, { entryId: gram.id, activity: "pdf", startedAt: `${today}T08:02:00`, seconds: 1500 });

  // Siete semanas de historia, para el mapa de Progreso (patrón fijo, sin azar).
  for (let back = 7; back <= 50; back++) {
    const d = new Date();
    d.setDate(d.getDate() - back);
    const date = localDate(d);
    const done = [5, 4, 5, 2, 5, 0, 3, 5, 4, 1][back % 10];
    if (back % 13 === 0) continue; // un día sin abrir
    for (let i = 0; i < 5; i++) {
      await db.execute("INSERT INTO daily_entries (date, source, title, completed) VALUES (?, 'quick', ?, ?)", [date, `Tarea ${i + 1}`, i < done ? 1 : 0]);
    }
    if (done) await recordSession(db, { entryId: null, activity: (["pdf", "audio", "video", "anki"] as const)[back % 4], startedAt: `${date}T10:00:00`, seconds: done * 420 });
  }

  // Días anteriores de la semana, para la vista semanal.
  for (let back = 1; back <= 6; back++) {
    const d = new Date();
    d.setDate(d.getDate() - back);
    const date = localDate(d);
    const done = [4, 5, 2, 5, 3, 0][back - 1];
    for (let i = 0; i < 5; i++) {
      await db.execute("INSERT INTO daily_entries (date, source, title, completed) VALUES (?, 'quick', ?, ?)", [date, `Tarea ${i + 1}`, i < done ? 1 : 0]);
    }
  }
}

/** Vista inicial desde la URL, p. ej. #{"name":"routine"}: permite capturar cada pantalla. */
function initialView() {
  try {
    if (location.hash.length > 1) useNav.setState({ view: JSON.parse(decodeURIComponent(location.hash.slice(1))) as View });
  } catch {
    /* hash no válido: se queda en Hoy */
  }
}

export async function startPreview(): Promise<Db> {
  initialView();
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const db = sqlJsDb(new SQL.Database());
  for (const p of PRAGMAS) await db.execute(p);
  await migrate(db, MIGRATIONS);
  mockTauri(new Set(FILES.filter((x) => x.name === "The Canterville Ghost.pdf").map((x) => x.path)));
  await seed(db);
  // ?spine=clasico&colors={"pdf":"#e0f0a0"} captura las pantallas con otra configuración.
  const params = new URLSearchParams(location.search);
  if (params.get("spine")) await setSetting(db, "spine_style", params.get("spine"));
  if (params.get("design")) await setSetting(db, "design", params.get("design"));
  if (params.get("theme")) await setSetting(db, "theme", params.get("theme"));
  if (params.get("colors")) await setSetting(db, "tone_colors", JSON.parse(params.get("colors")!));
  return db;
}
