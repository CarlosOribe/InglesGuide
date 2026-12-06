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
| `@playlist:<id>` | Una lista por carpeta: audios y videos en el reproductor; en una carpeta de PDFs, el primer libro sin terminar |
| `@seccion:pdfs` / `@seccion:videos` | Esa sección de la biblioteca |
| `@anki:"<mazo>"` | Anki, directo en ese mazo (con AnkiConnect; sin él, en la lista de mazos) |
| `@libre` | Tarea sin recurso |

Escribe `@` en el editor para ver sugerencias con tus archivos reales. Los nombres con espacios van entre comillas.

Como en Obsidian, Enter al final de una tarea empieza la siguiente con `- [ ] `; Enter en una línea que solo tiene `- [ ] ` sale de la lista. Ctrl+Z lo deshace.

## Anki

Una tarea `@anki:"Mazo"` abre Anki (o lo trae al frente) en ese mazo y arranca el cronómetro. Para ir directo al mazo y ver tus mazos en el autocompletado de `@`, instala el complemento **AnkiConnect**: en Anki, Herramientas → Complementos → Obtener complementos…, código `2055492159`, y reinicia Anki. Sin él, la tarea abre Anki en la lista de mazos. La app solo pide a Anki la lista de mazos y que muestre uno: nunca modifica tu colección.

## Anotaciones y notas

- **En el PDF**: elige *Texto* (T) y haz clic sobre un hueco para escribir la respuesta en tinta azul; *Resaltar* (H) y arrastra para resaltar (amarillo, verde, rosa o azul); *Leer* (V) para mover o seleccionar. Supr borra lo seleccionado y Ctrl+Z deshace. El ojo oculta tus respuestas para volver a hacer el ejercicio. Todo se guarda aparte: el archivo PDF nunca se modifica.
- **Notas**: el botón *Notas* (Ctrl+.) abre el panel junto al lector o al reproductor. Se guarda solo. Ctrl+M inserta una marca con el minuto (`[03:14]`) o la página (`[p. 29]`); Ctrl+clic sobre una marca salta a ese punto. La pestaña *General* es un cuaderno que no depende de ningún recurso.
- **Cuaderno**: la cuarta pestaña reúne todas las notas, con búsqueda.
- **Quitar carpeta** no borra nada: los recursos se ocultan y sus respuestas y notas vuelven si agregas la carpeta otra vez.
- **Tema**: el ícono de la barra superior alterna Sistema → Claro → Oscuro.

| Atajo | Acción |
|---|---|
| V / T / H | Leer / Texto / Resaltar (en el lector) |
| Supr, Ctrl+Z | Borrar lo seleccionado, deshacer |
| Esc | Terminar de escribir una respuesta |
| Ctrl+. | Abrir o cerrar las notas |
| Ctrl+M | Insertar marca de tiempo o página |
| Ctrl+clic | Saltar a la marca |

## Fases

1. **Base usable** (hecha): biblioteca, rutina, checklist con cronómetro, lector PDF, reproductor local.
2. **Anotaciones y notas** (hecha): respuestas y resaltados sobre el PDF, panel de notas con marcas `[MM:SS]`, Cuaderno y modo oscuro.
3. **Anki** (hecha): abrir Anki en el mazo de la tarea y autocompletar mazos.
4. Bucle A–B, velocidades y YouTube con `yt-dlp`.
5. Mapa de constancia de 84 días, rachas y distribución de tiempo.
