/* =====================================================================
   Ganchos de Requisitos para el motor (motor/modulos.js los llama por el manifiesto):
   crear su parte de un proyecto nuevo, sembrar la demostración, informar de lo que hay
   y comprobar su parte del paquete .vertice. Sin dependencias del DOM.
   ===================================================================== */
import * as M from './modelo.js';
import { Sincronizador, LocalMemoria } from './sync.js';
import { carpetaAlmacen, leerOficial } from './publico.js';
import { carpetaDatos } from '../../../motor/modulos.js';

/* Proyecto nuevo: el almacén de Requisitos (revisión 1). Devuelve los usuarios del almacén para el registro común. */
export async function crear(io, P, ident, { nombre, codigo, nombreUsuario }) {
  const A = carpetaDatos(P, 'requisitos'), s = new Sincronizador({ io, local: new LocalMemoria(), ident, carpeta: A }); s.programar = () => { };
  await s.crearAlmacen({ nombre, codigo, nombreUsuario });
  return semilla(JSON.parse((await io.leer(A + '/requisitos.json')).texto));
}
/* Usuarios del almacén (anterior al registro común) con sus roles, para crear el registro. */
function semilla(d) {
  if (!d) return null;
  return { proyecto: d.proyecto ? { codigo: d.proyecto.codigo, nombre: d.proyecto.nombre } : null,
    usuarios: Object.values(d.usuarios || {}).map(u => ({ cuenta: u.cuenta, nombre: u.nombre || u.cuenta, activo: u.activo !== false, roles: (u.roles || []).filter(r => M.ROLES[r]), alta: u.alta })),
    gestores: Object.values(d.usuarios || {}).filter(u => u.activo !== false && (u.roles || []).includes('admin')).map(u => u.cuenta) };
}
/* Fecha de los datos (Cuadro, trazas, Conexiones): la última publicación del documento oficial. */
export async function fechaDatos(io, P) { return (await leerOficial(io, P).catch(() => null))?.actualizado || null; }
export async function semillaRegistro(io, P) { return semilla(await leerOficial(io, P)); }

/* Qué hay de Requisitos en la carpeta. */
export async function info(io, P) {
  let d = null; try { const l = await io.leer((await carpetaAlmacen(io, P)) + '/requisitos.json'); d = l ? JSON.parse(l.texto) : null; } catch { }
  if (!d || d.formato !== M.FORMATO) return { hay: false };
  return { hay: true, codigo: d.proyecto?.codigo || '', nombre: d.proyecto?.nombre || '', revision: d.revision ?? null };
}
/* Demostración en el navegador: el almacén de ejemplo si falta. */
export async function sembrarDemo(io, P, usuarios) {
  const A = await carpetaAlmacen(io, P);
  if (await io.leer(A + '/requisitos.json')) return false;
  const { sembrarDemo } = await import('./demo.js'); await sembrarDemo(io, A, usuarios.slice(0, 3)); return true;
}
/* Su parte del paquete: el almacén es obligatorio en un proyecto. */
export function comprobarPaquete(por, ficheros) {
  const fr = por('requisitos/requisitos.json') || por('requisitos.json'); let doc = null; try { doc = fr && JSON.parse(fr.texto); } catch { }
  const ok = doc && doc.formato === M.FORMATO;
  return { problemas: ok ? [] : ['Falta el almacén de Requisitos (requisitos.json)'], doc: ok ? doc : null,
    resumen: { requisitos: ok ? Object.values(doc.requisitos || {}).filter(r => r.estado !== 'Eliminado').length : 0, baselines: ficheros.filter(f => f.ruta.startsWith('requisitos/baselines/')).length },
    texto: ok ? `${Object.values(doc.requisitos || {}).filter(r => r.estado !== 'Eliminado').length} requisitos · ${ficheros.filter(f => f.ruta.startsWith('requisitos/baselines/')).length} baselines` : '' };
}

/* Objetos que se pueden enlazar desde otros módulos: los requisitos vigentes (por su ID). */
export async function objetosTrazables(io, P) {
  const d = await leerOficial(io, P).catch(() => null); if (!d) return [];
  /* cuelgaDe (Conexiones): el requisito padre vigente y el sistema; el sistema, de su sistema padre (req:sis/<código>). */
  const sis = u => d.sistemas?.[u] ? 'req:sis/' + d.sistemas[u].codigo : null, vigente = p => p && !['Eliminado', 'Rechazado'].includes(p.estado);
  const reqs = Object.values(d.requisitos || {}).filter(r => r.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id))
    .map(r => ({ ref: 'req:' + r.id, tipo: 'requisito', version: 'rev ' + r.rev, estado: r.estado, titulo: r.titulo || '(sin título)', sub: [r.nivel, r.estado].filter(Boolean).join(' · '),
      cuelgaDe: [vigente(d.requisitos[r.padre]) ? 'req:' + d.requisitos[r.padre].id : null, sis(r.sistema)].filter(Boolean) }));
  const sistemas = Object.values(d.sistemas || {}).filter(s => s.codigo).sort((a, b) => M.natural(a.codigo, b.codigo))
    .map(s => ({ ref: 'req:sis/' + s.codigo, tipo: 'sistema', etiqueta: s.codigo, titulo: s.nombre || s.codigo, sub: 'Sistema', cuelgaDe: [sis(s.padre)].filter(Boolean) }));
  return [...reqs, ...sistemas];
}
