/* ===== Informe de impacto de una valoración =========================== */
function htmlImpacto(r) {
  if (!r) return '';
  const a = r.antes, d = r.despues, ea = a.elec, ed = d.elec;
  const borde = r.nivelPes === 'L2' ? 'border-emerald-600' : r.nivelOpt === 'L0' ? 'border-red-600' : 'border-amber-500';
  const flecha = (x, y, dec, u, rojo) => `${fmt(x, dec)} → <b class="${rojo ? 'text-red-300' : 'text-slate-100'}">${fmt(y, dec)}${u}</b> <span class="text-slate-500">(${fmtS(y - x, dec)})</span>`;
  const sis = d.sistemas.map(sd => {
    const sa = a.sistemas.find(x => x.id === sd.id);
    const dm = sd.masa - (sa?.masa ?? 0), dx = fin(sd.x) && fin(sa?.x) ? sd.x - sa.x : 0;
    if (sa && Math.abs(dm) < 1e-9 && Math.abs(dx) < 0.05 && sd.deficit === sa.deficit) return '';
    return `<tr class="border-t border-slate-800"><td>${esc(sd.nombre)}</td><td class="text-right">${fmtS(dm, 1)} g</td>
      <td class="text-right ${sd.deficit > 0 ? 'text-red-300 font-bold' : 'text-slate-400'}">${sd.asig === null ? '—' : sd.deficit > 0 ? 'déficit ' + fmt(sd.deficit, 1) : 'm ' + fmt(sd.margen, 1)}</td>
      <td class="text-right">${fmt(sd.x, 0)} <span class="text-slate-500">(${fmtS(dx, 1)})</span></td></tr>`;
  }).join('');
  const trading = { INACTIVO: 'sin déficit', RESUELTO: 'sin déficit', ABIERTO: `requiere trading (margen donante ${fmt(r.trading.margen_g, 1)} g)`,
    FALLIDO: 'trading ya fallido', IMPOSIBLE: `trading imposible (margen ${fmt(r.trading.margen_g, 1)} g)` }[r.trading.estado];
  const fueraY = d.latTol > 0 && Math.abs(d.y) > d.latTol;
  const tv = r.tradingVol || { estado: 'INACTIVO', margen_m3: 0 };
  const tradingV = { INACTIVO: 'sin déficit', RESUELTO: 'sin déficit', ABIERTO: `requiere trading de volumen (margen donante ${UV.f(tv.margen_m3)})`,
    FALLIDO: 'trading de volumen ya fallido', IMPOSIBLE: `trading de volumen imposible (margen ${UV.f(tv.margen_m3)})` }[tv.estado];
  return `<div class="mt-2 border-l-2 ${borde} pl-2 space-y-1 text-[11px] tabnum ${r.obsoleto ? 'opacity-50' : ''}">
    ${r.obsoleto ? '<div class="text-amber-300">Valoración desactualizada: el estado ha cambiado. Vuelve a valorar.</div>' : ''}
    <div class="text-[12px]">Nivel de decisión ${UI.nivel(r.nivelOpt)} <span class="text-slate-400">${NIVELES[r.nivelOpt].ambito} · ${NIVELES[r.nivelOpt].foro}</span>${r.nivelPes !== r.nivelOpt ? ` · ${UI.nivel(r.nivelPes)} <span class="text-slate-400">si el trading falla</span>` : ''}
      ${r.bloqueadoActual ? `<span class="text-red-300"> · autonomía L2 ya bloqueada (escalado a ${r.nivelLatch})</span>` : ''}</div>
    <div class="grid sm:grid-cols-2 gap-x-4 gap-y-0.5">
      <div><span class="text-slate-500">Masa</span> ${flecha(a.masa, d.masa, 1, ' g', d.masa > d.mtow)} <span class="text-slate-500">/ ${fmt(d.mtow)}</span></div>
      <div><span class="text-slate-500">CdG X</span> ${flecha(a.cdg, d.cdg, 2, ' %', Math.abs(d.desv) > d.tol)} <span class="text-slate-500">Δideal ${fmtS(d.desv, 2)}</span></div>
      <div><span class="text-slate-500">CdG Y</span> ${flecha(a.y, d.y, 1, ' mm', fueraY)}</div>
      <div><span class="text-slate-500">Volumen</span> ${flecha(UV.ver(a.vol), UV.ver(d.vol), UV.d, ' ' + UV.et, d.volMax > 0 && d.vol > d.volMax + 1e-12)}${d.volMax > 0 ? ` <span class="text-slate-500">/ ${fmt(UV.ver(d.volMax), UV.d)}</span>` : ''}</div>
      <div><span class="text-slate-500">Demanda</span> ${flecha(ea.dem, ed.dem, 0, ' W', ed.deficitP)}</div>
      <div><span class="text-slate-500">Margen P</span> ${fmtS(ea.margenP, 0)} → <b class="${ed.deficitP ? 'text-red-300' : ed.margenP < ed.min ? 'text-amber-300' : 'text-slate-100'}">${fmtS(ed.margenP, 0)} %</b></div>
      <div><span class="text-slate-500">Margen E</span> ${fmtS(ea.margenE, 0)} → <b class="${ed.deficitE ? 'text-red-300' : ed.margenE < ed.min ? 'text-amber-300' : 'text-slate-100'}">${fmtS(ed.margenE, 0)} %</b> <span class="text-slate-500">(${fmt(ed.eReq, 1)}/${fmt(ed.cap, 1)} Wh)</span></div>
    </div>
    <div><span class="text-slate-500">Volumen por sistema:</span> ${d.deficitVol > 0 ? `<span class="text-red-300">déficit ${UV.f(d.deficitVol)}</span> · ${tradingV}` : '<span class="text-emerald-300">sin déficit</span>'}</div>
    <div><span class="text-slate-500">Masa por sistema:</span> ${d.deficit > 0 ? `<span class="text-red-300">déficit ${fmt(d.deficit, 1)} g</span> · ${trading}` : '<span class="text-emerald-300">sin déficit</span>'}</div>
    ${sis ? `<table class="w-full"><thead><tr class="text-[10px] text-slate-500 text-left"><th>Sistema</th><th class="text-right">Δ masa</th><th class="text-right">Asignación</th><th class="text-right">CdG X mm (Δ)</th></tr></thead><tbody>${sis}</tbody></table>` : ''}
    <div><span class="text-slate-500">V&amp;V:</span> ${r.invalidadas.length ? r.invalidadas.map(t => `<span class="text-red-300" title="${esc(t.motivo)}">${esc(t.id)} ${esc(t.nombre)}</span>`).join(' · ') : '<span class="text-emerald-300">sin evidencias invalidadas</span>'}
      ${r.afectadas.length ? `<span class="text-amber-300"> · pendientes afectadas: ${r.afectadas.map(t => esc(t.id)).join(', ')}</span>` : ''}</div>
    ${r.activos.length ? `${r.nivelPes !== r.nivelOpt ? '<div class="text-slate-500">Disparadores si el trading falla:</div>' : ''}${r.activos.map(x => `<div class="text-red-300">▸ ${glosTxt(esc(x))}</div>`).join('')}` : ''}
    ${r.avisos.map(x => `<div class="text-amber-300">⚠ ${esc(x)}</div>`).join('')}
  </div>`;
}

