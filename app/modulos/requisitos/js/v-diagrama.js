/* Diagrama de relaciones (estilo del Redactor): árbol por niveles L0 → L1 → L2 con nodos externos,
   color por estado, tipo o estado VV, avisos, cadena resaltada, panel de información, zoom y exportación. */
import * as M from './modelo.js';
import * as E from './ears.js';
import { esc, descargar, toast } from './ui.js';

const HEX = { bg: '#0d1117', panel: '#131a23', panel2: '#18212c', line: '#26313f', line2: '#3a4757', fg: '#e6edf3', muted: '#8b98a8', accent: '#5eead4', warn: '#fbbf24', ok: '#4ade80', bad: '#f87171', grey: '#94a3b8', info: '#7dd3fc', vio: '#c4b5fd', blue: '#93c5fd' };
/* Colores bien separados (también con daltonismo) y un icono por estado: dos estados nunca se distinguen solo por un tono parecido. */
const EST = { 'Propuesto': ['#4e9cff', '○'], 'En progreso': ['#b48cff', '▶'], 'Pendiente de validar': ['#ff9f1c', '⧗'], 'En revisión': ['#ffd23f', '?'], 'Aceptado': ['#a3e635', '✓'], 'Aprobado': ['#16c060', '✓✓'], 'Rechazado': ['#f43f5e', '✕'], 'Eliminado': ['#6b7280', '–'] };
const VV = { 'Sin plan': ['#ff9f1c', '!'], 'Fallido': ['#f43f5e', '✕'], 'No probado': ['#8b98a8', '○'], 'En curso': ['#4e9cff', '▶'], 'Preparado': ['#b48cff', '●'], 'Aprobado': ['#16c060', '✓'], 'Omitido': ['#ffd23f', '–'], 'Eliminado': ['#6b7280', '–'] };
const PALETA = ['#56b4e9', '#e69f00', '#009e73', '#f0e442', '#cc79a7', '#d55e00', '#4e9cff', '#a3e635', '#b48cff', '#f43f5e', '#22d3ee', '#f5f5f5'];
const SIN = ['#6b7280', ''];
const COLOR = {
  estado: { lbl: 'Estado', fn: (d, r) => EST[r.estado] || SIN, leyenda: () => M.ESTADOS.filter(e => e !== 'Eliminado').map(e => [e, ...(EST[e] || SIN)]) },
  tipo: { lbl: 'Tipo', fn: (d, r) => { const i = d.config.tipos.findIndex(t => t.codigo === r.tipo); return i < 0 ? SIN : [PALETA[i % PALETA.length], String.fromCharCode(65 + (i % 26))]; }, leyenda: d => [...d.config.tipos.map((t, i) => [t.nombre, PALETA[i % PALETA.length], String.fromCharCode(65 + (i % 26))]), ['Sin tipo', ...SIN]] },
  vv: { lbl: 'Estado VV', fn: (d, r) => VV[M.estadoVVDe(d, r.uid)] || SIN, leyenda: () => Object.entries(VV).filter(([k]) => k !== 'Eliminado').map(([k, v]) => [k, ...v]) }
};
const COL_REL = { depende: '#fbbf24', refina: '#93c5fd', derivado: '#c4b5fd', relacionado: '#94a3b8', conflicto: '#f87171' };
const NW = 188, NH = 74, GX = 20, GY = 62, LBL = 110, TOP = 24;
const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function wrapText(t, n, max) {
  const w = String(t || '').split(/\s+/), L = []; let cur = '';
  for (const x of w) { if ((cur + ' ' + x).trim().length > n) { if (cur) L.push(cur); cur = x; } else cur = (cur + ' ' + x).trim(); if (L.length === max) break; }
  if (L.length < max && cur) L.push(cur); if (L.length === max && w.join(' ').length > L.join(' ').length) L[max - 1] = L[max - 1].replace(/.{0,2}$/, '') + '…'; return L.slice(0, max);
}
function descSis(d, uid) { const out = new Set([uid]); let add = true; while (add) { add = false; for (const s of Object.values(d.sistemas)) if (s.padre && out.has(s.padre) && !out.has(s.uid)) { out.add(s.uid); add = true; } } return out; }
const st = { color: 'estado', sis: '', nivel: '', elim: false, rels: false, sel: null, vb: null };

