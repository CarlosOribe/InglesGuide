import { beforeEach, expect, test } from "vitest";
import type { Db } from "../db/db";
import { openMemoryDb } from "../test/nodeDb";
import { setSetting } from "../library/libraryRepo";
import { DEFAULT_COLORS, loadAppearance, resetColors, setDesign, setFurniture, setMotion, setPaper, setSpineStyle, setToneColor, textOn, useAppearance } from "./appearance";

let db: Db;
beforeEach(async () => {
  db = await openMemoryDb();
  useAppearance.setState({ spine: "liso", motion: "system", colors: {} });
  document.documentElement.removeAttribute("style");
});

test("lo elegido se guarda y se recupera al abrir", async () => {
  await setSpineStyle(db, "clasico");
  await setMotion(db, "reduced");
  useAppearance.setState({ spine: "liso", motion: "system" });
  await loadAppearance(db);
  expect(useAppearance.getState()).toMatchObject({ spine: "clasico", motion: "reduced" });
  expect(document.documentElement.dataset.motion).toBe("reduced");
});

test("un valor guardado desconocido o roto vuelve al de por defecto", async () => {
  await setSetting(db, "spine_style", "papiro");
  await db.execute("INSERT INTO app_settings (key, value) VALUES ('motion', '{roto')");
  await loadAppearance(db);
  expect(useAppearance.getState()).toMatchObject({ spine: "liso", motion: "system" });
});

test("el texto sobre el lomo es el de más contraste: los colores originales quedan como estaban", () => {
  expect(textOn(DEFAULT_COLORS.pdf)).toBe("#fff");
  expect(textOn(DEFAULT_COLORS.libre)).toBe("#fff");
  expect(textOn(DEFAULT_COLORS.anki)).toBe("var(--navy)");
  expect(textOn("#ffffff")).toBe("var(--navy)");
  expect(textOn("#000000")).toBe("#fff");
});

test("un color elegido se aplica, se guarda y se recupera; restablecer lo quita", async () => {
  await setToneColor(db, "pdf", "#E0F0A0");
  const st = document.documentElement.style;
  expect(st.getPropertyValue("--c-pdf")).toBe("#e0f0a0");
  expect(st.getPropertyValue("--on-pdf")).toBe("var(--navy)");
  useAppearance.setState({ colors: {} });
  await loadAppearance(db);
  expect(useAppearance.getState().colors).toEqual({ pdf: "#e0f0a0" });

  await setToneColor(db, "pdf", null);
  expect(st.getPropertyValue("--c-pdf")).toBe("");
  await setToneColor(db, "anki", "#123456");
  await resetColors(db);
  expect(st.getPropertyValue("--anki-text-light")).toBe("");
  await loadAppearance(db);
  expect(useAppearance.getState().colors).toEqual({});
});

test("colores guardados inválidos o iguales al original se ignoran", async () => {
  await setSetting(db, "tone_colors", { pdf: "rojo", audio: DEFAULT_COLORS.audio, video: "#abcdef", otro: "#000000" });
  await loadAppearance(db);
  expect(useAppearance.getState().colors).toEqual({ video: "#abcdef" });
});

test("el papel del PDF se guarda y se carga; uno inválido vuelve a normal", async () => {
  const db = await openMemoryDb();
  await setPaper(db, "noche");
  useAppearance.setState({ paper: "normal" });
  await loadAppearance(db);
  expect(useAppearance.getState().paper).toBe("noche");
  await setSetting(db, "pdf_paper", "fucsia");
  await loadAppearance(db);
  expect(useAppearance.getState().paper).toBe("normal");
});

test("el estante se guarda junto y descarta valores raros", async () => {
  const db = await openMemoryDb();
  await setFurniture(db, { wood: "oscura", decor: true });
  useAppearance.setState({ furniture: { wood: "liso", wall: "lisa", bookends: false, decor: false } });
  await loadAppearance(db);
  expect(useAppearance.getState().furniture).toEqual({ wood: "oscura", wall: "lisa", bookends: false, decor: true });
  await setSetting(db, "shelf_furniture", { wood: "plástico", wall: "ladrillo", bookends: "sí" });
  await loadAppearance(db);
  expect(useAppearance.getState().furniture).toEqual({ wood: "liso", wall: "ladrillo", bookends: false, decor: false });
});

test("el diseño se guarda, se aplica a la raíz y uno desconocido vuelve a clásico", async () => {
  const db = await openMemoryDb();
  await setDesign(db, "salidas");
  expect(document.documentElement.dataset.design).toBe("salidas");
  useAppearance.setState({ design: "clasico" });
  await loadAppearance(db);
  expect(useAppearance.getState().design).toBe("salidas");
  await setSetting(db, "design", "vaporwave");
  await loadAppearance(db);
  expect(useAppearance.getState().design).toBe("clasico");
  expect(document.documentElement.dataset.design).toBe("clasico");
});

test("el diseño fichero se guarda y se aplica a la raíz", async () => {
  const db = await openMemoryDb();
  await setDesign(db, "fichero");
  expect(document.documentElement.dataset.design).toBe("fichero");
  useAppearance.setState({ design: "clasico" });
  await loadAppearance(db);
  expect(useAppearance.getState().design).toBe("fichero");
});

test("el diseño pizarra se guarda y se aplica a la raíz", async () => {
  const db = await openMemoryDb();
  await setDesign(db, "pizarra");
  expect(document.documentElement.dataset.design).toBe("pizarra");
  useAppearance.setState({ design: "clasico" });
  await loadAppearance(db);
  expect(useAppearance.getState().design).toBe("pizarra");
});