/* ===== <panel-simulador> (Variaciones) ================================= */
const lineaMod = (objetivo = '', atributo = 'masa_g') => ({ k: 'MOD', objetivo, atributo, op: '+', valor: '' });
const lineaAlta = () => ({ k: 'ALTA', id: '', nombre: '', padre: '', masa: '', vol: '', x: '', y: '0', z: '0', elec: '', potencia: '', capacidad: '' });

class PanelSimulador extends Vista {
  iniciar() {
    this.form = { eco: this.siguienteEco(), titulo: '', lineas: [lineaMod()], errores: [] };
    this.msgVar = { errores: [], avisos: [], info: '' };
    this._p = e => {
      const { id, atributo } = e.detail, s = Store.motor.state;
      const vacia = this.form.lineas.length === 1 && this.form.lineas[0].k === 'MOD' && !this.form.lineas[0].valor;
      const l = s.parametros[id] ? { k: 'MOD', objetivo: id, atributo: 'valor', op: '=', valor: '' } : lineaMod(id, atributo || 'masa_g');
      if (vacia) this.form.lineas = [l]; else this.form.lineas.push(l);
      if (!this.form.titulo) this.form.titulo = `Cambio en ${s.nodos[id]?.nombre ?? id}`;
      Store.formResultado = null;
      this.render();
    };
    Store.on('proponer', this._p);
    this.addEventListener('click', e => this.onClick(e));
    this.addEventListener('input', e => this.onInput(e));
    this.addEventListener('change', e => this.onChange(e));
  }

