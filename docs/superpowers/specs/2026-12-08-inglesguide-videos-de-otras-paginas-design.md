# InglesGuide · Videos de otras páginas (diseño corto)

Estado: aprobado por el usuario el 2026-12-08 («perfecto adelante» a la propuesta).

## Intención
Sumar videos y audios de otras páginas además de YouTube (Vimeo, TED, Dailymotion, BBC, podcasts…), ordenados en listas como los de YouTube.

## Qué cambia
- Biblioteca: el botón «Agregar de YouTube» pasa a ser **«Agregar de internet»**; el campo, «Enlace del video o la lista».
- Acepta cualquier enlace `https://` que yt-dlp sepa leer. Rechaza `http://`, enlaces con usuario (`@`) y lo que no sea un enlace.
- **YouTube**: igual que hoy (Descargar o Guardar enlace).
- **Otras páginas**: solo **Descargar** (no hay reproductor confiable para verlos en línea). Se avisa en una línea.
- Las listas de otras páginas se bajan igual que las de YouTube: una carpeta con el nombre de la lista y archivos `001 - título`, así quedan en orden. Los sueltos van a «Videos sueltos».
- Audio solo (podcasts): se baja el audio y queda como audio en la Biblioteca.
- Si yt-dlp no reconoce la página: «Esa página no tiene un video que yt-dlp sepa bajar».

## Enfoque
Mismo flujo de `yt_probe` / `yt_download`: se cambia la validación del enlace (YouTube → cualquier https sin usuario) y el formato pedido gana un último recurso (`/b`) para sitios sin alto declarado o solo audio. `yt_fetch_subs` sigue siendo solo YouTube.

## No-objetivos
Reproducir en línea otras páginas; elegir calidad; sitios que piden iniciar sesión.
