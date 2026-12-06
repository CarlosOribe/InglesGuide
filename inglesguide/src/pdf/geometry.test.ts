import { expect, test } from "vitest";
import { pct, rectFromDrag, toNorm } from "./geometry";

test("ida y vuelta píxeles↔0..1", () => {
  const r = toNorm({ x: 100, y: 200, w: 50, h: 20 }, { w: 1000, h: 2000 });
  expect(r).toEqual([0.1, 0.1, 0.05, 0.01]);
  expect(pct(r)).toEqual({ left: "10%", top: "10%", width: "5%", height: "1%" });
  // A otro zoom la misma anotación se expresa igual.
  expect(toNorm({ x: 200, y: 400, w: 100, h: 40 }, { w: 2000, h: 4000 })).toEqual(r);
});

test("toNorm recorta lo que se sale de la página", () => {
  expect(toNorm({ x: -10, y: 0, w: 50, h: 10 }, { w: 100, h: 100 })).toEqual([0, 0, 0.4, 0.1]);
  expect(toNorm({ x: 90, y: 95, w: 50, h: 50 }, { w: 100, h: 100 })).toEqual([0.9, 0.95, 0.1, 0.05]);
});

test("rectFromDrag no depende del sentido del arrastre e ignora clics", () => {
  expect(rectFromDrag({ x: 300, y: 120 }, { x: 60, y: 80 }, { w: 600, h: 800 })).toEqual([0.1, 0.1, 0.4, 0.05]);
  expect(rectFromDrag({ x: 10, y: 10 }, { x: 13, y: 13 }, { w: 600, h: 800 })).toBeNull();
});