  siguienteEco() {
    const usados = new Set(Store.cola.map(i => i.delta.id));
    let n = Store.cola.length + 1, id;
    do { id = 'ECO-N' + String(n++).padStart(3, '0'); } while (usados.has(id));
    return id;
  }

  catalogo(s, sel) {
    const grupos = M.sistemas(s).map(sis => {
      const it = [];
      M.recorrer(s, n => { if (n.tipo === 'COMPONENTE') it.push(`<option value="${esc(n.id)}" ${n.id === sel ? 'selected' : ''}>${esc(n.id)} · ${esc(n.nombre)}</option>`); }, sis.id);
      return it.length ? `<optgroup label="${esc(sis.nombre)}">${it.join('')}</optgroup>` : '';
    });
    const ps = Object.entries(s.parametros).map(([id, p]) => `<option value="${esc(id)}" ${id === sel ? 'selected' : ''}>${esc(id)} (${fmtN(p.valor)} ${esc(p.unidad)})</option>`);
    if (ps.length) grupos.push(`<optgroup label="Parámetros CAD">${ps.join('')}</optgroup>`);
    return grupos.join('');
  }

  htmlLinea(l, i, s) {
    const inp = UI.inp, del = `<button data-accion="quitar-linea" data-l="${i}" class="text-slate-500 hover:text-red-400 px-1" title="Quitar">✕</button>`;
    const fo = k => `data-l="${i}" data-k="${k}" data-foco="L${i}|${k}"`;
    if (l.k === 'BAJA') {
      if (!s.nodos[l.objetivo] || s.nodos[l.objetivo].tipo !== 'COMPONENTE') l.objetivo = M.componentes(s)[0]?.id ?? '';
      return `<div class="border border-red-900 rounded p-1.5 space-y-1"><div class="flex items-center gap-1"><span class="text-red-300 font-bold w-12">BAJA</span>
        <select ${fo('objetivo')} class="${inp}">${this.catalogo({ ...s, parametros: {} }, l.objetivo)}</select>${del}</div></div>`;
    }
    if (l.k === 'ALTA') {
      if (!s.nodos[l.padre]) l.padre = Object.values(s.nodos).find(n => n.tipo !== 'COMPONENTE')?.id ?? '';
      const padres = []; M.recorrer(s, (n, p) => { if (n.tipo !== 'COMPONENTE') padres.push(`<option value="${esc(n.id)}" ${n.id === l.padre ? 'selected' : ''}>${'  '.repeat(p)}${esc(n.id)} · ${esc(n.nombre)}</option>`); });
      const campo = (k, ph, w = '') => `<input ${fo(k)} value="${esc(l[k])}" placeholder="${ph}" inputmode="decimal" class="${inp} ${w} text-right tabnum">`;
      return `<div class="border border-sky-900 rounded p-1.5 space-y-1">
        <div class="flex items-center gap-1"><span class="text-sky-300 font-bold w-12">ALTA</span>
          <input ${fo('id')} value="${esc(l.id)}" placeholder="Id nuevo" class="${inp}"><input ${fo('nombre')} value="${esc(l.nombre)}" placeholder="Nombre" class="${inp}">${del}</div>
        <div class="flex items-center gap-1"><span class="text-slate-500 w-12">en</span><select ${fo('padre')} class="${inp}">${padres.join('')}</select></div>
        <div class="grid grid-cols-5 gap-1 pl-12">${campo('masa', 'masa g')}${campo('vol', 'vol ' + UV.et)}${campo('x', 'X mm')}${campo('y', 'Y mm')}${campo('z', 'Z mm')}</div>
        <div class="grid grid-cols-3 gap-1 pl-12"><select ${fo('elec')} class="${inp}">${Object.entries(ROLES).map(([r, t]) => `<option value="${r}" ${r === l.elec ? 'selected' : ''}>${r ? t : '— sin rol eléctrico'}</option>`).join('')}</select>
          ${l.elec ? campo('potencia', 'W') : '<span></span>'}${l.elec === 'BATERIA' ? campo('capacidad', 'Wh') : '<span></span>'}</div></div>`;
    }
    // MOD
    const par = s.parametros[l.objetivo], n = s.nodos[l.objetivo];
    if (!par && !(n && n.tipo === 'COMPONENTE')) { l.objetivo = M.componentes(s)[0]?.id ?? ''; }
    const esPar = !!s.parametros[l.objetivo], nodo = s.nodos[l.objetivo];
    if (esPar) l.atributo = 'valor'; else if (!ATRIB[l.atributo]) l.atributo = 'masa_g';
    const at = ATRIB[l.atributo];
    const esVol = !esPar && at?.vol;   // el volumen se escribe y se muestra en la unidad de pantalla
    const actual = esPar ? s.parametros[l.objetivo].valor : esVol ? UV.ver(nodo?.[l.atributo]) : nodo?.[l.atributo];
    const u = esPar ? s.parametros[l.objetivo].unidad : esVol ? UV.et : at.u;
    const v = num(l.valor);
    let res = '';
    if (!at?.texto && fin(v)) { const r = l.op === '+' ? actual + v : v; res = `→ <b class="text-slate-100">${fmtN(r)} ${esc(u)}</b>`; }
    const atrSel = esPar ? `<select disabled class="${inp}"><option>Valor</option></select>`
      : `<select ${fo('atributo')} class="${inp}">${Object.entries(ATRIB).map(([k, a]) => `<option value="${k}" ${k === l.atributo ? 'selected' : ''}>${a.et}${a.vol ? ' (' + UV.et + ')' : a.u ? ' (' + a.u + ')' : ''}</option>`).join('')}</select>`;
    const valor = at?.texto
      ? `<select ${fo('valor')} class="${inp} col-span-2">${Object.entries(ROLES).map(([r, t]) => `<option value="${r}" ${r === (l.valor ?? '') ? 'selected' : ''}>${r ? t : '— sin rol'}</option>`).join('')}</select>`
      : `<select ${fo('op')} class="${inp}"><option value="+" ${l.op === '+' ? 'selected' : ''}>Δ incremento</option><option value="=" ${l.op === '=' ? 'selected' : ''}>= nuevo valor</option></select>
         <input ${fo('valor')} value="${esc(l.valor)}" inputmode="decimal" placeholder="${l.op === '+' ? '±' : 'valor'}" class="${inp} text-right tabnum">`;
    return `<div class="border border-slate-800 rounded p-1.5 space-y-1">
      <div class="flex items-center gap-1"><span class="text-slate-300 font-bold w-12">MOD</span><select ${fo('objetivo')} class="${inp}">${this.catalogo(s, l.objetivo)}</select>${del}</div>
      <div class="grid grid-cols-3 gap-1 pl-12">${atrSel}${valor}</div>
      <div class="pl-12 text-[10px] text-slate-500">Actual: ${at?.texto ? esc(ROLES[actual] ?? actual) : `${fmtN(actual)} ${esc(u)}`} ${res}</div></div>`;
  }

