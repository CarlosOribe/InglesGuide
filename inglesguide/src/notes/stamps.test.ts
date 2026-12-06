import { expect, test } from "vitest";
import { formatStamp, insertStamp, stampAt } from "./stamps";

test("formatStamp", () => {
  expect(formatStamp({ kind: "time", seconds: 194.8 })).toBe("[03:14]");
  expect(formatStamp({ kind: "time", seconds: 3723 })).toBe("[1:02:03]");
  expect(formatStamp({ kind: "page", page: 29 })).toBe("[p. 29]");
});

test("insertStamp en línea vacía y en línea con texto", () => {
  expect(insertStamp("", 0, "[03:14]")).toEqual({ text: "[03:14] ", caret: 8 });
  expect(insertStamp("hola", 4, "[03:14]")).toEqual({ text: "hola\n[03:14] ", caret: 13 });
  expect(insertStamp("a\n\nb", 2, "[p. 3]")).toEqual({ text: "a\n[p. 3] \nb", caret: 9 });
});

test("stampAt reconoce la marca bajo el cursor", () => {
  expect(stampAt("ver [03:14] ahí", 6)).toEqual({ kind: "time", seconds: 194 });
  expect(stampAt("x [1:02:03]", 4)).toEqual({ kind: "time", seconds: 3723 });
  expect(stampAt("[p. 29] repaso", 3)).toEqual({ kind: "page", page: 29 });
  expect(stampAt("ver [03:14] ahí", 13)).toBeNull();
  expect(stampAt("[99:99]", 2)).toBeNull();
});
