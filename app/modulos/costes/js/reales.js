/* Costes incurridos (reales) de Costes. Sin dependencias del DOM.
   Real = { id, fecha: aaaa-mm-dd, actividad, tipo: 'horas' | 'importe', categoria, concepto, tarifa?, horas?, importe?,
            ref?: referencia (factura, parte de horas…), po?: pedido del subcontrato (Pedido en el CSV, opcional), origen: 'manual' | 'csv' }
   Las horas se valoran con la tasa vigente el día del coste (a diferencia del presupuesto, que usa la del inicio de la
   actividad). Se anotan a mano o se cargan de un CSV:
     Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia
   Al volver a cargar, una fila con referencia sustituye a la que ya tenía esa referencia; una sin referencia idéntica a
   otra ya anotada no se duplica. Las sumas van en céntimos enteros. */
import { celdas, numero, fecha, llano, tarifaVigente } from './tarifas.js';
import { CATEGORIAS } from './presupuesto.js';
import { HORAS_DIA } from './reparto.js';

export const CABECERA_REALES = 'Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia;Pedido';
// Pedido (PO del subcontrato) es opcional: un CSV sin esa columna sigue valiendo
const OPCIONALES = new Set(['pedido']);
const COLS = ['fecha', 'actividad', 'tipo', 'categoria', 'concepto', 'tarifa', 'horas', 'importe', 'referencia', 'pedido'];
const cent = e => Math.round(e * 100), euros = c => c / 100;
const CAT = new Map(CATEGORIAS.map(c => [llano(c), c]));
const tipoDe = t => ({ horas: 'horas', hora: 'horas', importe: 'importe', importes: 'importe' })[llano(t)] ?? (llano(t) ? null : '');

export function leerRealesCsv(texto) {
  const lineas = String(texto || '').replace(/^﻿/, '').split(/\r?\n/), reales = [], incidencias = [];
  const k0 = lineas.findIndex(l => l.trim());
  if (k0 < 0) return { reales, incidencias: [{ fila: 1, texto: 'El fichero está vacío' }] };
  // «Tarifa», el nombre anterior de la columna «Tasa», también vale
  const cab = celdas(lineas[k0]).map(llano).map(c => c === 'tasa' ? 'tarifa' : c), ix = COLS.map(c => cab.indexOf(c));
  if (ix.some((i, k) => i < 0 && !OPCIONALES.has(COLS[k]))) return { reales, incidencias: [{ fila: k0 + 1, texto: `La cabecera debe ser: ${CABECERA_REALES}` }] };
  for (let k = k0 + 1; k < lineas.length; k++) {
    if (!lineas[k].trim()) continue;
    const c = celdas(lineas[k]), v = i => c[ix[i]] ?? '', fila = k + 1, mal = t => incidencias.push({ fila, texto: t });
    const f = fecha(v(0)), act = v(1);
    if (!f) { mal(`Fecha «${v(0)}» no válida (aaaa-mm-dd o dd/mm/aaaa)`); continue; }
    if (!act) { mal('Falta la actividad'); continue; }
    let tipo = tipoDe(v(2));
    if (tipo === null) { mal(`${act}: tipo «${v(2)}» no válido (horas o importe)`); continue; }
    if (!tipo) tipo = v(6) && !v(7) ? 'horas' : 'importe';
    const categoria = v(3) ? CAT.get(llano(v(3))) : tipo === 'horas' ? 'mano de obra' : 'otros';
    if (!categoria) { mal(`${act}: categoría «${v(3)}» no válida (${CATEGORIAS.join(', ')})`); continue; }
    const r = { fecha: f, actividad: act, tipo, categoria, concepto: v(4) };
    if (tipo === 'horas') {
      r.tarifa = v(5); r.horas = numero(v(6));
      if (!r.tarifa) { mal(`${act}: las horas necesitan una tarifa`); continue; }
      if (!Number.isFinite(r.horas) || r.horas < 0) { mal(`${act}: horas «${v(6)}» no válidas`); continue; }
    } else {
      r.importe = numero(v(7));
      if (!Number.isFinite(r.importe)) { mal(`${act}: importe «${v(7)}» no válido`); continue; }
      r.importe = euros(cent(r.importe));
    }
    if (v(8)) r.ref = v(8);
    if (ix[9] >= 0 && v(9)) r.po = v(9);
    reales.push(r);
  }
  return { reales, incidencias };
}