  formADelta() {
    const f = this.form, E = [], s = Store.motor.state;
    if (!f.eco.trim()) E.push('Indica un identificador de ECO.');
    const d = { id: f.eco.trim(), titulo: f.titulo.trim() || f.eco.trim(), cambios: [] };
    f.lineas.forEach((l, i) => {
      const n = `Línea ${i + 1}`;
      if (l.k === 'BAJA') { if (!l.objetivo) E.push(`${n}: elige el componente.`); else d.cambios.push({ accion: 'BAJA', objetivo: l.objetivo }); return; }
      if (l.k === 'ALTA') {
        const id = l.id.trim();
        if (!ID_RE.test(id)) return E.push(`${n}: id del nuevo componente no válido.`);
        if (s.nodos[id]) return E.push(`${n}: ${id} ya existe.`);
        const nums = {}; for (const [k, def] of [['masa', null], ['vol', 0], ['x', null], ['y', 0], ['z', 0], ['potencia', 0], ['capacidad', 0]]) {
          const v = num(l[k]); if (v === null && def === null) E.push(`${n}: ${k} es obligatorio.`); else if (Number.isNaN(v)) E.push(`${n}: ${k} no numérico.`); nums[k] = v ?? def;
        }
        if (E.length) return;
        d.cambios.push({ accion: 'ALTA', objetivo: id, padre: l.padre, nombre: l.nombre.trim() || id });
        const set = (atributo, valor) => d.cambios.push({ accion: 'MOD', objetivo: id, atributo, op: '=', valor });
        set('masa_g', nums.masa); set('x_mm', nums.x); set('y_mm', nums.y); set('z_mm', nums.z);
        if (nums.vol) set('volumen_m3', UV.leer(nums.vol));
        if (l.elec) { set('elec', l.elec); set('potencia_w', nums.potencia); if (l.elec === 'BATERIA') set('capacidad_wh', nums.capacidad); }
        return;
      }
      if (!l.objetivo) return E.push(`${n}: elige un elemento.`);
      if (ATRIB[l.atributo]?.texto) return d.cambios.push({ accion: 'MOD', objetivo: l.objetivo, atributo: l.atributo, op: '=', valor: l.valor ?? '' });
      const v = num(l.valor);
      if (v === null || Number.isNaN(v)) return E.push(`${n}: valor numérico obligatorio.`);
      d.cambios.push({ accion: 'MOD', objetivo: l.objetivo, atributo: l.atributo, op: l.op, valor: ATRIB[l.atributo]?.vol && !s.parametros[l.objetivo] ? UV.leer(v) : v });
    });
    if (!E.length && !d.cambios.length) E.push('Añade al menos un cambio.');
    f.errores = E;
    return E.length ? null : d;
  }

