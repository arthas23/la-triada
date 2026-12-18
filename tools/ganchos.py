"""Calcula de dónde cuelga cada prenda en el perchero y lo guarda en manifiesto.json.

Cada foto recortada es de uno de tres tipos (revisados a mano, ver TIPOS):
- (antes "gancho"): quitar_ganchos.py borra el gancho propio de la foto y pasa a
          "barra", para que todas cuelguen del mismo gancho dibujado.
- barra:  trae la percha pero el gancho quedó fuera de la foto; la web dibuja el gancho
          y lo une a la parte más alta de la percha.
- sin:    no trae percha (shorts, faldas, tops de tiras); la web dibuja una percha de
          pinzas que muerde el borde de arriba de la prenda.

Para cada foto se guarda `colgado` con fracciones del ancho y alto de la imagen:
  ax, ay  punto de enganche (punta del gancho, cima de la percha o centro del borde)
  c0, c1  (solo "sin") columnas de las dos pinzas; cy0, cy1 el borde que muerde cada una
  brazos  (algunas "barra") la foto cortó la cima de la percha: puntas de los brazos
          [x izq, y, x der, y]; la web los prolonga hasta la cima (ax, ay, fuera de la foto)
  grosor  grosor de los brazos, en fracción del ancho

Uso: python ganchos.py <carpeta_prendas>
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

# Revisado a mano sobre las fotos: las que no figuran aquí traen gancho completo.
BARRA = {
    # sin percha propia, pero son prendas de arriba: el gancho sale del cuello
    '20-polera-gris-jaspeada', 'gemini-generated-image-e8qc5pe8qc5pe8qc', 'prenda-18',
    '07-vestido-marron-con-falda-estampada', '08-saco-gris-de-lana', '15-enterizo-azul-marino-cruzado',
    '36-polera-animal-print-con-tul', '37-polera-de-lentejuelas-a-rayas', '38-top-corto-de-cuero-sintetico',
    '39-top-negro-de-encaje', '40-blusa-estampada-con-amarre', '42-blusa-floral', '43-blusa-tropical',
    'gemini-generated-image-1glppb1glppb1glp', 'prenda-16', 'prenda-17', 'prenda-9',
}
SIN = {
    '24-short-negro-con-cierres', '25-falda-short-blanca-texturizada',
    '26-falda-escocesa-con-cadena', '27-short-moldeador-naranja', '28-falda-tubo-negra',
    '29-calza-ajustadora-tie-dye', '30-calza-corta-negra', '32-short-jean-floral', '34-short-jean-desgastado',
    '41-body-a-rayas', 'prenda-13',
    'prenda-23', 'prenda-28', 'prenda-3', 'prenda-4', 'prenda-5', 'prenda-6', 'prenda-7',
}


def mascara(ruta):
    a = np.array(Image.open(ruta).convert('RGBA'))[:, :, 3] > 110
    lab, n = ndimage.label(a)
    if n:
        tam = ndimage.sum(a, lab, range(1, n + 1))
        a = np.isin(lab, [i + 1 for i, s in enumerate(tam) if s >= 25])
    return a


def tramos(fila):
    """Tramos continuos [x0, x1] de una fila booleana."""
    xs = np.where(fila)[0]
    if not len(xs):
        return []
    cortes = np.where(np.diff(xs) > 1)[0]
    ini = np.r_[xs[0], xs[cortes + 1]]
    fin = np.r_[xs[cortes], xs[-1]]
    return list(zip(ini, fin))


def colgado(slug, a):
    H, W = a.shape
    filas = np.where(a.any(1))[0]
    y0 = int(filas[0])
    if slug in SIN:
        banda = a[y0:y0 + max(6, int(H * 0.08))].any(0)
        t = [x for x in tramos(banda) if x[1] - x[0] >= 3]
        x0, x1 = t[0][0], t[-1][1]
        ancho = x1 - x0
        delgado = lambda r: (r[1] - r[0]) < ancho * 0.25
        if len(t) >= 2 and delgado(t[0]) and delgado(t[-1]):
            # tiras o piezas separadas: una pinza en cada extremo
            c0, c1 = (t[0][0] + t[0][1]) / 2, (t[-1][0] + t[-1][1]) / 2
        else:
            c0, c1 = x0 + ancho * 0.12, x1 - ancho * 0.12
        def cima(cx):
            cx = int(cx)
            ys = np.where(a[:, max(0, cx - 3):cx + 4].any(1))[0]
            return int(ys[0]) if len(ys) else y0
        y_0, y_1 = cima(c0), cima(c1)
        return {'tipo': 'sin', 'ax': (c0 + c1) / 2 / W, 'ay': min(y_0, y_1) / H,
                'c0': c0 / W, 'c1': c1 / W, 'cy0': y_0 / H, 'cy1': y_1 / H}
    if slug in BARRA:
        # ¿la foto cortó la cima de la percha? Entonces arriba solo asoman los dos brazos.
        t = [r for r in tramos(a[y0]) if r[1] - r[0] >= 1]
        izq = [r for r in t if r[1] < W * 0.5]
        der = [r for r in t if r[0] > W * 0.5]
        centro_vacio = not a[y0:y0 + int(H * 0.12), int(W * 0.45):int(W * 0.55)].any()
        if izq and der and der[0][0] - izq[-1][1] > W * 0.08 and centro_vacio:
            xl, xr = izq[-1][1], der[0][0]
            # los brazos siguen subiendo hacia el centro (unos 25°) hasta la cima, fuera de la foto
            cima = y0 - (xr - xl) / 2 * np.tan(np.radians(25))
            col = a[y0:, int(xl) - 2]
            grosor = int(np.argmin(col)) if not col.all() else 8
            return {'tipo': 'barra', 'ax': (xl + xr) / 2 / W, 'ay': cima / H,
                    'brazos': [xl / W, y0 / H, xr / W, y0 / H], 'grosor': min(max(grosor / W, 0.02), 0.03)}
        # la cima de la percha (o del cuello) dentro del 40 % central
        centro = a[:, int(W * 0.3):int(W * 0.7)]
        ys = np.where(centro.any(1))[0]
        yc = int(ys[0])
        xs = np.where(centro[yc:yc + 3].any(0))[0] + int(W * 0.3)
        return {'tipo': 'barra', 'ax': float(xs.mean()) / W, 'ay': yc / H}
    xs = np.where(a[y0:y0 + 3].any(0))[0]
    # el gancho propio de la foto se borró (quitar_ganchos.py): queda el cuellito de la
    # percha y ahí empalma el gancho dibujado, igual para todas las prendas
    return {'tipo': 'barra', 'ax': float(xs.mean()) / W, 'ay': y0 / H}


def main():
    dst = sys.argv[1]
    ruta_man = os.path.join(dst, 'manifiesto.json')
    man = json.load(open(ruta_man, encoding='utf-8'))
    for slug in man:
        c = colgado(slug, mascara(os.path.join(dst, slug + '.webp')))
        r = lambda v: round(float(v), 4)
        man[slug]['colgado'] = {k: ([r(x) for x in v] if isinstance(v, list) else r(v) if not isinstance(v, str) else v)
                                for k, v in c.items()}
    json.dump(man, open(ruta_man, 'w', encoding='utf-8'), indent=1)
    from collections import Counter
    print(Counter(v['colgado']['tipo'] for v in man.values()))


if __name__ == '__main__':
    main()
