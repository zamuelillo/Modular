/* ===== <vista-electrica> =============================================== */
class VistaElectrica extends Vista {
  iniciar() { this.addEventListener('click', e => { const b = e.target.closest('[data-accion="proponer"]'); if (b) Store.proponer(b.dataset.id, b.dataset.atributo); }); }
  render() {
    const mo = Store.motor, m = mo.state, A = M.agregados(m), e = M.elec(m, A), eb = M.elec(mo.base, M.agregados(mo.base));
    const col = coloresSistemas(m);
    const dif = (a, b, u, d = 0) => fin(b) && Math.abs(a - b) > 1e-9 ? `<span class="text-amber-300 text-[10px]"> (${fmtS(a - b, d)}${u})</span>` : '';
    const fuentes = M.componentes(m).filter(c => c.elec === 'BATERIA' || c.elec === 'GENERADOR');
    const cargas = M.componentes(m).filter(c => c.elec === 'CARGA');
    const bn = id => mo.base.nodos[id];
    const filaC = c => {
      const b = bn(c.id), dw = b ? (b.elec === c.elec ? c.potencia_w - b.potencia_w : c.potencia_w) : c.potencia_w;
      return `<tr class="border-t border-slate-800"><td style="padding-left:20px">${esc(c.nombre)} <span class="text-slate-500 text-[10px]">${esc(c.id)}</span>${b ? '' : ' <span class="px-1 rounded bg-sky-800 text-sky-100 text-[9px]">NUEVO</span>'}</td>
        <td class="text-right tabnum">${fmt(c.potencia_w)}</td><td class="text-right tabnum ${dw ? 'text-amber-300' : 'text-slate-600'}">${dw ? fmtS(dw) : '—'}</td>
        <td class="text-right tabnum text-slate-400">${e.dem > 0 ? fmt(100 * c.potencia_w / e.dem, 1) + ' %' : '—'}</td>
        <td class="text-right"><button data-accion="proponer" data-id="${esc(c.id)}" data-atributo="potencia_w" class="${UI.btnAzul} !py-0">Proponer</button></td></tr>`;
    };
    const porSistema = M.sistemas(m).map(s => {
      const cs = cargas.filter(c => M.sistemaDe(m, c.id) === s.id);
      if (!cs.length) return '';
      const sub = cs.reduce((a, c) => a + c.potencia_w, 0);
      return `<tr class="border-t border-slate-700 bg-slate-900"><td><span class="inline-block w-2 h-2 rounded-full mr-1" style="background:${col[s.id]}"></span><b>${esc(s.nombre)}</b></td>
        <td class="text-right tabnum font-bold">${fmt(sub)}</td><td></td>
        <td><div class="h-2 bg-slate-800 rounded-sm"><div class="h-2 rounded-sm" style="width:${e.dem > 0 ? 100 * sub / e.dem : 0}%;background:${col[s.id]}"></div></div></td><td></td></tr>${cs.map(filaC).join('')}`;
    }).join('');
    const tarjeta = (lab, v, sub, rojo, amb) => `<div class="border ${rojo ? 'border-red-700 bg-red-950/40' : amb ? 'border-amber-700 bg-amber-950/30' : 'border-slate-800 bg-slate-900/60'} rounded px-2 py-1.5">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">${lab}</div><div class="text-base font-bold tabnum ${rojo ? 'text-red-300' : amb ? 'text-amber-200' : 'text-slate-100'}">${v}</div>
      <div class="text-[10px] text-slate-500 tabnum">${sub}</div></div>`;
    const bajoP = e.margenP < e.min, bajoE = e.margenE < e.min;
    pintar(this, `<div class="space-y-3">
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        ${tarjeta('Demanda (cargas)', fmt(e.dem) + ' W', 'base ' + fmt(eb.dem) + ' W' + dif(e.dem, eb.dem, ' W'))}
        ${tarjeta('Potencia disponible', fmt(e.disp) + ' W', `gen. ${fmt(e.gen)} W + bat. ${fmt(e.bat)} W`)}
        ${tarjeta('Margen de potencia', fmtS(e.margenP, 0) + ' %', `mínimo ${fmt(e.min)} %`, e.deficitP, bajoP)}
        ${tarjeta('Energía requerida', fmt(e.eReq, 1) + ' Wh', `demanda neta ${fmt(e.neta)} W × ${fmt(m.aeronave.autonomia_min)} min`)}
        ${tarjeta('Margen de energía', fmtS(e.margenE, 0) + ' %', `batería ${fmt(e.cap, 1)} Wh · mín ${fmt(e.min)} %`, e.deficitE, bajoE)}
        ${tarjeta('Autonomía de batería', fin(e.autonomia) ? fmt(e.autonomia, 0) + ' min' : '∞', `requerida ${fmt(m.aeronave.autonomia_min)} min`, e.autonomia < m.aeronave.autonomia_min)}
      </div>
      <div class="text-[11px] text-slate-500">Potencia disponible = Σ generadores + Σ descarga máxima de baterías. Energía: las baterías cubren la demanda que no cubren los generadores durante la autonomía requerida.
        Disparadores: margen &lt; mínimo → <b class="text-amber-300">T4</b> (escala a L1 · sistema) · demanda o energía no cubiertas → <b class="text-red-300">T5</b> (escala a L0 · aeronave).</div>
      <div class="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        ${UI.card('Fuentes de energía', `${fuentes.length}`, `<div class="overflow-x-auto"><table class="tabla w-full">
          <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Componente</th><th>Tipo</th><th class="text-right">Potencia W</th><th class="text-right">Capacidad Wh</th><th></th></tr></thead><tbody>
          ${fuentes.map(c => { const b = bn(c.id); const dd = b && (b.potencia_w !== c.potencia_w || b.capacidad_wh !== c.capacidad_wh || b.elec !== c.elec);
            return `<tr class="border-t border-slate-800 ${dd ? 'text-amber-300' : ''}"><td>${esc(c.nombre)} <span class="text-slate-500 text-[10px]">${esc(c.id)}</span></td>
              <td>${c.elec === 'BATERIA' ? '▮ Batería' : '⚡ Generador'}</td><td class="text-right tabnum">${fmt(c.potencia_w)}</td>
              <td class="text-right tabnum">${c.elec === 'BATERIA' ? fmt(c.capacidad_wh, 1) : '—'}</td>
              <td class="text-right"><button data-accion="proponer" data-id="${esc(c.id)}" data-atributo="${c.elec === 'BATERIA' ? 'capacidad_wh' : 'potencia_w'}" class="${UI.btnAzul} !py-0">Proponer</button></td></tr>`; }).join('')
            || '<tr><td colspan="5" class="text-red-300">No hay fuentes definidas.</td></tr>'}
          <tr class="border-t border-slate-600 font-bold"><td colspan="2">Total</td><td class="text-right tabnum">${fmt(e.disp)}</td><td class="text-right tabnum">${fmt(e.cap, 1)}</td><td></td></tr></tbody></table></div>`)}
        ${UI.card('Cargas por sistema', `${cargas.length} consumidores`, `<div class="overflow-x-auto"><table class="tabla w-full">
          <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Sistema / componente</th><th class="text-right">W</th><th class="text-right">Δ base</th><th class="text-right w-28">% demanda</th><th></th></tr></thead>
          <tbody>${porSistema || '<tr><td colspan="5" class="text-slate-500">Sin cargas definidas.</td></tr>'}
          <tr class="border-t border-slate-600 font-bold"><td>Total demanda</td><td class="text-right tabnum">${fmt(e.dem)}</td><td class="text-right tabnum text-amber-300">${Math.abs(e.dem - eb.dem) > 1e-9 ? fmtS(e.dem - eb.dem) : ''}</td><td></td><td></td></tr></tbody></table></div>`)}
      </div></div>`);
  }
}

