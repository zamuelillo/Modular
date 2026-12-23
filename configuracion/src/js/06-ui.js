/* ===== Utilidades de interfaz ========================================= */
const PALETA = ['#38bdf8', '#f59e0b', '#34d399', '#e879f9', '#fb7185', '#a3e635', '#2dd4bf', '#fb923c'];
const coloresSistemas = m => Object.fromEntries(M.sistemas(m).map((s, i) => [s.id, PALETA[i % PALETA.length]]));

const UI = {
  btn: 'px-2 py-1 rounded border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed',
  btnAzul: 'px-2 py-1 rounded border border-sky-700 text-sky-200 hover:bg-sky-950 disabled:opacity-40 disabled:cursor-not-allowed',
  btnVerde: 'px-2 py-1 rounded border border-emerald-700 text-emerald-200 hover:bg-emerald-950 disabled:opacity-40 disabled:cursor-not-allowed',
  btnRojo: 'px-2 py-1 rounded border border-red-700 text-red-300 hover:bg-red-950 disabled:opacity-40 disabled:cursor-not-allowed',
  inp: 'bg-slate-950 border border-slate-700 rounded px-1.5 py-1 w-full min-w-0 focus:border-sky-500 outline-none',
  card(titulo, tag, cuerpo, extra = '') {
    return `<section class="border border-slate-800 bg-slate-900/60 rounded ${extra}">
      <header class="flex justify-between gap-2 px-3 py-1.5 border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
        <span>${titulo}</span><span>${tag}</span></header>
      <div class="p-3">${cuerpo}</div></section>`;
  },
  /* Insignia de nivel: L2 autonomía (verde), L1 sistema (ámbar), L0 aeronave (rojo). */
  nivel(n, titulo = true) {
    const c = n === 'L2' ? 'bg-emerald-900 text-emerald-300' : n === 'L1' ? 'bg-amber-600 text-black' : 'bg-red-600 text-white';
    return `<span class="px-1.5 rounded font-bold ${c}" ${titulo ? `title="${n} · ${NIVELES[n].ambito}: ${NIVELES[n].foro}"` : ''}>${n}</span>`;
  },
  estadoVV(e) {
    const c = { VALIDA: 'bg-emerald-900 text-emerald-300', PENDIENTE: 'bg-slate-700 text-slate-200', INVALIDADA: 'bg-red-700 text-white' }[e];
    return `<span class="px-1.5 py-0.5 rounded font-bold text-[10px] ${c}">${(ESTADOS_VV[e] ?? e).toUpperCase()}</span>`;
  },
  barra(valor, limite, rojo) {
    const escala = Math.max(limite, 1e-9) * 1.2;
    const w = Math.max(0, Math.min(100, 100 * valor / escala));
    const color = rojo ? 'bg-red-500' : (valor / limite > 0.97 ? 'bg-amber-500' : 'bg-emerald-500');
    return `<div class="relative h-2 bg-slate-800 rounded-sm overflow-hidden">
      <div class="absolute inset-y-0 left-0 ${color}" style="width:${w}%"></div>
      <div class="absolute inset-y-0 w-px bg-slate-100" style="left:${100 / 1.2}%"></div></div>`;
  },
  kpi(lab, v, sub, rojo, ir) {
    return `<button ${ir ? `data-ir="${ir}"` : ''} class="text-left border ${rojo ? 'border-red-700 bg-red-950/40' : 'border-slate-800 bg-slate-900/60'} rounded px-2 py-1.5 hover:border-slate-600">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">${lab}</div>
      <div class="text-base font-bold tabnum ${rojo ? 'text-red-300' : 'text-slate-100'}">${v}</div>
      <div class="text-[10px] text-slate-500 tabnum">${sub}</div></button>`;
  },
  avisos(errores = [], avisos = [], info = '') {
    return `${info ? `<div class="text-emerald-300 text-[11px]">${esc(info)}</div>` : ''}
      ${errores.length ? `<div class="border border-red-700 bg-red-950/60 rounded p-2 text-red-300 text-[11px]">${errores.slice(0, 15).map(x => `<div>▸ ${esc(x)}</div>`).join('')}${errores.length > 15 ? `<div>… y ${errores.length - 15} más</div>` : ''}</div>` : ''}
      ${avisos.length ? `<div class="border border-amber-700 bg-amber-950/40 rounded p-2 text-amber-300 text-[11px]">${avisos.slice(0, 15).map(x => `<div>▸ ${esc(x)}</div>`).join('')}</div>` : ''}`;
  }
};

