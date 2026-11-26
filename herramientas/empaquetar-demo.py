#!/usr/bin/env python3
"""Empaqueta app/ como demostración web de una sola carpeta (para publicarla y validarla en un navegador).

La pantalla de perfil pasa a ser index.html y el perfil V&V se sirve como vv.html.
Uso: python3 herramientas/empaquetar-demo.py [destino] [--con-vendor]   (por defecto dist/demo)
Sin --con-vendor no se copia vendor/: las librerías de exportación se cargan desde cdnjs.
"""
import pathlib, shutil, sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent
APP = RAIZ / 'app'
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
CON_VENDOR = '--con-vendor' in sys.argv
DEST = pathlib.Path(ARGS[0]) if ARGS else RAIZ / 'dist' / 'demo'

def copiar(rel, a=None, cambios=()):
    src, dst = APP / rel, DEST / (a or rel)
    dst.parent.mkdir(parents=True, exist_ok=True)
    if cambios:
        t = src.read_text(encoding='utf-8')
        for viejo, nuevo in cambios:
            assert viejo in t, f'{rel}: no encuentro {viejo!r}'
            t = t.replace(viejo, nuevo)
        dst.write_text(t, encoding='utf-8')
    else:
        shutil.copy2(src, dst)

if DEST.exists(): shutil.rmtree(DEST)
copiar('inicio.html', 'index.html', [("vv: 'index.html'", "vv: 'vv.html'")])
copiar('index.html', 'vv.html', [('href="inicio.html?elegir"', 'href="index.html?elegir"')])
copiar('requisitos/js/app.js', cambios=[("'../inicio.html?elegir'", "'../index.html?elegir'")])
copiar('usuarios.html', cambios=[('href="inicio.html?elegir"', 'href="index.html?elegir"')])
copiar('comun/inicio.js', cambios=[('volver=inicio.html%3Felegir', 'volver=index.html%3Felegir')])
copiar('js/42-vinculo.js', cambios=[('href="inicio.html?elegir"', 'href="index.html?elegir"')])
for p in sorted(APP.rglob('*')):
    rel = p.relative_to(APP).as_posix()
    if p.is_dir() or rel in ('inicio.html', 'index.html', 'requisitos/js/app.js', 'usuarios.html', 'comun/inicio.js', 'js/42-vinculo.js') or p.name == 'package.json': continue
    if not CON_VENDOR and rel.split('/')[0] == 'vendor': continue
    copiar(rel)
n = sum(1 for p in DEST.rglob('*') if p.is_file())
print(f'{n} ficheros en {DEST}')
