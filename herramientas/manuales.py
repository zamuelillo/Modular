#!/usr/bin/env python3
"""Manuales dentro de la app: convierte docs/manual-usuario.md y docs/manuales/<módulo>.md en páginas HTML en app/manuales/
(con la política de seguridad de la app), copia el Markdown para descargarlo y el mapa de uso (arquitectura-uso.html).
La pantalla inicial las enlaza. Con --comprobar, falla si app/manuales no está al día (lo usan las pruebas).
Conversor mínimo de Markdown: títulos, párrafos, listas, tablas, negrita, cursiva, código y enlaces."""
import html, re, sys, shutil
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS, SALIDA = RAIZ / 'docs', RAIZ / 'app/manuales'
POLITICA = ' '.join((RAIZ / 'app/motor/politica-seguridad.txt').read_text(encoding='utf-8').split())
MANUALES = [('general', DOCS / 'manual-usuario.md', 'Manual general')] + [
    (m, DOCS / 'manuales' / f'{m}.md', n) for m, n in [('requisitos', 'Requisitos'), ('vv', 'V&V'), ('planificacion', 'Planificación'), ('calificacion', 'Calificación'), ('roadmap', 'Roadmap'), ('configuracion', 'Configuración'), ('cuadro', 'Cuadro de mando')]]

def enlace(url):
    url = url.replace('../manual-usuario.md', 'general.html').replace('manual-usuario.md', 'general.html').replace('../arquitectura-uso.html', 'arquitectura-uso.html').replace('manuales/', '')
    return re.sub(r'^([\w-]+)\.md(#.*)?$', lambda m: f'{m.group(1)}.html{m.group(2) or ""}', url)

def linea(t):
    t = html.escape(t, quote=False)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda m: f'<a href="{html.escape(enlace(html.unescape(m.group(2))))}">{m.group(1)}</a>', t)
    t = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![\w*])\*([^*\n]+)\*(?![\w*])', r'<em>\1</em>', t)
    return t

def slug(t):
    t = re.sub(r'[^\w\s-]', '', t.lower()); return re.sub(r'\s+', '-', t.strip())

def convertir(md):
    out, i, L, toc = [], 0, md.split('\n'), []
    while i < len(L):
        l = L[i]
        if not l.strip(): i += 1; continue
        m = re.match(r'^(#{1,4}) (.*)', l)
        if m:
            n, t = len(m.group(1)), m.group(2); s = slug(t)
            if n == 2: toc.append((s, t))
            out.append(f'<h{n} id="{s}">{linea(t)}</h{n}>'); i += 1; continue
        if l.startswith('|'):
            filas = []
            while i < len(L) and L[i].startswith('|'): filas.append([c.strip() for c in L[i].strip().strip('|').split('|')]); i += 1
            cab, cuerpo = filas[0], [f for f in filas[1:] if not all(re.fullmatch(r':?-+:?', c) for c in f)]
            out.append('<div class="tabla"><table><thead><tr>' + ''.join(f'<th>{linea(c)}</th>' for c in cab) + '</tr></thead><tbody>'
                       + ''.join('<tr>' + ''.join(f'<td>{linea(c)}</td>' for c in f) + '</tr>' for f in cuerpo) + '</tbody></table></div>'); continue
        if re.match(r'^\s*([-*]|\d+\.) ', l):
            ord_ = bool(re.match(r'^\s*\d+\. ', l)); items = []
            while i < len(L) and (re.match(r'^\s*([-*]|\d+\.) ', L[i]) or (L[i].startswith('   ') and L[i].strip() and items)):
                if re.match(r'^\s*([-*]|\d+\.) ', L[i]): items.append(re.sub(r'^\s*([-*]|\d+\.) ', '', L[i]))
                else: items[-1] += ' ' + L[i].strip()
                i += 1
            tag = 'ol' if ord_ else 'ul'
            out.append(f'<{tag}>' + ''.join(f'<li>{linea(x)}</li>' for x in items) + f'</{tag}>'); continue
        par = []
        while i < len(L) and L[i].strip() and not re.match(r'^(#{1,4} |\||\s*([-*]|\d+\.) )', L[i]): par.append(L[i].strip()); i += 1
        out.append(f'<p>{linea(" ".join(par))}</p>')
    return '\n'.join(out), toc

PLANTILLA = '''<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{pol}">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{titulo} · Vértice</title>
<link rel="stylesheet" href="manual.css"></head>
<body><header class="barra"><a class="btn" href="../inicio.html?elegir">← Volver al inicio</a><span class="tit">Vértice · {titulo}</span>
<nav class="otros" aria-label="Otros manuales">{otros}</nav>
<span class="acc"><button class="btn" type="button" id="imprimir" title="Imprimir o guardar como PDF">Imprimir / PDF</button><a class="btn" id="descargar" href="{id}.md" download="vertice-manual-{id}.md">Descargar</a></span></header>
<main class="doc">{toc}{cuerpo}</main><script src="manual.js"></script></body></html>
'''

def generar():
    fic = {}
    for id_, src, nombre in MANUALES:
        md = src.read_text(encoding='utf-8'); cuerpo, toc = convertir(md)
        otros = ' · '.join(f'<a href="{o}.html"{" aria-current=\"page\"" if o == id_ else ""}>{html.escape(n)}</a>' for o, _, n in MANUALES)
        indice = f'<nav class="toc" aria-label="Contenido"><b>Contenido</b><ol>{"".join(f"<li><a href=\"#{s}\">{linea(t)}</a></li>" for s, t in toc)}</ol></nav>' if len(toc) > 3 else ''
        fic[f'{id_}.html'] = PLANTILLA.format(pol=POLITICA, titulo=html.escape(nombre if id_ == 'general' else 'Manual de ' + nombre), otros=otros, id=id_, toc=indice, cuerpo=cuerpo)
        fic[f'{id_}.md'] = md
    fic['arquitectura-uso.html'] = (DOCS / 'arquitectura-uso.html').read_text(encoding='utf-8')
    return fic

if __name__ == '__main__':
    fic = generar()
    if '--comprobar' in sys.argv:
        mal = [n for n, t in fic.items() if not (SALIDA / n).exists() or (SALIDA / n).read_text(encoding='utf-8') != t]
        if mal: raise SystemExit('app/manuales desactualizado (python3 herramientas/manuales.py): ' + ', '.join(mal))
        print('Manuales de la app al día'); sys.exit(0)
    SALIDA.mkdir(exist_ok=True)
    for n, t in fic.items(): (SALIDA / n).write_text(t, encoding='utf-8')
    print(len(fic), 'ficheros en', SALIDA.relative_to(RAIZ))
