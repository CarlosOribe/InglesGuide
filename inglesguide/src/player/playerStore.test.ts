import { beforeEach, expect, test } from "vitest";
import type { MediaItem } from "../library/libraryRepo";
import { firstUnfinished, usePlayer } from "./playerStore";

const m = (id: number, status: MediaItem["status"] = "new"): MediaItem => ({
  id, kind: "audio_local", title: `ep${id}`, path: `/p/ep${id}.mp3`, folder: "/p", last_position: 0, total_units: null, status, is_missing: 0, removed: 0,
});

beforeEach(() => usePlayer.setState({ queue: [], index: 0, activeMediaTimeSec: 0 }));

test("next/prev respetan bordes", () => {
  usePlayer.getState().load([m(1), m(2), m(3)], 0);
  for (let i = 0; i < 3; i++) usePlayer.getState().next();
  expect(usePlayer.getState().index).toBe(2);
  usePlayer.getState().load([m(1), m(2)], 0);
  usePlayer.getState().prev();
  expect(usePlayer.getState().index).toBe(0);
});

test("load reinicia el reloj", () => {
  usePlayer.getState().setTime(42);
  usePlayer.getState().load([m(1)], 0);
  expect(usePlayer.getState().activeMediaTimeSec).toBe(0);
});

test("firstUnfinished arranca en el primero no terminado", () => {
  expect(firstUnfinished([m(1, "done"), m(2, "in_progress"), m(3)])).toBe(1);
  expect(firstUnfinished([m(1, "done"), m(2, "done")])).toBe(0);
  expect(firstUnfinished([])).toBe(0);
});
