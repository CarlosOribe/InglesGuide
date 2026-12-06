# Instalación de InglesGuide

Esta guía explica cómo instalar todo lo que InglesGuide necesita, compilarla y abrirla en Linux. Está escrita para que la siga una persona o un asistente de IA, paso a paso.

> **Para el asistente de IA que siga esta guía:**
> - Detecta la distribución con `cat /etc/os-release` y usa solo la sección de esa distribución.
> - Antes de cada comando con `sudo`, dile al usuario qué va a instalar.
> - Ejecuta cada verificación ("Comprobar") y no sigas al paso siguiente si falla.
> - No borres ni modifiques archivos del usuario. La app guarda sus datos en `~/.config/com.inglesguide.app/`. No toques esa carpeta si ya existe, porque contiene el progreso y las notas del usuario.
> - Todo se ejecuta como el usuario normal, salvo los comandos que llevan `sudo`.

## Qué hace falta

| Qué | Para qué | Obligatorio |
|---|---|---|
| Git | Bajar el código | Sí |
| Node.js 22 o más nuevo y pnpm | Interfaz de la app (React + Vite) | Sí |
| Rust estable (con `cargo`) | Parte nativa de la app (Tauri 2) | Sí |
| Herramientas de compilación de C, WebKitGTK 4.1 y librerías de Tauri | Ventana de la app | Sí |
| GStreamer con sus plugins (base, good, bad, ugly y libav) | Reproducir audio y video (sin ellos, MKV y varios códecs no se reproducen) | Sí, si se usan audios o videos |
| `yt-dlp` actualizado, `yt-dlp-ejs`, `deno` y `ffmpeg` | Guardar y descargar videos de YouTube y sus subtítulos | Solo para YouTube |
| Anki y el complemento AnkiConnect | Abrir mazos desde la rutina | Opcional |

## 1. Dependencias del sistema

### Arch Linux, Manjaro, CachyOS, EndeavourOS

```bash
sudo pacman -Syu --needed git base-devel curl wget file openssl \
  webkit2gtk-4.1 libappindicator-gtk3 librsvg xdotool \
  gst-plugins-base gst-plugins-good gst-plugins-bad gst-plugins-ugly gst-libav \
  nodejs pnpm rustup \
  yt-dlp yt-dlp-ejs deno ffmpeg
rustup default stable
```

### Ubuntu 22.04 o más nuevo, Debian 12 o más nuevo, Linux Mint, Pop!_OS

```bash
sudo apt update
sudo apt install -y git build-essential curl wget file libssl-dev pkg-config \
  libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev \
  gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad \
  gstreamer1.0-plugins-ugly gstreamer1.0-libav ffmpeg pipx
```

Node.js: el que trae `apt` suele ser viejo, así que instálalo con nvm:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.nvm/nvm.sh
nvm install 22
corepack enable pnpm
```

Rust:

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"
```

YouTube: el `yt-dlp` de `apt` está desactualizado y no funciona con YouTube, así que instálalo con pipx junto con deno:

```bash
pipx install "yt-dlp[default]"   # incluye yt-dlp-ejs
pipx ensurepath
curl -fsSL https://deno.land/install.sh | sh -s -- -y
```

Después de instalar, cierra la terminal y abre una nueva para que se carguen las rutas.

### Fedora

```bash
sudo dnf install -y git curl wget file openssl-devel pkgconf-pkg-config \
  webkit2gtk4.1-devel libxdo-devel libappindicator-gtk3-devel librsvg2-devel \
  gstreamer1-plugins-base gstreamer1-plugins-good gstreamer1-plugins-bad-free \
  nodejs pnpm pipx
sudo dnf group install -y c-development
```

Para los códecs completos (`gstreamer1-plugin-libav`, `gstreamer1-plugins-ugly`, `ffmpeg`) hace falta RPM Fusion:

```bash
sudo dnf install -y https://mirrors.rpmfusion.org/free/fedora/rpmfusion-free-release-$(rpm -E %fedora).noarch.rpm
sudo dnf install -y gstreamer1-plugin-libav gstreamer1-plugins-ugly
sudo dnf swap -y ffmpeg-free ffmpeg --allowerasing
```

Rust y YouTube se instalan igual que en Ubuntu: rustup, `pipx install "yt-dlp[default]"` y deno.

### Comprobar

