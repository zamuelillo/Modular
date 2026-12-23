/* =====================================================================
 * ÁRBOL DE CONFIGURACIÓN (1.2 · Fase B)
 * ---------------------------------------------------------------------
 * Fuente maestra de la estructura del producto: conjuntos, subconjuntos y
 * elementos de la EBOM (conjuntos, hardware propio o COTS, software/firmware,
 * documentos y agrupaciones funcionales) con un identificador estable (uid)
 * independiente del código editable. Los datos SWaP son opcionales y solo
 * cuentan si el elemento participa (swap.incluido).
 *
 * El Trader SWaP trabaja sobre una línea base PROYECTADA del árbol:
 *   · participan los elementos físicos marcados (swap.incluido);
 *   · la jerarquía es la de los elementos incluidos (se saltan los excluidos);
 *   · nivel 1 = sistema, nivel 2 = subsistema, hojas = componentes; a más de
 *     3 niveles, los componentes cuelgan del subsistema más cercano;
 *   · un elemento con datos SWaP incompletos impide publicar (no se asumen ceros).
 * «Publicar al Trader» crea una nueva línea base (con sus ECO reaplicados) y una
 * revisión del árbol. Si la línea base cambia por otra vía (CSV, versión,
 * copia de seguridad) el árbol se realinea solo, salvo que tengas cambios sin
 * publicar: entonces se avisa y se elige.
 * ===================================================================== */
const CAMPOS_NODO = ['nombre', 'padre', 'asignacion_g', 'asignacion_vol_m3', 'volumen_m3', 'masa_g', 'x_mm', 'y_mm', 'z_mm', 'elec', 'potencia_w', 'capacidad_wh'];
const CAMPOS_SWAP = ['masa_g', 'x_mm', 'y_mm', 'z_mm', 'volumen_m3', 'elec', 'potencia_w', 'capacidad_wh', 'asignacion_g', 'asignacion_vol_m3'];
/* Tipos de elemento de la EBOM. Solo ASSEMBLY, HW_CUSTOM y HW_COTS son físicos (pueden participar en SWaP). */
const TIPOS_ELEM = { ASSEMBLY: ['Conjunto', '⬢'], HW_CUSTOM: ['Hardware propio', '⬡'], HW_COTS: ['Hardware COTS', '⬡'], SW_FW: ['Software / firmware', '◆'], DOC: ['Documento', '▤'], FUNC: ['Agrupación funcional', '◇'] };
const TIPOS_FIS = new Set(['ASSEMBLY', 'HW_CUSTOM', 'HW_COTS']);
const esFis = e => !!e && TIPOS_FIS.has(e.tipo);
/* Tipos anteriores (Físico, Lógico, Documental) → EBOM. */
const TIPO_ANTIGUO = { FISICO: 'HW_CUSTOM', LOGICO: 'FUNC', DOCUMENTAL: 'DOC' };
const tipoDeNodo = n => n.tipo === 'COMPONENTE' ? 'HW_CUSTOM' : 'ASSEMBLY';
const COLS_CSV_ARBOL = ['codigo', 'nombre', 'tipo', 'padre', 'swap', 'masa_g', 'x_mm', 'y_mm', 'z_mm', 'volumen', 'elec', 'potencia_w', 'capacidad_wh', 'asignacion_g', 'asignacion_vol', 'pn', 'rev', 'mb', 'cant', 'unidad', 'sn', 'efectividad', 'notas'];   // volumen en la unidad de pantalla
const MAX_REVISIONES = 30;

