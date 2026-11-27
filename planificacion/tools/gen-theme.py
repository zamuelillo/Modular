# Genera src/css/theme.css: paleta Tailwind por variables CSS, con versión oscura (original) y clara.
P = {
 'slate': 'f8fafc f1f5f9 e2e8f0 cbd5e1 94a3b8 64748b 475569 334155 1e293b 0f172a 020617',
 'cyan':  'ecfeff cffafe a5f3fc 67e8f9 22d3ee 06b6d4 0891b2 0e7490 155e75 164e63 083344',
 'red':   'fef2f2 fee2e2 fecaca fca5a5 f87171 ef4444 dc2626 b91c1c 991b1b 7f1d1d 450a0a',
 'amber': 'fffbeb fef3c7 fde68a fcd34d fbbf24 f59e0b d97706 b45309 92400e 78350f 451a03',
 'green': 'f0fdf4 dcfce7 bbf7d0 86efac 4ade80 22c55e 16a34a 15803d 166534 14532d 052e16',
 'violet':'f5f3ff ede9fe ddd6fe c4b5fd a78bfa 8b5cf6 7c3aed 6d28d9 5b21b6 4c1d95 2e1065',
 'sky':   'f0f9ff e0f2fe bae6fd 7dd3fc 38bdf8 0ea5e9 0284c7 0369a1 075985 0c4a6e 082f49',
 'orange':'fff7ed ffedd5 fed7aa fdba74 fb923c f97316 ea580c c2410c 9a3412 7c2d12 431407',
}
S = [50,100,200,300,400,500,600,700,800,900,950]
rgb = lambda h: f'{int(h[0:2],16)} {int(h[2:4],16)} {int(h[4:6],16)}'
# Tema claro: grises propios (fondos claros, texto oscuro); acentos espejados para que el texto claro pase a oscuro
LIGHT_SLATE = {50:'020617',100:'0f172a',200:'1e293b',300:'334155',400:'475569',500:'64748b',600:'94a3b8',700:'d5dce5',800:'e8edf3',900:'f6f8fb',950:'ffffff'}
ACC = {50:950,100:900,200:800,300:800,400:700,500:500,600:600,700:700,800:200,900:100,950:50}
dark, light = [], []
for fam, hexes in P.items():
    H = dict(zip(S, hexes.split()))
    for s in S:
        dark.append(f'--c-{fam}-{s}:{rgb(H[s])};')
        light.append(f'--c-{fam}-{s}:{rgb(LIGHT_SLATE[s] if fam=="slate" else H[ACC[s]])};')
keep = ':is(' + ','.join(f'[class~="bg-{f}-{s}"]' for f in P if f != 'slate' for s in (500,600,700)) + ')'
txt500 = "".join(f':root[data-theme="light"] .text-{f}-500 {{ color: rgb({rgb(dict(zip(S, P[f].split()))[700])}); }}\n' for f in P if f != "slate")
css = f"""/* Generado por tools/gen-theme.py — no editar a mano */
:root {{ color-scheme: dark; {' '.join(dark)} --app-bg:15 23 42; --app-fg:226 232 240; --scroll-thumb:51 65 85; --scroll-thumb-h:71 85 105; }}
:root[data-theme="light"] {{ color-scheme: light; {' '.join(light)} --app-bg:241 245 249; --app-fg:15 23 42; --scroll-thumb:203 213 225; --scroll-thumb-h:148 163 184; }}
/* En claro, el texto blanco pasa a oscuro salvo sobre botones y barras de color */
:root[data-theme="light"] .text-white:not({keep}) {{ color: rgb(var(--c-slate-100)); }}
:root[data-theme="light"] .placeholder\\:text-slate-600::placeholder {{ color: rgb(var(--c-slate-500)); }}
{txt500}@media print {{ :root {{ color-scheme: light; {' '.join(light)} --app-bg:255 255 255; --app-fg:15 23 42; }} .text-white:not({keep}) {{ color: rgb(var(--c-slate-100)); }} #theme-btn {{ display:none; }} }}
"""
open('src/css/theme.css','w').write(css)
cfg = 'window.tailwind = window.tailwind || {};\ntailwind.config = { theme: { extend: { colors: {' + ','.join(f"{f}:{{" + ','.join(f"{s}:'rgb(var(--c-{f}-{s}) / <alpha-value>)'" for s in S) + '}' for f in P) + '} } } };'
open('src/head/tailwind-config.js','w').write('// Generado por tools/gen-theme.py — paleta Tailwind enlazada a las variables de tema\n' + cfg + '\n')
tw4 = '@theme {\n' + ''.join(f'  --color-{f}-{s}: rgb(var(--c-{f}-{s}));\n' for f in P for s in S) + '}\n'
open('tools/tw4-theme.css','w').write('/* Solo para tests (Tailwind 4 local): misma paleta enlazada a las variables de tema */\n' + tw4)
print(len(css), len(cfg))
