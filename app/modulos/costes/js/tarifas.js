/* Catálogo de tasas de Costes, cargado de un CSV:
     Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta
   Unidad: hora, día o unidad. Importe en euros (coma o punto decimal). Fechas aaaa-mm-dd o dd/mm/aaaa; vacía = sin
   límite. Varias filas con el mismo código son tramos de vigencia de la misma tasa. Sin dependencias del DOM. */
import { celdaLeida } from '../../../motor/seguridad.js';
export const CABECERA = 'Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta';
export const UNIDADES = ['hora', 'día', 'unidad'];
const COLS = ['codigo', 'nombre', 'perfil', 'unidad', 'importe', 'vigente desde', 'vigente hasta'];
export const llano = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export function celdas(linea) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (q) { if (c === '"' && linea[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ';') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out.map(x => celdaLeida(x.trim()));
}
/* «45,50» → 45.5 · «1.234,5» → 1234.5 · «12.5» → 12.5; no numérico → NaN. */
export function numero(t) {
  let s = String(t).replace(/\s|€/g, ''); if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
/* '' → '' · aaaa-mm-dd o dd/mm/aaaa → aaaa-mm-dd · otra cosa → null. */
export function fecha(t) {
  if (!t) return '';
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t), a, me, d;
  if (m) [, a, me, d] = m; else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) [, d, me, a] = m; else return null;
  const f = `${a}-${String(me).padStart(2, '0')}-${String(d).padStart(2, '0')}`, x = new Date(f + 'T00:00:00Z');
  return isNaN(x) || x.toISOString().slice(0, 10) !== f ? null : f;
}
const unidad = t => ({ hora: 'hora', horas: 'hora', dia: 'día', dias: 'día', unidad: 'unidad', unidades: 'unidad' })[llano(t)] || null;

export function leerTarifasCsv(texto) {
  const lineas = String(texto || '').replace(/^﻿/, '').split(/\r?\n/), tarifas = [], incidencias = [];
  const k0 = lineas.findIndex(l => l.trim());
  if (k0 < 0) return { tarifas, incidencias: [{ fila: 1, texto: 'El fichero está vacío' }] };
  const cab = celdas(lineas[k0]).map(llano), ix = COLS.map(c => cab.indexOf(c));
  if (ix.some(i => i < 0)) return { tarifas, incidencias: [{ fila: k0 + 1, texto: `La cabecera debe ser: ${CABECERA}` }] };
  for (let k = k0 + 1; k < lineas.length; k++) {
    if (!lineas[k].trim()) continue;
    const c = celdas(lineas[k]), v = i => c[ix[i]] ?? '', fila = k + 1, mal = t => incidencias.push({ fila, texto: t });
    const t = { codigo: v(0), nombre: v(1), perfil: v(2), unidad: unidad(v(3)), importe: numero(v(4)), desde: fecha(v(5)), hasta: fecha(v(6)) };
    if (!t.codigo) { mal('Falta el código'); continue; }
    if (!t.unidad) { mal(`${t.codigo}: unidad «${v(3)}» no válida (hora, día o unidad)`); continue; }
    if (!Number.isFinite(t.importe) || t.importe < 0) { mal(`${t.codigo}: importe «${v(4)}» no válido`); continue; }
    if (t.desde === null || t.hasta === null) { mal(`${t.codigo}: fecha de vigencia no válida (aaaa-mm-dd o dd/mm/aaaa)`); continue; }
    if (t.desde && t.hasta && t.desde > t.hasta) { mal(`${t.codigo}: la vigencia empieza después de acabar`); continue; }
    tarifas.push(t);
  }
  return { tarifas, incidencias };
}

const diaSig = f => { const d = new Date(f + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const diaAnt = f => { const d = new Date(f + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
/* Solapes y huecos entre los tramos de vigencia de cada código. */
export function incidenciasVigencia(tarifas) {
  const out = [], por = new Map();
  for (const t of tarifas) { if (!por.has(t.codigo)) por.set(t.codigo, []); por.get(t.codigo).push(t); }
  for (const [codigo, ts] of por) {
    const o = ts.slice().sort((a, b) => (a.desde || '').localeCompare(b.desde || ''));
    for (let i = 1; i < o.length; i++) {
      const a = o[i - 1], b = o[i];
      if (!a.hasta || (b.desde || '') <= a.hasta) out.push({ codigo, texto: `${codigo}: los tramos de vigencia se solapan (${a.desde || '…'} a ${a.hasta || '…'} y desde ${b.desde || '…'})` });
      else if (b.desde !== diaSig(a.hasta)) out.push({ codigo, texto: `${codigo}: hueco sin tasa entre ${a.hasta} y ${b.desde}` });
    }
  }
  return out;
}
export const vigenteEn = (t, f) => (!t.desde || t.desde <= f) && (!t.hasta || f <= t.hasta);
export const tarifaVigente = (tarifas, codigo, f) => (tarifas || []).find(t => t.codigo === codigo && vigenteEn(t, f)) || null;

/* Carga de un CSV sobre el catálogo: las tasas del CSV sustituyen a las de su código; un código en uso que no viene en
   el CSV se conserva con su vigencia cerrada el día anterior a hoy (las tasas en uso no se borran); uno sin uso, se va. */
export function fusionarTarifas(actuales, nuevas, enUso, hoy) {
  const enCsv = new Set(nuevas.map(t => t.codigo)), avisos = [], cerrar = diaAnt(hoy), quedan = [];
  for (const t of actuales) {
    if (enCsv.has(t.codigo) || !enUso.has(t.codigo)) continue;
    const hasta = t.hasta && t.hasta < cerrar ? t.hasta : cerrar;
    if (t.desde && t.desde > hasta) continue;   // tramo futuro de una tasa que se retira
    quedan.push({ ...t, hasta });
    if (!avisos.some(a => a.startsWith(t.codigo + ':'))) avisos.push(`${t.codigo}: no viene en el CSV y está en uso; se conserva con la vigencia cerrada el ${hasta}`);
  }
  return { tarifas: [...nuevas, ...quedan], avisos };
}
