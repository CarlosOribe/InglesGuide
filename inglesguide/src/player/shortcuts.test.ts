import { expect, test } from "vitest";
import { playerAction } from "./shortcuts";

const key = (k: string, target: EventTarget | null = document.body, mods = {}) =>
  playerAction({ key: k, ctrlKey: false, altKey: false, metaKey: false, target, ...mods });

test("cada tecla y su acción", () => {
  expect(key(" ")).toBe("toggle");
  expect(key("ArrowLeft")).toBe("back");
  expect(key("ArrowRight")).toBe("fwd");
  expect(key("a")).toBe("markA");
  expect(key("A")).toBe("markA");
  expect(key("b")).toBe("markB");
  expect(key("Escape")).toBe("clearLoop");
  expect(key("r")).toBe("repeatLine");
  expect(key(",")).toBe("slower");
  expect(key(".")).toBe("faster");
  expect(key("s")).toBe("toggleSubs");
  expect(key("x")).toBeNull();
});

test("no actúa mientras se escribe", () => {
  expect(key(" ", document.createElement("textarea"))).toBeNull();
  expect(key("a", document.createElement("input"))).toBeNull();
  expect(key("a", document.createElement("select"))).toBeNull();
  const div = document.createElement("div");
  div.contentEditable = "true";
  expect(key("a", div)).toBeNull();
  expect(key("a", document.body, { ctrlKey: true })).toBeNull();
});

test("la barra, el selector y las casillas no apagan los atajos; un botón con foco se activa con Espacio", () => {
  const range = Object.assign(document.createElement("input"), { type: "range" });
  expect(key(" ", range)).toBe("toggle");
  expect(key("a", range)).toBe("markA");
  expect(key("ArrowLeft", range)).toBeNull(); // la barra ya mueve con las flechas
  const box = Object.assign(document.createElement("input"), { type: "checkbox" });
  expect(key(" ", box)).toBeNull();
  expect(key("s", box)).toBe("toggleSubs");
  expect(key(" ", document.createElement("button"))).toBeNull();
  expect(key("r", document.createElement("button"))).toBe("repeatLine");
  expect(key(".", document.createElement("select"))).toBeNull();
  expect(key("a", Object.assign(document.createElement("input"), { type: "search" }))).toBeNull();
});
