import { create } from "zustand";
import type { Db } from "../db/db";
import { getSetting, setSetting } from "../library/libraryRepo";
import type { Tone } from "../ui/activity";

export type SpineStyle = "liso" | "clasico" | "tela" | "minimal";
export type Motion = "system" | "on" | "reduced";
export type Paper = "normal" | "sepia" | "noche";
/** La piel completa de la app (Configuración → Diseño). */
export type Design = "clasico" | "salidas" | "casete" | "fichero" | "pizarra";
export const DESIGNS: { id: Design; label: string; hint: string }[] = [
  { id: "clasico", label: "Clásico", hint: "El estante de lomos, en claro u oscuro." },
  { id: "salidas", label: "Tablero de salidas", hint: "Las tareas como vuelos: hora, puerta y estado." },
  { id: "casete", label: "Curso en casete", hint: "El día como la carátula de un casete: lado A y lado B." },
  { id: "fichero", label: "El fichero", hint: "Cada tarea, una ficha con la pestaña de su actividad." },
  { id: "pizarra", label: "Pizarra de aula", hint: "El día escrito con tiza; la fecha y los títulos, en inglés." },
];

export type Wood = "liso" | "clara" | "oscura" | "metal";
export type Wall = "lisa" | "papel" | "ladrillo";
export const WOODS: { id: Wood; label: string }[] = [
  { id: "liso", label: "Liso" },
  { id: "clara", label: "Madera clara" },
  { id: "oscura", label: "Madera oscura" },
  { id: "metal", label: "Metal" },
];
export const WALLS: { id: Wall; label: string }[] = [
  { id: "lisa", label: "Lisa" },
  { id: "papel", label: "Papel" },
  { id: "ladrillo", label: "Ladrillo" },
];
/** El mueble del estante (Configuración → Estante). Por defecto, el de siempre. */
export interface Furniture { wood: Wood; wall: Wall; bookends: boolean; decor: boolean }
const FURNITURE: Furniture = { wood: "liso", wall: "lisa", bookends: false, decor: false };

export const PAPERS: { id: Paper; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "sepia", label: "Sepia" },
  { id: "noche", label: "Noche" },
];

export const SPINE_STYLES: { id: SpineStyle; label: string; hint: string }[] = [
  { id: "liso", label: "Lisos", hint: "Color plano, número grande y título en vertical." },
  { id: "clasico", label: "Encuadernado clásico", hint: "Nervios dorados y el título sobre una etiqueta." },
  { id: "tela", label: "Tela o cuero", hint: "Trama de tela y costados con volumen." },
  { id: "minimal", label: "Minimalista", hint: "Lomos angostos, sin número: entran más tareas." },
];

export const MOTIONS: { id: Motion; label: string }[] = [
  { id: "system", label: "Según el sistema" },
  { id: "on", label: "Activadas" },
  { id: "reduced", label: "Reducidas" },
];

/** Los colores de lomo de DESIGN.md; en `colors` solo se guardan los que el usuario cambió. */
export const DEFAULT_COLORS: Record<Tone, string> = { pdf: "#c33d28", audio: "#2b62a3", video: "#6845a9", anki: "#f0b400", libre: "#2c7a4a" };
export type ToneColors = Partial<Record<Tone, string>>;

export const useAppearance = create<{ design: Design; spine: SpineStyle; motion: Motion; colors: ToneColors; thick: boolean; paper: Paper; furniture: Furniture }>()(() => ({
  design: "clasico",
  spine: "liso",
  furniture: FURNITURE,
  paper: "normal",
  thick: true,
  motion: "system",
  colors: {},
}));

const HEX = /^#[0-9a-f]{6}$/i;
const NAVY = "#16243b";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Texto sobre el lomo: blanco o marino, el que más contraste tenga con el color (WCAG). */
export function textOn(hex: string): "#fff" | "var(--navy)" {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance(NAVY) + 0.05) ? "#fff" : "var(--navy)";
}

/** Solo los colores válidos y distintos del de por defecto. */
function cleanColors(raw: unknown): ToneColors {
  const out: ToneColors = {};
  if (raw && typeof raw === "object")
    for (const t of Object.keys(DEFAULT_COLORS) as Tone[]) {
      const v = (raw as Record<string, unknown>)[t];
      if (typeof v === "string" && HEX.test(v) && v.toLowerCase() !== DEFAULT_COLORS[t]) out[t] = v.toLowerCase();
    }
  return out;
}

