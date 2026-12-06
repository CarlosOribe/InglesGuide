# InglesGuide · Fase 3 — abrir Anki desde la rutina

Estado: borrador para aprobar. El usuario eligió el 2026-12-06 la opción 2 ("si me gustaria instalar el complemento").

## Por qué
El usuario estudia con mazos de Anki ya hechos. Cuando la rutina tiene una tarea de Anki, quiere abrirla desde la app, igual que abre un PDF o un episodio. Por ahora no busca nada más: más adelante puede venir otra funcionalidad.

## Objetivos
- **Abrir Anki desde la tarea.** El botón de una tarea `@anki:"Mazo"` en Hoy:
  - inicia el cronómetro, como cualquier tarea;
  - abre Anki, o trae su ventana al frente si ya está abierto;
  - si AnkiConnect está instalado, abre ese mazo (`guiDeckOverview`).
- **Sin AnkiConnect, todo sigue funcionando.** Se abre Anki en la lista de mazos, sin errores.
- **Autocompletado de mazos.** Con AnkiConnect, al escribir `@` en la Rutina se sugieren los mazos reales (`deckNames`) como `Anki · <mazo>`. Se insertan como `@anki:"<mazo>"`, con comillas si el nombre tiene espacios o `::`.
- **La tapa de la tarea.**
  - El botón dice "Abrir en Anki" y la tapa nombra el mazo.
  - Si Anki no está instalado, la tapa avisa: "No encuentro Anki en este equipo."

## No-objetivos
- Contar tarjetas pendientes.
- Marcar la tarea como hecha sola.
- Crear tarjetas.
- Leer o escribir la colección de Anki directamente.

## Anti-objetivos
- Tocar los datos de Anki: solo se usan `guiDeckOverview` y `deckNames`, que no escriben nada.
- Dejar la app colgada esperando a Anki.
- Abrir varias ventanas de Anki.

## Enfoques
1. **Elegido: Rust habla con AnkiConnect.** Los comandos `open_anki(deck)` y `anki_decks()` hablan HTTP mínimo con `127.0.0.1:8765` usando `std::net::TcpStream` (POST JSON, `Connection: close`) y lanzan `/usr/bin/anki`. Así se evita el CORS de AnkiConnect, cuyo origen permitido es `http://localhost` y no el de la ventana de Tauri.
2. Hacer `fetch` desde la interfaz. Se descartó porque obligaría al usuario a editar la configuración de CORS de AnkiConnect.
3. Agregar `reqwest` o `ureq`. Se descartó: es una dependencia para unas 30 líneas.

## Cómo funciona (decisiones del implementador)
- **`open_anki(deck: Option<String>)`:**
  1. Si AnkiConnect responde (`version`), llama a `guiDeckOverview(deck)` y lanza `anki` para traer la ventana al frente.
  2. Si no responde, lanza `anki` y luego reintenta AnkiConnect cada 500 ms, hasta 15 s. Si contesta, abre el mazo.
  3. Si `anki` no existe en el PATH, devuelve el error `"anki-no-instalado"`.
  - Todo esto corre en un hilo aparte: la ventana no espera.
- **`anki_decks()`:** devuelve `Vec<String>`. Si AnkiConnect no responde en 1 s, devuelve una lista vacía.
- **Tiempos:** conexión de 1 s y lectura de 3 s.
- **En la interfaz:**
  - `resolveLink` deja de devolver la vista "unavailable" para `anki`.
  - `TodayView.start` llama a `openAnki(link.target)` y se queda en Hoy.
- **Instalación:** el README explica cómo instalar AnkiConnect, con el código `2055492159`.
