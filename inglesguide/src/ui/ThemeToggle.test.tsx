import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { setDb } from "../db";
import { openMemoryDb } from "../test/nodeDb";
import { setSetting } from "../library/libraryRepo";
import { ThemeToggle } from "./ThemeToggle";

beforeEach(async () => {
  const db = await openMemoryDb();
  setDb(db);
  await setSetting(db, "theme", "dark");
  document.documentElement.dataset.theme = "dark"; // ya aplicado por main antes de montar
});
afterEach(cleanup);

test("al montar no pisa el tema guardado con el del sistema", async () => {
  render(<ThemeToggle />);
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(await screen.findByRole("button", { name: "Tema: Oscuro" })).toBeInTheDocument();
  expect(document.documentElement.dataset.theme).toBe("dark");
});