  onInput(e) {
    const t = e.target;
    if (t.dataset.f) { this.form[t.dataset.f] = t.value; return; }
    if (t.dataset.l !== undefined && t.tagName === 'INPUT') {
      this.form.lineas[Number(t.dataset.l)][t.dataset.k] = t.value;
      if (t.dataset.k === 'valor') {   // refresca solo el texto "Actual → resultado"
        clearTimeout(this._t); this._t = setTimeout(() => this.render(), 350);
      }
    }
  }

  async onChange(e) {
    const t = e.target;
    if (t.dataset.archivo && t.files?.[0]) {
      const file = t.files[0]; t.value = '';
      const r = Variaciones.desdeCSV(await leerArchivoTexto(file), Store.motor.state);
      r.deltas.forEach(d => Store.cola.push({ uid: ++Store.uid, delta: d, estado: 'PENDIENTE', resultado: null }));
      this.msgVar = { errores: r.errores, avisos: r.avisos, info: `${file.name}: ${r.deltas.length} variación/es añadidas a la cola.` };
      Store.acumulado = null; Store.emit(); return;
    }
    if (t.dataset.l !== undefined && t.tagName === 'SELECT') {
      const l = this.form.lineas[Number(t.dataset.l)];
      l[t.dataset.k] = t.value;
      if (t.dataset.k === 'objetivo' && l.k === 'MOD') l.atributo = Store.motor.state.parametros[t.value] ? 'valor' : (ATRIB[l.atributo] ? l.atributo : 'masa_g');
      if (t.dataset.k === 'atributo') { l.valor = t.value === 'elec' ? '' : l.valor; l.op = t.value === 'elec' ? '=' : l.op; }
      Store.formResultado = null;
      this.render();
    }
  }

