/* =====================================================================
 * BOM INDUSTRIAL (Vértice · Configuración 3)
 * ---------------------------------------------------------------------
 * Datos de ingeniería de fabricación sobre los elementos FÍSICOS del árbol
 * (e.bom), sin tocar el SWaP ni el Trader:
 *   · número de pieza (PN) y revisión, fabricar o comprar, cantidad por conjunto,
 *     proveedor, efectividad por número de serie (desde/hasta) y serialización;
 *   · catálogo COTS del proyecto (a.cots): elegir una referencia rellena PN,
 *     proveedor y «comprar», y la masa si el elemento aún no la tiene;
 *   · BOM plana: cantidades totales por PN y revisión (producto de cantidades por
 *     la rama), filtrable por número de serie (efectividad);
 *   · comparador entre dos revisiones del árbol (o una revisión y el estado actual).
 * Las revisiones del árbol guardan e.bom en su instantánea, así que el comparador
 * no necesita nada aparte. Sin datos económicos (como la PBS).
 * ===================================================================== */
const FUENTES_BOM = { FAB: 'Fabricar', COMPRA: 'Comprar' };
const CAMPOS_BOM = ['pn', 'rev', 'fuente', 'cant', 'proveedor', 'cots', 'efDesde', 'efHasta', 'serie'];

const Bom = {
  vacio() { return { pn: '', rev: 'A', fuente: 'FAB', cant: 1, proveedor: '', cots: '', efDesde: '', efHasta: '', serie: false }; },
  de(e) { return { ...this.vacio(), ...(e.bom || {}) }; },
  /* número de serie comparable: «SN-012» → 12; sin número, se compara como texto */
  sn(v) { const m = String(v ?? '').match(/(\d+)\s*$/); return m ? +m[1] : null; },
  efectivo(b, sn) {
    if (!sn) return true; const n = this.sn(sn); if (n === null) return true;
    const d = this.sn(b.efDesde), h = this.sn(b.efHasta);
    return (d === null || n >= d) && (h === null || n <= h);
  },
  /* cantidad acumulada: producto de las cantidades de la rama (los no físicos cuentan 1) */
  cantTotal(a, uid) { let q = 1; for (const u of [uid, ...Arbol.ancestros(a, uid)]) { const e = a.elementos[u]; if (e?.tipo === 'FISICO') q *= +(e.bom?.cant ?? 1) || 0; } return q; },
  /* BOM plana: una fila por PN+revisión con la suma de cantidades efectivas */
  plana(a, sn = '') {
    const filas = new Map(), sinPN = [];
    for (const e of Object.values(a.elementos)) {
      if (e.tipo !== 'FISICO') continue;
      const b = this.de(e);
      if (!this.efectivo(b, sn) || Arbol.ancestros(a, e.uid).some(u => a.elementos[u]?.tipo === 'FISICO' && !this.efectivo(this.de(a.elementos[u]), sn))) continue;
      if (!b.pn) { sinPN.push(e.codigo); continue; }
      const k = b.pn + '|' + b.rev, f = filas.get(k) || { pn: b.pn, rev: b.rev, nombre: e.nombre, fuente: b.fuente, proveedor: b.proveedor, cant: 0, usos: [], serie: false };
      f.cant += this.cantTotal(a, e.uid); f.usos.push(e.codigo); f.serie = f.serie || b.serie; filas.set(k, f);
    }
    return { filas: [...filas.values()].sort((x, y) => x.pn.localeCompare(y.pn)), sinPN };
  },
  aCSV(a, sn = '') {
    const { filas } = this.plana(a, sn), q = v => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
    return ['pn;rev;descripcion;fuente;proveedor;cantidad;serializado;usos', ...filas.map(f => [f.pn, f.rev, f.nombre, FUENTES_BOM[f.fuente] || f.fuente, f.proveedor, f.cant, f.serie ? 'SI' : 'NO', f.usos.join(' ')].map(q).join(';'))].join('\n');
  },
  /* comparador: elementos de dos instantáneas por uid estable */
  comparar(ea, eb) {
    const out = [], txt = e => ({ codigo: e.codigo, nombre: e.nombre, tipo: e.tipo, padre: e.padre ? (ea[e.padre] || eb[e.padre])?.codigo || e.padre : '(raíz)', ...Object.fromEntries(CAMPOS_BOM.filter(c => c !== 'cots').map(c => [c, this.de(e)[c]])), masa_g: e.swap?.masa_g ?? null });
    for (const u of new Set([...Object.keys(ea), ...Object.keys(eb)])) {
      const x = ea[u], y = eb[u];
      if (!x) { out.push({ tipo: 'ALTA', codigo: y.codigo, det: `${y.nombre}${y.bom?.pn ? ' · PN ' + y.bom.pn + ' rev ' + (y.bom.rev || 'A') : ''}` }); continue; }
      if (!y) { out.push({ tipo: 'BAJA', codigo: x.codigo, det: x.nombre }); continue; }
      const tx = txt(x), ty = txt(y), dif = Object.keys(ty).filter(k => String(tx[k] ?? '') !== String(ty[k] ?? ''));
      if (dif.length) out.push({ tipo: 'CAMBIO', codigo: y.codigo, det: dif.map(k => `${k}: ${tx[k] === '' || tx[k] === null ? '—' : tx[k]} → ${ty[k] === '' || ty[k] === null ? '—' : ty[k]}`).join(' · ') });
    }
    const o = { BAJA: 0, ALTA: 1, CAMBIO: 2 };
    return out.sort((p, q) => o[p.tipo] - o[q.tipo] || p.codigo.localeCompare(q.codigo));
  },
  instantanea(a, rev) { return rev === 'actual' ? a.elementos : (a.revisiones.find(r => String(r.rev) === String(rev))?.snap?.elementos || {}); }
};