/* Dentro de Modular: botones y campos con los componentes comunes del motor (comun.css). */
const EN_MODULAR = typeof window !== 'undefined' && !!window.VERTICE_CFG;
if (EN_MODULAR) Object.assign(UI, { btn: 'btn sm', btnAzul: 'btn sm', btnVerde: 'btn sm primary', btnRojo: 'btn sm peligro', inp: 'inp' });

/* Repinta conservando el foco y la posición del cursor (atributo data-foco). */
/* ===== Glosario en contexto ========================================== *
 * gl(término, texto): marca un término; al pulsarlo se abre su definición
 * (del array GLOSARIO del manual) con un enlace al glosario completo.
 * glosTxt(texto ya escapado): enlaza la primera aparición de T0–T8, MTOW
 * y CdG en mensajes generados (avisos, disparadores).
 * ===================================================================== */
const gl = (t, txt = esc(t)) => `<button type="button" data-glos="${esc(t)}" class="underline decoration-dotted decoration-sky-400 underline-offset-2 cursor-help hover:text-sky-200">${txt}</button>`;
function glosTxt(h) {
  const vistos = new Set();
  return h.replace(/\b(T[0-8]|MTOW|CdG)\b/g, m => vistos.has(m) ? m : (vistos.add(m), gl(m)));
}
const GlosPop = {
  cerrar() { document.getElementById('glos-pop')?.remove(); },
  abrir(btn) {
    const t = btn.dataset.glos, g = (typeof GLOSARIO !== 'undefined' ? GLOSARIO : []).find(x => x[0] === t);
    this.cerrar(); if (!g) return;
    const r = btn.getBoundingClientRect(), d = document.createElement('div');
    d.id = 'glos-pop'; d.setAttribute('role', 'dialog');
    d.className = 'fixed z-50 w-80 max-w-[90vw] border border-sky-700 bg-slate-950 rounded shadow-lg p-3 space-y-1.5 text-[12px]';
    d.innerHTML = `<div class="flex items-start justify-between gap-2"><b class="text-slate-100">${esc(g[0])}</b><button type="button" data-glos-cerrar class="text-slate-500 hover:text-slate-200" aria-label="Cerrar">✕</button></div>
      <div class="text-[10px] text-slate-500">${esc(g[1])}</div><p class="text-slate-300 leading-snug">${esc(g[2])}</p>
      <button type="button" data-glos-ver="${esc(g[0])}" class="text-sky-300 hover:underline text-[11px]">Ver en el glosario →</button>`;
    d.style.top = Math.min(window.innerHeight - 40, r.bottom + 6) + 'px';
    d.style.left = Math.max(8, Math.min(window.innerWidth - 330, r.left)) + 'px';
    document.body.appendChild(d);
  }
};
document.addEventListener('click', e => {
  const ver = e.target.closest('[data-glos-ver]');
  if (ver) { GlosPop.cerrar(); Manual.gqPend = ver.dataset.glosVer; Manual.s.sec = 'glos'; Manual.cambio(); Store.ir('manual'); return; }
  if (e.target.closest('[data-glos-cerrar]')) return GlosPop.cerrar();
  const b = e.target.closest('[data-glos]');
  if (b) { e.preventDefault(); return GlosPop.abrir(b); }
  if (!e.target.closest('#glos-pop')) GlosPop.cerrar();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') GlosPop.cerrar(); });

function pintar(el, html) {
  const a = document.activeElement;
  const key = a && el.contains(a) ? a.getAttribute('data-foco') : null;
  let sel = null;
  try { if (key && typeof a.selectionStart === 'number') sel = [a.selectionStart, a.selectionEnd]; } catch { sel = null; }
  const borradores = [...el.querySelectorAll('[data-borrador]')].filter(x => x.value).map(x => [x.dataset.foco, x.value]);   // lo escrito y aún sin enviar
  el.innerHTML = html;
  for (const [k, v] of borradores) { const x = el.querySelector(`[data-borrador][data-foco="${CSS.escape(k)}"]`); if (x) x.value = v; }
  if (key) {
    const b = el.querySelector(`[data-foco="${CSS.escape(key)}"]`);
    if (b) { b.focus(); try { if (sel) b.setSelectionRange(sel[0], sel[1]); } catch { /* no aplica */ } }
  }
}

/* Clase base: se repinta (agrupado por frame) cuando cambia el Store. */
class Vista extends HTMLElement {
  connectedCallback() {
    this._f = () => this.programar();
    Store.on('cambio', this._f);
    this.iniciar?.();
    this.render();
  }
  disconnectedCallback() { Store.off('cambio', this._f); }
  programar() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this.render(); });
  }
}

