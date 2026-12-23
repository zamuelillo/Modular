/* =====================================================================
   API pública de Requisitos para los demás módulos (solo lectura).
   Un módulo nunca lee las carpetas de otro por su cuenta: usa esta API, que es la que Requisitos mantiene.
     requisitos/requisitos.json        JSON oficial (con bloqueo y revisión)
     requisitos/baselines/             baselines propuestas y cerradas
   Sin dependencias del DOM.
   ===================================================================== */
import * as M from './modelo.js';
import * as E from './ears.js';
import * as BL from './baselines.js';
import { carpetaDatos } from '../../../motor/modulos.js';
import { publicarResumen } from '../../../motor/almacen/resumen.js';
import { FORMATO_RESUMEN } from './matriz.js';
import { limitesDeDocumento } from './limites.js';

const limpia = p => String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
async function leerJSON(io, path) { const f = await io.leer(path); if (!f) return null; try { return JSON.parse(f.texto); } catch { return null; } }
async function existe(io, p) { try { return !!(await io.leer(p)); } catch { return false; } }
export const FORMATO = M.FORMATO;
export const NIVELES = M.NIVELES;

/* Carpeta del almacén dentro del proyecto (requisitos/, o la raíz si es un almacén antiguo). */
export async function carpetaAlmacen(io, P) {
  const A = carpetaDatos(P, 'requisitos');
  if (await existe(io, A + '/requisitos.json')) return A;
  if (await existe(io, limpia(P) + '/requisitos.json')) return limpia(P);
  return A;
}
/* JSON oficial de Requisitos, ya migrado al esquema actual (null si no hay almacén). */
export async function leerOficial(io, P) { const d = await leerJSON(io, (await carpetaAlmacen(io, P)) + '/requisitos.json'); return d && d.formato === M.FORMATO ? M.migrarEsquema(d) : null; }

// ---------------------------------------------------------------- límites numéricos (Configuración y Arquitectura)
export { limitesDe } from './limites.js';
export { num, MADUREZ, REDACCION_DEF } from './ears.js';
/* Límites de cada requisito y los vigentes (último valor aprobado), por referencia; null si no se ha podido leer Requisitos. */
export async function leerLimites(io, P) { const d = await leerOficial(io, P).catch(() => null); return d && limitesDeDocumento(d); }

// ---------------------------------------------------------------- baselines
export async function leerBaselines(io, P) { return BL.listar(io, await carpetaAlmacen(io, P)); }
export const baselineVigente = BL.vigente;

// ---------------------------------------------------------------- de Requisitos a V&V
/* Niveles L0/L1/L2 → niveles de requisito de la V del proyecto en V&V (sistema, subsistema, componente). */
export function mapaNiveles(nivelesVV) {
  const expl = (nivelesVV || []).filter(n => n.nivelReq);
  if (expl.length) { const c0 = (nivelesVV || []).map(n => n.req), off = c0.length >= 4 ? 1 : 0; return Object.fromEntries(M.NIVELES.map((l, i) => [l, (expl.find(n => n.nivelReq === l) || {}).req || c0[Math.min(i + off, c0.length - 1)] || l])); }
  const c = (nivelesVV || []).map(n => n.req), off = c.length >= 4 ? 1 : 0;
  return Object.fromEntries(M.NIVELES.map((l, i) => [l, c[Math.min(i + off, c.length - 1)] || l]));
}
const METODO_VV = { T: 'T', A: 'A', I: 'I', D: 'D', S: 'A' };
/* Requisitos del JSON oficial en la forma que usa V&V. Los eliminados y rechazados no se pasan. */
export function requisitosParaVV(doc, nivelesVV) {
  const NV = mapaNiveles(nivelesVV), cfg = M.redaccionDe(doc), out = [];
  for (const r of Object.values(doc.requisitos)) {
    if (r.estado === 'Eliminado' || r.estado === 'Rechazado') continue;
    const s = doc.sistemas[r.sistema], padre = doc.requisitos[r.padre];
    const planes = M.planesDe(doc, r.uid).filter(p => p.estadoVV !== 'Eliminado').map(p => ({ uid: p.uid, metodo: p.metodo, moc: p.moc, fase: p.fase, estrategia: p.estrategia, estadoVV: p.estadoVV }));
    out.push({
      uid: r.uid, id: r.id, alias: r.alias || '', titulo: r.titulo, texto: r.texto, nivel: NV[r.nivel] || r.nivel, nivelReq: r.nivel,
      ss: s ? s.codigo : '', ssNombre: s ? s.nombre : '', ssPadre: s && doc.sistemas[s.padre] ? doc.sistemas[s.padre].codigo : null,
      metodo: METODO_VV[planes[0]?.metodo] || 'T', padre: padre && padre.estado !== 'Eliminado' && padre.estado !== 'Rechazado' ? padre.id : null,
      origen: r.fuenteExterna ? 'Externo: ' + r.fuenteExterna : '', rev: r.rev, estadoReq: r.estado, planes,
      criterios: E.criteriosDe(r, cfg).filter(c => isFinite(c.obj)).map((c, i) => ({ id: 'c' + (i + 1), nombre: c.nombre, unidad: c.unidad, dir: c.dir, obj: c.obj, acc: c.acc, lim: c.lim, fuente: c.fuente }))
    });
  }
  return out.sort((a, b) => M.natural(a.id, b.id));
}
/* Sistemas de Requisitos como subsistemas de V&V (mismo código). */
export function sistemasParaVV(doc) {
  return M.arbolSistemas(doc).map(({ s }) => ({ id: s.codigo, nombre: s.nombre, padre: doc.sistemas[s.padre] ? doc.sistemas[s.padre].codigo : null }));
}

/* Estado de verificación de un plan VV (lo usan la matriz y Roadmap): con actividades de V&V asignadas, el que sale de
   sus resultados (origen «vv»); sin ellas, el que se puso a mano (origen «declarado»). confirmado: el validador ya lo
   tiene puesto en el plan. items: los de ensayosDePlan de V&V ({ enlace, ensayo }). null si el plan está eliminado. */
export { estadoPlan, matrizTrazabilidad, csvMatriz, resumenRequisitos, HUECOS, FORMATO_RESUMEN } from './matriz.js';

// ---------------------------------------------------------------- resumen publicado (requisitos/resumen.json)
export const rutaResumen = P => carpetaDatos(P, 'requisitos') + '/resumen.json';
export async function leerResumen(io, P) { let d = null; try { d = await leerJSON(io, rutaResumen(P)); } catch { } return d && d.formato === FORMATO_RESUMEN ? d : null; }
/* Solo Requisitos. Se escribe solo si cambia el contenido (generado es la fecha del último cambio). Devuelve si escribió. */
export const escribirResumen = (io, P, r) => publicarResumen(io, rutaResumen(P), r);