/* ---- integración en la vista del árbol ---- */
(() => {
  const P = VistaArbol.prototype, renderBase = P.render, detalleBase = P.htmlDetalle, changeBase = P.onChange, clickBase = P.onClick;

  P.htmlDetalle = function (Pr) {
    const h = detalleBase.call(this, Pr), e = this.A.elementos[this.sel];
    if (!e || e.tipo !== 'FISICO') return h;
    const b = Bom.de(e), at = c => `data-b="${c}" data-foco="B|${esc(e.uid)}|${c}"`, cots = Object.entries(this.A.cots || {});
    const fila = (et, ctl) => `<label class="flex items-center justify-between gap-2"><span class="text-slate-400 whitespace-nowrap">${et}</span>${ctl}</label>`;
    const bloque = `<div class="border border-slate-800 bg-slate-900/60 rounded p-3 mt-2 space-y-1.5" data-bom="${esc(e.uid)}"><b class="text-slate-200">BOM industrial</b>
      ${cots.length ? fila('Referencia COTS', `<select ${at('cots')} class="${UI.inp} w-64 !py-0.5"><option value="">—</option>${cots.map(([id, c]) => `<option value="${esc(id)}" ${id === b.cots ? 'selected' : ''}>${esc(c.pn)} · ${esc(c.nombre)}</option>`).join('')}</select>`) : ''}
      ${fila('Nº de pieza (PN)', this.inp(at('pn'), b.pn, { ancho: 'w-48', ph: 'sin PN' }))}
      ${fila('Revisión', this.inp(at('rev'), b.rev, { ancho: 'w-16' }))}
      ${fila('Fabricar o comprar', `<select ${at('fuente')} class="${UI.inp} w-40 !py-0.5">${Object.entries(FUENTES_BOM).map(([k, t]) => `<option value="${k}" ${k === b.fuente ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      ${fila('Cantidad por conjunto', this.inp(at('cant'), b.cant, { num: true, ancho: 'w-24' }))}
      ${b.fuente === 'COMPRA' ? fila('Proveedor', this.inp(at('proveedor'), b.proveedor, { ancho: 'w-48' })) : ''}
      ${fila('Efectividad (nº de serie)', `<span class="inline-flex gap-1 items-center">${this.inp(at('efDesde'), b.efDesde, { ancho: 'w-24', ph: 'desde' })}–${this.inp(at('efHasta'), b.efHasta, { ancho: 'w-24', ph: 'hasta' })}</span>`)}
      <label class="flex items-center gap-2"><input type="checkbox" ${at('serie')} ${b.serie ? 'checked' : ''}> <span class="text-slate-300">Se serializa (lleva nº de serie propio)</span></label>
      <p class="text-[10px] text-slate-500">Cantidad total en la aeronave: ${fmt(Bom.cantTotal(this.A, e.uid), 2)} (producto de las cantidades de la rama).</p></div>`;
    return h + bloque;
  };

  P.onChange = function (ev) {
    const t = ev.target, a = this.A;
    if (t.dataset.b) {
      const e = a.elementos[this.sel]; if (!e) return;
      const b = e.bom = Bom.de(e), c = t.dataset.b;
      if (c === 'serie') b.serie = t.checked;
      else if (c === 'cant') { const v = num(t.value); b.cant = v === null || v < 0 ? 1 : v; }
      else if (c === 'cots') {
        b.cots = t.value; const k = a.cots?.[t.value];
        if (k) { b.pn = k.pn; b.rev = k.rev || b.rev; b.proveedor = k.proveedor || ''; b.fuente = 'COMPRA'; if (!fin(e.swap?.masa_g) && fin(k.masa_g)) e.swap.masa_g = k.masa_g; }
      } else b[c] = t.value.trim();
      return this.cambio();
    }
    if (t.dataset.k) {
      const k = a.cots?.[t.dataset.k]; if (!k) return; const c = t.dataset.c;
      k[c] = c === 'masa_g' ? num(t.value) : t.value.trim(); return this.cambio();
    }
    if (t.id === 'bom-sn') { this.snBom = t.value.trim(); return this.render(); }
    if (t.id === 'cmp-a' || t.id === 'cmp-b') { this[t.id === 'cmp-a' ? 'cmpA' : 'cmpB'] = t.value; return this.render(); }
    return changeBase.call(this, ev);
  };

  P.onClick = function (ev) {
    const b = ev.target.closest('[data-accion]'); const a = this.A;
    switch (b?.dataset.accion) {
      case 'cots-add': { a.cots = a.cots || {}; let i = 1; while (a.cots['C' + String(i).padStart(3, '0')]) i++; a.cots['C' + String(i).padStart(3, '0')] = { pn: '', rev: 'A', nombre: 'Nueva referencia', proveedor: '', masa_g: null }; return this.cambio(); }
      case 'cots-del': {
        const id = b.dataset.id; if (this.confirmar !== 'K:' + id) { this.confirmar = 'K:' + id; return this.render(); }
        this.confirmar = null; delete a.cots[id]; Object.values(a.elementos).forEach(e => { if (e.bom?.cots === id) e.bom.cots = ''; }); return this.cambio();
      }
      case 'bom-csv': return descargar('bom_plana.csv', Bom.aCSV(a, this.snBom || ''));
    }
    return clickBase.call(this, ev);
  };

  P.htmlBom = function () {
    const a = this.A, { filas, sinPN } = Bom.plana(a, this.snBom || '');
    return `<div class="flex flex-wrap items-center gap-2 mb-2"><label class="text-slate-400">Para el nº de serie <input id="bom-sn" value="${esc(this.snBom || '')}" placeholder="todas" class="${UI.inp} !w-28 !py-0.5"></label>
        <button data-accion="bom-csv" class="${UI.btnVerde}">⬇ Exportar BOM plana (CSV)</button><span class="text-[11px] text-slate-500">${filas.length} PN · ${filas.filter(f => f.fuente === 'COMPRA').length} comprados · ${filas.filter(f => f.serie).length} serializados</span></div>
      <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>PN</th><th>Rev.</th><th>Descripción</th><th>Fuente</th><th>Proveedor</th><th class="text-right">Cantidad</th><th>S/N</th><th>Usos</th></tr></thead><tbody>
      ${filas.map(f => `<tr class="border-t border-slate-800"><td class="tabnum">${esc(f.pn)}</td><td>${esc(f.rev)}</td><td>${esc(f.nombre)}</td><td>${FUENTES_BOM[f.fuente] || esc(f.fuente)}</td><td>${esc(f.proveedor)}</td><td class="text-right tabnum">${fmt(f.cant, 2)}</td><td>${f.serie ? 'Sí' : ''}</td><td class="text-slate-400">${esc(f.usos.join(', '))}</td></tr>`).join('') || '<tr><td colspan="8" class="text-slate-500">Ningún elemento físico tiene nº de pieza todavía: complétalo en el detalle del elemento (pestaña Árbol).</td></tr>'}</tbody></table></div>
      ${sinPN.length ? `<p class="text-[11px] text-amber-300 mt-2">${sinPN.length} elemento(s) físico(s) sin PN no salen en la BOM: ${esc(sinPN.slice(0, 12).join(', '))}${sinPN.length > 12 ? '…' : ''}</p>` : ''}
      <p class="text-[10px] text-slate-500 mt-2">Cantidad = suma, para cada uso, del producto de cantidades de su rama. Con nº de serie solo cuentan los elementos efectivos en ese número (y sus conjuntos).</p>`;
  };

  P.htmlCots = function () {
    const a = this.A, cots = Object.entries(a.cots || {});
    const usos = id => Object.values(a.elementos).filter(e => e.bom?.cots === id).length;
    return `<div class="mb-2"><button data-accion="cots-add" class="${UI.btnVerde}">＋ Referencia COTS</button></div>
      <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Ref.</th><th>PN</th><th>Rev.</th><th>Descripción</th><th>Proveedor</th><th>Masa (g)</th><th class="text-right">Usos</th><th></th></tr></thead><tbody>
      ${cots.map(([id, c]) => { const at = k => `data-k="${esc(id)}" data-c="${k}" data-foco="K|${esc(id)}|${k}"`, conf = this.confirmar === 'K:' + id;
        return `<tr class="border-t border-slate-800"><td class="tabnum text-slate-400">${esc(id)}</td><td>${this.inp(at('pn'), c.pn, { ancho: 'w-32' })}</td><td>${this.inp(at('rev'), c.rev, { ancho: 'w-12' })}</td><td>${this.inp(at('nombre'), c.nombre, { ancho: 'w-48' })}</td><td>${this.inp(at('proveedor'), c.proveedor, { ancho: 'w-36' })}</td><td>${this.inp(at('masa_g'), c.masa_g, { num: true, ancho: 'w-24' })}</td><td class="text-right tabnum">${usos(id)}</td>
          <td class="text-right"><button data-accion="cots-del" data-id="${esc(id)}" class="${conf ? 'px-2 rounded bg-red-700 text-white' : UI.btnRojo + ' !py-0'}">${conf ? '¿Eliminar?' : '✕'}</button></td></tr>`; }).join('') || '<tr><td colspan="8" class="text-slate-500">Sin referencias. Las piezas comerciales (motores, ESC, baterías…) se dan de alta aquí una vez y se eligen en cada elemento.</td></tr>'}</tbody></table></div>`;
  };

  P.htmlComparar = function () {
    const a = this.A, revs = [...a.revisiones].reverse();
    if (!revs.length) return '<p class="text-slate-500">Para comparar hace falta al menos una revisión del árbol (se crean al publicar al Trader o desde la sección Revisiones).</p>';
    const A = this.cmpA || String(revs[0].rev), B = this.cmpB || 'actual';
    const opt = (sel, conActual) => `${conActual ? `<option value="actual" ${sel === 'actual' ? 'selected' : ''}>Estado actual</option>` : ''}${revs.map(r => `<option value="${r.rev}" ${String(r.rev) === sel ? 'selected' : ''}>Rev. ${r.rev}${r.lb ? ' · ' + esc(r.lb) : ''} · ${esc(r.desc)}</option>`).join('')}`;
    const d = Bom.comparar(Bom.instantanea(a, A), Bom.instantanea(a, B)), col = { ALTA: 'text-emerald-300', BAJA: 'text-red-300', CAMBIO: 'text-amber-200' };
    return `<div class="flex flex-wrap items-center gap-2 mb-2"><select id="cmp-a" aria-label="Revisión de partida" class="${UI.inp} !w-auto !py-0.5">${opt(A, true)}</select> → <select id="cmp-b" aria-label="Revisión de llegada" class="${UI.inp} !w-auto !py-0.5">${opt(B, true)}</select>
        <span class="text-[11px] text-slate-500">${d.filter(x => x.tipo === 'ALTA').length} altas · ${d.filter(x => x.tipo === 'BAJA').length} bajas · ${d.filter(x => x.tipo === 'CAMBIO').length} cambios</span></div>
      <div class="space-y-0.5 text-[11px] max-h-[55vh] overflow-y-auto" data-comparador>${d.map(x => `<div><b class="${col[x.tipo]}">${x.tipo}</b> <b class="tabnum">${esc(x.codigo)}</b> · ${esc(x.det)}</div>`).join('') || '<div class="text-slate-500">Sin diferencias.</div>'}</div>`;
  };

  /* secciones nuevas en la barra del árbol */
  P.render = function () {
    if (!this.A) return;
    const extra = { bom: () => this.htmlBom(), cots: () => this.htmlCots(), cmp: () => this.htmlComparar() };
    if (extra[this.sec]) {   // pinta la vista base con una sección conocida y sustituye su cuerpo
      const sec = this.sec; this.sec = 'csv'; renderBase.call(this); this.sec = sec;
      const cuerpo = this.querySelector('section'); if (cuerpo) cuerpo.innerHTML = extra[sec]();
    } else renderBase.call(this);
    const nav = this.querySelector('[data-sec="csv"]')?.parentElement;
    if (nav && !nav.querySelector('[data-sec="bom"]')) {
      const n = Object.keys(this.A.cots || {}).length;
      for (const [s, t] of [['bom', 'BOM plana'], ['cots', `Catálogo COTS (${n})`], ['cmp', 'Comparar revisiones']]) {
        const btn = document.createElement('button'); btn.dataset.sec = s; btn.textContent = t;
        btn.className = `px-3 py-1 rounded-t border border-b-0 ${s === this.sec ? 'bg-slate-800 border-slate-600 text-white font-bold' : 'border-slate-800 text-slate-400 hover:text-slate-200'}`;
        nav.appendChild(btn);
      }
      if (this.sec !== 'csv' && extra[this.sec]) { const c = nav.querySelector('[data-sec="csv"]'); c.className = 'px-3 py-1 rounded-t border border-b-0 border-slate-800 text-slate-400 hover:text-slate-200'; }
    }
  };
})();
