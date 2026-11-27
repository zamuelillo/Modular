#!/usr/bin/env python3
"""Genera app/modulos/indice.js a partir de los modulo.json de cada carpeta de app/modulos/.

El motor lee los módulos de este índice (en el navegador no se pueden listar carpetas).
Uso: python3 herramientas/indice-modulos.py [--raiz <carpeta app>] [--comprobar]
Con --comprobar no escribe nada: falla si el índice no está al día (lo usan las pruebas).
"""
import json, pathlib, sys

args = sys.argv[1:]
RAIZ = pathlib.Path(args[args.index('--raiz') + 1]) if '--raiz' in args else pathlib.Path(__file__).resolve().parent.parent / 'app'
MODS = RAIZ / 'modulos'

def generar():
    ms = []
    for d in sorted(p for p in MODS.iterdir() if p.is_dir()):
        f = d / 'modulo.json'
        if f.exists():
            m = json.loads(f.read_text(encoding='utf-8'))
            if m.get('id') != d.name: sys.exit(f'{f}: el id «{m.get("id")}» no coincide con la carpeta «{d.name}»')
            ms.append(m)
    ms.sort(key=lambda m: (str(m.get('tecla', '9')), m['id']))
    cuerpo = json.dumps(ms, ensure_ascii=False, indent=1)
    return ('// Generado por herramientas/indice-modulos.py a partir del modulo.json de cada carpeta de app/modulos. No editar a mano.\n'
            f'export const MODULOS = {cuerpo};\nexport default MODULOS;\n')

texto = generar(); destino = MODS / 'indice.js'
if '--comprobar' in args:
    if not destino.exists() or destino.read_text(encoding='utf-8') != texto: sys.exit('app/modulos/indice.js no está al día: ejecuta python3 herramientas/indice-modulos.py')
    print('Índice de módulos al día')
else:
    destino.write_text(texto, encoding='utf-8'); print(f'{destino}: {texto.count(chr(10))} líneas')
