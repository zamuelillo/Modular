/* =====================================================================
 * MOTOR DE CASCADA
 * ---------------------------------------------------------------------
 * Ejecuta los eventos sobre su propio estado. Se puede CLONAR para
 * valorar variaciones "en seco" (what-if) sin tocar el estado real.
 *
 *  [1] MOTOR TOPOLÓGICO
 *      Cada cambio de un ECO afecta a un elemento (componente o el elemento
 *      dueño de un parámetro CAD) y tiene una categoría: MASA, POSICION,
 *      ELECTRICO o GEOMETRIA (las altas/bajas cuentan como masa, posición y
 *      eléctrico). Una prueba V&V se invalida si:
 *        - depende explícitamente del parámetro CAD modificado, o
 *        - es sensible a esa categoría Y depende del elemento afectado o de
 *          cualquiera de sus antecesores (subsistema, sistema o AERONAVE).
 *      Solo las pruebas VÁLIDAS pasan a INVALIDADA; las PENDIENTES quedan
 *      marcadas como afectadas.
 *
 *  [2] MERCADO SWaP (Trading de Márgenes)
 *      Un SISTEMA entra en DÉFICIT cuando la masa de su rama supera su
 *      asignación. Los sistemas con margen pueden ceder asignación al
 *      deficitario. El trading solo REDISTRIBUYE presupuesto; nunca reduce
 *      masa física.
 *        - ABIERTO:   déficit > 0 y margen donante total ≥ déficit.
 *        - RESUELTO:  déficit cubierto por cesiones.
 *        - FALLIDO:   ventana cerrada sin cubrir el déficit.
 *        - IMPOSIBLE: margen donante total < déficit.
 *
 *  [3] ESCALAMIENTO L2 → L1 → L0
 *      Los niveles siguen la jerarquía de producto y de autoridad de decisión:
 *        L0 · AERONAVE   — Arquitectura de aeronave / CCB de programa (nivel más alto)
 *        L1 · SISTEMA    — Revisión de arquitectura de sistema (jefes de sistema)
 *        L2 · SUBSISTEMA / COMPONENTE — Autonomía de ingeniería (nivel por defecto)
 *      Un cambio se decide en el nivel más bajo cuyo presupuesto lo absorbe;
 *      sube de nivel cuando su impacto sale del ámbito de ese nivel.
 *
 *      Disparadores evaluados tras cada cambio y nivel que exigen:
 *        T0 · Un sistema supera su asignación y el trading está ABIERTO
 *             (hay margen en otros sistemas)                      → L1
 *             El propio panel de trading es el foro L1: no enclava; si se
 *             resuelve, el disparador desaparece y se vuelve a L2.
 *        T4 · Margen eléctrico (potencia o energía) < mínimo      → L1
 *        T1 · Déficit de masa no resuelto (trading FALLIDO o
 *             IMPOSIBLE): ya no cabe en los presupuestos de sistema → L0
 *        T2 · CdG fuera de tolerancia: X fuera de ideal ± tol (% de la
 *             longitud de referencia) o |Y| > tolerancia lateral  → L0
 *        T3 · Masa total > MTOW                                   → L0
 *        T5 · Déficit eléctrico: demanda > potencia disponible, o energía
 *             requerida para la autonomía > capacidad de baterías → L0
 *        Volumen (mercado independiente del de masa, en m³):
 *        T6 · Un sistema supera su asignación de volumen y el trading de
 *             volumen está ABIERTO                               → L1 (no enclava)
 *        T7 · Déficit de volumen no resuelto (FALLIDO o IMPOSIBLE) → L0
 *        T8 · Volumen total > volumen máximo (si está definido)  → L0
 *      Nivel requerido = el más alto (más cercano a L0) de los disparadores
 *      activos; sin disparadores → L2.
 *
 *      ENCLAVAMIENTO: cualquier escalamiento salvo T0 bloquea la autonomía L2
 *      y el nivel solo puede subir (L1 → L0). Aunque los disparadores
 *      desaparezcan (el CCB revierte el ECO o reabre el trading), la
 *      autonomía L2 no se restaura hasta registrar la disposición de la
 *      revisión. Con L2 bloqueado no se pueden APLICAR nuevas variaciones,
 *      pero sí VALORARLAS.
 *
 *  VALORACIÓN EN SECO: se clona el motor, se aplican los deltas al clon y
 *  se comparan métricas. Como el trading depende de una decisión humana,
 *  se informan dos niveles: optimista (el trading L1 se cierra con éxito)
 *  y pesimista (el trading falla → T1 → L0).
 * ===================================================================== */
