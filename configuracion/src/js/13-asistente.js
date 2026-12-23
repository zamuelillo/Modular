/* ===== <vista-asistente> (asistente de proyecto L0 → L1 → L2 → V&V) === *
 * Monta una línea base de arriba abajo, en el mismo modelo del Árbitro
 * (aeronave · sistemas · subsistemas y componentes · pruebas V&V), y
 * comprueba en cada paso que lo que se reparte cabe en el nivel de encima
 * y que la línea base nacería en L2 (sin disparadores de escalamiento).
 * Trabaja sobre su propio borrador (base de datos local, clave
 * 'asistente'): la línea base del Árbitro no cambia hasta pulsar
 * «Cargar en el Árbitro».
 * ===================================================================== */
const PASOS_AS = ['Proyecto', 'L0 · Aeronave', 'L1 · Sistemas', 'L2 · Subsistemas y componentes', 'V&V', 'Revisión'];
const aeroVacia = () => ({ programa: '', mtow_g: null, longitudReferencia_mm: null, cdgIdeal_pct: null, cdgTolerancia_pct: 2,
  cdgLateralTol_mm: 10, margenElecMin_pct: 30, autonomia_min: 60, volumenMax_m3: 0 });
const asVacio = () => ({ v: 1, paso: 0, max: 0, pol: 5, origen: '', cargado: null, m: { aeronave: aeroVacia(), nodos: {}, parametros: {}, pruebas: [] } });
const GRUPOS_AERO = [['Programa', ['programa']], ['Presupuesto de masa', ['mtow_g']],
  ['Centrado', ['longitud_referencia_mm', 'cdg_ideal_pct', 'cdg_tolerancia_pct', 'cdg_lateral_tol_mm']],
  ['Eléctrico', ['margen_electrico_min_pct', 'autonomia_min']], ['Presupuesto de volumen', ['volumen_max_m3']]];
const AYUDA_AERO = {
  programa: 'Aparece en la barra superior del Árbitro.',
  mtow_g: 'Límite que impone el requisito, no lo que pesa hoy el diseño. Es lo que se reparte entre sistemas.',
  longitud_referencia_mm: 'Longitud sobre la que se expresa el CdG en %.',
  cdg_ideal_pct: 'Posición X objetivo del CdG, en % de la longitud de referencia.',
  cdg_tolerancia_pct: 'Banda admitida alrededor del ideal. Fuera de ella → T2 → L0.',
  cdg_lateral_tol_mm: 'Desviación lateral admitida. 0 desactiva el control de Y.',
  margen_electrico_min_pct: 'Por debajo → T4 → L1. Si no se cubre la demanda → T5 → L0.',
  autonomia_min: 'Tiempo que la batería debe cubrir la demanda que no cubren los generadores.',
  volumen_max_m3: 'Volumen disponible que se reparte entre sistemas. 0 = sin control de volumen. Superarlo → T8 → L0.'
};

class VistaAsistente extends Vista {
  iniciar() {
    const o = Store.asistente;
    this.S = o?.v === 1 && o.m?.nodos && o.m?.aeronave ? o : asVacio();
    normalizarVolumen(this.S.m);
    this.armado = null; this.pideBase = false;
    this.msg = { errores: [], avisos: [], info: '' };
    this.addEventListener('click', e => this.onClick(e));
    this.addEventListener('change', e => this.onChange(e));
    Store.on('asistente-base', () => {
      if (this.sucio()) { this.pideBase = true; this.render(); }
      else this.cargarModelo(Store.motor.base, `Línea base vigente (${Store.fuente})`);
    });
  }
  get m() { return this.S.m; }
  sucio() { const m = this.m; return !!(Object.keys(m.nodos).length || m.pruebas.length || String(m.aeronave.programa ?? '').trim()); }
  guardar() { Store.asistente = this.S; clearTimeout(this._g); this._g = setTimeout(() => DB.guardar('asistente', this.S), 300); }
  limpiarMsg() { this.msg = { errores: [], avisos: [], info: '' }; }

  cargarModelo(modelo, origen) {
    const m = clone(modelo);
    m.aeronave = { ...aeroVacia(), ...m.aeronave };
    normalizarVolumen(m);
    m.parametros = m.parametros || {};
    m.pruebas = (m.pruebas || []).map(({ afectada, ...t }) => ({ ...t, motivo: null, eco: null,
      estado: t.estado === 'INVALIDADA' ? 'PENDIENTE' : t.estado }));
    this.S = { ...asVacio(), m, origen, paso: 1, max: 5, pol: this.S.pol };
    this.pideBase = false; this.armado = null;
    this.msg = { errores: [], avisos: [], info: `Borrador creado a partir de: ${origen}.` };
    this.guardar(); this.render(); window.scrollTo({ top: 0 });
  }
  ir(p) {
    this.S.paso = Math.max(0, Math.min(5, p)); this.S.max = Math.max(this.S.max, this.S.paso);
    this.armado = null; this.limpiarMsg(); this.guardar(); this.render(); window.scrollTo({ top: 0 });
  }

  /* ---------- Operaciones sobre el árbol ---------- */
  nid(pref, ancho = 0) {
    for (let i = 1; i < 1000; i++) { const id = pref + (ancho ? String(i).padStart(ancho, '0') : i); if (!this.m.nodos[id] && id !== RAIZ) return id; }
    return pref + Date.now();
  }
  renombrar(viejo, nuevo) {
    const m = this.m;
    if (!ID_RE.test(nuevo) || nuevo === RAIZ) return `Id «${nuevo}» no válido: solo letras, números, _ - .`;
    if (m.nodos[nuevo]) return `Ya existe un elemento con id ${nuevo}.`;
    const nodos = {};
    for (const [k, n] of Object.entries(m.nodos)) nodos[k === viejo ? nuevo : k] = k === viejo ? { ...n, id: nuevo } : n;
    for (const n of Object.values(nodos)) if (n.padre === viejo) n.padre = nuevo;
    for (const p of Object.values(m.parametros)) if (p.nodo === viejo) p.nodo = nuevo;
    for (const t of m.pruebas) t.dependencias = t.dependencias.map(d => d === viejo ? nuevo : d);
    m.nodos = nodos;
    return '';
  }
  eliminar(id) {
    const m = this.m, fuera = new Set([id]);
    for (let crece = true; crece;) {
      crece = false;
      for (const n of Object.values(m.nodos)) if (n.padre && fuera.has(n.padre) && !fuera.has(n.id)) { fuera.add(n.id); crece = true; }
    }
    fuera.forEach(x => delete m.nodos[x]);
    const ps = Object.keys(m.parametros).filter(k => fuera.has(m.parametros[k].nodo));
    ps.forEach(k => delete m.parametros[k]);
    for (const t of m.pruebas) { t.dependencias = t.dependencias.filter(d => !fuera.has(d)); t.parametros = t.parametros.filter(p => !ps.includes(p)); }
    return { n: fuera.size, ps };
  }
  nuevaPrueba(o = {}) {
    const ids = this.m.pruebas.map(t => t.id);
    let i = ids.length + 1, id; do { id = 'VV-' + String(i++).padStart(2, '0'); } while (ids.includes(id));
    this.m.pruebas.push({ id, nombre: '', metodo: 'E', requisito: '', estado: 'PENDIENTE', dependencias: [], parametros: [],
      sensibilidad: [...TODAS_SENS], motivo: null, eco: null, ...o });
  }

