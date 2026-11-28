#!/usr/bin/env python3
"""Nombres de V&V que se publican en window (app/modulos/vv/js/globales.js) y vigilancia de manejadores en línea.

El HTML de V&V no lleva manejadores en línea (onclick="…"): las acciones van en data-accion, data-cambio, data-plegar,
data-intro y data-tecla, y las ejecuta el delegador del motor (app/motor/interfaz/acciones.js) con las funciones de los
módulos de V&V. Por eso en window solo se publica el estado y las pocas acciones que leen las pruebas.
Este programa falla si encuentra un manejador en línea en js/*.js o index.html. Con --comprobar, además, comprueba
que globales.js está al día (lo usan las pruebas).
"""
import re, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VV = RAIZ / 'app/modulos/vv'
SALIDA = VV / 'js/globales.js'
PRUEBAS = ['S', 'UI', 'DB', 'C', 'select', 'closeDrawer', 'renderAll', 'persist', 'markDirty', 'migrate', 'compute']   # estado y acciones que leen las pruebas
# Atributo de evento en el HTML que generan las plantillas: « onclick="», « onchange='»… (no la propiedad el.onclick=)
EN_LINEA = re.compile(r'(?<![\w.$-])on(?:click|change|input|keydown|keyup|submit|blur|focus|toggle|dragstart|drop|dragover|dragend|dragleave|mouseenter|mouseleave|dblclick|paste|wheel|load|error)\s*=\s*\\?["\']')


def en_linea():
    out = []
    for f in sorted(VV.glob('js/*.js')) + [VV / 'index.html']:
        for i, linea in enumerate(f.read_text(encoding='utf-8').splitlines(), 1):
            for m in EN_LINEA.finditer(linea):
                out.append(f'{f.relative_to(RAIZ)}:{i}: {linea[max(0, m.start() - 20):m.end() + 40].strip()}')
    return out


def contenido(ns):
    return ('/* Generado por herramientas/globales-vv.py: no editar a mano.\n'
            '   Nombres de V&V que se publican en window: solo el estado y las acciones que leen las pruebas (el HTML usa acciones\n'
            '   delegadas, no manejadores en línea). */\n'
            'export const GLOBALES = new Set([\n  ' + ', '.join(f"'{n}'" for n in sorted(ns)) + ',\n]);\n')


if __name__ == '__main__':
    malos = en_linea()
    if malos:
        raise SystemExit('Manejadores en línea en V&V (usa data-accion, data-cambio, data-plegar, data-intro o data-tecla):\n  ' + '\n  '.join(malos))
    nuevo = contenido(PRUEBAS)
    if '--comprobar' in sys.argv:
        if not SALIDA.exists() or SALIDA.read_text(encoding='utf-8') != nuevo: raise SystemExit('app/modulos/vv/js/globales.js desactualizado (python3 herramientas/globales-vv.py)')
        print('Globales de V&V al día y sin manejadores en línea')
    else:
        SALIDA.write_text(nuevo, encoding='utf-8'); print(SALIDA.relative_to(RAIZ), '·', len(PRUEBAS), 'nombres')