/* ===== Diagrama de posiciones (vista lateral X–Z o en planta X–Y) ===== */
function svgPlano(m, A, Ab, plano) {
  const ac = m.aeronave, L = ac.longitudReferencia_mm, col = coloresSistemas(m);
  const comps = M.componentes(m);
  const kv = plano === 'XZ' ? 'z_mm' : 'y_mm', ka = plano === 'XZ' ? 'z' : 'y';
  const xs = comps.map(c => c.x_mm).concat([0, L]), vs = comps.map(c => c[kv]).concat([0]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); const px = (x1 - x0) * 0.04 + 20; x0 -= px; x1 += px;
  let v0 = Math.min(...vs), v1 = Math.max(...vs); const pv = Math.max(40, (v1 - v0) * 0.12); v0 -= pv; v1 += pv;
  const W = 600, pl = 6, pr = 6, pt = 8, pb = 20;
  const sx = (W - pl - pr) / (x1 - x0);
  const H = Math.max(110, Math.min(300, (v1 - v0) * sx)), sv = H / (v1 - v0);
  const X = x => pl + (x - x0) * sx;
  const V = v => plano === 'XZ' ? pt + (v1 - v) * sv : pt + (v - v0) * sv;   // planta: Y+ (ala derecha) hacia abajo
  const tot = H + pt + pb;
  const paso = [50, 100, 200, 250, 500, 1000, 2000].find(p => (x1 - x0) / p <= 10) || 5000;
  const p = [];
  const xa = L * (ac.cdgIdeal_pct - ac.cdgTolerancia_pct) / 100, xb = L * (ac.cdgIdeal_pct + ac.cdgTolerancia_pct) / 100;
  p.push(`<rect x="${X(xa)}" y="${pt}" width="${Math.max(1, X(xb) - X(xa))}" height="${H}" fill="#065f46" fill-opacity=".35" stroke="#059669" stroke-width=".8"/>`);
  p.push(`<line x1="${X(L * ac.cdgIdeal_pct / 100)}" x2="${X(L * ac.cdgIdeal_pct / 100)}" y1="${pt}" y2="${pt + H}" stroke="#6ee7b7" stroke-width=".8"/>`);
  if (plano === 'XY' && ac.cdgLateralTol_mm > 0)
    p.push(`<rect x="${pl}" y="${V(-ac.cdgLateralTol_mm)}" width="${W - pl - pr}" height="${Math.max(1, V(ac.cdgLateralTol_mm) - V(-ac.cdgLateralTol_mm))}" fill="#065f46" fill-opacity=".18"/>`);
  p.push(`<line x1="${X(0)}" x2="${X(L)}" y1="${V(0)}" y2="${V(0)}" stroke="#475569" stroke-dasharray="4 3"/>`);
  for (let t = Math.ceil(x0 / paso) * paso; t <= x1; t += paso)
    p.push(`<line x1="${X(t)}" x2="${X(t)}" y1="${pt + H}" y2="${pt + H + 3}" stroke="#475569"/><text x="${X(t)}" y="${pt + H + 13}" fill="#64748b" font-size="9" text-anchor="middle">${t}</text>`);
  for (const c of [...comps].sort((a, b) => b.masa_g - a.masa_g)) {
    const r = 2.5 + Math.sqrt(Math.max(0, c.masa_g)) * 0.22, s = M.sistemaDe(m, c.id);
    p.push(`<circle cx="${X(c.x_mm)}" cy="${V(c[kv])}" r="${r}" fill="${col[s] || '#94a3b8'}" fill-opacity=".45" stroke="${col[s] || '#94a3b8'}" stroke-width=".8"><title>${esc(c.id)} · ${esc(c.nombre)}\n${fmt(c.masa_g, 1)} g @ X ${fmt(c.x_mm)} · Y ${fmt(c.y_mm)} · Z ${fmt(c.z_mm)} mm</title></circle>`);
  }
  M.sistemas(m).forEach((s, i) => {
    const a = A[s.id]; if (!(a.masa > 0)) return;
    const cx = X(a.x), cy = V(a[ka]), ly = i % 2 ? cy + 15 : cy - 5;   // etiquetas alternas para no solaparse
    p.push(`<path d="M${cx},${cy - 6}L${cx + 6},${cy}L${cx},${cy + 6}L${cx - 6},${cy}Z" fill="${col[s.id]}" stroke="#0a0d12" stroke-width="1.5"><title>CdG ${esc(s.nombre)}: X ${fmt(a.x, 1)} · Y ${fmt(a.y, 1)} · Z ${fmt(a.z, 1)} mm</title></path>`);
    p.push(`<text x="${cx + 8}" y="${ly}" fill="${col[s.id]}" font-size="9">${esc(s.id)}</text>`);
  });
  const R = A[RAIZ];
  if (Ab && Ab[RAIZ].masa > 0) {
    const bx = X(Ab[RAIZ].x), by = V(Ab[RAIZ][ka]);
    p.push(`<circle cx="${bx}" cy="${by}" r="8" fill="none" stroke="#94a3b8" stroke-dasharray="2 2"><title>CdG línea base</title></circle>`);
  }
  if (R.masa > 0) {
    const fuera = Math.abs(100 * R.x / L - ac.cdgIdeal_pct) > ac.cdgTolerancia_pct || (ac.cdgLateralTol_mm > 0 && Math.abs(R.y) > ac.cdgLateralTol_mm);
    const cx = X(R.x), cy = V(R[ka]), c = fuera ? '#ef4444' : '#f8fafc';
    p.push(`<g stroke="${c}" stroke-width="1.6" fill="none"><circle cx="${cx}" cy="${cy}" r="8"/><line x1="${cx - 12}" x2="${cx + 12}" y1="${cy}" y2="${cy}"/><line x1="${cx}" x2="${cx}" y1="${cy - 12}" y2="${cy + 12}"/><title>CdG aeronave: X ${fmt(R.x, 1)} mm (${fmt(100 * R.x / L, 2)} %) · Y ${fmt(R.y, 1)} · Z ${fmt(R.z, 1)} mm</title></g>`);
  }
  const et = plano === 'XZ' ? 'Vista lateral (X → cola, Z ↑)' : 'Vista en planta (X → cola, Y+ ↓ ala dcha.)';
  return `<svg viewBox="0 0 ${W} ${tot}" class="w-full h-auto bg-slate-950 rounded border border-slate-800" role="img" aria-label="${et}">
    <text x="${pl + 2}" y="${pt + 9}" fill="#64748b" font-size="9">${et} · mm</text>${p.join('')}</svg>`;
}

