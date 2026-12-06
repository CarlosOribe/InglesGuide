import { expect, test } from "vitest";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, rebuildFolderCollections, listCollections } from "../library/libraryRepo";
import { toneOfLink, videoListIds } from "./activity";

test("una lista de videos tiene tono video; una de audios, audio", async () => {
  const db = await openMemoryDb();
  await importScan(db, [
    { path: "/v/a.mkv", folder: "/v", name: "a.mkv", kind: "video_local" },
    { path: "/p/a.mp3", folder: "/p", name: "a.mp3", kind: "audio_local" },
  ]);
  await rebuildFolderCollections(db);
  const cols = await listCollections(db);
  const ids = await videoListIds(db);
  const v = String(cols.find((c) => c.name === "v")!.id);
  const p = String(cols.find((c) => c.name === "p")!.id);
  expect(toneOfLink("playlist", v, ids)).toBe("video");
  expect(toneOfLink("playlist", p, ids)).toBe("audio");
  expect(toneOfLink("pdf")).toBe("pdf");
});
