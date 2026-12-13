/* ===== M: consultas sobre el modelo =================================== */
const M = {
  hijos(m, id) {
    const p = id === RAIZ ? null : id;
    return Object.values(m.nodos).filter(n => (n.padre || null) === p);
  },
  /* [id, padre, abuelo, …, AERONAVE] */
  ancestros(m, id) {
    const r = []; let n = m.nodos[id], g = 0;
    while (n && g++ < 10) { r.push(n.id); n = n.padre ? m.nodos[n.padre] : null; }
    r.push(RAIZ);
    return r;
  },
  sistemaDe(m, id) { const a = M.ancestros(m, id); return a.length >= 2 ? a[a.length - 2] : null; },
  componentes: m => Object.values(m.nodos).filter(n => n.tipo === 'COMPONENTE'),
  sistemas: m => Object.values(m.nodos).filter(n => n.tipo === 'SISTEMA'),
  /* Recorrido en profundidad (orden de presentación). */
  recorrer(m, fn, id = RAIZ, prof = 0) {
    for (const n of M.hijos(m, id)) { fn(n, prof); M.recorrer(m, fn, n.id, prof + 1); }
  },
  nombre(m, id) { return id === RAIZ ? 'Aeronave completa' : (m.nodos[id]?.nombre ?? id); },

  /* Agregados por nodo: masa, CdG (x,y,z) y potencias, sumando los componentes
     de cada rama. CdG = Σ(mᵢ·rᵢ) / Σmᵢ. */
  agregados(m) {
    const z = () => ({ masa: 0, mx: 0, my: 0, mz: 0, carga: 0, gen: 0, bat: 0, cap: 0, vol: 0, n: 0 });
    const A = { [RAIZ]: z() };
    for (const id in m.nodos) A[id] = z();
    for (const c of M.componentes(m)) {
      for (const id of M.ancestros(m, c.id)) {
        const a = A[id];
        a.masa += c.masa_g; a.mx += c.masa_g * c.x_mm; a.my += c.masa_g * c.y_mm; a.mz += c.masa_g * c.z_mm; a.n++;
        a.vol += fin(c.volumen_m3) ? c.volumen_m3 : 0;
        if (c.elec === 'CARGA') a.carga += c.potencia_w;
        else if (c.elec === 'GENERADOR') a.gen += c.potencia_w;
        else if (c.elec === 'BATERIA') { a.bat += c.potencia_w; a.cap += c.capacidad_wh; }
      }
    }
    for (const a of Object.values(A)) {
      a.x = a.masa > 0 ? a.mx / a.masa : NaN;
      a.y = a.masa > 0 ? a.my / a.masa : NaN;
      a.z = a.masa > 0 ? a.mz / a.masa : NaN;
    }
    return A;
  },

  /* Balance eléctrico de la aeronave.
     - Potencia: disponible = Σ generadores + Σ descarga máx. baterías;
       margen % = (disponible − demanda) / demanda.
     - Energía: la batería cubre la demanda neta no cubierta por generadores
       (demanda − generación, si > 0) durante la autonomía requerida;
       margen % = (capacidad − energía requerida) / energía requerida. */
  elec(m, A) {
    const R = A[RAIZ], ac = m.aeronave;
    const dem = R.carga, gen = R.gen, bat = R.bat, disp = gen + bat, cap = R.cap;
    const margenP = dem > 0 ? 100 * (disp - dem) / dem : Infinity;
    const neta = Math.max(0, dem - gen);
    const eReq = neta * ac.autonomia_min / 60;
    const margenE = eReq > 0 ? 100 * (cap - eReq) / eReq : Infinity;
    const autonomia = neta > 0 ? 60 * cap / neta : Infinity;
    const min = ac.margenElecMin_pct;
    const deficitP = disp < dem, deficitE = cap < eReq;
    const deficit = deficitP || deficitE;
    const insuficiente = !deficit && (margenP < min || margenE < min);
    return { dem, gen, bat, disp, cap, margenP, neta, eReq, margenE, autonomia, min, deficitP, deficitE, deficit, insuficiente };
  },

  metricas(m) {
    const A = M.agregados(m), R = A[RAIZ], ac = m.aeronave;
    const cdg = 100 * R.x / ac.longitudReferencia_mm;
    const sistemas = M.sistemas(m).map(s => {
      const a = A[s.id], asig = fin(s.asignacion_g) ? s.asignacion_g : null, asigVol = fin(s.asignacion_vol_m3) ? s.asignacion_vol_m3 : null;
      return { id: s.id, nombre: s.nombre, masa: a.masa, asig,
        deficit: asig === null ? 0 : Math.max(0, a.masa - asig),
        margen: asig === null ? 0 : Math.max(0, asig - a.masa),
        vol: a.vol, asigVol,
        deficitVol: asigVol === null ? 0 : Math.max(0, a.vol - asigVol),
        margenVol: asigVol === null ? 0 : Math.max(0, asigVol - a.vol),
        x: a.x, y: a.y, z: a.z, carga: a.carga, gen: a.gen, bat: a.bat, cap: a.cap };
    });
    const pr = m.pruebas;
    return {
      A, masa: R.masa, mtow: ac.mtow_g, cdg, desv: cdg - ac.cdgIdeal_pct, tol: ac.cdgTolerancia_pct,
      x: R.x, y: R.y, z: R.z, latTol: ac.cdgLateralTol_mm, sistemas,
      deficit: sistemas.reduce((a, s) => a + s.deficit, 0),
      margen: sistemas.reduce((a, s) => a + s.margen, 0),
      vol: R.vol, volMax: fin(ac.volumenMax_m3) ? ac.volumenMax_m3 : 0,
      deficitVol: sistemas.reduce((a, s) => a + s.deficitVol, 0),
      margenVol: sistemas.reduce((a, s) => a + s.margenVol, 0),
      elec: M.elec(m, A),
      vv: { valida: pr.filter(t => t.estado === 'VALIDA').length, invalidada: pr.filter(t => t.estado === 'INVALIDADA').length,
            pendiente: pr.filter(t => t.estado === 'PENDIENTE').length, total: pr.length }
    };
  },

  /* Componentes sin ninguna prueba V&V que los cubra. */
  sinCobertura(m) {
    return M.componentes(m).filter(c => {
      const anc = M.ancestros(m, c.id);
      return !m.pruebas.some(t => t.dependencias.some(d => anc.includes(d)));
    });
  },

  /* Integridad del modelo. Errores bloquean; avisos no. */
  validar(m) {
    const E = [], A = [], ac = m.aeronave || {};
    for (const [k, d] of Object.entries(AERO)) if (!d.texto && !fin(ac[d.k])) E.push(`Aeronave: falta o no es numérico "${k}".`);
    if (fin(ac.mtow_g) && ac.mtow_g <= 0) E.push('Aeronave: el MTOW debe ser > 0.');
    if (fin(ac.longitudReferencia_mm) && ac.longitudReferencia_mm <= 0) E.push('Aeronave: la longitud de referencia debe ser > 0.');
    for (const k of ['cdgTolerancia_pct', 'cdgLateralTol_mm', 'margenElecMin_pct', 'autonomia_min', 'volumenMax_m3'])
      if (fin(ac[k]) && ac[k] < 0) E.push(`Aeronave: "${k}" no puede ser negativo.`);
    for (const n of Object.values(m.nodos)) {
      const ctx = `${n.tipo} ${n.id}`;
      if (!ID_RE.test(n.id)) E.push(`${ctx}: id no válido (solo letras, números, _ - .).`);
      if (n.id === RAIZ) E.push(`${ctx}: el id "${RAIZ}" está reservado.`);
      if (!TIPOS.includes(n.tipo)) { E.push(`${ctx}: tipo no válido.`); continue; }
      const p = n.padre ? m.nodos[n.padre] : null;
      if (n.tipo === 'SISTEMA') {
        if (n.padre) E.push(`${ctx}: un sistema no tiene padre.`);
        if (n.asignacion_g !== null && n.asignacion_g !== undefined && (!fin(n.asignacion_g) || n.asignacion_g < 0)) E.push(`${ctx}: asignación de masa no válida.`);
        if (n.asignacion_vol_m3 !== null && n.asignacion_vol_m3 !== undefined && (!fin(n.asignacion_vol_m3) || n.asignacion_vol_m3 < 0)) E.push(`${ctx}: asignación de volumen no válida.`);
      } else if (!p) E.push(`${ctx}: el padre "${n.padre ?? ''}" no existe.`);
      else if (n.tipo === 'SUBSISTEMA' && p.tipo !== 'SISTEMA') E.push(`${ctx}: el padre debe ser un SISTEMA.`);
      else if (n.tipo === 'COMPONENTE' && p.tipo === 'COMPONENTE') E.push(`${ctx}: el padre debe ser un sistema o subsistema.`);
      if (n.tipo === 'COMPONENTE') {
        for (const k of ['masa_g', 'x_mm', 'y_mm', 'z_mm', 'potencia_w', 'capacidad_wh', 'volumen_m3']) if (!fin(n[k])) E.push(`${ctx}: "${k}" no es numérico.`);
        for (const k of ['masa_g', 'potencia_w', 'capacidad_wh', 'volumen_m3']) if (fin(n[k]) && n[k] < 0) E.push(`${ctx}: "${k}" no puede ser negativo.`);
        if (!(n.elec in ROLES)) E.push(`${ctx}: rol eléctrico "${n.elec}" no válido (CARGA, BATERIA, GENERADOR o vacío).`);
        else if (n.elec === 'BATERIA' && !(n.capacidad_wh > 0)) A.push(`${ctx}: batería sin capacidad (Wh).`);
        if (n.elec && !(n.potencia_w > 0)) A.push(`${ctx}: rol eléctrico sin potencia (W).`);
      }
    }
    for (const [id, p] of Object.entries(m.parametros)) {
      if (!ID_RE.test(id)) E.push(`Parámetro ${id}: id no válido.`);
      if (!m.nodos[p.nodo]) E.push(`Parámetro ${id}: el elemento "${p.nodo}" no existe.`);
      if (!fin(p.valor)) E.push(`Parámetro ${id}: valor no numérico.`);
    }
    const ids = new Set();
    for (const t of m.pruebas) {
      const ctx = `Prueba ${t.id}`;
      if (!t.id || !ID_RE.test(t.id)) E.push(`${ctx}: id no válido.`);
      if (ids.has(t.id)) E.push(`${ctx}: id duplicado.`);
      ids.add(t.id);
      if (!(t.metodo in METODOS)) E.push(`${ctx}: método "${t.metodo}" no válido (E, A, I, D).`);
      if (!(t.estado in ESTADOS_VV)) E.push(`${ctx}: estado "${t.estado}" no válido.`);
      for (const d of t.dependencias) if (d !== RAIZ && !m.nodos[d]) E.push(`${ctx}: el elemento "${d}" no existe.`);
      for (const p of t.parametros) if (!m.parametros[p]) E.push(`${ctx}: el parámetro "${p}" no existe.`);
      for (const s of t.sensibilidad) if (!(s in SENS)) E.push(`${ctx}: sensibilidad "${s}" no válida.`);
      if (!t.dependencias.length && !t.parametros.length) A.push(`${ctx}: sin dependencias; nunca se invalidará.`);
    }
    if (!M.sistemas(m).length) E.push('Se necesita al menos un SISTEMA.');
    if (!E.length) {
      const sis = M.sistemas(m), conAsig = sis.filter(s => fin(s.asignacion_g));
      if (conAsig.length < sis.length) A.push(`${sis.length - conAsig.length} sistema(s) sin asignación de masa: quedan fuera del trading.`);
      const sa = conAsig.reduce((a, s) => a + s.asignacion_g, 0);
      if (conAsig.length && Math.abs(sa - ac.mtow_g) > 1e-6) A.push(`Σ asignaciones (${fmt(sa)} g) ≠ MTOW (${fmt(ac.mtow_g)} g). El trading solo redistribuye entre sistemas.`);
      if (ac.volumenMax_m3 > 0) {
        const cv = sis.filter(s => fin(s.asignacion_vol_m3)), sv = cv.reduce((a, s) => a + s.asignacion_vol_m3, 0);
        if (cv.length < sis.length) A.push(`${sis.length - cv.length} sistema(s) sin asignación de volumen: quedan fuera del trading de volumen.`);
        if (cv.length && Math.abs(sv - ac.volumenMax_m3) > 1e-9) A.push(`Σ asignaciones de volumen (${UV.f(sv)}) ≠ volumen máximo (${UV.f(ac.volumenMax_m3)}).`);
      }
      for (const n of Object.values(m.nodos)) if (n.tipo !== 'COMPONENTE' && !M.hijos(m, n.id).length) A.push(`${n.tipo} ${n.id} está vacío.`);
    }
    return { errores: E, avisos: A };
  }
};

