import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createBridge, embedUrl, READY_TIMEOUT_MS } from "./ytBridge";

let iframe: HTMLIFrameElement;
let posted: [unknown, unknown][];
const handlers = () => ({ onReady: vi.fn(), onState: vi.fn(), onError: vi.fn() });

beforeEach(() => {
  iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  posted = [];
  vi.spyOn(iframe.contentWindow!, "postMessage").mockImplementation((m: unknown, o?: unknown) => void posted.push([JSON.parse(m as string), o]));
});
afterEach(() => {
  iframe.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const fromYoutube = (data: object, origin = "https://www.youtube.com", source: Window | null = iframe.contentWindow) =>
  window.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data), origin, source }));

test("la URL del video lleva la API de mensajes, sin teclado de YouTube y con el origen de la app", () => {
  const u = new URL(embedUrl("jNQXAC9IVRw", "http://localhost:1420"));
  expect(u.origin + u.pathname).toBe("https://www.youtube.com/embed/jNQXAC9IVRw");
  expect(Object.fromEntries(u.searchParams)).toMatchObject({ enablejsapi: "1", disablekb: "1", playsinline: "1", rel: "0", origin: "http://localhost:1420" });
});

test("se presenta a YouTube y avisa cuando el reproductor está listo", () => {
  const h = handlers();
  createBridge(iframe, h);
  iframe.dispatchEvent(new Event("load"));
  expect(posted).toContainEqual([expect.objectContaining({ event: "listening" }), "https://www.youtube.com"]);
  expect(posted).toContainEqual([expect.objectContaining({ event: "command", func: "addEventListener", args: ["onStateChange"] }), "https://www.youtube.com"]);
  fromYoutube({ event: "initialDelivery", info: { duration: 300, availablePlaybackRates: [0.5, 1, 1.5], currentTime: 0, playerState: 5 } });
  fromYoutube({ event: "onReady" });
  expect(h.onReady).toHaveBeenCalledTimes(1);
});

test("ignora mensajes de otros orígenes o de otras ventanas", () => {
  const h = handlers();
  const b = createBridge(iframe, h);
  fromYoutube({ event: "onReady" }, "https://evil.example");
  fromYoutube({ event: "onReady" }, "https://www.youtube.com", window);
  fromYoutube({ event: "infoDelivery", info: { currentTime: 99 } }, "https://evil.example");
  expect(h.onReady).not.toHaveBeenCalled();
  expect(b.getCurrentTime()).toBe(0);
});

test("con la página puente del servidor local, habla solo con ese origen", () => {
  const h = handlers();
  createBridge(iframe, h, "http://127.0.0.1:40123");
  iframe.dispatchEvent(new Event("load"));
  expect(posted).toContainEqual([expect.objectContaining({ event: "listening" }), "http://127.0.0.1:40123"]);
  fromYoutube({ event: "onReady" }); // YouTube directo ya no es el interlocutor
  expect(h.onReady).not.toHaveBeenCalled();
  fromYoutube({ event: "onReady" }, "http://127.0.0.1:40123");
  expect(h.onReady).toHaveBeenCalledTimes(1);
});

test("lleva el tiempo, la duración, el estado y las velocidades; interpola mientras suena", () => {
  const now = vi.spyOn(performance, "now").mockReturnValue(1000);
  const h = handlers();
  const b = createBridge(iframe, h);
  fromYoutube({ event: "infoDelivery", info: { currentTime: 10, duration: 300, playbackRate: 1, availablePlaybackRates: [0.25, 1, 2] } });
  expect([b.getCurrentTime(), b.getDuration(), b.getAvailablePlaybackRates()]).toEqual([10, 300, [0.25, 1, 2]]);
  fromYoutube({ event: "onStateChange", info: 1 });
  expect(h.onState).toHaveBeenCalledWith(1);
  expect(b.getPlayerState()).toBe(1);
  now.mockReturnValue(1500);
  expect(b.getCurrentTime()).toBeCloseTo(10.5);
  fromYoutube({ event: "onStateChange", info: 2 });
  now.mockReturnValue(9000);
  expect(b.getCurrentTime()).toBeCloseTo(10.5);
});

test("las órdenes van como mensajes a YouTube", () => {
  const b = createBridge(iframe, handlers());
  posted = [];
  b.seekTo(42, true);
  b.setPlaybackRate(0.75);
  b.playVideo();
  b.pauseVideo();
  expect(posted.map(([m]) => [(m as { func: string }).func, (m as { args: unknown[] }).args])).toEqual([
    ["seekTo", [42, true]],
    ["setPlaybackRate", [0.75]],
    ["playVideo", []],
    ["pauseVideo", []],
  ]);
  expect(b.getCurrentTime()).toBe(42);
});

test("errores de YouTube y falta de conexión", () => {
  vi.useFakeTimers();
  const h = handlers();
  const b = createBridge(iframe, h);
  fromYoutube({ event: "onError", info: 150 });
  expect(h.onError).toHaveBeenCalledWith(150);
  vi.advanceTimersByTime(READY_TIMEOUT_MS);
  expect(h.onError).toHaveBeenCalledWith(-1);
  b.destroy();
});

test("al destruirlo deja de escuchar", () => {
  const h = handlers();
  const b = createBridge(iframe, h);
  b.destroy();
  fromYoutube({ event: "onReady" });
  expect(h.onReady).not.toHaveBeenCalled();
});
