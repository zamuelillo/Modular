/* ===== <barra-estado> ================================================== */
class BarraEstado extends Vista {
  iniciar() {
    this.addEventListener('click', e => {
      if (e.target.closest('[data-sync]')) { Sync.accionChip(); return; }
      const u = e.target.closest('[data-uv]'); if (u) { UV.poner(u.dataset.uv); Store.emit(); return; }
      const b = e.target.closest('[data-ir]'); if (b) Store.ir(b.dataset.ir);
    });
    DB.ev.addEventListener('estado', () => this.programar());
    Store.on('proyecto', () => this.programar());
    Sync.ev.addEventListener('estado', () => this.programar());
    this.addEventListener('change', e => {
      if (e.target.id !== 'persona-activa') return;
      Store.proyecto.activa = e.target.value || null; DB.guardar('proyecto', Store.proyecto); Store.emit('proyecto');
    });
  }
  chipPersona() {
    const P = Store.proyecto;
    if (typeof window !== 'undefined' && window.VERTICE_CFG) { const yo = P.equipo.find(p => p.id === P.activa); return `<span class="text-[11px] text-slate-400" title="Firma lo que se registra: el usuario con el que has entrado en Modular">👤 ${esc(yo ? yo.nombre : 'sin rol en Configuración')}</span>`; }
    if (!P.equipo.length) return `<button data-ir="informes" class="px-2 py-0.5 rounded border border-slate-700 text-[11px] text-slate-400 hover:text-slate-200" title="Define el equipo para firmar lo que se registra">👤 sin equipo</button>`;
    return `<label class="flex items-center gap-1 text-[11px] text-slate-400"><span title="Persona que firma lo que se registra">👤</span>
      <select id="persona-activa" data-foco="persona-activa" class="bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-slate-200 text-[11px]"><option value="">sin asignar</option>
      ${P.equipo.map(p => `<option value="${esc(p.id)}" ${p.id === P.activa ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></label>`;
  }
  chipSync() {
    if (typeof window !== 'undefined' && window.VERTICE_CFG) return '';   // en Modular la carpeta del proyecto ya es la compartida
    const k = Sync.ocupado ? 'ocupado' : Sync.estado, [t0, cls] = ETIQUETA_SYNC[k] || ETIQUETA_SYNC.error;
    const t = k === 'sincronizado' ? `${t0} · rev ${Sync.sync?.base}` : k === 'remoto-nuevo' ? `${t0} · rev ${Sync.remotoRev}` : t0;
    const acc = { local: 'Publicar este proyecto en la carpeta compartida', pendiente: 'Publicar tus cambios', 'remoto-nuevo': 'Traer la revisión nueva', sincronizado: 'Comprobar la carpeta', 'sin-conexion': 'Reconectar la carpeta', conflicto: 'Resolver el conflicto', 'sin-carpeta': 'Elegir la carpeta compartida', error: 'Ver el error' }[k] || '';
    return `<button data-sync title="${esc(acc + (Sync.msg ? ' · ' + Sync.msg : ''))}" class="px-2 py-0.5 rounded border text-[11px] ${cls}">${esc(t)}</button>`;
  }
  chipBD() {
    const t = DB.ultimo ? DB.ultimo.toLocaleTimeString('es-ES', { hour12: false }) : '—';
    const [txt, cls, tit] = DB.estado === 'error' ? ['⚠ Error al guardar', 'border-red-600 bg-red-950 text-red-200', DB.error]
      : DB.ajena ? ['⚠ Otra pestaña guardó cambios', 'border-amber-600 bg-amber-950 text-amber-200', 'Recarga para ver sus datos; si guardas aquí, sobrescribirás los suyos']
      : DB.modo !== 'idb' ? [`⚠ Guardado en ${DB.modo}`, 'border-amber-600 bg-amber-950 text-amber-200', DB.aviso]
      : DB.estado === 'guardando' ? ['⟳ Guardando…', 'border-slate-700 text-slate-300', '']
      : [`💾 Guardado ${t}`, 'border-emerald-800 text-emerald-300', `IndexedDB «${DB.nombre}» · ${DB.escrituras} escrituras en esta sesión`];
    return `<button data-ir="datos" title="${esc(tit)}" class="ml-auto px-2 py-0.5 rounded border text-[11px] tabnum ${cls}">${txt}</button>`;
  }
  render() {
    const mo = Store.motor, k = M.metricas(mo.state), e = k.elec, esc_ = mo.esc;
    const pend = Store.cola.filter(i => i.estado !== 'APLICADO').length;
    const chip = (ir, lab, val, rojo, amb) => `<button data-ir="${ir}" class="flex items-baseline gap-1 px-2 py-0.5 rounded border ${rojo ? 'border-red-700 bg-red-950/60 text-red-200' : amb ? 'border-amber-700 bg-amber-950/40 text-amber-200' : 'border-slate-800 text-slate-300'} hover:border-slate-500">
      <span class="text-[10px] uppercase text-slate-500">${lab}</span><span class="tabnum font-bold">${val}</span></button>`;
    const fueraY = k.latTol > 0 && Math.abs(k.y) > k.latTol;
    pintar(this, `<div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 border-b ${esc_.bloqueado ? 'bg-red-950 border-red-700' : 'bg-slate-950 border-slate-800'}">
      ${typeof window !== 'undefined' && window.VERTICE_CFG ? '' : `<button data-ir="proyectos" data-proyecto-activo title="Proyecto abierto · pulsa para cambiar de proyecto" class="px-2 py-0.5 rounded border border-sky-800 bg-sky-950/40 text-sky-200 text-[11px] hover:border-sky-500">📁 ${esc(DB.proyectoActivo()?.nombre || 'Proyecto')}</button>`}
      <div class="mr-2"><div class="text-[9px] uppercase tracking-[0.2em] text-slate-500">${esc(mo.state.aeronave.programa)}</div>
        <div class="text-sm font-bold text-slate-100 leading-tight">ÁRBITRO DE ARQUITECTURA DINÁMICA</div></div>
      <button data-ir="resumen" class="flex items-center gap-1">${UI.nivel(esc_.bloqueado ? esc_.nivel : esc_.nivelActual)}${esc_.bloqueado ? `<span class="text-red-300 font-bold text-[11px]">ESCALADO A ${NIVELES[esc_.nivel].ambito.toUpperCase()} · L2 BLOQUEADO</span>` : esc_.nivelActual === 'L1' ? '<span class="text-amber-300 text-[11px]">Trading entre sistemas</span>' : '<span class="text-emerald-300 text-[11px]">Autonomía</span>'}</button>
      ${chip('config', 'Masa', `${fmt(k.masa)} / ${fmt(k.mtow)} g`, k.masa > k.mtow, k.deficit > 0)}
      ${chip('config', 'CdG X', `${fmt(k.cdg, 2)} % (${fmtS(k.desv, 2)})`, Math.abs(k.desv) > k.tol)}
      ${chip('config', 'CdG Y', `${fmtS(k.y, 1)} mm`, fueraY)}
      ${chip('config', 'Volumen', k.volMax > 0 ? `${fmt(UV.ver(k.vol), UV.d)} / ${UV.f(k.volMax)}` : UV.f(k.vol), k.volMax > 0 && k.vol > k.volMax + 1e-12, k.deficitVol > 0)}
      <span class="inline-flex rounded border border-slate-700 overflow-hidden text-[10px]" title="Unidad de volumen en pantalla (los datos se guardan en m³)">${[['m3', 'm³'], ['L', 'L']].map(([u, t]) => `<button data-uv="${u}" class="px-1.5 py-0.5 ${UV.u === u ? 'bg-slate-700 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}">${t}</button>`).join('')}</span>
      ${chip('elec', 'Eléctrico', `P ${fmtS(e.margenP, 0)} % · E ${fmtS(e.margenE, 0)} %`, e.deficit, e.insuficiente)}
      ${EN_MODULAR ? (c => chip('vv', 'V&amp;V', `${c.ok}✓ ${c.sosp}↻ ${c.fallo}✗`, c.sosp + c.fallo > 0))(VVM.cuenta()) : chip('vv', 'V&amp;V', `${k.vv.valida}✓ ${k.vv.invalidada}✗ ${k.vv.pendiente}⧗`, k.vv.invalidada > 0)}
      ${(() => { const al = Arbol.alcance(); return al.parcial ? chip('config', 'Alcance', `⚠ PARCIAL · ${al.pendientes.length} sin resolver`, false, true) : ''; })()}
      ${chip('var', 'Cola', `${pend} sin aplicar`, false, false)}
      ${this.chipPersona()}${this.chipSync()}${this.chipBD()}
    </div>`);
  }
}

/* ===== <dashboard-arbitro> (Resumen) ================================== */
class DashboardArbitro extends Vista {
  iniciar() {
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-accion],[data-ir]');
      if (!b || b.disabled) return;
      if (b.dataset.ir) return Store.ir(b.dataset.ir);
      const { accion, donante, receptor } = b.dataset, mag = b.dataset.mag || 'masa';
      switch (accion) {
        case 'ceder': {
          const inp = this.querySelector(`input[data-ced="${CSS.escape(mag + '|' + donante + '|' + receptor)}"]`);
          const v = Math.max(0, num(inp?.value) || 0);
          Store.mutar(m => m.ceder(donante, receptor, mag === 'vol' ? UV.leer(v) : v, mag)); break;
        }
        case 'auto': Store.mutar(m => m.autoTrading(mag)); break;
        case 'cerrar-trading': Store.mutar(m => m.cerrarTrading(mag)); break;
        case 'reabrir': Store.mutar(m => m.reabrirTrading()); break;
        case 'revertir': Store.revertir(); break;
        case 'solicitar-exceso': {
          const motivo = this.querySelector('[data-motivo-req]').value.trim(); if (!motivo) return void (Store.motor.registrar('SYS', 'Escribe el motivo del cambio para solicitarlo.', 'warn'), Store.emit());
          b.disabled = true;
          Topes.cfg.solicitar(Topes.excesos().filter(x => !Topes.cfg.pedido?.(x)).map(x => ({ motivo, id: x.id, ref: x.ref, codigo: x.codigo, magnitud: x.magnitud, actual: x.limite, necesario: x.necesario, origen: x.origen })))
            .then(() => Registro.anotar('SOLICITUD_REQ', `Exceso de la configuración actual, solicitado a Requisitos: ${motivo}`, {}), x => Store.motor.registrar('SYS', 'No se envió la solicitud: ' + x.message, 'err')).then(() => Store.emit());
          break;
        }
        case 'disposicion': {
          const r = this.querySelector('[data-disp-arq]')?.value, cambia = r ? r === 'si' : null, adr = cambia ? this.querySelector('[data-disp-adr]')?.value || null : null;
          this.avisoDisp = r === '' ? 'Di si la decisión cambia la arquitectura.' : cambia && !adr ? 'Si cambia la arquitectura, elige el ADR aceptado que lo decide.' : ''; if (this.avisoDisp) return this.render();
          Store.notaPendiente = this.querySelector('[data-disp-nota]')?.value.trim() || ''; Store.adrPendiente = adr;
          if (Store.mutar(m => m.disposicion({ cambiaArquitectura: cambia, adr }))) this.cambiaArq = this.adrArq = '';
          break;
        }
      }
    });
    this.addEventListener('change', e => {
      if (e.target.dataset.dispArq !== undefined) { this.cambiaArq = e.target.value; this.avisoDisp = ''; this.render(); }
      if (e.target.dataset.dispAdr !== undefined) this.adrArq = e.target.value;
    });
  }
  /* Con Arquitectura en el proyecto, el CCB dice si la decisión la cambia y qué ADR lo recoge. */
  htmlAdr() {
    const l = window.VERTICE_CFG?.adrs?.(); if (!l) return '';
    const op = (v, t, x) => `<option value="${esc(v)}" ${v === (x || '') ? 'selected' : ''}>${esc(t)}</option>`, sel = `class="${UI.inp} !w-auto !text-slate-200"`;
    return `<select data-disp-arq data-foco="disp-arq" aria-label="¿Cambia la arquitectura?" ${sel}>${op('', '¿Cambia la arquitectura?', this.cambiaArq)}${op('no', 'No cambia la arquitectura', this.cambiaArq)}${op('si', 'Sí, cambia la arquitectura', this.cambiaArq)}</select>
      ${this.cambiaArq === 'si' ? (l.length ? `<select data-disp-adr data-foco="disp-adr" aria-label="ADR aceptado" ${sel}>${op('', 'Elige el ADR aceptado…', this.adrArq)}${l.map(x => op(x.id, `${x.id} · ${x.titulo}`, this.adrArq)).join('')}</select>` : '<span class="text-amber-200">No hay ningún ADR aceptado: se decide antes en Arquitectura.</span>') : ''}
      ${this.avisoDisp ? `<span data-disp-aviso class="text-amber-200">${esc(this.avisoDisp)}</span>` : ''}`;
  }

  /* Escalera de niveles de decisión: resalta el nivel requerido. */
  htmlEscalera(mo) {
    const e = mo.esc, act = e.bloqueado ? e.nivel : e.nivelActual;
    return `<div class="flex flex-col gap-0.5 min-w-[230px]">${['L0', 'L1', 'L2'].map(n => {
      const on = n === act;
      const c = !on ? 'border-slate-700 text-slate-500' : n === 'L2' ? 'border-emerald-500 bg-emerald-950 text-emerald-200' : n === 'L1' ? 'border-amber-500 bg-amber-950 text-amber-200' : 'border-red-500 bg-red-950 text-red-200';
      return `<div class="flex items-center gap-2 px-2 py-0.5 rounded border ${c}" style="margin-left:${({ L0: 0, L1: 12, L2: 24 })[n]}px">
        <b>${n}</b><span>${NIVELES[n].ambito}</span>${on ? '<span class="ml-auto">◀</span>' : ''}</div>`;
    }).join('')}</div>`;
  }

  htmlBanner(mo) {
    const e = mo.esc, tr = mo.trading;
    if (!e.bloqueado) {
      const t = e.nivelActual === 'L1';
      return `<div class="rounded border px-3 py-2 flex flex-wrap gap-3 justify-between ${t ? 'border-amber-600 bg-amber-950/60 text-amber-200' : 'border-emerald-700 bg-emerald-950/50 text-emerald-200'}">
        <div><div class="font-bold text-sm">${t ? '▲ L1 · SISTEMA — TRADING DE MÁRGENES ENTRE SISTEMAS EN CURSO' : '● L2 · AUTONOMÍA DE INGENIERÍA (subsistema / componente)'}</div>
        <div class="text-[11px] opacity-80 mt-0.5">${t
          ? 'Un sistema supera su asignación. Los jefes de sistema deben cubrir el déficit cediendo margen; si el trading se cierra sin acuerdo, escala a L0 (aeronave).'
          : 'Los cambios se absorben dentro de los presupuestos de subsistema y sistema. Propón variaciones y valóralas antes de aplicarlas.'}</div>
        ${t ? e.activos.map(x => `<div class="text-[11px] mt-0.5">▸ ${glosTxt(esc(x))}</div>`).join('') : ''}</div>
        ${this.htmlEscalera(mo)}</div>`;
    }
    const titulo = `ESCALAMIENTO A ${e.nivel} · ${NIVELES[e.nivel].ambito.toUpperCase()} — ${NIVELES[e.nivel].foro.toUpperCase()}`;
    const tv = mo.tradingVol;
    const puedeReabrir = (tr.estado === 'FALLIDO' && tr.margen_g >= tr.deficit_g) || (tv.estado === 'FALLIDO' && tv.margen_m3 >= tv.deficit_m3);
    const libre = e.nivelActual === 'L2';
    const borde = e.nivel === 'L0' ? 'border-red-600 bg-red-950 text-red-100' : 'border-amber-500 bg-amber-950 text-amber-100';
    return `<div class="rounded border-2 ${borde} px-3 py-2">
      <div class="flex flex-wrap gap-3 justify-between">
        <div class="flex-1 min-w-[280px]">
          <div class="flex flex-wrap items-center gap-2"><div class="font-bold text-sm">⚠ ${titulo}</div>
            <span class="px-2 py-0.5 rounded bg-red-600 text-white font-bold">AUTONOMÍA L2 BLOQUEADA</span></div>
          <div class="mt-1 text-[11px]">
            <div class="uppercase text-[10px] tracking-wider mt-1 opacity-70">Disparadores activos</div>
            ${e.activos.length ? e.activos.map(x => `<div>▸ ${glosTxt(esc(x))}</div>`).join('') : '<div class="text-emerald-300">▸ Ninguno: condiciones normalizadas, pendiente de disposición.</div>'}
            <div class="uppercase text-[10px] tracking-wider mt-1 opacity-70">Registro de escalamiento</div>
            ${e.motivos.map(x => `<div class="opacity-70">· ${esc(x)}</div>`).join('')}
          </div>
        </div>
        ${this.htmlEscalera(mo)}
      </div>
      <div class="flex flex-wrap gap-2 mt-2">
        <button data-accion="revertir" ${mo.historial.length ? '' : 'disabled'} class="px-2 py-1 rounded border border-current hover:bg-black/30 disabled:opacity-40">↶ Revertir último ECO</button>
        <button data-accion="reabrir" ${puedeReabrir ? '' : 'disabled'} class="px-2 py-1 rounded border border-current hover:bg-black/30 disabled:opacity-40">Reabrir trading (${e.nivel})</button>
        <input data-disp-nota data-borrador data-foco="disp-nota" placeholder="Nota o referencia del acta (opcional)" class="${UI.inp} !w-64 !text-slate-200" aria-label="Nota de la disposición">
        ${this.htmlAdr()}<button data-accion="disposicion" ${libre ? '' : 'disabled'} title="${libre ? '' : 'Requiere que no quede ningún disparador activo'}" class="px-2 py-1 rounded border border-emerald-400 text-emerald-200 hover:bg-emerald-900 disabled:opacity-40">✔ Registrar disposición ${e.nivel} y restaurar autonomía L2</button>
      </div></div>`;
  }

  /* Panel de trading de un mercado: masa (g) o volumen (m³, mostrado en la unidad elegida). */
  htmlTrading(mo, mag = 'masa') {
    const V = mag === 'vol', tr = mo.trad(mag), et = V ? 'volumen' : 'masa';
    const f = x => V ? UV.f(x) : fmt(x, 1) + ' g', def = V ? tr.deficit_m3 : tr.deficit_g, mar = V ? tr.margen_m3 : tr.margen_g;
    if (tr.estado === 'INACTIVO') return '';
    if (tr.estado === 'RESUELTO')
      return UI.card(`[2] Trading de ${et}`, '<span class="text-emerald-400">RESUELTO</span>', `<div class="text-emerald-300">Déficit de ${et} cubierto por cesión de asignaciones entre sistemas.</div>`);
    const P = mo.presupuesto(mag);
    const bloques = P.filter(p => p.deficit > 0).map(R => {
      const don = P.filter(p => p.id !== R.id && p.margen > 0);
      return `<div class="border border-slate-800 rounded p-2">
        <div class="flex justify-between font-bold"><span>Receptor: ${esc(R.nombre)}</span><span class="text-red-300 tabnum">déficit ${f(R.deficit)}</span></div>
        ${don.length ? don.map(D => { const prop = Math.min(D.margen, R.deficit);
          return `<div class="flex flex-wrap items-center justify-between gap-2 py-1 border-t border-slate-800">
          <span>${esc(D.nombre)} <span class="text-slate-500 tabnum">margen ${f(D.margen)}</span></span>
          <span class="flex items-center gap-1"><input data-ced="${esc(mag + '|' + D.id + '|' + R.id)}" inputmode="decimal" value="${V ? UV.ver(prop) : Math.round(prop * 10) / 10}" class="w-24 ${UI.inp} text-right tabnum"><span class="text-slate-500">${V ? UV.et : 'g'}</span>
          <button data-accion="ceder" data-mag="${mag}" data-donante="${esc(D.id)}" data-receptor="${esc(R.id)}" ${tr.estado === 'ABIERTO' ? '' : 'disabled'} class="px-2 py-0.5 rounded border border-amber-600 text-amber-200 hover:bg-amber-950 disabled:opacity-40">Ceder →</button></span></div>`; }).join('')
          : '<div class="text-red-300 py-1">Sin sistemas donantes con margen.</div>'}</div>`;
    }).join('');
    const [t0, t1] = V ? ['T6', 'T7'] : ['T0', 'T1'];
    const nota = { ABIERTO: `<span class="text-amber-300">Foro L1 (sistemas) abierto. Si se cierra sin cubrir el déficit → ${t1} → escala a L0 (aeronave).</span>`,
      FALLIDO: `<span class="text-red-300">Trading cerrado sin acuerdo → ${t1} → decisión en L0 (aeronave).</span>`,
      IMPOSIBLE: `<span class="text-red-300">Margen donante insuficiente: no cabe en los presupuestos de sistema → ${t1} → L0 (aeronave).</span>` }[tr.estado];
    return UI.card(`[2] Mercado SWaP · Trading de ${et} entre sistemas (L1 · ${t0})`, `<span class="${tr.estado === 'ABIERTO' ? 'text-amber-400' : 'text-red-400'}">${tr.estado}</span>`, `
      <div class="space-y-2">${bloques}</div>
      <div class="flex flex-wrap items-center justify-between gap-2 mt-2"><div class="tabnum">Déficit ${f(def)} · margen donante ${f(mar)}</div>
        <div class="flex gap-2"><button data-accion="auto" data-mag="${mag}" ${tr.estado === 'ABIERTO' ? '' : 'disabled'} class="px-2 py-1 rounded border border-amber-600 text-amber-200 hover:bg-amber-950 disabled:opacity-40">Auto-cubrir (mayor margen)</button>
        <button data-accion="cerrar-trading" data-mag="${mag}" ${tr.estado === 'ABIERTO' ? '' : 'disabled'} class="${UI.btnRojo}">Cerrar sin acuerdo</button></div></div>
      <div class="mt-2 text-[11px]">${nota}</div>`, 'border-amber-700');
  }

  render() {
    const mo = Store.motor, k = M.metricas(mo.state), kb = M.metricas(mo.base), e = k.elec;
    const fueraY = k.latTol > 0 && Math.abs(k.y) > k.latTol;
    const sis = k.sistemas.map(s => {
      const rojo = s.deficit > 0, col = coloresSistemas(mo.state)[s.id];
      return `<div class="space-y-1"><div class="flex justify-between gap-2 tabnum ${rojo ? 'text-red-300' : ''}">
        <span><span class="inline-block w-2 h-2 rounded-full mr-1" style="background:${col}"></span>${esc(s.nombre)}</span>
        <span>${fmt(s.masa, 1)} / ${s.asig === null ? '—' : fmt(s.asig, 1)} g ${rojo ? `<b>DÉFICIT −${fmt(s.deficit, 1)}</b>` : s.asig === null ? '' : `<span class="text-slate-500">m ${fmt(s.margen, 1)}</span>`}</span></div>
        ${s.asig === null ? '' : UI.barra(s.masa, s.asig, rojo)}
        <div class="text-[10px] text-slate-500 tabnum">CdG X ${fmt(s.x, 0)} · Y ${fmt(s.y, 0)} · Z ${fmt(s.z, 0)} mm · ${fmt(s.carga)} W consumo</div></div>`;
    }).join('');
    const inval = mo.state.pruebas.filter(t => t.estado === 'INVALIDADA');
    const col = { info: 'text-slate-300', ok: 'text-emerald-300', warn: 'text-amber-300', err: 'text-red-300' };
    const tag = { SYS: 'text-slate-500', CAD: 'text-slate-400', TOPO: 'text-sky-400', SWAP: 'text-amber-400', ELEC: 'text-yellow-300', ESC: 'text-red-400', VV: 'text-sky-300' };
    pintar(this, `<div class="space-y-3">
      ${Topes.htmlAvisos()}${this.htmlBanner(mo)}${Topes.htmlExcesos()}
      ${Arbol.alcance().parcial ? `<div class="px-3 py-2 rounded border-2 border-amber-600 bg-amber-950/40 text-amber-100 text-[11px]" data-alcance-parcial>⚠ <b>Resultado parcial.</b> Hay ${Arbol.alcance().pendientes.length} elemento(s) físico(s) del producto sin resolver en el alcance SWaP: los valores mostrados no incluyen su contribución y no equivalen a cumplimiento global. <button data-ir="config" class="underline ml-1">Resolver en el Trader SWaP</button></div>` : ''}
      <div class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2">
        ${UI.kpi('Masa total', fmt(k.masa, 1) + ' g', `MTOW ${fmt(k.mtow)} g · margen ${fmtS(k.mtow - k.masa, 0)} g`, k.masa > k.mtow, 'config')}
        ${UI.kpi('CdG X', fmt(k.cdg, 2) + ' %', `Δ ${fmtS(k.desv, 2)} / ±${fmt(k.tol, 1)} · ${fmt(k.x, 0)} mm`, Math.abs(k.desv) > k.tol, 'config')}
        ${UI.kpi('CdG Y / Z', `${fmtS(k.y, 1)} / ${fmtS(k.z, 1)}`, `mm · tol. Y ±${fmt(k.latTol, 0)} mm`, fueraY, 'config')}
        ${UI.kpi('Volumen', UV.f(k.vol), k.volMax > 0 ? `máx. ${UV.f(k.volMax)} · margen ${UV.f(k.volMax - k.vol, true)}` : 'sin volumen máximo', k.volMax > 0 && k.vol > k.volMax + 1e-12, 'config')}
        ${UI.kpi('Margen eléctrico', `${fmtS(e.margenP, 0)} %`, `potencia · energía ${fmtS(e.margenE, 0)} % · mín ${fmt(e.min)} %`, e.deficit || e.insuficiente, 'elec')}
        ${EN_MODULAR ? (c => UI.kpi('V&amp;V', `${c.ok}/${c.total}`, `${c.sosp} a re-verificar · ${c.fallo} con fallo`, c.sosp + c.fallo > 0, 'vv'))(VVM.cuenta()) : UI.kpi('V&amp;V', `${k.vv.valida}/${k.vv.total}`, `${k.vv.invalidada} invalidadas · ${k.vv.pendiente} pendientes`, k.vv.invalidada > 0, 'vv')}
        ${UI.kpi('ECO aplicados', String(mo.historial.length), `${Store.cola.filter(i => i.estado !== 'APLICADO').length} en cola sin aplicar`, false, 'var')}
      </div>
      ${this.htmlTrading(mo)}${this.htmlTrading(mo, 'vol')}
      <div class="grid gap-3 xl:grid-cols-2 items-start">
        <div class="space-y-3">${UI.card('Presupuesto de masa por sistema', k.deficit > 0 ? '<span class="text-red-400">EN DÉFICIT</span>' : '<span class="text-emerald-400">NOMINAL</span>', `
          <div class="space-y-1 mb-3"><div class="flex justify-between font-bold tabnum ${k.masa > k.mtow ? 'text-red-300' : 'text-slate-100'}"><span>AERONAVE vs MTOW</span><span>${fmt(k.masa, 1)} / ${fmt(k.mtow)} g</span></div>
          ${UI.barra(k.masa, k.mtow, k.masa > k.mtow || k.deficit > 0)}</div><div class="space-y-2.5">${sis}</div>
          <div class="text-[10px] text-slate-500 mt-2">Línea blanca = límite. Base: ${fmt(kb.masa, 1)} g · CdG ${fmt(kb.cdg, 2)} %.</div>`)}
        ${UI.card('Presupuesto de volumen por sistema', k.deficitVol > 0 ? '<span class="text-red-400">EN DÉFICIT</span>' : k.volMax > 0 ? '<span class="text-emerald-400">NOMINAL</span>' : '<span class="text-slate-500">SIN VOLUMEN MÁXIMO</span>', `
          ${k.volMax > 0 ? `<div class="space-y-1 mb-3"><div class="flex justify-between font-bold tabnum ${k.vol > k.volMax + 1e-12 ? 'text-red-300' : 'text-slate-100'}"><span>AERONAVE vs volumen máximo</span><span>${fmt(UV.ver(k.vol), UV.d)} / ${UV.f(k.volMax)}</span></div>
          ${UI.barra(k.vol, k.volMax, k.vol > k.volMax + 1e-12 || k.deficitVol > 0)}</div>` : ''}
          <div class="space-y-2.5">${k.sistemas.map(s => { const rojo = s.deficitVol > 0, col = coloresSistemas(mo.state)[s.id];
            return `<div class="space-y-1"><div class="flex justify-between gap-2 tabnum ${rojo ? 'text-red-300' : ''}">
              <span><span class="inline-block w-2 h-2 rounded-full mr-1" style="background:${col}"></span>${esc(s.nombre)}</span>
              <span>${fmt(UV.ver(s.vol), UV.d)} / ${s.asigVol === null ? '—' : UV.f(s.asigVol)} ${rojo ? `<b>DÉFICIT −${UV.f(s.deficitVol)}</b>` : s.asigVol === null ? '' : `<span class="text-slate-500">m ${UV.f(s.margenVol)}</span>`}</span></div>
              ${s.asigVol === null ? '' : UI.barra(s.vol, s.asigVol, rojo)}</div>`; }).join('')}</div>
          <div class="text-[10px] text-slate-500 mt-2">Mercado independiente del de masa. Unidad de pantalla: ${UV.et} (los datos se guardan en m³).</div>`)}</div>
        <div class="space-y-3">
          ${EN_MODULAR ? UI.card('[1] V&amp;V a re-verificar por la configuración', `<button data-ir="vv" class="underline">ver todas</button>`, VVM.htmlLista(VVM.acts().filter(t => t.st === 'SOSP'), 'Ninguna actividad de V&amp;V pendiente de re-verificar.')) : UI.card('[1] Evidencias V&amp;V invalidadas', `<button data-ir="vv" class="underline">ver todas</button>`,
            inval.length ? inval.map(t => `<div class="py-1 border-t border-slate-800 first:border-0"><b class="text-red-300">${esc(t.id)}</b> ${esc(t.nombre)}<div class="text-[10px] text-slate-400">${esc(t.eco)}: ${esc(t.motivo)}</div></div>`).join('')
              : '<div class="text-emerald-300">Ninguna evidencia invalidada.</div>')}
          ${UI.card('Traza de la cascada', `${mo.log.length} eventos`, `<div class="space-y-0.5 max-h-80 overflow-y-auto text-[11px] leading-snug">
            ${mo.log.map(l => `<div class="flex gap-2 ${col[l.nivel]}"><span class="text-slate-600 tabnum">${l.t}</span><span class="${tag[l.etapa] || ''} w-10 shrink-0">${l.etapa}</span><span>${esc(l.msg)}</span></div>`).join('')}</div>`)}
        </div>
      </div></div>`);
  }
}

