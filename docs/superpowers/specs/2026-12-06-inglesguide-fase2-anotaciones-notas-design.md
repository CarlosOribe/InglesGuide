# InglesGuide — Fase 2: Anotaciones en PDF y Cuaderno de notas (diseño)

**Fecha:** 2026-12-06 · **Spec de origen:** `resumen-proyecto/contexto-proyecto.md` §2.4 (capa de anotaciones) y §2.6 (cuaderno), §4 (tablas `pdf_annotations`, `study_notes`). **Sistema visual:** `inglesguide/DESIGN.md` ("Lecturas graduadas"). **Base:** Fase 1 en `main`.

## 1. Intención

La Fase 1 permite *abrir* el material. La Fase 2 permite *estudiar con él*. Se cubren dos usos:

- **Resolver los ejercicios del libro dentro de la app:** escribir la respuesta sobre el hueco ("has been raining") y resaltar lo importante, sin alterar nunca el PDF.
- **Tomar apuntes mientras se lee o escucha.** Las notas quedan pegadas al recurso, y un clic guarda el minuto exacto (`[MM:SS]`) o la página (`[p. 29]`). Esa marca sirve después para volver a ese punto.

Usuario único, en escritorio, con la UI en español (ver `inglesguide/PRODUCT.md`).

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos**
- Hay cuadros de texto escritos con el teclado sobre la página del PDF: crear, editar, mover y borrar.
- Hay resaltados rectangulares de 4 colores, que se crean arrastrando.
- Las anotaciones se alinean a cualquier zoom y tamaño de ventana porque usan coordenadas normalizadas `0..1` respecto a la página.
- Hay una nota Markdown por recurso y un cuaderno general, con guardado automático.
- Un botón o atajo inserta `[MM:SS]` en el reproductor o `[p. N]` en el lector. Ctrl+clic sobre una marca salta a ese punto.
- Una vista **Cuaderno** reúne todas las notas con búsqueda.

**No-objetivos (esta fase)**
- Escritura a mano alzada o con lápiz.
- Seleccionar o copiar el texto del PDF (capa de texto de PDF.js).
- El puente a Anki (enviar una línea como tarjeta). Es de la Fase 3; aquí solo se deja una nota plana y fácil de consumir.
- Exportar anotaciones o "imprimir con respuestas".
- Vista previa renderizada del Markdown. El editor es un `textarea` plano.
- Resaltar siguiendo las líneas de texto. Los resaltados son rectángulos libres.

**Anti-objetivos (fracasos aunque "funcione")**
- **Perder respuestas o notas** por quitar una carpeta, relocalizar un archivo o cerrar la app con cambios sin guardar.
- Modificar el PDF del usuario.
- Que anotar estorbe a leer: los modos deben ser obvios y la página no debe llenarse de controles.

## 3. Restricciones

- Mismo stack que la Fase 1: React 19, TS, Zustand, `Db` (`select`/`execute`) con migraciones TS. El esquema de esta fase va en **su propia migración** (versión 2). Pruebas con Vitest sobre `node:sqlite`.
- No se agregan dependencias nuevas.
- Se respeta `DESIGN.md`: Figtree, tonos por actividad, sin sombras duras ni kickers, foco visible, contraste ≥ 4.5:1 y `prefers-reduced-motion`.
- La app nunca escribe en archivos del usuario.

## 4. Enfoques considerados

| Enfoque | Qué cuesta | Decisión |
|---|---|---|
| **A. Elementos HTML posicionados en % encima del canvas** | Una capa `div` del tamaño de la página. Los cuadros son `textarea` o `div` reales y los resaltados son `div` semitransparentes. | **Elegido.** Edición de texto nativa (cursor, selección, IME, deshacer del campo), accesible, y escala sola con el zoom. |
| B. Dibujar las anotaciones en un segundo canvas | Hay que reimplementar el cursor, la selección y la edición de texto. | Descartado. |
| C. AnnotationEditor de PDF.js | Está pensado para guardar *dentro* del PDF, se estiliza mal y depende de partes internas que cambian entre versiones (ya cambió la API entre la 5 y la 6). | Descartado. |

Para el cuaderno se eligió un `textarea` Markdown, igual que el editor de Rutina. Se descartó un editor enriquecido (TipTap/CodeMirror) porque suma una dependencia y su peso para un beneficio que esta fase no necesita.

El usuario eligió la escritura con teclado y delegó el resto de las decisiones de cómo construirlo.

