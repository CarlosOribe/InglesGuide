import { expect, test } from "vitest";
import { cassetteSides } from "./CassetteLabel";

test("lado A antes de las 13:00, lado B desde las 13:00 y lo sin hora al final del B", () => {
  const items = [
    { id: 1, time: "18:00" },
    { id: 2, time: null },
    { id: 3, time: "08:00" },
    { id: 4, time: "13:00" },
    { id: 5, time: "12:59" },
  ];
  const { a, b } = cassetteSides(items);
  expect(a.map((x) => x.id)).toEqual([3, 5]);
  expect(b.map((x) => x.id)).toEqual([4, 1, 2]);
});
