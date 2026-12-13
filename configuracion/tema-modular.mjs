// Tema de Modular para el Árbitro dentro de la app: traduce las utilidades de color de Tailwind que usa el Árbitro
// (arbitro.css) a los colores comunes del motor (app/motor/comun.css: --bg, --surface, --ink, --accent, --ok…), en claro
// u oscuro según el equipo. Solo se aplica bajo html.vx-modular (la página del módulo); dist/swap.html no cambia.
const FAM = { slate: 'g', gray: 'g', zinc: 'g', neutral: 'g', stone: 'g', sky: 'a', blue: 'a', cyan: 'a', teal: 'a', indigo: 'p', violet: 'p', purple: 'p', fuchsia: 'p',
  emerald: 'ok', green: 'ok', lime: 'ok', red: 'fail', rose: 'fail', amber: 'warn', yellow: 'warn', orange: 'warn' };
const SEM = { a: '--accent', p: '--pend', ok: '--ok', fail: '--fail', warn: '--warn' };
const mezcla = (v, pct, base = '--surface') => `color-mix(in srgb, var(${v}) ${pct}%, var(${base}))`;
function color(prop, fam, tono, alfa) {
  const n = +tono, f = FAM[fam]; if (!f) return null;
  let c;
  if (f === 'g') {
    if (prop === 'bg') c = n >= 950 ? 'var(--bg)' : n >= 900 ? 'var(--surface)' : n >= 800 ? 'var(--surface2)' : n >= 600 ? 'var(--line)' : n >= 400 ? 'var(--muted)' : 'var(--ink)';
    else if (prop === 'text') c = n <= 300 ? 'var(--ink)' : 'var(--muted)';
    else c = n >= 700 ? 'var(--line)' : 'var(--muted)';
  } else {
    const v = SEM[f];
    if (prop === 'bg') c = n >= 900 ? mezcla(v, 14) : n >= 800 ? mezcla(v, 24) : `var(${v})`;
    else if (prop === 'border') c = n >= 800 ? mezcla(v, 45) : `var(${v})`;
    else c = `var(${v})`;
  }
  return alfa ? `color-mix(in srgb, ${c} ${alfa}%, transparent)` : c;
}
const PROP = { bg: 'background-color', text: 'color', border: 'border-color', decoration: 'text-decoration-color', accent: 'accent-color', ring: '--tw-ring-color' };
export function temaModular(css) {
  const reglas = new Set();
  const re = /\.((?:hover\\:|focus\\:|disabled\\:)?)(bg|text|border|decoration|accent|ring)-([a-z]+)-(\d{2,3})((?:\\\/\d+)?)((?::[a-z-]+)*)/g;
  for (const m of css.matchAll(re)) {
    const [sel, pre, prop, fam, tono, alfa, pseudo] = m;
    const c = color(prop, fam, tono, alfa ? alfa.replace('\\/', '') : null); if (!c) continue;
    reglas.add(`html.vx-modular ${sel}{${PROP[prop]}:${c}}`);
  }
  return `/* Generado por tema-modular.mjs */
html.vx-modular,html.vx-modular body{background:var(--bg)!important;color:var(--ink)!important;font-family:var(--body);font-size:13px;color-scheme:light dark}
html.vx-modular .font-mono{font-family:var(--body)} html.vx-modular .tabnum,html.vx-modular code,html.vx-modular .mono{font-family:var(--mono)}
html.vx-modular select,html.vx-modular input,html.vx-modular textarea{color-scheme:light dark}
html.vx-modular .bg-\\[\\#0a0d12\\]{background-color:var(--bg)} html.vx-modular .bg-\\[\\#1a1408\\]{background-color:${mezcla('--warn', 14)}}
html.vx-modular .bg-black,html.vx-modular .bg-black\\/60{background-color:color-mix(in srgb,var(--ink) 35%,transparent)}
html.vx-modular [class*="bg-slate-"].text-white,html.vx-modular [class*="bg-slate-"] .text-white{color:var(--ink)}
html.vx-modular h2{font-family:var(--display);font-size:16px}
html.vx-modular #pestanas{background:var(--surface)!important;border-color:var(--line)!important;padding:6px 16px 0}
html.vx-modular #pestanas [data-tab]{border:0!important;border-bottom:2px solid transparent!important;border-radius:0!important;background:none!important;color:var(--muted)!important;padding:7px 12px;font-weight:500}
html.vx-modular #pestanas [data-tab].font-bold{color:var(--ink)!important;border-bottom-color:var(--accent)!important;font-weight:600}
html.vx-modular #pestanas a{color:var(--muted);padding:7px 12px;text-decoration:none} html.vx-modular #pestanas a:hover{color:var(--ink)}
${[...reglas].join('\n')}
`;
}
