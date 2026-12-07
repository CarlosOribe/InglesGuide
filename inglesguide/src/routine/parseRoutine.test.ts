import { describe, expect, test } from "vitest";
import { parseLink, parseRoutine } from "./parseRoutine";

const EJEMPLO = `## Lun–Vie
- [ ] 09:30 Gramática Unidad 14 @pdf:12#last
- [ ] 10:00 Repaso @anki:"Inglés::Phrasal verbs"
## Sáb
- [ ] Podcast @playlist:3
## Lun–Dom
- [ ] Leer 10 min @libre
`;

describe("parseLink", () => {
  test("pdf con ancla", () => {
    expect(parseLink("@pdf:12#last")).toEqual({ kind: "pdf", target: "12", anchor: "last" });
    expect(parseLink("@pdf:12#p29")).toEqual({ kind: "pdf", target: "12", anchor: "p29" });
  });
  test("target entre comillas", () => {
    expect(parseLink('@anki:"Inglés::Phrasal verbs"')).toEqual({ kind: "anki", target: "Inglés::Phrasal verbs", anchor: null });
  });
  test("recurso de una sección por su nombre", () => {
    expect(parseLink('@seccion:pdfs:"Gimnasia Gramatical (Básico)"')).toEqual({ kind: "seccion", target: "pdfs", anchor: "Gimnasia Gramatical (Básico)" });
    expect(parseLink("@seccion:pdfs")).toEqual({ kind: "seccion", target: "pdfs", anchor: null });
    expect(parseLink('@seccion:otra:"X"')).toBeNull();
    expect(parseLink('@pdf:1:"X"')).toBeNull();
    const r = parseRoutine('## Lun\n- [ ] Lectura específica @seccion:pdfs:"Gimnasia Gramatical (Básico)"');
    expect(r.errors).toEqual([]);
    expect(r.blocks[0]).toMatchObject({ title: "Lectura específica", link: { kind: "seccion", target: "pdfs", anchor: "Gimnasia Gramatical (Básico)" } });
  });
  test("libre sin target", () => {
    expect(parseLink("@libre")).toEqual({ kind: "libre", target: null, anchor: null });
  });
  test("tipo desconocido o sin target", () => {
    expect(parseLink("@foo:1")).toBeNull();
    expect(parseLink("@pdf")).toBeNull();
  });
});

describe("parseRoutine", () => {
  test("rango expande días", () => {
    const { blocks, errors } = parseRoutine(EJEMPLO);
    expect(errors).toEqual([]);
    expect(blocks).toHaveLength(18);
    expect(blocks.filter((b) => b.dayOfWeek === 5).map((b) => b.title)).toEqual(["Podcast", "Leer 10 min"]);
    expect(blocks.filter((b) => b.dayOfWeek === 6).map((b) => b.title)).toEqual(["Leer 10 min"]);
    expect(blocks[0]).toMatchObject({ dayOfWeek: 0, time: "09:30", title: "Gramática Unidad 14", link: { kind: "pdf", target: "12", anchor: "last" } });
  });

  test("hora opcional", () => {
    const { blocks } = parseRoutine("## Lun\n- [ ] Podcast @playlist:3");
    expect(blocks[0]).toMatchObject({ time: null, title: "Podcast", link: { kind: "playlist", target: "3" } });
  });

  test("acentos y guion simple en encabezados", () => {
    const { blocks, errors } = parseRoutine("## Mie-Sab\n- [ ] X");
    expect(errors).toEqual([]);
    expect(blocks.map((b) => b.dayOfWeek)).toEqual([2, 3, 4, 5]);
  });

  test("lista de días separada por comas", () => {
    const { blocks, errors } = parseRoutine("## Lun, Mié, Vie\n- [ ] X");
    expect(errors).toEqual([]);
    expect(blocks.map((b) => b.dayOfWeek)).toEqual([0, 2, 4]);
  });

  test("nombres completos de día", () => {
    expect(parseRoutine("## Lunes–Miércoles\n- [ ] X").blocks.map((b) => b.dayOfWeek)).toEqual([0, 1, 2]);
  });

  test("encabezados ambiguos son error, no lunes", () => {
    for (const h of ["## Lunch", "## Lunes y miércoles"]) {
      const { blocks, errors } = parseRoutine(h + "\n- [ ] X");
      expect(blocks).toEqual([]);
      expect(errors[0].line).toBe(1);
    }
  });

  test("tarea antes de encabezado es error", () => {
    const { blocks, errors } = parseRoutine("- [ ] Suelta\n## Lun\n- [ ] Ok");
    expect(blocks).toHaveLength(1);
    expect(errors).toEqual([{ line: 1, message: expect.any(String) }]);
  });

  test("encabezado inválido es error", () => {
    const { errors } = parseRoutine("## Feriado\n- [ ] X");
    expect(errors.map((e) => e.line)).toEqual([1, 2]);
  });

  test("enlace desconocido: error pero conserva la tarea", () => {
    const { blocks, errors } = parseRoutine("## Lun\n- [ ] Algo @foo:1");
    expect(errors).toEqual([{ line: 2, message: expect.any(String) }]);
    expect(blocks[0]).toMatchObject({ title: "Algo @foo:1", link: null });
  });

  test("tarea marcada [x] también cuenta", () => {
    expect(parseRoutine("## Lun\n- [x] Hecha").blocks).toHaveLength(1);
  });

  test("blockKey único con líneas repetidas", () => {
    const { blocks } = parseRoutine("## Lun\n- [ ] Igual\n- [ ] Igual");
    expect(blocks[0].blockKey).not.toBe(blocks[1].blockKey);
    expect(blocks[1].blockKey).toBe(blocks[0].blockKey + "|2");
  });

  test("blockKey estable si cambia el orden", () => {
    const a = parseRoutine("## Lun\n- [ ] A\n- [ ] B").blocks;
    const b = parseRoutine("## Lun\n- [ ] B\n- [ ] A").blocks;
    expect(a.find((x) => x.title === "A")!.blockKey).toBe(b.find((x) => x.title === "A")!.blockKey);
  });
});

test("a un enlace sin destino le explica qué falta", () => {
  const r = parseRoutine("## Lun\n- [ ] Repaso @anki\n- [ ] Leer @pdf");
  expect(r.errors.map((e) => e.message)).toEqual(['Falta el mazo: @anki:"Nombre del mazo"', "Falta el recurso: @pdf:<número>"]);
});