  /* ---------- Reglas de consistencia ---------- *
   * Errores de datos (M.validar) + reglas de reparto entre niveles + las
   * mismas condiciones de disparo T0–T5 del motor: la línea base debe
   * nacer en L2. Las de disparo van marcadas con escala=true.          */
  revisar() {
    const m = this.m, ac = m.aeronave, out = [], vistos = new Set();
    const add = (sev, paso, msg, escala = false) => { if (!vistos.has(msg)) { vistos.add(msg); out.push({ sev, paso, msg, escala }); } };
    const pasoDe = x => /^(SUBSISTEMA|COMPONENTE) |^Parámetro/.test(x) ? 3 : /^Prueba/.test(x) ? 4 : /^Aeronave/.test(x) ? 1 : 2;
    const v = M.validar(m);
    // L0
    if (!String(ac.programa ?? '').trim()) add('warn', 1, 'El programa no tiene nombre: es lo que aparece en la barra del Árbitro.');
    for (const d of Object.values(AERO)) if (!d.texto && !fin(ac[d.k])) add('err', 1, `Falta «${d.et}» (${d.u}).`);
    v.errores.filter(x => !/^Aeronave: falta/.test(x)).forEach(x => add('err', pasoDe(x), x));
    v.avisos.filter(x => !x.startsWith('Σ asignaciones') && !/^SISTEMA .* está vacío/.test(x) && !/sin dependencias; nunca se invalidará/.test(x))
      .forEach(x => add('warn', /está vacío/.test(x) ? 3 : pasoDe(x), x));
    if (fin(ac.cdgIdeal_pct) && (ac.cdgIdeal_pct <= 0 || ac.cdgIdeal_pct >= 100)) add('warn', 1, 'El CdG ideal debería estar entre el 0 y el 100 % de la longitud de referencia.');
    if (ac.cdgTolerancia_pct === 0) add('warn', 1, 'Tolerancia de CdG X igual a 0: cualquier desplazamiento escalará a L0.');
    const datosOk = !out.some(x => x.sev === 'err' && x.paso <= 3);
    // L1
    const sis = M.sistemas(m), mt = ac.mtow_g, conAsig = sis.filter(s => fin(s.asignacion_g));
    if (conAsig.length && fin(mt)) {
      const sa = conAsig.reduce((a, s) => a + s.asignacion_g, 0);
      if (sa > mt + 1e-6) add('err', 2, `Los sistemas tienen asignados ${fmt(sa - mt, 1)} g más que el MTOW (${fmt(sa)} de ${fmt(mt)} g).`);
      else if (sa < mt - 1e-6) add('warn', 2, `Quedan ${fmt(mt - sa, 1)} g del MTOW sin asignar: cuentan para el límite de MTOW (T3), pero el trading entre sistemas no puede cederlos.`);
    }
    const vm = ac.volumenMax_m3, conV = sis.filter(s => fin(s.asignacion_vol_m3));
    if (!(vm > 0)) { if (sis.length) add('info', 1, 'Sin volumen máximo: el volumen queda fuera del arbitraje (no habrá trading de volumen ni T8).'); }
    else if (conV.length) {
      const sv = conV.reduce((a, s) => a + s.asignacion_vol_m3, 0);
      if (sv > vm + 1e-12) add('err', 2, `Los sistemas tienen asignado ${UV.f(sv - vm)} más de volumen que el volumen máximo (${UV.f(sv)} de ${UV.f(vm)}).`);
      else if (sv < vm - 1e-12) add('warn', 2, `Quedan ${UV.f(vm - sv)} del volumen máximo sin asignar: cuentan para T8, pero el trading de volumen no puede cederlos.`);
    } else if (sis.length) add('warn', 2, 'Hay volumen máximo pero ningún sistema tiene asignación de volumen: no habrá trading de volumen.');
    // L2
    const comps = M.componentes(m);
    for (const s of sis) if (!comps.some(c => M.sistemaDe(m, c.id) === s.id)) add('err', 3, `«${s.nombre || s.id}» no tiene componentes: nadie consume su asignación.`);
    const k = M.metricas(m);
    if (datosOk && comps.length) {
      for (const s of k.sistemas) {
        if (s.asig === null) continue;
        if (s.deficit > 1e-9) add('err', 3, `«${s.nombre}» pesa ${fmt(s.masa, 1)} g y tiene asignados ${fmt(s.asig, 1)} g: nacería en déficit (${fmt(s.deficit, 1)} g) y abriría trading en L1.`, true);
        else if (s.margen < 1e-9 && s.masa > 0) add('info', 3, `«${s.nombre}» no tiene margen propio: cualquier aumento de masa abrirá trading.`);
      }
      for (const s of k.sistemas) if (s.asigVol !== null && s.deficitVol > 1e-12)
        add('err', 3, `«${s.nombre}» ocupa ${UV.f(s.vol)} y tiene asignado ${UV.f(s.asigVol)}: nacería en déficit de volumen (${UV.f(s.deficitVol)}) y abriría trading de volumen en L1.`, true);
      if (k.deficitVol > 1e-12 && k.margenVol + 1e-12 < k.deficitVol) add('err', 3, `El margen de volumen del resto de sistemas (${UV.f(k.margenVol)}) no cubre el déficit (${UV.f(k.deficitVol)}): trading imposible → T7 → L0.`, true);
      if (k.volMax > 0) {
        const lv = k.volMax - k.vol;
        if (lv < -1e-12) add('err', 3, `El volumen total (${UV.f(k.vol)}) supera el volumen máximo en ${UV.f(-lv)} → T8 → L0.`, true);
        else if (lv < 0.05 * k.volMax) add('warn', 3, `Margen de volumen de la aeronave en ${fmt(100 * lv / k.volMax, 1)} %: por debajo del 5 % de contingencia.`);
      }
      if (k.deficit > 1e-9 && k.margen + 1e-9 < k.deficit) add('err', 3, `El margen del resto de sistemas (${fmt(k.margen, 1)} g) no cubre el déficit (${fmt(k.deficit, 1)} g): trading imposible → T1 → L0.`, true);
      const libre = k.mtow - k.masa;
      if (libre < 0) add('err', 3, `La masa total (${fmt(k.masa, 1)} g) supera el MTOW en ${fmt(-libre, 1)} g → T3 → L0.`, true);
      else if (libre < 0.05 * k.mtow) add('warn', 3, `Margen de masa de la aeronave en ${fmt(100 * libre / k.mtow, 1)} %: por debajo del 5 % de contingencia.`);
      else if (libre < 0.10 * k.mtow) add('info', 3, `Margen de masa de la aeronave en ${fmt(100 * libre / k.mtow, 1)} %: entre el 5 y el 10 %, a vigilar.`);
      if (k.masa > 0) {
        if (Math.abs(k.desv) > k.tol) add('err', 3, `CdG X en ${fmt(k.cdg, 2)} %: fuera de ${fmt(ac.cdgIdeal_pct, 1)} ± ${fmt(k.tol, 1)} % (Δ ${fmtS(k.desv, 2)}) → T2 → L0. Revisa las posiciones X.`, true);
        else if (k.tol > 0 && Math.abs(k.desv) > 0.75 * k.tol) add('warn', 3, `CdG X en ${fmt(k.cdg, 2)} %: usa el ${fmt(100 * Math.abs(k.desv) / k.tol, 0)} % de la tolerancia.`);
        if (k.latTol > 0 && Math.abs(k.y) > k.latTol) add('err', 3, `CdG lateral en ${fmtS(k.y, 1)} mm: fuera de ± ${fmt(k.latTol, 1)} mm → T2 → L0. Revisa las posiciones Y.`, true);
      }
      const e = k.elec;
      if (e.dem <= 0) add('info', 3, 'Sin cargas eléctricas: el balance eléctrico no se evalúa.');
      else if (e.deficit) add('err', 3, e.deficitP ? `Demanda de ${fmt(e.dem)} W mayor que la potencia disponible (${fmt(e.disp)} W) → T5 → L0.`
        : `La batería (${fmt(e.cap, 1)} Wh) no cubre los ${fmt(e.eReq, 1)} Wh de la autonomía requerida → T5 → L0.`, true);
      else if (e.insuficiente) add('err', 3, `Margen eléctrico por debajo del ${fmt(e.min)} %: potencia ${fmtS(e.margenP, 0)} %, energía ${fmtS(e.margenE, 0)} % → T4 → L1.`, true);
    } else if (sis.length && !datosOk) add('info', 3, 'Masa, volumen, CdG y balance eléctrico se comprobarán cuando no falten datos en L0–L2.');
    // V&V
    if (!m.pruebas.length) add('warn', 4, 'Sin pruebas, el Árbitro no podrá avisar de qué evidencia V&V invalida un cambio.');
    else {
      for (const t of m.pruebas) {
        if (!String(t.nombre ?? '').trim()) add('warn', 4, `Prueba ${t.id || '?'}: sin nombre.`);
        if (!t.sensibilidad.length) add('err', 4, `Prueba ${t.id || '?'}: marca al menos una sensibilidad.`);
        if (!t.dependencias.length && !t.parametros.length) add('err', 4, `Prueba ${t.id || '?'}: no depende de ningún elemento ni parámetro, así que nunca se invalidaría.`);
      }
      if (!m.pruebas.some(t => t.dependencias.includes(RAIZ))) add('info', 4, 'Ninguna prueba depende de la aeronave completa (pesada y centrado, balance eléctrico).');
      const sc = M.sinCobertura(m);
      if (sc.length) add('info', 4, `${sc.length} componente(s) sin ninguna prueba que los cubra: ${sc.slice(0, 6).map(c => c.id).join(', ')}${sc.length > 6 ? '…' : ''}.`);
    }
    let nace = null;
    if (!v.errores.length) { try { const mo = new MotorCascada(clone(m)); nace = { nivel: mo.esc.nivelActual, activos: mo.esc.activos, trading: mo.trading.estado }; } catch { nace = null; } }
    return { out, v, k, nace };
  }

