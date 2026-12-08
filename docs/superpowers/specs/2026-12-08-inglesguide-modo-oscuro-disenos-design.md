# InglesGuide · Modo oscuro para Casete y Fichero (diseño corto)

Estado: aprobado por el usuario el 2026-12-08 («si adelante»).

## Intención
Casete y Fichero solo existían en claro; de noche encandilan. Tablero y Pizarra ya son oscuros.

## Qué cambia
- Casete y Fichero muestran el botón claro/oscuro, igual que Clásico (sigue al sistema o a lo elegido; mismo ajuste `theme`).
- **Casete oscuro:** el marco grafito queda igual; la etiqueta pasa a gris carbón (#2a2e36) con tinta clara (#e6e8ec). Las franjas, iguales. La pista abierta sigue «en negro» (#15171c).
- **Fichero oscuro:** fondo #1b211d, fichas #263028 con renglón #33403a, tinta #e6ebe4. Riel verde, pestañas de color y la línea roja de la ficha en curso se mantienen.
- Tablero y Pizarra siguen solo oscuros, sin botón. Configuración explica qué diseños tienen claro/oscuro.

## Enfoque
Tokens: bloque `:root[data-design="X"][data-theme="dark"]` en cada CSS; los pocos colores fijos pasan a tokens (`--label` en casete). Se verifica con capturas (jsdom no aplica CSS).

## No-objetivos
Versión clara de Tablero y Pizarra.
