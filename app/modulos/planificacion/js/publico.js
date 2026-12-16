/* =====================================================================
   API pública de Planificación para los demás módulos (solo lectura).
     pbs/pbs.json   la PBS del proyecto { formato: 'vertice-pbs', revision, dash: { title, csv, nodePlans, … } }
   Los nodos se guardan en el CSV de la PBS (una fila por nodo; columnas reconocidas por su nombre).
   Sin dependencias del DOM.
   ===================================================================== */
import { carpetaDatos } from '../../../motor/modulos.js';

export const FORMATO = 'vertice-pbs';
const ruta = P => carpetaDatos(P, 'planificacion') + '/pbs.json';
const TIPOS = { Portfolio: 'Portfolio', Product: 'Producto', System: 'Sistema', Subsystem: 'Subsistema', Component: 'Componente' };

/* La PBS publicada (null si el proyecto aún no la tiene). */
export async function leerPBS(io, P) {
  const l = await io.leer(ruta(P)); if (!l) return null;
  try { const d = JSON.parse(l.texto); return d && d.formato === FORMATO ? d : null; } catch { return null; }
}
/* Celdas de una línea del CSV de la PBS (separador «;», comillas dobles). */
function celdas(linea) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (q) { if (c === '"' && linea[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ';') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
/* Estado de un nodo en español (en la PBS se guarda en inglés: On Track, Delayed, At Risk). */
export const ESTADOS = { 'On Track': 'En plazo', 'Delayed': 'Retrasado', 'At Risk': 'En riesgo' };
export const estadoES = s => ESTADOS[String(s || '').trim()] || String(s || '');
/* Nodos de la PBS (sin las tareas): [{ id, padre, tipo, nombre, responsable, estado, inicio, fin, trl }] (trl 1–9 o null). */
export function nodos(pbs) {
  const csv = pbs?.dash?.csv || ''; const ls = csv.split(/\r?\n/).filter(x => x.trim()); if (ls.length < 2) return [];
  const cab = celdas(ls[0]).map(x => x.trim().toLowerCase()), col = n => cab.indexOf(n);
  const [ci, cp, ct, cn, co, cs, cst, cd, ctrl] = ['id', 'parent_id', 'type', 'name', 'owner', 'status', 'start', 'due', 'trl'].map(col);
  const trl = v => { const n = parseInt(v, 10); return n >= 1 && n <= 9 ? n : null; };
  // Las tareas también van en el CSV (tipo Task): no son elementos de la PBS
  return ls.slice(1).map(celdas).filter(c => c[ci] && !/^(task|milestone)$/i.test(String(c[ct] || '').trim())).map(c => ({ id: c[ci], padre: c[cp] || null, tipo: TIPOS[c[ct]] || c[ct] || '', nombre: c[cn] || '', responsable: c[co] || '', estado: estadoES(c[cs]), inicio: c[cst] || '', fin: c[cd] || '', trl: ctrl < 0 ? null : trl(c[ctrl]) }));
}

// ---------------------------------------------------------------- resumen público y trazas
export const FORMATO_RESUMEN = 'vertice-pbs-resumen';
export const rutaResumen = P => carpetaDatos(P, 'planificacion') + '/resumen.json';
/* El resumen publicado por Planificación (avance calculado, estado y fechas de cada nodo; null si aún no hay). */
export async function leerResumen(io, P) {
  const l = await io.leer(rutaResumen(P)); if (!l) return null;
  try { const d = JSON.parse(l.texto); return d && d.formato === FORMATO_RESUMEN ? normalizarResumen(d) : null; } catch { return null; }
}
/* Un resumen publicado antes de la 2.0.37 trae los estados en inglés: se leen en español. */
export function normalizarResumen(d) { for (const n of d?.nodos || []) n.estado = estadoES(n.estado); return d; }
/* Actividades del resumen (2.0.21), sin hitos: [{ id, nodo, nombre, edt, inicio, fin, dias, avance }]. Un resumen
   anterior no las trae: tieneActividades() lo distingue de una PBS sin actividades. */
export const tieneActividades = r => !!r && Array.isArray(r.actividades);
export const actividades = r => tieneActividades(r) ? r.actividades : [];
/* Hitos de la planificación (2.0.27): [{ id, nodo, nombre, fecha }]. Los de los nodos raíz son las revisiones del proyecto
   (SRR, PDR, CDR…), que Roadmap enseña en su línea de tiempo. */
export const hitos = r => Array.isArray(r?.hitos) ? r.hitos : [];
/* Calendario laboral de la planificación ({ noLaborables: [aaaa-mm-dd], laborables: [aaaa-mm-dd] }; lunes a viernes salvo
   esos) y líneas base guardadas ([{ id, nombre, fecha, por, actividades: { [id]: { inicio, fin, tramos? } } }], sin hitos).
   Costes reparte en el tiempo con este calendario y fija su línea base de coste sobre una de estas líneas base. */
export const calendario = r => r?.calendario || { noLaborables: [], laborables: [] };
export const lineasBase = r => Array.isArray(r?.lineasBase) ? r.lineasBase : [];
/* Subcontratos (sin importes): [{ id, po, nombre, nodo, actividades, proveedor, estado }]. Costes compromete su coste por el PO. */
export const subcontratos = r => Array.isArray(r?.subcontratos) ? r.subcontratos : [];
/* Cambios de código de nodos, en orden: [{ de, a }]. Costes los usa para reasignar sus compromisos de subcontrato. */
export const renombres = r => Array.isArray(r?.renombres) ? r.renombres.filter(x => x && x.de && x.a).map(({ de, a }) => ({ de, a })) : [];
