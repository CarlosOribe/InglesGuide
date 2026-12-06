# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(App de escritorio Tauri v2 con WebKitGTK; la interfaz es web. Objetivo principal: Linux de escritorio, Wayland incluido.)

## Users

Una sola persona: el dueño del proyecto, hispanohablante, que estudia inglés por su cuenta todos los días. Conoce la sintaxis de la rutina (`@enlaces`) y el flujo de la app; no hace falta explicarlo en pantalla más allá de recordatorios breves.

Sesiones mixtas: un bloque principal largo (30–90 min) sentado en el escritorio, saltando entre PDF, audio/video y notas, más repasos cortos (10–20 min) repartidos en el día en los que entra, hace una tarea y sale.

## Product Purpose

Centro de mando personal para estudiar inglés a diario. Unifica en un solo lugar la planificación semanal, el consumo del material (PDFs, audios, videos locales; más adelante YouTube), la toma de notas, las tarjetas de Anki y el seguimiento de hábitos.

Éxito: abrir la app, ver qué toca hoy y entrar al recurso exacto en un clic; mantener la constancia día tras día.

## Positioning

Cada tarea del día enlaza al recurso exacto (un PDF en la última página leída, una carpeta de audios, un video, un mazo de Anki) y la app nunca toca los archivos originales: solo guarda referencias, progreso y notas. Todo local, offline y gratis.

## Operating Context

- Material disperso en carpetas del disco: libros y cuadernos en PDF, podcasts y audios, videos.
- Rutina semanal escrita en Markdown con encabezados de días (`## Lun–Vie`) y tareas `- [ ] 09:30 Título @pdf:12#last`.
- Durante el estudio: leer y responder ejercicios en PDF, escuchar/repetir audio (shadowing), anotar frases y llevarlas a Anki.
- Anki Desktop con AnkiConnect en la misma máquina (fase 3).

## Capabilities and Constraints

Fase 1 (hecha): biblioteca referenciada por carpetas con listas automáticas en orden natural y relocalización de archivos movidos; rutina en Markdown con perfiles y autocompletado `@`; checklist del día idempotente con tareas rápidas, vista de otros días y cronómetro por tarea; lector PDF con última página y zoom; reproductor local con cola por carpeta, auto-avanzar y posición guardada.

Fases siguientes: 2 anotaciones sobre PDF (coordenadas 0..1) y cuaderno de notas con `[MM:SS]`; 3 Anki (repaso, autocompletado de tarea al llegar a 0, captura de tarjetas); 4 bucle A–B, velocidades (0.75–1.5x) y YouTube con `yt-dlp`; 5 mapa de constancia de 84 días, rachas con umbral y distribución semanal del tiempo.

Restricciones: no destructivo (nunca copiar, mover ni modificar archivos del usuario); 100% local y $0; el cronómetro y el reloj de reproducción no deben re-renderizar vistas grandes cada segundo.

Terminología: Hoy, Rutina, Perfil, Biblioteca, Lista (por carpeta), Tarea rápida, Relocalizar, Racha.

## Brand Commitments

Nombre: InglesGuide. Interfaz en español; el contenido de estudio está en inglés. Sin logotipo ni identidad visual previa.

## Evidence on Hand

Ninguna (uso personal). No inventar testimonios, usuarios ni métricas.

## Product Principles

1. **Hoy primero:** lo primero que se ve es qué toca hoy y cómo empezarlo en un clic.
2. **Del plan al recurso sin fricción:** cada tarea lleva al material exacto, en el punto exacto.
3. **El material es del usuario:** la app referencia y recuerda; nunca altera archivos.
4. **Constancia visible:** el progreso del día y de la semana se nota sin buscarlo.
5. **Concentración al estudiar:** mientras se lee o escucha, la interfaz se retira.