## 5. Diseño

### 5.1 Datos (migración 2)

```sql
CREATE TABLE pdf_annotations (
  id INTEGER PRIMARY KEY,
  media_id INTEGER NOT NULL,           -- sin FOREIGN KEY ... ON DELETE CASCADE (ver 5.4)
  page INTEGER NOT NULL,               -- 1-based
  kind TEXT NOT NULL CHECK (kind IN ('text','highlight')),
  rects_json TEXT NOT NULL,            -- [[x,y,w,h], ...] en 0..1 respecto a la página; 'text' usa 1 rect
  text TEXT,                           -- solo 'text'
  color TEXT NOT NULL,                 -- clave de paleta: 'ink' | 'yellow' | 'green' | 'pink' | 'blue'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX pdf_annotations_page ON pdf_annotations(media_id, page);

CREATE TABLE study_notes (
  key TEXT PRIMARY KEY,                -- 'media:<id>' | 'general'
  body TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE media_items ADD COLUMN removed INTEGER NOT NULL DEFAULT 0;
```

`rects_json` es un arreglo, aunque hoy cada anotación tenga un solo rectángulo, para que un resaltado multilínea futuro no requiera otra migración.

Repositorios nuevos:
- `pdf/annotationsRepo.ts`: `listAnnotations(db, mediaId, page)`, `createAnnotation`, `updateAnnotation(id, patch)`, `deleteAnnotation`, `restoreAnnotation(row)` (para deshacer) y `annotatedPages(db, mediaId)`.
- `notes/notesRepo.ts`: `getNote(db, key)`, `saveNote(db, key, body)` (un `body` vacío borra la fila), `listNotes(db, q?)` (une con `media_items` para título y tipo, ordena `general` primero y luego por `updated_at` descendente) y `noteKeyFor(mediaId)`.

### 5.2 Anotaciones en el lector PDF

**Barra del lector.** Se agrega un grupo de herramientas a la barra existente (`pdf.css`), con botones `aria-pressed` e iconos lucide:

```
← Volver  English Grammar in Use   [‹] [ 29 ] / 120 [›]   | ↖ Leer  T Texto  ▮ Resaltar ●●●● | 👁 Ocultar respuestas |  − 100 % +  | ✎ Notas
```

(El ojo y el lápiz de este boceto solo representan los iconos lucide `Eye`/`EyeOff` y `NotebookPen`; en la UI no se usan emojis.)

- **Leer** (por defecto, tecla `V`): seleccionar, mover y editar anotaciones; las flechas cambian de página como hoy.
- **Texto** (`T`): clic en la página → se crea un cuadro en ese punto, ya enfocado. Al salir del campo se guarda; si quedó vacío, se descarta. `Esc` sale del campo.
- **Resaltar** (`H`): arrastrar dibuja un rectángulo del color elegido (amarillo por defecto; los 4 colores son puntos seleccionables). Un arrastre menor a ~4 px se ignora.
- Los atajos se ignoran mientras el foco está en un campo de texto, igual que la navegación con flechas actual.

