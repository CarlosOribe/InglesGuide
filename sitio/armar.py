"""Arma index.html a partir de fuente.html: reemplaza {{Icono}} por el SVG de lucide y {{ICONS_JSON}} por todos."""
import json, pathlib, re

D = pathlib.Path(__file__).parent
icons = json.loads((D / "iconos.json").read_text())
html = (D / "fuente.html").read_text().replace("{{ICONS_JSON}}", json.dumps(icons))
html = re.sub(r"\{\{(\w+)\}\}", lambda m: icons[m.group(1)], html)
(D / "index.html").write_text(html)
