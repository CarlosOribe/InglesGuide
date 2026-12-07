# InglesGuide · Configuración, parte 4: portadas (diseño)

Estado: la idea la aprobó el usuario en el mapa de Configuración («si me parece»). El detalle lo propone el agente.

## Intención
Que la tapa de cada tarea de Hoy muestre de qué material se trata, como la portada de un libro.

## Qué se construye
- **Qué imagen se usa:**
  - **PDF:** su primera página.
  - **Estante de PDFs:** la del libro que sigue.
  - **Video local:** un cuadro del minuto 1, o del inicio si es más corto.
  - **Audio:** la carátula que trae el mp3, si la tiene.
  - **YouTube:** su miniatura, descargada una vez.
  - **Lista:** la portada del episodio que sigue.
  - **Lo demás** (Anki, libre, secciones sin nombre, audios sin carátula): la tapa ilustrada de hoy, con color, ícono y título.
- **Dónde se ve:**
  - En la tapa que se abre al sacar el libro, la imagen ocupa toda la tapa y el título va encima.
  - En la tarjeta abierta, una miniatura al costado del título.

## Reglas
- Las portadas se generan una sola vez y se guardan en la caché de la app (`covers/`), nunca junto a tus archivos.
- Si un archivo no tiene imagen (un audio sin carátula), se recuerda, para no volver a intentarlo cada vez.
- La imagen nunca frena la tapa: si todavía no está lista, se ve la ilustrada y la imagen aparece al llegar.

## Enfoques
- **Elegido:** `pdftoppm` (poppler, ya instalado) y `ffmpeg` desde Rust, con la imagen servida por el protocolo de assets, abierto solo a esa carpeta de caché.
- **Descartado:** renderizar el PDF con pdf.js en la interfaz. Hay que cargar el documento entero en cada visita, y eso es justamente lo que hoy es lento.