const escInicial = () => ({ nivel: 'L2', nivelActual: 'L2', bloqueado: false, activos: [], motivos: [] });

class MotorCascada {
  constructor(base) {
    this.base = normalizarVolumen(clone(base));
    this.state = clone(this.base);
    this.trading = { estado: 'INACTIVO', deficit_g: 0, margen_g: 0 };
    this.tradingVol = { estado: 'INACTIVO', deficit_m3: 0, margen_m3: 0 };
    this.esc = escInicial();
    this.historial = [];   // snapshots previos a cada ECO aplicado (reversión por el CCB)
    this.log = [];
    this.recalcularTrading();
    if (this.trading.estado !== 'INACTIVO')
      this.registrar('SWAP', `La línea base ya presenta déficit de masa (${fmt(this.trading.deficit_g, 1)} g).`, 'warn');
    this.recalcularTrading('vol');
    if (this.tradingVol.estado !== 'INACTIVO')
      this.registrar('SWAP', `La línea base ya presenta déficit de volumen (${UV.f(this.tradingVol.deficit_m3)}).`, 'warn');
    this.evaluarEscalamiento();
  }
  static desdeJSON(o) {
    const m = Object.create(MotorCascada.prototype); Object.assign(m, clone(o));
    // Sesiones de versiones anteriores, sin volumen: se completan y se calcula su mercado de volumen.
    [m.base, m.state, ...(m.historial || []).map(h => h.state)].forEach(normalizarVolumen);
    if (!m.tradingVol) { m.tradingVol = { estado: 'INACTIVO', deficit_m3: 0, margen_m3: 0 }; m.recalcularTrading('vol'); }
    return m;
  }
  toJSON() { return { base: this.base, state: this.state, trading: this.trading, tradingVol: this.tradingVol, esc: this.esc, historial: this.historial, log: this.log }; }
  static clonar(m) { return MotorCascada.desdeJSON({ base: m.base, state: m.state, trading: m.trading, tradingVol: m.tradingVol, esc: m.esc, historial: [], log: [] }); }

  registrar(etapa, msg, nivel = 'info') {
    this.log.unshift({ t: ahora(), etapa, msg, nivel });
    if (this.log.length > 150) this.log.length = 150;
  }

  /* Aplica un ECO y ejecuta la cascada [1] → [2] → [3]. */
  aplicarDelta(delta, { guardar = true } = {}) {
    if (guardar) this.historial.push({ state: clone(this.state), trading: { ...this.trading }, tradingVol: { ...this.tradingVol }, eco: delta.id, delta: clone(delta) });
    this.registrar('CAD', `${delta.id} recibido: ${delta.titulo}`, 'info');
    const cambios = [];
    for (const c of delta.cambios ?? []) { const r = this.aplicarCambio(c); if (r) cambios.push(...r); }
    const invalidadas = this.eventoTopologico(delta, cambios); // [1]
    this.eventoSWaP();                                          // [2]
    this.evaluarEscalamiento();                                 // [3]
    return { cambios, invalidadas };
  }