  onClick(e) {
    const b = e.target.closest('[data-accion]');
    if (!b || b.disabled) return;
    const item = () => Store.cola.find(i => i.uid === Number(b.dataset.uid));
    switch (b.dataset.accion) {
      case 'add-mod': this.form.lineas.push(lineaMod()); Store.formResultado = null; this.render(); break;
      case 'add-alta': this.form.lineas.push(lineaAlta()); Store.formResultado = null; this.render(); break;
      case 'add-baja': this.form.lineas.push({ k: 'BAJA', objetivo: '' }); Store.formResultado = null; this.render(); break;
      case 'quitar-linea': this.form.lineas.splice(Number(b.dataset.l), 1); if (!this.form.lineas.length) this.form.lineas.push(lineaMod()); Store.formResultado = null; this.render(); break;
      case 'limpiar': this.form = { eco: this.siguienteEco(), titulo: '', lineas: [lineaMod()], errores: [] }; Store.formResultado = null; this.render(); break;
      case 'form-valorar': { const d = this.formADelta(); Store.formResultado = d ? Store.valorar([d]) : null; this.render(); break; }
      case 'form-encolar': {
        const d = this.formADelta();
        if (!d) return this.render();
        if (Store.cola.some(i => i.delta.id === d.id && i.estado !== 'APLICADO')) { this.form.errores = [`Ya hay un ${d.id} sin aplicar en la cola.`]; return this.render(); }
        Store.formResultado = null;
        Store.encolar(d);
        this.form = { eco: this.siguienteEco(), titulo: '', lineas: [lineaMod()], errores: [] };
        this.render(); break;
      }
      case 'valorar': { const it = item(); if (!it) break; it.resultado = Store.valorar([it.delta]); if (['PENDIENTE', 'RECHAZADO'].includes(it.estado)) it.estado = 'VALORADO'; Store.emit(); break; }
      case 'solicitar': { const it = item(); if (!it) break; const m = b.parentElement.querySelector('[data-motivo-req]').value; b.disabled = true; this.errorReq = null; Store.solicitar(it, m).catch(x => { this.errorReq = [it.uid, 'No se envió: ' + x.message]; this.render(); }); break; }
      case 'aplicar': { const it = item(); if (it) Store.aplicar(it); break; }
      case 'informe': { const it = item(); if (it) { Store.emit('ver-eco', { id: it.delta.id }); Store.ir('informes'); } break; }
      case 'editar': {
        const it = item(); if (!it) break;
        this.form = { eco: it.delta.id, titulo: it.delta.titulo, errores: [], lineas: this.deltaALineas(it.delta) }; Store.cerrarSolicitudes(it).catch(() => { });
        Store.cola = Store.cola.filter(i => i !== it); Store.acumulado = null; Store.formResultado = null; Store.emit(); break;
      }
      case 'quitar': { const it = item(); if (it) Store.cerrarSolicitudes(it).catch(() => { }); } Store.cola = Store.cola.filter(i => i.uid !== Number(b.dataset.uid)); Store.acumulado = null; Store.emit(); break;
      case 'vaciar': Store.cola.filter(i => i.estado !== 'APLICADO').forEach(i => Store.cerrarSolicitudes(i).catch(() => { })); Store.cola = Store.cola.filter(i => i.estado === 'APLICADO'); Store.acumulado = null; Store.emit(); break;
      case 'valorar-acum': Store.acumulado = Store.valorar(Store.cola.filter(i => i.estado !== 'APLICADO').map(i => i.delta)); Store.emit(); break;
      case 'exp-var': descargar('variaciones.csv', Variaciones.aCSV(Store.cola.length ? Store.cola.map(i => i.delta) : DELTAS_DEMO)); break;
    }
  }