/* ===== CSV ============================================================ *
 * Parser RFC-4180 con autodetección de separador (; o ,). Ignora líneas
 * vacías y las que empiezan por '#'. Cabeceras sin tildes y en minúsculas.
 * ===================================================================== */
const CSV = {
  parse(text) {
    text = String(text).replace(/^﻿/, '');
    const primera = text.split(/\r?\n/).find(l => l.trim() && !l.trim().startsWith('#')) || '';
    const sep = primera.split(';').length > primera.split(',').length ? ';' : ',';
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); rows.push(row); row = []; f = '';
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    const util = rows.filter(r => r.some(x => x.trim()) && !r[0].trim().startsWith('#'));
    if (!util.length) return { sep, cabecera: [], filas: [] };
    const cabecera = util[0].map(norm);
    const filas = util.slice(1).map((r, i) => {
      const o = { _fila: i + 2 };
      cabecera.forEach((h, j) => { o[h] = (r[j] ?? '').trim(); });
      return o;
    });
    return { sep, cabecera, filas };
  },
  /* Exporta con ';' y coma decimal (abre bien en Excel con configuración española). */
  celda(v) {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  },
  serializar(cab, filas) { return [cab, ...filas].map(r => r.map(CSV.celda).join(';')).join('\r\n') + '\r\n'; }
};