  /* Devuelve los cambios efectivos: [{nodo, anc, cat, param?, txt}] */
  aplicarCambio(c) {
    const s = this.state;
    const aviso = msg => { this.registrar('CAD', msg, 'warn'); return null; };
    const todas = (id, anc, txt) => ['MASA', 'POSICION', 'ELECTRICO'].map(cat => ({ nodo: id, anc, cat, txt }));
    if (c.accion === 'ALTA') {
      if (!ID_RE.test(c.objetivo || '') || c.objetivo === RAIZ) return aviso(`Alta: id no válido "${c.objetivo}".`);
      if (s.nodos[c.objetivo]) return aviso(`Alta: "${c.objetivo}" ya existe.`);
      const p = s.nodos[c.padre];
      if (!p || p.tipo === 'COMPONENTE') return aviso(`Alta de ${c.objetivo}: padre "${c.padre}" no válido.`);
      const ap = M.agregados(s)[p.id];
      s.nodos[c.objetivo] = { id: c.objetivo, tipo: 'COMPONENTE', nombre: c.nombre || c.objetivo, padre: p.id, masa_g: 0,
        x_mm: fin(ap.x) ? Math.round(ap.x) : 0, y_mm: 0, z_mm: 0, elec: '', potencia_w: 0, capacidad_wh: 0, volumen_m3: 0 };
      this.registrar('CAD', `Alta de componente ${c.objetivo} «${c.nombre || c.objetivo}» en ${p.nombre}.`, 'info');
      return todas(c.objetivo, M.ancestros(s, c.objetivo), `alta ${c.objetivo}`);
    }
    if (c.accion === 'BAJA') {
      const n = s.nodos[c.objetivo];
      if (!n || n.tipo !== 'COMPONENTE') return aviso(`Baja: el componente "${c.objetivo}" no existe.`);
      const anc = M.ancestros(s, n.id);
      delete s.nodos[n.id];
      for (const [pid, p] of Object.entries(s.parametros)) if (p.nodo === n.id) this.registrar('CAD', `Parámetro ${pid} queda huérfano tras la baja de ${n.id}.`, 'warn');
      this.registrar('CAD', `Baja de componente ${n.id} «${n.nombre}».`, 'info');
      return todas(n.id, anc, `baja ${n.id}`);
    }
    const par = s.parametros[c.objetivo];
    if (par) {
      const v = c.op === '+' ? par.valor + Number(c.valor) : Number(c.valor);
      if (!fin(v)) return aviso(`Valor no numérico para ${c.objetivo}.`);
      if (v === par.valor) return null;
      const de = par.valor; par.valor = v;
      return [{ nodo: par.nodo, anc: s.nodos[par.nodo] ? M.ancestros(s, par.nodo) : [RAIZ], cat: 'GEOMETRIA', param: c.objetivo,
        txt: `Δ ${c.objetivo} ${fmtN(de)}→${fmtN(v)}` }];
    }
    const n = s.nodos[c.objetivo];
    if (!n) return aviso(`Elemento desconocido: "${c.objetivo}".`);
    if (n.tipo !== 'COMPONENTE') return aviso(`${c.objetivo} no es un componente: solo se modifican componentes o parámetros.`);
    const at = ATRIB[c.atributo];
    if (!at) return aviso(`Atributo "${c.atributo}" no válido en ${c.objetivo}.`);
    let v;
    if (at.texto) {
      v = rolDe(c.valor);
      if (!(v in ROLES)) return aviso(`Rol eléctrico "${c.valor}" no válido en ${c.objetivo}.`);
    } else {
      v = c.op === '+' ? n[c.atributo] + Number(c.valor) : Number(c.valor);
      if (!fin(v)) return aviso(`Valor no numérico en ${c.objetivo}.${c.atributo}.`);
      if (['masa_g', 'potencia_w', 'capacidad_wh', 'volumen_m3'].includes(c.atributo) && v < 0) return aviso(`${at.et} de ${c.objetivo} resultaría negativa (${fmtN(v)}).`);
    }
    if (v === n[c.atributo]) return null;
    const de = n[c.atributo]; n[c.atributo] = v;
    return [{ nodo: n.id, anc: M.ancestros(s, n.id), cat: at.cat,
      txt: `Δ ${at.et.toLowerCase()} ${n.id} ${at.texto ? (de || '—') : fmtN(de)}→${at.texto ? (v || '—') : fmtN(v)}` }];
  }

