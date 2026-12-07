/* Ganchos de Costes para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM. */
import { estado, guardar, FORMATO } from './publico.js';
import { esSobre } from './cifrado.js';

/* Proyecto nuevo: el documento vacío (revisión 1). */
export async function crear(io, P, ident) { if (!(await estado(io, P)).hay) await guardar(io, P, ident, () => { }); return null; }
/* Objetos trazables (Conexiones): los paquetes de trabajo son las actividades de Planificación; se leen de su resumen
   público (sin importes y sin abrir el fichero de Costes, que puede ir cifrado). Cuelgan del nodo de la PBS de su actividad. */
export async function objetosTrazables(io, P) {
  const PL = await import('../../planificacion/js/publico.js'), r = await PL.leerResumen(io, P).catch(() => null);
  return PL.actividades(r).map(a => ({ ref: 'cos:' + a.id, tipo: 'paquete', titulo: a.nombre || a.id, etiqueta: a.id,
    sub: 'Paquete de trabajo' + (a.edt ? ' · EDT ' + a.edt : ''), cuelgaDe: a.nodo ? ['plan:' + a.nodo] : [] }));
}
export async function info(io, P) { const e = await estado(io, P); return e.hay ? { hay: true, revision: e.revision, cifrado: e.cifrado } : { hay: false }; }
/* Demostración en el navegador: el documento vacío si falta. */
/* Demostración en el navegador: un catálogo de tasas y presupuesto en varias actividades de la PBS de ejemplo
   (ids de actividad de Planificación). ING-SR cambia de tasa en 2027: PORTFOLIO-T1 lo cruza y sale el aviso. */
const TARIFAS_DEMO = [
  { codigo: 'ING-SR', nombre: 'Ingeniero senior', perfil: 'Ingeniero senior', unidad: 'hora', importe: 62, desde: '2026-01-01', hasta: '2026-12-31' },
  { codigo: 'ING-SR', nombre: 'Ingeniero senior', perfil: 'Ingeniero senior', unidad: 'hora', importe: 65, desde: '2027-01-01', hasta: '' },
  { codigo: 'ING-JR', nombre: 'Ingeniero junior', perfil: 'Ingeniero junior', unidad: 'hora', importe: 42, desde: '2026-01-01', hasta: '' },
  { codigo: 'TEC-TALLER', nombre: 'Técnico de taller', perfil: 'Técnico', unidad: 'día', importe: 300, desde: '2026-01-01', hasta: '' },
  { codigo: 'JP', nombre: 'Jefe de proyecto', perfil: 'Jefe de proyecto', unidad: 'hora', importe: 75, desde: '2026-01-01', hasta: '' }];
const H = (id, tarifa, horas, concepto) => ({ id, tipo: 'horas', categoria: 'mano de obra', concepto, tarifa, horas });
const I = (id, categoria, importe, concepto) => ({ id, tipo: 'importe', categoria, concepto, importe });
const PARTIDAS_DEMO = {
  'PORTFOLIO-T1': [H('d1', 'JP', 120, 'Dirección del proyecto'), H('d2', 'ING-SR', 40, 'Apoyo técnico')],
  'CRUISE-AERO-T1': [H('d3', 'ING-SR', 320, 'Mallado y simulación'), I('d4', 'otros', 4500, 'Licencias de CFD')],
  'CRUISE-AERO-T2': [H('d5', 'ING-JR', 160, 'Preparación del ensayo'), I('d6', 'subcontratación', 38000, 'Túnel de viento (10 días)'), I('d7', 'viajes', 2400, 'Desplazamientos al túnel')],
  'AERO-FUS-T1': [H('d8', 'ING-SR', 400, 'Diseño estructural'), H('d9', 'ING-JR', 240, 'Planos y cálculo')],
  'AERO-FUS-T2': [H('d10', 'TEC-TALLER', 320, 'Fabricación de utillaje'), I('d11', 'material', 12800, 'Material del utillaje')] };
/* Costes incurridos de ejemplo (julio a noviembre de 2026): el túnel de viento sale más caro que lo presupuestado, así que
   el CPI queda algo por debajo de 1 y el EAC por encima del BAC. */