export function grafo(d, o = st) {
  let list = Object.values(d.requisitos).filter(r => (o.elim || r.estado !== 'Eliminado') && (!o.nivel || r.nivel === o.nivel));
  const dim = new Set();
  if (o.sis) {
    const S = descSis(d, o.sis), keep = new Set(list.filter(r => S.has(r.sistema)));
    [...keep].forEach(r => { let p = d.requisitos[r.padre], k = 0; while (p && k++ < 200) { if (!S.has(p.sistema)) dim.add(p.uid); keep.add(p); p = d.requisitos[p.padre]; } });
    list = list.filter(r => keep.has(r));
  }
  const errs = new Map(); M.validar(d).forEach(p => errs.set(p.uid, (errs.get(p.uid) || 0) + 1));
  const cfg = M.redaccionDe(d), nodes = new Map();
  list.forEach(r => {
    const v = M.comprobarRedaccion(d, r);
    nodes.set(r.uid, { key: r.uid, r, id: r.id, level: Math.max(0, M.NIVELES.indexOf(r.nivel)), kids: [], errs: errs.get(r.uid) || 0, avs: v.avisos.length, dim: dim.has(r.uid),
      over: E.sobrerrepartido(r, M.hijosDe(d, r.uid).filter(h => h.estado !== 'Eliminado'), cfg) });
  });
  list.forEach(r => {
    const n = nodes.get(r.uid); let pk = null;
    if (r.fuenteExterna) { pk = 'ext:' + r.fuenteExterna; if (!nodes.has(pk)) nodes.set(pk, { key: pk, ext: true, id: r.fuenteExterna, level: -1, kids: [] }); }
    else if (r.padre) { if (nodes.has(r.padre) && r.padre !== r.uid) pk = r.padre; else if (!d.requisitos[r.padre]) n.missing = r.padre; }
    n.parent = pk;
  });
  for (const n of nodes.values()) { let x = n.parent, seen = new Set([n.key]), k = 0; while (x && k++ < 5000) { if (seen.has(x)) { n.parent = null; n.cycle = true; break; } seen.add(x); x = nodes.get(x)?.parent; } }
  for (const n of nodes.values()) if (n.parent) nodes.get(n.parent).kids.push(n);
  const sortN = (a, b) => (a.level - b.level) || M.natural(a.id, b.id);
  for (const n of nodes.values()) n.kids.sort(sortN);
  const roots = [...nodes.values()].filter(n => !n.parent).sort((a, b) => ((b.kids.length ? 1 : 0) - (a.kids.length ? 1 : 0)) || (a.ext ? -1 : 0) - (b.ext ? -1 : 0) || sortN(a, b));
  let cur = 0; const place = n => { if (!n.kids.length) { n.x = cur++; return; } n.kids.forEach(place); n.x = (n.kids[0].x + n.kids.at(-1).x) / 2; };
  roots.forEach(r => { place(r); cur += 0.35; });
  const hasExt = [...nodes.values()].some(n => n.ext);
  const rows = []; if (hasExt) rows.push({ level: -1, code: 'EXT', name: 'Nodos externos' });
  M.NIVELES.forEach((lv, i) => rows.push({ level: i, code: lv, name: ['Sistema', 'Subsistema', 'Equipo'][i] }));
  rows.forEach((row, i) => row.y = TOP + i * (NH + GY));
  const rowY = new Map(rows.map(r => [r.level, r.y]));
  for (const n of nodes.values()) { n.px = LBL + n.x * (NW + GX); n.py = rowY.get(n.level); }
  const W = Math.max(LBL + Math.ceil(cur) * (NW + GX) + GX, 600), H = TOP + rows.length * (NH + GY);
  const rels = Object.values(d.relaciones).filter(l => l.activa !== false && nodes.has(l.de) && nodes.has(l.a));
  return { nodes, rows, W, H, rels, count: list.length, orphans: [...nodes.values()].filter(n => !n.ext && !n.parent && n.level > 0).length,
    missing: [...nodes.values()].filter(n => n.missing).length, cycles: [...nodes.values()].filter(n => n.cycle).length, ext: [...nodes.values()].filter(n => n.ext).length };
}
function cadena(G, key) {
  if (!key || !G.nodes.has(key)) return null; const s = new Set(); let x = key;
  while (x) { s.add(x); x = G.nodes.get(x)?.parent; }
  const down = n => n.kids.forEach(k => { s.add(k.key); down(k); }); down(G.nodes.get(key)); return s;
}
export function svg(d, G, o) {
  const col = COLOR[o.color].fn, ch = cadena(G, o.sel), P = [];
  P.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${G.W} ${G.H}" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif">`);
  if (o.bg) P.push(`<rect width="${G.W}" height="${G.H}" fill="${HEX.bg}"/>`);
  G.rows.forEach((r, i) => P.push(`<rect x="0" y="${r.y - GY / 2 + 6}" width="${G.W}" height="${NH + GY - 12}" fill="${i % 2 ? HEX.bg : HEX.panel}" opacity="${o.bg ? 1 : .55}"/>`,
    `<text x="14" y="${r.y + NH / 2 - 4}" fill="${r.level < 0 ? HEX.info : HEX.accent}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="15" font-weight="700">${xe(r.code)}</text>`,
    `<text x="14" y="${r.y + NH / 2 + 13}" fill="${HEX.muted}" font-size="10.5">${xe(r.name)}</text>`));
  for (const n of G.nodes.values()) {
    if (!n.parent) continue; const p = G.nodes.get(n.parent);
    const x1 = p.px + NW / 2, y1 = p.py + NH, x2 = n.px + NW / 2, y2 = n.py, my = (y1 + y2) / 2, on = ch && ch.has(n.key) && ch.has(p.key);
    P.push(`<path d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" fill="none" stroke="${on ? HEX.accent : HEX.line2}" stroke-width="${on ? 2.4 : 1.4}" ${p.ext ? 'stroke-dasharray="5 4"' : ''} opacity="${ch && !on ? .4 : 1}"/>`);
  }
  if (o.rels) {
    P.push('<defs>' + Object.entries(COL_REL).map(([k, c]) => `<marker id="fl-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker>`).join('') + '</defs>');
    for (const l of G.rels) {
      const a = G.nodes.get(l.de), b = G.nodes.get(l.a), x1 = a.px + NW / 2, y1 = a.py + NH / 2, x2 = b.px + NW / 2, y2 = b.py + NH / 2, cy = Math.min(y1, y2) - 40 - Math.abs(x2 - x1) * 0.04;
      const on = !ch || (ch.has(l.de) || ch.has(l.a));
      P.push(`<path d="M${x1},${y1} Q${(x1 + x2) / 2},${cy} ${x2},${y2}" fill="none" stroke="${COL_REL[l.tipo] || HEX.grey}" stroke-width="1.6" stroke-dasharray="${l.tipo === 'derivado' ? '2 4' : '6 4'}" opacity="${on ? .9 : .35}" marker-end="url(#fl-${l.tipo})"/>`);
    }
  }
  for (const n of G.nodes.values()) {
    const fade = (ch && !ch.has(n.key)) || n.dim ? .45 : 1, selC = o.sel === n.key;
    if (n.ext) {
      P.push(`<g data-k="${xe(n.key)}" transform="translate(${n.px},${n.py})" opacity="${fade}" style="cursor:pointer"><rect width="${NW}" height="${NH}" rx="20" fill="${HEX.bg}" stroke="${selC ? HEX.fg : HEX.info}" stroke-width="${selC ? 2.5 : 1.5}" stroke-dasharray="6 4"/>`,
        `<text x="${NW / 2}" y="${NH / 2 - 2}" text-anchor="middle" fill="${HEX.info}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="13" font-weight="700">${xe(n.id)}</text><text x="${NW / 2}" y="${NH / 2 + 15}" text-anchor="middle" fill="${HEX.muted}" font-size="10">externo · ${n.kids.length} deriva(n)</text></g>`);
      continue;
    }
    const r = n.r, [c, ic] = col(d, r), lines = wrapText(r.titulo || r.texto, 25, 2), sw = E.dimsActivas(r).map(k => E.DIMS[k].lbl[0]).join(''), s = d.sistemas[r.sistema];
    P.push(`<g data-k="${xe(n.key)}" transform="translate(${n.px},${n.py})" opacity="${fade}" style="cursor:pointer"><title>${xe(r.id + ' · ' + r.titulo)}</title>`,
      `<rect width="${NW}" height="${NH}" rx="9" fill="${HEX.panel2}" stroke="${selC ? HEX.fg : c}" stroke-width="${selC ? 2.6 : 1.6}" ${['En progreso', 'Pendiente de validar'].includes(r.estado) ? 'stroke-dasharray="4 3"' : ''}/>`,
      `<path d="M9 0H${NW - 9}a9 9 0 0 1 9 9V22H0V9a9 9 0 0 1 9-9Z" fill="${c}" fill-opacity=".22"/>`,
      `<rect width="7" height="${NH}" rx="3" fill="${c}"/>`,
      ic ? `<text x="${NW - 9}" y="16" text-anchor="end" fill="${c}" font-size="13" font-weight="700">${xe(ic)}</text>` : '',
      `<text x="13" y="18" fill="${HEX.accent}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="13" font-weight="700">${xe(r.id)}</text>`,
      `<text x="13" y="32" fill="${HEX.muted}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="10">${xe(s?.codigo || '?')} · ${xe(r.tipo || '—')} · ${xe(r.nivel)}${sw ? ' · ' : ''}<tspan fill="${HEX.info}">${sw}</tspan></text>`,
      ...lines.map((l, i) => `<text x="13" y="${50 + i * 15}" fill="${HEX.fg}" font-size="12.5" font-weight="500">${xe(l)}</text>`));
    if (n.errs || n.avs || n.over || n.missing || n.cycle) P.push(`<circle cx="${NW - 6}" cy="${NH - 6}" r="5" fill="${n.errs || n.cycle ? HEX.bad : HEX.warn}"><title>${n.errs ? n.errs + ' problema(s) ' : ''}${n.avs ? n.avs + ' aviso(s) ' : ''}${n.over ? 'SWaP sobrerrepartido ' : ''}${n.missing ? 'el padre no existe ' : ''}</title></circle>`);
    P.push('</g>');
  }
  P.push('</svg>'); return P.join('');
}
export function mermaid(d, G) {
  const id = k => 'n_' + String(k).replace(/[^\w]/g, '_'), q = s => String(s).replace(/"/g, '#quot;').replace(/[<>]/g, '');
  const L = ['flowchart TB'];
  G.rows.forEach(row => {
    const ns = [...G.nodes.values()].filter(n => n.level === row.level); if (!ns.length) return;
    L.push(`  subgraph ${id('lv_' + row.code)}["${q(row.code + ' · ' + row.name)}"]`);
    ns.forEach(n => L.push(n.ext ? `    ${id(n.key)}(["${q(n.id)}"])` : `    ${id(n.key)}["<b>${q(n.id)}</b><br/>${q((n.r.texto || n.r.titulo).slice(0, 70) + ((n.r.texto || '').length > 70 ? '…' : ''))}"]`));
    L.push('  end');
  });
  for (const n of G.nodes.values()) if (n.parent) { const p = G.nodes.get(n.parent); L.push(`  ${id(p.key)} ${p.ext ? '-.->' : '-->'} ${id(n.key)}`); }
  for (const l of G.rels) L.push(`  ${id(l.de)} -.->|${q(M.TIPOS_RELACION[l.tipo] || l.tipo)}| ${id(l.a)}`);
  return L.join('\n');
}

export function vistaDiagrama(main, C) {
  const d = C.d; st.sel = C.sel || st.sel;
  main.innerHTML = `<div class="rd"><div class="tb"><b>Diagrama de relaciones</b>
      <span class="muted small">Color</span><div class="sg" id="col">${Object.entries(COLOR).map(([k, v]) => `<button data-c="${k}" class="${k === st.color ? 'on' : ''}">${v.lbl}</button>`).join('')}</div>
      <select id="sis" aria-label="Filtrar por sistema"><option value="">Todos los sistemas</option>${M.arbolSistemas(d).map(({ s, nivel }) => `<option value="${esc(s.uid)}" ${s.uid === st.sis ? 'selected' : ''}>${'  '.repeat(nivel)}${esc(s.codigo)} · ${esc(s.nombre)}</option>`).join('')}</select>
 <select id="niv" aria-label="Filtrar por nivel"><option value="">Todos los niveles</option>${M.NIVELES.map(n => `<option ${n === st.nivel ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label class="tg"><input type="checkbox" id="rel" ${st.rels ? 'checked' : ''}> Dependencias</label>
      <label class="tg"><input type="checkbox" id="elim" ${st.elim ? 'checked' : ''}> Eliminados</label>
      <span class="sp"></span>
      <button id="svg">SVG</button><button id="mmd" title="Diagrama Mermaid: GitHub lo dibuja en un .md">Mermaid</button></div>
    <div class="stage" id="stage"><div id="cv"></div><details class="legend" id="leyenda" ${st.leyenda ? 'open' : ''}><summary>Leyenda</summary><div id="legend"></div></details><span class="stats" id="stats"></span>
      <div class="zoom"><button id="zi" aria-label="Acercar">+</button><button id="zo" aria-label="Alejar">−</button><button id="fit" aria-label="Ajustar" title="Ajustar">⤢</button></div>
      <div class="info" id="info" hidden></div></div></div>`;
  const R = main, $ = s => R.querySelector(s), stage = $('#stage'), cv = $('#cv');
  let G, svgEl;
  const apply = () => { if (svgEl && st.vb) svgEl.setAttribute('viewBox', `${st.vb.x} ${st.vb.y} ${st.vb.w} ${st.vb.h}`); };
  const fit = () => {
    /* Encuadra el diagrama entero (con un margen), también al cambiar un filtro. */
    if (!G) return; const b = cv.getBoundingClientRect(), W = G.W + 24, H = G.H + 24, sw = b.width || 800, sh = b.height || 600, ar = sw / sh; let w = W, h = H;
    if (w / h < ar) w = h * ar; else h = w / ar;
    st.vb = { x: (G.W - w) / 2, y: (G.H - h) / 2, w, h, W: G.W }; apply();
  };
  const zoom = (f, cx, cy) => { if (!st.vb) return; const v = st.vb; cx = cx ?? v.x + v.w / 2; cy = cy ?? v.y + v.h / 2; const nw = Math.min(Math.max(v.w * f, 200), Math.max(G.W, G.H) * 4), k = nw / v.w; st.vb = { ...v, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k, w: nw, h: v.h * k }; apply(); };
  const draw = refit => {
    G = grafo(d, st); if (st.sel && !G.nodes.has(st.sel)) st.sel = null;
    if (!G.nodes.size) { cv.innerHTML = '<div class="empty">No hay requisitos que mostrar.</div>'; $('#info').hidden = true; return; }
    cv.innerHTML = svg(d, G, st); svgEl = cv.querySelector('svg');
    if (refit || !st.vb || st.vb.W !== G.W) fit(); else apply();
    $('#legend').innerHTML = COLOR[st.color].leyenda(d).map(([l, c, ic]) => `<div><i style="background:${c}"></i><b style="color:${c};display:inline-block;min-width:1.4em">${esc(ic || '')}</b>${esc(l)}</div>`).join('')
      + `<div><i style="border:1.5px dashed ${HEX.info};background:none"></i>Externo</div><div><i style="background:${HEX.bad};border-radius:50%"></i>Problemas / avisos</div>`
      + (st.rels ? Object.entries(COL_REL).map(([k, c]) => `<div><i class="ln" style="border-color:${c}"></i>${esc(M.TIPOS_RELACION[k])}</div>`).join('') : '');
    $('#stats').textContent = `${G.count} req · ${G.ext} externo(s) · ${G.orphans} sin source${G.missing ? ' · ' + G.missing + ' padre ausente' : ''}${G.cycles ? ' · ' + G.cycles + ' en ciclo' : ''}`;
    info();
  };
  const info = () => {
    const box = $('#info'), n = st.sel && G.nodes.get(st.sel);
    const antes = stage.classList.contains('coninfo'); stage.classList.toggle('coninfo', !!n);
    if (antes !== !!n && st.vb) { const bb = cv.getBoundingClientRect(), cx = st.vb.x + st.vb.w / 2; st.vb.w = st.vb.h * (bb.width / bb.height); st.vb.x = cx - st.vb.w / 2; apply(); }
    if (!n) { box.hidden = true; return; } box.hidden = false;
    const path = []; let x = n; while (x) { path.unshift(x.id); x = x.parent && G.nodes.get(x.parent); }
    let desc = 0; const f = k => k.kids.forEach(y => { desc++; f(y); }); f(n);
    if (n.ext) box.innerHTML = `<div class="id">${esc(n.id)} <span class="chp" style="color:${HEX.info}">externo</span></div><p>${n.kids.length} requisito(s) derivan directamente de este nodo · ${desc} en total.</p><div class="acts"><button id="cl" class="gh">Cerrar</button></div>`;
    else {
      const r = n.r, s = d.sistemas[r.sistema], tipo = d.config.tipos.find(t => t.codigo === r.tipo);
      box.innerHTML = `<div class="id">${esc(r.id)} <span class="chp" style="color:${(EST[r.estado] || SIN)[0]}">${esc((EST[r.estado] || SIN)[1])} ${esc(r.estado)}</span> <span class="chp">VV: ${esc(M.estadoVVDe(d, r.uid))}</span></div><div class="path">${path.map(esc).join(' › ')}</div>
        <p>${esc(r.texto || r.titulo)}</p><div class="hint">${esc(r.nivel)} · ${esc(s?.codigo || '?')} · ${esc(tipo?.nombre || 'sin tipo')} · rev ${r.rev} · ${n.kids.length} hijo(s), ${desc} descendiente(s)${n.errs ? ` · <b style="color:${HEX.bad}">${n.errs} problema(s)</b>` : ''}${n.avs ? ` · ${n.avs} aviso(s)` : ''}${n.over ? ' · SWaP sobrerrepartido' : ''}</div>
        <div class="acts"><button class="pr" id="ed">Abrir</button>${C.puede('autor') && r.nivel !== 'L2' ? '<button id="dv">+ Derivar hijo</button>' : ''}<button id="cl" class="gh">Cerrar</button></div>`;
      box.querySelector('#ed').onclick = () => C.irA('requisitos', r.uid);
      const dv = box.querySelector('#dv'); if (dv) dv.onclick = async () => {
        const nv = M.NIVELES[M.NIVELES.indexOf(r.nivel) + 1];
        const h = M.requisitoNuevo(d, { sistema: r.sistema, nivel: nv, padre: r.uid, cuenta: C.ident.cuenta, titulo: 'Nuevo requisito', tipo: r.tipo });
        await C.sync.guardar('requisitos', h); toast(`${h.id} creado como hijo de ${r.id}`); C.irA('requisitos', h.uid);
      };
    }
    box.querySelector('#cl').onclick = () => { st.sel = null; draw(); };
  };
  $('#leyenda').ontoggle = e => { st.leyenda = e.target.open; };
  R.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { st.color = b.dataset.c; R.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#sis').onchange = e => { st.sis = e.target.value; st.sel = null; draw(true); };
  $('#niv').onchange = e => { st.nivel = e.target.value; st.sel = null; draw(true); };
  $('#rel').onchange = e => { st.rels = e.target.checked; draw(); };
  $('#elim').onchange = e => { st.elim = e.target.checked; draw(true); };
  $('#svg').onclick = () => descargar(C.io, `trazabilidad-${C.codigoProyecto()}.svg`, svg(d, G, { ...st, sel: null, bg: true }), 'image/svg+xml');
  $('#mmd').onclick = () => descargar(C.io, `trazabilidad-${C.codigoProyecto()}.md`, '```mermaid\n' + mermaid(d, G) + '\n```\n', 'text/markdown');
  $('#zi').onclick = () => zoom(0.8); $('#zo').onclick = () => zoom(1.25); $('#fit').onclick = () => fit();
  // desplazamiento, zoom con rueda y pellizco; clic selecciona, doble clic abre
  const pts = new Map(); let p = null;
  const toSvg = (ex, ey) => { const b = cv.getBoundingClientRect(); return { x: st.vb.x + (ex - b.left) / b.width * st.vb.w, y: st.vb.y + (ey - b.top) / b.height * st.vb.h }; };
  stage.addEventListener('wheel', e => { if (!st.vb) return; e.preventDefault(); const s = toSvg(e.clientX, e.clientY); zoom(e.deltaY > 0 ? 1.12 : 0.89, s.x, s.y); }, { passive: false });
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.zoom,.info,.legend,.stats')) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) p = { x: e.clientX, y: e.clientY, vb: { ...st.vb }, moved: false, target: e.target };
    else if (pts.size === 2) { const [a, b] = [...pts.values()]; p = { pinch: Math.hypot(a.x - b.x, a.y - b.y), vb: { ...st.vb } }; }
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!p || !pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = stage.getBoundingClientRect();
    if (p.pinch && pts.size === 2) { const [a, c] = [...pts.values()], dd = Math.hypot(a.x - c.x, a.y - c.y); st.vb = { ...p.vb }; const m = toSvg((a.x + c.x) / 2, (a.y + c.y) / 2); zoom(p.pinch / dd, m.x, m.y); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.abs(dx) + Math.abs(dy) > 4) { p.moved = true; stage.classList.add('drag'); }
    if (p.moved && p.vb) { st.vb = { ...p.vb, x: p.vb.x - dx / b.width * p.vb.w, y: p.vb.y - dy / b.height * p.vb.h }; apply(); }
  });
  const up = e => {
    pts.delete(e.pointerId); stage.classList.remove('drag'); if (!p) return;
    if (!p.moved && !p.pinch && pts.size === 0) { const g = p.target.closest && p.target.closest('[data-k]'); st.sel = g ? g.getAttribute('data-k') : null; if (st.sel && !st.sel.startsWith('ext:')) C.sel = st.sel; draw(); }
    if (pts.size === 0) p = null;
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('dblclick', e => { const g = e.target.closest('[data-k]'), k = g && g.getAttribute('data-k'); if (k && d.requisitos[k]) C.irA('requisitos', k); });
  requestAnimationFrame(() => draw(true));
}
