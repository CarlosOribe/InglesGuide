import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { YoutubeFrame } from "./YoutubeFrame";

afterEach(() => {
  cleanup();
  delete (window as { YT?: unknown }).YT;
});

test("sin el teclado de YouTube, y el foco vuelve a la app al hacer clic en el video", async () => {
  let opts: { playerVars: Record<string, unknown> } | null = null;
  (window as { YT?: unknown }).YT = {
    Player: class {
      constructor(el: HTMLElement, o: typeof opts) {
        opts = o;
        const iframe = document.createElement("iframe");
        el.replaceWith(iframe);
      }
      destroy() {}
    },
  };
  const { container } = render(<YoutubeFrame videoId="jNQXAC9IVRw" onReady={() => {}} onState={() => {}} onError={() => {}} onBeforeDestroy={() => {}} />);
  await vi.waitFor(() => expect(opts).not.toBeNull());
  expect(opts!.playerVars.disablekb).toBe(1);
  const iframe = container.querySelector("iframe")!;
  iframe.tabIndex = 0;
  iframe.focus();
  expect(document.activeElement).toBe(iframe);
  window.dispatchEvent(new Event("blur"));
  await vi.waitFor(() => expect(document.activeElement).not.toBe(iframe));
});
