import { expect, test } from "vitest";
import { chalkDate, fmtClock, fmtMinutes, longDate } from "./format";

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

test("chalkDate: la fecha en inglés, con su ordinal", () => {
  expect(chalkDate("2026-12-07")).toBe("Monday, 7th December");
  expect(chalkDate("2026-12-01")).toBe("Tuesday, 1st December");
  expect(chalkDate("2026-12-02")).toContain(" 2nd ");
  expect(chalkDate("2026-12-03")).toContain(" 3rd ");
  expect(["11", "12", "13"].map((d) => chalkDate(`2026-12-${d}`).split(" ")[1])).toEqual(["11th", "12th", "13th"]);
  expect(["21", "22", "23"].map((d) => chalkDate(`2026-12-${d}`).split(" ")[1])).toEqual(["21st", "22nd", "23rd"]);
  expect(chalkDate("2026-12-31")).toBe("Thursday, 31st December");
});
