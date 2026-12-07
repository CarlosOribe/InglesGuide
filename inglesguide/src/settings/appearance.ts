import { create } from "zustand";
import type { Db } from "../db/db";
import { getSetting, setSetting } from "../library/libraryRepo";

export type SpineStyle = "liso" | "clasico" | "tela" | "minimal";
export type Motion = "system" | "on" | "reduced";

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

export const useAppearance = create<{ spine: SpineStyle; motion: Motion }>()(() => ({ spine: "liso", motion: "system" }));

const valid = <T extends string>(value: unknown, options: { id: T }[], fallback: T): T =>
  options.some((o) => o.id === value) ? (value as T) : fallback;

const applyMotion = (m: Motion) => {
  document.documentElement.dataset.motion = m;
};

/** Lee lo guardado; un valor roto o desconocido vuelve al de por defecto. */
export async function loadAppearance(db: Db): Promise<void> {
  const read = (key: string) => getSetting<unknown>(db, key, null).catch(() => null);
  const spine = valid(await read("spine_style"), SPINE_STYLES, "liso");
  const motion = valid(await read("motion"), MOTIONS, "system");
  useAppearance.setState({ spine, motion });
  applyMotion(motion);
}

export async function setSpineStyle(db: Db, spine: SpineStyle): Promise<void> {
  useAppearance.setState({ spine });
  await setSetting(db, "spine_style", spine);
}

export async function setMotion(db: Db, motion: Motion): Promise<void> {
  useAppearance.setState({ motion });
  applyMotion(motion);
  await setSetting(db, "motion", motion);
}