  /* ---------- Eventos ---------- */
  async onChange(e) {
    const t = e.target, m = this.m;
    if (t.dataset.archivo === 'as-csv') {
      const f = t.files?.[0]; if (!f) return; t.value = '';
      const r = LineaBase.desdeCSV(await leerArchivoTexto(f), { tolerante: true });
      if (!r.modelo) { this.msg = { errores: r.errores, avisos: r.avisos, info: '' }; return this.render(); }
      this.cargarModelo(r.modelo, f.name);
      if (r.errores.length) {   // incompleto: se abre igualmente y se va a la revisión para ver qué falta
        this.S.paso = 5; this.guardar();
        this.msg = { errores: [], avisos: r.avisos, info: `${f.name} abierto con ${r.errores.length} incidencia(s) de datos. Corrígelas en los pasos marcados en rojo.` };
        this.render();
      } else if (r.avisos.length) { this.msg.avisos = r.avisos; this.render(); }
      return;
    }
    if (t.dataset.pol !== undefined) { const v = num(t.value); this.S.pol = fin(v) && v >= 0 ? v : 0; }
    else if (t.dataset.a) { const d = AERO[t.dataset.a]; m.aeronave[d.k] = d.texto ? t.value : d.vol ? UV.leer(num(t.value) ?? 0) : num(t.value); }
    else if (t.dataset.n) {
      const id = t.dataset.n, c = t.dataset.c, n = m.nodos[id];
      if (!n) return;
      this.limpiarMsg();
      if (c === 'id') { const nv = t.value.trim(); if (nv !== id) { const err = this.renombrar(id, nv); if (err) this.msg.errores = [err]; } }
      else if (c === 'nombre' || c === 'padre' || c === 'elec') n[c] = t.value;
      else if (c === 'asignacion_vol_m3') { const v = num(t.value); n[c] = v === null ? null : UV.leer(v); }
      else if (c === 'volumen_m3') { const v = num(t.value); n[c] = v === null ? 0 : UV.leer(v); }
      else { const v = num(t.value); n[c] = v === null && ['y_mm', 'z_mm', 'potencia_w', 'capacidad_wh'].includes(c) ? 0 : v; }
    } else if (t.dataset.p !== undefined) {
      const id = t.dataset.p, c = t.dataset.c, p = m.parametros[id];
      if (!p) return;
      this.limpiarMsg();
      if (c === 'id') {
        const nv = t.value.trim();
        if (nv !== id) {
          if (!ID_RE.test(nv)) this.msg.errores = [`Id «${nv}» no válido: solo letras, números, _ - .`];
          else if (m.parametros[nv]) this.msg.errores = [`Ya existe el parámetro ${nv}.`];
          else {
            m.parametros = Object.fromEntries(Object.entries(m.parametros).map(([k, v]) => [k === id ? nv : k, v]));
            for (const x of m.pruebas) x.parametros = x.parametros.map(q => q === id ? nv : q);
          }
        }
      } else if (c === 'valor') p.valor = num(t.value) ?? NaN;
      else p[c] = t.value;
    } else if (t.dataset.t !== undefined) {
      const p = m.pruebas[Number(t.dataset.t)], c = t.dataset.c;
      if (!p) return;
      if (c === 'sens' || c === 'param') {
        const l = c === 'sens' ? p.sensibilidad : p.parametros, i = l.indexOf(t.value);
        if (t.checked && i < 0) l.push(t.value); else if (!t.checked && i >= 0) l.splice(i, 1);
      } else if (c === 'dep') { if (t.value && !p.dependencias.includes(t.value)) p.dependencias.push(t.value); }
      else p[c] = c === 'id' ? t.value.trim() : t.value;
    } else return;
    this.guardar(); this.render();
  }

