import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, loadThemePref, resolveTheme, saveThemePref, systemDark, type ThemePref } from "./theme";

const NEXT: Record<ThemePref, ThemePref> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemePref, string> = { system: "Sistema", light: "Claro", dark: "Oscuro" };
const ICON = { system: Monitor, light: Sun, dark: Moon };

/** Alterna Sistema → Claro → Oscuro; en "Sistema" sigue al escritorio en vivo. */
export function ThemeToggle() {
  const [pref, setPref] = useState<ThemePref>("system");

  useEffect(() => {
    loadThemePref().then(setPref).catch(console.error);
  }, []);

  useEffect(() => {
    applyTheme(resolveTheme(pref, systemDark()));
    if (pref !== "system" || typeof matchMedia !== "function") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(resolveTheme("system", mq.matches));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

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
