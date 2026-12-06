import { expect, test } from "vitest";
import { continueList } from "./listContinuation";

test("sigue una tarea", () => {
  expect(continueList("- [ ] a", 7)).toEqual({ from: 7, to: 7, insert: "\n- [ ] ", caret: 14 });
});

test("una tarea marcada sigue sin marcar", () => {
  expect(continueList("- [x] a", 7)?.insert).toBe("\n- [ ] ");
});

test("una línea solo con el prefijo sale de la lista", () => {
  expect(continueList("- [ ] ", 6)).toEqual({ from: 0, to: 6, insert: "", caret: 0 });
  expect(continueList("## Lun\n- [ ] ", 13)).toEqual({ from: 7, to: 13, insert: "", caret: 7 });
});

test("en medio de la tarea la corta en dos", () => {
  expect(continueList("- [ ] ab", 7)).toEqual({ from: 7, to: 7, insert: "\n- [ ] ", caret: 14 });
});

test("conserva la sangría", () => {
  expect(continueList("  - [ ] a", 9)?.insert).toBe("\n  - [ ] ");
});

test("viñeta simple", () => {
  expect(continueList("- a", 3)?.insert).toBe("\n- ");
});

test("fuera de lista no hace nada", () => {
  expect(continueList("## Lun", 6)).toBeNull();
  expect(continueList("hola", 4)).toBeNull();
});

test("con el cursor dentro del prefijo no hace nada", () => {
  expect(continueList("- [ ] a", 3)).toBeNull();
});

test("solo cuenta la línea del cursor", () => {
  expect(continueList("- [ ] a\n## Mar", 14)).toBeNull();
  expect(continueList("## Lun\n- [ ] a", 14)).toEqual({ from: 14, to: 14, insert: "\n- [ ] ", caret: 21 });
});