  onClick(e) {
    const b = e.target.closest('[data-accion],[data-paso]');
    if (!b || b.disabled) return;
    if (b.dataset.paso !== undefined) return this.ir(Number(b.dataset.paso));
    const a = b.dataset.accion, id = b.dataset.id, m = this.m;
    if (b.dataset.arm) {
      const key = a + ':' + (id ?? ''), hace = a === 'del' ? M.hijos(m, id).length > 0 : this.sucio();
      if (hace && this.armado !== key) { this.armado = key; return this.render(); }
    }
    this.armado = null;
    switch (a) {
      case 'nuevo': return this.ir(1);
      case 'desde-base': case 'sustituir': return this.cargarModelo(Store.motor.base, `Línea base vigente (${Store.fuente})`);
      case 'demo': return this.cargarModelo(mockState, 'Demo UAV-X7');
      case 'mantener': this.pideBase = false; return this.render();
      case 'reset': this.S = { ...asVacio(), pol: this.S.pol }; this.msg = { errores: [], avisos: [], info: 'Borrador vacío.' }; break;
      case 'add-sis': { const nid = this.nid('SIS'); m.nodos[nid] = { id: nid, tipo: 'SISTEMA', nombre: '', padre: null, asignacion_g: null, asignacion_vol_m3: null }; break; }
      case 'add-sub': { const nid = this.nid(id + '-S'); m.nodos[nid] = { id: nid, tipo: 'SUBSISTEMA', nombre: '', padre: id }; break; }
      case 'add-comp': {
        const nid = this.nid(id + '-', 2), ap = M.agregados(m)[id];
        m.nodos[nid] = { id: nid, tipo: 'COMPONENTE', nombre: '', padre: id, masa_g: null, x_mm: fin(ap?.x) ? Math.round(ap.x) : null,
          y_mm: 0, z_mm: 0, elec: '', potencia_w: 0, capacidad_wh: 0, volumen_m3: 0 };
        break;
      }
      case 'del': {
        const nom = m.nodos[id]?.nombre || id, r = this.eliminar(id);
        this.msg = { errores: [], avisos: [], info: `Eliminado «${nom}»${r.n > 1 ? ` con ${r.n - 1} elemento(s) dentro` : ''}${r.ps.length ? ` y sus parámetros CAD (${r.ps.join(', ')})` : ''}.` };
        break;
      }
      case 'fit-sis': {
        const a = M.agregados(m)[id], f = 1 + this.S.pol / 100;
        m.nodos[id].asignacion_g = Math.ceil((a?.masa ?? 0) * f);
        if (a?.vol > 0) m.nodos[id].asignacion_vol_m3 = Math.ceil(a.vol * f * 1e6) / 1e6;   // redondeo al cm³
        break;
      }
      case 'repartir-vol': {
        const A = M.agregados(m), sis = M.sistemas(m), tot = sis.reduce((x, s) => x + A[s.id].vol, 0), vm = m.aeronave.volumenMax_m3;
        if (!(tot > 0) || !(vm > 0)) return;
        let resto = vm;
        sis.forEach((s, i) => { const v = i === sis.length - 1 ? Math.round(resto * 1e9) / 1e9 : Math.floor(vm * A[s.id].vol / tot * 1e6) / 1e6; s.asignacion_vol_m3 = v; resto -= v; });
        break;
      }
      case 'repartir': {
        const A = M.agregados(m), sis = M.sistemas(m), tot = sis.reduce((x, s) => x + A[s.id].masa, 0), mt = m.aeronave.mtow_g;
        if (!(tot > 0) || !fin(mt)) return;
        let resto = mt;
        sis.forEach((s, i) => { const v = i === sis.length - 1 ? resto : Math.floor(mt * A[s.id].masa / tot); s.asignacion_g = v; resto -= v; });
        break;
      }
      case 'add-param': {
        let i = 1; while (m.parametros['Parametro_' + i]) i++;
        m.parametros['Parametro_' + i] = { valor: null, unidad: '', nodo: Object.keys(m.nodos)[0] };
        break;
      }
      case 'del-param': delete m.parametros[id]; for (const x of m.pruebas) x.parametros = x.parametros.filter(q => q !== id); break;
      case 'add-test': this.nuevaPrueba(); break;
      case 'add-wb': this.nuevaPrueba({ nombre: 'Pesada y centrado (W&B)', metodo: 'I', requisito: 'Masa y CdG', dependencias: [RAIZ], sensibilidad: ['MASA', 'POSICION'] }); break;
      case 'add-elec': this.nuevaPrueba({ nombre: 'Análisis de balance eléctrico', metodo: 'A', requisito: 'Margen eléctrico', dependencias: [RAIZ], sensibilidad: ['ELECTRICO'] }); break;
      case 'del-test': m.pruebas.splice(Number(b.dataset.i), 1); break;
      case 'del-dep': { const p = m.pruebas[Number(b.dataset.i)]; if (p) p.dependencias = p.dependencias.filter(d => d !== b.dataset.v); break; }
      case 'cargar': case 'cargar-forzar': return this.cargar(a === 'cargar-forzar');
      case 'csv': {
        const nom = (String(m.aeronave.programa ?? '').trim() || 'proyecto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'proyecto';
        descargar(`${nom}_linea_base.csv`, LineaBase.aCSV(m)); return;
      }
      default: return;
    }
    this.guardar(); this.render();
  }

  cargar(forzar) {
    if (Manual.s.practica) return this.render();
    const R = this.revisar(), errs = R.out.filter(x => x.sev === 'err');
    if (R.v.errores.length || (errs.length && !(forzar && errs.every(x => x.escala)))) return this.render();
    const nombre = String(this.m.aeronave.programa ?? '').trim() || 'proyecto';
    Store.cargarBase(clone(this.m), `Asistente: ${nombre}`);
    this.S.cargado = new Date().toISOString(); this.guardar();
    this.msg = { errores: [], avisos: [], info: `«${nombre}» cargado como línea base del Árbitro.` };
    Store.ir('resumen');
  }

  /* ---------- Piezas de interfaz ---------- */
  fld(attrs, v, { w = 'w-24', n = false, err = false, ph = '' } = {}) {
    const val = n ? (fin(v) ? String(v) : '') : (v ?? '');
    return `<input ${attrs} value="${esc(val)}" ${n ? 'inputmode="decimal"' : ''} placeholder="${esc(ph)}" autocomplete="off"
      class="${UI.inp} ${w} !py-0.5 ${n ? 'text-right tabnum' : ''} ${err ? '!border-red-500 bg-red-950/40' : ''}">`;
  }
  regla(t) { return `<p class="border-l-2 border-sky-600 bg-sky-950/40 px-2 py-1.5 text-[11px] text-sky-100 rounded-r">${t}</p>`; }
  armBtn(acc, id, txt, cls, conf = 'Pulsa otra vez para confirmar') {
    const on = this.armado === acc + ':' + (id ?? '');
    return `<button data-accion="${acc}" ${id !== undefined ? `data-id="${esc(id)}"` : ''} data-arm="1" class="${on ? 'px-2 py-0.5 rounded bg-red-700 text-white' : cls}">${on ? conf : txt}</button>`;
  }
  lista(l) {
    if (!l.length) return '<div class="border border-emerald-800 rounded px-2 py-1 text-emerald-300 text-[11px]">✓ Sin incidencias en este nivel.</div>';
    const st = { err: ['ERROR', 'border-red-700 bg-red-950/40', 'text-red-300'], warn: ['AVISO', 'border-amber-700 bg-amber-950/30', 'text-amber-300'], info: ['NOTA', 'border-slate-700', 'text-slate-400'] };
    return `<ul class="space-y-1 text-[11px]">${l.map(x => { const [lab, c, tc] = st[x.sev];
      return `<li class="flex gap-2 items-start border rounded px-2 py-1 ${c}"><b class="${tc} w-12 shrink-0 text-[10px] pt-px">${lab}</b><span class="text-slate-200">${glosTxt(esc(x.msg))}</span></li>`; }).join('')}</ul>`;
  }

  paso0() {
    const m = this.m, b = Store.motor.base, dirty = this.sucio();
    const tpl = (acc, tit, sub) => {
      const on = this.armado === acc + ':';
      return `<button data-accion="${acc}" data-arm="1" class="text-left border rounded p-2.5 ${on ? 'border-red-600 bg-red-950/50' : 'border-slate-700 hover:border-sky-600'}">
        <b class="block ${on ? 'text-red-200' : 'text-slate-100'}">${on ? 'Pulsa otra vez: se sustituye tu borrador' : tit}</b><span class="text-[11px] text-slate-400">${sub}</span></button>`;
    };
    return `<div class="space-y-3">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">Paso 0 de 5</div>
      <h2 class="text-base font-bold text-slate-100">Monta el proyecto de arriba abajo</h2>
      <p class="text-slate-300 max-w-3xl">El asistente recorre el árbol del Árbitro nivel a nivel y comprueba en cada paso que lo que repartes cabe en el nivel de encima. Al final la línea base se carga directamente en el Árbitro, sin pasar por un CSV, y debería nacer en ${gl('Nacer en L2', '<b class="text-emerald-300">L2</b>')}: sin déficit de masa ni de volumen, con el CdG dentro de tolerancia y el balance eléctrico cubierto.</p>
      <ol class="list-decimal pl-5 space-y-0.5 text-slate-300 max-w-3xl">
        <li><b class="text-slate-100">L0 · Aeronave</b>: MTOW, volumen máximo, banda de CdG y requisitos eléctricos.</li>
        <li><b class="text-slate-100">L1 · Sistemas</b>: cuánto del MTOW y del volumen recibe cada sistema.</li>
        <li><b class="text-slate-100">L2 · Subsistemas y componentes</b>: masa, volumen, posición X/Y/Z y rol eléctrico de cada componente.</li>
        <li><b class="text-slate-100">V&amp;V</b>: las pruebas, ligadas a lo que verifican y a qué tipo de cambio las invalida.</li>
        <li><b class="text-slate-100">Revisión</b>: todas las reglas a la vez, nivel al nacer y carga en el Árbitro.</li></ol>
      <label class="flex flex-wrap items-center gap-2"><span class="text-slate-400 w-40">Nombre del programa</span>${this.fld('data-a="programa" data-foco="as-prog"', m.aeronave.programa, { w: 'w-80', ph: 'p. ej. UAV-X8 · Prototipo P1' })}</label>
      <div><div class="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Punto de partida</div>
        <div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <button data-accion="nuevo" class="text-left border border-slate-700 hover:border-sky-600 rounded p-2.5"><b class="block text-slate-100">${dirty ? 'Seguir con el borrador' : 'En blanco'}</b><span class="text-[11px] text-slate-400">${dirty ? esc(this.S.origen || 'Borrador en curso') : 'Empiezo por los requisitos de la aeronave'}</span></button>
          ${tpl('desde-base', 'Partir de la línea base vigente', `${esc(b.aeronave.programa)} · ${M.sistemas(b).length} sistemas · ${M.componentes(b).length} componentes · ${b.pruebas.length} pruebas`)}
          ${tpl('demo', 'Ejemplo UAV-X7', 'La demo del Árbitro: 4 sistemas, 24 componentes, 7 pruebas')}
          <label class="text-left border border-slate-700 hover:border-sky-600 rounded p-2.5 cursor-pointer"><b class="block text-slate-100">Abrir CSV de línea base</b><span class="text-[11px] text-slate-400">Formato del Árbitro (columna «tipo»). Sustituye el borrador.</span><input type="file" accept=".csv,text/csv" data-archivo="as-csv" class="hidden"></label>
        </div></div>
      <label class="flex flex-wrap items-center gap-2"><span class="text-slate-400 w-40">Margen al ajustar un sistema</span>${this.fld('data-pol="1" data-foco="as-pol"', this.S.pol, { w: 'w-16', n: true })}<span class="text-slate-500">% sobre su masa · solo lo usa el botón «Ajustar asignación» del paso L2</span></label>
      <div class="flex flex-wrap items-center gap-2">${this.armBtn('reset', undefined, 'Empezar de cero', UI.btn)}<span class="text-[11px] text-slate-500">El borrador se guarda en la base de datos local y no toca la línea base del Árbitro hasta que lo cargues.</span></div>
    </div>`;
  }

  paso1() {
    const ac = this.m.aeronave;
    const campo = key => {
      const d = AERO[key], err = !d.texto && !fin(ac[d.k]);
      return `<label class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 items-center py-1 border-t border-slate-800 first:border-0">
        <span><span class="text-slate-200">${d.et}</span> <span class="text-slate-500">${d.vol ? '(' + UV.et + ')' : d.u ? '(' + esc(d.u) + ')' : ''}</span><span class="block text-[10px] text-slate-500">${AYUDA_AERO[key] ?? ''}</span></span>
        ${this.fld(`data-a="${key}" data-foco="as-a-${key}"${Topes.vinculo(d.k) ? ' disabled title="Lo fija un requisito"' : ''}`, d.vol ? UV.ver(ac[d.k]) : ac[d.k], { w: d.texto ? 'w-64' : 'w-28', n: !d.texto, err })}</label>`;
    };
    return `<div class="space-y-3">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">Paso 1 de 5 · nivel más alto</div>
      <h2 class="text-base font-bold text-slate-100">L0 · La aeronave y sus requisitos</h2>
      <p class="text-slate-300 max-w-3xl">Todo lo demás se reparte o se comprueba contra estos valores. El MTOW es el presupuesto de masa; la banda de CdG y los márgenes eléctricos son los límites que, si se superan, escalan un cambio.</p>
      <div class="grid gap-3 lg:grid-cols-2">${GRUPOS_AERO.map(([t, ks]) => `<div class="border border-slate-800 rounded p-2"><div class="text-[10px] uppercase tracking-wider text-slate-500 mb-1">${t}</div>${ks.map(campo).join('')}</div>`).join('')}</div>
      ${this.regla('Regla: todos los requisitos numéricos son obligatorios y no negativos; MTOW y longitud de referencia, mayores que cero.')}
    </div>`;
  }

  paso2() {
    const m = this.m, sis = M.sistemas(m), A = M.agregados(m), mt = m.aeronave.mtow_g;
    const sa = sis.filter(s => fin(s.asignacion_g)).reduce((a, s) => a + s.asignacion_g, 0);
    const tot = sis.reduce((a, s) => a + A[s.id].masa, 0);
    const vm = m.aeronave.volumenMax_m3, totV = sis.reduce((a, s) => a + A[s.id].vol, 0);
    const sv = sis.filter(s => fin(s.asignacion_vol_m3)).reduce((a, s) => a + s.asignacion_vol_m3, 0), sinV = vm > 0 ? vm - sv : NaN;
    const filas = sis.map(s => {
      const at = c => `data-n="${esc(s.id)}" data-c="${c}" data-foco="as-${esc(s.id)}|${c}"`, a = A[s.id], nh = M.hijos(m, s.id).length;
      const def = fin(s.asignacion_g) && a.masa > s.asignacion_g;
      return `<tr class="border-t border-slate-800">
        <td>${this.fld(at('id'), s.id, { w: 'w-24' })}</td>
        <td>${this.fld(at('nombre'), s.nombre, { w: 'w-44', ph: 'p. ej. Aviónica', err: !String(s.nombre).trim() })}</td>
        <td>${this.fld(at('asignacion_g'), s.asignacion_g, { w: 'w-24', n: true, ph: 'sin asig.', err: Number.isNaN(s.asignacion_g) || s.asignacion_g < 0 })}</td>
        <td class="text-right tabnum ${def ? 'text-red-300 font-bold' : 'text-slate-400'}">${a.n ? fmt(a.masa, 1) : '—'}</td>
        <td class="text-right tabnum ${def ? 'text-red-300' : 'text-slate-400'}">${a.n && fin(s.asignacion_g) ? fmtS(s.asignacion_g - a.masa, 1) : '—'}</td>
        <td>${this.fld(at('asignacion_vol_m3'), UV.ver(s.asignacion_vol_m3), { w: 'w-24', n: true, ph: 'sin asig.', err: Number.isNaN(s.asignacion_vol_m3) || s.asignacion_vol_m3 < 0 })}</td>
        <td class="text-right tabnum ${fin(s.asignacion_vol_m3) && a.vol > s.asignacion_vol_m3 + 1e-12 ? 'text-red-300 font-bold' : 'text-slate-400'}">${a.n ? fmt(UV.ver(a.vol), UV.d) : '—'}</td>
        <td class="text-right text-slate-400 tabnum">${a.n}</td>
        <td class="text-right">${nh ? this.armBtn('del', s.id, '✕', UI.btnRojo + ' !py-0', '¿Quitar con sus elementos?') : `<button data-accion="del" data-id="${esc(s.id)}" class="${UI.btnRojo} !py-0">✕</button>`}</td></tr>`;
    }).join('');
    const sinAsig = fin(mt) ? mt - sa : NaN;
    return `<div class="space-y-3">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">Paso 2 de 5</div>
      <h2 class="text-base font-bold text-slate-100">L1 · Sistemas y su asignación de masa</h2>
      <p class="text-slate-300 max-w-3xl">Reparte el MTOW entre los sistemas. La asignación es el presupuesto SWaP de cada sistema: si su masa la supera se abre el trading en L1, y los demás sistemas solo pueden ceder la parte de su asignación que no consumen.</p>
      <div class="overflow-x-auto"><table class="tabla w-full">
        <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Id</th><th>Nombre</th><th>Asignación g</th><th class="text-right">Masa g</th><th class="text-right">Margen g</th><th>Asig. vol ${UV.et}</th><th class="text-right">Vol ${UV.et}</th><th class="text-right">Comp.</th><th></th></tr></thead>
        <tbody>${filas || '<tr><td colspan="9" class="text-slate-500">Aún no hay sistemas.</td></tr>'}</tbody></table></div>
      <div class="flex flex-wrap gap-2"><button data-accion="add-sis" class="${UI.btnVerde}">＋ Sistema</button>
        <button data-accion="repartir" ${tot > 0 && fin(mt) ? '' : 'disabled title="Necesita MTOW y componentes con masa"'} class="${UI.btn}">Repartir el MTOW en proporción a la masa de cada sistema</button>
        <button data-accion="repartir-vol" ${totV > 0 && vm > 0 ? '' : 'disabled title="Necesita volumen máximo y componentes con volumen"'} class="${UI.btn}">Repartir el volumen máximo en proporción al volumen de cada sistema</button></div>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] tabnum">
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">MTOW</span> <b class="text-slate-100">${fin(mt) ? fmt(mt) + ' g' : '—'}</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Σ asignado</span> <b class="${fin(sinAsig) && sinAsig < -1e-6 ? 'text-red-300' : 'text-slate-100'}">${fmt(sa)} g</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Sin asignar</span> <b class="${!fin(sinAsig) ? 'text-slate-500' : sinAsig < -1e-6 ? 'text-red-300' : sinAsig > 1e-6 ? 'text-amber-300' : 'text-emerald-300'}">${fin(sinAsig) ? fmtS(sinAsig, 0) + ' g' : '—'}</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Σ masa componentes</span> <b class="text-slate-100">${fmt(tot, 1)} g</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Volumen máximo</span> <b class="text-slate-100">${vm > 0 ? UV.f(vm) : 'sin control'}</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Σ vol. asignado</span> <b class="${fin(sinV) && sinV < -1e-12 ? 'text-red-300' : 'text-slate-100'}">${UV.f(sv)}</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Vol. sin asignar</span> <b class="${!fin(sinV) ? 'text-slate-500' : sinV < -1e-12 ? 'text-red-300' : sinV > 1e-12 ? 'text-amber-300' : 'text-emerald-300'}">${fin(sinV) ? UV.f(sinV, true) : '—'}</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Σ vol. componentes</span> <b class="text-slate-100">${UV.f(totV)}</b></div></div>
      ${this.regla('Regla: lo asignado a los sistemas no puede superar el MTOW ni, si está definido, el volumen máximo. Masa y volumen son mercados independientes. Si aún no conoces el reparto, define los componentes en L2 y usa allí «Ajustar asignación», o vuelve aquí y pulsa «Repartir el MTOW».')}
    </div>`;
  }

  paso3() {
    const m = this.m, sis = M.sistemas(m);
    if (!sis.length) return `<div class="space-y-3"><h2 class="text-base font-bold text-slate-100">L2 · Subsistemas y componentes</h2>
      <p class="text-slate-300">Primero hace falta al menos un sistema L1 del que colgar los elementos.</p><button data-paso="2" class="${UI.btnAzul}">Ir a L1 · Sistemas</button></div>`;
    const A = M.agregados(m), conts = [];
    M.recorrer(m, (n, p) => { if (n.tipo !== 'COMPONENTE') conts.push([n.id, '  '.repeat(p) + n.id]); });
    const bloques = sis.map(s => {
      const a = A[s.id], asig = fin(s.asignacion_g) ? s.asignacion_g : null, rojo = asig !== null && a.masa > asig;
      const filas = [];
      M.recorrer(m, (n, prof) => {
        const at = c => `data-n="${esc(n.id)}" data-c="${c}" data-foco="as-${esc(n.id)}|${c}"`;
        if (n.tipo === 'SUBSISTEMA') {
          const nh = M.hijos(m, n.id).length;
          filas.push(`<tr class="border-t border-slate-700 bg-slate-900/80"><td style="padding-left:${6 + prof * 14}px"><span class="text-[9px] text-slate-500 mr-1">SUB</span>${this.fld(at('id'), n.id, { w: 'w-28' })}</td>
            <td>${this.fld(at('nombre'), n.nombre, { w: 'w-40', ph: 'p. ej. Comunicaciones', err: !String(n.nombre).trim() })}</td>
            <td colspan="9" class="text-slate-500 text-[11px] tabnum">${A[n.id].n} comp. · ${fmt(A[n.id].masa, 1)} g · ${UV.f(A[n.id].vol)}</td>
            <td class="text-right"><span class="inline-flex gap-1"><button data-accion="add-comp" data-id="${esc(n.id)}" class="${UI.btn} !py-0">＋ Cmp</button>
              ${nh ? this.armBtn('del', n.id, '✕', UI.btnRojo + ' !py-0', '¿Quitar con sus comp.?') : `<button data-accion="del" data-id="${esc(n.id)}" class="${UI.btnRojo} !py-0">✕</button>`}</span></td></tr>`);
          return;
        }
        const numC = (c, w = 'w-[4.5rem]') => `<td>${this.fld(at(c), n[c], { w, n: true, err: !fin(n[c]) || (['masa_g', 'potencia_w', 'capacidad_wh'].includes(c) && n[c] < 0) })}</td>`;
        filas.push(`<tr class="border-t border-slate-800"><td style="padding-left:${6 + prof * 14}px">${this.fld(at('id'), n.id, { w: 'w-28' })}</td>
          <td>${this.fld(at('nombre'), n.nombre, { w: 'w-40', ph: 'p. ej. Datalink C2', err: !String(n.nombre).trim() })}</td>
          <td><select ${at('padre')} class="${UI.inp} w-28 !py-0.5">${conts.map(([v, t]) => `<option value="${esc(v)}" ${v === n.padre ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></td>
          ${numC('masa_g')}<td>${this.fld(at('volumen_m3'), UV.ver(n.volumen_m3), { w: 'w-[4.5rem]', n: true, err: !fin(n.volumen_m3) || n.volumen_m3 < 0 })}</td>${numC('x_mm')}${numC('y_mm')}${numC('z_mm')}
          <td><select ${at('elec')} class="${UI.inp} w-24 !py-0.5">${Object.entries(ROLES).map(([r, t]) => `<option value="${r}" ${r === n.elec ? 'selected' : ''}>${r ? t.split(' ')[0] : '—'}</option>`).join('')}</select></td>
          <td>${n.elec ? this.fld(at('potencia_w'), n.potencia_w, { w: 'w-16', n: true, err: !fin(n.potencia_w) || n.potencia_w < 0 || !(n.potencia_w > 0) }) : '<span class="text-slate-600">—</span>'}</td>
          <td>${n.elec === 'BATERIA' ? this.fld(at('capacidad_wh'), n.capacidad_wh, { w: 'w-16', n: true, err: !(n.capacidad_wh > 0) }) : '<span class="text-slate-600">—</span>'}</td>
          <td class="text-right"><button data-accion="del" data-id="${esc(n.id)}" class="${UI.btnRojo} !py-0">✕</button></td></tr>`);
      }, s.id);
      return `<section class="border ${rojo ? 'border-red-800' : 'border-slate-700'} rounded bg-slate-900/40">
        <header class="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5 border-b border-slate-800">
          <span class="text-[9px] text-slate-500">L1·SIS</span><b class="text-slate-100">${esc(s.nombre || 'Sin nombre')}</b><span class="text-slate-500">${esc(s.id)}</span>
          <span class="tabnum ${rojo ? 'text-red-300 font-bold' : 'text-slate-300'}">${fmt(a.masa, 1)} / ${asig === null ? 'sin asig.' : fmt(asig, 1) + ' g'}${asig !== null ? ` · ${rojo ? 'déficit ' + fmt(a.masa - asig, 1) : 'margen ' + fmt(asig - a.masa, 1)} g` : ''}</span>
          ${(() => { const av = fin(s.asignacion_vol_m3) ? s.asignacion_vol_m3 : null, rv = av !== null && a.vol > av + 1e-12;
            return `<span class="tabnum ${rv ? 'text-red-300 font-bold' : 'text-slate-400'}">vol ${fmt(UV.ver(a.vol), UV.d)} / ${av === null ? 'sin asig.' : UV.f(av)}${av !== null && rv ? ' · déficit ' + UV.f(a.vol - av) : ''}</span>`; })()}
          <span class="ml-auto flex flex-wrap gap-1"><button data-accion="add-sub" data-id="${esc(s.id)}" class="${UI.btn} !py-0">＋ Subsistema</button>
            <button data-accion="add-comp" data-id="${esc(s.id)}" class="${UI.btnVerde} !py-0">＋ Componente</button>
            <button data-accion="fit-sis" data-id="${esc(s.id)}" ${a.masa > 0 ? '' : 'disabled'} class="${UI.btn} !py-0" title="Asignación de masa y de volumen = lo que suman sus componentes + ${fmtN(this.S.pol)} %">Ajustar asignación a sus componentes + ${fmtN(this.S.pol)} %</button></span></header>
        ${asig !== null ? `<div class="px-2 pt-1.5">${UI.barra(a.masa, asig, rojo)}</div>` : ''}
        <div class="overflow-x-auto p-1"><table class="tabla w-full">
          <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Id</th><th>Nombre</th><th>Padre</th><th class="text-right">Masa g</th><th class="text-right">Vol ${UV.et}</th><th class="text-right">X mm</th><th class="text-right">Y mm</th><th class="text-right">Z mm</th><th>Rol</th><th>W</th><th>Wh</th><th></th></tr></thead>
          <tbody>${filas.join('') || '<tr><td colspan="12" class="text-slate-500">Sin elementos. Añade un componente o un subsistema.</td></tr>'}</tbody></table></div></section>`;
    }).join('');
    const ac = m.aeronave, comps = M.componentes(m);
    const dibujable = comps.length && fin(ac.longitudReferencia_mm) && ac.longitudReferencia_mm > 0 && fin(ac.cdgIdeal_pct) && fin(ac.cdgTolerancia_pct)
      && comps.every(c => ['masa_g', 'x_mm', 'y_mm', 'z_mm'].every(f => fin(c[f])));
    return `<div class="space-y-3">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">Paso 3 de 5 · nivel más bajo</div>
      <h2 class="text-base font-bold text-slate-100">L2 · Subsistemas y componentes</h2>
      <p class="text-slate-300 max-w-3xl">Cada componente lleva su masa, su volumen, su posición desde el datum de proa (X hacia cola, Y hacia ala derecha, Z hacia arriba) y, si consume o aporta energía, su rol eléctrico. Con eso el Árbitro calcula la masa de cada sistema frente a su asignación, el CdG y el balance eléctrico.</p>
      ${this.htmlHuerfanos()}${bloques}
      ${this.htmlParametros()}
      ${dibujable ? UI.card('Posiciones y centro de gravedad', 'mm desde proa', `<div class="grid gap-2 xl:grid-cols-2">${svgPlano(m, M.agregados(m), null, 'XZ')}${svgPlano(m, M.agregados(m), null, 'XY')}</div>`) : ''}
      ${this.regla('Los parámetros CAD necesitan un id único, un elemento dueño que exista y un valor numérico.')}
      ${this.regla('Reglas: cada sistema tiene componentes y su masa y su volumen no superan sus asignaciones; la masa total cabe en el MTOW y el volumen total en el volumen máximo; el CdG queda dentro de la banda; la demanda eléctrica queda cubierta con el margen mínimo. Si algo falla, la línea base nacería escalada.')}
    </div>`;
  }

  /* Elementos cuyo padre no existe o no es válido (p. ej. de un CSV incompleto): se recolocan aquí. */
  htmlHuerfanos() {
    const m = this.m, sis = M.sistemas(m);
    const malo = n => n.tipo === 'SUBSISTEMA' ? m.nodos[n.padre]?.tipo !== 'SISTEMA'
      : n.tipo === 'COMPONENTE' ? (!m.nodos[n.padre] || m.nodos[n.padre].tipo === 'COMPONENTE') : false;
    const h = Object.values(m.nodos).filter(malo);
    if (!h.length) return '';
    const conts = []; M.recorrer(m, (n, p) => { if (n.tipo !== 'COMPONENTE') conts.push([n.id, '\u00a0\u00a0'.repeat(p) + n.id]); });
    return `<section class="border border-red-800 rounded bg-red-950/20 p-2 space-y-1">
      <div class="text-[10px] uppercase tracking-wider text-red-300">Elementos sin colocar (${h.length}) · su padre no existe o no es válido</div>
      ${h.map(n => { const at = c => `data-n="${esc(n.id)}" data-c="${c}" data-foco="as-${esc(n.id)}|${c}"`, ops = n.tipo === 'SUBSISTEMA' ? sis.map(s => [s.id, s.id]) : conts;
        return `<div class="flex flex-wrap items-center gap-2"><span class="text-[9px] text-slate-500 w-10">${n.tipo === 'SUBSISTEMA' ? 'SUB' : 'CMP'}</span>${this.fld(at('id'), n.id, { w: 'w-28' })}
          <span class="text-slate-300">${esc(n.nombre || '')}</span><span class="text-red-300 text-[11px]">padre «${esc(n.padre ?? '')}»</span>
          <select ${at('padre')} class="${UI.inp} !w-40 !py-0.5"><option value="">mover a…</option>${ops.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>
          <button data-accion="del" data-id="${esc(n.id)}" class="${UI.btnRojo} !py-0">✕</button></div>`; }).join('')}</section>`;
  }

  htmlParametros() {
    const m = this.m, ps = Object.entries(m.parametros), nodos = [];
    M.recorrer(m, (n, p) => nodos.push([n.id, '\u00a0\u00a0'.repeat(p) + n.id + ' · ' + (n.nombre || '')]));
    const filas = ps.map(([id, p]) => { const at = c => `data-p="${esc(id)}" data-c="${c}" data-foco="as-p-${esc(id)}|${c}"`, usos = m.pruebas.filter(t => t.parametros.includes(id)).length;
      return `<tr class="border-t border-slate-800">
        <td>${this.fld(at('id'), id, { w: 'w-40', err: !ID_RE.test(id) })}</td>
        <td><select ${at('nodo')} class="${UI.inp} !w-64 !py-0.5 ${m.nodos[p.nodo] ? '' : '!border-red-500'}">${m.nodos[p.nodo] ? '' : `<option value="">— elige (era «${esc(p.nodo ?? '')}») —</option>`}${nodos.map(([v, t]) => `<option value="${esc(v)}" ${v === p.nodo ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></td>
        <td>${this.fld(at('valor'), p.valor, { w: 'w-24', n: true, err: !fin(p.valor) })}</td>
        <td>${this.fld(at('unidad'), p.unidad, { w: 'w-16', ph: 'ud.' })}</td>
        <td class="text-right text-slate-400 tabnum">${usos}</td>
        <td class="text-right"><button data-accion="del-param" data-id="${esc(id)}" class="${UI.btnRojo} !py-0">✕</button></td></tr>`; }).join('');
    return UI.card('Parámetros CAD', `${ps.length}`, `<p class="text-[11px] text-slate-400 mb-2">Valores geométricos ligados a un elemento (p. ej. volumen de proa, envergadura). Una variación que cambie un parámetro cuenta como cambio de GEOMETRÍA de su elemento e invalida las pruebas que dependen de él.</p>
      <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Parámetro</th><th>Elemento dueño</th><th>Valor</th><th>Ud.</th><th class="text-right">Pruebas</th><th></th></tr></thead>
      <tbody>${filas || '<tr><td colspan="6" class="text-slate-500">Sin parámetros CAD.</td></tr>'}</tbody></table></div>
      <button data-accion="add-param" ${Object.keys(m.nodos).length ? '' : 'disabled'} class="${UI.btnVerde} mt-2">＋ Parámetro</button>`);
  }

  paso4() {
    const m = this.m, ps = Object.entries(m.parametros);
    const opts = [[RAIZ, '✈ Aeronave completa']];
    M.recorrer(m, (n, p) => opts.push([n.id, '  '.repeat(p + 1) + n.id + ' · ' + (n.nombre || '')]));
    const nivelDe = t => t.dependencias.includes(RAIZ) ? 'L0' : t.dependencias.some(d => m.nodos[d]?.tipo === 'SISTEMA') ? 'L1' : 'L2';
    const cards = m.pruebas.map((t, i) => {
      const at = c => `data-t="${i}" data-c="${c}" data-foco="as-t${i}|${c}"`;
      const deps = t.dependencias.map(d => `<span class="inline-flex items-center gap-1 px-1.5 rounded ${d !== RAIZ && !m.nodos[d] ? 'bg-red-900 text-red-200 line-through' : 'bg-slate-800 text-slate-200'}">${d === RAIZ ? '✈ Aeronave' : esc(d)}<button data-accion="del-dep" data-i="${i}" data-v="${esc(d)}" class="text-slate-400 hover:text-red-300" title="Quitar">✕</button></span>`).join(' ');
      const estados = Object.entries(ESTADOS_VV).filter(([k]) => k !== 'INVALIDADA' || t.estado === k);
      return `<div class="border ${!t.dependencias.length && !t.parametros.length ? 'border-red-800' : 'border-slate-700'} rounded p-2 space-y-2">
        <div class="flex flex-wrap gap-2 items-center">${this.fld(at('id'), t.id, { w: 'w-24', err: !ID_RE.test(t.id || '') })}
          ${this.fld(at('nombre'), t.nombre, { w: 'w-72', ph: 'p. ej. Ensayo de vibración de la carga útil' })}
          <select ${at('metodo')} class="${UI.inp} !w-36 !py-0.5">${Object.entries(METODOS).map(([k, v]) => `<option value="${k}" ${k === t.metodo ? 'selected' : ''}>${k} · ${v}</option>`).join('')}</select>
          ${this.fld(at('requisito'), t.requisito, { w: 'w-48', ph: 'REQ-… (opcional)' })}
          <select ${at('estado')} class="${UI.inp} !w-28 !py-0.5">${estados.map(([k, v]) => `<option value="${k}" ${k === t.estado ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <span class="ml-auto flex items-center gap-2">${UI.nivel(nivelDe(t))}<span class="text-[10px] text-slate-500">${nivelDe(t) === 'L2' ? 'evidencia de componente' : nivelDe(t) === 'L1' ? 'evidencia de sistema' : 'evidencia de aeronave'}</span>
          <button data-accion="del-test" data-i="${i}" class="${UI.btnRojo} !py-0">✕</button></span></div>
        <div class="flex flex-wrap items-center gap-3"><span class="text-[10px] uppercase tracking-wider text-slate-500">Se invalida si cambia</span>
          ${Object.entries(SENS).map(([k, v]) => `<label class="flex items-center gap-1"><input type="checkbox" ${at('sens')} value="${k}" ${t.sensibilidad.includes(k) ? 'checked' : ''} class="accent-sky-500">${v}</label>`).join('')}</div>
        <div class="flex flex-wrap items-center gap-1.5"><span class="text-[10px] uppercase tracking-wider text-slate-500 mr-1">Depende de</span>${deps || '<span class="text-red-300 text-[11px]">nada todavía</span>'}
          <select ${at('dep')} class="${UI.inp} !w-64 !py-0.5"><option value="">＋ añadir elemento…</option>${opts.filter(([v]) => !t.dependencias.includes(v)).map(([v, txt]) => `<option value="${esc(v)}">${esc(txt)}</option>`).join('')}</select></div>
        ${ps.length ? `<div class="flex flex-wrap items-center gap-3"><span class="text-[10px] uppercase tracking-wider text-slate-500">Parámetros CAD</span>${ps.map(([id, p]) => `<label class="flex items-center gap-1"><input type="checkbox" ${at('param')} value="${esc(id)}" ${t.parametros.includes(id) ? 'checked' : ''} class="accent-sky-500">${esc(id)} <span class="text-slate-500 text-[10px]">${fmtN(p.valor)} ${esc(p.unidad)}</span></label>`).join('')}</div>` : ''}
      </div>`;
    }).join('');
    return `<div class="space-y-3">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">Paso 4 de 5</div>
      <h2 class="text-base font-bold text-slate-100">V&amp;V · Pruebas y lo que las invalida</h2>
      <p class="text-slate-300 max-w-3xl">Cada prueba se liga a los elementos que verifica y a las categorías de cambio que la invalidan. Marcar un sistema cubre toda su rama; «Aeronave completa» la invalida cualquier cambio de esa categoría.</p>
      <div class="flex flex-wrap gap-2"><button data-accion="add-test" class="${UI.btnVerde}">＋ Prueba</button>
        <button data-accion="add-wb" class="${UI.btn}">＋ Pesada y centrado (W&amp;B)</button><button data-accion="add-elec" class="${UI.btn}">＋ Balance eléctrico</button></div>
      ${cards || '<div class="text-slate-500 text-[11px]">Sin pruebas.</div>'}
      ${this.regla('Regla: cada prueba tiene un id único, al menos una sensibilidad y depende de algo que existe en el árbol (o de un parámetro CAD). Si renombras o quitas un elemento, sus pruebas lo siguen.')}
    </div>`;
  }

  paso5(R) {
    const m = this.m, errs = R.out.filter(x => x.sev === 'err'), ne = errs.length, nw = R.out.filter(x => x.sev === 'warn').length;
    const soloEsc = ne > 0 && !R.v.errores.length && errs.every(x => x.escala), k = R.k, mo = Store.motor;
    const nombre = String(m.aeronave.programa ?? '').trim() || 'el proyecto';
    const pend = Store.cola.filter(i => i.estado !== 'APLICADO').length;
    const titulo = !ne ? `Proyecto consistente: nace en ${R.nace?.nivel ?? 'L2'}` : soloEsc ? `Datos completos, pero nacería escalado a ${R.nace?.nivel ?? '?'}` : `${ne} error(es) por corregir`;
    const filasSis = k.sistemas.map(s => `<tr class="border-t border-slate-800"><td style="padding-left:18px">${esc(s.nombre || s.id)}</td><td class="text-right tabnum">${fmt(s.masa, 1)}</td><td class="text-right tabnum">${s.asig === null ? '—' : fmt(s.asig, 1)}</td><td class="text-right tabnum ${s.deficit > 0 ? 'text-red-300 font-bold' : ''}">${s.asig === null ? '—' : fmtS(s.asig - s.masa, 1)}</td>
      <td class="text-right tabnum">${fmt(UV.ver(s.vol), UV.d)}</td><td class="text-right tabnum">${s.asigVol === null ? '—' : fmt(UV.ver(s.asigVol), UV.d)}</td><td class="text-right tabnum ${s.deficitVol > 0 ? 'text-red-300 font-bold' : ''}">${s.asigVol === null ? '—' : fmt(UV.ver(s.asigVol - s.vol), UV.d)}</td></tr>`).join('');
    return `<div class="space-y-3">
      <div class="text-[10px] uppercase tracking-wider text-slate-500">Paso 5 de 5</div>
      <h2 class="text-base font-bold text-slate-100">Revisión de consistencia</h2>
      <div class="rounded border-2 px-3 py-2 ${!ne ? 'border-emerald-600 bg-emerald-950/50' : soloEsc ? 'border-amber-500 bg-amber-950/50' : 'border-red-600 bg-red-950/50'}">
        <div class="flex flex-wrap items-center gap-2"><b class="text-sm ${!ne ? 'text-emerald-200' : soloEsc ? 'text-amber-200' : 'text-red-200'}">${titulo}</b>${R.nace ? UI.nivel(R.nace.nivel) : ''}</div>
        <p class="text-[11px] text-slate-300 mt-1">${!ne ? `La línea base de «${esc(nombre)}» cabe en cada nivel: sin déficit de masa ni de volumen, CdG en banda y balance eléctrico cubierto${nw ? `, con ${nw} aviso(s) que conviene leer` : ''}.`
          : soloEsc ? 'No falta ningún dato, pero al cargarla se activarían disparadores de escalamiento. Lo normal es corregirlo aquí; si es una situación conocida, puedes cargarla igualmente y gestionarla desde el Resumen.'
          : 'La carga se libera cuando no quede ningún error. Los avisos no bloquean.'}</p>
        ${R.nace?.activos.length ? `<div class="mt-1 text-[11px] text-red-200">${R.nace.activos.map(x => `<div>▸ ${glosTxt(esc(x))}</div>`).join('')}</div>` : ''}</div>
      <div class="border-2 border-sky-700 bg-sky-950/30 rounded p-3 space-y-2">
        <div class="text-[10px] uppercase tracking-wider text-sky-300">Cargar en el Árbitro</div>
        ${Manual.s.practica ? '<p class="text-[11px] text-sky-200 border border-sky-700 bg-sky-950/60 rounded px-2 py-1">Estás en modo práctica: termina la práctica (pestaña Manual) para cargar este proyecto en tu sesión. El borrador del asistente se conserva.</p>' : ''}
        <p class="text-[11px] text-slate-300">Sustituye la línea base vigente (${esc(Store.fuente)}). Se crea su ficha (LB-nnn) en <b>Informes → Líneas base</b> y la carga queda en el registro de decisiones; la anterior se conserva y se puede restaurar.${mo.historial.length ? ` <span class="text-amber-300">Se descartan los ${mo.historial.length} ECO aplicados y el trading.</span>` : ''}${pend ? ` <span class="text-slate-400">Las ${pend} variaciones de la cola se conservan como pendientes.</span>` : ''}</p>
        <div class="flex flex-wrap gap-2">
          <button data-accion="cargar" ${ne || Manual.s.practica ? 'disabled' : ''} class="${UI.btnVerde} font-bold !py-1.5">Cargar como línea base</button>
          ${soloEsc && !Manual.s.practica ? `<button data-accion="cargar-forzar" class="${UI.btnRojo} !py-1.5">Cargar igualmente (nacerá en ${R.nace?.nivel ?? '?'})</button>` : ''}
          <button data-accion="csv" ${R.v.errores.length ? 'disabled' : ''} class="${UI.btn} !py-1.5">Exportar CSV de línea base</button></div>
        ${this.S.cargado ? `<div class="text-[11px] text-emerald-300">Última carga en el Árbitro: ${new Date(this.S.cargado).toLocaleString('es-ES')}.</div>` : ''}</div>
      ${[1, 2, 3, 4].map(p => { const l = R.out.filter(x => x.paso === p);
        return `<div><div class="flex items-center justify-between mb-1"><span class="text-[10px] uppercase tracking-wider text-slate-500">${esc(PASOS_AS[p])}</span>${l.some(x => x.sev !== 'info') ? `<button data-paso="${p}" class="${UI.btn} !py-0">Ir a corregir</button>` : ''}</div>${this.lista(l)}</div>`; }).join('')}
      ${UI.card('Árbol de masas', 'g', `<div class="overflow-x-auto"><table class="tabla w-full">
        <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Elemento</th><th class="text-right">Masa</th><th class="text-right">Asignado</th><th class="text-right">Margen</th><th class="text-right">Vol ${UV.et}</th><th class="text-right">Asig. vol</th><th class="text-right">Margen vol</th></tr></thead>
        <tbody><tr class="bg-slate-800/60 font-bold"><td><span class="text-[9px] text-slate-400 mr-1">L0</span>${esc(m.aeronave.programa || 'Aeronave')}</td><td class="text-right tabnum">${fmt(k.masa, 1)}</td><td class="text-right tabnum">MTOW ${fmt(k.mtow)}</td><td class="text-right tabnum ${k.masa > k.mtow ? 'text-red-300' : ''}">${fin(k.mtow) ? fmtS(k.mtow - k.masa, 1) : '—'}</td>
          <td class="text-right tabnum">${fmt(UV.ver(k.vol), UV.d)}</td><td class="text-right tabnum">${k.volMax > 0 ? 'máx. ' + fmt(UV.ver(k.volMax), UV.d) : '—'}</td><td class="text-right tabnum ${k.volMax > 0 && k.vol > k.volMax ? 'text-red-300' : ''}">${k.volMax > 0 ? fmt(UV.ver(k.volMax - k.vol), UV.d) : '—'}</td></tr>${filasSis}</tbody></table></div>
        <div class="text-[10px] text-slate-500 mt-1">${M.componentes(m).length} componentes · ${Object.keys(m.parametros).length} parámetros CAD · ${m.pruebas.length} pruebas V&amp;V</div>`)}
    </div>`;
  }

  render() {
    if (Topes.v) Topes.imponerModelo(Topes.v, this.m);
    const R = this.revisar(), S = this.S, p = S.paso, k = R.k, e = k.elec, hayC = M.componentes(this.m).length > 0;
    const peor = l => l.some(x => x.sev === 'err') ? 'err' : l.some(x => x.sev === 'warn') ? 'warn' : 'ok';
    const dot = { err: 'bg-red-500', warn: 'bg-amber-500', ok: 'bg-emerald-500', todo: 'bg-slate-600' };
    const pasos = PASOS_AS.map((n, i) => {
      const st = i === 0 || i > S.max ? 'todo' : i === 5 ? peor(R.out) : peor(R.out.filter(x => x.paso === i));
      return `<button data-paso="${i}" class="flex items-center gap-1.5 px-2.5 py-1 rounded-full border whitespace-nowrap ${i === p ? 'border-sky-500 text-white bg-sky-950' : 'border-slate-700 text-slate-400 hover:text-slate-200'}"><span class="w-2 h-2 rounded-full ${dot[st]}"></span>${esc(n)}</button>`;
    }).join('');
    const cel = (lab, v, rojo, amb) => `<div class="border ${rojo ? 'border-red-700 bg-red-950/40' : amb ? 'border-amber-700 bg-amber-950/30' : 'border-slate-800'} rounded px-2 py-1"><span class="text-slate-500">${lab}</span> <b class="${rojo ? 'text-red-300' : amb ? 'text-amber-200' : 'text-slate-100'}">${v}</b></div>`;
    const strip = p ? `<div class="grid grid-cols-2 md:grid-cols-6 gap-2 text-[11px] tabnum">
      ${cel('Masa', hayC ? `${fmt(k.masa, 1)} / ${fin(k.mtow) ? fmt(k.mtow) : '—'} g` : (fin(k.mtow) ? `— / ${fmt(k.mtow)} g` : '—'), hayC && k.masa > k.mtow, hayC && k.deficit > 0)}
      ${cel('Volumen', hayC ? `${fmt(UV.ver(k.vol), UV.d)} / ${k.volMax > 0 ? UV.f(k.volMax) : 'sin máx.'}` : (k.volMax > 0 ? `— / ${UV.f(k.volMax)}` : '—'), hayC && k.volMax > 0 && k.vol > k.volMax + 1e-12, hayC && k.deficitVol > 0)}
      ${cel('CdG X', hayC && fin(k.cdg) ? `${fmt(k.cdg, 2)} % (${fmtS(k.desv, 2)})` : '—', hayC && Math.abs(k.desv) > k.tol)}
      ${cel('CdG Y', hayC && fin(k.y) ? `${fmtS(k.y, 1)} mm` : '—', hayC && k.latTol > 0 && Math.abs(k.y) > k.latTol)}
      ${cel('Eléctrico', e.dem > 0 ? `P ${fmtS(e.margenP, 0)} % · E ${fmtS(e.margenE, 0)} %` : 'sin cargas', e.deficit, e.insuficiente)}
      <div class="border border-slate-800 rounded px-2 py-1 flex items-center gap-2"><span class="text-slate-500">Nacería en</span>${R.nace ? UI.nivel(R.nace.nivel) : '<span class="text-slate-500">— faltan datos</span>'}</div></div>` : '';
    const cuerpo = [() => this.paso0(), () => this.paso1(), () => this.paso2(), () => this.paso3(), () => this.paso4(), () => this.paso5(R)][p]();
    const mios = R.out.filter(x => x.paso === p);
    const ne = R.out.filter(x => x.sev === 'err').length, nw = R.out.filter(x => x.sev === 'warn').length;
    const sig = p === 5
      ? `<button data-accion="cargar" ${ne || Manual.s.practica ? 'disabled' : ''} class="${UI.btnVerde} font-bold">Cargar en el Árbitro</button>`
      : `<button data-paso="${p + 1}" class="${UI.btnAzul} font-bold">${p === 4 ? 'Revisar →' : 'Siguiente →'}</button>`;
    pintar(this, `<div class="space-y-3">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h2 class="text-sm font-bold text-slate-100">🧭 Asistente de proyecto</h2>
        <span class="text-[11px] text-slate-500">${S.origen ? 'Borrador a partir de: ' + esc(S.origen) + ' · ' : ''}independiente de la línea base hasta que lo cargues.</span></div>
      <nav class="flex gap-1 overflow-x-auto pb-1" aria-label="Pasos del asistente">${pasos}</nav>
      ${this.pideBase ? `<div class="px-2 py-1.5 rounded border border-amber-600 bg-amber-950/50 text-amber-200 text-[11px] flex flex-wrap items-center gap-2">Has pedido revisar la línea base vigente en el asistente, pero ya tienes un borrador${S.origen ? ' («' + esc(S.origen) + '»)' : ''}.
        <button data-accion="sustituir" class="${UI.btnRojo} !py-0">Sustituir el borrador</button><button data-accion="mantener" class="${UI.btn} !py-0">Mantener el borrador</button></div>` : ''}
      ${strip}
      ${UI.avisos(this.msg.errores, this.msg.avisos, this.msg.info)}
      <section class="border border-slate-800 bg-slate-900/60 rounded p-3">${cuerpo}</section>
      ${p >= 1 && p <= 4 ? `<div><div class="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Comprobaciones de este paso</div>${this.lista(mios)}</div>` : ''}
      <div class="sticky bottom-0 z-20 -mx-3 px-3 py-2 border-t border-slate-800 bg-[#0a0d12] flex items-center gap-2">
        <button data-paso="${p - 1}" ${p ? '' : 'disabled'} class="${UI.btn}">← Anterior</button>
        <button data-paso="5" ${S.max >= 1 ? '' : 'disabled'} class="flex-1 text-center text-[11px] tabnum">${S.max < 1 ? '' : ne ? `<span class="text-red-300">${ne} error(es)</span>${nw ? ` · <span class="text-amber-300">${nw} aviso(s)</span>` : ''}` : `<span class="text-emerald-300">Consistente</span>${nw ? ` · <span class="text-amber-300">${nw} aviso(s)</span>` : ''}`}</button>
        ${sig}</div></div>`);
  }
}

