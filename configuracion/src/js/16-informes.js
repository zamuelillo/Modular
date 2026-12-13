/* ===== Informes · fases 3 y 4 ========================================== *
 * Trazabilidad (requisito → pruebas → elementos, con huecos), informe de
 * ECO para el foro de decisión y cuadro ejecutivo para dirección. Todo se
 * calcula con los datos existentes: no se pide ningún dato nuevo. Cada
 * vista se imprime (o se guarda en PDF) con «Imprimir / PDF».
 * ===================================================================== */

/* Valoración de un ECO: si ya está aplicado, se reconstruye desde la foto previa a su aplicación. */
function valorarECO(id) {
  const mo = Store.motor, h = mo.historial.find(x => x.eco === id);
  const enCola = Store.cola.find(i => i.delta.id === id);
  if (h) {
    const delta = h.delta ?? enCola?.delta; if (!delta) return null;
    const sim = MotorCascada.desdeJSON({ base: mo.base, state: h.state, trading: h.trading, tradingVol: h.tradingVol, esc: escInicial(), historial: [], log: [] });
    sim.evaluarEscalamiento();
    return { r: sim.valorar([delta]), delta, estado: 'APLICADO' };
  }
  if (enCola) return { r: Store.valorar([enCola.delta]), delta: enCola.delta, estado: enCola.estado };
  return null;
}

/* Margen en % de un límite (null si no hay límite). */
const margenPct = (uso, lim) => lim > 0 ? 100 * (lim - uso) / lim : null;
const SEM = {
  ok: ['✓', 'Holgado', 'border-emerald-700 bg-emerald-950/40', 'text-emerald-300'],
  warn: ['!', 'Vigilar', 'border-amber-600 bg-amber-950/40', 'text-amber-300'],
  crit: ['✗', 'Crítico', 'border-red-600 bg-red-950/50', 'text-red-300'],
  na: ['–', 'Sin control', 'border-slate-700 bg-slate-900/60', 'text-slate-400']
};