/* { importe: euros | null, incidencia: texto | null } */
export function importeReal(r, tarifas) {
  if (r.tipo === 'importe') { const v = Number(r.importe); return Number.isFinite(v) ? { importe: euros(cent(v)), incidencia: null } : { importe: null, incidencia: 'Importe no válido' }; }
  const horas = Number(r.horas);
  if (!Number.isFinite(horas) || horas < 0) return { importe: null, incidencia: 'Horas no válidas' };
  if (!(tarifas || []).some(t => t.codigo === r.tarifa)) return { importe: null, incidencia: `La tasa ${r.tarifa || '(sin elegir)'} no está en el catálogo` };
  const t = tarifaVigente(tarifas, r.tarifa, r.fecha);
  if (!t) return { importe: null, incidencia: `La tasa ${r.tarifa} no está vigente el ${r.fecha}` };
  if (t.unidad === 'unidad') return { importe: null, incidencia: `La tasa ${r.tarifa} es por unidad: no se puede usar con horas` };
  return { importe: euros(Math.round(cent(t.importe) * (t.unidad === 'día' ? horas / HORAS_DIA : horas))), incidencia: null };
}

const firma = r => [r.fecha, r.actividad, r.tipo, r.categoria, r.concepto, r.tarifa ?? '', r.horas ?? '', r.importe ?? '', r.po ?? ''].join('|');
/* Carga de un CSV sobre los reales anotados. nuevoId() da el id de cada fila nueva. */
export function fusionarReales(actuales, nuevos, nuevoId) {
  const reales = actuales.map(r => ({ ...r })), firmas = new Set(reales.map(firma));
  let n = 0, sustituidos = 0, repetidos = 0;
  for (const x of nuevos) {
    const k = x.ref ? reales.findIndex(r => r.ref === x.ref) : -1;
    if (k >= 0) { reales[k] = { ...x, id: reales[k].id, origen: 'csv' }; sustituidos++; continue; }
    if (!x.ref && firmas.has(firma(x))) { repetidos++; continue; }
    const r = { ...x, id: nuevoId(), origen: 'csv' }; reales.push(r); firmas.add(firma(r)); n++;
  }
  return { reales, nuevos: n, sustituidos, repetidos };
}

/* Coste real (CR) a la fecha de corte, por la EDT.
   { hay, ac, total, porActividad: Map<id, { ac, total, n }>, porNodo: Map<id, { ac }>, porCategoria, huerfano,
     incompletos, posteriores, lineas, acEn(fecha) }
   ac: lo anotado en actividades de la EDT hasta el corte (incluido); total: todo lo anotado en la EDT; huerfano: lo
   anotado hasta el corte en actividades que ya no están en Planificación (no suma); incompletos: apuntes sin importe. */
export function costesReales(edt, reales, tarifas, corte) {
  const lineas = (reales || []).map(r => ({ ...r, ...importeReal(r, tarifas) }));
  const porActividad = new Map(), cat = new Map(), enEdt = [];
  let huerfano = 0, incompletos = 0, posteriores = 0;
  for (const l of lineas) {
    if (l.importe === null) { incompletos++; continue; }
    const c = cent(l.importe), antes = l.fecha <= corte;
    if (!edt.porActividad.has(l.actividad)) { if (antes) huerfano += c; continue; }
    const a = porActividad.get(l.actividad) || { ac: 0, total: 0, n: 0 };
    a.total += c; a.n++; if (antes) a.ac += c; else posteriores++;
    porActividad.set(l.actividad, a); enEdt.push({ fecha: l.fecha, c, actividad: l.actividad });
    if (antes) cat.set(l.categoria, (cat.get(l.categoria) || 0) + c);
  }
  const porNodo = new Map();
  const nodo = n => {
    let s = 0;
    for (const a of n.actividades) s += porActividad.get(a.id)?.ac || 0;
    for (const h of n.hijos) s += nodo(h);
    porNodo.set(n.id, { ac: euros(s) }); return s;
  };
  let ac = 0; for (const n of edt.raices) ac += nodo(n);
  const total = [...porActividad.values()].reduce((s, a) => s + a.total, 0);
  for (const a of porActividad.values()) { a.ac = euros(a.ac); a.total = euros(a.total); }
  enEdt.sort((a, b) => a.fecha.localeCompare(b.fecha));
  const acEn = f => euros(enEdt.reduce((s, x) => x.fecha <= f ? s + x.c : s, 0));
  // CR acumulado de un conjunto de actividades (la rama de un nodo) a una fecha
  const acEnDe = ids => f => euros(enEdt.reduce((s, x) => x.fecha <= f && ids.has(x.actividad) ? s + x.c : s, 0));
  return { hay: lineas.length > 0, ac: euros(ac), total: euros(total), porActividad, porNodo,
    porCategoria: [...cat].sort((a, b) => b[1] - a[1]).map(([categoria, c]) => ({ categoria, importe: euros(c) })),
    huerfano: euros(huerfano), incompletos, posteriores, lineas, acEn, acEnDe };
}
