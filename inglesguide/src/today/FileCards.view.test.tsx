import { afterEach, beforeEach, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { setDb } from "../db";
import { openMemoryDb } from "../test/nodeDb";
import type { DailyEntry } from "../routine/routineRepo";
import { FileCards } from "./FileCards";

const entry = (id: number, title: string): DailyEntry => ({
  id, date: "2026-12-07", source: "quick", time: null, title, link_kind: "libre", link_target: null, link_anchor: null, completed: 0, seconds_spent: 0,
});
const ENTRIES = [entry(1, "Uno"), entry(2, "Dos")];

function Box({ isToday }: { isToday: boolean }) {
  const [sel, setSel] = useState(1);
  return (
    <FileCards entries={ENTRIES} selectedId={sel} toneOf={() => "libre"} label={isToday ? "Tareas de hoy" : "Tareas del martes"} isToday={isToday}
      info={null} activeId={null} onSelect={(e) => setSel(e.id)} onToggle={() => {}} onStart={() => {}} />
  );
}

beforeEach(async () => setDb(await openMemoryDb()));
afterEach(cleanup);

test("otro día: la ficha elegida dice «Elegida» y la lista lleva el nombre del día", () => {
  render(<Box isToday={false} />);
  expect(screen.getByRole("region", { name: "Tareas del martes: Elegida" })).toBeTruthy();
  expect(screen.getByRole("list", { name: "Tareas del martes" })).toBeTruthy();
});

test("al elegir una ficha, el foco pasa a su botón", async () => {
  render(<Box isToday />);
  await userEvent.click(screen.getByRole("button", { name: /Dos/ }));
  expect(screen.getByRole("region", { name: "Tareas de hoy: Ahora" }).textContent).toContain("Dos");
  expect(document.activeElement?.textContent).toBe("Empezar");
});
