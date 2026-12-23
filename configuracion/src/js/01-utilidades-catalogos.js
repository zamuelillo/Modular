'use strict';

/* #####################################################################
 * PARTE A · MODELO Y MOTOR (sin dependencias de la interfaz)
 * ##################################################################### */

/* ===== Utilidades ===================================================== */
const clone = o => structuredClone(o);
const fin = n => typeof n === 'number' && Number.isFinite(n);
const fmt = (n, d = 0) => fin(n)
  ? n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
  : (typeof n === 'number' && !Number.isNaN(n) ? (n > 0 ? '∞' : '−∞') : '—');
const fmtS = (n, d = 0) => (fin(n) && n > 0 ? '+' : '') + fmt(n, d);
const fmtN = n => fin(n) ? n.toLocaleString('es-ES', { maximumFractionDigits: 4 }) : String(n ?? '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const ahora = () => new Date().toLocaleTimeString('es-ES', { hour12: false });
/* Niveles de decisión (jerarquía de producto). RANGO = severidad: L0 es el más alto. */
const RANGO = { L2: 0, L1: 1, L0: 2 };
const NIVELES = {
  L0: { ambito: 'Aeronave', foro: 'Revisión de arquitectura de aeronave (CCB de programa)' },
  L1: { ambito: 'Sistema', foro: 'Revisión de arquitectura de sistema' },
  L2: { ambito: 'Subsistema / componente', foro: 'Autonomía de ingeniería' }
};
const ID_RE = /^[A-Za-z0-9_.-]+$/;

/* Número tolerante: "1.85", "1,85", "1.234,5", "1,234.5". null = vacío, NaN = inválido. */
function num(s) {
  if (s === null || s === undefined) return null;
  if (typeof s === 'number') return Number.isFinite(s) ? s : NaN;
  let t = String(s).trim().replace(/\s/g, '');
  if (!t) return null;
  const c = t.lastIndexOf(','), d = t.lastIndexOf('.');
  if (c > -1 && d > -1) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (c > -1) t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

/* ===== Catálogos ====================================================== */
const RAIZ = 'AERONAVE';   // pseudo-nodo raíz: dependencia "aeronave completa"
const TIPOS = ['SISTEMA', 'SUBSISTEMA', 'COMPONENTE'];
const ROLES = { '': 'Sin rol eléctrico', CARGA: 'Carga (consumo)', BATERIA: 'Batería', GENERADOR: 'Generador' };
const METODOS = { E: 'Ensayo', A: 'Análisis', I: 'Inspección', D: 'Demostración' };
const ESTADOS_VV = { VALIDA: 'Válida', PENDIENTE: 'Pendiente', INVALIDADA: 'Invalidada' };
const SENS = { MASA: 'Masa', POSICION: 'Posición', ELECTRICO: 'Eléctrico', GEOMETRIA: 'Geometría' };
const TODAS_SENS = Object.keys(SENS);

/* Atributos modificables de un componente y la categoría de cambio que generan. */
const ATRIB = {
  masa_g:       { et: 'Masa',          u: 'g',  cat: 'MASA' },
  x_mm:         { et: 'Posición X',    u: 'mm', cat: 'POSICION' },
  y_mm:         { et: 'Posición Y',    u: 'mm', cat: 'POSICION' },
  z_mm:         { et: 'Posición Z',    u: 'mm', cat: 'POSICION' },
  potencia_w:   { et: 'Potencia',      u: 'W',  cat: 'ELECTRICO' },
  capacidad_wh: { et: 'Capacidad',     u: 'Wh', cat: 'ELECTRICO' },
  volumen_m3:   { et: 'Volumen',       u: 'm³', cat: 'GEOMETRIA', vol: true },
  elec:         { et: 'Rol eléctrico', u: '',   cat: 'ELECTRICO', texto: true }
};
const ATRIB_ALIAS = { volumen: 'volumen_m3', vol: 'volumen_m3', masa: 'masa_g', x: 'x_mm', y: 'y_mm', z: 'z_mm', potencia: 'potencia_w', capacidad: 'capacidad_wh', rol: 'elec', rol_elec: 'elec' };

/* Requisitos de aeronave (clave CSV → propiedad interna). */
const AERO = {
  programa:                 { k: 'programa',              et: 'Programa', texto: true },
  mtow_g:                   { k: 'mtow_g',                et: 'MTOW', u: 'g' },
  longitud_referencia_mm:   { k: 'longitudReferencia_mm', et: 'Longitud de referencia', u: 'mm' },
  cdg_ideal_pct:            { k: 'cdgIdeal_pct',          et: 'CdG ideal (X)', u: '% L' },
  cdg_tolerancia_pct:       { k: 'cdgTolerancia_pct',     et: 'Tolerancia CdG X', u: '± % L' },
  cdg_lateral_tol_mm:       { k: 'cdgLateralTol_mm',      et: 'Tolerancia CdG lateral (Y)', u: '± mm (0 = sin control)' },
  margen_electrico_min_pct: { k: 'margenElecMin_pct',     et: 'Margen eléctrico mínimo', u: '%' },
  autonomia_min:            { k: 'autonomia_min',         et: 'Autonomía requerida', u: 'min' },
  volumen_max_m3:           { k: 'volumenMax_m3',         et: 'Volumen máximo', u: 'm³ (0 = sin control)', vol: true }
};

/* ===== Volumen ========================================================= *
 * Se guarda SIEMPRE en m³. La unidad de pantalla (m³ por defecto, o L) es
 * una preferencia de interfaz: afecta a lo que se ve y se escribe, no a los
 * datos. 1 m³ = 1000 L.
 * ===================================================================== */
const UV = {
  get u() { try { return localStorage.getItem('arbitro.unidadVol') === 'L' ? 'L' : 'm3'; } catch { return 'm3'; } },
  poner(u) { try { localStorage.setItem('arbitro.unidadVol', u === 'L' ? 'L' : 'm3'); } catch { /* sin almacenamiento */ } },
  get et() { return this.u === 'L' ? 'L' : 'm³'; },
  get d() { return this.u === 'L' ? 2 : 5; },
  ver: m3 => (fin(m3) ? (UV.u === 'L' ? Math.round(m3 * 1e8) / 1e5 : m3) : m3),      // m³ → unidad de pantalla
  leer: x => (fin(x) ? (UV.u === 'L' ? x / 1000 : x) : x),                             // unidad de pantalla → m³
  f(m3, signo = false) { return (signo ? fmtS : fmt)(this.ver(m3), this.d) + ' ' + this.et; }
};
/* Completa los campos de volumen que falten (datos de versiones anteriores). Devuelve el mismo modelo. */
function normalizarVolumen(m) {
  if (!m?.nodos) return m;
  m.aeronave = m.aeronave || {};
  if (m.aeronave.volumenMax_m3 === undefined || m.aeronave.volumenMax_m3 === null) m.aeronave.volumenMax_m3 = 0;
  for (const n of Object.values(m.nodos)) {
    if (n.tipo === 'COMPONENTE' && (n.volumen_m3 === undefined || n.volumen_m3 === null)) n.volumen_m3 = 0;
    if (n.tipo === 'SISTEMA' && n.asignacion_vol_m3 === undefined) n.asignacion_vol_m3 = null;
  }
  return m;
}

/* ===== Línea base demo ================================================ *
 * Convenciones: masas en g; posiciones en mm desde el datum en la punta
 * de proa (X+ hacia cola, Y+ hacia ala derecha, Z+ hacia arriba).
 * CdG X expresado en % de la longitud de referencia.
 * Asignaciones de masa a nivel SISTEMA (Σ asignaciones = MTOW).
 * Eléctrico por componente: CARGA (W consumidos), BATERIA (W máx. de
 * descarga + Wh), GENERADOR (W continuos).
 * ===================================================================== */
const mockState = (() => {
  const m = {
    aeronave: { programa: 'UAV-X7 · Prototipo P2 (híbrido)', mtow_g: 5000, longitudReferencia_mm: 1200,
      cdgIdeal_pct: 50.2, cdgTolerancia_pct: 2, cdgLateralTol_mm: 10, margenElecMin_pct: 30, autonomia_min: 120, volumenMax_m3: 0.0109 },
    nodos: {}, parametros: {}, pruebas: []
  };
  const S = (id, nombre, asig, vol) => { m.nodos[id] = { id, tipo: 'SISTEMA', nombre, padre: null, asignacion_g: asig, asignacion_vol_m3: vol }; };
  const B = (id, nombre, padre) => { m.nodos[id] = { id, tipo: 'SUBSISTEMA', nombre, padre }; };
  const C = (id, nombre, padre, masa, x, y = 0, z = 0, elec = '', pot = 0, cap = 0) => {
    m.nodos[id] = { id, tipo: 'COMPONENTE', nombre, padre, masa_g: masa, x_mm: x, y_mm: y, z_mm: z, elec, potencia_w: pot, capacidad_wh: cap, volumen_m3: 0 };
  };
  S('EST', 'Estructuras', 1620, 0.0058);
    B('EST-FUS', 'Fuselaje', 'EST');
      C('EST-FUS-01', 'Carenado de proa', 'EST-FUS', 150, 80);
      C('EST-FUS-02', 'Fuselaje central', 'EST-FUS', 500, 500);
      C('EST-FUS-03', 'Cono de cola', 'EST-FUS', 120, 980, 0, 10);
    B('EST-ALA', 'Ala', 'EST');
      C('EST-ALA-01', 'Semiala izquierda', 'EST-ALA', 280, 560, -450, 50);
      C('EST-ALA-02', 'Semiala derecha', 'EST-ALA', 280, 560, 450, 50);
    B('EST-EMP', 'Empenaje y tren', 'EST');
      C('EST-EMP-01', 'Empenaje en V', 'EST-EMP', 160, 1150, 0, 80);
      C('EST-EMP-02', 'Tren de aterrizaje', 'EST-EMP', 80, 500, 0, -90);
  S('AVI', 'Aviónica', 740, 0.0017);
    B('AVI-FCS', 'Control de vuelo', 'AVI');
      C('AVI-FCS-01', 'Autopiloto FCC', 'AVI-FCS', 110, 300, 0, 20, 'CARGA', 10);
      C('AVI-FCS-02', 'IMU / GNSS', 'AVI-FCS', 50, 290, 0, 30, 'CARGA', 4);
      C('AVI-FCS-03', 'Sonda de datos de aire', 'AVI-FCS', 30, 40, 0, 0, 'CARGA', 3);
    B('AVI-COM', 'Comunicaciones', 'AVI');
      C('AVI-COM-01', 'Datalink C2', 'AVI-COM', 130, 240, 0, 30, 'CARGA', 20);
      C('AVI-COM-02', 'Antenas', 'AVI-COM', 40, 620, 0, 90);
    B('AVI-SER', 'Actuadores', 'AVI');
      C('AVI-SER-01', 'Servos de ala (×4)', 'AVI-SER', 140, 600, 0, 40, 'CARGA', 16);
      C('AVI-SER-02', 'Servos de cola (×2)', 'AVI-SER', 60, 1130, 0, 60, 'CARGA', 8);
    B('AVI-PL', 'Carga útil', 'AVI');
      C('AVI-PL-01', 'Torreta EO/IR', 'AVI-PL', 120, 130, 0, -60, 'CARGA', 25);
  S('PRO', 'Propulsión', 1780, 0.0027);
    B('PRO-MOT', 'Grupo motor', 'PRO');
      C('PRO-MOT-01', 'Motor 2T 35 cc', 'PRO-MOT', 900, 980, 0, 10);
      C('PRO-MOT-02', 'Hélice 16"', 'PRO-MOT', 70, 1080, 0, 10);
      C('PRO-MOT-03', 'ECU / encendido', 'PRO-MOT', 60, 900, 0, 20, 'CARGA', 8);
    B('PRO-CMB', 'Combustible', 'PRO');
      C('PRO-CMB-01', 'Depósito + combustible', 'PRO-CMB', 640, 540, 0, 10);
      C('PRO-CMB-02', 'Bomba de combustible', 'PRO-CMB', 50, 620, 0, 0, 'CARGA', 6);
  S('ENE', 'Potencia eléctrica', 860, 0.0007);
    B('ENE-GEN', 'Generación', 'ENE');
      C('ENE-GEN-01', 'Generador acoplado', 'ENE-GEN', 200, 930, 0, 10, 'GENERADOR', 90);
    B('ENE-BAT', 'Almacenamiento', 'ENE');
      C('ENE-BAT-01', 'Batería LiPo 6S', 'ENE-BAT', 480, 150, 0, -20, 'BATERIA', 400, 100);
    B('ENE-DIS', 'Distribución', 'ENE');
      C('ENE-DIS-01', 'PDU / BEC', 'ENE-DIS', 50, 380, 0, 0, 'CARGA', 4);
      C('ENE-DIS-02', 'Arnés eléctrico', 'ENE-DIS', 100, 560);

  // Volumen ocupado por componente (m³). Σ = 0,0101 m³ frente a 0,0109 m³ de volumen máximo.
  Object.entries({ 'EST-FUS-01': 0.0004, 'EST-FUS-02': 0.0016, 'EST-FUS-03': 0.0004, 'EST-ALA-01': 0.0011, 'EST-ALA-02': 0.0011, 'EST-EMP-01': 0.0006, 'EST-EMP-02': 0.0002,
    'AVI-FCS-01': 0.00025, 'AVI-FCS-02': 0.0001, 'AVI-FCS-03': 0.00005, 'AVI-COM-01': 0.0003, 'AVI-COM-02': 0.0001, 'AVI-SER-01': 0.0002, 'AVI-SER-02': 0.0001, 'AVI-PL-01': 0.0004,
    'PRO-MOT-01': 0.0012, 'PRO-MOT-02': 0.0003, 'PRO-MOT-03': 0.0001, 'PRO-CMB-01': 0.0009, 'PRO-CMB-02': 0.00005,
    'ENE-GEN-01': 0.0002, 'ENE-BAT-01': 0.0003, 'ENE-DIS-01': 0.00005, 'ENE-DIS-02': 0.0001 }).forEach(([id, v]) => { m.nodos[id].volumen_m3 = v; });
  m.parametros = {
    Volumen_Proa:     { valor: 1.85, unidad: 'L',  nodo: 'EST-FUS-01' },
    Espesor_Carenado: { valor: 1.2,  unidad: 'mm', nodo: 'EST-FUS-01' },
    Envergadura:      { valor: 2400, unidad: 'mm', nodo: 'EST-ALA' },
    Diametro_Helice:  { valor: 16,   unidad: 'in', nodo: 'PRO-MOT-02' }
  };
  const T = (id, nombre, metodo, requisito, dependencias, parametros, sensibilidad, estado = 'VALIDA') =>
    m.pruebas.push({ id, nombre, metodo, requisito, estado, dependencias, parametros, sensibilidad, motivo: null, eco: null });
  T('VV-01', 'Prueba_Aerodinámica_Túnel', 'E', 'REQ-AER-010 Coeficientes aerodinámicos', ['EST-FUS', 'EST-ALA'], ['Volumen_Proa', 'Envergadura'], ['GEOMETRIA']);
  T('VV-02', 'Prueba_Vibración_Modal (GVT)', 'E', 'REQ-EST-031 Modos propios', ['EST', 'PRO-MOT'], [], ['MASA', 'POSICION', 'GEOMETRIA']);
  T('VV-03', 'Prueba_EMI_Integración_Aviónica', 'E', 'REQ-AVI-005 Compatibilidad EMC', ['AVI', 'ENE'], [], ['ELECTRICO', 'POSICION']);
  T('VV-04', 'Pesada y centrado (W&B)', 'I', 'REQ-SIS-002 Masa y CdG', [RAIZ], [], ['MASA', 'POSICION']);
  T('VV-05', 'Análisis de balance eléctrico', 'A', 'REQ-ELE-001 Margen eléctrico', [RAIZ], [], ['ELECTRICO']);
  T('VV-06', 'Ensayo de autonomía de batería', 'E', 'REQ-ELE-004 Autonomía de respaldo', ['ENE-BAT'], [], ['ELECTRICO']);
  T('VV-07', 'Análisis estructural de cargas', 'A', 'REQ-EST-010 Factores de carga', ['EST'], [], ['MASA', 'GEOMETRIA'], 'PENDIENTE');
  return m;
})();

/* Solo en Modular, donde el requisito EPS-L1-001 limita ENE a 4,2 kg: para ver la solicitud al requisito. */
const ECO_LIMITE = { id: 'ECO-0146', titulo: 'Batería de mayor capacidad (+3,5 kg en Potencia eléctrica)', cambios: [
  { accion: 'MOD', objetivo: 'ENE-BAT-01', atributo: 'masa_g', op: '+', valor: 3500 },
  { accion: 'MOD', objetivo: 'ENE-BAT-01', atributo: 'capacidad_wh', op: '+', valor: 600 } ] };
/* Variaciones demo. MOD con op '+' = incremento; '=' = nuevo valor. */
const DELTAS_DEMO = [
  { id: 'ECO-0142', titulo: 'Rediseño carenado (+150 g en Estructuras)', cambios: [
    { accion: 'MOD', objetivo: 'Volumen_Proa', atributo: 'valor', op: '=', valor: 2.1 },
    { accion: 'MOD', objetivo: 'Espesor_Carenado', atributo: 'valor', op: '=', valor: 1.6 },
    { accion: 'MOD', objetivo: 'EST-FUS-01', atributo: 'masa_g', op: '+', valor: 150 } ] },
  { id: 'ECO-0143', titulo: 'Retroceso bancada motor (+120 mm)', cambios: [
    { accion: 'MOD', objetivo: 'PRO-MOT-01', atributo: 'x_mm', op: '+', valor: 120 },
    { accion: 'MOD', objetivo: 'PRO-MOT-02', atributo: 'x_mm', op: '+', valor: 120 },
    { accion: 'MOD', objetivo: 'ENE-GEN-01', atributo: 'x_mm', op: '+', valor: 120 } ] },
  { id: 'ECO-0144', titulo: 'Datalink de mayor alcance (+25 W, +30 g)', cambios: [
    { accion: 'MOD', objetivo: 'AVI-COM-01', atributo: 'potencia_w', op: '+', valor: 25 },
    { accion: 'MOD', objetivo: 'AVI-COM-01', atributo: 'masa_g', op: '+', valor: 30 } ] },
  { id: 'ECO-0145', titulo: 'Alta de cámara térmica en ala derecha', cambios: [
    { accion: 'ALTA', objetivo: 'AVI-PL-02', padre: 'AVI-PL', nombre: 'Cámara térmica' },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'masa_g', op: '=', valor: 90 },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'x_mm', op: '=', valor: 520 },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'y_mm', op: '=', valor: 300 },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'z_mm', op: '=', valor: 30 },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'elec', op: '=', valor: 'CARGA' },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'potencia_w', op: '=', valor: 12 },
    { accion: 'MOD', objetivo: 'AVI-PL-02', atributo: 'volumen_m3', op: '=', valor: 0.00012 } ] }
];