  /* Reconstruye las líneas del formulario a partir de un delta (agrupa ALTA + MOD). */
  deltaALineas(d) {
    const out = [], altas = {};
    for (const c of d.cambios) {
      if (c.accion === 'ALTA') { const l = { ...lineaAlta(), id: c.objetivo, nombre: c.nombre, padre: c.padre }; altas[c.objetivo] = l; out.push(l); }
      else if (c.accion === 'BAJA') out.push({ k: 'BAJA', objetivo: c.objetivo });
      else if (altas[c.objetivo]) {
        const l = altas[c.objetivo], map = { masa_g: 'masa', volumen_m3: 'vol', x_mm: 'x', y_mm: 'y', z_mm: 'z', potencia_w: 'potencia', capacidad_wh: 'capacidad', elec: 'elec' };
        if (map[c.atributo]) l[map[c.atributo]] = String(c.atributo === 'volumen_m3' ? UV.ver(c.valor) : c.valor);
      } else out.push({ k: 'MOD', objetivo: c.objetivo, atributo: c.atributo, op: c.op, valor: String(ATRIB[c.atributo]?.vol ? UV.ver(c.valor) : (c.valor ?? '')) });
    }
    return out.length ? out : [lineaMod()];
  }

  render() {
    const s = Store.motor.state, f = this.form, bloq = Store.motor.esc.bloqueado;
    const colE = { PENDIENTE: 'bg-slate-700 text-slate-200', VALORADO: 'bg-sky-900 text-sky-200', APLICADO: 'bg-emerald-900 text-emerald-300', RECHAZADO: 'bg-red-800 text-red-100', EN_ESPERA: 'bg-amber-800 text-amber-100', RECHAZADA_REQ: 'bg-red-800 text-red-100' };
    const etE = { EN_ESPERA: 'EN ESPERA DEL REQUISITO', RECHAZADA_REQ: 'RECHAZADA POR REQUISITOS' };
    const items = Store.cola.map(it => {
      const d = it.delta, ap = it.estado === 'APLICADO';
      return `<div class="border ${ap ? 'border-emerald-900 bg-emerald-950/20' : 'border-slate-800 bg-slate-950/50'} rounded p-2">
        <div class="flex items-start justify-between gap-2"><div><b class="text-slate-100">${esc(d.id)}</b> <span class="text-slate-400">${esc(d.titulo)}</span></div>
          <span class="px-1.5 rounded text-[10px] font-bold shrink-0 ${colE[it.estado]}">${etE[it.estado] || it.estado}</span></div>
        <div class="text-[11px] text-slate-400 mt-1">${d.cambios.map(c => `<div>· ${esc(describirCambio(c, s))}</div>`).join('')}</div>
        <div class="flex gap-1 mt-1.5">
          <button data-accion="valorar" data-uid="${it.uid}" ${ap ? 'disabled' : ''} class="${UI.btnAzul} !py-0.5">Valorar impacto</button>
          <button data-accion="aplicar" data-uid="${it.uid}" ${ap || (bloq && !it.resultado?.alivia) ? 'disabled' : ''} title="${bloq ? 'Autonomía L2 bloqueada: solo se aplica lo que reduzca un exceso (valóralo antes)' : ''}" class="${UI.btnVerde} !py-0.5">Aplicar</button>
          <button data-accion="editar" data-uid="${it.uid}" ${ap ? 'disabled' : ''} class="${UI.btn} !py-0.5">Editar</button>
          <button data-accion="informe" data-uid="${it.uid}" class="${UI.btn} !py-0.5" title="Informe imprimible para el foro de decisión">Informe</button>
          <button data-accion="quitar" data-uid="${it.uid}" ${ap ? 'disabled' : ''} class="${UI.btn} !py-0.5 ml-auto">✕</button></div>
        ${it.motivoReq && it.estado === 'RECHAZADA_REQ' ? `<div class="text-[11px] text-red-300 mt-1">Requisitos: ${esc(it.motivoReq)}</div>` : ''}
        ${it.resultado?.requisitos.length && it.estado !== 'EN_ESPERA' ? `<div class="mt-1">${Topes.htmlSolicitud(it.resultado.requisitos, 'solicitar', it.uid)}</div>` : ''}${this.errorReq?.[0] === it.uid ? UI.avisos([this.errorReq[1]]) : ''}
        ${htmlImpacto(it.resultado)}</div>`;
    }).join('');
    const pend = Store.cola.filter(i => i.estado !== 'APLICADO').length;
    pintar(this, `<div class="grid gap-3 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] items-start">
      <div class="space-y-3 lg:sticky lg:top-24">
        ${UI.card('Nueva variación de diseño (ECO)', '1 · definir', `<div class="space-y-2">
          <div class="grid grid-cols-[110px_1fr] gap-1"><input data-f="eco" data-foco="f-eco" value="${esc(f.eco)}" placeholder="ECO id" class="${UI.inp}">
            <input data-f="titulo" data-foco="f-titulo" value="${esc(f.titulo)}" placeholder="Título del cambio" class="${UI.inp}"></div>
          ${f.lineas.map((l, i) => this.htmlLinea(l, i, s)).join('')}
          <div class="flex flex-wrap gap-1"><button data-accion="add-mod" class="${UI.btn}">＋ Modificar</button><button data-accion="add-alta" class="${UI.btn}">＋ Alta componente</button>
            <button data-accion="add-baja" class="${UI.btn}">＋ Baja componente</button><button data-accion="limpiar" class="${UI.btn} ml-auto">Limpiar</button></div>
          ${UI.avisos(f.errores)}
          <div class="grid grid-cols-2 gap-1"><button data-accion="form-valorar" class="${UI.btnAzul} !py-1.5">2 · Valorar impacto</button>
            <button data-accion="form-encolar" class="${UI.btnVerde} !py-1.5">Añadir a la cola</button></div>
          ${htmlImpacto(Store.formResultado)}
          <p class="text-[10px] text-slate-500">Atajo: «Proponer cambio» en Configuración o Eléctrico rellena este formulario.</p></div>`)}
        ${UI.card('Importar / exportar', 'CSV', `<div class="grid grid-cols-2 gap-2">
          <label class="${UI.btnAzul} text-center cursor-pointer">Importar CSV de variaciones<input type="file" accept=".csv,text/csv" data-archivo="var" class="hidden"></label>
          <button data-accion="exp-var" class="${UI.btn}">Exportar cola / plantilla</button></div>
          <div class="mt-2">${UI.avisos(this.msgVar.errores, this.msgVar.avisos, this.msgVar.info)}</div>`)}
      </div>
      <div class="space-y-3">
        ${bloq ? `<div class="px-2 py-1.5 rounded border border-red-700 bg-red-950 text-red-300 text-[11px]">AUTONOMÍA L2 BLOQUEADA (escalado a ${Store.motor.esc.nivel} · ${NIVELES[Store.motor.esc.nivel].ambito}): puedes valorar variaciones, pero aplicarlas requiere la disposición de la revisión (pestaña Resumen).</div>` : ''}
        ${UI.card('Cola de variaciones', '3 · aplicar', `<div class="space-y-2">
          <div class="flex justify-between items-center text-[10px] uppercase tracking-wider text-slate-500"><span>${Store.cola.length} variación/es · ${pend} sin aplicar</span>
            <button data-accion="vaciar" ${pend ? '' : 'disabled'} class="normal-case tracking-normal text-slate-400 hover:text-red-300 disabled:opacity-40">Vaciar no aplicadas</button></div>
          ${pend > 1 ? `<div class="border border-slate-700 rounded p-2"><button data-accion="valorar-acum" class="w-full ${UI.btnAzul}">Valorar impacto acumulado (${pend} sin aplicar, en orden)</button>${htmlImpacto(Store.acumulado)}</div>` : ''}
          ${items || '<div class="text-slate-500 text-[11px]">Sin variaciones. Crea una con el formulario o importa un CSV.</div>'}</div>`)}
      </div></div>`);
  }
}

