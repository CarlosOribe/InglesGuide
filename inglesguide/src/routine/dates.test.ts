import { expect, test } from "vitest";
import { dayOfWeek, localDate } from "./dates";

test("dayOfWeek: 0 = lunes, 6 = domingo", () => {
  expect(dayOfWeek("2026-12-06")).toBe(6);
  expect(dayOfWeek("2026-12-07")).toBe(0);
  expect(dayOfWeek("2026-12-12")).toBe(5);
});

test("localDate usa la hora local, no UTC", () => {
  expect(localDate(new Date(2026, 11, 6, 23, 30))).toBe("2026-12-06");
  expect(localDate(new Date(2026, 0, 5, 0, 10))).toBe("2026-01-05");
});
