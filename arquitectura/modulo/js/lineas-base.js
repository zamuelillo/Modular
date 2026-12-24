/* =====================================================================
   Vértice · Arquitectura — líneas base, en <carpeta>/arquitectura/lineas-base/<id>.json (sin DOM).
   - Propuesta: foto de todas las vistas no retiradas; se puede regenerar mientras está abierta.
   - Cerrada: foto de las vistas aprobadas, sellada con SHA-256; ya no se modifica.
   Una foto lleva las vistas, sus elementos, los flujos que emiten o reciben sus nodos, las relaciones con los dos
   extremos dentro, las trazas a requisitos de esos elementos y los presupuestos que los tocan, ya calculados. La cerrada, además, su perfil
   de rigor, sus avisos y sus excepciones.
   ===================================================================== */
import { carpetaDatos } from '../../../motor/modulos.js';
import { fotoPresupuestos, textoLimite, cifra } from './presupuestos.js';
import { NO_LEIDOS } from './decisiones.js';
import { porQueNo } from './rigor.js';
import { ahora, canon, clone, sha256 } from '../../../motor/util.js';

export const FORMATO_LB = 'vertice-arq-linea-base';
export const rutaLineasBase = P => carpetaDatos(P, 'arquitectura') + '/lineas-base';
const ruta = (P, id) => rutaLineasBase(P) + '/' + id + '.json';
const slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|-+$/g, '').slice(0, 60) || 'linea-base';
const porId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const MSG_CERRADA = 'Esa línea base está cerrada y no se puede modificar';

/* requisitos: Map de leerRequisitos; null = no leídos, y entonces no se congela un presupuesto sin comprobar. */
export function foto(M, vistaIds, reqs = new Map(), requisitos = null) {
  const vistas = vistaIds.map(id => M.vistas.get(id)).filter(Boolean);
  const ids = new Set(vistas.flatMap(v => (v.elementos || []).filter(id => M.elementos.has(id))));
  for (const r of M.relaciones.values()) {
    const f = r.tipo === 'emite' && ids.has(r.de) ? r.a : r.tipo === 'recibe' && ids.has(r.a) ? r.de : null;
    if (f && M.elementos.get(f)?.tipo === 'informacion') ids.add(f);
  }
  const trazas = {};
  for (const id of [...ids].sort()) { const refs = reqs.get(id)?.refs; if (refs?.length) trazas[id] = [...refs].sort(); }
  return {
    vistas: clone(vistas.sort(porId)),
    elementos: clone([...ids].map(id => M.elementos.get(id)).sort(porId)),
    relaciones: clone([...M.relaciones.values()].filter(r => ids.has(r.de) && ids.has(r.a)).sort(porId)),
    trazas,
  };
}
function fotoPto(M, vistaIds, requisitos) {
  const ps = fotoPresupuestos(M, vistaIds, requisitos);
  if (ps.length && !requisitos) throw new Error(NO_LEIDOS);
  return ps.length ? { presupuestos: ps } : {};
}
/* Cómo estaba el proyecto al cerrar (ver informe en rigor.js): sin bloqueos, con sus avisos y lo que se eximió. */
const fotoListo = ({ perfil, avisos, eximidos }) => {
  const fila = ({ regla, elemento, texto, bloque }) => ({ regla, elemento, texto, bloque });
  return { perfil, avisos: avisos.map(fila), eximidos: eximidos.map(f => ({ ...fila(f), motivo: f.excepcion.motivo, por: f.excepcion.por, fecha: f.excepcion.fecha })) };
};
/* Sin presupuestos o sin estado no se nombran: así las líneas base anteriores conservan su hash. */
const contenido = lb => ({ vistas: lb.vistas, elementos: lb.elementos, relaciones: lb.relaciones, trazas: lb.trazas, ...(lb.notacion ? { notacion: lb.notacion } : {}), ...(lb.presupuestos ? { presupuestos: lb.presupuestos } : {}), ...(lb.listo ? { listo: lb.listo } : {}) });

const ID_VALIDO = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
async function leer(io, P, id) { if (!ID_VALIDO.test(id)) return null; const f = await io.leer(ruta(P, id)); return f ? JSON.parse(f.texto) : null; }

export async function listar(io, P) {
  let fs = []; try { fs = await io.listar(rutaLineasBase(P)); } catch { }
  const out = [];
  for (const f of fs) if (!f.d && f.n.endsWith('.json')) { try { const b = JSON.parse((await io.leer(rutaLineasBase(P) + '/' + f.n)).texto); if (b?.formato === FORMATO_LB) out.push(b); } catch { } }
  return out.sort((a, b) => String(b.cerrada || b.actualizada).localeCompare(String(a.cerrada || a.actualizada)));
}