/** Pisa las variables de app.css (--c-*, --on-*, --tint-*) solo para los colores cambiados. */
export function applyColors(colors: ToneColors): void {
  const st = document.documentElement.style;
  for (const t of Object.keys(DEFAULT_COLORS) as Tone[]) {
    const c = colors[t];
    const vars: Record<string, string> = c
      ? {
          [`--c-${t}`]: c,
          [`--on-${t}`]: textOn(c),
          [`--tint-${t}`]: `color-mix(in srgb, ${c} 11%, white)`,
          [`--tint-${t}-dark`]: `color-mix(in srgb, ${c} 24%, #0f1726)`,
          ...(t === "anki" ? { "--anki-text-light": `color-mix(in srgb, ${c} 58%, black)` } : {}),
        }
      : {};
    for (const name of [`--c-${t}`, `--on-${t}`, `--tint-${t}`, `--tint-${t}-dark`, ...(t === "anki" ? ["--anki-text-light"] : [])]) {
      if (vars[name]) st.setProperty(name, vars[name]);
      else st.removeProperty(name);
    }
  }
}

const valid = <T extends string>(value: unknown, options: { id: T }[], fallback: T): T =>
  options.some((o) => o.id === value) ? (value as T) : fallback;

const applyMotion = (m: Motion) => {
  document.documentElement.dataset.motion = m;
};
const applyDesign = (d: Design) => {
  document.documentElement.dataset.design = d;
};

/** Lee lo guardado; un valor roto o desconocido vuelve al de por defecto. */
export async function loadAppearance(db: Db): Promise<void> {
  const read = (key: string) => getSetting<unknown>(db, key, null).catch(() => null);
  const design = valid(await read("design"), DESIGNS, "clasico");
  const spine = valid(await read("spine_style"), SPINE_STYLES, "liso");
  const motion = valid(await read("motion"), MOTIONS, "system");
  const colors = cleanColors(await read("tone_colors"));
  const thick = (await read("spine_thickness")) !== false;
  const paper = valid(await read("pdf_paper"), PAPERS, "normal");
  const f = ((await read("shelf_furniture")) ?? {}) as Partial<Record<keyof Furniture, unknown>>;
  const furniture: Furniture = {
    wood: valid(f.wood, WOODS, FURNITURE.wood),
    wall: valid(f.wall, WALLS, FURNITURE.wall),
    bookends: f.bookends === true,
    decor: f.decor === true,
  };
  useAppearance.setState({ design, spine, motion, colors, thick, paper, furniture });
  applyDesign(design);
  applyMotion(motion);
  applyColors(colors);
}

let saveColors: ReturnType<typeof setTimeout> | undefined;

/** null vuelve al color original. Se aplica al instante; se guarda al soltar el selector (el arrastre dispara muchos cambios). */
export function setToneColor(db: Db, tone: Tone, color: string | null): Promise<void> {
  const colors = cleanColors({ ...useAppearance.getState().colors, [tone]: color ?? undefined });
  return saveAllColors(db, colors);
}

export function resetColors(db: Db): Promise<void> {
  return saveAllColors(db, {});
}

function saveAllColors(db: Db, colors: ToneColors): Promise<void> {
  useAppearance.setState({ colors });
  applyColors(colors);
  clearTimeout(saveColors);
  return new Promise((resolve, reject) => {
    saveColors = setTimeout(() => setSetting(db, "tone_colors", colors).then(resolve, reject), 250);
  });
}

export async function setFurniture(db: Db, patch: Partial<Furniture>): Promise<void> {
  const furniture = { ...useAppearance.getState().furniture, ...patch };
  useAppearance.setState({ furniture });
  await setSetting(db, "shelf_furniture", furniture);
}

/** Papel del lector de PDF: se recuerda el último elegido (en el lector o en Configuración). */
export async function setPaper(db: Db, paper: Paper): Promise<void> {
  useAppearance.setState({ paper });
  await setSetting(db, "pdf_paper", paper);
}

/** Lomos con el grosor según el tamaño del material (encendido de inicio). */
export async function setThickSpines(db: Db, thick: boolean): Promise<void> {
  useAppearance.setState({ thick });
  await setSetting(db, "spine_thickness", thick);
}

export async function setSpineStyle(db: Db, spine: SpineStyle): Promise<void> {
  useAppearance.setState({ spine });
  await setSetting(db, "spine_style", spine);
}

export async function setDesign(db: Db, design: Design): Promise<void> {
  useAppearance.setState({ design });
  applyDesign(design);
  await setSetting(db, "design", design);
}

export async function setMotion(db: Db, motion: Motion): Promise<void> {
  useAppearance.setState({ motion });
  applyMotion(motion);
  await setSetting(db, "motion", motion);
}