  /* [1] Motor topológico */
  eventoTopologico(delta, cambios) {
    const nuevas = [];
    for (const t of this.state.pruebas) {
      const hits = cambios.filter(c => (c.param && t.parametros.includes(c.param)) ||
        (t.sensibilidad.includes(c.cat) && c.anc.some(a => t.dependencias.includes(a))));
      if (!hits.length) continue;
      const motivo = [...new Set(hits.map(h => h.txt))].join(' · ');
      if (t.estado === 'VALIDA') {
        t.estado = 'INVALIDADA'; t.eco = delta.id; t.motivo = motivo; nuevas.push(t.id);
        this.registrar('TOPO', `${t.id} ${t.nombre} → INVALIDADA (${motivo})`, 'warn');
      } else if (t.estado === 'INVALIDADA') {
        t.motivo = `${t.motivo} · ${delta.id}: ${motivo}`;
      } else {
        t.afectada = delta.id;
        this.registrar('TOPO', `${t.id} ${t.nombre} (pendiente) afectada por ${delta.id}.`, 'info');
      }
    }
    if (!nuevas.length) this.registrar('TOPO', 'Sin pruebas V&V nuevas invalidadas.', 'ok');
    return nuevas;
  }

  /* [2] Mercado SWaP · dos mercados independientes: masa (g) y volumen (m³). */
  trad(mag = 'masa') { return mag === 'vol' ? this.tradingVol : this.trading; }
  presupuesto(mag = 'masa') {
    const A = M.agregados(this.state), kA = mag === 'vol' ? 'asignacion_vol_m3' : 'asignacion_g', kM = mag === 'vol' ? 'vol' : 'masa';
    return M.sistemas(this.state).filter(s => fin(s[kA])).map(s => ({
      id: s.id, nombre: s.nombre, masa: A[s.id][kM], asig: s[kA],
      deficit: Math.max(0, A[s.id][kM] - s[kA]), margen: Math.max(0, s[kA] - A[s.id][kM]) }));
  }

  recalcularTrading(mag = 'masa') {
    const P = this.presupuesto(mag), eps = mag === 'vol' ? 1e-12 : 1e-9;
    const def = P.reduce((a, x) => a + x.deficit, 0), mar = P.reduce((a, x) => a + x.margen, 0);
    const prev = this.trad(mag).estado;
    let est;
    if (def <= eps) est = (prev === 'INACTIVO' || prev === 'RESUELTO') ? prev : 'RESUELTO';
    else if (mar + eps < def) est = 'IMPOSIBLE';
    else if (prev === 'FALLIDO') est = 'FALLIDO';
    else est = 'ABIERTO';
    if (mag === 'vol') this.tradingVol = { estado: est, deficit_m3: def, margen_m3: mar };
    else this.trading = { estado: est, deficit_g: def, margen_g: mar };
    return { prev, est };
  }

