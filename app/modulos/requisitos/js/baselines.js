/* =====================================================================
   Baselines de requisitos, en <almacén>/baselines/<id>.json.
   - Propuesta: todos los requisitos activos con su estado; se puede regenerar mientras está abierta.
   - Cerrada: al cerrarla se congelan solo los aprobados, sellados con hash; ya no se modifica.
   Sin dependencias del DOM.
   ===================================================================== */
import * as M from './modelo.js';

export const FORMATO_BL = 'vertice-baseline';
const dirDe = almacen => String(almacen).replace(/[\\/]+$/, '') + '/baselines';
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'baseline';

/* Foto de un requisito: lo que identifica su contenido en la baseline. */
export function foto(d, r) {
  const s = d.sistemas[r.sistema], p = d.requisitos[r.padre];
  return { uid: r.uid, id: r.id, rev: r.rev, estado: r.estado, nivel: r.nivel, sistema: s ? s.codigo : '', padre: p ? p.id : null, titulo: r.titulo, texto: r.texto,
    contenido: Object.fromEntries(M.CAMPOS_CONTENIDO.map(k => [k, r[k] ?? null])),
    planes: M.planesDe(d, r.uid).filter(x => x.estadoVV !== 'Eliminado').map(x => ({ metodo: x.metodo, moc: x.moc, fase: x.fase, estrategia: x.estrategia })) };
}
const activos = d => Object.values(d.requisitos).filter(r => M.ESTADOS_ACTIVOS.includes(r.estado)).sort((a, b) => M.natural(a.id, b.id));

export async function listar(io, almacen) {
  let fs = []; try { fs = await io.listar(dirDe(almacen)); } catch { }
  const out = [];
  for (const f of fs) if (!f.d && f.n.endsWith('.json')) { try { const l = await io.leer(dirDe(almacen) + '/' + f.n); const b = JSON.parse(l.texto); if (b.formato === FORMATO_BL) out.push(b); } catch { } }
  return out.sort((a, b) => String(b.cerrada || b.creada).localeCompare(String(a.cerrada || a.creada)));
}
export const vigente = bs => bs.filter(b => b.estado === 'cerrada').sort((a, b) => String(b.cerrada).localeCompare(String(a.cerrada)))[0] || null;

/* Crea o regenera una propuesta (todos los activos). */
export async function proponer(io, almacen, d, { id, nombre, descripcion = '', por, cuenta, proyecto = null }) {
  const t = M.ahora(); id = id || slug(nombre) + '-' + t.slice(0, 10).replace(/-/g, '');
  const ruta = dirDe(almacen) + '/' + id + '.json', prev = await io.leer(ruta);
  if (prev && JSON.parse(prev.texto).estado === 'cerrada') throw new Error('Esa baseline está cerrada y no se puede modificar');
  const b = { formato: FORMATO_BL, version: 1, id, nombre, descripcion, estado: 'propuesta', creada: prev ? JSON.parse(prev.texto).creada : t, actualizada: t, por, cuenta,
    revisionAlmacen: d.revision, proyecto: proyecto || { codigo: d.proyecto.codigo, nombre: d.proyecto.nombre }, requisitos: activos(d).map(r => foto(d, r)) };
  await io.escribir(ruta, JSON.stringify(b, null, 1)); return b;
}
/* Cierra una propuesta: congela los aprobados de la versión actual, con hash del contenido. */
export async function cerrar(io, almacen, d, id, { por, cuenta, comentario = '' }) {
  const ruta = dirDe(almacen) + '/' + id + '.json', l = await io.leer(ruta); if (!l) throw new Error('No existe la baseline');
  const b = JSON.parse(l.texto); if (b.estado === 'cerrada') throw new Error('La baseline ya está cerrada');
  const reqs = activos(d).filter(r => r.estado === 'Aprobado').map(r => foto(d, r));
  if (!reqs.length) throw new Error('No hay requisitos aprobados que congelar');
  const c = { ...b, estado: 'cerrada', cerrada: M.ahora(), cerradaPor: por, cerradaCuenta: cuenta, comentario, revisionAlmacen: d.revision, requisitos: reqs,
    excluidos: activos(d).filter(r => r.estado !== 'Aprobado').map(r => ({ id: r.id, estado: r.estado })) };
  c.hash = await M.sha256(M.canon(c.requisitos));
  await io.escribir(ruta, JSON.stringify(c, null, 1)); return c;
}
export async function verificar(b) { return !b.hash || b.hash === await M.sha256(M.canon(b.requisitos)); }

/* Diferencias entre la baseline y la versión actual del almacén. */
export function comparar(b, d) {
  const B = new Map(b.requisitos.map(x => [x.uid, x])), A = new Map(activos(d).map(r => [r.uid, r]));
  const nuevos = [], eliminados = [], cambiados = [], estado = [];
  const excl = new Map((b.excluidos || []).map(x => [x.id, x.estado]));   // activos sin aprobar al cerrar: no son nuevos
  for (const [u, r] of A) if (!B.has(u)) { if (!excl.has(r.id)) nuevos.push({ id: r.id, titulo: r.titulo, estado: r.estado }); else if (r.estado !== excl.get(r.id)) estado.push({ id: r.id, de: excl.get(r.id), a: r.estado, fuera: true }); }
  for (const [u, x] of B) {
    const r = A.get(u);
    if (!r) { const y = d.requisitos[u]; eliminados.push({ id: x.id, titulo: x.titulo, estado: y ? y.estado : 'no existe' }); continue; }
    if (r.rev !== x.rev || !M.igual(foto(d, r).contenido, x.contenido)) cambiados.push({ id: r.id, titulo: r.titulo, de: x.rev, a: r.rev, campos: M.CAMPOS_CONTENIDO.filter(k => !M.igual(r[k] ?? null, x.contenido[k])) });
    if (r.estado !== x.estado) estado.push({ id: r.id, de: x.estado, a: r.estado });
  }
  return { nuevos, eliminados, cambiados, estado, iguales: !nuevos.length && !eliminados.length && !cambiados.length && !estado.length };
}
export function csv(b) {
  const q = x => { x = String(x ?? ''); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  return '﻿' + [['baseline', 'estado', 'id', 'rev', 'estado_req', 'nivel', 'sistema', 'padre', 'titulo', 'texto', 'planes_vv'],
    ...b.requisitos.map(r => [b.nombre, b.estado, r.id, r.rev, r.estado, r.nivel, r.sistema, r.padre || '', r.titulo, r.texto, r.planes.map(p => `${p.metodo}/MOC${p.moc}`).join(' ')])].map(r => r.map(q).join(';')).join('\r\n');
}