Object.assign(VistaInformes.prototype, {
  cab(titulo, sub = '') {
    const ac = Store.motor.state.aeronave;
    return `<header class="flex flex-wrap items-start justify-between gap-3">
      <div><div class="text-[10px] uppercase tracking-wider text-slate-500">${esc(titulo)} · ${esc(ac.programa)}</div>${sub}</div>
      <div class="no-imprimir flex gap-1.5">${this._extraBotones || ''}<button data-i="imprimir" class="${UI.btnAzul}">Imprimir / PDF</button></div></header>`;
  },
  pie() {
    const v = Registro.verificar();
    return `<footer class="text-[10px] text-slate-500 border-t border-slate-800 pt-1">Generado el ${new Date().toLocaleString('es-ES')} por ${esc(Registro.quien())} · línea base ${esc(Store.fuente)} · sello del registro ${v.ok ? esc(v.sello.slice(0, 16)) + '…' : 'NO VERIFICA'}</footer>`;
  },

  /* ---------- Trazabilidad ---------- */
  datosTraz() {
    const m = Store.motor.state, comps = M.componentes(m);
    const cubre = t => comps.filter(c => { const anc = M.ancestros(m, c.id); return t.dependencias.some(d => anc.includes(d)); }).length;
    const grupos = new Map();
    for (const t of m.pruebas) { const r = String(t.requisito || '').trim() || '(sin requisito)'; if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(t); }
    const reqs = [...grupos.keys()].sort((a, b) => (a === '(sin requisito)') - (b === '(sin requisito)') || a.localeCompare(b, 'es'));
    return { m, comps, cubre, grupos, reqs, sc: M.sinCobertura(m) };
  },
  csvTraz() {
    const { reqs, grupos, cubre } = this.datosTraz();
    return CSV.serializar(['requisito', 'prueba', 'nombre', 'metodo', 'estado', 'dependencias', 'parametros', 'sensibilidad', 'componentes_cubiertos', 'eco', 'motivo'],
      reqs.flatMap(r => grupos.get(r).map(t => [r, t.id, t.nombre, METODOS[t.metodo] ?? t.metodo, ESTADOS_VV[t.estado] ?? t.estado, t.dependencias.join('|'), t.parametros.join('|'), t.sensibilidad.join('|'), cubre(t), t.eco || t.afectada || '', t.motivo || ''])));
  },
  htmlTraz() {
    const { m, comps, cubre, grupos, reqs, sc } = this.datosTraz();
    const P = m.pruebas, sinReq = P.filter(t => !String(t.requisito || '').trim()), inval = P.filter(t => t.estado === 'INVALIDADA'),
      afect = P.filter(t => t.estado === 'PENDIENTE' && t.afectada), sinDep = P.filter(t => !t.dependencias.length && !t.parametros.length);
    const cob = comps.length ? 100 * (comps.length - sc.length) / comps.length : 0;
    const hueco = (t, l, f, cls) => `<div class="border rounded p-2 ${l.length ? cls : 'border-slate-800'}"><div class="flex justify-between gap-2"><b class="text-slate-100">${t}</b><span class="tabnum ${l.length ? 'text-slate-100' : 'text-emerald-300'}">${l.length || '✓'}</span></div>
      ${l.length ? `<div class="text-[11px] text-slate-300 mt-1">${l.slice(0, 12).map(f).join(', ')}${l.length > 12 ? '…' : ''}</div>` : ''}</div>`;
    const porSis = M.sistemas(m).map(s => { const cs = comps.filter(c => M.sistemaDe(m, c.id) === s.id), sin = cs.filter(c => sc.includes(c));
      return `<tr class="border-t border-slate-800"><td>${esc(s.nombre)}</td><td class="text-right tabnum">${cs.length}</td><td class="text-right tabnum ${sin.length ? 'text-amber-300' : 'text-emerald-300'}">${cs.length ? fmt(100 * (cs.length - sin.length) / cs.length, 0) + ' %' : '—'}</td></tr>`; }).join('');
    this._extraBotones = `<button data-i="traz-csv" class="${UI.btn}">CSV</button>`;
    const html = `<article id="zona-impresion" class="border border-slate-800 rounded bg-slate-900/60 p-4 space-y-4">
      ${this.cab('Matriz de trazabilidad', `<h2 class="text-lg font-bold text-slate-100">Requisitos → pruebas → elementos</h2>`)}
      <div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] tabnum">
        ${[['Requisitos', reqs.filter(r => r !== '(sin requisito)').length], ['Pruebas', P.length], ['Componentes', comps.length], ['Cobertura', fmt(cob, 0) + ' %']].map(([a, b]) => `<div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">${a}</span> <b class="text-slate-100">${b}</b></div>`).join('')}</div>
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Huecos</h3>
        <div class="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          ${hueco('Componentes sin ninguna prueba', sc, c => esc(c.id), 'border-amber-700 bg-amber-950/30')}
          ${hueco('Pruebas sin requisito', sinReq, t => esc(t.id), 'border-amber-700 bg-amber-950/30')}
          ${hueco('Pruebas invalidadas por repetir', inval, t => `${esc(t.id)} (${esc(t.eco || '?')})`, 'border-red-700 bg-red-950/30')}
          ${hueco('Pendientes afectadas por un ECO', afect, t => `${esc(t.id)} (${esc(t.afectada)})`, 'border-amber-700 bg-amber-950/30')}
          ${hueco('Pruebas sin dependencias', sinDep, t => esc(t.id), 'border-red-700 bg-red-950/30')}</div>
        <p class="text-[10px] text-slate-500">El Árbitro no tiene una lista de requisitos propia: los requisitos salen del campo «requisito» de cada prueba.</p></section>
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Matriz</h3>
        <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Requisito</th><th>Prueba</th><th>Mét.</th><th>Estado</th><th>Depende de</th><th class="text-right">Comp. cubiertos</th><th>Último ECO</th></tr></thead><tbody>
          ${reqs.map(r => grupos.get(r).map((t, i) => `<tr class="border-t ${i ? 'border-slate-800' : 'border-slate-600'} align-top">
            <td class="!whitespace-normal ${r === '(sin requisito)' ? 'text-amber-300' : 'text-slate-100'}">${i ? '' : esc(r)}</td>
            <td class="!whitespace-normal"><b>${esc(t.id)}</b> ${esc(t.nombre)}</td><td>${esc(t.metodo)}</td><td>${UI.estadoVV(t.estado)}</td>
            <td class="!whitespace-normal text-[10px]">${esc([...t.dependencias.map(d => d === RAIZ ? 'Aeronave' : d), ...t.parametros].join(', ') || '—')}</td>
            <td class="text-right tabnum">${cubre(t)}</td><td class="!whitespace-normal text-[10px]">${t.estado === 'INVALIDADA' ? esc(`${t.eco}: ${t.motivo}`) : t.afectada ? esc(t.afectada) : '—'}</td></tr>`).join('')).join('')
            || '<tr><td colspan="7" class="text-slate-500">Sin pruebas definidas.</td></tr>'}</tbody></table></div></section>
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Cobertura por sistema</h3>
        <table class="tabla w-full max-w-xl"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Sistema</th><th class="text-right">Componentes</th><th class="text-right">Cubiertos</th></tr></thead><tbody>${porSis}</tbody></table></section>
      ${this.pie()}</article>`;
    this._extraBotones = '';
    return html;
  },

  /* ---------- Informe de ECO ---------- */
  htmlECO() {
    const mo = Store.motor, ids = [...mo.historial.map(h => h.eco), ...Store.cola.filter(i => i.estado !== 'APLICADO').map(i => i.delta.id)];
    const uniq = [...new Set(ids)];
    if (!uniq.length) return '<div class="text-slate-500 text-[12px]">No hay ECO en la cola ni aplicados.</div>';
    if (!uniq.includes(this.selECO)) this.selECO = Store.cola.find(i => i.estado !== 'APLICADO')?.delta.id ?? uniq[uniq.length - 1];
    const v = valorarECO(this.selECO), sel = `<label class="no-imprimir flex items-center gap-2 text-[11px] text-slate-400">ECO <select id="eco-sel" class="${UI.inp} !w-72">${uniq.map(id => {
      const d = mo.historial.find(h => h.eco === id)?.delta ?? Store.cola.find(i => i.delta.id === id)?.delta;
      return `<option value="${esc(id)}" ${id === this.selECO ? 'selected' : ''}>${esc(id)} · ${esc(d?.titulo ?? '')}${mo.historial.some(h => h.eco === id) ? ' (aplicado)' : ''}</option>`; }).join('')}</select></label>`;
    if (!v) return sel + '<div class="text-slate-500 text-[12px] mt-2">No se puede reconstruir la valoración de este ECO.</div>';
    const { r, delta } = v, a = r.antes, d = r.despues, ea = a.elec, ed = d.elec;
    const fila = (t, x, y, dec, u, rojo) => `<tr class="border-t border-slate-800"><td class="text-slate-400">${t}</td><td class="text-right tabnum">${x}</td><td class="text-right tabnum ${rojo ? 'text-red-300 font-bold' : 'text-slate-100'}">${y}</td><td class="text-right tabnum text-slate-400">${dec}</td><td>${u}</td></tr>`;
    const sis = d.sistemas.map(sd => { const sa = a.sistemas.find(x => x.id === sd.id) || {};
      const dm = sd.masa - (sa.masa ?? 0), dv = sd.vol - (sa.vol ?? 0);
      if (Math.abs(dm) < 1e-9 && Math.abs(dv) < 1e-12 && sd.deficit === sa.deficit && sd.deficitVol === sa.deficitVol) return '';
      return `<tr class="border-t border-slate-800"><td>${esc(sd.nombre)}</td><td class="text-right tabnum">${fmtS(dm, 1)} g</td><td class="text-right tabnum ${sd.deficit > 0 ? 'text-red-300 font-bold' : ''}">${sd.asig === null ? '—' : sd.deficit > 0 ? 'déficit ' + fmt(sd.deficit, 1) + ' g' : 'margen ' + fmt(sd.margen, 1) + ' g'}</td>
        <td class="text-right tabnum">${UV.f(dv, true)}</td><td class="text-right tabnum ${sd.deficitVol > 0 ? 'text-red-300 font-bold' : ''}">${sd.asigVol === null ? '—' : sd.deficitVol > 0 ? 'déficit ' + UV.f(sd.deficitVol) : 'margen ' + UV.f(sd.margenVol)}</td></tr>`; }).join('');
    const relac = Registro.lista.filter(x => x.datos?.eco === delta.id);
    return `${sel}<article id="zona-impresion" class="mt-2 border border-slate-800 rounded bg-slate-900/60 p-4 space-y-4">
      ${this.cab('Informe de variación (ECO)', `<h2 class="text-lg font-bold text-slate-100">${esc(delta.id)} · ${esc(delta.titulo)}</h2>
        <div class="flex flex-wrap items-center gap-2 mt-1 text-[11px]"><span class="px-1.5 rounded bg-slate-700 text-slate-100 font-bold">${esc(v.estado)}</span>
          <span class="text-slate-400">Nivel de decisión</span> ${UI.nivel(r.nivelOpt)}${r.nivelPes !== r.nivelOpt ? `<span class="text-slate-400">· si el trading falla</span> ${UI.nivel(r.nivelPes)}` : ''}</div>`)}
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Cambios propuestos</h3>
        <ul class="text-[12px] space-y-0.5">${delta.cambios.map(c => `<li>· ${esc(describirCambio(c, mo.state))}</li>`).join('')}</ul></section>
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Impacto${v.estado === 'APLICADO' ? ' (en el momento de aplicarlo)' : ''}</h3>
        <div class="grid gap-3 lg:grid-cols-2">
          <table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th></th><th class="text-right">Antes</th><th class="text-right">Después</th><th class="text-right">Δ</th><th></th></tr></thead><tbody>
            ${fila('Masa total', fmt(a.masa, 1), fmt(d.masa, 1), fmtS(d.masa - a.masa, 1), `g / ${fmt(d.mtow)}`, d.masa > d.mtow)}
            ${fila('Volumen total', fmt(UV.ver(a.vol), UV.d), fmt(UV.ver(d.vol), UV.d), fmtS(UV.ver(d.vol - a.vol), UV.d), UV.et + (d.volMax > 0 ? ' / ' + fmt(UV.ver(d.volMax), UV.d) : ''), d.volMax > 0 && d.vol > d.volMax + 1e-12)}
            ${fila('CdG X', fmt(a.cdg, 2), fmt(d.cdg, 2), fmtS(d.cdg - a.cdg, 2), `% (± ${fmt(d.tol, 1)})`, Math.abs(d.desv) > d.tol)}
            ${fila('CdG Y', fmtS(a.y, 1), fmtS(d.y, 1), fmtS(d.y - a.y, 1), 'mm', d.latTol > 0 && Math.abs(d.y) > d.latTol)}
            ${fila('Demanda eléctrica', fmt(ea.dem), fmt(ed.dem), fmtS(ed.dem - ea.dem), 'W', ed.deficitP)}
            ${fila('Margen de energía', fmtS(ea.margenE, 0), fmtS(ed.margenE, 0), '', '%', ed.deficitE || ed.margenE < ed.min)}</tbody></table>
          <div class="space-y-2 text-[12px]">
            ${sis ? `<table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Sistema</th><th class="text-right">Δ masa</th><th class="text-right">Masa</th><th class="text-right">Δ vol</th><th class="text-right">Volumen</th></tr></thead><tbody>${sis}</tbody></table>` : '<div class="text-slate-400">Ningún sistema cambia su balance.</div>'}
            <div>Trading de masa: <b>${esc(r.trading.estado)}</b> · de volumen: <b>${esc(r.tradingVol?.estado ?? '—')}</b></div></div></div>
        ${r.activos.length ? `<div class="text-[11px] text-red-300">${r.activos.map(x => '▸ ' + glosTxt(esc(x))).join('<br>')}</div>` : '<div class="text-[11px] text-emerald-300">Sin disparadores de escalamiento.</div>'}</section>
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Pruebas de V&amp;V</h3>
        ${r.invalidadas.length ? `<ul class="text-[12px] space-y-0.5">${r.invalidadas.map(t => `<li><b class="text-red-300">${esc(t.id)}</b> ${esc(t.nombre)} <span class="text-[11px] text-slate-400">— ${esc(t.motivo)}</span></li>`).join('')}</ul>` : '<div class="text-[12px] text-emerald-300">No invalida ninguna prueba.</div>'}
        ${r.afectadas.length ? `<div class="text-[11px] text-amber-300">Pendientes afectadas: ${r.afectadas.map(t => esc(t.id)).join(', ')}</div>` : ''}</section>
      <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Registro</h3>
        ${relac.length ? `<ul class="text-[11px] space-y-0.5">${relac.map(x => `<li><span class="text-slate-500 tabnum">#${x.n} ${new Date(x.fecha).toLocaleString('es-ES')}</span> · ${esc(x.quien)} · ${esc(x.detalle)}</li>`).join('')}</ul>` : '<div class="text-[11px] text-slate-500">Aún sin decisiones registradas sobre este ECO.</div>'}</section>
      <section class="border border-slate-700 rounded p-2 space-y-4"><div class="text-[11px] uppercase tracking-wider text-slate-400">Decisión del foro (${esc(NIVELES[r.nivelOpt].foro)})</div>
        <div class="border-b border-slate-700"></div><div class="border-b border-slate-700"></div><div class="text-[11px] text-slate-500">Responsable y fecha:</div></section>
      ${this.pie()}</article>`;
  },

  /* ---------- Cuadro ejecutivo ---------- */
  semaforos(k) {
    const e = k.elec, out = [];
    const mm = margenPct(k.masa, k.mtow);
    out.push(['Masa', `${fmt(k.masa, 0)} / ${fmt(k.mtow)} g`, mm === null ? 'na' : mm < 5 || k.masa > k.mtow ? 'crit' : mm < 10 || k.deficit > 0 ? 'warn' : 'ok',
      mm === null ? '' : `margen ${fmt(mm, 1)} %${k.deficit > 0 ? ` · déficit en sistemas ${fmt(k.deficit, 0)} g` : ''}`]);
    const mv = margenPct(k.vol, k.volMax);
    out.push(['Volumen', k.volMax > 0 ? `${fmt(UV.ver(k.vol), UV.d)} / ${UV.f(k.volMax)}` : UV.f(k.vol), mv === null ? 'na' : mv < 5 || k.vol > k.volMax ? 'crit' : mv < 10 || k.deficitVol > 0 ? 'warn' : 'ok',
      mv === null ? 'sin volumen máximo' : `margen ${fmt(mv, 1)} %${k.deficitVol > 0 ? ` · déficit en sistemas ${UV.f(k.deficitVol)}` : ''}`]);
    const uso = k.tol > 0 ? 100 * Math.abs(k.desv) / k.tol : Infinity, fueraY = k.latTol > 0 && Math.abs(k.y) > k.latTol;
    out.push(['Centro de gravedad', `${fmt(k.cdg, 2)} %`, !fin(k.cdg) ? 'na' : uso > 100 || fueraY ? 'crit' : uso > 75 ? 'warn' : 'ok', fin(k.cdg) ? `usa el ${fmt(Math.min(uso, 999), 0)} % de la tolerancia${fueraY ? ' · lateral fuera' : ''}` : '']);
    const me = Math.min(e.margenP, e.margenE);
    out.push(['Eléctrico', e.dem > 0 ? `${fmtS(me, 0)} %` : 'sin cargas', e.dem <= 0 ? 'na' : e.deficit || me < e.min ? 'crit' : me < e.min * 1.5 ? 'warn' : 'ok', e.dem > 0 ? `margen más bajo (mínimo ${fmt(e.min)} %)` : '']);
    return out;
  },
  tendencia() {
    const l = this.versiones.slice(0, 12).reverse().map(v => { const k = M.metricas(normalizarVolumen(clone(v.base)));
      return { et: v.codigo || '#' + v.id, masa: margenPct(k.masa, k.mtow), vol: margenPct(k.vol, k.volMax) }; });
    if (l.length < 2) return '<div class="text-[11px] text-slate-500">La tendencia aparece a partir de dos líneas base.</div>';
    const W = 620, H = 200, pl = 40, pr = 70, pt = 12, pb = 28, S = [['masa', 'Margen de masa', '#0284c7'], ['vol', 'Margen de volumen', '#d97706']];
    const vals = l.flatMap(p => S.map(([k]) => p[k]).filter(fin)), y0 = Math.min(0, ...vals), y1 = Math.max(10, ...vals) + 2;
    const X = i => pl + i * (W - pl - pr) / (l.length - 1), Y = v => pt + (y1 - v) * (H - pt - pb) / (y1 - y0);
    const paso = (y1 - y0) > 40 ? 10 : 5, ticks = []; for (let t = Math.ceil(y0 / paso) * paso; t <= y1; t += paso) ticks.push(t);
    const linea = (k, c) => { const pts = l.map((p, i) => fin(p[k]) ? [X(i), Y(p[k])] : null).filter(Boolean);
      return pts.length ? `<polyline points="${pts.map(q => q.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>${pts.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${c}" stroke="#0f172a" stroke-width="2"/>`).join('')}` : ''; };
    const ult = l[l.length - 1];
    return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="Tendencia de márgenes de masa y volumen por línea base">
      ${ticks.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="${t === 0 ? '#64748b' : '#1e293b'}" stroke-width="1"/><text x="${pl - 6}" y="${Y(t) + 3}" text-anchor="end" fill="#94a3b8" font-size="10">${t} %</text>`).join('')}
      ${l.map((p, i) => `<text x="${X(i)}" y="${H - 10}" text-anchor="middle" fill="#94a3b8" font-size="10">${esc(p.et)}</text>`).join('')}
      ${S.map(([k, , c]) => linea(k, c)).join('')}
      ${S.map(([k, n, c], j) => fin(ult[k]) ? `<text x="${X(l.length - 1) + 8}" y="${Y(ult[k]) + 4 + (j && fin(ult.masa) && Math.abs(Y(ult.masa) - Y(ult[k])) < 12 ? 12 : 0)}" fill="#e2e8f0" font-size="10">${n.split(' ').pop()} ${fmt(ult[k], 1)} %</text>` : '').join('')}
      ${l.map((p, i) => `<rect x="${X(i) - 14}" y="${pt}" width="28" height="${H - pt - pb}" fill="transparent"><title>${esc(p.et)} · masa ${fin(p.masa) ? fmt(p.masa, 1) + ' %' : '—'} · volumen ${fin(p.vol) ? fmt(p.vol, 1) + ' %' : '—'}</title></rect>`).join('')}
    </svg>
    <div class="flex gap-4 text-[11px] text-slate-300">${S.map(([, n, c]) => `<span class="flex items-center gap-1.5"><span class="inline-block w-4 h-0.5" style="background:${c}"></span>${n} (% del límite)</span>`).join('')}</div>
    <details class="no-imprimir text-[11px]"><summary class="cursor-pointer text-slate-400">Ver datos</summary><table class="tabla mt-1"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Línea base</th><th class="text-right">Masa</th><th class="text-right">Volumen</th></tr></thead><tbody>
      ${l.map(p => `<tr class="border-t border-slate-800"><td>${esc(p.et)}</td><td class="text-right tabnum">${fin(p.masa) ? fmt(p.masa, 1) + ' %' : '—'}</td><td class="text-right tabnum">${fin(p.vol) ? fmt(p.vol, 1) + ' %' : '—'}</td></tr>`).join('')}</tbody></table></details>`;
  },
  actividad(dias) {
    const desde = dias ? Date.now() - dias * 864e5 : 0, l = Registro.lista.filter(e => new Date(e.fecha).getTime() >= desde);
    const n = t => l.filter(e => e.tipo === t).length, dur = []; let abierto = null;
    for (const e of Registro.lista) {
      if (e.tipo === 'ESCALAMIENTO' && !abierto) abierto = e;
      else if (e.tipo === 'DISPOSICION' && abierto) { if (new Date(e.fecha).getTime() >= desde) dur.push(new Date(e.fecha) - new Date(abierto.fecha)); abierto = null; }
    }
    const fd = ms => ms < 36e5 ? fmt(ms / 6e4, 0) + ' min' : ms < 1728e5 ? fmt(ms / 36e5, 1) + ' h' : fmt(ms / 864e5, 1) + ' días';
    return { eco: n('ECO_APLICADO'), rech: n('ECO_RECHAZADO'), rev: n('ECO_REVERTIDO'), esc: n('ESCALAMIENTO'), disp: n('DISPOSICION'), lb: n('LINEA_BASE'),
      medio: dur.length ? fd(dur.reduce((a, b) => a + b, 0) / dur.length) : '—', abierto: abierto ? new Date(abierto.fecha).toLocaleString('es-ES') : null };
  },
  htmlCuadro() {
    const mo = Store.motor, k = M.metricas(mo.state), escm = mo.esc, nivel = escm.bloqueado ? escm.nivel : escm.nivelActual;
    const vig = this.versiones.find(v => v.huella && v.huella === sha256(JSON.stringify(mo.base)));
    const comps = M.componentes(mo.state), sc = M.sinCobertura(mo.state), vv = k.vv, cob = comps.length ? 100 * (comps.length - sc.length) / comps.length : 0;
    const act = this.actividad(Number(this.periodo) || 0), ver = Registro.verificar();
    const riesgos = k.sistemas.map(s => ({ s, mm: s.asig ? 100 * (s.asig - s.masa) / s.asig : null, mv: s.asigVol ? 100 * (s.asigVol - s.vol) / s.asigVol : null }))
      .map(x => ({ ...x, min: Math.min(...[x.mm, x.mv].filter(fin), Infinity) })).filter(x => fin(x.min)).sort((a, b) => a.min - b.min).slice(0, 3);
    const seg = (n, c, t) => n ? `<div style="width:${100 * n / Math.max(1, vv.total)}%" class="${c} h-full first:rounded-l last:rounded-r" title="${t}: ${n}"></div>` : '';
    let estadoTxt = escm.bloqueado ? `Escalado a ${NIVELES[escm.nivel].ambito.toLowerCase()}: autonomía L2 bloqueada${escm.nivelActual === 'L2' ? ', pendiente de disposición' : ''}.`
      : nivel === 'L1' ? 'Trading entre sistemas en curso.' : 'Autonomía de ingeniería: los cambios se absorben en los presupuestos.';
    const alc = Arbol.alcance();
    if (alc.parcial) estadoTxt += ` RESULTADO PARCIAL: faltan ${alc.pendientes.length} contribución(es) física(s) por resolver en el alcance SWaP; no equivale a cumplimiento global.`;
    return `<article id="zona-impresion" class="border border-slate-800 rounded bg-slate-900/60 p-4 space-y-4">
      ${this.cab('Cuadro ejecutivo', `<h2 class="text-lg font-bold text-slate-100">Estado del programa</h2>
        <div class="text-[11px] text-slate-400 mt-0.5">Línea base ${vig ? `<b class="text-slate-100">${esc(vig.codigo)}</b>${vig.titulo ? ' · ' + esc(vig.titulo) : ''} · ${vig.aprobada ? `aprobada por ${esc(vig.aprobada.quien)}` : 'sin aprobar'}` : esc(Store.fuente)} · ${mo.historial.length} ECO aplicados sobre ella</div>`)}
      <div class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div class="rounded border-2 px-3 py-2 ${nivel === 'L0' ? 'border-red-600 bg-red-950/50' : nivel === 'L1' ? 'border-amber-500 bg-amber-950/40' : 'border-emerald-700 bg-emerald-950/40'}">
          <div class="text-[10px] uppercase tracking-wider text-slate-400">Nivel de decisión actual</div>
          <div class="flex items-center gap-2 mt-1"><span class="text-2xl font-bold">${UI.nivel(nivel, false)}</span><span class="text-slate-200">${esc(NIVELES[nivel].ambito)}</span></div>
          <p class="text-[12px] text-slate-200 mt-1">${esc(estadoTxt)}</p>
          ${escm.activos.length ? `<div class="text-[11px] text-slate-300 mt-1">${escm.activos.slice(0, 4).map(x => '▸ ' + glosTxt(esc(x))).join('<br>')}</div>` : ''}</div>
        <div class="grid grid-cols-2 xl:grid-cols-4 gap-2">${this.semaforos(k).map(([t, v, st, det]) => { const [ic, et, cls, tc] = SEM[st];
          return `<div class="rounded border px-2 py-1.5 ${cls}"><div class="flex items-center justify-between gap-1"><span class="text-[10px] uppercase tracking-wider text-slate-400">${t}</span><span class="text-[11px] font-bold ${tc}">${ic} ${et}</span></div>
            <div class="text-base font-bold tabnum text-slate-100">${v}</div><div class="text-[10px] text-slate-400">${det}</div></div>`; }).join('')}</div></div>
      <div class="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Tendencia de márgenes por línea base</h3>${this.tendencia()}</section>
        <div class="space-y-3">
          <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Verificación y validación</h3>
            <div class="flex h-3 gap-0.5 bg-slate-800 rounded" role="img" aria-label="${vv.valida} válidas, ${vv.invalidada} invalidadas, ${vv.pendiente} pendientes">${seg(vv.valida, 'bg-emerald-600', 'Válidas')}${seg(vv.invalidada, 'bg-red-600', 'Invalidadas')}${seg(vv.pendiente, 'bg-slate-500', 'Pendientes')}</div>
            <div class="flex flex-wrap gap-x-3 text-[11px] text-slate-300 tabnum"><span>✓ ${vv.valida} válidas</span><span>✗ ${vv.invalidada} invalidadas</span><span>⧗ ${vv.pendiente} pendientes</span><span>· cobertura ${fmt(cob, 0)} %</span></div></section>
          <section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">Sistemas con menos margen</h3>
            ${riesgos.length ? `<table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Sistema</th><th class="text-right">Masa</th><th class="text-right">Volumen</th></tr></thead><tbody>
              ${riesgos.map(x => `<tr class="border-t border-slate-800"><td>${esc(x.s.nombre)}</td><td class="text-right tabnum ${fin(x.mm) && x.mm < 0 ? 'text-red-300' : ''}">${fin(x.mm) ? fmtS(x.mm, 1) + ' %' : '—'}</td><td class="text-right tabnum ${fin(x.mv) && x.mv < 0 ? 'text-red-300' : ''}">${fin(x.mv) ? fmtS(x.mv, 1) + ' %' : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="text-[11px] text-slate-500">Sin asignaciones definidas.</div>'}</section></div></div>
      <section class="space-y-1"><div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-0.5"><h3 class="text-[11px] uppercase tracking-wider text-sky-300">Actividad</h3>
          <select id="periodo" class="no-imprimir ${UI.inp} !w-36 !py-0">${[['7', 'Últimos 7 días'], ['30', 'Últimos 30 días'], ['90', 'Últimos 90 días'], ['0', 'Todo']].map(([v, t]) => `<option value="${v}" ${String(this.periodo) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="grid grid-cols-3 md:grid-cols-7 gap-2 text-[11px] tabnum">${[['ECO aplicados', act.eco], ['Rechazados', act.rech], ['Revertidos', act.rev], ['Escalamientos', act.esc], ['Disposiciones', act.disp], ['Líneas base', act.lb], ['Tiempo medio hasta disposición', act.medio]]
          .map(([t, v]) => `<div class="border border-slate-800 rounded px-2 py-1"><div class="text-slate-500 text-[10px]">${t}</div><b class="text-slate-100 text-sm">${v}</b></div>`).join('')}</div>
        ${act.abierto ? `<div class="text-[11px] text-red-300">Escalamiento abierto desde ${esc(act.abierto)}, sin disposición.</div>` : ''}</section>
      <div class="text-[11px] ${ver.ok ? 'text-emerald-300' : 'text-red-300'}">${ver.ok ? `✓ Registro íntegro · ${ver.n} entradas · sello ${esc(ver.sello.slice(0, 16))}…` : `✗ Registro alterado desde la entrada ${ver.fallo}`}</div>
      <p class="text-[10px] text-slate-500">Semáforos: masa y volumen en verde con ≥ 10 % de margen, ámbar entre 5 y 10 % o con déficit en algún sistema, rojo por debajo del 5 %; CdG en ámbar por encima del 75 % de la tolerancia; eléctrico en ámbar por debajo de 1,5 veces el mínimo. Son criterios de presentación, no reglas del motor.</p>
      ${this.pie()}</article>`;
  }
});

