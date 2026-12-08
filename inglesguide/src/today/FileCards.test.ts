import { expect, test } from "vitest";
import { fileOrder } from "./FileCards";

test("la elegida va como ficha Ahora; el resto por hora, sin hora al final y las hechas al fondo", () => {
  const items = [
    { id: 1, time: "18:00", completed: 0 }, { id: 2, time: null, completed: 0 },
    { id: 3, time: "08:00", completed: 1 }, { id: 4, time: "09:30", completed: 0 }, { id: 5, time: "10:00", completed: 0 },
  ];
  const { now, rest } = fileOrder(items, 5);
  expect(now?.id).toBe(5);
  expect(rest.map((x) => x.id)).toEqual([4, 1, 2, 3]);
  expect(fileOrder(items, null).now).toBeNull();
  expect(fileOrder([], 7)).toEqual({ now: null, rest: [] });
});