const Arbol = {
  publicando: false, _b: null,

  snapDe(b) { return JSON.stringify({ a: b.aeronave, n: b.nodos, p: b.parametros }); },
  swapVacio(incluido = false) {
    return { incluido, masa_g: null, x_mm: null, y_mm: null, z_mm: null, volumen_m3: null, elec: '', potencia_w: null, capacidad_wh: null, asignacion_g: null, asignacion_vol_m3: null };
  },
  uidNuevo(a) { a.sig = (a.sig || 0) + 1; return 'E' + String(a.sig).padStart(4, '0'); },
  porCodigo(a, c) { return Object.values(a.elementos).find(e => e.codigo === c) || null; },
  hijos(a, uid) { return Object.values(a.elementos).filter(e => (e.padre || null) === (uid || null)); },
  raices(a) { return this.hijos(a, null); },
  ancestros(a, uid) { const o = []; let e = a.elementos[uid]; const vistos = new Set(); while (e?.padre && !vistos.has(e.padre)) { vistos.add(e.padre); o.push(e.padre); e = a.elementos[e.padre]; } return o; },
  esDescendiente(a, uid, de) { return this.ancestros(a, uid).includes(de); },
  codigoLibre(a, pref) { for (let i = 1; i < 10000; i++) { const c = pref + String(i).padStart(3, '0'); if (!this.porCodigo(a, c)) return c; } return pref + Date.now(); },

  /* ---- creación y realineación con la línea base ---- */
  desdeBase(base) {
    const a = { v: 1, rev: 1, sig: 0, elementos: {}, aeronave: {}, parametros: {}, renP: {}, publicado: null, desalineada: false, revisiones: [] };
    this.importar(a, base);
    return a;
  },
  /* Vuelca la línea base en el árbol: actualiza por código, crea lo que falte y
     deja fuera de SWaP (sin borrar) lo que ya no esté en ella. */
  importar(a, base) {
    const uidDe = new Map(Object.values(a.elementos).map(e => [e.codigo, e.uid])), nuevos = new Set();
    for (const n of Object.values(base.nodos)) {
      let e = a.elementos[uidDe.get(n.id)];
      if (!e) { const u = this.uidNuevo(a); e = a.elementos[u] = { uid: u, codigo: n.id, nombre: n.nombre, tipo: tipoDeNodo(n), padre: null, swap: this.swapVacio(true) }; uidDe.set(n.id, u); nuevos.add(u); }
      e.nombre = n.nombre; if (!esFis(e)) e.tipo = tipoDeNodo(n); e.swap = { ...this.swapVacio(true), ...(e.swap || {}), incluido: true };
      for (const c of CAMPOS_SWAP) e.swap[c] = c in n ? n[c] : (c === 'elec' ? '' : null);
    }
    const en = new Set(Object.keys(base.nodos));
    for (const e of Object.values(a.elementos)) if (e.swap?.incluido && !en.has(e.codigo)) e.swap.incluido = false;
    for (const n of Object.values(base.nodos)) {
      const e = a.elementos[uidDe.get(n.id)], padreUid = n.padre ? uidDe.get(n.padre) ?? null : null;
      if (nuevos.has(e.uid)) { e.padre = padreUid; continue; }
      let p = e.padre && a.elementos[e.padre];
      while (p && !(p.swap?.incluido && en.has(p.codigo))) p = p.padre && a.elementos[p.padre];
      if ((p?.uid ?? null) !== padreUid) e.padre = padreUid;
    }
    a.aeronave = clone(base.aeronave);
    a.parametros = Object.fromEntries(Object.entries(base.parametros).map(([k, p]) => [k, { valor: p.valor, unidad: p.unidad, elemento: uidDe.get(p.nodo) ?? null }]));
    a.renP = {}; a.desalineada = false;
    a.publicado = { snap: this.snapDe(base), mapa: Object.fromEntries(Object.values(base.nodos).map(n => [uidDe.get(n.id), n.id])), incl: this.incluidos(a) };
    return a;
  },

  incluidos(a) { return Object.values(a.elementos).filter(e => esFis(e) && e.swap?.incluido).map(e => e.uid); },
  descendientes(a, uid) { const o = []; const rec = u => { for (const h of this.hijos(a, u)) { o.push(h.uid); rec(h.uid); } }; rec(uid); return o; },

  /* ---- alcance SWaP (lo que el Trader contiene frente a lo que el producto tiene) ----
     Pendiente = elemento físico fuera de SWaP, sin elementos SWaP dentro y no declarado fuera de
     alcance; se lista solo el de más arriba. Mientras haya pendientes el resultado es PARCIAL. */
  alcance(a = Store.arbol) {
    const vacio = { pendientes: [], fuera: [], parcial: false };
    if (!a?.elementos) return vacio;
    const incl = new Set(a.publicado?.incl || this.incluidos(a)), cubre = new Map();
    const sinIncl = e => esFis(e) && !incl.has(e.uid) && !this.descendientes(a, e.uid).some(d => incl.has(d));
    const pend = [], fuera = [];
    for (const e of Object.values(a.elementos)) {
      if (!sinIncl(e) || this.ancestros(a, e.uid).some(u => sinIncl(a.elementos[u]))) continue;
      (e.alcance ? fuera : pend).push(e);
    }
    return { pendientes: pend, fuera, parcial: pend.length > 0 };
  },
  declararFuera(a, uid, motivo, quien = null) {
    const e = a.elementos[uid]; e.alcance = { motivo, fecha: new Date().toISOString(), quien };
    Registro.anotar('ALCANCE', `${e.codigo} «${e.nombre}» declarado fuera de alcance SWaP: ${motivo}`, { codigo: e.codigo, motivo });
    this.guardar(); Store.emit('arbol');
  },
  reincorporar(a, uid) {
    const e = a.elementos[uid]; delete e.alcance;
    Registro.anotar('ALCANCE', `${e.codigo} «${e.nombre}» vuelve al alcance pendiente de resolver`, { codigo: e.codigo });
    this.guardar(); Store.emit('arbol');
  },
  /* Efecto de incluir/excluir un conjunto de elementos sobre la proyección (sin tocar el árbol). */
  efecto(a, uids, incluir) {
    const b = { ...a, elementos: clone(a.elementos) };
    const sub = new Set(uids.flatMap(u => [u, ...this.descendientes(a, u)]).filter(u => esFis(b.elementos[u])));
    for (const u of uids) if (esFis(b.elementos[u])) b.elementos[u].swap.incluido = incluir;
    const P0 = this.proyectar(a), P1 = this.proyectar(b);
    const cods = new Set([...sub].map(u => a.elementos[u].codigo));
    const eco = Store.cola.filter(i => i.delta.cambios.some(c => cods.has(c.objetivo) || cods.has(c.padre)));
    const parametros = Object.entries(a.parametros).filter(([, p]) => sub.has(p.elemento)).map(([k]) => k);
    const pruebas = (Store.motor.base.pruebas || []).filter(t => t.dependencias.some(d => cods.has(d)) || t.parametros.some(p => parametros.includes(p)));
    return { k0: P0.errores.length ? null : M.metricas(P0.mod), k1: P1.errores.length ? null : M.metricas(P1.mod), errores1: P1.errores, incompletos: P1.incompletos.size - P0.incompletos.size,
      codigos: [...cods], eco, ecoAplicados: eco.filter(i => i.estado === 'APLICADO').length, parametros, pruebas, n: sub.size };
  },

  /* ---- proyección al Trader ---- */
  proyectar(a) {
    const E = [], Av = [], nodos = {}, emitidos = new Map(), nivel = new Map(), incompletos = new Set();
    const els = Object.values(a.elementos), inc = els.filter(e => esFis(e) && e.swap?.incluido), incSet = new Set(inc.map(e => e.uid));
    const padreP = e => { let p = e.padre && a.elementos[e.padre]; const v = new Set(); while (p && !incSet.has(p.uid) && !v.has(p.uid)) { v.add(p.uid); p = p.padre && a.elementos[p.padre]; } return p && incSet.has(p.uid) ? p : null; };
    const hp = new Map();
    for (const e of inc) { const k = padreP(e)?.uid ?? null; if (!hp.has(k)) hp.set(k, []); hp.get(k).push(e); }
    const cods = new Map();
    for (const e of els) { if (!cods.has(e.codigo)) cods.set(e.codigo, []); cods.get(e.codigo).push(e); }
    for (const [c, l] of cods) if (l.length > 1) E.push(`Código ${c} repetido en ${l.length} elementos.`);
    for (const e of els) if (!ID_RE.test(e.codigo || '') || e.codigo === RAIZ) E.push(`${e.codigo || '(sin código)'}: código no válido (letras, números, _ - .).`);
    for (const e of els) if (e.padre && !a.elementos[e.padre]) E.push(`${e.codigo}: su padre no existe.`);
    for (const e of els) if (this.ancestros(a, e.uid).includes(e.uid)) E.push(`${e.codigo}: forma un ciclo en el árbol.`);
    const falta = e => {
      const s = e.swap, f = [];
      for (const k of ['masa_g', 'x_mm', 'y_mm', 'z_mm', 'volumen_m3']) if (!fin(s[k])) f.push(k);
      if (s.elec && !(s.elec in ROLES)) f.push('elec');
      if (s.elec && !fin(s.potencia_w)) f.push('potencia_w');
      if (s.elec === 'BATERIA' && !fin(s.capacidad_wh)) f.push('capacidad_wh');
      return f;
    };
    const visitar = (e, prof, ancla) => {
      const hs = hp.get(e.uid) || [];
      if (hs.length && prof >= 2) {
        nivel.set(e.uid, 'AGRUPADOR'); Av.push(`${e.codigo} agrupa elementos a más de 3 niveles: sus componentes cuelgan de ${ancla}.`);
        for (const h of hs) visitar(h, prof, ancla); return;
      }
      if (hs.length) {
        const sis = prof === 0, s = e.swap;
        if (['masa_g', 'volumen_m3'].some(k => fin(s[k]))) Av.push(`${e.codigo} tiene datos de masa o volumen propios y elementos dentro: solo cuentan sus elementos (no se suma dos veces).`);
        nodos[e.codigo] = sis ? { id: e.codigo, tipo: 'SISTEMA', nombre: e.nombre, padre: null, asignacion_g: fin(s.asignacion_g) ? s.asignacion_g : null, asignacion_vol_m3: fin(s.asignacion_vol_m3) ? s.asignacion_vol_m3 : null }
          : { id: e.codigo, tipo: 'SUBSISTEMA', nombre: e.nombre, padre: ancla };
        emitidos.set(e.uid, e.codigo); nivel.set(e.uid, sis ? 'SISTEMA' : 'SUBSISTEMA');
        for (const h of hs) visitar(h, prof + 1, e.codigo); return;
      }
      if (Arbol.hijos(a, e.uid).length && !['masa_g', 'x_mm', 'y_mm', 'z_mm', 'volumen_m3'].some(k => fin(e.swap[k]))) {
        nivel.set(e.uid, 'AGRUPADOR'); Av.push(`${e.codigo} se queda sin elementos SWaP dentro: no se publica.`); return;   // antiguo conjunto cuyos elementos se han excluido
      }
      nivel.set(e.uid, 'COMPONENTE');
      if (prof === 0) { E.push(`${e.codigo}: es un elemento SWaP de primer nivel sin sistema. Cuélgalo de un elemento que también participe en SWaP.`); return; }
      const f = falta(e);
      if (f.length) { incompletos.add(e.uid); E.push(`${e.codigo}: faltan datos SWaP (${f.join(', ')}).`); return; }
      const s = e.swap;
      nodos[e.codigo] = { id: e.codigo, tipo: 'COMPONENTE', nombre: e.nombre, padre: ancla, masa_g: s.masa_g, x_mm: s.x_mm, y_mm: s.y_mm, z_mm: s.z_mm, elec: s.elec || '', potencia_w: s.elec ? s.potencia_w : 0, capacidad_wh: s.elec === 'BATERIA' ? s.capacidad_wh : 0, volumen_m3: s.volumen_m3 };
      emitidos.set(e.uid, e.codigo);
    };
    for (const r of hp.get(null) || []) visitar(r, 0, null);
    const mapa = a.publicado?.mapa || {}, base = Store.motor?.base, ren = {};
    for (const [uid, viejo] of Object.entries(mapa)) { const nuevo = emitidos.get(uid); if (nuevo && nuevo !== viejo && base?.nodos[viejo]) ren[viejo] = nuevo; }
    const parametros = {};
    for (const [k, p] of Object.entries(a.parametros)) {
      const dueno = p.elemento && emitidos.get(p.elemento);
      if (!dueno) { Av.push(`El parámetro ${k} pertenece a un elemento que no está en SWaP: se omite al publicar (las pruebas que lo usan perderán esa dependencia).`); continue; }
      parametros[k] = { valor: p.valor, unidad: p.unidad, nodo: dueno };
    }
    const pruebas = clone(base?.pruebas || []).map(t => ({ ...t,
      dependencias: t.dependencias.map(x => x === RAIZ ? x : (ren[x] ?? x)).filter(x => x === RAIZ || nodos[x]),
      parametros: t.parametros.map(p => a.renP[p] ?? p).filter(p => parametros[p]) }));
    const mod = { aeronave: clone(a.aeronave), nodos, parametros, pruebas };
    if (!E.length) { const v = M.validar(mod); E.push(...v.errores); Av.push(...v.avisos); }
    return { mod, ren, renP: { ...a.renP }, errores: E, avisos: Av, emitidos, nivel, incompletos };
  },

  /* Cambios de la proyección respecto a la línea base vigente. */
  diff(base, mod, ren = {}, renP = {}) {
    const out = [], fv = v => v === null || v === undefined || v === '' ? '—' : typeof v === 'number' ? fmtN(v) : String(v);
    for (const def of Object.values(AERO)) if (base.aeronave[def.k] !== mod.aeronave[def.k]) out.push(`Aeronave · ${def.et}: ${fv(base.aeronave[def.k])} → ${fv(mod.aeronave[def.k])}`);
    const vistos = new Set();
    for (const [bid, bn] of Object.entries(base.nodos)) {
      const cid = ren[bid] ?? bid, n = mod.nodos[cid];
      if (!n) { out.push(`Sale del Trader ${bn.tipo.toLowerCase()} ${bid} «${bn.nombre}»`); continue; }
      vistos.add(cid);
      const cs = cid !== bid ? [`código → ${cid}`] : [];
      for (const f of CAMPOS_NODO) if (f in bn || f in n) {
        const bv = f === 'padre' ? (bn.padre ? (ren[bn.padre] ?? bn.padre) : null) : bn[f];
        if ((bv ?? null) !== (n[f] ?? null)) cs.push(`${f}: ${fv(bv)} → ${fv(n[f])}`);
      }
      if (cs.length) out.push(`${bid}: ${cs.join(', ')}`);
    }
    for (const [id, n] of Object.entries(mod.nodos)) if (!vistos.has(id)) out.push(`Entra en el Trader ${n.tipo.toLowerCase()} ${id} «${n.nombre}»`);
    const vp = new Set();
    for (const [bid, bp] of Object.entries(base.parametros)) {
      const cid = renP[bid] ?? bid, p = mod.parametros[cid];
      if (!p) { out.push(`Sale parámetro ${bid}`); continue; }
      vp.add(cid);
      const cs = cid !== bid ? [`nombre → ${cid}`] : [];
      if (bp.valor !== p.valor) cs.push(`valor: ${fv(bp.valor)} → ${fv(p.valor)}`);
      if (bp.unidad !== p.unidad) cs.push(`unidad: ${fv(bp.unidad)} → ${fv(p.unidad)}`);
      if ((ren[bp.nodo] ?? bp.nodo) !== p.nodo) cs.push(`elemento: ${bp.nodo} → ${p.nodo}`);
      if (cs.length) out.push(`Parámetro ${bid}: ${cs.join(', ')}`);
    }
    for (const id of Object.keys(mod.parametros)) if (!vp.has(id)) out.push(`Nuevo parámetro ${id}`);
    return out;
  },

  /* ---- publicar y revisiones ---- */
  instantanea(a) { return { elementos: clone(a.elementos), aeronave: clone(a.aeronave), parametros: clone(a.parametros), sig: a.sig }; },
  revisar(a, desc, lb = null) {
    a.rev = (a.rev || 0) + 1;
    a.revisiones.push({ rev: a.rev, fecha: new Date().toISOString(), desc, lb, n: Object.keys(a.elementos).length, snap: this.instantanea(a) });
    if (a.revisiones.length > MAX_REVISIONES) a.revisiones = a.revisiones.slice(-MAX_REVISIONES);
  },
  publicar(a = Store.arbol) {
    if (Topes.v) Topes.imponerArbol(Topes.v, a);
    const p = this.proyectar(a);
    if (p.errores.length) return { errores: p.errores };
    const cambios = this.diff(Store.motor.base, p.mod, p.ren, p.renP);
    if (!cambios.length) return { errores: [], cambios, n: 0 };
    this.publicando = true;
    try {
      const n = Store.guardarBase(p.mod, p.ren, p.renP, `${cambios.length} cambio(s) desde el Árbol de configuración`);
      a.publicado = { snap: this.snapDe(Store.motor.base), mapa: Object.fromEntries([...p.emitidos].map(([u, c]) => [u, c])), incl: this.incluidos(a) };
      a.renP = {}; a.desalineada = false;
      const lb = 'LB-' + String(Store.proyecto.lbSeq || 0).padStart(3, '0');
      this.revisar(a, `Publicado al Trader (${cambios.length} cambios)`, lb);
      this._b = Store.motor.base;
      this.guardar();
      return { errores: [], cambios, n, lb, avisos: p.avisos };
    } finally { this.publicando = false; }
  },
  restaurarRevision(a, rev) {
    const r = a.revisiones.find(x => x.rev === rev); if (!r) return false;
    const s = clone(r.snap); Object.assign(a, { elementos: s.elementos, aeronave: s.aeronave, parametros: s.parametros, sig: Math.max(a.sig || 0, s.sig || 0), renP: {} });
    return true;
  },
  pendiente(a = Store.arbol) { try { return this.snapDe(this.proyectar(a).mod) !== a.publicado?.snap; } catch { return false; } },

  /* ---- persistencia y vigilancia de la línea base ---- */
  guardar() { if (Store.arbol) DB.guardar('arbol', Store.arbol); },
  /* Árboles anteriores a la EBOM: tipos Físico/Lógico/Documental y BOM con fabricar/comprar. */
  migrarElems(els) {
    for (const e of Object.values(els || {})) {
      if (TIPO_ANTIGUO[e.tipo]) e.tipo = e.tipo === 'FISICO' ? (Object.values(els).some(h => h.padre === e.uid && h.tipo === 'FISICO' || h.padre === e.uid && TIPOS_FIS.has(h.tipo)) ? 'ASSEMBLY' : e.bom?.fuente === 'COMPRA' ? 'HW_COTS' : 'HW_CUSTOM') : TIPO_ANTIGUO[e.tipo];
      if (e.bom && 'fuente' in e.bom) { e.bom.mb = e.bom.fuente === 'COMPRA' ? 'BUY' : 'MAKE'; delete e.bom.fuente; }
    }
  },
  migrar(a) { if (!a) return a; this.migrarElems(a.elementos); for (const r of a.revisiones || []) this.migrarElems(r.snap?.elementos); return a; },
  iniciar() {
    if (!Store.arbol?.elementos) Store.arbol = this.desdeBase(Store.motor.base); else this.migrar(Store.arbol);
    Bom.sembrarDemo(Store.arbol);
    this._b = null; this.alinear(); this.guardar();
  },
  alinear() {
    const b = Store.motor?.base, a = Store.arbol;
    if (!a || !b || this.publicando || b === this._b) return;
    this._b = b;
    const snap = this.snapDe(b);
    if (snap === a.publicado?.snap) return;
    const P = this.proyectar(a), ediciones = P.errores.length > 0 || this.snapDe(P.mod) !== a.publicado?.snap;   // con errores no se puede comparar: se asume que hay ediciones
    if (ediciones) a.desalineada = true; else this.importar(a, b);
    this.guardar(); Store.emit('arbol');
  },

  /* ---- CSV / Excel ---- */
  aCSV(a) {
    const q = v => { const s = v === null || v === undefined ? '' : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const cod = u => a.elementos[u]?.codigo || '', l = [COLS_CSV_ARBOL.join(';')];
    const orden = []; const rec = (uid, d) => { const e = a.elementos[uid]; orden.push(e); for (const h of this.hijos(a, uid)) rec(h.uid, d + 1); };
    for (const r of this.raices(a)) rec(r.uid, 0);
    for (const e of orden) {
      const s = e.swap || this.swapVacio();
      l.push([e.codigo, e.nombre, e.tipo, cod(e.padre), s.incluido ? 'SI' : 'NO', s.masa_g, s.x_mm, s.y_mm, s.z_mm, fin(s.volumen_m3) ? UV.ver(s.volumen_m3) : '', s.elec, s.potencia_w, s.capacidad_wh, s.asignacion_g, fin(s.asignacion_vol_m3) ? UV.ver(s.asignacion_vol_m3) : '', ...(b => [b.pn, b.rev, b.mb, b.cant, b.unidad, b.serie ? 'SI' : 'NO', b.ef, b.notas])(Bom.de(e))].map(q).join(';'));
    }
    return l.join('\n');
  },
  /* Divide una línea CSV (;) o TSV respetando las comillas. */
  partir(l) {
    const sep = l.includes('\t') ? '\t' : ';', o = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && !cur.trim()) { q = true; cur = ''; }
      else if (ch === sep) { o.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    o.push(cur.trim()); return o;
  },
  /* Pegado o CSV: id existente → actualiza las celdas no vacías; nuevo → alta. */
  desdeTexto(a, texto) {
    const E = [], filas = [];
    texto.split(/\r?\n/).filter(l => l.trim()).forEach((l, i) => {
      const c = this.partir(l);
      if (i === 0 && norm(c[0]) === 'codigo') return;
      filas.push({ i: i + 1, f: Object.fromEntries(COLS_CSV_ARBOL.map((k, j) => [k, c[j] ?? ''])) });
    });
    let nuevos = 0, act = 0;
    for (const { i, f } of filas) {
      const ctx = `Línea ${i} (${f.codigo || '?'})`;
      if (!ID_RE.test(f.codigo) || f.codigo === RAIZ) { E.push(`${ctx}: código no válido.`); continue; }
      let e = this.porCodigo(a, f.codigo);
      if (!e) { const u = this.uidNuevo(a); e = a.elementos[u] = { uid: u, codigo: f.codigo, nombre: f.nombre || f.codigo, tipo: 'HW_CUSTOM', padre: null, swap: this.swapVacio(false) }; e._nuevo = true; nuevos++; } else act++;
      if (f.nombre) e.nombre = f.nombre;
      if (f.tipo) { let t = norm(f.tipo).toUpperCase().replace('Í', 'I'); t = TIPO_ANTIGUO[t] || t; if (t in TIPOS_ELEM) { e.tipo = t; if (!esFis(e)) e.swap.incluido = false; } else E.push(`${ctx}: tipo "${f.tipo}" no válido (${Object.keys(TIPOS_ELEM).join(', ')}).`); }
      if (f.pn || f.rev || f.mb || f.cant || f.unidad || f.sn || f.efectividad || f.notas) {
        const b = e.bom = Bom.de(e), mb = f.mb.toUpperCase();
        if (f.pn) b.pn = f.pn; if (f.rev) b.rev = f.rev; if (f.unidad) b.unidad = f.unidad; if (f.efectividad) b.ef = f.efectividad; if (f.notas) b.notas = f.notas;
        if (f.mb) { if (mb in MB_BOM) b.mb = mb; else E.push(`${ctx}: make/buy "${f.mb}" no válido (MAKE, BUY, COTS_MOD).`); }
        if (f.cant) { const v = num(f.cant); if (v > 0) b.cant = v; else E.push(`${ctx}: cantidad "${f.cant}" no válida (> 0).`); }
        if (f.sn) b.serie = /^(si|sí|s|1|true|x)$/i.test(f.sn);
      }
      if (f.swap) e.swap.incluido = /^(si|sí|s|1|true|x)$/i.test(f.swap);
      for (const k of ['masa_g', 'x_mm', 'y_mm', 'z_mm', 'potencia_w', 'capacidad_wh', 'asignacion_g']) {
        const v = num(f[k]); if (Number.isNaN(v)) E.push(`${ctx}: ${k} no numérico (${f[k]}), se ignora.`); else if (v !== null) e.swap[k] = v;
      }
      for (const [k, d] of [['volumen', 'volumen_m3'], ['asignacion_vol', 'asignacion_vol_m3']]) { const v = num(f[k]); if (Number.isNaN(v)) E.push(`${ctx}: ${k} no numérico, se ignora.`); else if (v !== null) e.swap[d] = UV.leer(v); }
      if (f.elec) { const r = rolDe(f.elec); if (r in ROLES) e.swap.elec = r; else E.push(`${ctx}: rol "${f.elec}" no válido, se ignora.`); }
    }
    for (const { i, f } of filas) {
      if (!f.padre) continue; const e = this.porCodigo(a, f.codigo), p = this.porCodigo(a, f.padre);
      if (!e) continue;
      if (!p) E.push(`Línea ${i} (${f.codigo}): padre "${f.padre}" no existe.`); else if (p.uid === e.uid || this.esDescendiente(a, p.uid, e.uid)) E.push(`Línea ${i} (${f.codigo}): el padre crearía un ciclo.`); else e.padre = p.uid;
    }
    for (const e of Object.values(a.elementos)) delete e._nuevo;
    return { errores: E, nuevos, act };
  }
};

/* ===== <vista-arbol> =================================================== */
class VistaArbol extends Vista {
  iniciar() {
    this.sec = 'arbol'; this.sel = null; this.q = ''; this.col = new Set(); this.confirmar = null; this.verCambios = false; this.pegado = ''; this.descRev = '';
    this.msg = { errores: [], avisos: [], info: '' }; this.pend = null; this.motivo = '';
    Store.on('arbol', () => this.programar());
    Store.on('arbol-sel', e => { this.sel = e.detail.uid; this.sec = 'arbol'; this.programar(); });
    this.addEventListener('click', e => this.onClick(e));
    this.addEventListener('change', e => this.onChange(e));
    this.addEventListener('input', e => {
      const t = e.target;
      if (t.id === 'ar-sn') { this.snEf = t.value.trim(); clearTimeout(this._t); this._t = setTimeout(() => this.render(), 250); }
      if (t.id === 'ar-q') { this.q = t.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 250); }
      if (t.id === 'ar-pegar') this.pegado = t.value;
      if (t.id === 'nv-codigo' && this.nuevo) this.nuevo.codigo = t.value;
      if (t.id === 'nv-nombre' && this.nuevo) this.nuevo.nombre = t.value;
      if (t.id === 'ar-desc') this.descRev = t.value;
      if (t.id === 'ar-motivo') this.motivo = t.value;
    });
  }
  get A() { return Store.arbol; }
  cambio(info = '') { this.msg.info = info; Arbol.guardar(); this.programar(); }

  /* «＋ Elemento» / «＋ Hijo» no crean nada hasta confirmar: antes se piden código, nombre y tipo */
  pedirNuevo(padreUid) {
    const a = this.A, pref = padreUid ? (a.elementos[padreUid].codigo + '-') : 'EL-';
    this.nuevo = { padre: padreUid || null, codigo: Arbol.codigoLibre(a, pref), nombre: '', tipo: padreUid ? 'HW_CUSTOM' : 'ASSEMBLY' }; this.confirmar = null;
  }
  htmlNuevo() {
    const n = this.nuevo; if (!n) return '';
    const a = this.A, p = n.padre ? a.elementos[n.padre] : null;
    return `<div class="border border-sky-700 bg-sky-950/40 rounded p-2 mb-2 space-y-1.5 text-[11px]" data-nuevo>
      <b class="text-slate-100">Nuevo elemento ${p ? `dentro de ${esc(p.codigo)} · ${esc(p.nombre)}` : 'en la raíz del árbol'}</b>
      <div class="flex flex-wrap items-center gap-2">
        <label class="text-slate-400">Código <input id="nv-codigo" data-foco="nv-codigo" value="${esc(n.codigo)}" class="${UI.inp} !w-40 !py-0.5"></label>
        <label class="text-slate-400">Nombre <input id="nv-nombre" data-foco="nv-nombre" value="${esc(n.nombre)}" placeholder="p. ej. Soporte de motor" class="${UI.inp} !w-56 !py-0.5"></label>
        <label class="text-slate-400">Tipo <select id="nv-tipo" class="${UI.inp} !w-56 !py-0.5">${Object.entries(TIPOS_ELEM).map(([k, [t]]) => `<option value="${k}" ${k === n.tipo ? 'selected' : ''}>${k} · ${t}</option>`).join('')}</select></label></div>
      <div class="flex gap-2"><button data-accion="nuevo-ok" class="${UI.btnVerde}">Crear</button><button data-accion="nuevo-no" class="${UI.btn}">Cancelar</button></div></div>`;
  }

  /* Equipos de Arquitectura que aún no están en el árbol. El elemento se crea cuando su traza ya se ha guardado. */
  htmlTraer() {
    if (!this.traer) return '';
    const l = window.VERTICE_CFG.recursosSinElemento() || [], p = this.A.elementos[this.sel];
    return `<div class="border border-sky-700 bg-sky-950/40 rounded p-2 mb-2 space-y-1.5 text-[11px]" data-traer>
      <b class="text-slate-100">Traer de Arquitectura ${p ? `dentro de ${esc(p.codigo)} · ${esc(p.nombre)}` : 'a la raíz del árbol'}</b>
      ${l.length ? `<select id="tr-ref" data-foco="tr-ref" aria-label="Equipo de Arquitectura" class="${UI.inp} !py-0.5">${l.map(r => `<option value="${esc(r.ref)}" ${r.ref === this.traer.ref ? 'selected' : ''}>${esc(r.codigo)} · ${esc(r.nombre)}${r.software ? ' (software)' : ''}</option>`).join('')}</select>` : '<div class="text-slate-400">Todos los equipos de Arquitectura están ya en el árbol.</div>'}
      <div class="flex gap-2"><button data-accion="traer-ok" ${l.length && !this.traer.va ? '' : 'disabled'} class="${UI.btnVerde}">Traer</button><button data-accion="traer-no" class="${UI.btn}">Cancelar</button></div></div>`;
  }
  async traerRecurso() {
    const cfg = window.VERTICE_CFG, l = cfg.recursosSinElemento() || [], r = l.find(x => x.ref === this.traer.ref) || l[0], a = this.A; if (!r) return;
    const padre = a.elementos[this.sel] ? this.sel : null, uid = Arbol.uidNuevo(a); this.traer.va = true;
    try {
      await cfg.enlazarRecurso(uid, r.ref);
      const base = r.codigo.replace(/[^\w.-]+/g, '-'), codigo = ID_RE.test(base) && base !== RAIZ && !Arbol.porCodigo(a, base) ? base : Arbol.codigoLibre(a, (ID_RE.test(base) ? base : 'EL') + '-');
      this.nuevoElemento(padre, r.software ? 'SW_FW' : 'HW_CUSTOM', codigo, r.nombre, uid); this.traer = null; this.msg.errores = []; this.cambio(`${codigo} traído de Arquitectura. Completa sus datos para que participe en SWaP.`);
    } catch (x) { this.traer = null; this.msg = { errores: [`No se ha traído ${r.codigo}: ${x.message}.`], avisos: [], info: '' }; this.render(); }
  }

  nuevoElemento(padreUid, tipo = padreUid ? 'HW_CUSTOM' : 'ASSEMBLY', codigo = null, nombre = '', uid = Arbol.uidNuevo(this.A)) {
    const a = this.A, pref = padreUid ? (a.elementos[padreUid].codigo + '-') : 'EL-';
    a.elementos[uid] = { uid, codigo: codigo || Arbol.codigoLibre(a, pref), nombre: nombre || 'Nuevo elemento', tipo, padre: padreUid || null, swap: Arbol.swapVacio(false) };
    this.sel = uid; this.sec = 'arbol'; if (padreUid) this.col.delete(padreUid);
  }

  onChange(e) {
    const t = e.target, a = this.A;
    if (t.id === 'ar-cfg') { this.cfgEf = t.value; return this.render(); }
    if (t.id === 'tr-ref' && this.traer) { this.traer.ref = t.value; return; }
    if (t.id === 'nv-tipo' && this.nuevo) { this.nuevo.tipo = t.value; return; }
    if (t.id === 'ar-na') { this.verNA = t.checked; return this.render(); }
    if (t.dataset.tick) {
      const el = a.elementos[t.dataset.tick]; if (!el || !esFis(el)) return;
      if (!t.checked) { this.pend = { accion: 'excluir', uids: [el.uid], rama: false }; return this.render(); }   // excluir siempre se revisa antes
      this.pend = null; el.swap.incluido = true; return this.cambio();
    }
    if (t.dataset.vinculo) { t.disabled = true; Topes.cfg.vincular(t.dataset.vinculo, t.value || null).catch(x => { this.msg.errores = ['No se pudo guardar: ' + x.message]; }).then(() => this.programar()); return; }
    if (t.dataset.aero) { const def = AERO[t.dataset.aero]; a.aeronave[def.k] = def.texto ? t.value : def.vol ? UV.leer(num(t.value) ?? 0) : (num(t.value) ?? NaN); return this.cambio(); }
    if (t.dataset.p) {
      const id = t.dataset.p, c = t.dataset.c;
      if (c === 'id') {
        const nv = t.value.trim();
        if (nv !== id) {
          if (!ID_RE.test(nv)) this.msg.errores = [`Nombre de parámetro "${nv}" no válido.`];
          else if (a.parametros[nv]) this.msg.errores = [`Ya existe el parámetro ${nv}.`];
          else {
            const o = Object.keys(a.renP).find(k => a.renP[k] === id) ?? (Store.motor.base.parametros[id] ? id : null);
            a.parametros = Object.fromEntries(Object.entries(a.parametros).map(([k, p]) => [k === id ? nv : k, p]));
            if (o) a.renP[o] = nv; this.msg.errores = [];
          }
        }
      } else if (c === 'valor') a.parametros[id].valor = num(t.value) ?? NaN;
      else if (c === 'elemento') a.parametros[id].elemento = t.value;
      else a.parametros[id][c] = t.value;
      return this.cambio();
    }
    if (t.dataset.e) {
      const el = a.elementos[this.sel]; if (!el) return;
      const c = t.dataset.e, s = el.swap;
      this.msg.errores = [];
      if (c === 'codigo') { const nv = t.value.trim(); if (nv !== el.codigo) { if (!ID_RE.test(nv) || nv === RAIZ) this.msg.errores = [`Código "${nv}" no válido (letras, números, _ - .).`]; else if (Arbol.porCodigo(a, nv)) this.msg.errores = [`Ya existe un elemento con el código ${nv}.`]; else el.codigo = nv; } }
      else if (c === 'nombre') el.nombre = t.value;
      else if (c === 'tipo') { el.tipo = t.value; if (!esFis(el)) s.incluido = false; }
      else if (c === 'padre') {
        const p = t.value || null;
        if (p && (p === el.uid || Arbol.esDescendiente(a, p, el.uid))) this.msg.errores = ['No se puede mover un elemento dentro de sí mismo o de sus descendientes.']; else el.padre = p;
      } else if (c === 'incluido') s.incluido = t.checked;
      else if (c === 'elec') s.elec = t.value;
      else if (c === 'volumen_m3' || c === 'asignacion_vol_m3') { const v = num(t.value); s[c] = v === null ? null : UV.leer(v); }
      else { const v = num(t.value); s[c] = v === null ? null : v; }
      const tope = c.startsWith('asignacion') && Topes.v ? Topes.imponerArbol(Topes.v, a) : [];
      return this.cambio(tope.join(' · '));
    }
  }

  onClick(e) {
    const b = e.target.closest('[data-accion],[data-sec]');
    if (!b || b.disabled) return;
    if (b.dataset.sec) { this.sec = b.dataset.sec; this.confirmar = null; return this.render(); }
    const a = this.A, id = b.dataset.id;
    if (!['sel', 'toggle', 'expandir', 'contraer', 'ver-cambios'].includes(b.dataset.accion)) this.msg = { errores: [], avisos: [], info: '' };
    switch (b.dataset.accion) {
      case 'sel': this.sel = id; this.confirmar = null; return this.render();
      case 'toggle': this.col.has(id) ? this.col.delete(id) : this.col.add(id); return this.render();
      case 'expandir': this.col.clear(); return this.render();
      case 'contraer': Object.values(a.elementos).forEach(x => { if (Arbol.hijos(a, x.uid).length) this.col.add(x.uid); }); return this.render();
      case 'rama': {
        const accion = b.dataset.modo, uids = [id, ...Arbol.descendientes(a, id)].filter(u => esFis(a.elementos[u]));
        this.pend = { accion, uids, rama: true }; return this.render();
      }
      case 'pend-ok': {
        const p = this.pend; this.pend = null; if (!p) return;
        for (const u of p.uids) if (esFis(a.elementos[u])) a.elementos[u].swap.incluido = p.accion === 'incluir';
        this.msg = { errores: [], avisos: [], info: `${p.uids.length} elemento(s) ${p.accion === 'incluir' ? 'marcados como participantes en SWaP' : 'excluidos de SWaP (siguen en el árbol)'}. Pendiente de publicar.` }; break;
      }
      case 'pend-no': this.pend = null; return this.render();
      case 'fuera': {
        const m = this.motivo.trim(), e = a.elementos[id];
        if (!m) { this.msg = { errores: ['Indica el motivo para declararlo fuera de alcance.'], avisos: [], info: '' }; return this.render(); }
        Arbol.declararFuera(a, id, m, Store.proyecto.activa); this.motivo = ''; this.msg = { errores: [], avisos: [], info: `${e.codigo} declarado fuera de alcance.` }; break;
      }
      case 'dentro': Arbol.reincorporar(a, id); this.msg = { errores: [], avisos: [], info: 'Declaración de fuera de alcance retirada: vuelve a contar como pendiente.' }; break;
      case 'traer': this.traer = {}; this.nuevo = null; return this.render();
      case 'traer-no': this.traer = null; return this.render();
      case 'traer-ok': b.disabled = true; this.traerRecurso(); return;
      case 'add-raiz': this.pedirNuevo(null); return this.render();
      case 'add-hijo': this.pedirNuevo(id); return this.render();
      case 'nuevo-no': this.nuevo = null; return this.render();
      case 'nuevo-ok': {
        const n = this.nuevo; if (!n) return this.render();
        const c = String(n.codigo || '').trim();
        if (!ID_RE.test(c) || c === RAIZ) { this.msg = { errores: [`Código "${c}" no válido (letras, números, _ - .).`], avisos: [], info: '' }; return this.render(); }
        if (Arbol.porCodigo(a, c)) { this.msg = { errores: [`Ya existe un elemento con el código ${c}.`], avisos: [], info: '' }; return this.render(); }
        this.nuevo = null; this.msg.errores = []; this.nuevoElemento(n.padre, n.tipo, c, n.nombre.trim()); break;
      }
      case 'cerrar-ficha': this.sel = null; this.confirmar = null; return this.render();
      case 'dup': this.confirmar = 'D:' + id; return this.render();
      case 'dup-no': this.confirmar = null; return this.render();
      case 'dup-ok': {
        this.confirmar = null; const o = a.elementos[id]; if (!o) return this.render(); const uid = Arbol.uidNuevo(a);
        a.elementos[uid] = { ...clone(o), uid, codigo: Arbol.codigoLibre(a, o.codigo + '-C'), nombre: o.nombre + ' (copia)' }; this.sel = uid; break;
      }
      case 'del': {
        if (this.confirmar !== id) { this.confirmar = id; return this.render(); }
        this.confirmar = null; const el = a.elementos[id];
        if (Arbol.hijos(a, id).length) { this.msg.errores = [`${el.codigo} tiene elementos dentro: elimínalos o muévelos primero.`]; break; }
        const ps = Object.entries(a.parametros).filter(([, p]) => p.elemento === id).map(([k]) => k);
        if (ps.length) { this.msg.errores = [`${el.codigo} es dueño de parámetros CAD (${ps.join(', ')}): reasígnalos o elimínalos primero.`]; break; }
        delete a.elementos[id]; if (this.sel === id) this.sel = null; this.msg.errores = []; break;
      }
      case 'add-param': {
        let i = 1; while (a.parametros['Parametro_' + i]) i++;
        const el = Object.values(a.elementos).find(x => esFis(x));
        if (!el) { this.msg.errores = ['No hay elementos físicos a los que asociar el parámetro.']; break; }
        a.parametros['Parametro_' + i] = { valor: 0, unidad: '', elemento: el.uid }; break;
      }
      case 'del-param':
        if (this.confirmar !== 'P:' + id) { this.confirmar = 'P:' + id; return this.render(); }
        this.confirmar = null; delete a.parametros[id]; break;
      case 'ver-cambios': this.verCambios = !this.verCambios; return this.render();
      case 'publicar': {
        const r = Arbol.publicar(a);
        this.msg = r.errores.length ? { errores: r.errores.slice(0, 8), avisos: [], info: '' }
          : { errores: [], avisos: r.avisos || [], info: r.cambios.length ? `Publicado como ${r.lb}: ${r.cambios.length} cambio(s).${r.n ? ` ${r.n} ECO aplicados se han reaplicado sobre la nueva línea base.` : ''}` : 'No hay cambios que publicar.' };
        return this.render();
      }
      case 'importar-trader': Arbol.importar(a, Store.motor.base); this.msg = { errores: [], avisos: [], info: 'El árbol se ha realineado con la línea base del Trader (lo que no está en ella queda fuera de SWaP, sin borrarse).' }; break;
      case 'ignorar-alineacion': a.desalineada = false; break;
      case 'revision': Arbol.revisar(a, this.descRev.trim() || 'Revisión manual'); this.descRev = ''; this.msg = { errores: [], avisos: [], info: `Revisión ${a.rev} guardada.` }; break;
      case 'rev-restaurar':
        if (this.confirmar !== 'R:' + id) { this.confirmar = 'R:' + id; return this.render(); }
        this.confirmar = null; Arbol.restaurarRevision(a, +id); this.sel = null; this.msg = { errores: [], avisos: [], info: `Árbol restaurado a la revisión ${id} (pendiente de publicar).` }; break;
      case 'pegar': {
        const r = Arbol.desdeTexto(a, this.pegado);
        this.msg = { errores: r.errores, avisos: [], info: `Importación: ${r.nuevos} elemento(s) nuevos, ${r.act} actualizados (pendiente de publicar).` };
        if (r.nuevos || r.act) this.pegado = ''; break;
      }
      case 'exp-csv': descargar('arbol_configuracion.csv', Arbol.aCSV(a)); return;
      default: return;
    }
    this.cambio(this.msg.info);
  }

  inp(attrs, valor, { ancho = 'w-24', num: esNum = false, error = false, ph = '' } = {}) {
    const v = esNum ? (fin(valor) ? valor : '') : (valor ?? '');
    return `<input ${attrs} value="${esc(v)}" ${esNum ? 'inputmode="decimal"' : ''} placeholder="${ph}" class="${UI.inp} ${ancho} !py-0.5 ${esNum ? 'text-right tabnum' : ''} ${error ? '!border-red-500' : ''}">`;
  }

  /* filtro de efectividad común al árbol y a la BOM: configuración (etiqueta) y nº de serie */
  filtroEf() { return { cfg: this.cfgEf || '', sn: this.snEf || '' }; }
  htmlFiltroEf() {
    const a = this.A, f = this.filtroEf(), tags = Bom.etiquetasArbol(a);
    const n = f.cfg || f.sn ? Object.keys(a.elementos).filter(u => !Bom.aplica(a, u, f)).length : 0;
    return `<label class="text-slate-400">Configuración <select id="ar-cfg" class="${UI.inp} !w-40 !py-0.5"><option value="">Todas</option>${tags.map(t => `<option value="${esc(t)}" ${t === f.cfg ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="text-slate-400">S/N <input id="ar-sn" data-foco="ar-sn" value="${esc(f.sn)}" placeholder="todos" title="Número de serie de la aeronave" class="${UI.inp} !w-28 !py-0.5"></label>
      <label class="text-slate-400 inline-flex items-center gap-1"><input type="checkbox" id="ar-na" ${this.verNA ? 'checked' : ''}> ver también lo que no aplica (tachado)</label>
      ${f.cfg || f.sn ? `<span class="ebaviso" data-ef-aviso>${esc(f.cfg || 'Todas')}${f.sn ? ' · S/N ' + esc(f.sn) : ''}: ${n} elemento${n === 1 ? '' : 's'} no aplica${n === 1 ? '' : 'n'}${this.verNA ? ' (tachados)' : ' (ocultos)'}</span>` : ''}`;
  }

  filaArbol(e, prof, P, visibles) {
    const a = this.A, hs = Arbol.hijos(a, e.uid), abierto = !this.col.has(e.uid) || this.q;
    const nv = P.nivel.get(e.uid), inc = e.swap?.incluido, incompleto = P.incompletos.has(e.uid), b = Bom.de(e), na = this._na?.has(e.uid);
    const [tn, ic] = TIPOS_ELEM[e.tipo] || ['?', '?'];
    const ins = { SISTEMA: 'L1', SUBSISTEMA: 'L2', COMPONENTE: 'CMP', AGRUPADOR: 'agrup.' }[nv];
    const cuenta = e.tipo !== 'FUNC' && e.tipo !== 'DOC';
    let h = `<tr data-fila="${esc(e.uid)}" class="border-t border-slate-800/70 ${this.sel === e.uid ? 'bg-sky-950/50' : ''} ${na ? 'ebna' : ''}">
      <td><div class="flex items-center gap-1" style="padding-left:${prof * 16}px">
      <span class="text-[10px] text-slate-500 tabnum">${prof}</span>
      ${hs.length ? `<button data-accion="toggle" data-id="${esc(e.uid)}" class="w-4 text-slate-400" title="Plegar o desplegar">${abierto ? '▾' : '▸'}</button>` : '<span class="w-4"></span>'}
      <input type="checkbox" data-tick="${esc(e.uid)}" ${inc ? 'checked' : ''} ${!esFis(e) ? 'disabled' : ''} title="${esFis(e) ? 'Participa en el análisis SWaP del Trader' : 'Solo los elementos físicos participan en SWaP'}" aria-label="Participa en SWaP: ${esc(e.codigo)}">
      <button data-accion="sel" data-id="${esc(e.uid)}" data-codigo="${esc(e.codigo)}" class="text-left truncate hover:text-white ${inc || !esFis(e) ? 'text-slate-100' : 'text-slate-400'}" title="${esc(tn)} · código ${esc(e.codigo)}">
        <span class="text-slate-500">${ic}</span> <b class="tabnum ebpn">${esc(b.pn || e.codigo)}</b></button></div></td>
      <td class="ebnom">${esc(e.nombre)}
        ${ins && inc ? `<span class="ml-1 px-1 rounded bg-slate-800 text-slate-300 text-[9px]">${ins}</span>` : ''}
        ${incompleto ? '<span class="ml-1 px-1 rounded bg-red-900 text-red-200 text-[9px]">INCOMPLETO</span>' : ''}
        ${!inc && esFis(e) ? (e.alcance ? '<span class="ml-1 px-1 rounded bg-slate-800 text-slate-500 text-[9px]">fuera de SWaP · declarado fuera de alcance</span>' : '<span class="ml-1 px-1 rounded bg-amber-900/70 text-amber-200 text-[9px]">fuera de SWaP · pendiente</span>') : ''}</td>
      <td class="tabnum">${esc(b.pn ? b.rev : '')}</td>
      <td><span class="eb eb-${esc(e.tipo)}">${esc(e.tipo)}</span></td>
      <td class="tabnum text-right">${e.tipo === 'FUNC' ? '—' : esc(fmt(b.cant, Number.isInteger(+b.cant) ? 0 : 2) + (b.unidad !== 'u' ? ' ' + b.unidad : ''))}</td>
      <td>${cuenta ? `<span class="eb eb-${esc(b.mb)}">${esc(MB_CORTO[b.mb] || b.mb)}</span>` : ''}</td>
      <td>${b.serie ? '<span class="ebsn" title="Serializado">●</span>' : ''}</td>
      <td>${Bom.etiquetas(b.ef).map(t => `<span class="ebtag">${esc(t)}</span>`).join('') || '<span class="ebtag">ALL</span>'}${b.efDesde || b.efHasta ? `<span class="ebtag">S/N ${esc(b.efDesde || '…')}–${esc(b.efHasta || '…')}</span>` : ''}</td></tr>`;
    if (abierto) for (const c of hs) if (visibles.has(c.uid)) h += this.filaArbol(c, prof + 1, P, visibles);
    return h;
  }

  htmlArbol(P) {
    const a = this.A, q = norm(this.q), visibles = new Set(), f = this.filtroEf();
    if (q) { for (const e of Object.values(a.elementos)) if (norm(e.codigo + ' ' + e.nombre + ' ' + (e.bom?.pn || '')).includes(q)) { visibles.add(e.uid); Arbol.ancestros(a, e.uid).forEach(u => visibles.add(u)); } }
    else Object.keys(a.elementos).forEach(u => visibles.add(u));
    this._na = new Set(f.cfg || f.sn ? Object.keys(a.elementos).filter(u => !Bom.aplica(a, u, f)) : []);
    if (!this.verNA) this._na.forEach(u => visibles.delete(u));
    const filas = Arbol.raices(a).filter(r => visibles.has(r.uid)).map(r => this.filaArbol(r, 0, P, visibles)).join('');
    const tot = Object.keys(a.elementos).length, inc = Object.values(a.elementos).filter(e => e.swap?.incluido).length;
    const conEq = window.VERTICE_CFG?.elementosConRecurso?.(), sinEq = conEq && Object.values(a.elementos).filter(e => ['HW_CUSTOM', 'HW_COTS', 'SW_FW'].includes(e.tipo) && !conEq.has(e.uid)).length;
    const ficha = !!a.elementos[this.sel];   // sin elemento seleccionado (o con la ficha cerrada) el árbol ocupa todo el ancho
    return `<div ${ficha ? 'data-ebom-grid class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start"' : 'class="grid gap-3"'}>
      <div><div class="flex flex-wrap items-center gap-2 mb-2">${this.htmlFiltroEf()}</div>
        <div class="flex flex-wrap items-center gap-2 mb-2">
        <input id="ar-q" data-foco="ar-q" value="${esc(this.q)}" placeholder="Buscar PN, código o nombre…" class="${UI.inp} !w-52">
        <button data-accion="add-raiz" class="${UI.btnVerde}">＋ Elemento</button>${window.VERTICE_CFG?.recursosSinElemento?.() ? `
        <button data-accion="traer" class="${UI.btnVerde}">Traer de Arquitectura…</button>` : ''}
        <button data-accion="expandir" class="${UI.btn} !py-0.5">Desplegar</button><button data-accion="contraer" class="${UI.btn} !py-0.5">Plegar</button>
        <span class="text-[11px] text-slate-500">${tot} elementos · ${inc} en SWaP${conEq ? ` · ${sinEq} de hardware o software sin equipo de Arquitectura` : ''}</span></div>
        ${this.htmlTraer()}${this.htmlNuevo()}
        <div class="max-h-[60vh] overflow-y-auto border border-slate-800 rounded"><div class="overflow-x-auto"><table class="tabla w-full" data-ebom>
          <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Nivel · Part Number / Estructura</th><th>Nombre</th><th>Rev</th><th>Tipo</th><th class="text-right">Cant.</th><th>M/B/C</th><th>S/N</th><th>Efectividad</th></tr></thead>
          <tbody>${filas || '<tr><td colspan="8" class="text-slate-500">Sin elementos para este filtro.</td></tr>'}</tbody></table></div></div>
        <p class="text-[10px] text-slate-500 mt-1">${ficha ? '' : 'Pulsa un elemento para abrir su ficha. '}Cant. = unidades por cada unidad de su padre (el total por aeronave está en la ficha y en la BOM). M/B/C: MAKE fabricar, BUY comprar, COTS comercial modificado. ● serializado. ☑ = participa en SWaP (Trader); solo los tipos físicos (ASSEMBLY, HW_CUSTOM, HW_COTS). Sin PN se muestra el código.</p></div>
      ${ficha ? `<div data-ficha>${this.htmlDetalle(P)}</div>` : ''}</div>`;
  }

  htmlDetalle(P) {
    const a = this.A, e = a.elementos[this.sel];
    if (!e) return `<div class="border border-slate-800 rounded p-4 text-slate-500">Selecciona un elemento para ver y editar sus datos.</div>`;
    const s = e.swap, at = c => `data-e="${c}" data-foco="E|${esc(e.uid)}|${c}"`, nv = P.nivel.get(e.uid), conf = this.confirmar === e.uid;
    const posibles = Object.values(a.elementos).filter(x => x.uid !== e.uid && !Arbol.esDescendiente(a, x.uid, e.uid));
    const cont = nv === 'SISTEMA', hoja = nv === 'COMPONENTE' || (s.incluido && !nv);
    const camp = (k, et, u = '') => `<label class="flex items-center justify-between gap-2"><span class="text-slate-400 whitespace-nowrap">${et} <span class="text-slate-600">${u}</span></span>${this.inp(at(k), k.endsWith('vol_m3') || k === 'volumen_m3' ? (fin(s[k]) ? UV.ver(s[k]) : null) : s[k], { num: true, ancho: 'w-28', error: P.incompletos.has(e.uid) && !fin(s[k]) && ['masa_g', 'x_mm', 'y_mm', 'z_mm', 'volumen_m3'].includes(k), ph: 'sin dato' })}</label>`;
    return `<div class="border border-slate-800 bg-slate-900/60 rounded p-3 space-y-2">
      <div class="flex items-center gap-2"><b class="text-slate-100">${esc(e.codigo)}</b><span class="text-[10px] text-slate-500">id estable ${esc(e.uid)}</span>
        <span class="ml-auto inline-flex gap-1"><button data-accion="add-hijo" data-id="${esc(e.uid)}" class="${UI.btnVerde} !py-0">＋ Hijo</button><button data-accion="dup" data-id="${esc(e.uid)}" class="${UI.btn} !py-0" title="Duplicar este elemento (pide confirmación)">⧉ Duplicar</button>
        <button data-accion="cerrar-ficha" class="${UI.btn} !py-0" title="Cerrar la ficha" aria-label="Cerrar la ficha">✕</button></span></div>
      ${this.confirmar === 'D:' + e.uid ? `<div class="border border-sky-700 bg-sky-950/40 rounded p-2 text-[11px] space-y-1" data-dup-confirmar>Se creará <b>${esc(Arbol.codigoLibre(a, e.codigo + '-C'))}</b> «${esc(e.nombre)} (copia)» con los mismos datos, ${e.padre ? `dentro de ${esc(a.elementos[e.padre]?.codigo || '')}` : 'en la raíz del árbol'}.
        <div class="flex gap-2"><button data-accion="dup-ok" data-id="${esc(e.uid)}" class="${UI.btnVerde}">Duplicar</button><button data-accion="dup-no" class="${UI.btn}">Cancelar</button></div></div>` : ''}
      <div class="grid gap-1.5">
        <label class="flex items-center justify-between gap-2"><span class="text-slate-400">Código</span>${this.inp(at('codigo'), e.codigo, { ancho: 'w-48' })}</label>
        <label class="flex items-center justify-between gap-2"><span class="text-slate-400">Nombre</span>${this.inp(at('nombre'), e.nombre, { ancho: 'w-64' })}</label>
        <label class="flex items-center justify-between gap-2"><span class="text-slate-400">Tipo</span><select ${at('tipo')} class="${UI.inp} w-64 !py-0.5">${Object.entries(TIPOS_ELEM).map(([k, [t]]) => `<option value="${k}" ${k === e.tipo ? 'selected' : ''}>${k} · ${t}</option>`).join('')}</select></label>
        <label class="flex items-center justify-between gap-2"><span class="text-slate-400">Dentro de</span><select ${at('padre')} class="${UI.inp} w-64 !py-0.5"><option value="">(raíz del árbol)</option>${posibles.map(x => `<option value="${esc(x.uid)}" ${x.uid === e.padre ? 'selected' : ''}>${esc(x.codigo)} · ${esc(x.nombre)}</option>`).join('')}</select></label></div>
      ${esFis(e) ? `<div class="border-t border-slate-800 pt-2 space-y-1.5">
        <label class="flex items-center gap-2"><input type="checkbox" ${at('incluido')} ${s.incluido ? 'checked' : ''}> <b class="text-slate-200">Participa en SWaP</b>${nv ? `<span class="text-[10px] text-slate-500">· en el Trader será ${({ SISTEMA: 'sistema (L1)', SUBSISTEMA: 'subsistema (L2)', COMPONENTE: 'componente', AGRUPADOR: 'agrupador (sin nivel propio)' })[nv]}</span>` : ''}</label>
        ${s.incluido && cont ? `${camp('asignacion_g', 'Asignación de masa', 'g')}${camp('asignacion_vol_m3', 'Asignación de volumen', UV.et)}${['masa', 'volumen'].map(k => { const q = Topes.deAsignacion({ nodos: {} }, e.codigo, k); return q ? `<p class="text-[10px] text-slate-500">Máximo de ${k}: ${esc(Topes.f(k, q.tope.valor))} (${esc(Topes.cita(q.tope))}).</p>` : ''; }).join('')}` : ''}
        ${s.incluido && hoja ? `${camp('masa_g', 'Masa', 'g')}${camp('volumen_m3', 'Volumen', UV.et)}${camp('x_mm', 'X', 'mm')}${camp('y_mm', 'Y', 'mm')}${camp('z_mm', 'Z', 'mm')}
          <label class="flex items-center justify-between gap-2"><span class="text-slate-400">Rol eléctrico</span><select ${at('elec')} class="${UI.inp} w-40 !py-0.5">${Object.entries(ROLES).map(([r, t]) => `<option value="${r}" ${r === (s.elec || '') ? 'selected' : ''}>${r ? t.split(' ')[0] : '—'}</option>`).join('')}</select></label>
          ${s.elec ? camp('potencia_w', 'Potencia', 'W') : ''}${s.elec === 'BATERIA' ? camp('capacidad_wh', 'Capacidad', 'Wh') : ''}` : ''}
        ${!s.incluido ? '<p class="text-[10px] text-slate-500">Los datos SWaP son opcionales mientras el elemento no participe en el análisis.</p>' : ''}
        ${this.htmlRama(e)}${!s.incluido ? this.htmlAlcanceElem(e) : ''}</div>` : '<p class="text-[10px] text-slate-500 border-t border-slate-800 pt-2">El software, los documentos y las agrupaciones funcionales no participan en SWaP; pueden contener elementos físicos.</p>'}
      ${window.VERTICE_CFG?.montarTrazas ? '<div class="border-t border-slate-800 pt-2" data-trazas></div>' : ''}
    </div>`;
  }

  htmlRama(e) {
    const a = this.A, sub = [e.uid, ...Arbol.descendientes(a, e.uid)].filter(u => esFis(a.elementos[u]));
    if (sub.length < 2) return '';
    const dentro = sub.filter(u => a.elementos[u].swap.incluido).length;
    return `<div class="flex flex-wrap items-center gap-2 pt-1"><span class="text-[11px] text-slate-400">Rama (${sub.length} elementos físicos, ${dentro} en SWaP):</span>
      <button data-accion="rama" data-modo="incluir" data-id="${esc(e.uid)}" class="${UI.btnAzul} !py-0" ${dentro === sub.length ? 'disabled' : ''}>Incluir toda la rama…</button>
      <button data-accion="rama" data-modo="excluir" data-id="${esc(e.uid)}" class="${UI.btnRojo} !py-0" ${dentro === 0 ? 'disabled' : ''}>Excluir toda la rama…</button></div>`;
  }
  htmlAlcanceElem(e) {
    if (e.alcance) return `<div class="border-t border-slate-800 pt-2 text-[11px]"><b class="text-slate-300">Declarado fuera de alcance</b> el ${new Date(e.alcance.fecha).toLocaleDateString('es-ES')}: ${esc(e.alcance.motivo)}
      <button data-accion="dentro" data-id="${esc(e.uid)}" class="${UI.btn} !py-0 ml-2">Retirar declaración</button></div>`;
    return `<div class="border-t border-slate-800 pt-2 space-y-1"><div class="text-[11px] text-amber-200">Mientras no participe ni se declare fuera de alcance, el resultado del Trader es <b>parcial</b>.</div>
      <div class="flex gap-1"><input id="ar-motivo" data-foco="ar-motivo" value="${esc(this.motivo)}" placeholder="Motivo (p. ej. «pendiente de definir en la fase C»)" class="${UI.inp} !py-0.5 flex-1"><button data-accion="fuera" data-id="${esc(e.uid)}" class="${UI.btn} !py-0">Declarar fuera de alcance</button></div></div>`;
  }
  htmlPend() {
    const p = this.pend; if (!p) return '';
    const a = this.A, inc = p.accion === 'incluir', ef = Arbol.efecto(a, p.uids, inc), k0 = ef.k0, k1 = ef.k1;
    const l = [];
    if (k0 && k1) l.push(`Masa ${fmt(k0.masa, 1)} → <b>${fmt(k1.masa, 1)} g</b> (MTOW ${fmt(k1.mtow)} g${k1.masa > k1.mtow ? ' · <b class="text-red-300">lo superaría</b>' : ''}) · CdG X ${fmt(k0.cdg, 2)} → <b>${fmt(k1.cdg, 2)} %</b> · Volumen ${fmt(UV.ver(k0.vol), UV.d)} → <b>${fmt(UV.ver(k1.vol), UV.d)} ${UV.et}</b>`);
    else l.push(`<span class="text-amber-200">No se puede calcular el efecto numérico: ${esc(ef.errores1[0] || 'faltan datos')}</span>`);
    if (!inc) {
      l.push(ef.eco.length ? `ECO que tocan estos elementos: <b>${ef.eco.length}</b> (${ef.ecoAplicados} aplicados): ${ef.eco.slice(0, 6).map(i => esc(i.delta.id)).join(', ')}${ef.eco.length > 6 ? '…' : ''}. Al publicar dejarán de poder aplicarse sobre lo que ya no existe.` : 'Ningún ECO de la cola toca estos elementos.');
      l.push(ef.pruebas.length ? `Pruebas V&amp;V que dependen de ellos: <b>${ef.pruebas.length}</b> (${ef.pruebas.slice(0, 6).map(t => esc(t.id)).join(', ')}): perderán esa dependencia.` : 'Ninguna prueba V&V depende de ellos.');
      if (ef.parametros.length) l.push(`Parámetros CAD que se omitirán al publicar: ${ef.parametros.map(esc).join(', ')}.`);
      l.push('<b>El resultado del Trader pasará a ser parcial</b> mientras no los declares fuera de alcance.');
    } else if (ef.incompletos > 0) l.push(`<span class="text-amber-200">${ef.incompletos} elemento(s) quedarán INCOMPLETOS: no podrás publicar hasta completar sus datos (no se asumen ceros).</span>`);
    return `<div class="border-2 ${inc ? 'border-sky-700 bg-sky-950/40' : 'border-amber-600 bg-amber-950/40'} rounded p-3 space-y-1.5 text-[11px]" role="alertdialog" aria-label="Revisión de impacto">
      <b class="text-sm text-slate-100">${inc ? 'Incluir' : 'Excluir'} ${ef.n} elemento(s) físico(s) ${inc ? 'en' : 'de'} SWaP${p.rama ? ' (toda la rama)' : ''}: ${esc(ef.codigos.slice(0, 5).join(', '))}${ef.codigos.length > 5 ? '…' : ''}</b>
      ${l.map(x => `<div>▸ ${x}</div>`).join('')}
      <div class="flex gap-2 pt-1"><button data-accion="pend-ok" class="${inc ? UI.btnVerde : 'px-2 py-1 rounded bg-amber-700 text-white'} font-bold">Confirmar</button><button data-accion="pend-no" class="${UI.btn}">Cancelar</button></div></div>`;
  }

  htmlAeronave() {
    const ac = this.A.aeronave, b = Store.motor.base.aeronave;
    return `<div class="grid gap-x-6 gap-y-1.5 md:grid-cols-2 max-w-4xl">${Object.entries(AERO).map(([k, def]) => `
      <label class="flex items-center justify-between gap-2"><span class="text-slate-400">${def.et} <span class="text-slate-600">${def.vol ? `(${UV.et} · 0 = sin control)` : def.u ? '(' + esc(def.u) + ')' : ''}</span></span>
        ${this.inp(`data-aero="${k}" data-foco="A|${k}"${Topes.vinculo(def.k) ? ' disabled title="Lo fija un requisito"' : ''}`, def.vol ? UV.ver(ac[def.k]) : ac[def.k], { ancho: def.texto ? 'w-64' : 'w-28', num: !def.texto, error: !def.texto && !fin(ac[def.k]) })}</label>`).join('')}</div>
      <p class="text-[10px] text-slate-500 mt-2">Longitud de referencia y CdG ideal definen la banda tolerada (X). Tolerancia lateral 0 desactiva el control de Y. El margen eléctrico mínimo se aplica a potencia y energía. Se publica al Trader junto con el resto.</p>${Topes.htmlVinculos()}`;
  }

  htmlParametros() {
    const a = this.A, els = Object.values(a.elementos).filter(e => esFis(e));
    const filas = Object.entries(a.parametros).map(([id, p]) => {
      const at = c => `data-p="${esc(id)}" data-c="${c}" data-foco="P|${esc(id)}|${c}"`, conf = this.confirmar === 'P:' + id;
      return `<tr class="border-t border-slate-800">
        <td>${this.inp(at('id'), id, { ancho: 'w-40' })}</td>
        <td><select ${at('elemento')} class="${UI.inp} w-64 !py-0.5">${els.map(e => `<option value="${esc(e.uid)}" ${e.uid === p.elemento ? 'selected' : ''}>${esc(e.codigo)} · ${esc(e.nombre)}</option>`).join('')}</select></td>
        <td>${this.inp(at('valor'), p.valor, { ancho: 'w-24', num: true, error: !fin(p.valor) })}</td><td>${this.inp(at('unidad'), p.unidad, { ancho: 'w-16' })}</td>
        <td class="text-right"><button data-accion="del-param" data-id="${esc(id)}" class="${conf ? 'px-2 rounded bg-red-700 text-white' : UI.btnRojo + ' !py-0'}">${conf ? '¿Eliminar?' : '✕'}</button></td></tr>`;
    }).join('');
    return `<div class="mb-2"><button data-accion="add-param" class="${UI.btnVerde}">＋ Parámetro</button></div>
      <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Parámetro</th><th>Elemento dueño</th><th>Valor</th><th>Ud.</th><th></th></tr></thead>
      <tbody>${filas || '<tr><td colspan="5" class="text-slate-500">Sin parámetros.</td></tr>'}</tbody></table></div>
      <p class="text-[10px] text-slate-500 mt-2">Un cambio de parámetro en una variación cuenta como cambio de GEOMETRÍA del elemento dueño e invalida las pruebas que dependen del parámetro.</p>`;
  }

  htmlRevisiones() {
    const a = this.A;
    return `<div class="flex flex-wrap items-center gap-2 mb-2"><input id="ar-desc" data-foco="ar-desc" value="${esc(this.descRev)}" placeholder="Descripción de la revisión (opcional)" class="${UI.inp} !w-72"><button data-accion="revision" class="${UI.btnVerde}">＋ Guardar revisión del árbol</button></div>
      <table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Rev.</th><th>Fecha</th><th>Descripción</th><th>Línea base</th><th class="text-right">Elementos</th><th></th></tr></thead><tbody>
      ${[...a.revisiones].reverse().map(r => `<tr class="border-t border-slate-800"><td class="tabnum">${r.rev}</td><td class="tabnum text-slate-400">${new Date(r.fecha).toLocaleString('es-ES')}</td><td>${esc(r.desc)}</td><td class="tabnum">${esc(r.lb || '—')}</td><td class="text-right tabnum">${r.n}</td>
        <td class="text-right"><button data-accion="rev-restaurar" data-id="${r.rev}" class="${this.confirmar === 'R:' + r.rev ? 'px-2 rounded bg-red-700 text-white' : UI.btn + ' !py-0'}">${this.confirmar === 'R:' + r.rev ? '¿Restaurar? (se pierden los cambios sin publicar)' : 'Restaurar'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="text-slate-500">Todavía no hay revisiones: se crean al publicar al Trader o a mano.</td></tr>'}</tbody></table>
      <p class="text-[10px] text-slate-500 mt-2">Cada publicación al Trader crea una revisión enlazada a su línea base (LB-nnn). Restaurar una revisión devuelve el árbol a ese estado; para que el Trader lo vea, hay que publicarlo.</p>`;
  }

  htmlCSV() {
    return `<div class="space-y-3 max-w-4xl"><div class="flex gap-2"><button data-accion="exp-csv" class="${UI.btnVerde}">⬇ Exportar el árbol (CSV)</button></div>
      <details class="border border-slate-800 rounded" open><summary class="px-2 py-1.5 cursor-pointer text-slate-300 select-none">Pegar filas desde Excel (alta o actualización masiva)</summary>
        <div class="p-2 space-y-2 border-t border-slate-800">
          <p class="text-[10px] text-slate-500">Columnas (tabulador o ;): <code>${COLS_CSV_ARBOL.join(' · ')}</code>. <b>tipo</b>: ASSEMBLY, HW_CUSTOM, HW_COTS, SW_FW, DOC o FUNC (se admiten los antiguos FISICO, LOGICO y DOCUMENTAL). <b>mb</b>: MAKE, BUY o COTS_MOD. <b>sn</b>: SI/NO. <b>efectividad</b>: etiquetas separadas por comas (ALL, CFG-02…). <b>padre</b>: código de otro elemento. <b>swap</b>: SI/NO. Código existente → actualiza las celdas no vacías; nuevo → alta. La cabecera es opcional.</p>
          <textarea id="ar-pegar" data-foco="ar-pegar" rows="6" spellcheck="false" class="${UI.inp} font-mono text-[11px]" placeholder="DOC-001&#9;Especificación de requisitos&#9;DOC&#9;&#9;NO">${esc(this.pegado)}</textarea>
          <button data-accion="pegar" class="${UI.btnAzul}">Aplicar al árbol</button></div></details></div>`;
  }

  render() {
    if (!this.A) return;
    const a = this.A, P = Arbol.proyectar(a), base = Store.motor.base;
    const cambios = P.errores.length ? [] : Arbol.diff(base, P.mod, P.ren, P.renP);
    const secs = [['arbol', `Árbol (${Object.keys(a.elementos).length})`], ['aero', 'Aeronave'], ['param', `Parámetros CAD (${Object.keys(a.parametros).length})`], ['rev', `Revisiones (${a.revisiones.length})`], ['csv', 'Importar / exportar']];
    const cuerpo = { arbol: () => this.htmlArbol(P), aero: () => this.htmlAeronave(), param: () => this.htmlParametros(), rev: () => this.htmlRevisiones(), csv: () => this.htmlCSV() }[this.sec]();
    const nav = document.querySelector('#pestanas [data-tab="arbol"]');
    if (nav) nav.textContent = cambios.length ? `Árbol de configuración (${cambios.length})` : 'Árbol de configuración';
    const k = P.errores.length ? null : M.metricas(P.mod);
    pintar(this, `<div class="space-y-3 pb-16">
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h2 class="text-sm font-bold text-slate-100">Árbol de configuración</h2>
        <span class="text-[11px] text-slate-500">Estructura maestra del producto. Lo que marques como «participa en SWaP» se publica al <button class="underline" onclick="Store.ir('config')">Trader SWaP</button>. La V&amp;V ligada a cada elemento se ve en <button class="underline" onclick="Store.ir('vv')">su pestaña</button>.</span></div>
      ${Manual.s.practica ? '<div class="px-2 py-1.5 rounded border border-sky-700 bg-sky-950/60 text-sky-200 text-[11px]">Modo práctica: el árbol refleja la demo. Tu árbol está guardado aparte y vuelve al terminar la práctica.</div>' : ''}
      ${a.desalineada ? `<div class="px-2 py-1.5 rounded border border-amber-600 bg-amber-950/50 text-amber-200 text-[11px]">La línea base del Trader ha cambiado fuera de esta pestaña (CSV, versión, copia…) y tienes cambios sin publicar en el árbol.
        <button data-accion="importar-trader" class="underline ml-1">Traer la del Trader (descarta mis cambios SWaP)</button><button data-accion="ignorar-alineacion" class="underline ml-2">Mantener mi árbol</button></div>` : ''}
      ${UI.avisos(this.msg.errores, [], this.msg.info)}
      ${this.htmlPend()}
      <div class="flex flex-wrap gap-1 border-b border-slate-800">${secs.map(([s, t]) => `<button data-sec="${s}" class="px-3 py-1 rounded-t border border-b-0 ${s === this.sec ? 'bg-slate-800 border-slate-600 text-white font-bold' : 'border-slate-800 text-slate-400 hover:text-slate-200'}">${t}</button>`).join('')}</div>
      <section class="border border-slate-800 bg-slate-900/60 rounded p-3">${cuerpo}</section>
      ${k ? `<div class="grid grid-cols-2 md:grid-cols-5 gap-2 text-[11px] tabnum">
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Masa SWaP</span> <b class="${k.masa > k.mtow ? 'text-red-300' : 'text-slate-100'}">${fmt(k.masa, 1)} / ${fmt(k.mtow)} g</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">CdG X</span> <b class="${Math.abs(k.desv) > k.tol ? 'text-red-300' : 'text-slate-100'}">${fmt(k.cdg, 2)} %</b> <span class="text-slate-500">(${fmtS(k.desv, 2)})</span></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">CdG Y</span> <b class="${k.latTol > 0 && Math.abs(k.y) > k.latTol ? 'text-red-300' : 'text-slate-100'}">${fmtS(k.y, 1)} mm</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Volumen</span> <b class="${k.volMax > 0 && k.vol > k.volMax + 1e-12 ? 'text-red-300' : 'text-slate-100'}">${fmt(UV.ver(k.vol), UV.d)}${k.volMax > 0 ? ' / ' + UV.f(k.volMax) : ' ' + UV.et}</b></div>
        <div class="border border-slate-800 rounded px-2 py-1"><span class="text-slate-500">Margen eléctrico</span> <b class="${k.elec.deficit ? 'text-red-300' : k.elec.insuficiente ? 'text-amber-300' : 'text-slate-100'}">P ${fmtS(k.elec.margenP, 0)} % · E ${fmtS(k.elec.margenE, 0)} %</b></div></div>` : ''}
      ${this.verCambios && cambios.length ? UI.card('Cambios que se publicarían al Trader', `${cambios.length}`, `<div class="space-y-0.5 text-[11px] max-h-64 overflow-y-auto">${cambios.map(c => `<div>· ${esc(c)}</div>`).join('')}</div>`) : ''}
      ${P.errores.length ? `<div class="border border-red-700 bg-red-950/60 rounded p-2 text-red-300 text-[11px]"><b>${P.errores.length} problema(s) impiden publicar:</b>${P.errores.slice(0, 12).map(x => `<div>▸ ${esc(x)}</div>`).join('')}${P.errores.length > 12 ? `<div>… y ${P.errores.length - 12} más</div>` : ''}</div>` : ''}
      ${P.avisos.length && cambios.length ? `<details class="border border-amber-800 rounded text-amber-300 text-[11px]"><summary class="px-2 py-1 cursor-pointer">${P.avisos.length} aviso(s) (no impiden publicar)</summary><div class="px-2 pb-2">${P.avisos.map(x => `<div>▸ ${esc(x)}</div>`).join('')}</div></details>` : ''}
      <div class="sticky bottom-0 z-20 -mx-3 px-3 py-2 border-t ${cambios.length ? 'border-amber-700 bg-[#1a1408]' : 'border-slate-800 bg-[#0a0d12]'} flex flex-wrap items-center gap-2">
        <span class="${cambios.length ? 'text-amber-200 font-bold' : 'text-slate-500'}">${cambios.length ? `${cambios.length} cambio(s) sin publicar al Trader` : P.errores.length ? '' : 'El Trader está al día con el árbol'}</span>
        ${cambios.length && Store.motor.historial.length ? `<span class="text-slate-400 text-[11px]">· al publicar se reaplicarán ${Store.motor.historial.length} ECO aplicados</span>` : ''}
        <span class="ml-auto flex gap-2"><button data-accion="ver-cambios" ${cambios.length ? '' : 'disabled'} class="${UI.btn}">${this.verCambios ? 'Ocultar cambios' : 'Ver cambios'}</button>
          <button data-accion="importar-trader" ${cambios.length || P.errores.length ? '' : 'disabled'} class="${UI.btnRojo}" title="Descarta los cambios SWaP del árbol y vuelve a lo que tiene el Trader">Descartar</button>
          <button data-accion="publicar" ${cambios.length && !P.errores.length ? '' : 'disabled'} class="${UI.btnVerde} font-bold">⬆ Publicar al Trader</button></span></div></div>`);
    const tz = this.querySelector('[data-trazas]'); if (tz) window.VERTICE_CFG.montarTrazas(tz, this.sel);
  }
}
