export type LinkKind = "anki" | "pdf" | "video" | "audio" | "playlist" | "seccion" | "libre";

export interface StudyLink {
  kind: LinkKind;
  target: string | null;
  anchor: string | null;
}

export interface ParsedBlock {
  dayOfWeek: number;
  time: string | null;
  title: string;
  link: StudyLink | null;
  blockKey: string;
  position: number;
}

export interface ParseResult {
  blocks: ParsedBlock[];
  errors: { line: number; message: string }[];
}

const KINDS: LinkKind[] = ["anki", "pdf", "video", "audio", "playlist", "seccion", "libre"];
const DAY_NAMES = [
  ["lun", "lunes"],
  ["mar", "martes"],
  ["mie", "miercoles"],
  ["jue", "jueves"],
  ["vie", "viernes"],
  ["sab", "sabado"],
  ["dom", "domingo"],
];

// @tipo:destino#ancla, o @seccion:pdfs:"Nombre" (un recurso de esa sección por su título).
const LINK_RE = /^@(\w+)(?::(?:"([^"]+)"|([^\s#"]+)))?(?::"([^"]+)")?(?:#(\S+))?$/;
// El enlace es el último token de la línea; admite target entre comillas con espacios.
const TRAILING_LINK_RE = /(?:^|\s)(@\w+(?::(?:"[^"]*"|[^\s#"]+))?(?::"[^"]*")?(?:#\S+)?)\s*$/;
const TASK_RE = /^\s*-\s*\[[ xX]\]\s+(.*)$/;
const TIME_RE = /^(\d{1,2}):(\d{2})\s+(.*)$/;
const HEADER_RE = /^\s*##\s+(.*?)\s*$/;

const MISSING_TARGET: Partial<Record<LinkKind, string>> = {
  anki: 'Falta el mazo: @anki:"Nombre del mazo"',
  pdf: "Falta el recurso: @pdf:<número>",
  video: "Falta el recurso: @video:<número>",
  audio: "Falta el recurso: @audio:<número>",
  playlist: "Falta la lista: @playlist:<número>",
  seccion: 'Falta la sección: @seccion:pdfs, @seccion:videos o @seccion:pdfs:"Nombre del libro"',
};

/** Mensaje para un enlace inválido: si solo le falta el destino, dice cuál. */
function linkError(token: string): string {
  const bare = /^@(\w+)$/.exec(token);
  return (bare && MISSING_TARGET[bare[1] as LinkKind]) || `Enlace no reconocido: ${token}`;
}

export function parseLink(token: string): StudyLink | null {
  const m = LINK_RE.exec(token.trim());
  if (!m || !KINDS.includes(m[1] as LinkKind)) return null;
  const kind = m[1] as LinkKind;
  const target = m[2] ?? m[3] ?? null;
  if ((kind === "libre") !== (target === null)) return null;
  // En una sección, el ancla es el nombre del recurso; sin nombre, lleva a la sección.
  if (kind === "seccion") return target === "pdfs" || target === "videos" ? (m[5] ? null : { kind, target, anchor: m[4] ?? null }) : null;
  if (m[4]) return null;
  return { kind, target, anchor: m[5] ?? null };
}

const dayIndex = (label: string) => {
  const key = label.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  return DAY_NAMES.findIndex((names) => names.includes(key));
};

/** "Lun", "Lun–Vie", "Lun, Mié, Vie" o combinaciones; cualquier otra cosa es null (nunca adivina un día). */
function parseDays(header: string): number[] | null {
  const days = new Set<number>();
  for (const item of header.split(",")) {
    const parts = item.split(/\s*[–—-]\s*/);
    if (parts.length > 2) return null;
    const [from, to] = [dayIndex(parts[0]), dayIndex(parts[parts.length - 1])];
    if (from < 0 || to < 0 || to < from) return null;
    for (let d = from; d <= to; d++) days.add(d);
  }
  return [...days].sort();
}

export function parseRoutine(markdown: string): ParseResult {
  const blocks: ParsedBlock[] = [];
  const errors: ParseResult["errors"] = [];
  const seen = new Map<string, number>();
  let days: number[] | null = null;

  markdown.split("\n").forEach((raw, i) => {
    const line = i + 1;
    const header = HEADER_RE.exec(raw);
    if (header) {
      days = parseDays(header[1]);
      if (!days) errors.push({ line, message: `Encabezado de días no válido: "${header[1]}" (usa Lun, Lun–Vie, Lun–Dom…)` });
      return;
    }
    const task = TASK_RE.exec(raw);
    if (!task) return;
    if (!days) {
      errors.push({ line, message: "Tarea sin un encabezado de días válido encima (## Lun, ## Lun–Vie…)" });
      return;
    }

    let rest = task[1].trim();
    let time: string | null = null;
    const t = TIME_RE.exec(rest);
    if (t && Number(t[1]) < 24 && Number(t[2]) < 60) {
      time = `${t[1].padStart(2, "0")}:${t[2]}`;
      rest = t[3].trim();
    }

    let link: StudyLink | null = null;
    const l = TRAILING_LINK_RE.exec(rest);
    if (l) {
      link = parseLink(l[1]);
      if (link) rest = rest.slice(0, l.index).trim();
      else errors.push({ line, message: linkError(l[1]) });
    }
    if (!rest) {
      errors.push({ line, message: "La tarea no tiene título" });
      return;
    }

    for (const dayOfWeek of days) {
      const base = [dayOfWeek, time ?? "", rest, link ? `${link.kind}:${link.target ?? ""}#${link.anchor ?? ""}` : ""].join("|");
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      blocks.push({ dayOfWeek, time, title: rest, link, blockKey: n === 1 ? base : `${base}|${n}`, position: blocks.length });
    }
  });

  return { blocks, errors };
}
