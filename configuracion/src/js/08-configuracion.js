/* ===== <vista-configuracion> (consulta) ================================ */
class VistaConfiguracion extends Vista {
  iniciar() {
    this.colapsados = new Set(); this.msgA = ''; Store.on('arbol', () => this.programar());
    this.addEventListener('click', e => {
      const b = e.target.closest('[data-accion]');
      if (!b || b.disabled) return;
      const id = b.dataset.id;
      switch (b.dataset.accion) {
        case 'editar': Store.ir('arbol'); break;
        case 'completar': Store.ir('arbol'); Store.emit('arbol-sel', { uid: id }); break;
        case 'inc-pub': this.incluirYPublicar(id); break;
        case 'fuera-t': {
          const m = this.querySelector(`[data-motivo="${CSS.escape(id)}"]`)?.value.trim();
          if (!m) { this.msgA = 'Indica el motivo para declararlo fuera de alcance.'; this.render(); break; }
          this.msgA = ''; Arbol.declararFuera(Store.arbol, id, m, Store.proyecto.activa); break;
        }
        case 'dentro-t': Arbol.reincorporar(Store.arbol, id); break;
        case 'asistente': Store.emit('asistente-base'); Store.ir('asistente'); break;
        case 'toggle': this.colapsados.has(id) ? this.colapsados.delete(id) : this.colapsados.add(id); this.render(); break;
        case 'expandir': this.colapsados.clear(); this.render(); break;
        case 'contraer': M.sistemas(Store.motor.state).forEach(s => this.colapsados.add(s.id)); this.render(); break;
        case 'proponer': Store.proponer(id, b.dataset.atributo); break;
      }
    });
  }

  incluirYPublicar(uid) {
    const a = Store.arbol;
    if (Arbol.pendiente(a)) { this.msgA = 'El árbol tiene otros cambios sin publicar: revísalos antes en el Árbol de configuración.'; return this.render(); }
    const sub = [uid, ...Arbol.descendientes(a, uid)].filter(u => a.elementos[u].tipo === 'FISICO'), antes = sub.map(u => a.elementos[u].swap.incluido);
    sub.forEach(u => { a.elementos[u].swap.incluido = true; });
    const P = Arbol.proyectar(a);
    if (P.errores.length) { sub.forEach((u, i) => { a.elementos[u].swap.incluido = antes[i]; }); this.msgA = 'Todavía no se puede incluir: ' + P.errores[0]; return this.render(); }
    const r = Arbol.publicar(a); this.msgA = `Incluido en SWaP y publicado como ${r.lb}.`; Store.emit('arbol');
  }

  /* Alcance: lo que el producto tiene y el Trader aún no contiene (resultado parcial) y lo declarado fuera de alcance. */
  htmlAlcance() {
    const a = Store.arbol, al = Arbol.alcance(a);
    if (!al.pendientes.length && !al.fuera.length && !this.msgA) return '';
    const lista = al.pendientes.map(e => {
      const ef = Arbol.efecto(a, [e.uid], true), k0 = ef.k0, k1 = ef.k1, completo = !ef.errores1.length;
      const n = Arbol.descendientes(a, e.uid).filter(u => a.elementos[u].tipo === 'FISICO').length;
      const prop = completo && k0 && k1
        ? `Propuesta: <b>incluirlo</b> (datos completos). Efecto: masa ${fmt(k0.masa, 1)} → ${fmt(k1.masa, 1)} g${k1.masa > k1.mtow ? ' · <b class="text-red-300">superaría el MTOW</b>' : ''} · CdG X ${fmt(k0.cdg, 2)} → ${fmt(k1.cdg, 2)} %.`
        : `Propuesta: <b>completar sus datos SWaP</b> (${esc(ef.errores1[0] || 'faltan datos')}) y luego incluirlo.`;
      return `<tr class="border-t border-amber-900/60 align-top"><td class="py-1.5 pr-2"><b>${esc(e.codigo)}</b> · ${esc(e.nombre)}${n ? `<div class="text-[10px] text-slate-500">+ ${n} elemento(s) dentro</div>` : ''}</td>
        <td class="py-1.5 pr-2 text-[11px]">${prop}<div class="text-slate-400">Alternativa: declararlo fuera de alcance, con motivo.</div></td>
        <td class="py-1.5"><div class="flex flex-wrap gap-1 items-center">
          ${completo ? `<button data-accion="inc-pub" data-id="${esc(e.uid)}" class="${UI.btnVerde} !py-0">Incluir y publicar</button>` : `<button data-accion="completar" data-id="${esc(e.uid)}" class="${UI.btnAzul} !py-0">Completar datos</button>`}
          <input data-motivo="${esc(e.uid)}" placeholder="Motivo" class="${UI.inp} !py-0 !w-32"><button data-accion="fuera-t" data-id="${esc(e.uid)}" class="${UI.btn} !py-0">Fuera de alcance</button></div></td></tr>`;
    }).join('');
    return `<div class="space-y-2">
      ${this.msgA ? `<div class="px-2 py-1.5 rounded border border-sky-700 bg-sky-950/60 text-sky-200 text-[11px]" role="status">${esc(this.msgA)}</div>` : ''}
      ${al.pendientes.length ? `<div class="border-2 border-amber-600 bg-amber-950/40 rounded p-3" data-alcance-parcial>
        <b class="text-amber-200">RESULTADO PARCIAL</b> <span class="text-slate-300">· ${al.pendientes.length} elemento(s) físico(s) del árbol no participan en SWaP y no están declarados fuera de alcance.</span>
        <p class="text-[11px] text-slate-300 mt-1">Masa, CdG y volumen que ves <b>no incluyen su contribución</b>: no equivalen a cumplimiento global. Resuélvelos uno a uno:</p>
        <table class="w-full mt-1"><tbody>${lista}</tbody></table></div>` : ''}
      ${al.fuera.length ? `<details class="border border-slate-800 rounded"><summary class="px-2 py-1.5 cursor-pointer text-slate-300 select-none">Declarados fuera de alcance (${al.fuera.length})</summary>
        <div class="p-2 space-y-1">${al.fuera.map(e => `<div class="flex items-center gap-2 text-[11px]"><b>${esc(e.codigo)}</b> · ${esc(e.nombre)} <span class="text-slate-500">— ${esc(e.alcance.motivo)} (${new Date(e.alcance.fecha).toLocaleDateString('es-ES')})</span><button data-accion="dentro-t" data-id="${esc(e.uid)}" class="${UI.btn} !py-0 ml-auto">Reincorporar</button></div>`).join('')}</div></details>` : ''}</div>`;
  }

