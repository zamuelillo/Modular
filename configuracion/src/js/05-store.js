/* ===== Store: único punto de verdad compartido por los componentes ==== */
const Store = {
  ev: new EventTarget(),
  motor: null, fuente: '', cola: [], uid: 0, acumulado: null, formResultado: null, asistente: null, arbol: null,
  proyecto: { equipo: [], activa: null }, notaPendiente: '', adrPendiente: null,
  on(t, f) { this.ev.addEventListener(t, f); },
  off(t, f) { this.ev.removeEventListener(t, f); },
  emit(t = 'cambio', detail = {}) { this.ev.dispatchEvent(new CustomEvent(t, { detail })); if (t === 'cambio') this.guardar(); },
  ir(tab) { this.emit('ir', { tab }); },
  invalidarValoraciones() {
    for (const i of this.cola) if (i.resultado) i.resultado.obsoleto = true;
    for (const r of [this.acumulado, this.formResultado]) if (r) r.obsoleto = true;
  },
  /* Cualquier cambio del motor pasa por aquí: invalida valoraciones y notifica. */
  mutar(fn) {
    const a = Registro.captura(this.motor);
    const r = fn(this.motor);
    this.motor.evaluarEscalamiento();
    Registro.cambios(a, Registro.captura(this.motor), this.notaPendiente, this.adrPendiente); this.notaPendiente = ''; this.adrPendiente = null;
    this.invalidarValoraciones();
    this.emit();
    return r;
  },
  cargarBase(modelo, fuente, extra = {}) {
    if (typeof EN_MODULAR !== 'undefined' && EN_MODULAR) modelo = { ...modelo, pruebas: [] };
    if (Topes.v) { modelo = clone(modelo); Topes.imponerModelo(Topes.v, modelo); }
    const log = this.motor?.log ?? [];
    this.motor = new MotorCascada(modelo);
    this.motor.log = [...this.motor.log, ...log].slice(0, 150);
    this.motor.registrar('SYS', `Línea base cargada: ${fuente}`, 'info');
    this.fuente = fuente;
    const lb = this.versionar(`Carga: ${fuente}`, extra);
    Registro.anotar('LINEA_BASE', `${lb ? lb.codigo + ' · ' : ''}Línea base cargada: ${fuente} · nace en ${this.motor.esc.nivelActual}`,
      { codigo: lb?.codigo ?? null, huella: lb?.huella ?? null, origen: fuente, nivel: this.motor.esc.nivelActual, ...(extra.ecos ? { ecos: extra.ecos } : {}), ...Registro.resumenBase(this.motor.base) });
    for (const i of this.cola) { if (i.estado !== 'EN_ESPERA') i.estado = 'PENDIENTE'; i.resultado = null; }
    this.acumulado = this.formResultado = null;
    this.emit();
  },
  restaurarBase() {
    const log = this.motor.log;
    this.motor = new MotorCascada(this.motor.base);
    this.motor.log = [...this.motor.log, ...log].slice(0, 150);
    this.motor.registrar('SYS', 'Línea base restaurada: variaciones aplicadas y trading descartados.', 'info');
    Registro.anotar('LINEA_BASE', 'Línea base restaurada: se descartan los ECO aplicados y el trading', { origen: this.fuente });
    for (const i of this.cola) if (!['PENDIENTE', 'EN_ESPERA'].includes(i.estado)) { i.estado = 'PENDIENTE'; i.resultado = null; }
    this.invalidarValoraciones();
    this.emit();
  },
  /* Guarda una línea base editada. `ren`/`renP` = renombrados de id
     (base → nuevo) para nodos y parámetros: se trasladan a los ECO de la
     cola y a los ya aplicados, que se reaplican sobre la nueva base. */
  guardarBase(nueva, ren = {}, renP = {}, desc = '') {
    const viejaBase = this.motor.base;
    if (Topes.v) Topes.imponerModelo(Topes.v, nueva);
    const remap = d => ({ ...clone(d), cambios: d.cambios.map(c => {
      const o = { ...c };
      o.objetivo = (c.accion === 'MOD' && viejaBase.parametros[c.objetivo]) ? (renP[c.objetivo] ?? c.objetivo) : (ren[c.objetivo] ?? c.objetivo);
      if (c.padre) o.padre = ren[c.padre] ?? c.padre;
      return o; }) });
    const aplicados = this.motor.historial
      .map(h => h.delta ?? this.cola.find(i => i.delta.id === h.eco && i.estado === 'APLICADO')?.delta)
      .filter(Boolean).map(remap);
    for (const i of this.cola) i.delta = remap(i.delta);
    const a = Registro.captura(this.motor);
    this.motor.rebase(nueva, aplicados, desc);
    const lb = this.versionar(`Edición: ${desc}`);
    Registro.anotar('LINEA_BASE', `${lb ? lb.codigo + ' · ' : ''}Línea base editada: ${desc}${aplicados.length ? ` · ${aplicados.length} ECO reaplicados` : ''}`,
      { codigo: lb?.codigo ?? null, huella: lb?.huella ?? null, reaplicados: aplicados.map(d => d.id), ...Registro.resumenBase(this.motor.base) });
    Registro.cambios(a, Registro.captura(this.motor));
    this.invalidarValoraciones();
    this.emit();
    return aplicados.length;
  },
  /* Asume los límites vigentes de los requisitos: nueva línea base que los cita, sin rehacerla (se conservan los ECO aplicados,
     las cesiones y lo que haya sin publicar en el árbol). Devuelve cuántos cambios; 0 si ya estaban o no se puede guardar. */
  asumirLimites() {
    const T = Topes.v, mo = this.motor; if (!T || !mo || !Topes.cfg.puedeEditar()) return 0;
    const base = clone(mo.base), a = Registro.captura(mo), cs = [...new Set([...Topes.imponerModelo(T, base), ...Topes.pendientes()])];
    if (!cs.length) return 0;
    const arbol = this.arbol, alDia = arbol && arbol.publicado?.snap === Arbol.snapDe(mo.base);
    mo.base = base;
    for (const m of [mo.state, ...mo.historial.map(h => h.state)]) Topes.imponerModelo(T, m);
    if (arbol) { Topes.imponerArbol(T, arbol); if (alDia) { arbol.publicado.snap = Arbol.snapDe(base); Arbol._b = base; } Arbol.guardar(); }
    const desc = `Límites de requisitos: ${cs.join(' · ')}`;
    mo.registrar('SYS', desc, 'info'); mo.eventoSWaP(); mo.evaluarEscalamiento();
    const lb = this.versionar(desc);
    Registro.anotar('LINEA_BASE', `${lb ? lb.codigo + ' · ' : ''}${desc}`, { codigo: lb?.codigo ?? null, huella: lb?.huella ?? null, requisitos: true, ...Registro.resumenBase(base) });
    Registro.cambios(a, Registro.captura(mo));
    this.invalidarValoraciones(); this.emit(); this.emit('arbol');
    return cs.length;
  },
  encolar(delta) { this.cola.push({ uid: ++this.uid, delta, estado: 'PENDIENTE', resultado: null }); this.acumulado = null; this.emit(); },
  valorar(deltas) { return this.motor.valorar(clone(deltas)); },
  aplicar(item) {
    if (item.estado === 'APLICADO') return;
    if (Topes.sinLeer) { this.motor.registrar('SYS', `${item.delta.id} no se aplica: no se han podido leer los requisitos.`, 'warn'); return this.emit(); }
    const v = Topes.v ? this.valorar([item.delta]) : null;
    if (v?.requisitos.length) {   // tampoco el CCB: el límite es del requisito
      this.motor.registrar('ESC', `${item.delta.id} no se aplica: no cabe en ${v.requisitos.map(r => r.id).join(', ')}. Hay que solicitar el cambio al requisito.`, 'err');
      item.resultado = v; return this.emit();
    }
    if (this.motor.esc.bloqueado && !v?.alivia) {
      this.motor.registrar('ESC', `${item.delta.id} rechazado: autonomía L2 bloqueada (escalado a ${this.motor.esc.nivel}).`, 'err');
      item.estado = 'RECHAZADO';
      Registro.anotar('ECO_RECHAZADO', `${item.delta.id} «${item.delta.titulo}» rechazado: autonomía L2 bloqueada (escalado a ${this.motor.esc.nivel})`, { eco: item.delta.id });
    } else {
      const a = Registro.captura(this.motor);
      this.motor.aplicarDelta(clone(item.delta));
      item.estado = 'APLICADO';
      Registro.anotar('ECO_APLICADO', `${item.delta.id} «${item.delta.titulo}» aplicado · ${item.delta.cambios.length} cambio(s) · nivel ${this.motor.esc.nivelActual}`,
        { eco: item.delta.id, cambios: item.delta.cambios, nivel: this.motor.esc.nivelActual });
      Registro.cambios(a, Registro.captura(this.motor));
    }
    item.resultado = null;
    this.invalidarValoraciones();
    this.emit();
  },
  /* Pide a Requisitos el cambio de los límites en los que no cabe la ECO, que queda en espera. */
  async solicitar(item, motivo) {
    const rs = Topes.v ? this.valorar([item.delta]).requisitos : []; if (!rs.length) return;
    if (!String(motivo || '').trim()) throw new Error('escribe el motivo del cambio');
    await this.cerrarSolicitudes(item);
    item.solicitudes = await Topes.cfg.solicitar(rs.map(r => ({ eco: item.delta.id, titulo: item.delta.titulo, motivo: motivo.trim(), id: r.id, ref: r.ref, codigo: r.codigo, magnitud: r.magnitud, actual: r.limite, necesario: r.necesario, origen: r.origen })));
    item.estado = 'EN_ESPERA'; delete item.motivoReq;
    Registro.anotar('SOLICITUD_REQ', `${item.delta.id} «${item.delta.titulo}» en espera de ${rs.map(r => `${r.id} (${Topes.f(r.magnitud, r.limite)} → ${Topes.f(r.magnitud, r.necesario)})`).join(', ')}: ${motivo.trim()}`, { eco: item.delta.id, requisitos: rs.map(r => r.id) });
    this.emit();
  },
  /* Cierra en Requisitos lo que siga sin respuesta. */
  async cerrarSolicitudes(item, r = { estado: 'no procede', texto: 'Retirada por Configuración.' }) {
    const us = (item.solicitudes || []).filter(u => !Topes.cfg?.respuesta?.(u)); delete item.solicitudes;
    if (us.length) await Topes.cfg?.cerrar?.(us, r);
  },
  /* Vuelve a mirar las ECO en espera con los requisitos vigentes: vale el requisito aprobado, no lo que diga el mensaje. */
  revisarEsperas() {
    if (!Topes.v || !Topes.cfg.puedeEditar()) return;
    let n = 0;
    for (const it of this.cola.filter(i => i.estado === 'EN_ESPERA')) {
      const no = (it.solicitudes || []).map(u => Topes.cfg.respuesta(u)).find(r => ['rechazada', 'no procede'].includes(r?.estado));
      if (!this.valorar([it.delta]).requisitos.length) {
        it.estado = 'PENDIENTE'; this.cerrarSolicitudes(it, { estado: 'aceptada', texto: 'El requisito vigente ya admite la variación.' }).catch(() => { });
        Registro.anotar('SOLICITUD_REQ', `${it.delta.id}: el requisito vigente ya la admite; se puede aplicar`, { eco: it.delta.id });
      } else if (no) {
        it.estado = 'RECHAZADA_REQ'; it.motivoReq = no.texto || '';
        Registro.anotar('SOLICITUD_REQ', `${it.delta.id} rechazada por Requisitos: ${it.motivoReq || 'sin motivo'}`, { eco: it.delta.id });
      } else continue;
      it.resultado = null; n++;
    }
    if (n) this.emit();
  },
  revertir() {
    const a = Registro.captura(this.motor);
    const eco = this.motor.revertir();
    if (eco) Registro.anotar('ECO_REVERTIDO', `${eco} revertido: configuración y evidencias V&V restauradas`, { eco });
    if (eco) {
      const it = [...this.cola].reverse().find(i => i.delta.id === eco && i.estado === 'APLICADO');
      if (it) { it.estado = 'PENDIENTE'; it.resultado = null; }
    }
    this.motor.evaluarEscalamiento();
    Registro.cambios(a, Registro.captura(this.motor));
    this.invalidarValoraciones();
    this.emit();
  },
  proponer(id, atributo) { this.emit('proponer', { id, atributo }); this.ir('var'); },
  /* Instantánea serializable de la sesión (sin valoraciones, que se recalculan). */
  sesion() {
    return { v: 3, fuente: this.fuente, uid: this.uid, guardado: new Date().toISOString(), motor: this.motor.toJSON(),
      cola: this.cola.map(({ uid, delta, estado, solicitudes, motivoReq }) => ({ uid, delta, estado, solicitudes, motivoReq })) };
  },
  guardar() { const o = this.sesion(); DB.guardar('sesion', o); Diario.registrar(o); },
  /* Cada línea base cargada o guardada queda como versión con su ficha: código LB-nnn correlativo,
     huella SHA-256 del contenido, ECO incorporados y campos opcionales (título, motivo, aprobación).
     En modo práctica no se crean versiones. */
  versionar(desc, extra = {}) {
    if (typeof Manual !== 'undefined' && Manual.s?.practica) return null;
    this.proyecto.lbSeq = (this.proyecto.lbSeq || 0) + 1; DB.guardar('proyecto', this.proyecto);
    const base = clone(this.motor.base), codigo = 'LB-' + String(this.proyecto.lbSeq).padStart(3, '0'), huella = sha256(JSON.stringify(base));
    DB.agregarVersion({ fecha: new Date().toISOString(), fuente: this.fuente, desc, base, codigo, huella, ecos: extra.ecos || [], titulo: '', motivo: '', aprobada: null });
    return { codigo, huella };
  },
  /* Restaura una sesión serializada (BD, migración o copia de seguridad). */
  cargarSesion(o) {
    if (!((o?.v === 2 || o?.v === 3) && o.motor?.state?.nodos && o.motor?.base?.aeronave)) return false;
    this.motor = MotorCascada.desdeJSON(o.motor);
    if (o.v === 2) {   // sesión con la escala antigua (L0 = autonomía): se re-evalúa con la nueva
      this.motor.esc = escInicial();
      this.motor.registrar('SYS', 'Escala de niveles actualizada: L0 aeronave · L1 sistema · L2 subsistema/componente.', 'info');
      this.motor.evaluarEscalamiento();
    }
    this.fuente = o.fuente || 'sesión guardada';
    this.cola = (o.cola || []).map(i => ({ ...i, resultado: null }));
    this.uid = o.uid || this.cola.length;
    return true;
  },
  async iniciar() {
    await DB.abrir(typeof window !== 'undefined' && window.ARBITRO_ALMACEN ? await window.ARBITRO_ALMACEN : undefined);
    let o = null, migrado = false;
    try { o = await DB.get('sesion'); } catch (e) { DB.error = 'lectura: ' + (e?.message || e); }
    if (!o) { try { o = JSON.parse(LS.get(K_LEGADO.sesion) || 'null'); migrado = !!o; } catch { o = null; } }
    try { this.arbol = (await DB.get('arbol')) ?? null; } catch { this.arbol = null; }
    try { this.asistente = (await DB.get('asistente')) ?? null; } catch { this.asistente = null; }
    try { const p = await DB.get('proyecto'); if (p?.equipo) this.proyecto = p; } catch { /* sin equipo guardado */ }
    if (typeof window !== 'undefined' && window.VERTICE_CFG) this.proyecto = { ...this.proyecto, equipo: window.VERTICE_CFG.equipo(), activa: window.VERTICE_CFG.activa() };
    try { Registro.lista = (await DB.get('registro')) ?? []; } catch { Registro.lista = []; }
    if (!this.cargarSesion(o)) {
      this.motor = new MotorCascada(mockState);
      this.motor.registrar('SYS', 'Línea base demo cargada.', 'info');
      this.fuente = 'Demo interna (UAV-X7)';
      this.cola = [...DELTAS_DEMO, ...(EN_MODULAR ? [ECO_LIMITE] : [])].map(d => ({ uid: ++this.uid, delta: clone(d), estado: 'PENDIENTE', resultado: null }));
      migrado = false;
    }
    if (typeof EN_MODULAR !== 'undefined' && EN_MODULAR && this.motor.base.pruebas?.length) {   // en Modular la re-verificación la lleva el módulo V&V
      for (const m of [this.motor.base, this.motor.state, ...this.motor.historial.map(h => h.state)]) m.pruebas = [];
      this.motor.registrar('SYS', 'Pruebas V&V propias retiradas: las actividades y su re-verificación están en el módulo V&V de Modular.', 'info');
    }
    if (migrado) this.motor.registrar('SYS', `Datos migrados de localStorage a la base de datos local (${DB.modo === 'idb' ? 'IndexedDB' : DB.modo}).`, 'info');
    this.motor.registrar('SYS', `Base de datos local abierta: ${DB.modo === 'idb' ? 'IndexedDB «' + DB.nombre + '»' : DB.modo}.`, DB.modo === 'idb' ? 'ok' : 'warn');
    await DB.guardar('sesion', this.sesion());
    await Diario.iniciar(this.sesion());
    this.on('cambio', () => Arbol.alinear());
    Arbol.iniciar();
    if (!(typeof window !== 'undefined' && window.VERTICE_CFG)) Sync.iniciar().catch(e => { Sync.estado = 'error'; Sync.msg = String(e?.message || e); });
    if (migrado && DB.estado === 'ok' && DB.modo === 'idb') { LS.del(K_LEGADO.sesion); LS.del(K_LEGADO.borrador); }
    if (!(await DB.listarVersiones().catch(() => [])).length) this.versionar('Línea base inicial');
    if (!Registro.lista.length) Registro.anotar('REGISTRO_INICIADO', `Registro iniciado sobre la línea base «${this.fuente}»`, Registro.resumenBase(this.motor.base));
  }
};

