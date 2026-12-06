import { getDb } from "../db";
import { getSetting, setSetting } from "../library/libraryRepo";

export type ThemePref = "system" | "light" | "dark";
const KEY = "theme";

export const systemDark = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

export function resolveTheme(pref: ThemePref, sysDark: boolean): "light" | "dark" {
  return pref === "system" ? (sysDark ? "dark" : "light") : pref;
}

export function applyTheme(theme: "light" | "dark"): void {
  document.documentElement.dataset.theme = theme;
}

export const loadThemePref = () => getSetting<ThemePref>(getDb(), KEY, "system");
export const saveThemePref = (p: ThemePref) => setSetting(getDb(), KEY, p);
