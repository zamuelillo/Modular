/* =====================================================================
 * EBOM INDUSTRIAL (Modular · Configuración)
 * ---------------------------------------------------------------------
 * Datos de ingeniería de fabricación de cada elemento del árbol (e.bom), con la
 * estructura de la EBOM federada: Part Number y revisión, tipo (en e.tipo:
 * ASSEMBLY, HW_CUSTOM, HW_COTS, SW_FW, DOC, FUNC), make/buy (MAKE, BUY,
 * COTS_MOD), cantidad y unidad, serialización, efectividad y notas. No toca el
 * SWaP ni el Trader.
 *   · Efectividad: etiquetas de configuración o variante («ALL», «CFG-02, EO-IR»)
 *     y, opcionalmente, un rango de números de serie (desde/hasta).
 *   · Catálogo COTS del proyecto (a.cots): elegir una referencia rellena PN,
 *     proveedor, unidad y BUY (y HW_COTS si era hardware propio), y la masa si
 *     el elemento aún no la tiene.
 *   · BOM (sumarizada; antes «BOM plana»): cada PN y revisión una sola vez, con las
 *     unidades que lleva una aeronave completa (producto de cantidades por la rama)
 *     y de dónde sale cada una; filtrable por configuración y por número de serie,
 *     con el mismo filtro que el árbol.
 *   · Comparador entre dos revisiones del árbol (o una revisión y el estado actual).
 * Las agrupaciones funcionales (FUNC) no son piezas: no salen en la BOM y su
 * cantidad no multiplica. Sin datos económicos (como la PBS).
 * ===================================================================== */
const MB_BOM = { MAKE: 'MAKE · fabricar', BUY: 'BUY · comprar', COTS_MOD: 'COTS · comercial modificado' };
const MB_CORTO = { MAKE: 'MAKE', BUY: 'BUY', COTS_MOD: 'COTS' };
const fq = v => fmt(v, Number.isInteger(+v) ? 0 : 2);
const UNIDADES_BOM = ['u', 'm', 'ml', 'g'];
const CAMPOS_BOM = ['pn', 'rev', 'mb', 'cant', 'unidad', 'proveedor', 'serie', 'ef', 'efDesde', 'efHasta', 'notas'];

