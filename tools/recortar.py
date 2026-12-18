"""Recorta cada prenda (con su gancho) de las fichas con fondo liso.

Uso: python recortar.py <carpeta_fichas> <carpeta_salida> [archivo ...]
Genera, por cada ficha:
  <slug>.webp        prenda recortada con transparencia (para el perchero)
  <slug>-ficha.webp  ficha original optimizada (para la ficha del producto)
"""
import sys, os, re, unicodedata
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s


def to_lab(rgb):
    """Conversión sRGB -> CIELAB (aprox.) para medir distancia de color."""
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.9505, 1.0, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    L = 116 * f[..., 1] - 16
    a = 500 * (f[..., 0] - f[..., 1])
    b = 200 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], -1)


def inicio_prenda(im):
    """Fila donde empieza la prenda: salta el título y la rayita separadora."""
    W, H = im.size
    top = np.asarray(im.crop((0, 0, W, int(H * 0.2)))).astype(np.float32)
    bg = np.median(top[:, :8].reshape(-1, 3), 0)
    fila = (np.abs(top - bg).max(-1) > 12).sum(1) > 0
    bandas, y = [], 0
    while y < len(fila):
        if fila[y]:
            s = y
            while y < len(fila) and fila[y]:
                y += 1
            bandas.append((s, y))
        y += 1
    if not bandas:
        return int(H * 0.095)
    fin = bandas[0][1]                      # título
    if len(bandas) > 1 and bandas[1][1] - bandas[1][0] < H * 0.008:
        fin = bandas[1][1]                  # rayita separadora
    return min(fin + 3, int(H * 0.14))


def recortar(path, T_lo=1.2, T_hi=3.5):
    im = Image.open(path).convert("RGB")
    W, H = im.size
    # zona de la prenda: debajo del título (y su rayita) y encima del pie
    y0, y1 = inicio_prenda(im), int(H * 0.885)
    zona = im.crop((0, y0, W, y1))
    # trabajar a un tamaño fijo (lado alto 1100 px)
    esc = 1100 / zona.height
    zona = zona.resize((int(zona.width * esc), 1100), Image.LANCZOS)
    arr = np.asarray(zona).astype(np.float32)
    h, w, _ = arr.shape
    lab = to_lab(arr)
    tira = lambda a: np.concatenate([a[:4].reshape(-1, 3), a[-4:].reshape(-1, 3),
                                     a[:, :4].reshape(-1, 3), a[:, -4:].reshape(-1, 3)])
    fondo = np.median(tira(lab), 0)
    fondo_rgb = np.median(tira(arr), 0)
    d = np.linalg.norm(lab - fondo, axis=-1)

    # Las fichas tienen el fondo compuesto con un color exacto: cualquier
    # píxel que se aparte un poco de ese color es prenda, gancho o sombra.
    es_fondo = d <= T_lo
    primer = ndimage.binary_opening(~es_fondo, iterations=1)

    # descartar restos del título / separador: piezas delgadas pegadas arriba
    comp, n = ndimage.label(primer)
    if n:
        for i, sl in enumerate(ndimage.find_objects(comp), 1):
            alto = sl[0].stop - sl[0].start
            if (sl[0].stop < 70 and alto < 45) or (sl[0].stop < 170 and alto < 28):
                primer[comp == i] = False
    # quedarse con las piezas grandes (prenda + gancho); descarta textos sueltos
    unido = ndimage.binary_dilation(primer, iterations=6)
    comp, n = ndimage.label(unido)
    if n:
        areas = ndimage.sum(unido, comp, range(1, n + 1))
        grandes = [i + 1 for i, a in enumerate(areas) if a >= max(areas) * 0.03]
        primer = primer & np.isin(comp, grandes)

    # sombra: píxel ≈ k·fondo (mismo tono, más oscuro) y cerca del fondo real
    k = (arr @ fondo_rgb) / (fondo_rgb @ fondo_rgb)
    resid = np.linalg.norm(arr - k[..., None] * fondo_rgb, axis=-1)
    # fondo "real": manchas grandes o que tocan el borde (no pliegues sueltos)
    etq, m = ndimage.label(es_fondo)
    real = np.zeros_like(es_fondo)
    if m:
        areas = ndimage.sum(es_fondo, etq, range(1, m + 1))
        toca = set(np.unique(np.concatenate([etq[0], etq[-1], etq[:, 0], etq[:, -1]])))
        ok = [i + 1 for i, a in enumerate(areas) if a > 4000 or (i + 1) in toca]
        real = np.isin(etq, ok)
    cerca = ndimage.distance_transform_edt(~real) < 40
    # puntitos sueltos del color del fondo dentro de la prenda: son tela, no huecos
    if m:
        chicos = [i + 1 for i, a in enumerate(areas) if a < 60 and (i + 1) not in toca]
        motas = np.isin(etq, chicos)
        primer = primer | (motas & ndimage.binary_dilation(primer, iterations=3))
        d = np.where(motas, T_hi, d)
    sombra = primer & cerca & (resid < 7) & (k < 1.0) & (k > 0.55)

    alfa = np.clip((d - T_lo) / (T_hi - T_lo), 0, 1) * primer
    color = arr.copy()
    # descontaminar bordes semitransparentes del color del fondo
    a = np.clip(alfa, 0.05, 1)[..., None]
    color = np.clip((arr - (1 - a) * fondo_rgb) / a, 0, 255)
    # la sombra se guarda como negro con transparencia: sirve sobre cualquier fondo
    alfa_s = np.clip((1 - k) * 1.6, 0, 0.55)
    color[sombra] = 0
    alfa = np.where(sombra, alfa_s, alfa)

    out = np.dstack([color, alfa * 255]).astype(np.uint8)
    rgba = Image.fromarray(out, "RGBA")
    bbox = Image.fromarray(((alfa > 0.1) * 255).astype(np.uint8)).getbbox()
    if bbox:
        pad = 6
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad),
                min(w, bbox[2] + pad), min(h, bbox[3] + pad))
        rgba = rgba.crop(bbox)
    return im, rgba, tuple(int(v) for v in fondo_rgb)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    files = sys.argv[3:] or sorted(os.listdir(src))
    for f in files:
        if not f.lower().endswith((".jpg", ".jpeg", ".png")):
            continue
        base = os.path.splitext(f)[0]
        slug = slugify(base)
        im, rgba, fondo = recortar(os.path.join(src, f))
        rgba.thumbnail((900, 1100), Image.LANCZOS)
        rgba.save(os.path.join(dst, slug + ".webp"), "WEBP", quality=82, method=6)
        sm = rgba.copy()
        sm.thumbnail((420, 560), Image.LANCZOS)
        sm.save(os.path.join(dst, slug + "-sm.webp"), "WEBP", quality=80, method=6)
        ficha = im.copy()
        ficha.thumbnail((1000, 1250), Image.LANCZOS)
        ficha.save(os.path.join(dst, slug + "-ficha.webp"), "WEBP", quality=80, method=6)
        print(f"{slug}\t{rgba.size}\t{fondo}")


if __name__ == "__main__":
    main()