  eventoSWaP() {
    const k = M.metricas(this.state);
    for (const mag of ['masa', 'vol']) {
      const V = mag === 'vol', f = x => V ? UV.f(x) : fmt(x, 1) + ' g', et = V ? 'volumen' : 'masa';
      const { prev, est } = this.recalcularTrading(mag), tr = this.trad(mag);
      const def = V ? tr.deficit_m3 : tr.deficit_g, mar = V ? tr.margen_m3 : tr.margen_g;
      for (const p of this.presupuesto(mag))
        if (p.deficit > 0) this.registrar('SWAP', `${p.nombre} en DÉFICIT de ${et}: ${f(p.masa)} / asignación ${f(p.asig)} (−${f(p.deficit)})`, 'err');
      if (est === 'INACTIVO') { if (!V) this.registrar('SWAP', 'Presupuesto de masa dentro de asignaciones.', 'ok'); continue; }
      if (est === 'ABIERTO' && prev !== 'ABIERTO') this.registrar('SWAP', `Trading de ${et} ABIERTO: déficit ${f(def)}, margen donante ${f(mar)}`, 'warn');
      if (est === 'IMPOSIBLE') this.registrar('SWAP', `Trading de ${et} IMPOSIBLE: margen donante ${f(mar)} < déficit ${f(def)}`, 'err');
      if (est === 'RESUELTO' && prev !== 'RESUELTO') this.registrar('SWAP', `Sin déficit de ${et} pendiente.`, 'ok');
    }
    if (k.masa > k.mtow) this.registrar('SWAP', `Masa total ${fmt(k.masa, 1)} g supera el MTOW ${fmt(k.mtow)} g`, 'err');
    if (k.volMax > 0 && k.vol > k.volMax + 1e-12) this.registrar('SWAP', `Volumen total ${UV.f(k.vol)} supera el volumen máximo ${UV.f(k.volMax)}`, 'err');
    if (k.elec.deficit) this.registrar('ELEC', 'Déficit eléctrico: la generación/almacenamiento no cubre la demanda.', 'err');
    else if (k.elec.insuficiente) this.registrar('ELEC', `Margen eléctrico por debajo del mínimo (${fmt(k.elec.min)} %).`, 'warn');
  }

  ceder(donId, recId, g, mag = 'masa') {
    const V = mag === 'vol', P = this.presupuesto(mag), D = P.find(p => p.id === donId), R = P.find(p => p.id === recId);
    if (!D || !R) return;
    const q = Topes.deAsignacion(this.state, recId, V ? 'volumen' : 'masa'), quiere = Math.min(g, D.margen, R.deficit), x = q ? Math.max(0, Math.min(quiere, q.libre)) : quiere, f = v => V ? UV.f(v) : fmt(v, 1) + ' g';
    if (q && Topes.pasa(quiere, q.libre)) this.registrar('SWAP', `${R.nombre} llega al tope de ${q.tope.id} (${f(q.tope.valor)}): faltan ${f(R.deficit - x)}. Para pasar de ahí hay que cambiar el requisito.`, 'warn');
    if (!(x > 0)) { this.registrar('SWAP', `Cesión ${D.nombre} → ${R.nombre} sin efecto.`, 'warn'); return; }
    const kA = V ? 'asignacion_vol_m3' : 'asignacion_g';
    this.state.nodos[donId][kA] -= x;
    this.state.nodos[recId][kA] += x;
    this.registrar('SWAP', `${D.nombre} cede ${f(x)} de asignación de ${V ? 'volumen' : 'masa'} a ${R.nombre}`, 'info');
    const { prev, est } = this.recalcularTrading(mag);
    if (est === 'RESUELTO' && prev !== 'RESUELTO') this.registrar('SWAP', `Déficit de ${V ? 'volumen' : 'masa'} cubierto: trading RESUELTO.`, 'ok');
  }

  autoTrading(mag = 'masa') {
    for (const r of this.presupuesto(mag).filter(p => p.deficit > 0)) {
      const donantes = this.presupuesto(mag).filter(p => p.id !== r.id && p.margen > 0).sort((a, b) => b.margen - a.margen);
      for (const d of donantes) {
        const rr = this.presupuesto(mag).find(p => p.id === r.id);
        if (rr.deficit <= 0) break;
        this.ceder(d.id, r.id, Infinity, mag);
      }
    }
  }

