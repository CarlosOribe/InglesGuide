import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { cueAt, parseSubtitles, wordAt } from "./subtitles";

test("VTT con cabecera, NOTE y ajustes de posición", () => {
  const vtt = `WEBVTT
Kind: captions
Language: en

NOTE esto es un comentario
que ocupa dos líneas

intro
00:00:01.200 --> 00:00:03.360 align:start position:0%
All right, so here we are, in front of the
<i>elephants</i>

01:02.500 --> 01:04.000
Short form`;
  expect(parseSubtitles(vtt)).toEqual([
    { start: 1.2, end: 3.36, text: "All right, so here we are, in front of the elephants" },
    { start: 62.5, end: 64, text: "Short form" },
  ]);
});

test("SRT con varias líneas", () => {
  const srt = "1\r\n00:00:01,200 --> 00:00:03,360\r\nHello there\r\nmy friend\r\n\r\n2\r\n00:01:00,000 --> 00:01:02,000\r\nBye\r\n";
  expect(parseSubtitles(srt)).toEqual([
    { start: 1.2, end: 3.36, text: "Hello there my friend" },
    { start: 60, end: 62, text: "Bye" },
  ]);
});

test("subtítulos automáticos de YouTube sin repeticiones", () => {
  const cues = parseSubtitles(readFileSync("src/test/fixtures/yt-auto.vtt", "utf8"));
  expect(cues.slice(0, 3).map((c) => c.text)).toEqual([
    "Hola a todos cómo están Soy Miguel soy",
    "tu nuevo maestro de idiomas y bueno hoy",
    "vamos a empezar con la primera sesión",
  ]);
  expect(cues[0]).toMatchObject({ start: 0, end: 1.87 });
  for (let i = 1; i < cues.length; i++) expect(cues[i].text).not.toBe(cues[i - 1].text);
  expect(cues.some((c) => c.text.includes("<"))).toBe(false);
  expect(cues.every((c) => c.end - c.start >= 0.05 && c.text.trim())).toBe(true);
});

test("cueAt encuentra la frase activa o -1 en los huecos", () => {
  const cues = [
    { start: 1, end: 2, text: "a" },
    { start: 3, end: 4, text: "b" },
  ];
  expect(cueAt(cues, 0.5)).toBe(-1);
  expect(cueAt(cues, 1)).toBe(0);
  expect(cueAt(cues, 2.5)).toBe(-1);
  expect(cueAt(cues, 3.9)).toBe(1);
  expect(cueAt([], 1)).toBe(-1);
  const many = Array.from({ length: 2000 }, (_, i) => ({ start: i, end: i + 0.9, text: String(i) }));
  expect(cueAt(many, 1234.5)).toBe(1234);
});

test("wordAt reparte la frase según el largo de cada palabra", () => {
  const cue = { start: 10, end: 12, text: "Come up with an idea" };
  expect(wordAt(cue, 9.9)).toBe(-1);
  expect(wordAt(cue, 10)).toBe(0);
  expect(wordAt(cue, 10.5)).toBe(1);
  expect(wordAt(cue, 11.95)).toBe(4);
  expect(wordAt(cue, 12)).toBe(-1);
});

test("lee la hora de cada palabra (whisper con DTW y automáticos de YouTube)", () => {
  const ours = parseSubtitles(`WEBVTT

00:00:05.460 --> 00:00:07.360
She's <00:00:05.680>a <00:00:06.060>teacher.
`);
  expect(ours).toEqual([{ start: 5.46, end: 7.36, text: "She's a teacher.", words: [5.46, 5.68, 6.06] }]);
  expect([5.5, 5.7, 6.1, 7.3].map((t) => wordAt(ours[0], t))).toEqual([0, 1, 2, 2]);

  // YouTube repite la línea anterior y marca cada palabra con <c>.
  const yt = parseSubtitles(`WEBVTT

00:00:01.000 --> 00:00:03.000
hello<00:00:01.500><c> there</c>

00:00:03.000 --> 00:00:05.000
hello there
come<00:00:03.400><c> on</c><00:00:03.900><c> in</c>
`);
  expect(yt.map((c) => c.words)).toEqual([[1, 1.5], [3, 3.4, 3.9]]);
  expect(yt[1].text).toBe("come on in");
});

test("sin marcas por palabra no hay words y se estima", () => {
  const [c] = parseSubtitles("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nFirst line\n");
  expect(c.words).toBeUndefined();
  expect(wordAt(c, 1.9)).toBe(1);
});