/* Sin id crea (o regenera la del mismo nombre y día); con id regenera esa propuesta, que debe existir. */
export async function proponer(io, P, M, { id, nombre, descripcion = '', por, reqs, requisitos = null }) {
  const t = ahora(), regenerar = !!id;
  id = id || slug(nombre) + '-' + t.slice(0, 10).replace(/-/g, '');
  const prev = await leer(io, P, id);
  if (regenerar && !prev) throw new Error('No existe esa línea base');
  if (prev?.estado === 'cerrada') throw new Error(MSG_CERRADA);
  const vivas = [...M.vistas.values()].filter(v => v.estado !== 'Retirado').map(v => v.id);
  const lb = { formato: FORMATO_LB, version: 1, id, nombre, descripcion, estado: 'propuesta', creada: prev?.creada || t, actualizada: t, por, ...foto(M, vivas, reqs), ...fotoPto(M, vivas, requisitos) };
  await io.escribir(ruta(P, id), JSON.stringify(lb, null, 1));
  return lb;
}

export async function cerrar(io, P, M, id, { por, comentario = '', reqs, requisitos = null, informe, notacion = null }) {
  const prev = await leer(io, P, id);
  if (!prev) throw new Error('No existe esa línea base');
  if (prev.estado === 'cerrada') throw new Error(MSG_CERRADA);
  const todas = [...M.vistas.values()].filter(v => v.estado !== 'Retirado').sort(porId);
  const aprobadas = todas.filter(v => v.estado === 'Aprobado').map(v => v.id);
  if (!aprobadas.length) throw new Error('No hay vistas aprobadas que congelar');
  if (informe?.estado !== 'LISTO') throw new Error(informe ? `No se puede cerrar la línea base: ${porQueNo(informe)}` : 'Falta comprobar si está lista');
  const { presupuestos: _, ...base } = prev;
  const lb = { ...base, estado: 'cerrada', cerrada: ahora(), cerradaPor: por, comentario, ...foto(M, aprobadas, reqs), ...fotoPto(M, aprobadas, requisitos), listo: fotoListo(informe), ...(notacion ? { notacion } : {}),
    excluidas: todas.filter(v => v.estado !== 'Aprobado').map(v => ({ id: v.id, nombre: v.nombre || '', estado: v.estado })) };
  lb.hash = await sha256(canon(contenido(lb)));
  /* Otro responsable pudo cerrarla mientras tanto: se relee justo antes de escribir. */
  if ((await leer(io, P, id))?.estado === 'cerrada') throw new Error(MSG_CERRADA);
  await io.escribir(ruta(P, id), JSON.stringify(lb, null, 1));
  return lb;
}

export async function verificar(lb) { return !!lb.hash && lb.hash === await sha256(canon(contenido(lb))); }

/* Diferencias entre la línea base y el estado actual de sus mismas vistas. Las posiciones de las cajas no cuentan.
   reqs null = no se han podido leer las trazas: no se comparan (si no, todas parecerían quitadas). requisitos null = lo mismo con los presupuestos. */
export const CAMPOS_ELEMENTO = ['codigo', 'nombre', 'descripcion', 'capaC3', 'estado'];
const CAMPOS_VISTA = ['nombre', 'proposito', 'supuestos', 'elementos'];
const valorVista = (v, k) => k === 'elementos' ? [...(v.elementos || [])].sort() : v[k] ?? '';
const firmaRel = r => `${r.tipo}|${r.de}|${r.a}`;
const nomV = v => ({ id: v.id, nombre: v.nombre || '' });

