import { useCallback, useEffect, useState } from "react";
import { getDb } from "../db";
import { getSetting, setSetting } from "../library/libraryRepo";

const KEY = "notes_panel_open";

/** Panel de notas abierto/cerrado, recordado entre sesiones; Ctrl+. lo alterna. */
export function useNotesPanel() {
  const [open, setOpenState] = useState(false);

  useEffect(() => {
    getSetting(getDb(), KEY, false).then(setOpenState);
  }, []);

  const setOpen = useCallback((v: boolean) => {
    setOpenState(v);
    setSetting(getDb(), KEY, v).catch(console.error);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ".") {
        e.preventDefault();
        setOpenState((v) => {
          setSetting(getDb(), KEY, !v).catch(console.error);
          return !v;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return { open, setOpen };
}
