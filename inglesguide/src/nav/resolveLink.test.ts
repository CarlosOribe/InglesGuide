import { expect, test } from "vitest";
import { resolveLink } from "./resolveLink";

test("pdf con última página o página fija", () => {
  expect(resolveLink({ kind: "pdf", target: "12", anchor: "last" })).toEqual({ name: "pdf", mediaId: 12, page: "last" });
  expect(resolveLink({ kind: "pdf", target: "12", anchor: null })).toEqual({ name: "pdf", mediaId: 12, page: "last" });
  expect(resolveLink({ kind: "pdf", target: "12", anchor: "p29" })).toEqual({ name: "pdf", mediaId: 12, page: 29 });
});

test("medios y listas", () => {
  expect(resolveLink({ kind: "video", target: "4", anchor: null })).toEqual({ name: "player", mediaId: 4 });
  expect(resolveLink({ kind: "audio", target: "5", anchor: null })).toEqual({ name: "player", mediaId: 5 });
  expect(resolveLink({ kind: "playlist", target: "3", anchor: null })).toEqual({ name: "player", collectionId: 3 });
});

test("secciones", () => {
  expect(resolveLink({ kind: "seccion", target: "pdfs", anchor: null })).toEqual({ name: "library", kind: "pdf" });
  expect(resolveLink({ kind: "seccion", target: "videos", anchor: null })).toEqual({ name: "library", kind: "av" });
});

test("anki todavía no disponible, libre sin destino", () => {
  expect(resolveLink({ kind: "anki", target: "X", anchor: null })).toMatchObject({ name: "unavailable" });
  expect(resolveLink({ kind: "libre", target: null, anchor: null })).toBeNull();
});

test("id o ancla inválidos no navegan a basura", () => {
  expect(resolveLink({ kind: "pdf", target: "abc", anchor: null })).toMatchObject({ name: "unavailable" });
  expect(resolveLink({ kind: "pdf", target: "1", anchor: "pX" })).toMatchObject({ name: "unavailable" });
  expect(resolveLink({ kind: "seccion", target: "otra", anchor: null })).toMatchObject({ name: "unavailable" });
});