const rolDe = s => { const r = norm(s).toUpperCase(); return ({ CONSUMO: 'CARGA', CONSUMIDOR: 'CARGA', NINGUNO: '', NO: '' })[r] ?? r; };
const metodoDe = s => { const r = norm(s); if (!r) return 'E'; const k = r[0].toUpperCase(); return ({ ensayo: 'E', analisis: 'A', inspeccion: 'I', demostracion: 'D' })[r] ?? (r.length === 1 ? k : s); };
const estadoDe = s => { const r = norm(s); if (!r || r === 'pendiente') return 'PENDIENTE'; if (['valida', 'superada', 'ok', 'cerrada'].includes(r)) return 'VALIDA'; if (['invalidada', 'invalida'].includes(r)) return 'INVALIDADA'; return s; };
const sensDe = s => { const l = String(s || '').split('|').map(x => norm(x).toUpperCase()).filter(Boolean); return l.length ? [...new Set(l)] : [...TODAS_SENS]; };
const listaDe = s => String(s || '').split('|').map(x => x.trim()).filter(Boolean);

/* ===== Línea base en CSV ============================================== *
 * Un único archivo con columna "tipo" (las columnas no usadas se dejan vacías):
 *  AERONAVE    id = programa | mtow_g | longitud_referencia_mm | cdg_ideal_pct |
 *              cdg_tolerancia_pct | cdg_lateral_tol_mm | margen_electrico_min_pct |
 *              autonomia_min → valor (programa: texto en nombre)
 *  SISTEMA     id, nombre, asignacion_g
 *  SUBSISTEMA  id, nombre, padre (sistema)
 *  COMPONENTE  id, nombre, padre, masa_g, x_mm, y_mm, z_mm, elec, potencia_w, capacidad_wh
 *  PARAMETRO   id, padre (elemento), valor, unidad
 *  PRUEBA      id, nombre, metodo (E/A/I/D), estado, requisito,
 *              dependencias, parametros, sensibilidad  (listas con |)
 * ===================================================================== */