  celda(valor, base, dec = 0) {
    const dif = base !== undefined && fin(valor) && fin(base) && Math.abs(valor - base) > 0.05;
    return `<span class="${dif ? 'text-amber-300 font-bold' : ''}" ${dif ? `title="Línea base: ${fmt(base, dec)}"` : ''}>${fmt(valor, dec)}</span>`;
  }
  /* Celda de volumen: se compara en m³ y se muestra en la unidad elegida. */
  celdaV(v, b) {
    const dif = b !== undefined && fin(v) && fin(b) && Math.abs(v - b) > 1e-9;
    return `<span class="${dif ? 'text-amber-300 font-bold' : ''}" ${dif ? `title="Línea base: ${UV.f(b)}"` : ''}>${fmt(UV.ver(v), UV.d)}</span>`;
  }

  render() {
    const mo = Store.motor, m = mo.state, base = mo.base;
    const A = M.agregados(m), Ab = M.agregados(base), L = m.aeronave.longitudReferencia_mm;
    const col = coloresSistemas(m), R = A[RAIZ], ac = m.aeronave, k = M.metricas(m);
    const pctL = x => fin(x) ? fmt(100 * x / L, 1) : '—';
    const filas = [`<tr class="bg-slate-800/60 font-bold text-slate-100">
      <td><span class="text-[9px] text-slate-400 mr-1">L0</span>✈ AERONAVE <span class="text-slate-500 font-normal">${esc(ac.programa)}</span></td>
      <td class="text-right tabnum ${R.masa > ac.mtow_g ? 'text-red-300' : ''}">${this.celda(R.masa, Ab[RAIZ].masa, 1)}</td>
      <td class="text-right tabnum text-slate-400">MTOW ${fmt(ac.mtow_g)}</td>
      <td class="text-right tabnum ${ac.volumenMax_m3 > 0 && R.vol > ac.volumenMax_m3 + 1e-12 ? 'text-red-300' : ''}">${this.celdaV(R.vol, Ab[RAIZ].vol)}${ac.volumenMax_m3 > 0 ? `<span class="text-slate-500"> / ${fmt(UV.ver(ac.volumenMax_m3), UV.d)}</span>` : ''}</td>
      ${['x', 'y', 'z'].map(c => `<td class="text-right tabnum">${this.celda(R[c], Ab[RAIZ][c], 1)}</td>`).join('')}
      <td class="text-right tabnum ${Math.abs(k.desv) > k.tol ? 'text-red-300' : ''}">${pctL(R.x)}</td>
      <td class="text-right tabnum">${fmt(R.carga)} W · ⚡${fmt(R.gen + R.bat)} W</td><td></td></tr>`];
    const rec = (pid, prof) => {
      for (const n of M.hijos(m, pid)) {
        const a = A[n.id], b = Ab[n.id], bn = base.nodos[n.id], esC = n.tipo === 'COMPONENTE';
        const hijos = !esC && M.hijos(m, n.id).length > 0, colap = this.colapsados.has(n.id), sid = M.sistemaDe(m, n.id);
        const tog = hijos ? `<button data-accion="toggle" data-id="${esc(n.id)}" class="w-4 text-slate-400 hover:text-white">${colap ? '▸' : '▾'}</button>` : '<span class="inline-block w-4"></span>';
        const tipo = { SISTEMA: 'L1·SIS', SUBSISTEMA: 'L2·SUB', COMPONENTE: 'L2·CMP' }[n.tipo];
        const nuevo = !bn ? '<span class="ml-1 px-1 rounded bg-sky-800 text-sky-100 text-[9px]">NUEVO</span>' : '';
        let asig = '';
        if (n.tipo === 'SISTEMA') {
          const def = fin(n.asignacion_g) && a.masa > n.asignacion_g;
          asig = fin(n.asignacion_g) ? `<span class="${def ? 'text-red-300 font-bold' : 'text-slate-400'}">${fmt(n.asignacion_g)} · ${def ? '−' + fmt(a.masa - n.asignacion_g, 1) : 'm ' + fmt(n.asignacion_g - a.masa, 1)}</span>` : '<span class="text-slate-600">sin asig.</span>';
        }
        let xyz, el;
        if (esC) {
          xyz = ['x_mm', 'y_mm', 'z_mm'].map(c => `<td class="text-right tabnum">${this.celda(n[c], bn?.[c])}</td>`).join('');
          const ic = { CARGA: '▼', BATERIA: '▮', GENERADOR: '⚡' }[n.elec] || '';
          const difE = bn && (bn.elec !== n.elec || bn.potencia_w !== n.potencia_w || bn.capacidad_wh !== n.capacidad_wh);
          el = n.elec ? `<span class="${difE ? 'text-amber-300 font-bold' : n.elec === 'CARGA' ? 'text-slate-300' : 'text-yellow-300'}" ${difE ? `title="Línea base: ${bn.elec || '—'} ${bn.potencia_w} W"` : ''}>${ic} ${fmt(n.potencia_w)} W${n.elec === 'BATERIA' ? ` · ${fmt(n.capacidad_wh)} Wh` : ''}</span>` : '<span class="text-slate-600">—</span>';
        } else {
          xyz = ['x', 'y', 'z'].map(c => `<td class="text-right tabnum italic text-slate-400">${this.celda(a[c], b?.[c], 1)}</td>`).join('');
          el = `<span class="text-slate-400">${a.carga ? fmt(a.carga) + ' W' : ''}${a.gen + a.bat ? ` · ⚡${fmt(a.gen + a.bat)} W` : ''}</span>`;
        }
        filas.push(`<tr class="border-t border-slate-800 hover:bg-slate-800/30 ${n.tipo === 'SISTEMA' ? 'bg-slate-900' : ''}">
          <td style="padding-left:${6 + prof * 16}px"><span class="inline-flex items-center gap-1">${tog}<span class="inline-block w-2 h-2 rounded-full" style="background:${col[sid]}"></span>
            <span class="text-[9px] text-slate-500 w-11">${tipo}</span><span class="${n.tipo === 'SISTEMA' ? 'font-bold text-slate-100' : n.tipo === 'SUBSISTEMA' ? 'text-slate-200' : ''}">${esc(n.nombre)}</span>
            <span class="text-[10px] text-slate-500 ml-1">${esc(n.id)}</span>${nuevo}</span></td>
          <td class="text-right tabnum">${esC ? this.celda(n.masa_g, bn?.masa_g, 1) : this.celda(a.masa, b?.masa, 1)}</td>
          <td class="text-right tabnum">${asig}</td>
          <td class="text-right tabnum">${this.celdaV(esC ? n.volumen_m3 : a.vol, esC ? bn?.volumen_m3 : b?.vol)}${n.tipo === 'SISTEMA' && fin(n.asignacion_vol_m3)
            ? ` <span class="${a.vol > n.asignacion_vol_m3 + 1e-12 ? 'text-red-300 font-bold' : 'text-slate-500'}">/ ${fmt(UV.ver(n.asignacion_vol_m3), UV.d)}</span>` : ''}</td>${xyz}
          <td class="text-right tabnum text-slate-400">${pctL(esC ? n.x_mm : a.x)}</td><td>${el}</td>
          <td class="text-right">${esC ? `<button data-accion="proponer" data-id="${esc(n.id)}" class="${UI.btnAzul} !py-0" title="Crear una variación sobre este componente">Proponer cambio</button>` : ''}</td></tr>`);
        if (hijos && !colap) rec(n.id, prof + 1);
      }
    };
    rec(RAIZ, 0);
    const eliminados = Object.values(base.nodos).filter(n => n.tipo === 'COMPONENTE' && !m.nodos[n.id]);
    const leyenda = M.sistemas(m).map(s => `<span class="inline-flex items-center gap-1"><span class="inline-block w-2.5 h-2.5" style="background:${col[s.id]};transform:rotate(45deg)"></span>${esc(s.nombre)}</span>`).join('');
    const params = Object.entries(m.parametros).map(([id, p]) => {
      const bp = base.parametros[id], dif = bp && bp.valor !== p.valor;
      return `<tr class="border-t border-slate-800"><td>${esc(id)}</td><td class="text-slate-400">${esc(M.nombre(m, p.nodo))}</td>
        <td class="text-right tabnum"><span class="${dif ? 'text-amber-300 font-bold' : ''}" ${dif ? `title="Línea base: ${fmtN(bp.valor)}"` : ''}>${fmtN(p.valor)}</span></td><td>${esc(p.unidad)}</td>
        <td class="text-right"><button data-accion="proponer" data-id="${esc(id)}" class="${UI.btnAzul} !py-0">Proponer</button></td></tr>`;
    }).join('');
    const aero = Object.values(AERO).map(d => `<div class="flex items-center justify-between gap-2 py-0.5"><span class="text-slate-400">${d.et} <span class="text-slate-600">${d.u && !d.vol ? '(' + esc(d.u) + ')' : ''}</span></span>
      <b class="tabnum text-slate-200">${d.texto ? esc(ac[d.k]) : d.vol ? (ac[d.k] > 0 ? UV.f(ac[d.k]) : 'sin control') : fmtN(ac[d.k])}</b></div>`).join('');
    pintar(this, `<div class="space-y-3">
      ${this.htmlAlcance()}
      <div class="flex flex-wrap items-center gap-2">
        <button data-accion="editar" class="${UI.btnAzul}">🌳 Abrir el Árbol de configuración</button>
        <button data-accion="asistente" class="${UI.btn}" title="Abre la línea base vigente en el asistente para revisarla nivel a nivel">🧭 Revisar en el asistente</button>
        <span class="text-slate-500 text-[11px]">${mo.historial.length ? `Configuración ACTUAL = línea base + ${mo.historial.length} ECO aplicados. Ámbar = difiere de la línea base.` : 'Configuración actual = línea base. «Proponer cambio» crea una variación para valorarla.'}</span>
        <span class="ml-auto flex gap-1"><button data-accion="expandir" class="${UI.btn}">Expandir todo</button><button data-accion="contraer" class="${UI.btn}">Contraer</button></span>
      </div>
      <div class="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_520px] items-start">
        ${UI.card('Árbol de producto · masa, posición y CdG por nivel', `${M.componentes(m).length} componentes`, `
          <div class="overflow-x-auto"><table class="tabla w-full">
            <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Elemento</th><th class="text-right">Masa g</th><th class="text-right">Asig. g</th><th class="text-right">Vol ${UV.et}</th>
              <th class="text-right">X mm</th><th class="text-right">Y mm</th><th class="text-right">Z mm</th><th class="text-right">X %L</th><th>Eléctrico</th><th></th></tr></thead>
            <tbody>${filas.join('')}</tbody></table></div>
          <div class="text-[10px] text-slate-500 mt-2">Componentes: posición propia. Sistemas, subsistemas y aeronave: CdG calculado = Σ(mᵢ·rᵢ)/Σmᵢ (cursiva). ▼ carga · ▮ batería · ⚡ generador.</div>
          ${eliminados.length ? `<div class="mt-2 text-[11px] text-red-300">Eliminados respecto a la línea base: ${eliminados.map(n => `${esc(n.id)} «${esc(n.nombre)}» (${fmt(n.masa_g)} g)`).join(', ')}</div>` : ''}`)}
        <div class="space-y-3">
          ${UI.card('Posiciones y centros de gravedad', 'mm desde proa', `<div class="space-y-2">${svgPlano(m, A, Ab, 'XZ')}${svgPlano(m, A, Ab, 'XY')}</div>
            <div class="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] text-slate-400">${leyenda}
              <span>● componente (tamaño ∝ masa)</span><span>◆ CdG sistema</span><span>⊕ CdG aeronave</span><span class="text-slate-500">◌ CdG línea base</span><span class="text-emerald-400">▮ banda tolerada</span></div>`)}
          ${UI.card('Requisitos de aeronave', `<button data-accion="editar" class="underline">editar</button>`, aero)}
          ${UI.card('Parámetros CAD', `${Object.keys(m.parametros).length}`, `<div class="overflow-x-auto"><table class="tabla w-full">
            <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Parámetro</th><th>Elemento</th><th class="text-right">Valor</th><th>Ud.</th><th></th></tr></thead><tbody>${params}</tbody></table></div>`)}
        </div>
      </div></div>`);
  }
}

