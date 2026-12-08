import { expect, test } from "vitest";
import { chalkOrder } from "./ChalkBoard";

test("por hora, sin hora al final, estable", () => {
  const items = [{ id: 1, time: "18:00" }, { id: 2, time: null }, { id: 3, time: "08:00" }, { id: 4, time: "10:00" }, { id: 5, time: null }];
  expect(chalkOrder(items).map((x) => x.id)).toEqual([3, 4, 1, 2, 5]);
  expect(chalkOrder([])).toEqual([]);
});