const CAB_BASE = ['tipo', 'id', 'nombre', 'padre', 'masa_g', 'asignacion_g', 'volumen_m3', 'asignacion_vol_m3', 'x_mm', 'y_mm', 'z_mm', 'elec', 'potencia_w', 'capacidad_wh',
  'valor', 'unidad', 'metodo', 'estado', 'requisito', 'dependencias', 'parametros', 'sensibilidad'];

const LineaBase = {
  /* tolerante: devuelve el modelo aunque tenga errores de datos (lo usa el asistente para completarlo). */
  desdeCSV(text, { tolerante = false } = {}) {
    const { cabecera, filas } = CSV.parse(text);
    if (!cabecera.includes('tipo') || !cabecera.includes('id'))
      return { modelo: null, errores: ['La cabecera debe incluir al menos las columnas "tipo" e "id".'], avisos: [] };
    const E = [], Av = [];
    const m = { aeronave: { programa: 'Línea base CSV', cdgLateralTol_mm: 0, margenElecMin_pct: 0, autonomia_min: 0, volumenMax_m3: 0 }, nodos: {}, parametros: {}, pruebas: [] };
    // Volumen en m³; se aceptan también columnas en litros (*_l), que se convierten.
    const leerVol = (f, km3, kl, ctx) => {
      const a = num(f[km3]), b = num(f[kl]);
      if (Number.isNaN(a) || Number.isNaN(b)) { E.push(`${ctx}: "${Number.isNaN(a) ? km3 : kl}" no es numérico.`); return NaN; }
      return a !== null ? a : b !== null ? b / 1000 : null;
    };
    const leer = (f, k, ctx, def) => {
      const v = num(f[k]);
      if (v === null) { if (def === undefined) E.push(`${ctx}: falta "${k}".`); return def ?? NaN; }
      if (Number.isNaN(v)) E.push(`${ctx}: "${k}" no es numérico (${f[k]}).`);
      return v;
    };
    for (const f of filas) {
      const tipo = norm(f.tipo).toUpperCase(), id = f.id;
      const ctx = `Fila ${f._fila} (${f.tipo || '?'} ${id || '?'})`;
      if (!tipo && !id) continue;
      if (!id) { E.push(`${ctx}: falta "id".`); continue; }
      if (tipo === 'AERONAVE' || tipo === 'SWAP') {
        const enL = norm(id) === 'volumen_max_l', d = AERO[enL ? 'volumen_max_m3' : norm(id)];
        if (!d) { Av.push(`${ctx}: clave de aeronave desconocida, ignorada.`); continue; }
        if (d.texto) m.aeronave.programa = f.nombre || f.valor || m.aeronave.programa;
        else m.aeronave[d.k] = enL ? leer(f, 'valor', ctx) / 1000 : leer(f, 'valor', ctx);
      } else if (TIPOS.includes(tipo)) {
        if (m.nodos[id]) { E.push(`${ctx}: id duplicado.`); continue; }
        const n = { id, tipo, nombre: f.nombre || id, padre: f.padre || null };
        if (tipo === 'SISTEMA') {
          n.padre = null;
          const a = num(f.asignacion_g);
          if (Number.isNaN(a)) E.push(`${ctx}: "asignacion_g" no es numérico.`);
          n.asignacion_g = fin(a) ? a : null;
          const av = leerVol(f, 'asignacion_vol_m3', 'asignacion_vol_l', ctx);
          n.asignacion_vol_m3 = fin(av) ? av : null;
        }
        if (tipo === 'COMPONENTE') Object.assign(n, {
          masa_g: leer(f, 'masa_g', ctx), x_mm: leer(f, 'x_mm', ctx), y_mm: leer(f, 'y_mm', ctx, 0), z_mm: leer(f, 'z_mm', ctx, 0),
          elec: rolDe(f.elec), potencia_w: leer(f, 'potencia_w', ctx, 0), capacidad_wh: leer(f, 'capacidad_wh', ctx, 0),
          volumen_m3: leerVol(f, 'volumen_m3', 'volumen_l', ctx) ?? 0 });
        m.nodos[id] = n;
      } else if (tipo === 'PARAMETRO' || tipo === 'PARAM') {
        if (m.parametros[id]) { E.push(`${ctx}: parámetro duplicado.`); continue; }
        if (!f.padre) { E.push(`${ctx}: falta "padre" (elemento al que pertenece).`); continue; }
        m.parametros[id] = { valor: leer(f, 'valor', ctx), unidad: f.unidad || '', nodo: f.padre };
      } else if (tipo === 'PRUEBA' || tipo === 'VV') {
        m.pruebas.push({ id, nombre: f.nombre || id, metodo: metodoDe(f.metodo), requisito: f.requisito || '', estado: estadoDe(f.estado),
          dependencias: listaDe(f.dependencias), parametros: listaDe(f.parametros), sensibilidad: sensDe(f.sensibilidad), motivo: null, eco: null });
      } else Av.push(`${ctx}: tipo desconocido, fila ignorada.`);
    }
    if (!E.length) { const v = M.validar(m); E.push(...v.errores); Av.push(...v.avisos); }
    if (tolerante && E.length) { const v = M.validar(m); E.push(...v.errores.filter(x => !E.includes(x))); }
    return { modelo: E.length && !tolerante ? null : m, errores: E, avisos: Av };
  },

  aCSV(m) {
    const fila = o => CAB_BASE.map(c => o[c] ?? '');
    const out = [];
    for (const [k, d] of Object.entries(AERO))
      out.push(fila(d.texto ? { tipo: 'AERONAVE', id: k, nombre: m.aeronave.programa } : { tipo: 'AERONAVE', id: k, valor: m.aeronave[d.k], unidad: d.u }));
    M.recorrer(m, n => {
      if (n.tipo === 'SISTEMA') out.push(fila({ tipo: n.tipo, id: n.id, nombre: n.nombre, asignacion_g: n.asignacion_g, asignacion_vol_m3: n.asignacion_vol_m3 }));
      else if (n.tipo === 'SUBSISTEMA') out.push(fila({ tipo: n.tipo, id: n.id, nombre: n.nombre, padre: n.padre }));
      else out.push(fila({ tipo: n.tipo, id: n.id, nombre: n.nombre, padre: n.padre, masa_g: n.masa_g, x_mm: n.x_mm, y_mm: n.y_mm, z_mm: n.z_mm,
        elec: n.elec, potencia_w: n.elec ? n.potencia_w : '', capacidad_wh: n.elec === 'BATERIA' ? n.capacidad_wh : '', volumen_m3: n.volumen_m3 }));
    });
    for (const [id, p] of Object.entries(m.parametros)) out.push(fila({ tipo: 'PARAMETRO', id, padre: p.nodo, valor: p.valor, unidad: p.unidad }));
    for (const t of m.pruebas) out.push(fila({ tipo: 'PRUEBA', id: t.id, nombre: t.nombre, metodo: t.metodo, estado: t.estado, requisito: t.requisito,
      dependencias: t.dependencias.join('|'), parametros: t.parametros.join('|'), sensibilidad: t.sensibilidad.join('|') }));
    return CSV.serializar(CAB_BASE, out);
  }
};