  cerrarTrading(mag = 'masa') {
    const tr = this.trad(mag), V = mag === 'vol';
    if (tr.estado !== 'ABIERTO') return;
    tr.estado = 'FALLIDO';
    this.registrar('SWAP', `Ventana de trading de ${V ? 'volumen' : 'masa'} cerrada SIN acuerdo (déficit ${V ? UV.f(tr.deficit_m3) : fmt(tr.deficit_g, 1) + ' g'}).`, 'err');
  }
  /* El CCB reabre los mercados fallidos (masa, volumen o ambos). */
  reabrirTrading() {
    for (const mag of ['masa', 'vol']) {
      const tr = this.trad(mag);
      if (tr.estado !== 'FALLIDO') continue;
      tr.estado = 'ABIERTO';
      this.recalcularTrading(mag);
      this.registrar('ESC', `CCB reabre la ventana de trading de ${mag === 'vol' ? 'volumen' : 'masa'}.`, 'info');
    }
  }
  revertir() {
    if (typeof window !== 'undefined' && window.VERTICE_CFG && this.esc.bloqueado && !window.VERTICE_CFG.esCCB()) { this.registrar('ESC', 'Con la autonomía L2 bloqueada, solo un miembro del CCB puede revertir.', 'warn'); return null; }
    const snap = this.historial.pop();
    if (!snap) return null;
    this.state = snap.state; this.trading = snap.trading;
    if (snap.tradingVol) this.tradingVol = snap.tradingVol; else this.recalcularTrading('vol');
    this.registrar('ESC', `CCB revierte ${snap.eco}: configuración y evidencias V&V restauradas.`, 'warn');
    return snap.eco;
  }
  /* Con Arquitectura en el proyecto hay que decir si la decisión la cambia (cambiaArquitectura: true | false) y, si es que sí,
     citar un ADR aceptado. El acta es el registro del CCB; el ADR se decide allí. */
  disposicion({ cambiaArquitectura = null, adr = null } = {}) {
    if (!this.esc.bloqueado || this.esc.nivelActual !== 'L2') return false;
    if (typeof window !== 'undefined' && window.VERTICE_CFG && !window.VERTICE_CFG.esCCB()) { this.registrar('ESC', 'Solo un miembro del CCB puede registrar la disposición.', 'warn'); return false; }
    const adrs = typeof window !== 'undefined' && window.VERTICE_CFG?.adrs?.();
    if (adrs && (typeof cambiaArquitectura !== 'boolean' || (cambiaArquitectura && !adrs.some(x => x.id === adr)))) { this.registrar('ESC', 'La disposición no se registra: di si cambia la arquitectura y, si la cambia, cita su ADR aceptado.', 'warn'); return false; }
    this.registrar('ESC', `Disposición de la revisión ${this.esc.nivel} (${NIVELES[this.esc.nivel].ambito}) registrada. Autonomía L2 restaurada.`, 'ok');
    this.esc = escInicial();
    return true;
  }

