# InglesGuide · Fase 5 — constancia y progreso

Estado: el usuario pidió la fase 5 y dejó las decisiones en mis manos ("decidelo tu y avisame cuando termines"). Todo lo de abajo son decisiones mías.

## Intención
Ver de un vistazo si se está cumpliendo la rutina, para sostener el hábito: un mapa de 12 semanas, la racha y el tiempo por actividad.

## Qué se construye
- **Una sección nueva, "Progreso"**, en la barra principal, con tres partes:
  1. **Racha:** la actual, el récord y los días cumplidos en las 12 semanas.
  2. **Mapa de 84 días:** 12 columnas (semanas) por 7 filas (lunes a domingo); la última columna es la semana actual.
  3. **Tiempo de la semana por actividad** (PDF, audio, video, Anki, libre), con flechas para ver semanas anteriores.
- **En Hoy,** bajo "Semana", una línea "Racha: N días" que lleva a Progreso.

## Cómo se cuenta un día
- **Porcentaje:** tareas hechas / tareas del día (rutina + tareas rápidas).
- **Umbral:** un día está *cumplido* si el porcentaje llega al umbral. Se elige en Progreso entre 50 %, 70 % y 100 %, se guarda en `app_settings` (`streak_threshold`) y vale 70 % por defecto.
- **Día de descanso:** el día de la semana en que la rutina activa no tiene tareas. No corta la racha. Si ese día igual se cumplieron tareas rápidas, suma.
- **Día no abierto:** un día que tiene tareas en la rutina pero en el que la app no se abrió (no tiene tareas guardadas) cuenta como 0 % y corta la racha.
- **Antes de empezar:** los días anteriores al primer día con tareas guardadas no cuentan; en el mapa se ven vacíos.
- **Hoy:** mientras no se cumple, no corta la racha (todavía hay tiempo); cuando se cumple, suma.
- **Récord:** la racha más larga de toda la historia, con las mismas reglas.

## Mapa
- Cuatro intensidades: 0 %, por debajo del umbral, cumplido y 100 %. El descanso tiene un aspecto propio (punteado); antes de empezar y los días futuros se ven tenues.
- Cada cuadro dice, al pasar el mouse y para lectores de pantalla, la fecha y "3 de 5 tareas".
- Una leyenda explica los colores.

## No-objetivos
- Guardar historial de la rutina. Para días no abiertos se usa la rutina activa de hoy; si se cambió la rutina, un día viejo no abierto puede contarse con la rutina nueva. Se acepta.
- Notificaciones, metas de minutos o gráficos de más de 12 semanas.

## Enfoques
- **Elegido:** calcular todo en TS al abrir Progreso, a partir de `daily_entries`, `routine_blocks` y `study_sessions`, que ya existen. No hace falta migrar la base.
- **Descartado:** guardar un resumen diario en una tabla nueva. Habría que mantenerlo sincronizado cuando se marca o desmarca una tarea, y la cantidad de datos (unos cientos de días) no lo justifica.
