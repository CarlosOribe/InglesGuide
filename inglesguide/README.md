# InglesGuide

Centro de mando personal para estudiar inglés todos los días. App de escritorio local (Tauri v2 + React), sin servicios externos y sin costo. Nunca copia, mueve ni modifica tus archivos: solo guarda sus rutas y tu progreso.

## Requisitos (Linux)

- Node ≥ 22 y pnpm
- Rust estable
- WebKitGTK 4.1 (`webkit2gtk-4.1`)
- GStreamer para reproducir video y audio: `gst-plugins-base`, `gst-plugins-good`, `gst-plugins-bad`, `gst-libav` (sin ellos, MKV y algunos códecs no se reproducen)

## Uso

```bash
pnpm install
pnpm tauri dev      # abrir la app en modo desarrollo
pnpm test           # tests de TypeScript (Vitest)
cd src-tauri && cargo test   # tests de Rust
pnpm tauri build    # paquetes en src-tauri/target/release/bundle/
```

La base de datos vive en `~/.config/com.inglesguide.app/inglesguide-v2.db`.

## Formato de la rutina

Cada encabezado `##` indica los días de las tareas que siguen: un día (`## Lun` o `## Lunes`), un rango (`## Lun–Vie`), una lista (`## Lun, Mié, Vie`) o toda la semana (`## Lun–Dom`). Un encabezado que no se entiende da error; nunca se adivina el día. Cada tarea es `- [ ]`, una hora opcional, el título y un `@enlace` opcional al final.

```markdown
## Lun–Vie
- [ ] 09:30 Gramática Unidad 14 @pdf:12#last
- [ ] 10:00 Repaso @anki:"Inglés::Phrasal verbs"
## Sáb
- [ ] Podcast @playlist:3
## Lun–Dom
- [ ] Leer 10 min @libre
```

| Enlace | Abre |
|---|---|
| `@pdf:<id>#last` / `@pdf:<id>#p29` | El PDF en la última página leída o en la página 29 |
| `@video:<id>` / `@audio:<id>` | Ese archivo en el reproductor, con su carpeta como cola |
| `@playlist:<id>` | Una lista por carpeta |
| `@seccion:pdfs` / `@seccion:videos` | Esa sección de la biblioteca |
| `@anki:<mazo>` | (Fase 3) — por ahora muestra un aviso |
| `@libre` | Tarea sin recurso |

Escribe `@` en el editor para ver sugerencias con tus archivos reales. Los nombres con espacios van entre comillas.

## Fases

1. **Base usable** (hecha): biblioteca, rutina, checklist con cronómetro, lector PDF, reproductor local.
2. Anotaciones sobre PDF y cuaderno de notas con marcas `[MM:SS]`.
3. Integración con Anki (AnkiConnect).
4. Bucle A–B, velocidades y YouTube con `yt-dlp`.
5. Mapa de constancia de 84 días, rachas y distribución de tiempo.