/* ===== Variaciones (ECO) en CSV ======================================= *
 *   eco;titulo;accion;objetivo;atributo;op;valor;padre;nombre
 *  - MOD  (por defecto): objetivo = componente o parámetro CAD;
 *         atributo = masa_g | x_mm | y_mm | z_mm | potencia_w | capacidad_wh | elec
 *         (parámetros: valor); op = '=' nuevo valor | '+' incremento (±).
 *  - ALTA: objetivo = id nuevo, padre, nombre. Sus atributos se fijan con
 *         filas MOD posteriores del mismo ECO.
 *  - BAJA: objetivo = componente a eliminar.
 *  Filas con el mismo "eco" forman una sola variación, aplicada en orden.
 * ===================================================================== */
const CAB_VAR = ['eco', 'titulo', 'accion', 'objetivo', 'atributo', 'op', 'valor', 'padre', 'nombre'];
const accionDe = s => { const r = norm(s); if (!r || r === 'mod' || r === 'modificar') return 'MOD'; if (r === 'alta' || r === 'anadir') return 'ALTA'; if (r === 'baja' || r === 'eliminar') return 'BAJA'; return null; };
const atributoDe = s => { const r = norm(s); if (!r) return null; if (r === 'valor') return 'valor'; if (ATRIB[r]) return r; return ATRIB_ALIAS[r] ?? null; };
const opDe = s => ['+', 'delta', 'incremento', 'inc', 'δ', 'Δ'].includes(norm(s)) || String(s).trim() === 'Δ' ? '+' : '=';

