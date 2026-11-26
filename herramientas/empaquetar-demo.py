#!/usr/bin/env python3
"""Empaqueta app/ como demostración web de una sola carpeta (para publicarla y validarla en un navegador).

Se copia app/ tal cual: index.html redirige a inicio.html (pantalla inicial), el motor está en motor/
y cada módulo en modulos/<id>/. No se copian los package.json (solo sirven a las pruebas de Node).
Uso: python3 herramientas/empaquetar-demo.py [destino] [--con-vendor]   (por defecto dist/demo)
Sin --con-vendor no se copia vendor/: las librerías de exportación se cargan desde cdnjs.
"""
import pathlib, shutil, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
APP = RAIZ / 'app'
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
CON_VENDOR = '--con-vendor' in sys.argv
DEST = pathlib.Path(ARGS[0]) if ARGS else RAIZ / 'dist' / 'demo'

if DEST.exists(): shutil.rmtree(DEST)
for p in sorted(APP.rglob('*')):
    rel = p.relative_to(APP).as_posix()
    if p.is_dir() or p.name == 'package.json': continue
    if not CON_VENDOR and rel.split('/')[0] == 'vendor': continue
    dst = DEST / rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(p, dst)
n = sum(1 for p in DEST.rglob('*') if p.is_file())
print(f'{n} ficheros en {DEST}')
