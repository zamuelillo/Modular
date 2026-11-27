#!/usr/bin/env python3
"""Política de seguridad de contenido (CSP) de Vértice: una sola fuente, app/motor/politica-seguridad.txt.

La escribe en todas las páginas (etiqueta <meta> tras el charset), en la plantilla de Planificación
(planificacion/src/index.html; su compilación la lleva a la página del módulo) y en la app de escritorio
(escritorio/src-tauri/tauri.conf.json). Con --comprobar solo comprueba que todo está al día (lo usan las pruebas).

Qué permite: scripts y estilos de la propia app (también en línea: las vistas usan manejadores onclick), fuentes de
Google Fonts, imágenes propias, data: y blob:, y conexiones solo a la propia app, al canal de la app de escritorio y
a servidores locales (IA local del copiloto). Nada de scripts ni conexiones externas, objetos incrustados ni marcos.
"""
import json, re, sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
POLITICA = ' '.join((RAIZ / 'app/motor/politica-seguridad.txt').read_text(encoding='utf-8').split())
META = f'<meta http-equiv="Content-Security-Policy" content="{POLITICA}">'
PAGINAS = sorted([*RAIZ.glob('app/*.html'), *RAIZ.glob('app/modulos/*/index.html')]) + [RAIZ / 'planificacion/src/index.html']
PAGINAS = [p for p in PAGINAS if p.as_posix().find('app/modulos/planificacion/') < 0]  # se compila desde planificacion/src
RE_META = re.compile(r'<meta http-equiv="Content-Security-Policy"[^>]*>')
RE_CHARSET = re.compile(r'(<meta charset="[^"]+">)', re.I)


def con_meta(html):
    if RE_META.search(html): return RE_META.sub(META, html, count=1)
    m = RE_CHARSET.search(html)
    if not m: raise SystemExit('sin <meta charset>: no sé dónde poner la política')
    sangria = re.search(r'([ \t]*)' + re.escape(m.group(1)), html).group(1)
    return html[:m.end()] + '\n' + sangria + META + html[m.end():]


def con_tauri(txt):
    d = json.loads(txt); seg = d['app'].setdefault('security', {})
    seg['csp'] = POLITICA
    seg['dangerousDisableAssetCspModification'] = True   # sin nonces de Tauri: si no, se ignoraría 'unsafe-inline'
    return json.dumps(d, ensure_ascii=False, indent=2) + '\n'


def main():
    comprobar = '--comprobar' in sys.argv; mal = []
    objetivos = [(p, con_meta) for p in PAGINAS] + [(RAIZ / 'escritorio/src-tauri/tauri.conf.json', con_tauri)]
    for p, f in objetivos:
        antes = p.read_text(encoding='utf-8'); despues = f(antes)
        if antes != despues:
            if comprobar: mal.append(p.relative_to(RAIZ).as_posix())
            else: p.write_text(despues, encoding='utf-8'); print('actualizada', p.relative_to(RAIZ))
    if comprobar:
        if mal: raise SystemExit('Política de seguridad desactualizada en: ' + ', '.join(mal) + ' (python3 herramientas/aplicar-csp.py)')
        print('Política de seguridad al día en', len(objetivos), 'ficheros')


if __name__ == '__main__': main()