const Variaciones = {
  desdeCSV(text, ref) {
    const { cabecera, filas } = CSV.parse(text);
    const E = [], Av = [];
    for (const c of ['eco', 'objetivo']) if (!cabecera.includes(c)) E.push(`Falta la columna "${c}".`);
    if (E.length) return { deltas: [], errores: E, avisos: Av };
    const mapa = new Map();
    for (const f of filas) {
      const ctx = `Fila ${f._fila} (${f.eco || '?'})`;
      if (!f.eco) { E.push(`${ctx}: falta "eco".`); continue; }
      if (!mapa.has(f.eco)) mapa.set(f.eco, { id: f.eco, titulo: f.titulo || f.eco, cambios: [], altas: new Set() });
      const d = mapa.get(f.eco);
      if (f.titulo && d.titulo === d.id) d.titulo = f.titulo;
      const acc = accionDe(f.accion);
      if (!acc) { E.push(`${ctx}: acción "${f.accion}" no válida (MOD, ALTA o BAJA).`); continue; }
      if (!f.objetivo) { E.push(`${ctx}: falta "objetivo".`); continue; }
      if (acc === 'ALTA') {
        if (!f.padre) { E.push(`${ctx}: ALTA requiere "padre".`); continue; }
        d.cambios.push({ accion: 'ALTA', objetivo: f.objetivo, padre: f.padre, nombre: f.nombre || f.objetivo });
        d.altas.add(f.objetivo); continue;
      }
      if (acc === 'BAJA') {
        if (ref && !ref.nodos[f.objetivo]) Av.push(`${ctx}: "${f.objetivo}" no existe en la configuración actual.`);
        d.cambios.push({ accion: 'BAJA', objetivo: f.objetivo }); continue;
      }
      const esParam = !!ref?.parametros[f.objetivo];
      const enL = norm(f.atributo) === 'volumen_l';
      let at = enL ? 'volumen_m3' : atributoDe(f.atributo);
      if (!at && esParam) at = 'valor';
      if (!at) { E.push(`${ctx}: atributo "${f.atributo}" no válido.`); continue; }
      let v;
      if (at === 'elec') { v = rolDe(f.valor); if (!(v in ROLES)) { E.push(`${ctx}: rol eléctrico "${f.valor}" no válido.`); continue; } }
      else { v = num(f.valor); if (v === null || Number.isNaN(v)) { E.push(`${ctx}: "valor" no numérico.`); continue; } if (enL) v /= 1000; }
      if (ref && !esParam && !ref.nodos[f.objetivo] && !d.altas.has(f.objetivo)) Av.push(`${ctx}: "${f.objetivo}" no existe en la configuración actual.`);
      d.cambios.push({ accion: 'MOD', objetivo: f.objetivo, atributo: at, op: at === 'elec' ? '=' : opDe(f.op), valor: v });
    }
    const deltas = [...mapa.values()].filter(d => d.cambios.length).map(({ altas, ...d }) => d);
    return { deltas, errores: E, avisos: Av };
  },
  aCSV(deltas) {
    const filas = [];
    for (const d of deltas) for (const c of d.cambios)
      filas.push([d.id, d.titulo, c.accion, c.objetivo, c.atributo ?? '', c.op ?? '', c.valor ?? '', c.padre ?? '', c.nombre ?? '']);
    return CSV.serializar(CAB_VAR, filas);
  }
};

function describirCambio(c, m) {
  if (c.accion === 'ALTA') return `ALTA ${c.objetivo} «${c.nombre}» en ${c.padre}`;
  if (c.accion === 'BAJA') return `BAJA ${c.objetivo}${m?.nodos[c.objetivo] ? ' «' + m.nodos[c.objetivo].nombre + '»' : ''}`;
  const at = ATRIB[c.atributo], u = at?.u ?? m?.parametros[c.objetivo]?.unidad ?? '';
  const et = at?.et ?? 'Valor';
  if (at?.vol) return `${c.objetivo} · ${et} ${c.op === '+' ? UV.f(c.valor, true) : '= ' + UV.f(c.valor)}`;
  const v = c.atributo === 'elec' ? (c.valor || '—') : (c.op === '+' ? (c.valor >= 0 ? '+' : '') + fmtN(c.valor) : '= ' + fmtN(c.valor));
  return `${c.objetivo} · ${et} ${v} ${u}`.trim();
}