let nR = 0;
const RH = (fecha, actividad, tarifa, horas, concepto) => ({ id: 'dr' + ++nR, fecha, actividad, tipo: 'horas', categoria: 'mano de obra', concepto, tarifa, horas, origen: 'csv', ref: `PH-${fecha.slice(2, 4)}${fecha.slice(5, 7)}-${String(nR).padStart(2, '0')}` });
const RI = (fecha, actividad, categoria, importe, concepto, ref) => ({ id: 'dr' + ++nR, fecha, actividad, tipo: 'importe', categoria, concepto, importe, origen: ref ? 'csv' : 'manual', ...(ref ? { ref } : {}) });
const MESES_DEMO = ['2026-07-31', '2026-08-31', '2026-09-30', '2026-10-30', '2026-11-30'];
const REALES_DEMO = [
  ...MESES_DEMO.map(f => RH(f, 'PORTFOLIO-T1', 'JP', 22, 'Parte de horas')),
  RH('2026-09-30', 'PORTFOLIO-T1', 'ING-SR', 12, 'Parte de horas'), RH('2026-11-30', 'PORTFOLIO-T1', 'ING-SR', 10, 'Parte de horas'),
  ...[80, 90, 100, 70].map((h, k) => RH(MESES_DEMO[k], 'CRUISE-AERO-T1', 'ING-SR', h, 'Parte de horas')),
  RI('2026-07-15', 'CRUISE-AERO-T1', 'otros', 4500, 'Licencias de CFD', 'F-2026-031'),
  ...[60, 70, 50].map((h, k) => RH(MESES_DEMO[k + 2], 'CRUISE-AERO-T2', 'ING-JR', h, 'Parte de horas')),
  RI('2026-10-20', 'CRUISE-AERO-T2', 'subcontratación', 43600, 'Túnel de viento (12 días: dos de repetición)', 'F-2026-118'),
  RI('2026-10-23', 'CRUISE-AERO-T2', 'viajes', 1350, 'Desplazamientos al túnel'), RI('2026-11-06', 'CRUISE-AERO-T2', 'viajes', 1480, 'Desplazamientos al túnel'),
  ...[90, 110, 120, 80].map((h, k) => RH(MESES_DEMO[k], 'AERO-FUS-T1', 'ING-SR', h, 'Parte de horas')),
  ...[50, 70, 60, 50].map((h, k) => RH(MESES_DEMO[k], 'AERO-FUS-T1', 'ING-JR', h, 'Parte de horas')),
  ...[64, 96, 112, 56].map((h, k) => RH(MESES_DEMO[k + 1], 'AERO-FUS-T2', 'TEC-TALLER', h, 'Parte de taller')),
  RI('2026-08-12', 'AERO-FUS-T2', 'material', 9100, 'Pre-preg y núcleo', 'F-2026-077'), RI('2026-09-18', 'AERO-FUS-T2', 'material', 3400, 'Insertos y adhesivo', 'F-2026-095')];
export async function sembrarDemo(io, P, usuarios) {
  if ((await estado(io, P)).hay) return false;
  await guardar(io, P, usuarios[0], d => { d.tarifas = TARIFAS_DEMO.map(t => ({ ...t })); d.partidas = JSON.parse(JSON.stringify(PARTIDAS_DEMO)); d.reales = JSON.parse(JSON.stringify(REALES_DEMO)); });
  return true;
}
export function comprobarPaquete(por) {
  const f = por('costes/costes.json'); let d = null; try { d = f && JSON.parse(f.texto); } catch { }
  if (f && (!d || (d.formato !== FORMATO && !esSobre(d)))) return { problemas: ['costes/costes.json no es un documento de Costes'] };
  if (esSobre(d)) return { problemas: [], texto: 'Costes (fichero cifrado)' };
  return { problemas: [], texto: d ? `${(d.tarifas || []).length} tasas y ${Object.keys(d.partidas || {}).length} actividades con presupuesto` : '' };
}
