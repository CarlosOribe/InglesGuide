import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { YoutubeFrame } from "./YoutubeFrame";

afterEach(cleanup);

test("el video va en un iframe de YouTube aislado; el foco vuelve a la app al hacer clic en él", async () => {
  const { container } = render(<YoutubeFrame videoId="jNQXAC9IVRw" onReady={() => {}} onState={() => {}} onError={() => {}} onBeforeDestroy={() => {}} />);
  const iframe = container.querySelector("iframe")!;
  expect(iframe.src).toMatch(/^https:\/\/www\.youtube\.com\/embed\/jNQXAC9IVRw\?/);
  expect(document.querySelector('script[src*="youtube"]')).toBeNull(); // no se carga código de YouTube en la app
  iframe.tabIndex = 0;
  iframe.focus();
  expect(document.activeElement).toBe(iframe);
  window.dispatchEvent(new Event("blur"));
  await new Promise((r) => setTimeout(r, 10));
  expect(document.activeElement).not.toBe(iframe);
});