/* ===== <vista-vv> ====================================================== */
class VistaVV extends Vista {
  iniciar() {
    this.editor = null; this.filtro = 'TODAS'; this.confirmar = null; this.errores = [];
    this.addEventListener('click', e => this.onClick(e));
    this.addEventListener('input', e => this.onInput(e));
    this.addEventListener('change', e => this.onInput(e));
  }
  nueva() {
    const ids = Store.motor.state.pruebas.map(t => t.id);
    let i = ids.length + 1, id; do { id = 'VV-' + String(i++).padStart(2, '0'); } while (ids.includes(id));
    return { id, nombre: '', metodo: 'E', requisito: '', estado: 'PENDIENTE', dependencias: [], parametros: [], sensibilidad: [...TODAS_SENS] };
  }
  onInput(e) {
    const t = e.target;
    if (t.id === 'filtro-vv') { this.filtro = t.value; return this.render(); }
    if (!this.editor) return;
    const d = this.editor.def;
    if (t.dataset.ed) d[t.dataset.ed] = t.value;
    else if (t.dataset.lista && e.type === 'change') {
      const l = d[t.dataset.lista];
      const i = l.indexOf(t.value);
      if (t.checked && i < 0) l.push(t.value); else if (!t.checked && i >= 0) l.splice(i, 1);
      this.render();
    }
  }
  onClick(e) {
    const b = e.target.closest('[data-accion]');
    if (!b || b.disabled) return;
    const id = b.dataset.id, mo = Store.motor;
    switch (b.dataset.accion) {
      case 'nueva': this.editor = { orig: null, def: this.nueva() }; this.errores = []; this.render(); break;
      case 'editar': { const t = mo.state.pruebas.find(x => x.id === id); this.editor = { orig: id, def: clone({ ...t, estado: t.estado }) }; this.errores = []; this.render(); window.scrollTo({ top: 0 }); break; }
      case 'duplicar': { const t = mo.state.pruebas.find(x => x.id === id); const n = this.nueva(); this.editor = { orig: null, def: { ...clone(t), id: n.id, nombre: t.nombre + ' (copia)', estado: 'PENDIENTE' } }; this.errores = []; this.render(); break; }
      case 'cancelar': this.editor = null; this.render(); break;
      case 'guardar': {
        const d = this.editor.def, E = [];
        d.id = d.id.trim(); d.nombre = d.nombre.trim();
        if (!ID_RE.test(d.id)) E.push('Id no válido (letras, números, _ - .).');
        if (mo.state.pruebas.some(t => t.id === d.id && t.id !== this.editor.orig)) E.push(`Ya existe una prueba ${d.id}.`);
        if (!d.nombre) E.push('El nombre es obligatorio.');
        if (!d.sensibilidad.length) E.push('Marca al menos una sensibilidad.');
        if (!d.dependencias.length && !d.parametros.length) E.push('Selecciona al menos un elemento o parámetro del que dependa la prueba.');
        this.errores = E;
        if (E.length) return this.render();
        const orig = this.editor.orig; this.editor = null;
        Store.mutar(m => m.guardarPrueba(clone(d), orig)); break;
      }
      case 'superada': Store.mutar(m => m.marcarPrueba(id, 'VALIDA')); break;
      case 'pendiente': Store.mutar(m => m.marcarPrueba(id, 'PENDIENTE')); break;
      case 'eliminar':
        if (this.confirmar !== id) { this.confirmar = id; return this.render(); }
        this.confirmar = null; Store.mutar(m => m.eliminarPrueba(id)); break;
      case 'todo-dep': this.editor.def.dependencias = [RAIZ]; this.render(); break;
      case 'nada-dep': this.editor.def.dependencias = []; this.editor.def.parametros = []; this.render(); break;
    }
  }

