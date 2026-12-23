/* ===== Topes que fijan los requisitos ================================== *
 * El requisito manda: el Trader asume sus límites y negocia dentro de
 * ellos. Los da Modular (VERTICE_CFG.topes(), modulo/js/limites.js):
 *   { aeronave: { mtow_g: tope… }, sistemas: [{ sistema, nodos, topes }] }
 * null = no se ha podido leer Requisitos: no se cambia nada.
 * El Árbitro independiente no tiene topes.
 * ===================================================================== */
const CAMPO_TOPE = { masa: ['asignacion_g', 'masa'], volumen: ['asignacion_vol_m3', 'vol'], potencia: [null, 'carga'] };
const Topes = {
  get cfg() { return typeof window !== 'undefined' && window.VERTICE_CFG?.topes && !(typeof Manual !== 'undefined' && Manual.s?.practica) ? window.VERTICE_CFG : null; },
  get v() { return this.cfg?.topes() || null; },
  get sinLeer() { return !!this.cfg && !this.v; },
  vinculo(clave) { return this.cfg?.vinculos()[clave] || null; },
  f: (mag, v) => mag === 'tiempo' ? `${fmtN(Math.round(v * 1e3) / 1e3)} min` : mag === 'volumen' ? UV.f(v) : `${fmtN(Math.round(v * 1e3) / 1e3)} ${mag === 'potencia' ? 'W' : 'g'}`,
  cita: t => `${t.id} rev ${t.rev}`,
  pasa: (v, tope) => v > tope + 1e-9 * Math.max(1e-3, Math.abs(tope)),

  /* Lleva los límites a un modelo (o al árbol) y baja las asignaciones que los superen. nodo(código) → quien guarda la
     asignación. Devuelve los cambios, en texto. */
  imponer(T, aeronave, nodo) {
    const out = [];
    for (const d of Object.values(AERO)) {
      const t = T.aeronave[d.k]; if (!t) continue;
      const a = aeronave[d.k]; if (fin(a) && !this.pasa(a, t.valor) && !this.pasa(t.valor, a)) continue;
      out.push(`${d.et}: ${fin(a) ? fmtN(a) : '—'} → ${fmtN(t.valor)} ${d.vol ? 'm³' : d.u} (${this.cita(t)})`); aeronave[d.k] = t.valor;
    }
    for (const s of T.sistemas) for (const mag of ['masa', 'volumen']) {
      const t = s.topes[mag], k = CAMPO_TOPE[mag][0]; if (!t) continue;
      const ns = s.nodos.map(c => [c, nodo(c)]).filter(([, n]) => n && fin(n[k])), suma = ns.reduce((a, [, n]) => a + n[k], 0);
      if (!this.pasa(suma, t.valor)) continue;
      for (const [c, n] of ns) { const v = ns.length > 1 ? n[k] * t.valor / suma : t.valor; out.push(`Asignación de ${mag} de ${c}: ${this.f(mag, n[k])} → ${this.f(mag, v)} (${this.cita(t)})`); n[k] = v; }
    }
    return out;
  },
  imponerModelo(T, m) { return this.imponer(T, m.aeronave, c => m.nodos[c]); },
  imponerArbol(T, a) { return this.imponer(T, a.aeronave, c => Arbol.porCodigo(a, c)?.swap); },

  /* Tope de la asignación de un sistema: { tope, libre } (libre: lo que aún puede subir), o null si no tiene requisito. */
  deAsignacion(m, id, mag) {
    const s = this.v?.sistemas.find(x => x.topes[mag] && x.nodos.includes(id)); if (!s) return null;
    const k = CAMPO_TOPE[mag][0];
    return { tope: s.topes[mag], libre: s.topes[mag].valor - s.nodos.reduce((a, c) => a + (fin(m.nodos[c]?.[k]) ? m.nodos[c][k] : 0), 0) };
  },
  /* Cada límite de requisito con lo que da el modelo: [{ ref, id, codigo, magnitud, limite, origen, valor, min }]. */
  medidas(m) {
    const T = this.v; if (!T) return [];
    const k = M.metricas(m), A = M.agregados(m), una = (t, codigo, magnitud, valor) => ({ ref: t.ref, id: t.id, rev: t.rev, codigo, magnitud, limite: t.valor, origen: t.origen, valor, min: magnitud === 'tiempo' });
    const de = { mtow_g: ['masa', k.masa], volumenMax_m3: ['volumen', k.vol], potenciaMax_w: ['potencia', k.elec.dem], autonomia_min: ['tiempo', k.elec.autonomia] };
    return [...Object.entries(T.aeronave).map(([c, t]) => una(t, RAIZ, ...de[c])),
      ...T.sistemas.flatMap(s => Object.entries(s.topes).map(([mag, t]) => una(t, s.nodos.join(' + '), mag, s.nodos.reduce((a, c) => a + (A[c]?.[CAMPO_TOPE[mag][1]] || 0), 0))))];
  },
  incumple(x) { return x.min ? this.pasa(x.limite, x.valor) : this.pasa(x.valor, x.limite); },
  /* Lo mínimo que tendría que admitir el requisito, con seis cifras y sin quedarse corto. */
  necesario(x) { const p = 10 ** (Math.floor(Math.log10(Math.abs(x.valor) || 1)) - 5), n = x.valor / p; return Number(((x.min ? Math.floor(n + 1e-6) : Math.ceil(n - 1e-6)) * p).toPrecision(7)); },
  /* requisitos: los que el cambio deja incumplidos y peor que antes. alivia: reduce algún exceso y no empeora ninguno. */
  comparar(antes, despues) {
    const a = this.medidas(antes), d = this.medidas(despues), peor = (x, i) => x.min ? this.pasa(a[i].valor, x.valor) : this.pasa(x.valor, a[i].valor), mejor = (x, i) => x.min ? this.pasa(x.valor, a[i].valor) : this.pasa(a[i].valor, x.valor);
    const requisitos = d.filter((x, i) => this.incumple(x) && peor(x, i)).map(x => ({ ref: x.ref, id: x.id, rev: x.rev, codigo: x.codigo, magnitud: x.magnitud, limite: x.limite, antes: a.find(y => y.ref === x.ref && y.magnitud === x.magnitud).valor, necesario: this.necesario(x), origen: x.origen }));
    return { requisitos, alivia: !requisitos.length && d.some((x, i) => this.incumple(a[i]) && mejor(x, i)) };
  },
  excesos() { return this.medidas(Store.motor.state).filter(x => this.incumple(x)).map(x => ({ ...x, antes: x.valor, necesario: this.necesario(x) })); },
  /* La lista de requisitos afectados con el motivo y el botón de solicitar. accion: la de data-accion. */
  htmlSolicitud(rs, accion, uid = '') {
    return `<div class="border border-red-700 bg-red-950/40 rounded p-2 space-y-1 text-[11px] text-red-200"><b>No cabe en ${rs.length > 1 ? 'los requisitos' : 'el requisito'}.</b> Cambiarlo corresponde a Requisitos.
      ${rs.map(r => `<div>▸ ${esc(this.cita(r))} · ${esc(r.codigo)}: límite ${esc(this.f(r.magnitud, r.limite))}, hace falta ${esc(this.f(r.magnitud, r.necesario))}${r.origen ? ` · <b>Externo: ${esc(r.origen)}</b> (cambia el contrato con el cliente)` : ''}</div>`).join('')}
      ${this.cfg.solicitar && this.cfg.puedeEditar() ? `<div class="flex flex-wrap gap-1"><input data-motivo-req data-borrador data-foco="mr-${uid}" placeholder="Motivo del cambio" aria-label="Motivo del cambio" class="${UI.inp} flex-1"><button data-accion="${accion}" data-uid="${uid}" class="${UI.btnAzul}">Solicitar cambio al requisito</button></div>` : ''}</div>`;
  },
  htmlExcesos() {
    const x = this.v ? this.excesos() : []; if (!x.length) return '';
    const libres = x.filter(e => !this.cfg.pedido?.(e));
    return `<div data-topes-exceso>${libres.length ? this.htmlSolicitud(libres, 'solicitar-exceso', 'exceso') : ''}${x.length > libres.length ? `<div class="px-3 py-2 rounded border border-amber-600 text-amber-200 text-[11px]">Cambio ya solicitado: ${x.filter(e => !libres.includes(e)).map(e => esc(this.cita(e))).join(', ')}. En espera de Requisitos.</div>` : ''}</div>`;
  },

  /* Lo que cambiaría al asumir los topes vigentes (para quien no puede guardar). */
  pendientes() { const T = this.v; return T && Store.motor ? this.imponerModelo(T, clone(Store.motor.state)) : []; },

  htmlAvisos() {
    if (!this.cfg) return '';
    const caja = (c, h) => `<div class="px-3 py-2 rounded border ${c} text-[11px]" data-topes>${h}</div>`;
    if (this.sinLeer) return caja('border-amber-600 bg-amber-950/40 text-amber-200', 'No se han podido leer los requisitos. Se conservan los últimos límites y no se aplican variaciones hasta poder comprobarlos.');
    const p = this.pendientes(), av = this.v.avisos;
    return (p.length ? caja('border-amber-600 bg-amber-950/40 text-amber-200', `<b>Límite nuevo, pendiente de asumir.</b> Se aplicará cuando abra Configuración alguien que pueda editarla.${p.map(x => `<div>▸ ${esc(x)}</div>`).join('')}`) : '')
      + (av.length ? caja('border-amber-600 bg-amber-950/40 text-amber-200', av.map(a => `<div>▸ ${esc(a.texto)}: se conserva el último valor.</div>`).join('')) : '');
  },
  /* De qué requisito sale cada límite de la aeronave (Árbol → Aeronave). */
  htmlVinculos() {
    const c = this.cfg; if (!c) return '';
    const T = this.v, dem = M.metricas(Store.motor.state).elec.dem, no = c.puedeEditar() ? '' : 'disabled';
    const filas = [['mtow_g', 'Masa máxima (MTOW)', 'masa'], ['volumenMax_m3', 'Volumen máximo', 'volumen'], ['potenciaMax_w', 'Potencia máxima', 'potencia'], ['autonomia_min', 'Autonomía', 'tiempo']];
    return `<div class="mt-3 border-t border-slate-800 pt-2 max-w-4xl space-y-1.5"><b class="text-slate-200">Límites que fija un requisito</b>
      <p class="text-[10px] text-slate-500">Vale su último valor aprobado. Para cambiarlo hay que cambiar el requisito.</p>
      ${filas.map(([k, et, mag]) => { const ref = c.vinculos()[k] || '', cs = c.candidatos(k), t = T?.aeronave[k];
        return `<label class="flex flex-wrap items-center gap-2"><span class="text-slate-400 w-40">${et}</span>
          <select data-vinculo="${k}" ${no} class="${UI.inp} !w-72 !py-0.5"><option value="">Sin requisito</option>${ref && !cs.some(x => x.ref === ref) ? `<option value="${esc(ref)}" selected>${esc(ref.slice(4))}</option>` : ''}${cs.map(x => `<option value="${esc(x.ref)}" ${x.ref === ref ? 'selected' : ''}>${esc(x.id)} · ${esc(this.f(mag, x.valor))} · ${esc(x.estado)}</option>`).join('')}</select>
          <span class="text-[11px] text-slate-400">${t ? `${esc(this.f(mag, t.valor))} (${esc(this.cita(t))})${mag === 'potencia' ? ` · demanda <b class="${this.pasa(dem, t.valor) ? 'text-red-300' : ''}">${esc(this.f(mag, dem))}</b>` : ''}` : ''}</span></label>`; }).join('')}</div>`;
  }
};