export function comparar(lb, M, reqs = new Map(), requisitos = null) {
  const vistas = [];
  for (const v of lb.vistas) {
    const a = M.vistas.get(v.id);
    if (!a || a.estado === 'Retirado') { vistas.push({ ...nomV(v), cambio: 'eliminada' }); continue; }
    if (a.estado !== v.estado) vistas.push({ ...nomV(v), cambio: 'estado', de: v.estado, a: a.estado });
    const campos = CAMPOS_VISTA.filter(k => canon(valorVista(v, k)) !== canon(valorVista(a, k)));
    if (campos.length) vistas.push({ ...nomV(v), cambio: 'cambiada', campos });
  }
  const enLb = new Set(lb.vistas.map(v => v.id));
  const nuevasAprobadas = [...M.vistas.values()].filter(v => v.estado === 'Aprobado' && !enLb.has(v.id)).sort(porId).map(nomV);
  const trazasComparadas = reqs !== null;
  const vivas = lb.vistas.map(v => v.id).filter(id => M.vistas.get(id) && M.vistas.get(id).estado !== 'Retirado'), hoy = foto(M, vivas, reqs || new Map());

  const B = new Map(lb.elementos.map(e => [e.id, e])), A = new Map(hoy.elementos.map(e => [e.id, e]));
  const cambiados = [];
  for (const [id, e] of B) {
    const x = A.get(id); if (!x) continue;
    const claves = [...new Set([...Object.keys(e.atributos || {}), ...Object.keys(x.atributos || {})])].sort();
    const campos = [...CAMPOS_ELEMENTO.filter(k => (e[k] ?? '') !== (x[k] ?? '')),
      ...claves.filter(k => canon(e.atributos?.[k] ?? '') !== canon(x.atributos?.[k] ?? '')).map(k => 'atributos.' + k)];
    if (campos.length) cambiados.push({ id, nombre: x.nombre || '', campos });
  }
  const elementos = { anadidos: hoy.elementos.filter(e => !B.has(e.id)), quitados: lb.elementos.filter(e => !A.has(e.id)), cambiados };

  const RB = new Set(lb.relaciones.map(r => r.id + '|' + firmaRel(r))), RA = new Set(hoy.relaciones.map(r => r.id + '|' + firmaRel(r)));
  const relaciones = { anadidas: hoy.relaciones.filter(r => !RB.has(r.id + '|' + firmaRel(r))), quitadas: lb.relaciones.filter(r => !RA.has(r.id + '|' + firmaRel(r))) };

  const trazas = [];
  if (trazasComparadas) for (const id of [...new Set([...Object.keys(lb.trazas || {}), ...Object.keys(hoy.trazas)])].sort()) {
    const b = new Set(lb.trazas?.[id] || []), a = new Set(hoy.trazas[id] || []);
    const anadidas = [...a].filter(x => !b.has(x)), quitadas = [...b].filter(x => !a.has(x));
    if (anadidas.length || quitadas.length) trazas.push({ id, anadidas, quitadas });
  }
  const presupuestos = { anadidos: [], quitados: [], cambiados: [] };
  if (requisitos) {
    const antes = new Map((lb.presupuestos || []).map(f => [f.id, f])), ahoraP = new Map(fotoPresupuestos(M, vivas, requisitos).map(f => [f.id, f])), n = x => x === null ? '—' : cifra(x);
    presupuestos.anadidos = [...ahoraP.values()].filter(f => !antes.has(f.id)); presupuestos.quitados = [...antes.values()].filter(f => !ahoraP.has(f.id));
    for (const [id, a] of antes) {
      const b = ahoraP.get(id); if (!b) continue;
      const la = textoLimite(a.limite), lh = textoLimite(b.limite), u = b.limite.unidad ? ' ' + b.limite.unidad : '';
      const campos = [la !== lh && `límite ${la} → ${lh}`, a.total !== b.total && `previsto ${n(a.total)} → ${n(b.total)}${u}`, a.estado !== b.estado && `estado ${a.estado} → ${b.estado}`].filter(Boolean);
      if (campos.length) presupuestos.cambiados.push({ id, nombre: b.nombre, campos });
    }
  }
  const iguales = !presupuestos.anadidos.length && !presupuestos.quitados.length && !presupuestos.cambiados.length && !vistas.length && !nuevasAprobadas.length && !elementos.anadidos.length && !elementos.quitados.length && !cambiados.length
    && !relaciones.anadidas.length && !relaciones.quitadas.length && !trazas.length;
  return { vistas, nuevasAprobadas, elementos, relaciones, trazas, trazasComparadas, presupuestos, presupuestosComparados: !!requisitos || !(lb.presupuestos || M.presupuestos?.size), iguales };
}

/* Modelo M (Maps) con el contenido congelado, para dibujarlo en solo lectura. */
export const modeloDe = lb => ({
  elementos: new Map(clone(lb.elementos).map(e => [e.id, e])),
  relaciones: new Map(clone(lb.relaciones).map(r => [r.id, r])),
  vistas: new Map(clone(lb.vistas).map(v => [v.id, v])),
  fotos: clone(lb.presupuestos || []),
});
