import { beforeEach, expect, test } from "vitest";
import { useNav } from "./navStore";

beforeEach(() => useNav.setState({ view: { name: "today" }, prev: null }));

test("back vuelve a la vista anterior, o a Hoy si no hay", () => {
  useNav.getState().go({ name: "library" });
  useNav.getState().go({ name: "pdf", mediaId: 1, page: "last" });
  useNav.getState().back();
  expect(useNav.getState().view).toEqual({ name: "library" });
  useNav.setState({ prev: null });
  useNav.getState().back();
  expect(useNav.getState().view).toEqual({ name: "today" });
});
