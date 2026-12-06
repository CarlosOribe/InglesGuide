import { expect, test } from "vitest";
import { fmtClock, fmtMinutes, longDate } from "./format";

test("fmtClock", () => {
  expect(fmtClock(0)).toBe("0:00");
  expect(fmtClock(194.7)).toBe("3:14");
  expect(fmtClock(3723)).toBe("1:02:03");
});

test("fmtMinutes", () => {
  expect(fmtMinutes(0)).toBe("0 min");
  expect(fmtMinutes(29)).toBe("0 min");
  expect(fmtMinutes(1500)).toBe("25 min");
  expect(fmtMinutes(5400)).toBe("1 h 30 min");
});

test("longDate en español con mayúscula inicial", () => {
  expect(longDate("2026-12-06")).toBe("Domingo 6 de diciembre");
});