  htmlEditor(m) {
    const d = this.editor.def;
    const chk = (lista, v, et, sub = '', prof = 0) => `<label class="flex items-center gap-1.5 py-0.5 hover:bg-slate-800/50 cursor-pointer" style="padding-left:${prof * 14}px">
      <input type="checkbox" data-lista="${lista}" value="${esc(v)}" ${d[lista].includes(v) ? 'checked' : ''} class="accent-sky-500">
      <span>${et}</span><span class="text-slate-500 text-[10px]">${sub}</span></label>`;
    const arbol = [chk('dependencias', RAIZ, '✈ <b>Aeronave completa</b>', 'cualquier cambio')];
    M.recorrer(m, (n, p) => arbol.push(chk('dependencias', n.id, `${n.tipo === 'SISTEMA' ? '<b>' + esc(n.nombre) + '</b>' : esc(n.nombre)}`, n.id, p + 1)));
    const params = Object.entries(m.parametros).map(([id, p]) => chk('parametros', id, esc(id), `${fmtN(p.valor)} ${esc(p.unidad)} · ${esc(M.nombre(m, p.nodo))}`)).join('');
    return UI.card(this.editor.orig ? `Editar prueba ${esc(this.editor.orig)}` : 'Nueva prueba V&amp;V', '', `
      <div class="grid gap-3 lg:grid-cols-2">
        <div class="space-y-2">
          <div class="grid grid-cols-[90px_1fr] gap-x-2 gap-y-1.5 items-center">
            <label class="text-slate-400">Id</label><input data-ed="id" data-foco="ed-id" value="${esc(d.id)}" class="${UI.inp}">
            <label class="text-slate-400">Nombre</label><input data-ed="nombre" data-foco="ed-nombre" value="${esc(d.nombre)}" placeholder="p. ej. Ensayo de caída de tren" class="${UI.inp}">
            <label class="text-slate-400">Método</label><select data-ed="metodo" class="${UI.inp}">${Object.entries(METODOS).map(([k, v]) => `<option value="${k}" ${k === d.metodo ? 'selected' : ''}>${k} · ${v}</option>`).join('')}</select>
            <label class="text-slate-400">Requisito</label><input data-ed="requisito" data-foco="ed-req" value="${esc(d.requisito)}" placeholder="REQ-… (opcional)" class="${UI.inp}">
            <label class="text-slate-400">Estado</label><select data-ed="estado" class="${UI.inp}">${Object.entries(ESTADOS_VV).map(([k, v]) => `<option value="${k}" ${k === d.estado ? 'selected' : ''}>${v}</option>`).join('')}</select>
          </div>
          <div><div class="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Sensible a cambios de…</div>
            <div class="flex flex-wrap gap-3">${Object.entries(SENS).map(([k, v]) => `<label class="flex items-center gap-1"><input type="checkbox" data-lista="sensibilidad" value="${k}" ${d.sensibilidad.includes(k) ? 'checked' : ''} class="accent-sky-500">${v}</label>`).join('')}</div>
            <p class="text-[10px] text-slate-500 mt-1">La prueba se invalida cuando cambia un elemento seleccionado (o algo dentro de él) en una de estas categorías, o cuando cambia un parámetro CAD seleccionado.</p></div>
          ${params ? `<div><div class="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Parámetros CAD (siempre invalidan)</div>${params}</div>` : ''}
          ${UI.avisos(this.errores)}
          <div class="flex gap-2"><button data-accion="guardar" class="${UI.btnVerde}">Guardar prueba</button><button data-accion="cancelar" class="${UI.btn}">Cancelar</button></div>
        </div>
        <div><div class="flex items-center justify-between mb-1"><span class="text-[10px] uppercase tracking-wider text-slate-500">Depende de (marcar un sistema cubre toda su rama)</span>
            <span class="flex gap-1"><button data-accion="todo-dep" class="${UI.btn} !py-0">Aeronave</button><button data-accion="nada-dep" class="${UI.btn} !py-0">Ninguno</button></span></div>
          <div class="max-h-96 overflow-y-auto border border-slate-800 rounded p-1">${arbol.join('')}</div></div>
      </div>`, 'border-sky-800');
  }

  render() {
    const mo = Store.motor, m = mo.state;
    const lista = m.pruebas.filter(t => this.filtro === 'TODAS' || t.estado === this.filtro);
    const sc = M.sinCobertura(m);
    const filas = lista.map(t => {
      const deps = t.dependencias.map(d => `<span class="px-1 rounded bg-slate-800 ${d !== RAIZ && !m.nodos[d] ? 'text-red-300 line-through' : ''}" title="${esc(M.nombre(m, d))}">${d === RAIZ ? '✈ Aeronave' : esc(d)}</span>`)
        .concat(t.parametros.map(p => `<span class="px-1 rounded bg-indigo-950 text-indigo-200">${esc(p)}</span>`)).join(' ');
      const conf = this.confirmar === t.id;
      return `<tr class="border-t border-slate-800 align-top">
        <td class="text-slate-400">${esc(t.id)}</td>
        <td class="!whitespace-normal min-w-[220px]"><div class="text-slate-200">${esc(t.nombre)}</div>${t.requisito ? `<div class="text-[10px] text-slate-500">${esc(t.requisito)}</div>` : ''}
          ${t.estado === 'INVALIDADA' ? `<div class="text-[10px] text-red-300">${esc(t.eco)}: ${esc(t.motivo)}</div>` : ''}
          ${t.estado === 'PENDIENTE' && t.afectada ? `<div class="text-[10px] text-amber-300">Afectada por ${esc(t.afectada)} antes de ejecutarse</div>` : ''}</td>
        <td title="${METODOS[t.metodo] ?? ''}">${esc(t.metodo)}</td>
        <td class="!whitespace-normal min-w-[180px]">${deps}</td>
        <td>${t.sensibilidad.map(s => `<span class="px-1 rounded bg-slate-800 text-slate-300" title="${SENS[s] ?? s}">${(SENS[s] ?? s)[0]}</span>`).join(' ')}</td>
        <td>${UI.estadoVV(t.estado)}</td>
        <td class="text-right"><span class="inline-flex gap-1">
          ${t.estado !== 'VALIDA' ? `<button data-accion="superada" data-id="${esc(t.id)}" class="${UI.btnVerde} !py-0" title="Prueba ejecutada/re-ejecutada con resultado aceptado">✔ Superada</button>` : `<button data-accion="pendiente" data-id="${esc(t.id)}" class="${UI.btn} !py-0">⧗ Pendiente</button>`}
          <button data-accion="editar" data-id="${esc(t.id)}" class="${UI.btn} !py-0">Editar</button>
          <button data-accion="duplicar" data-id="${esc(t.id)}" class="${UI.btn} !py-0" title="Duplicar">⧉</button>
          <button data-accion="eliminar" data-id="${esc(t.id)}" class="${conf ? 'px-2 rounded bg-red-700 text-white' : UI.btnRojo + ' !py-0'}">${conf ? '¿Eliminar?' : '✕'}</button></span></td></tr>`;
    }).join('');
    const k = M.metricas(m).vv;
    pintar(this, `<div class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <button data-accion="nueva" class="${UI.btnVerde}">＋ Nueva prueba</button>
        <select id="filtro-vv" class="${UI.inp} !w-40">${['TODAS', ...Object.keys(ESTADOS_VV)].map(f => `<option value="${f}" ${f === this.filtro ? 'selected' : ''}>${f === 'TODAS' ? 'Todas' : ESTADOS_VV[f]}</option>`).join('')}</select>
        <span class="text-slate-400 tabnum">${k.valida} válidas · <span class="${k.invalidada ? 'text-red-300' : ''}">${k.invalidada} invalidadas</span> · ${k.pendiente} pendientes</span>
      </div>
      ${this.editor ? this.htmlEditor(m) : ''}
      ${UI.card('Plan de verificación y validación', `${m.pruebas.length} pruebas`, `<div class="overflow-x-auto"><table class="tabla w-full">
        <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Id</th><th>Prueba / requisito</th><th>Mét.</th><th>Depende de</th><th>Sens.</th><th>Estado</th><th></th></tr></thead>
        <tbody>${filas || '<tr><td colspan="7" class="text-slate-500">Sin pruebas para este filtro.</td></tr>'}</tbody></table></div>
        <div class="text-[10px] text-slate-500 mt-2">Métodos: E ensayo · A análisis · I inspección · D demostración. Sensibilidad: M masa · P posición · E eléctrico · G geometría.</div>
        ${sc.length ? `<div class="mt-2 text-[11px] text-amber-300">Sin cobertura V&amp;V (${sc.length}): ${sc.map(c => esc(c.id)).join(', ')}</div>` : '<div class="mt-2 text-[11px] text-emerald-300">Todos los componentes están cubiertos por al menos una prueba.</div>'}`)}
    </div>`);
  }
}

