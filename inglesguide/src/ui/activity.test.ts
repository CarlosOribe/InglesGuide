import { expect, test } from "vitest";
import { openMemoryDb } from "../test/nodeDb";
import { importScan, rebuildFolderCollections, listCollections } from "../library/libraryRepo";
import { listTones, toneOfLink } from "./activity";

test("cada lista toma el tono de su contenido: video, audio o PDF", async () => {
  const db = await openMemoryDb();
  await importScan(db, [
    { path: "/v/a.mkv", folder: "/v", name: "a.mkv", kind: "video_local" },
    { path: "/p/a.mp3", folder: "/p", name: "a.mp3", kind: "audio_local" },
    { path: "/l/a.pdf", folder: "/l", name: "a.pdf", kind: "pdf" },
  ]);
  await rebuildFolderCollections(db);
  const cols = await listCollections(db);
  const tones = await listTones(db);
  const id = (name: string) => String(cols.find((c) => c.name === name)!.id);
  expect(toneOfLink("playlist", id("v"), tones)).toBe("video");
  expect(toneOfLink("playlist", id("p"), tones)).toBe("audio");
  expect(toneOfLink("playlist", id("l"), tones)).toBe("pdf");
  expect(toneOfLink("pdf")).toBe("pdf");
});

test("las secciones toman el color de su sección", () => {
  expect(toneOfLink("seccion", "pdfs")).toBe("pdf");
  expect(toneOfLink("seccion", "videos")).toBe("audio");
});
