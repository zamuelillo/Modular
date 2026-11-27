# Divide el HTML monolítico en fuentes (uso único en F2). Cortes contiguos: el orden original se conserva.
import re, sys, os
src = open(sys.argv[1], encoding='utf-8').read().split('\n')
out = sys.argv[2]
L = lambda a, b: '\n'.join(src[a-1:b]) + '\n'   # líneas a..b (1-based, inclusivas)
def find(pat):
    for i, l in enumerate(src, 1):
        if re.match(r'^        (async )?(function|const|let) ' + pat + r'\b', l): return i
    raise SystemExit('no encontrado ' + pat)
def lead(i):  # sube para incluir comentarios y líneas en blanco que preceden a la declaración
    while i > 1 and (src[i-2].strip().startswith('//') or src[i-2].strip() == ''): i -= 1
    return i
i_style0 = src.index('    <style>') + 1; i_style1 = src.index('    </style>') + 1
i_body = next(i for i, l in enumerate(src, 1) if l.startswith('<body'))
i_s0 = src.index('    <script>') + 1; i_s1 = src.index('    </script>') + 1
i_d0 = next(i for i, l in enumerate(src, 1) if l.startswith('<!-- ===== DEBUG-MODULE:START'))
i_d1 = next(i for i, l in enumerate(src, 1) if l.startswith('<!-- ===== DEBUG-MODULE:END'))
mods = [('01-estado-y-datos-ejemplo', None), ('02-csv-y-calculo-pbs', 'toggleModal'), ('03-arbol-y-navegacion', 'refreshTree'),
        ('04-equipo', 'ensureTeam'), ('05-kpis-y-economico', 'productsList'), ('06-dashboards-y-configuracion', 'cur'),
        ('07-productos-e-hitos', 'kpBox'), ('08-motor-planificacion', 'toDay'), ('09-recursos-y-reparto', 'isSub'),
        ('10-gantt', 'pbsWho'), ('11-contrataciones-headhunter-y-utilidades', 'openHires'), ('12-proveedores-y-subcontratacion', 'provs'),
        ('13-informes', 'openRep'), ('14-almacenamiento', 'idbOpen'), ('15-actividades-y-generar-plan', 'nextItemId'), ('16-edicion-y-ficha-de-nodo', 'update')]
starts = [i_s0 + 1] + [lead(find(p)) for _, p in mods[1:]] + [i_s1]
assert starts == sorted(starts), starts
names = []
for k, (n, _) in enumerate(mods):
    open(f'{out}/js/{n}.js', 'w', encoding='utf-8').write(L(starts[k], starts[k+1] - 1)); names.append(n)
open(f'{out}/css/app.css', 'w', encoding='utf-8').write(L(i_style0 + 1, i_style1 - 1))
open(f'{out}/html/body.html', 'w', encoding='utf-8').write(L(i_body + 1, i_s0 - 1))
open(f'{out}/debug/debug-module.html', 'w', encoding='utf-8').write(L(i_d0, i_d1))
tpl = L(1, i_style0) + '<!-- @include css/app.css -->\n' + L(i_style1, i_body) + '<!-- @include html/body.html -->\n' + L(i_s0, i_s0) \
    + ''.join(f'<!-- @include js/{n}.js -->\n' for n in names) + L(i_s1, i_s1) + '<!-- @include-dev debug/debug-module.html -->\n' + '\n'.join(src[i_d1:])
open(f'{out}/index.html', 'w', encoding='utf-8').write(tpl)
print('cortes', starts)
