import { expect, test } from "vitest";
import { loopTarget, mark, type Loop } from "./loop";

const none: Loop = { a: null, b: null };

test("B antes que A se intercambian", () => {
  expect(mark(mark(none, "a", 10), "b", 4)).toEqual({ a: 4, b: 10 });
});

test("un tramo de menos de medio segundo se ignora", () => {
  expect(mark(mark(none, "a", 10), "b", 10.3)).toEqual({ a: 10, b: null });
});

test("fuera del tramo no salta hasta pasar B", () => {
  const l = { a: 4, b: 10 };
  expect(loopTarget(l, 2)).toBeNull();
  expect(loopTarget(l, 9.9)).toBeNull();
  expect(loopTarget(l, 10)).toBe(4);
  expect(loopTarget({ a: 4, b: null }, 50)).toBeNull();
});
