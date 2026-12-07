# InglesGuide · Enlaces por nombre dentro de una sección (diseño)

Estado: pendiente de aprobación. Es una etapa intermedia, antes de la parte 2 de Configuración, y la pidió el usuario.

## Intención
Escribir en la rutina qué libro o video toca con su nombre, no con un número, y que el autocompletado guíe paso a paso mientras se escribe.

## Qué se construye
- **Sintaxis nueva:** `@seccion:pdfs:"Gimnasia Gramatical (Básico)"` y `@seccion:videos:"<título>"`.
  - Abre ese recurso donde lo dejaste: un PDF en su última página, un audio o video en su posición.
  - La tapa de Hoy muestra su progreso, igual que hoy con `@pdf:1`.
- **Sin nombre sigue igual:** `@seccion:pdfs` y `@seccion:videos` llevan a esa sección de la Biblioteca.
- **Autocompletado por pasos:**
  1. `@` → todas las sugerencias, como hoy. Los PDFs, videos y audios ahora se insertan con su nombre (`@seccion:pdfs:"…"`) en vez del número.
  2. `@seccion:` → *PDFs* y *Videos y audios*.
  3. `@seccion:pdfs:` → solo tus PDFs. Lo que escribes después (`gimn`, `"gimnasia gra`…) filtra por título, con espacios, sin distinguir mayúsculas ni tildes.
  4. Enter o clic completa el nombre y cierra las comillas.

  Sin Anki abierto, el autocompletado de un mazo con espacios también va a funcionar mientras escribes, porque es el mismo arreglo.

## Reglas
- El nombre se busca entre los recursos de esa sección: PDFs para `pdfs`; audios, videos locales y de YouTube para `videos`. Se compara sin mayúsculas ni tildes.
- Si hay dos recursos con el mismo nombre, se usa el primero que se agregó.
- Si el nombre no existe (se renombró el archivo o se quitó de la biblioteca), la tapa avisa «No encuentro "<nombre>" en la Biblioteca» y el botón lleva a la sección. Nunca falla en silencio.
- Los enlaces viejos con número (`@pdf:1#last`, `@video:4`…) siguen funcionando. No se reescribe nada de tu rutina.

## No-objetivos
- Enlazar por nombre las listas y carpetas (`@playlist`): siguen con número.
- Elegir página fija por nombre (`#p29`): sigue con `@pdf:<id>#p29`.

## Enfoques
- **Elegido:** guardar el nombre en el campo `anchor` del enlace de sección (`kind=seccion, target=pdfs, anchor=<nombre>`) y buscar el recurso al abrir la tapa, en `coverInfo`, que ya es asíncrono y ya decide adónde lleva el botón en los estantes de PDFs. No hay migración.
- **Descartado:** convertir el nombre en número al guardar la rutina. Se pierde lo legible al volver a editar, y si cambias el archivo el enlace queda apuntando a otro recurso sin que se note.
