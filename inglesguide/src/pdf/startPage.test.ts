import { expect, test } from "vitest";
import { startPage } from "./startPage";

test("startPage", () => {
  expect(startPage("last", 7, 10)).toBe(7);
  expect(startPage("last", 0, 10)).toBe(1);
  expect(startPage(29, 7, 10)).toBe(10);
  expect(startPage(0, 7, 10)).toBe(1);
  expect(startPage("last", 12, 10)).toBe(10);
});