**Cuadros de texto**
- Tinta **azul bolígrafo** (`color: 'ink'`, un azul tipo #1d4fd8 a validar con contraste ≥ 4.5 sobre blanco) para distinguir tu letra de lo impreso. Fondo transparente y borde punteado solo al pasar el cursor o seleccionarlo.
- El cuadro crece en ancho con el texto hasta el borde de la página y luego hace salto de línea.
- **Tamaño de letra fijo para todas las respuestas:** 1.4 % de la altura de la página (≈ 12 pt en A4). Es una constante en el código y escala con el zoom. El rectángulo guardado es solo posición y caja visible: `x,y` es la esquina, `w` el ancho y `h` la altura que resulte de las líneas. Si algún día hace falta un tamaño por cuadro, será una columna nueva.
- En modo Leer: clic edita, arrastrar desde el borde mueve, y `Supr` con el cuadro seleccionado (sin estar editando) lo borra.

**Resaltados:** `div` con el color al ~35 % de opacidad y `mix-blend-mode: multiply` para no tapar el texto. En modo Leer, clic selecciona y `Supr` borra.

**Deshacer:** `Ctrl+Z` fuera de un campo de texto revierte la última acción de la sesión: crear, borrar o mover. Es una pila en memoria por documento abierto y se vacía al cambiar de PDF.

**Ocultar respuestas:** un interruptor oculta los cuadros de texto pero no los resaltados, para rehacer un ejercicio. Es un estado de la sesión y no se persiste.

**Escala:** la capa es un `div` absoluto con el mismo tamaño CSS del canvas. Cada anotación usa `left/top/width/height` en `%`. Las anotaciones de la página se cargan al cambiar de página. El guardado es inmediato al confirmar cada acción, no hay debounce sobre anotaciones.

**Accesibilidad:** cada cuadro es un campo con `aria-label="Respuesta"`. La capa tiene `role="group"` y `aria-label="Anotaciones de la página N"`. Los resaltados no son focos de tabulación; se seleccionan con el mouse y se navegan con `Tab` solo cuando hay uno seleccionado (decisión del implementador si complica).

### 5.3 Cuaderno de notas

**Panel lateral en el lector y el reproductor.** El botón "Notas" (o `Ctrl+.`) abre un panel a la derecha, de ~24 rem, que empuja el contenido en lugar de taparlo. Su estado abierto o cerrado se recuerda en `app_settings`. El panel tiene dos pestañas, **Este recurso** y **General**, y en cada una:
- un `textarea` con la fuente de la UI (no monoespaciada);
- guardado automático con debounce de ~800 ms, y además al cambiar de pestaña o de recurso, al desmontar la vista y en `onCloseRequested` de la ventana. Se usa el mismo patrón de "guardar cambios pendientes" que Rutina;
- una línea de estado: "Guardado" o "Guardando…";
- el botón **Insertar marca** (`Ctrl+M`):
  - en el reproductor inserta `[MM:SS]` (`[H:MM:SS]` si dura más de una hora) con el tiempo actual, en el cursor y en una línea nueva si la línea actual no está vacía. No pausa;
  - en el lector inserta `[p. N]` con la página actual;
- la ayuda "Ctrl+clic en una marca para saltar a ese punto".

**A qué recurso pertenece "Este recurso":** en el reproductor, la pestaña sigue a la pista que suena. Al cambiar de pista (manual o con "Pasar solo al siguiente") se guarda al instante la nota saliente y se carga la de la nueva pista. El encabezado del panel muestra el título de la pista ("Notas · ep4") para que siempre se vea dónde se escribe. Así una marca `[MM:SS]` cae siempre en la nota del archivo cuyo tiempo indica.

**Pestaña General:** "Insertar marca" está deshabilitado, con la ayuda "Las marcas se guardan en la nota de un recurso", porque una marca sin recurso no puede saltar a ningún lado. El formato de marca es solo `[MM:SS]`, `[H:MM:SS]` y `[p. N]`, y queda fijo para la Fase 3.

**Saltar desde una marca:** con Ctrl+clic dentro del `textarea`, si el cursor queda sobre `[MM:SS]` o `[p. N]`, el reproductor salta al tiempo o el lector a la página. En el cuaderno general o la vista Cuaderno, la marca necesita saber de qué recurso es; ahí solo funciona en notas de recurso y abre ese recurso en ese punto.

**Vista Cuaderno.** Se agrega una cuarta pestaña en la barra superior, "Cuaderno", con el icono `NotebookText` (Rutina ya usa `NotebookPen`). Tiene dos columnas:
- a la izquierda, un buscador y la lista de notas: "General" primero, luego una por recurso con nota no vacía. Cada una muestra el color de lomo de su tipo, el título y la fecha relativa ("hoy", "hace 3 días");
- a la derecha, el editor de la nota elegida, con un botón "Abrir recurso".
- Estado vacío: "Todavía no tomaste notas. Abre un PDF o un episodio y pulsa Notas."

**Desde la Biblioteca y Hoy:** las tapas de recursos con nota o anotaciones muestran un pequeño indicador (icono `NotebookPen` o `Highlighter` con conteo). Es decisión del implementador si cabe sin recargar la tapa.

### 5.4 Que nunca se pierdan respuestas ni notas

- `pdf_annotations.media_id` y `study_notes.key` **no** llevan `ON DELETE CASCADE`.
- **"Quitar carpeta"** deja de borrar filas de `media_items`: las marca `removed = 1`. Las consultas de Biblioteca, listas, sugerencias de `@` y re-escaneo ignoran las filas `removed`. Si el usuario vuelve a agregar esa carpeta, `importScan` (que hace upsert por `path`) pone `removed = 0` y el recurso recupera su id, su progreso, sus anotaciones y sus notas.
- **Relocalizar sobre una ruta ya indexada** (hoy borra el ítem duplicado): antes de borrar el duplicado, se mueven sus anotaciones y su nota al ítem que se conserva, concatenando las notas si ambas tienen texto.
- Un recurso `is_missing` conserva todo; el lector muestra el aviso de relocalizar como hoy.
- **Recursos ocultos (`removed = 1`) siguen alcanzables por sus notas:**
  - `listNotes` los incluye con la marca "Quitado de la biblioteca", y la nota se puede leer y editar.
  - "Abrir recurso" y Ctrl+clic sobre sus marcas quedan deshabilitados. Lo explica un texto: "Vuelve a agregar su carpeta para abrirlo; sus respuestas y notas se conservan".
  - Si un enlace de rutina (`@pdf:12`) apunta a un recurso oculto, el lector y el reproductor muestran ese mismo aviso en lugar de intentar abrir el archivo. Por eso no hace falta tocar el permiso de acceso a archivos (`restoreAssetScope` sigue leyendo solo los no ocultos).
  - `getMedia` devuelve la fila con `removed`, y cada vista decide qué hacer con ella. `listMedia` y las listas filtran `removed = 0`.
- El cuaderno guarda antes de cerrar la ventana.

### 5.5 Preview de desarrollo

`src/dev/preview.ts` siembra algunas anotaciones en el PDF de muestra, como respuestas en los huecos de la página 1 y un resaltado, y una nota con marcas para el episodio 4. Así se pueden capturar y revisar las pantallas.

## 6. Pruebas (lo que debe quedar cubierto)

- Repos: CRUD de anotaciones por página, `restoreAnnotation`, `annotatedPages`, `saveNote` con cuerpo vacío que borra y `listNotes` con su orden y búsqueda.
- Migración 2 sobre una base de la fase 1 con datos: conserva filas y agrega `removed = 0`.
- **No se pierde nada:**
  - al quitar y volver a agregar una carpeta se conservan el id y las anotaciones;
  - al relocalizar sobre un duplicado se mueven anotaciones y nota.
- Funciones puras:
  - conversión de píxeles a `0..1` y de vuelta;
  - `formatStamp(segundos)`;
  - `insertStamp(texto, cursor, marca)`, que agrega salto de línea si hace falta;
  - `stampAt(texto, posición)`, que reconoce `[MM:SS]`, `[H:MM:SS]` y `[p. N]`.
- Componente (Testing Library):
  - en modo Texto, un clic crea un campo enfocado; al perder el foco con texto se guarda y vacío se descarta;
  - `Supr` borra y `Ctrl+Z` restaura;
  - "Ocultar respuestas" oculta los cuadros;
  - el botón Insertar marca inserta el tiempo del reproductor;
  - el guardado automático persiste tras el debounce y al desmontar.

## 7. Decisiones tomadas por el diseñador (para que el usuario las revise)

1. Tinta azul bolígrafo para las respuestas.
2. 4 colores de resaltado: amarillo, verde, rosa y azul.
3. "Ocultar respuestas" para rehacer ejercicios. No estaba en el spec; es barato y muy útil para estudiar idiomas.
4. Marcas `[p. N]` en PDF además de `[MM:SS]`.
5. Una cuarta pestaña "Cuaderno" en la barra superior. Rutina ya usa `NotebookPen`, así que Cuaderno usa `NotebookText`.
6. Panel de notas que empuja el contenido, con su estado recordado.
7. Insertar marca no pausa el reproductor. El spec dice "al pausar"; se permite en cualquier momento.
8. "Quitar carpeta" pasa de borrar a ocultar (5.4).
9. Deshacer solo para crear, borrar y mover, y solo en la sesión.
10. Las notas de recursos quitados siguen visibles y editables en Cuaderno, pero el recurso no se abre hasta volver a agregar su carpeta.
11. En el reproductor, la nota sigue a la pista que suena.
12. Tamaño de letra único para todas las respuestas.
13. Sin marcas en el cuaderno General.

## 8. Lo que queda al implementador

- Proteger el `ALTER TABLE` de la migración 2 (el runner no usa transacciones), por ejemplo comprobando `pragma_table_info` antes.
- La geometría exacta del cuadro de texto (padding, crecimiento) y el agarre para moverlo.
- El tono exacto de la tinta y de los resaltados, validando el contraste.
- Los nombres internos de componentes y stores.
- Si los indicadores en las tapas entran sin recargarlas (5.3).
- La navegación con teclado entre resaltados (5.2).
