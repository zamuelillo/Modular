#!/usr/bin/env python3
"""Nombres de V&V que se publican en window (app/modulos/vv/js/globales.js).

V&V son módulos ES, pero su HTML generado usa manejadores en línea (onclick="go('matriz')"). Solo los nombres que usan
esos manejadores (y unos pocos que usan las pruebas) se publican en window; el resto queda dentro de los módulos.
Se calculan leyendo los atributos de evento de js/*.js e index.html. Con --comprobar solo comprueba que la lista
está al día (lo usan las pruebas).
"""
import re, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
VV = RAIZ / 'app/modulos/vv'
SALIDA = VV / 'js/globales.js'
PRUEBAS = ['S', 'UI', 'DB', 'C', 'select', 'closeDrawer', 'renderAll', 'persist', 'markDirty', 'migrate', 'compute']   # estado y acciones que leen las pruebas
KW = set('if else return true false null undefined this event new typeof void var let const function in of instanceof delete do while for break continue switch case default try catch finally throw async await'.split())
NAV = set('window document Math JSON Number String Object Array Date parseInt parseFloat isNaN encodeURIComponent decodeURIComponent confirm alert prompt setTimeout clearTimeout console location history localStorage navigator Boolean Set Map Promise Error RegExp Infinity NaN'.split())
EVENTOS = 'click|change|input|keydown|keyup|submit|blur|focus|dragstart|drop|dragover|dragend|dragleave|mouseenter|mouseleave|dblclick|paste|wheel|load|error'


def en_cadenas(txt):
    """Trozos de código que están dentro de cadenas o plantillas de texto (ahí se escribe el HTML con sus manejadores,
    también cuando el código del manejador se pasa como texto a una función auxiliar). Analizador sencillo: comillas,
    plantillas con ${…} anidados, escapes y comentarios."""
    out, i, n, pila = [], 0, len(txt), []          # pila: '`' (plantilla) o '{' (código dentro de ${})
    cur = None                                     # comilla abierta (' o ") fuera de plantillas
    buf = []
    while i < n:
        c = txt[i]
        if cur:                                    # dentro de '…' o "…"
            if c == '\\': buf.append(txt[i:i + 2]); i += 2; continue
            if c == cur or c == '\n': out.append(''.join(buf)); buf = []; cur = None
            else: buf.append(c)
            i += 1; continue
        if pila and pila[-1] == '`':               # dentro de una plantilla
            if c == '\\': buf.append(txt[i:i + 2]); i += 2; continue
            if c == '`': out.append(''.join(buf)); buf = []; pila.pop(); i += 1; continue
            if txt.startswith('${', i): out.append(''.join(buf)); buf = []; pila.append('{'); i += 2; continue
            buf.append(c); i += 1; continue
        # código
        if txt.startswith('//', i): i = txt.find('\n', i); i = n if i < 0 else i; continue
        if txt.startswith('/*', i): j = txt.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        if c in '\'"': cur = c; i += 1; continue
        if c == '`': pila.append('`'); i += 1; continue
        if c == '{' and pila: pila.append('{')
        elif c == '}' and pila and pila[-1] == '{': pila.pop()
        i += 1
    return out


def exportados():
    ex = set()
    for f in sorted(VV.glob('js/[0-9]*.js')):
        ex |= set(re.findall(r'export (?:async )?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)', f.read_text(encoding='utf-8')))
    return ex


def nombres():
    fuentes = sorted(VV.glob('js/[0-9]*.js')) + [VV / 'index.html']
    txt = ''.join(f.read_text(encoding='utf-8') for f in fuentes)
    out = set()
    for a in re.findall(r'\bon(?:' + EVENTOS + r')=\\?["\']((?:[^"\'\\]|\\.)*)', txt):
        if re.search(r'\$\{[^}]*\}\s*\(', a): raise SystemExit('manejador con nombre de función generado: ' + a[:100])
        a = re.sub(r'\$\{[^}]*\}', '0', a)
        a = re.sub(r"'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\"|`[^`]*`", '""', a)
        out |= {n for n in re.findall(r'(?<![\w$.])([A-Za-z_$][\w$]*)', a) if n not in KW and n not in NAV}
    # Funciones exportadas que se llaman dentro de una cadena o plantilla (manejadores pasados como texto)
    ex = exportados()
    for f in sorted(VV.glob('js/[0-9]*.js')):
        for trozo in en_cadenas(f.read_text(encoding='utf-8')):
            out |= {n for n in re.findall(r'(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(', trozo) if n in ex}
    return sorted(out | set(PRUEBAS))


def contenido(ns):
    lineas = [ns[i:i + 8] for i in range(0, len(ns), 8)]
    return ('/* Generado por herramientas/globales-vv.py: no editar a mano.\n'
            '   Nombres de V&V que se publican en window: los que usan los manejadores en línea del HTML de V&V y los que leen las pruebas. */\n'
            'export const GLOBALES = new Set([\n' + ''.join('  ' + ', '.join(f"'{n}'" for n in l) + ',\n' for l in lineas) + ']);\n')


if __name__ == '__main__':
    nuevo = contenido(nombres())
    if '--comprobar' in sys.argv:
        if not SALIDA.exists() or SALIDA.read_text(encoding='utf-8') != nuevo: raise SystemExit('app/modulos/vv/js/globales.js desactualizado (python3 herramientas/globales-vv.py)')
        print('Globales de V&V al día')
    else:
        SALIDA.write_text(nuevo, encoding='utf-8'); print(SALIDA.relative_to(RAIZ), '·', nuevo.count("'") // 2, 'nombres')