const Bom = {
  vacio() { return { pn: '', rev: 'A', mb: 'MAKE', cant: 1, unidad: 'u', proveedor: '', cots: '', serie: false, ef: 'ALL', efDesde: '', efHasta: '', notas: '' }; },
  de(e) { const b = { ...this.vacio(), ...(e?.bom || {}) }; if ('fuente' in b) { b.mb = b.fuente === 'COMPRA' ? 'BUY' : 'MAKE'; delete b.fuente; } return b; },
  etiquetas(ef) { return String(ef ?? '').split(/[,;\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean); },
  efTexto(b) { const t = this.etiquetas(b.ef).join(', ') || 'ALL'; return t + (b.efDesde || b.efHasta ? ` · S/N ${b.efDesde || '…'}–${b.efHasta || '…'}` : ''); },
  /* número de serie comparable: «SN-012» → 12 */
  sn(v) { const m = String(v ?? '').match(/(\d+)\s*$/); return m ? +m[1] : null; },
  /* ¿efectivo para {cfg, sn}? Sin etiquetas o con ALL vale para cualquier configuración. */
  efectivo(b, f = {}) {
    if (typeof f === 'string') f = { sn: f };
    const cfg = String(f.cfg || '').trim().toUpperCase(), et = this.etiquetas(b.ef);
    if (cfg && et.length && !et.includes('ALL') && !et.includes(cfg)) return false;
    const n = this.sn(f.sn); if (n === null) return true;
    const d = this.sn(b.efDesde), h = this.sn(b.efHasta);
    return (d === null || n >= d) && (h === null || n <= h);
  },
  /* todas las etiquetas de efectividad del árbol (sin ALL): las configuraciones que se pueden elegir */
  etiquetasArbol(a) { const s = new Set(); for (const e of Object.values(a.elementos)) for (const t of this.etiquetas(this.de(e).ef)) if (t !== 'ALL') s.add(t); return [...s].sort(); },
  /* ¿aplica el elemento en {cfg, sn}? Él y todos sus conjuntos (las agrupaciones funcionales no filtran) */
  aplica(a, uid, f = {}) {
    const e = a.elementos[uid]; if (!e) return false;
    if (e.tipo !== 'FUNC' && !this.efectivo(this.de(e), f)) return false;
    return Arbol.ancestros(a, uid).every(u => a.elementos[u]?.tipo === 'FUNC' || this.efectivo(this.de(a.elementos[u]), f));
  },
  /* configuraciones en que se monta un uso: intersección de las etiquetas del elemento y de sus conjuntos (null = todas) */
  efRuta(a, uid) {
    let cur = null; const sn = [];
    for (const u of [uid, ...Arbol.ancestros(a, uid)]) {
      const e = a.elementos[u]; if (!e || (e.tipo === 'FUNC' && u !== uid)) continue;
      const b = this.de(e), et = this.etiquetas(b.ef);
      if (et.length && !et.includes('ALL')) cur = cur ? cur.filter(t => et.includes(t)) : et;
      if (b.efDesde || b.efHasta) sn.push(`S/N ${b.efDesde || '…'}–${b.efHasta || '…'}`);
    }
    return { tags: cur, sn };
  },
  /* cantidad acumulada: producto de las cantidades de la rama (las agrupaciones funcionales cuentan 1) */
  cantTotal(a, uid) { let q = 1; for (const u of [uid, ...Arbol.ancestros(a, uid)]) { const e = a.elementos[u]; if (e && e.tipo !== 'FUNC') q *= +(e.bom?.cant ?? 1) || 0; } return q; },
  /* BOM plana: una fila por PN+revisión con la suma de cantidades efectivas */
  plana(a, f = {}) {
    const filas = new Map(), sinPN = [];
    for (const e of Object.values(a.elementos)) {
      if (e.tipo === 'FUNC') continue;
      const b = this.de(e);
      if (!this.aplica(a, e.uid, f)) continue;
      if (!b.pn) sinPN.push(e.codigo);   // sin PN sale con su código, marcado
      const k = b.pn ? b.pn + '|' + b.rev : '\u0000' + e.codigo, x = filas.get(k) || { pn: b.pn || e.codigo, sinPN: !b.pn, rev: b.pn ? b.rev : '', nombre: e.nombre, tipo: e.tipo, mb: b.mb, unidad: b.unidad, proveedor: b.proveedor, cant: 0, usos: [], det: [], serie: false, uid: e.uid, k };
      const p = e.padre ? a.elementos[e.padre] : null, cant = +b.cant || 0, mult = p ? this.cantTotal(a, p.uid) : 1;
      x.cant += this.cantTotal(a, e.uid); x.usos.push(e.codigo); x.det.push({ uid: e.uid, codigo: e.codigo, padre: p ? p.nombre || p.codigo : 'la aeronave', cant, mult, q: cant * mult, ef: this.efRuta(a, e.uid) });
      x.serie = x.serie || b.serie; filas.set(k, x);
    }
    for (const x of filas.values()) {   // configuraciones de la fila: unión de las de sus usos (alguno en todas → ALL)
      const ts = x.det.map(d => d.ef.tags);
      x.cfgs = ts.some(t => t === null) ? ['ALL'] : [...new Set(ts.flat())].sort();
      x.sns = [...new Set(x.det.flatMap(d => d.ef.sn))];
    }
    return { filas: [...filas.values()].sort((p, q) => p.sinPN - q.sinPN || p.pn.localeCompare(q.pn)), sinPN };
  },
  /* vista BOM: filtro de conjuntos (ASSEMBLY fuera salvo que se pidan) y de make/buy/COTS */
  filtrar(filas, o = {}) { return filas.filter(x => (o.conjuntos || x.tipo !== 'ASSEMBLY') && (!o.mb || x.mb === o.mb)); },
  aCSV(a, f = {}, o = { conjuntos: true }) {
    const filas = this.filtrar(this.plana(a, f).filas, o), q = v => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
    return ['pn;rev;descripcion;tipo;mb;proveedor;cantidad;unidad;serializado;usos', ...filas.map(x => [x.sinPN ? '' : x.pn, x.rev, x.nombre, x.tipo, x.mb, x.proveedor, x.cant, x.unidad, x.serie ? 'SI' : 'NO', x.usos.join(' ')].map(q).join(';'))].join('\n');
  },
  /* comparador: elementos de dos instantáneas por uid estable */
  comparar(ea, eb) {
    const tipo = t => TIPO_ANTIGUO[t] || t;
    const out = [], txt = e => ({ codigo: e.codigo, nombre: e.nombre, tipo: tipo(e.tipo), padre: e.padre ? (ea[e.padre] || eb[e.padre])?.codigo || e.padre : '(raíz)', ...Object.fromEntries(CAMPOS_BOM.map(c => [c, this.de(e)[c]])), masa_g: e.swap?.masa_g ?? null });
    for (const u of new Set([...Object.keys(ea), ...Object.keys(eb)])) {
      const x = ea[u], y = eb[u];
      if (!x) { out.push({ tipo: 'ALTA', codigo: y.codigo, det: `${y.nombre} · ${tipo(y.tipo)}${y.bom?.pn ? ' · PN ' + y.bom.pn + ' rev ' + (y.bom.rev || 'A') : ''}` }); continue; }
      if (!y) { out.push({ tipo: 'BAJA', codigo: x.codigo, det: x.nombre }); continue; }
      const tx = txt(x), ty = txt(y), dif = Object.keys(ty).filter(k => String(tx[k] ?? '') !== String(ty[k] ?? ''));
      const v = z => z === '' || z === null || z === undefined ? '—' : z;
      if (dif.length) out.push({ tipo: 'CAMBIO', codigo: y.codigo, det: dif.map(k => `${k}: ${v(tx[k])} → ${v(ty[k])}`).join(' · ') });
    }
    const o = { BAJA: 0, ALTA: 1, CAMBIO: 2 };
    return out.sort((p, q) => o[p.tipo] - o[q.tipo] || p.codigo.localeCompare(q.codigo));
  },
  /* Datos EBOM de ejemplo para el árbol de la demo (solo si aún no tiene ningún PN) */
  sembrarDemo(a) {
    if (!a?.elementos || !Arbol.porCodigo(a, 'PRO-MOT-01') || !Arbol.porCodigo(a, 'EST-FUS-01') || Object.values(a.elementos).some(e => e.bom?.pn)) return false;
    const D = { EST: 'X7-EST-000|B', 'EST-FUS': 'X7-FUS-000|C', 'EST-FUS-01': 'X7-FUS-101|B', 'EST-FUS-02': 'X7-FUS-102|D|MAKE|1|||S', 'EST-FUS-03': 'X7-FUS-103|A',
      'EST-ALA': 'X7-ALA-000|B', 'EST-ALA-01': 'X7-ALA-101|C|MAKE|1|||S', 'EST-ALA-02': 'X7-ALA-102|C|MAKE|1|||S', 'EST-EMP': 'X7-EMP-000|A', 'EST-EMP-01': 'X7-EMP-101|B', 'EST-EMP-02': 'X7-EMP-102|A',
      AVI: 'X7-AVI-000|C', 'AVI-FCS': 'X7-FCS-000|B', 'AVI-FCS-01': 'AP-FCC-H7|6.1|COTS_MOD|1|Aviónica Norte||S', 'AVI-FCS-02': 'GNSS-RTK-DUAL|B|BUY|1|NavSat||S', 'AVI-FCS-03': 'ADS-PITOT-02|A|BUY|1|Sensores Sur|CFG-02',
      'AVI-COM': 'X7-COM-000|A', 'AVI-COM-01': 'DL-C2-900|C|BUY|1|Radio Delta||S', 'AVI-COM-02': 'ANT-OMNI-900|A|BUY|2|Radio Delta',
      'AVI-SER': 'X7-SER-000|A', 'AVI-SER-01': 'SRV-D45-HV|B|BUY|4|Servos Levante', 'AVI-SER-02': 'SRV-D45-HV|B|BUY|2|Servos Levante',
      'AVI-PL': 'X7-PL-000|A|MAKE|1||EO-IR', 'AVI-PL-01': 'EOIR-GIM-30X|B|COTS_MOD|1|Óptica Oeste|EO-IR|S',
      PRO: 'X7-PRO-000|B', 'PRO-MOT': 'X7-MOT-000|B', 'PRO-MOT-01': 'ENG-2T-35CC|C|COTS_MOD|1|Motores Levante||S', 'PRO-MOT-02': 'PROP-16X8|A|BUY|1|Motores Levante', 'PRO-MOT-03': 'ECU-IGN-02|A|BUY|1|Motores Levante||S',
      'PRO-CMB': 'X7-CMB-000|A', 'PRO-CMB-01': 'X7-CMB-101|B', 'PRO-CMB-02': 'PUMP-FUEL-12V|A|BUY|1|Fluidos Centro',
      ENE: 'X7-ENE-000|B', 'ENE-GEN': 'X7-GEN-000|A', 'ENE-GEN-01': 'GEN-150W|A|BUY|1|Electrónica Norte||S', 'ENE-BAT': 'X7-BAT-000|A', 'ENE-BAT-01': 'BAT-LIPO-6S-5A|B|BUY|2|Baterías Este||S',
      'ENE-DIS': 'X7-DIS-000|A', 'ENE-DIS-01': 'X7-PDU-101|C', 'ENE-DIS-02': 'X7-HRN-101|B' };
    for (const [c, v] of Object.entries(D)) {
      const e = Arbol.porCodigo(a, c); if (!e) continue;
      const [pn, rev, mb = 'MAKE', cant = '1', proveedor = '', ef = 'ALL', sn = ''] = v.split('|');
      e.bom = { ...this.vacio(), pn, rev, mb, cant: +cant, proveedor, ef: ef || 'ALL', serie: sn === 'S' };
      if (mb !== 'MAKE' && e.tipo === 'HW_CUSTOM') e.tipo = 'HW_COTS';
    }
    return true;
  },
  instantanea(a, rev) { return rev === 'actual' ? a.elementos : (a.revisiones.find(r => String(r.rev) === String(rev))?.snap?.elementos || {}); }
};

/* ---- integración en la vista del árbol ---- */
(() => {
  const P = VistaArbol.prototype, renderBase = P.render, detalleBase = P.htmlDetalle, changeBase = P.onChange, clickBase = P.onClick;

  P.htmlDetalle = function (Pr) {
    const h0 = detalleBase.call(this, Pr), e = this.A.elementos[this.sel];
    const h = h0 + (e && EN_MODULAR ? `<div class="border border-slate-800 bg-slate-900/60 rounded p-3 mt-2" data-vv-elem><b class="text-slate-200">V&amp;V que depende de este elemento</b>${VVM.htmlLista(VVM.de(e.codigo), 'Ninguna actividad de V&amp;V depende de este elemento.')}</div>` : '');
    if (!e) return h;
    const conf = this.confirmar === e.uid;
    const borrar = `<div class="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-slate-800" data-eliminar>${conf ? `<span class="text-[11px] text-red-300">¿Eliminar ${esc(e.codigo)} del árbol? No se puede deshacer.</span>` : ''}
      <button data-accion="del" data-id="${esc(e.uid)}" class="${conf ? 'px-2 py-1 rounded bg-red-700 text-white' : UI.btnRojo}">${conf ? 'Sí, eliminar' : 'Eliminar elemento'}</button>${conf ? `<button data-accion="del-no" class="${UI.btn}">Cancelar</button>` : ''}</div>`;
    if (e.tipo === 'FUNC') return h + borrar;
    const b = Bom.de(e), at = c => `data-b="${c}" data-foco="B|${esc(e.uid)}|${c}"`, cots = Object.entries(this.A.cots || {});
    const fila = (et, ctl) => `<label class="flex items-center justify-between gap-2"><span class="text-slate-400 whitespace-nowrap">${et}</span>${ctl}</label>`;
    const sel = (c, ops, v) => `<select ${at(c)} class="${UI.inp} w-56 !py-0.5">${ops.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    const f = this.filtroEf(), ap = Bom.aplica(this.A, e.uid, f), filaT = b.pn && ap ? Bom.plana(this.A, f).filas.find(x => x.pn === b.pn && x.rev === b.rev) : null;
    const pa = e.padre ? this.A.elementos[e.padre] : null, propio = { padre: pa ? pa.nombre || pa.codigo : 'la aeronave', cant: +b.cant || 0, mult: pa ? Bom.cantTotal(this.A, pa.uid) : 1 };
    const det = filaT ? filaT.det : [propio], total = filaT ? filaT.cant : ap ? Bom.cantTotal(this.A, e.uid) : 0;
    const caja = e.tipo === 'DOC' ? '' : `<div class="ebtot" data-bom-total><div><b class="ebtotn tabnum">${fq(total)}</b> ${esc(b.unidad)} por aeronave${f.cfg ? ' en ' + esc(f.cfg) : ''}${f.sn ? ' · S/N ' + esc(f.sn) : ''}</div>
      ${ap ? det.map(d => `<div>${fq(d.cant)} por <b>${esc(d.padre)}</b>${d.mult !== 1 ? ` × ${fq(d.mult)} = <b>${fq(d.cant * d.mult)}</b>` : ''}</div>`).join('') : '<div>No aplica con el filtro de configuración o S/N actual.</div>'}
      ${filaT && filaT.det.length > 1 ? `<div class="text-[10px] text-slate-500">Este PN se usa en ${filaT.det.length} sitios del árbol; el total los suma.</div>` : ''}</div>`;
    const bloque = `<div class="border border-slate-800 bg-slate-900/60 rounded p-3 mt-2 space-y-1.5" data-bom="${esc(e.uid)}"><b class="text-slate-200">EBOM</b>${caja}
      ${cots.length && e.tipo !== 'SW_FW' && e.tipo !== 'DOC' ? fila('Referencia COTS', `<select ${at('cots')} class="${UI.inp} w-64 !py-0.5"><option value="">—</option>${cots.map(([id, c]) => `<option value="${esc(id)}" ${id === b.cots ? 'selected' : ''}>${esc(c.pn)} · ${esc(c.nombre)}</option>`).join('')}</select>`) : ''}
      ${fila('Part Number', this.inp(at('pn'), b.pn, { ancho: 'w-48', ph: 'sin PN' }))}
      ${fila('Revisión', this.inp(at('rev'), b.rev, { ancho: 'w-24' }))}
      ${fila('MAKE / BUY / COTS', sel('mb', Object.entries(MB_BOM), b.mb))}
      ${fila('Cantidad y unidad', `<span class="inline-flex gap-1 items-center">${this.inp(at('cant'), b.cant, { num: true, ancho: 'w-24' })}<select ${at('unidad')} class="${UI.inp} w-16 !py-0.5">${UNIDADES_BOM.map(u => `<option ${u === b.unidad ? 'selected' : ''}>${u}</option>`).join('')}</select></span>`)}
      ${b.mb !== 'MAKE' ? fila('Proveedor', this.inp(at('proveedor'), b.proveedor, { ancho: 'w-48' })) : ''}
      <label class="flex items-center gap-2"><input type="checkbox" ${at('serie')} ${b.serie ? 'checked' : ''}> <span class="text-slate-300">Serializado (lleva nº de serie propio)</span></label>
      <div class="flex flex-wrap items-center gap-2"><span class="text-slate-400">Efectividad · en qué aeronaves va</span>${['ALL', ...Bom.etiquetasArbol(this.A)].map(t => `<label class="inline-flex items-center gap-1 ebtag"><input type="checkbox" data-eftag="${esc(t)}" ${Bom.etiquetas(b.ef).includes(t) ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div>
      ${fila('Etiquetas (texto)', this.inp(at('ef'), b.ef, { ancho: 'w-48', ph: 'ALL, CFG-02, EO-IR…' }))}
      ${fila('Solo nº de serie (opcional)', `<span class="inline-flex gap-1 items-center">${this.inp(at('efDesde'), b.efDesde, { ancho: 'w-24', ph: 'desde' })}–${this.inp(at('efHasta'), b.efHasta, { ancho: 'w-24', ph: 'hasta' })}</span>`)}
      <label class="block"><span class="text-slate-400">Notas técnicas</span><textarea ${at('notas')} rows="2" class="${UI.inp} mt-0.5">${esc(b.notas)}</textarea></label>
      <p class="text-[10px] text-slate-500">Efectividad: etiquetas de configuración o variante (ALL o vacío = todas). Para una etiqueta nueva, escríbela en el texto separada por comas.</p></div>`;
    return h + bloque + borrar;
  };

  P.onChange = function (ev) {
    const t = ev.target, a = this.A;
    if (t.dataset.eftag) t.dataset.b = 'eftag';
    if (t.dataset.b) {
      const e = a.elementos[this.sel]; if (!e) return;
      const b = e.bom = Bom.de(e), c = t.dataset.b;
      if (c === 'serie') b.serie = t.checked;
      else if (c === 'cant') { const v = num(t.value); b.cant = v === null || !(v > 0) ? 1 : v; }
      else if (c === 'eftag') { const et = Bom.etiquetas(b.ef).filter(x => x !== t.dataset.eftag); if (t.checked) et.push(t.dataset.eftag); b.ef = (t.checked && t.dataset.eftag !== 'ALL' ? et.filter(x => x !== 'ALL') : et).join(', ') || 'ALL'; }
      else if (c === 'cots') {
        b.cots = t.value; const k = a.cots?.[t.value];
        if (k) { b.pn = k.pn; b.rev = k.rev || b.rev; b.proveedor = k.proveedor || ''; b.unidad = k.unidad || b.unidad; b.mb = 'BUY'; b.serie = !!k.serie || b.serie; if (e.tipo === 'HW_CUSTOM') e.tipo = 'HW_COTS'; if (esFis(e) && !fin(e.swap?.masa_g) && fin(k.masa_g)) e.swap.masa_g = k.masa_g; }
      } else if (c === 'ef') b.ef = Bom.etiquetas(t.value).join(', ') || 'ALL';
      else b[c] = c === 'notas' ? t.value : t.value.trim();
      return this.cambio();
    }
    if (t.dataset.k) {
      const k = a.cots?.[t.dataset.k]; if (!k) return; const c = t.dataset.c;
      k[c] = c === 'masa_g' ? num(t.value) : c === 'serie' ? t.checked : t.value.trim(); return this.cambio();
    }
    if (t.id === 'bom-conj') { this.conjBom = t.checked; return this.render(); }
    if (t.id === 'cmp-a' || t.id === 'cmp-b') { this[t.id === 'cmp-a' ? 'cmpA' : 'cmpB'] = t.value; return this.render(); }
    return changeBase.call(this, ev);
  };

  P.onClick = function (ev) {
    const b = ev.target.closest('[data-accion]'); const a = this.A;
    switch (b?.dataset.accion) {
      case 'cots-add': { a.cots = a.cots || {}; let i = 1; while (a.cots['C' + String(i).padStart(3, '0')]) i++; a.cots['C' + String(i).padStart(3, '0')] = { pn: '', rev: 'A', nombre: 'Nueva referencia', proveedor: '', unidad: 'u', masa_g: null, serie: false }; return this.cambio(); }
      case 'cots-del': {
        const id = b.dataset.id; if (this.confirmar !== 'K:' + id) { this.confirmar = 'K:' + id; return this.render(); }
        this.confirmar = null; delete a.cots[id]; Object.values(a.elementos).forEach(e => { if (e.bom?.cots === id) e.bom.cots = ''; }); return this.cambio();
      }
      case 'del-no': this.confirmar = null; return this.render();
      case 'bom-csv': return descargar('bom.csv', Bom.aCSV(a, this.filtroEf(), { conjuntos: !!this.conjBom, mb: this.mbBom || '' }));
      case 'bom-mb': this.mbBom = b.dataset.v; return this.render();
      case 'bom-ord': { const k = b.dataset.k, o = this.ordBom || { k: 'pn', d: 1 }; this.ordBom = { k, d: o.k === k ? -o.d : 1 }; return this.render(); }
      case 'ir-elem': this.sel = b.dataset.id; this.sec = 'arbol'; this.col.clear(); this.confirmar = null; return this.render();
    }
    return clickBase.call(this, ev);
  };

  const COLS_BOM = [['pn', 'Part Number'], ['rev', 'Rev'], ['nombre', 'Nombre'], ['tipo', 'Tipo'], ['mb', 'M/B/C'], ['cant', 'Total / aeronave', 'text-right'], ['cfg', 'Configuración'], ['serie', 'S/N'], ['proveedor', 'Proveedor'], ['usos', 'Sale de…']];
  P.htmlBom = function () {
    const a = this.A, f = this.filtroEf(), { filas, sinPN } = Bom.plana(a, f), filtro = !!(f.cfg || f.sn);
    const o = { conjuntos: !!this.conjBom, mb: this.mbBom || '' }, ord = this.ordBom || { k: 'pn', d: 1 };
    const fuera = filtro ? Bom.plana(a, {}).filas.filter(x => !filas.some(y => y.k === x.k)).map(x => ({ ...x, na: true })) : [];
    const base = Bom.filtrar(filas, { conjuntos: o.conjuntos }), vistas = Bom.filtrar(this.verNA ? [...filas, ...fuera] : filas, o);
    const clave = { pn: x => x.pn, rev: x => x.rev, nombre: x => x.nombre, tipo: x => x.tipo, mb: x => x.mb, cant: x => x.cant, cfg: x => x.cfgs.join(','), serie: x => (x.serie ? 0 : 1), proveedor: x => x.proveedor || '', usos: x => x.det.length };
    vistas.sort((p, q) => { const u = clave[ord.k](p), v = clave[ord.k](q); return (typeof u === 'number' ? u - v : String(u).localeCompare(String(v), 'es', { numeric: true })) * ord.d || p.pn.localeCompare(q.pn); });
    const uds = base.filter(x => x.tipo !== 'SW_FW' && x.unidad === 'u').reduce((s, x) => s + x.cant, 0), n = k => base.filter(x => x.mb === k).length;
    const chip = (v, t) => `<button data-accion="bom-mb" data-v="${v}" class="${UI.btn} ${o.mb === v ? 'ebchip-on' : ''}" aria-pressed="${o.mb === v}">${t}</button>`;
    return `<p class="text-[11px] text-slate-400 mb-2"><b>BOM sumarizada:</b> cada PN aparece <b>una sola vez</b> con las unidades que lleva una aeronave completa${f.cfg ? ' en <b>' + esc(f.cfg) + '</b>' : ''}${f.sn ? ' (S/N ' + esc(f.sn) + ')' : ''}, y de dónde salen: «6 × 4 en Brazo» = 6 por brazo y 4 brazos. La estructura completa está en el Árbol. Pulsa un PN para abrir su ficha; pulsa una cabecera para ordenar.</p>
      <div class="flex flex-wrap items-center gap-2 mb-2">${this.htmlFiltroEf()}</div>
      <div class="flex flex-wrap items-center gap-2 mb-2" data-bom-filtros>${chip('', 'Todas')}${chip('MAKE', `MAKE · ${n('MAKE')}`)}${chip('BUY', `BUY · ${n('BUY')}`)}${chip('COTS_MOD', `COTS · ${n('COTS_MOD')}`)}
        <label class="text-slate-400 inline-flex items-center gap-1"><input type="checkbox" id="bom-conj" ${o.conjuntos ? 'checked' : ''}> incluir conjuntos (ASSEMBLY)</label>
        <button data-accion="bom-csv" class="${UI.btnVerde}">⬇ Exportar (CSV)</button></div>
      <div class="flex flex-wrap gap-3 mb-2 text-[11px] text-slate-400 tabnum" data-bom-kpis><span><b class="text-slate-100">${base.length}</b> PN distintos</span><span><b class="text-slate-100">${fq(uds)}</b> unidades físicas</span><span><b class="text-slate-100">${n('MAKE')}</b> MAKE · <b class="text-slate-100">${n('BUY')}</b> BUY · <b class="text-slate-100">${n('COTS_MOD')}</b> COTS</span><span><b class="text-slate-100">${base.filter(x => x.serie).length}</b> serializados</span>${o.conjuntos ? '' : `<span>${filas.filter(x => x.tipo === 'ASSEMBLY').length} conjuntos ocultos</span>`}</div>
      <div class="overflow-x-auto"><table class="tabla w-full" data-piezas><thead><tr class="text-[10px] uppercase text-slate-500 text-left">${COLS_BOM.map(([k, t, c]) => `<th class="${c || ''}"><button data-accion="bom-ord" data-k="${k}" class="uppercase hover:text-white" title="Ordenar por ${t}">${t}${ord.k === k ? (ord.d > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>
      ${vistas.map(x => `<tr class="border-t border-slate-800 ${x.na ? 'ebna' : ''}"><td><button data-accion="ir-elem" data-id="${esc(x.uid)}" class="tabnum ebpn hover:text-white" title="Abrir la ficha en el árbol">${esc(x.pn)}</button>${x.sinPN ? ' <span class="text-[10px] text-amber-300">sin PN</span>' : ''}</td><td class="tabnum">${esc(x.rev)}</td><td class="ebnom">${esc(x.nombre)}</td><td><span class="eb eb-${esc(x.tipo)}">${esc(x.tipo)}</span></td>
        <td>${x.tipo === 'DOC' ? '' : `<span class="eb eb-${esc(x.mb)}">${esc(MB_CORTO[x.mb] || x.mb)}</span>`}</td>
        <td class="text-right tabnum"><b>${fq(x.cant)}</b>${x.unidad !== 'u' ? ' ' + esc(x.unidad) : ''}</td><td>${x.cfgs.map(t => `<span class="ebtag">${esc(t)}</span>`).join('') || '<span class="ebtag" title="Las etiquetas del elemento y de su conjunto no coinciden: no se monta en ninguna">ninguna</span>'}${x.sns.map(t => `<span class="ebtag">${esc(t)}</span>`).join('')}</td><td>${x.serie ? '<span class="ebsn" title="Serializado">●</span>' : ''}</td><td>${esc(x.proveedor || '—')}</td>
        <td class="ebusos">${x.det.map(d => `<span class="ebuso" title="${esc(d.codigo)}">${fq(d.cant)}${d.mult !== 1 ? ' × ' + fq(d.mult) : ''} en ${esc(d.padre)}</span>`).join('')}</td></tr>`).join('') || '<tr><td colspan="10" class="text-slate-500">Nada para este filtro.</td></tr>'}</tbody></table></div>
      ${sinPN.length ? `<p class="text-[11px] text-amber-300 mt-2">${sinPN.length} elemento(s) sin Part Number: salen con su código hasta que se les asigne uno en la ficha.</p>` : ''}
      <p class="text-[10px] text-slate-500 mt-2">Total = suma, para cada sitio donde se usa, de su cantidad por el producto de las cantidades de sus conjuntos. Con configuración o S/N solo cuenta lo que aplica (él y sus conjuntos); con «ver también lo que no aplica» lo demás sale tachado. Las agrupaciones funcionales (FUNC) no son piezas. El CSV lleva lo que se ve (filtros incluidos).</p>`;
  };

  P.htmlCots = function () {
    const a = this.A, cots = Object.entries(a.cots || {});
    const usos = id => Object.values(a.elementos).filter(e => e.bom?.cots === id).length;
    return `<div class="mb-2"><button data-accion="cots-add" class="${UI.btnVerde}">＋ Referencia COTS</button></div>
      <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Ref.</th><th>PN</th><th>Rev.</th><th>Descripción</th><th>Proveedor</th><th>Ud.</th><th>Masa (g)</th><th>S/N</th><th class="text-right">Usos</th><th></th></tr></thead><tbody>
      ${cots.map(([id, c]) => { const at = k => `data-k="${esc(id)}" data-c="${k}" data-foco="K|${esc(id)}|${k}"`, conf = this.confirmar === 'K:' + id;
        return `<tr class="border-t border-slate-800"><td class="tabnum text-slate-400">${esc(id)}</td><td>${this.inp(at('pn'), c.pn, { ancho: 'w-32' })}</td><td>${this.inp(at('rev'), c.rev, { ancho: 'w-12' })}</td><td>${this.inp(at('nombre'), c.nombre, { ancho: 'w-48' })}</td><td>${this.inp(at('proveedor'), c.proveedor, { ancho: 'w-36' })}</td>
          <td><select ${at('unidad')} class="${UI.inp} w-16 !py-0.5">${UNIDADES_BOM.map(u => `<option ${u === (c.unidad || 'u') ? 'selected' : ''}>${u}</option>`).join('')}</select></td><td>${this.inp(at('masa_g'), c.masa_g, { num: true, ancho: 'w-24' })}</td>
          <td><input type="checkbox" ${at('serie')} ${c.serie ? 'checked' : ''} aria-label="Serializado"></td><td class="text-right tabnum">${usos(id)}</td>
          <td class="text-right"><button data-accion="cots-del" data-id="${esc(id)}" class="${conf ? 'px-2 rounded bg-red-700 text-white' : UI.btnRojo + ' !py-0'}">${conf ? '¿Eliminar?' : '✕'}</button></td></tr>`; }).join('') || '<tr><td colspan="10" class="text-slate-500">Sin referencias. Las piezas comerciales (motores, ESC, conectores, tornillería…) se dan de alta aquí una vez y se eligen en cada elemento.</td></tr>'}</tbody></table></div>`;
  };

  P.htmlComparar = function () {
    const a = this.A, revs = [...a.revisiones].reverse();
    if (!revs.length) return '<p class="text-slate-500">Para comparar hace falta al menos una revisión del árbol (se crean al publicar al Trader o desde la sección Revisiones).</p>';
    const A = this.cmpA || String(revs[0].rev), B = this.cmpB || 'actual';
    const opt = sel => `<option value="actual" ${sel === 'actual' ? 'selected' : ''}>Estado actual</option>${revs.map(r => `<option value="${r.rev}" ${String(r.rev) === sel ? 'selected' : ''}>Rev. ${r.rev}${r.lb ? ' · ' + esc(r.lb) : ''} · ${esc(r.desc)}</option>`).join('')}`;
    const d = Bom.comparar(Bom.instantanea(a, A), Bom.instantanea(a, B)), col = { ALTA: 'text-emerald-300', BAJA: 'text-red-300', CAMBIO: 'text-amber-200' };
    return `<div class="flex flex-wrap items-center gap-2 mb-2"><select id="cmp-a" aria-label="Revisión de partida" class="${UI.inp} !w-72 !py-0.5">${opt(A)}</select> → <select id="cmp-b" aria-label="Revisión de llegada" class="${UI.inp} !w-72 !py-0.5">${opt(B)}</select>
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
      for (const [s, t] of [['bom', 'BOM'], ['cots', `Catálogo COTS (${n})`], ['cmp', 'Comparar revisiones']]) {
        const btn = document.createElement('button'); btn.dataset.sec = s; btn.textContent = t;
        btn.className = `px-3 py-1 rounded-t border border-b-0 ${s === this.sec ? 'bg-slate-800 border-slate-600 text-white font-bold' : 'border-slate-800 text-slate-400 hover:text-slate-200'}`;
        nav.appendChild(btn);
      }
      if (this.sec !== 'csv' && extra[this.sec]) { const c = nav.querySelector('[data-sec="csv"]'); c.className = 'px-3 py-1 rounded-t border border-b-0 border-slate-800 text-slate-400 hover:text-slate-200'; }
    }
  };
})();
