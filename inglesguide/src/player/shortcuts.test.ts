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
