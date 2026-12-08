import { expect, test } from "vitest";
import { boardOrder, flightStatus } from "./DepartureBoard";

const e = (id: number, time: string | null, completed: 0 | 1 = 0) => ({ id, time, completed });

test("lo hecho va arriba; lo pendiente, por hora, y sin hora al final", () => {
  const rows = [e(1, "18:00"), e(2, null), e(3, "08:00", 1), e(4, "09:30"), e(5, "07:00")];
  expect(boardOrder(rows).map((r) => r.id)).toEqual([3, 5, 4, 1, 2]);
});

test("dos tareas a la misma hora conservan su orden", () => {
  expect(boardOrder([e(1, "10:00"), e(2, "10:00")]).map((r) => r.id)).toEqual([1, 2]);
});

test("estado de cada vuelo", () => {
  const ten = 10 * 60;
  expect(flightStatus(e(1, "08:00", 1), true, ten)).toBe("hecha");
  expect(flightStatus(e(1, "08:00"), true, ten)).toBe("embarcando");
  expect(flightStatus(e(1, "08:00"), false, ten)).toBe("atrasada");
  expect(flightStatus(e(1, "11:00"), false, ten)).toBe("a-horario");
  expect(flightStatus(e(1, null), false, ten)).toBe("sin-hora");
});
