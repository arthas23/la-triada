"""Borra el gancho que trae cada foto, para que todas las prendas cuelguen del mismo gancho
dibujado por la web (Colgado.jsx). Deja la percha: solo quita la parte angosta de arriba
(la curva y el cuello del gancho), que es lo que más cambia de una foto a otra.

Es idempotente: si la foto ya no tiene gancho, no la toca.
Después hay que correr ganchos.py para recalcular dónde cuelga cada prenda.

Uso: python quitar_ganchos.py <carpeta_prendas> [manifiesto_anterior.json] [umbral_ancho]
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage


def filas_del_gancho(a, angosto=0.07):
    """Cuántas filas angostas (el gancho) hay arriba de la percha."""
    H, W = a.shape
    y0 = int(np.where(a.any(1))[0][0])
    n = 0
    for y in range(y0, min(H, y0 + int(H * 0.25))):
        if a[y].sum() < W * angosto:
            n += 1
        else:
            break
    return y0, n


def main():
    dst = sys.argv[1]
    man = json.load(open(os.path.join(dst, 'manifiesto.json'), encoding='utf-8'))
    # opcional: manifiesto anterior (para saber cuáles traían gancho) y umbral de ancho
    if len(sys.argv) > 2:
        man = json.load(open(sys.argv[2], encoding='utf-8'))
    angosto = float(sys.argv[3]) if len(sys.argv) > 3 else 0.07
    hechos = 0
    for slug in sorted(man):
        # solo las que traen gancho completo; las tiras de los tops también son angostas
        if man[slug].get('colgado', {}).get('tipo') != 'gancho':
            continue
        ruta = os.path.join(dst, slug + '.webp')
        im = Image.open(ruta).convert('RGBA')
        arr = np.array(im)
        H, W = arr.shape[:2]
        a = arr[:, :, 3] > 110
        lab, n = ndimage.label(a)
        if n:
            tam = ndimage.sum(a, lab, range(1, n + 1))
            a = np.isin(lab, [i + 1 for i, s in enumerate(tam) if s >= 25])
        y0, n = filas_del_gancho(a, angosto)
        if n < H * 0.015:
            continue
        # se deja un cuellito de 3 px para que el gancho dibujado empalme con la percha
        corte = y0 + n - 3
        arr[:corte, :, 3] = 0
        out = Image.fromarray(arr)
        out.save(ruta, 'WEBP', quality=82, method=6)
        sm = out.copy()
        sm.thumbnail((420, 560), Image.LANCZOS)
        sm.save(os.path.join(dst, slug + '-sm.webp'), 'WEBP', quality=80, method=6)
        hechos += 1
        print(f'{slug}: gancho de {n} px quitado')
    print(hechos, 'fotos sin gancho propio')


if __name__ == '__main__':
    main()
