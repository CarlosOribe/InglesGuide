import { expect, test } from "vitest";
import type { Collection, MediaItem } from "../library/libraryRepo";
import { suggestLinks } from "./suggestLinks";

const m = (id: number, kind: MediaItem["kind"], title: string): MediaItem => ({
  id, kind, title, path: `/x/${title}`, folder: "/x", last_position: 0, total_units: null, status: "new", is_missing: 0, removed: 0,
});
const media = [m(1, "pdf", "Gramática Unidad 14"), m(2, "video_local", "Friends 1"), m(3, "audio_local", "ep1")];
const cols: Collection[] = [{ id: 7, name: "Podcast", kind: "folder", description: "/c/Podcast" }];

test("'@' sugiere todo tipo de enlace", () => {
  const inserts = suggestLinks("@", media, cols).map((s) => s.insert);
  expect(inserts).toEqual(expect.arrayContaining(["@libre", "@seccion:pdfs", "@seccion:videos", "@pdf:1#last", "@video:2", "@audio:3", "@playlist:7"]));
});

test("filtra por título sin mayúsculas ni acentos", () => {
  expect(suggestLinks("@gram", media, cols).map((s) => s.insert)).toEqual(["@pdf:1#last"]);
  expect(suggestLinks("@GRAMATICA", media, cols).map((s) => s.insert)).toEqual(["@pdf:1#last"]);
});

test("máximo 20", () => {
  const many = Array.from({ length: 40 }, (_, i) => m(i + 10, "pdf", `Libro ${i}`));
  expect(suggestLinks("@", many, [])).toHaveLength(20);
});

test("sin '@' no sugiere", () => {
  expect(suggestLinks("gram", media, cols)).toEqual([]);
});

test("un estante de PDFs se sugiere como lista de PDFs", () => {
  const shelf = { id: 8, name: "Libros", kind: "folder" as const, description: "pdf:/l" };
  expect(suggestLinks("@libros", media, [shelf])).toContainEqual({ label: "Lista · Libros (PDFs)", insert: "@playlist:8" });
});

test("sugiere los mazos de Anki, siempre entre comillas", () => {
  const decks = ["4000 Essential English Words v2::Book 1", "Predeterminado"];
  expect(suggestLinks("@book 1", media, cols, decks)).toEqual([
    { label: "Anki · 4000 Essential English Words v2::Book 1", insert: '@anki:"4000 Essential English Words v2::Book 1"' },
  ]);
  expect(suggestLinks("@anki", media, cols, decks).map((s) => s.insert)).toContain('@anki:"Predeterminado"');
});

test("un enlace de YouTube se sugiere como video", () => {
  expect(suggestLinks("@zoo", [m(9, "youtube", "Me at the zoo")], [])).toEqual([{ label: "Video · Me at the zoo", insert: "@video:9" }]);
});