  /* [3] Escalamiento (reglas documentadas en la cabecera del motor) */
  evaluarEscalamiento() {
    const k = M.metricas(this.state), e = k.elec, tv = this.tradingVol;
    const T0 = this.trading.estado === 'ABIERTO';
    const T1 = this.trading.estado === 'FALLIDO' || this.trading.estado === 'IMPOSIBLE';
    const fueraX = Math.abs(k.desv) > k.tol;
    const fueraY = k.latTol > 0 && Math.abs(k.y) > k.latTol;
    const T2 = fueraX || fueraY, T3 = k.masa > k.mtow, T5 = e.deficit, T4 = e.insuficiente;
    const T6 = tv.estado === 'ABIERTO', T7 = tv.estado === 'FALLIDO' || tv.estado === 'IMPOSIBLE';
    const T8 = k.volMax > 0 && k.vol > k.volMax + 1e-12;
    const enDef = k.sistemas.filter(s => s.deficit > 0).map(s => s.nombre).join(', ');
    const enDefV = k.sistemas.filter(s => s.deficitVol > 0).map(s => s.nombre).join(', ');
    const activos = [];
    if (T1) activos.push(`[L0] T1 · Déficit de masa no resuelto entre sistemas: ${fmt(this.trading.deficit_g, 1)} g en ${enDef} (trading ${this.trading.estado})`);
    if (fueraX) activos.push(`[L0] T2 · CdG X ${fmt(k.cdg, 2)} % fuera de ${fmt(this.state.aeronave.cdgIdeal_pct, 1)} ± ${fmt(k.tol, 1)} % (Δ ${fmtS(k.desv, 2)})`);
    if (fueraY) activos.push(`[L0] T2 · CdG lateral Y ${fmtS(k.y, 1)} mm fuera de ± ${fmt(k.latTol, 1)} mm`);
    if (T3) activos.push(`[L0] T3 · Masa total ${fmt(k.masa, 1)} g > MTOW ${fmt(k.mtow)} g (+${fmt(k.masa - k.mtow, 1)} g)`);
    if (T5) activos.push(`[L0] T5 · Déficit eléctrico: ${e.deficitP ? `demanda ${fmt(e.dem)} W > disponible ${fmt(e.disp)} W` : `energía requerida ${fmt(e.eReq, 1)} Wh > batería ${fmt(e.cap, 1)} Wh`}`);
    if (T7) activos.push(`[L0] T7 · Déficit de volumen no resuelto entre sistemas: ${UV.f(tv.deficit_m3)} en ${enDefV} (trading ${tv.estado})`);
    if (T8) activos.push(`[L0] T8 · Volumen total ${UV.f(k.vol)} > volumen máximo ${UV.f(k.volMax)} (+${UV.f(k.vol - k.volMax)})`);
    if (T4) activos.push(`[L1] T4 · Margen eléctrico insuficiente: potencia ${fmtS(e.margenP, 0)} %, energía ${fmtS(e.margenE, 0)} % (mín. ${fmt(e.min)} %)`);
    if (T0) activos.push(`[L1] T0 · ${enDef} supera su asignación de masa: déficit ${fmt(this.trading.deficit_g, 1)} g, cubrible con margen de otros sistemas (trading abierto)`);
    if (T6) activos.push(`[L1] T6 · ${enDefV} supera su asignación de volumen: déficit ${UV.f(tv.deficit_m3)}, cubrible con margen de otros sistemas (trading abierto)`);
    // Nivel que enclava (todo salvo T0 y T6) y nivel requerido actual.
    const nivelEnc = (T1 || T2 || T3 || T5 || T7 || T8) ? 'L0' : T4 ? 'L1' : 'L2';
    const nivel = RANGO[nivelEnc] >= RANGO.L1 ? nivelEnc : ((T0 || T6) ? 'L1' : 'L2');
    this.esc.activos = activos;
    this.esc.nivelActual = nivel;
    if (RANGO[nivelEnc] > RANGO[this.esc.nivel]) {
      this.esc.nivel = nivelEnc; this.esc.bloqueado = true;
      this.registrar('ESC', `ESCALAMIENTO A ${nivelEnc} (${NIVELES[nivelEnc].ambito}) — autonomía L2 BLOQUEADA`, 'err');
    }
    if (this.esc.bloqueado) for (const x of activos) if (!this.esc.motivos.includes(x)) this.esc.motivos.push(x);
    return { nivel, activos };
  }

