import { expect, test } from "vitest";
import { SPEEDS, stepSpeed } from "./speed";

test("los pasos de velocidad", () => {
  expect(SPEEDS).toEqual([0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5]);
  expect(stepSpeed(1, 1)).toBe(1.1);
  expect(stepSpeed(1.5, 1)).toBe(1.5);
  expect(stepSpeed(0.5, -1)).toBe(0.5);
});

test("con YouTube solo usa las velocidades disponibles", () => {
  expect(stepSpeed(1, -1, [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2])).toBe(0.75);
  expect(stepSpeed(1, 1, [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2])).toBe(1.25);
});