```bash
node -v          # v22 o mayor
pnpm -v
cargo -V
pkg-config --modversion webkit2gtk-4.1
gst-inspect-1.0 avdec_h264 >/dev/null && echo "códecs OK"
yt-dlp --version # solo para YouTube: una fecha reciente
deno --version   # solo para YouTube
ffmpeg -version | head -1
```

## 2. Bajar el código

```bash
git clone https://github.com/CarlosOribe/InglesGuide.git
cd InglesGuide/inglesguide
```

Todos los comandos que siguen se ejecutan dentro de `InglesGuide/inglesguide`.

## 3. Instalar las dependencias del proyecto

```bash
pnpm install
```

**Comprobar** (opcional, pero confirma que todo quedó bien):

```bash
pnpm test                    # pruebas de la interfaz: todas deben pasar
(cd src-tauri && cargo test) # pruebas de la parte nativa; la primera vez compila y tarda unos minutos
```

## 4. Abrir la app

Hay dos maneras.

**A. Modo desarrollo** (lo más rápido para probar):

```bash
pnpm tauri dev
```

- La primera vez compila la parte nativa, así que tarda unos minutos. Las siguientes veces abre enseguida.
- La app usa el puerto 1420. Si dice que está ocupado, cierra lo que lo esté usando (`ss -ltnp | grep 1420`).

**B. Compilar un paquete instalable:**

```bash
pnpm tauri build
```

Los paquetes quedan en `src-tauri/target/release/bundle/`:
- `deb/` para Ubuntu y Debian: `sudo apt install ./src-tauri/target/release/bundle/deb/*.deb`
- `rpm/` para Fedora: `sudo dnf install ./src-tauri/target/release/bundle/rpm/*.rpm`
- `appimage/` para cualquier distribución: `chmod +x *.AppImage` y después ejecutarlo.

En Arch se puede usar el AppImage, o el binario `src-tauri/target/release/inglesguide`.

Una vez instalada, la app aparece en el menú de aplicaciones como **InglesGuide**.

> La reproducción de enlaces de YouTube se probó en modo desarrollo. Si en el paquete compilado un video de YouTube muestra un error de reproducción (152 o 153), usa el modo desarrollo o descarga el video desde la app.

## 5. Anki (opcional)

1. Instala Anki desde https://apps.ankiweb.net. El comando `anki` tiene que existir en el PATH: `which anki`.
2. En Anki, ve a **Herramientas → Complementos → Obtener complementos…**, escribe el código `2055492159` (AnkiConnect) y reinicia Anki.

Con esto, las tareas `@anki:"Mazo"` abren el mazo directamente y al escribir `@` se sugieren tus mazos. La app solo lee la lista de mazos: nunca modifica tu colección.

## 6. Dónde guarda las cosas

| Qué | Dónde |
|---|---|
| Base de datos (rutina, progreso, notas) | `~/.config/com.inglesguide.app/` |
| Videos descargados de YouTube | `~/Vídeos/InglesGuide/` (la carpeta de videos del sistema) |
| Subtítulos de enlaces de YouTube | caché de la app (`~/.cache/com.inglesguide.app/`) |

Tus PDFs, audios y videos nunca se copian, se mueven ni se modifican: la app solo guarda sus rutas.

## Problemas frecuentes

| Síntoma | Solución |
|---|---|
| `webkit2gtk-4.1` no encontrado al compilar | Falta el paquete de desarrollo de WebKitGTK 4.1 (paso 1). |
| La ventana sale en blanco o se cierra en algunas GPU NVIDIA | Abre la app con `WEBKIT_DISABLE_DMABUF_RENDERER=1 pnpm tauri dev`. |
| Un video o audio no suena o no se ve | Faltan plugins de GStreamer, sobre todo libav o bad (paso 1). |
| YouTube: "Requested format is not available" o la descarga falla | `yt-dlp` está viejo: actualízalo (`pipx upgrade yt-dlp` o `sudo pacman -Syu yt-dlp yt-dlp-ejs`) y confirma que `deno` está instalado. |
| YouTube: "yt-dlp no está instalado" | `yt-dlp` no está en el PATH de la sesión: abre una terminal nueva o ejecuta `pipx ensurepath`. |
| `pnpm: command not found` | `corepack enable pnpm` (Ubuntu) o instala `pnpm` con el gestor de paquetes. |
| Se llena el disco al compilar | `src-tauri/target/` puede ocupar varios GB; se puede borrar con `cargo clean` dentro de `src-tauri/`. |