  /* Valoración en seco (what-if): no modifica este motor. */
  valorar(deltas) {
    const sim = MotorCascada.clonar(this);
    const antes = M.metricas(this.state);
    const previas = new Map(this.state.pruebas.map(t => [t.id, t]));
    for (const d of deltas) sim.aplicarDelta(d, { guardar: false });
    const despues = M.metricas(sim.state);
    delete antes.A; delete despues.A;
    const invalidadas = sim.state.pruebas.filter(t => t.estado === 'INVALIDADA' && previas.get(t.id)?.estado !== 'INVALIDADA')
      .map(t => ({ id: t.id, nombre: t.nombre, motivo: t.motivo }));
    const afectadas = sim.state.pruebas.filter(t => t.estado === 'PENDIENTE' && t.afectada && t.afectada !== previas.get(t.id)?.afectada)
      .map(t => ({ id: t.id, nombre: t.nombre }));
    const trading = { ...sim.trading }, tradingVol = { ...sim.tradingVol };
    const nivelOpt = sim.esc.nivelActual;
    let nivelPes = nivelOpt, activos = [...sim.esc.activos];
    if (sim.trading.estado === 'ABIERTO' || sim.tradingVol.estado === 'ABIERTO') {
      if (sim.trading.estado === 'ABIERTO') sim.trading.estado = 'FALLIDO';
      if (sim.tradingVol.estado === 'ABIERTO') sim.tradingVol.estado = 'FALLIDO';
      const r = sim.evaluarEscalamiento();
      nivelPes = r.nivel; activos = r.activos;
    }
    const avisos = sim.log.filter(l => l.etapa === 'CAD' && l.nivel === 'warn').map(l => l.msg).reverse();
    return { ecos: deltas.map(d => d.id), antes, despues, invalidadas, afectadas, trading, tradingVol, nivelOpt, nivelPes, activos, avisos,
      ...Topes.comparar(this.state, sim.state), bloqueadoActual: this.esc.bloqueado, nivelLatch: this.esc.nivel, obsoleto: false };
  }

  /* ---- Definición de pruebas V&V (no es un cambio de diseño) ----
     La definición se aplica a la línea base, al estado actual y a los
     snapshots de reversión; el estado (válida/invalidada) es del estado actual. */
  guardarPrueba(def, idOrig) {
    const campos = ({ id, nombre, metodo, requisito, dependencias, parametros, sensibilidad }) => ({ id, nombre, metodo, requisito, dependencias, parametros, sensibilidad });
    const destinos = [this.base, this.state, ...this.historial.map(h => h.state)];
    for (const m of destinos) {
      const i = m.pruebas.findIndex(t => t.id === (idOrig ?? def.id));
      if (i >= 0) m.pruebas[i] = { ...m.pruebas[i], ...campos(def) };
      else m.pruebas.push({ ...campos(def), estado: def.estado, motivo: null, eco: null });
    }
    const t = this.state.pruebas.find(x => x.id === def.id);
    if (t && def.estado && t.estado !== def.estado) { t.estado = def.estado; if (def.estado !== 'INVALIDADA') { t.motivo = null; t.eco = null; } }
    this.registrar('VV', `${idOrig ? 'Prueba actualizada' : 'Prueba creada'}: ${def.id} ${def.nombre}`, 'info');
  }
  eliminarPrueba(id) {
    for (const m of [this.base, this.state, ...this.historial.map(h => h.state)]) m.pruebas = m.pruebas.filter(t => t.id !== id);
    this.registrar('VV', `Prueba eliminada: ${id}`, 'warn');
  }
  marcarPrueba(id, estado) {
    const t = this.state.pruebas.find(x => x.id === id);
    if (!t) return;
    t.estado = estado; t.motivo = null; t.eco = null; delete t.afectada;
    this.registrar('VV', `${id} marcada como ${ESTADOS_VV[estado].toUpperCase()}${estado === 'VALIDA' ? ' (re-ejecutada / evidencia aceptada)' : ''}.`, estado === 'VALIDA' ? 'ok' : 'info');
  }

  /* Sustituye la línea base y REAPLICA en orden los ECO ya aplicados.
     El trading manual y las disposiciones se descartan: la cascada se
     re-evalúa desde cero sobre la nueva base. */
  rebase(nueva, aplicados = [], desc = '') {
    const log = this.log, f = new MotorCascada(nueva);
    this.base = f.base; this.state = f.state; this.trading = f.trading; this.tradingVol = f.tradingVol; this.esc = f.esc; this.historial = [];
    this.log = [...f.log, ...log].slice(0, 150);
    this.registrar('SYS', `Línea base editada${desc ? ': ' + desc : ''}.`, 'info');
    if (aplicados.length) this.registrar('SYS', `Reaplicando ${aplicados.length} ECO sobre la nueva línea base.`, 'info');
    for (const d of aplicados) this.aplicarDelta(d);
  }
}

