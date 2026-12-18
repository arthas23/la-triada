"""Completa la carpeta de fotos de la tienda.

- Crea la versión chica (<slug>-sm.webp, 420 px de ancho) de cada prenda recortada.
- Escribe manifiesto.json con tamaño de cada recorte y el color de fondo de su ficha.

Uso: python manifiesto.py <carpeta_fichas_origen> <carpeta_prendas>
"""
import sys, os, json
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from recortar import slugify

fichas, dst = sys.argv[1], sys.argv[2]
man = {}
for f in sorted(os.listdir(fichas)):
    if not f.lower().endswith((".jpg", ".jpeg", ".png")):
        continue
    slug = slugify(os.path.splitext(f)[0])
    cut = os.path.join(dst, slug + ".webp")
    if not os.path.exists(cut):
        print("falta recorte:", f)
        continue
    im = Image.open(cut)
    sm = im.copy()
    sm.thumbnail((420, 560), Image.LANCZOS)
    sm.save(os.path.join(dst, slug + "-sm.webp"), "WEBP", quality=80, method=6)
    orig = Image.open(os.path.join(fichas, f)).convert("RGB")
    r, g, b = orig.getpixel((12, int(orig.height * 0.5)))
    man[slug] = {"w": im.width, "h": im.height, "fondo": "#%02X%02X%02X" % (r, g, b)}

with open(os.path.join(dst, "manifiesto.json"), "w", encoding="utf-8") as fh:
    json.dump(man, fh, indent=1)
print(len(man), "entradas")
