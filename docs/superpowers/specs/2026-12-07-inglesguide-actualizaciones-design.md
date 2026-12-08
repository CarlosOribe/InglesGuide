# InglesGuide · Actualizaciones automáticas (diseño)

Estado: pendiente de aprobación del usuario.

## Intención
Que la app instalada se mantenga en la última versión publicada en GitHub sin compilar nada a mano.

## Qué se construye

### Parte 1: versiones publicadas por GitHub
- Un flujo de GitHub Actions que, al subir una etiqueta `v0.2.0` (o cualquier otra `vX.Y.Z`), compila la app en Linux y crea una **Release** con el AppImage, el `.deb` y el `.rpm`, más `latest.json`, el archivo que la app consulta para saber si hay una versión nueva.
- Las versiones se firman con una clave propia: la app solo instala actualizaciones firmadas con esa clave. La clave privada queda en tu equipo (`~/.tauri/`) y como secreto del repositorio; nunca se sube al código.
- Publicar una versión es: cambiar el número de versión, hacer commit, crear la etiqueta y subirla. Lo dejo en un comando (`pnpm release 0.2.0`).

### Parte 2: la app se actualiza sola
- Al abrir la app, y después cada 6 horas mientras está abierta, consulta `latest.json` en la última Release.
- Si hay una versión nueva, muestra un aviso discreto en la barra superior: «Versión 0.2.0 disponible · Actualizar». **No se instala sin que lo pulses**, así una actualización nunca te corta a mitad de un audio o de un ejercicio.
- Al pulsar: descarga, instala y reinicia la app. Antes guarda las notas y respuestas pendientes, con el mismo mecanismo que usa al cerrar.
- Sin internet o con un error de GitHub, no muestra nada: no molesta.

## Reglas
- **Solo el AppImage se actualiza solo.** Es el formato que el actualizador de Tauri sabe reemplazar en Linux. El `.deb` y el `.rpm` se siguen publicando, pero se actualizan a mano. En CachyOS, el AppImage es el que vas a usar.
- **Tus datos no se tocan.** La base de datos vive en `~/.local/share/com.inglesguide.app/`, fuera de la app, y las migraciones ya existentes la actualizan al abrir la versión nueva.
- Una versión se publica solo con los tests en verde: el flujo corre `pnpm test` y `cargo test` antes de compilar.

## No-objetivos
- Actualizar sin preguntar, o en segundo plano.
- Canales beta o estable.
- Windows y macOS. El flujo se puede ampliar después, pero hoy no se prueba.

## Enfoques
- **Elegido:** el actualizador oficial de Tauri (`tauri-plugin-updater`) con Releases de GitHub y `tauri-action`. Es gratis y no necesita servidor propio, porque el repositorio es público.
- **Descartado:** un script que hace `git pull` y recompila en tu equipo. Necesita Rust, Node y las dependencias de compilación en cada máquina, tarda minutos y puede romperse a mitad de camino.

## Prueba previa
El AppImage compilado en el servidor de GitHub (Ubuntu) trae sus propias librerías. Antes de construir la parte 2 hay que confirmar que en tu CachyOS ese AppImage abre, reproduce audio y video (GStreamer) y descarga de YouTube con tu `yt-dlp`. Para eso se activa `bundleMediaFramework`, que incluye GStreamer dentro del AppImage. Si algo falla ahí, se resuelve antes de seguir.

## Lo que necesito de ti
1. Aprobar este diseño.
2. En la parte 1: una contraseña para la clave de firma, o confirmar que va sin contraseña, y el permiso para guardar la clave como secreto del repositorio con `gh secret set`.
3. Al final de cada parte: probarla. En la parte 1, bajar el AppImage de la Release y usarlo. En la parte 2, publicar una versión nueva y ver que la app la ofrece y se actualiza.
