import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, loadThemePref, resolveTheme, saveThemePref, systemDark, type ThemePref } from "./theme";

const NEXT: Record<ThemePref, ThemePref> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemePref, string> = { system: "Sistema", light: "Claro", dark: "Oscuro" };
const ICON = { system: Monitor, light: Sun, dark: Moon };

/** Alterna Sistema → Claro → Oscuro; en "Sistema" sigue al escritorio en vivo. */
export function ThemeToggle() {
  // null hasta leer la preferencia: main ya aplicó el tema guardado y no hay que pisarlo con el del sistema.
  const [loadedPref, setPref] = useState<ThemePref | null>(null);
  const pref = loadedPref ?? "system";

  useEffect(() => {
    loadThemePref().then(setPref).catch(console.error);
  }, []);

  useEffect(() => {
    if (loadedPref === null) return;
    applyTheme(resolveTheme(pref, systemDark()));
    if (pref !== "system" || typeof matchMedia !== "function") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(resolveTheme("system", mq.matches));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref, loadedPref]);

  const Icon = ICON[pref];
  return (
    <button
      className="btn ghost icon theme-toggle"
      aria-label={`Tema: ${LABEL[pref]}`}
      title={`Tema: ${LABEL[pref]} · clic para cambiar a ${LABEL[NEXT[pref]]}`}
      onClick={() => {
        const next = NEXT[pref];
        setPref(next);
        saveThemePref(next).catch(console.error);
      }}
    >
      <Icon aria-hidden />
    </button>
  );
}
