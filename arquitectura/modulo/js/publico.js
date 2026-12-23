/* API pública de Arquitectura (solo lectura para los demás módulos). Sin dependencias del DOM.
   Los demás módulos importan solo este fichero, nunca la carpeta de datos. */
import { carpetaDatos } from '../../../motor/modulos.js';
import { abrirModelo } from './almacen.js';
import { listaAdr } from './decisiones.js';

/* Número de ficheros JSON de una colección (0 si la carpeta aún no existe). */
export async function contar(io, P, coleccion) {
  try { return (await io.listar(carpetaDatos(P, 'arquitectura') + '/vertice/' + coleccion)).filter(e => !e.d && e.n.endsWith('.json')).length; }
  catch { return 0; }
}
export async function resumen(io, P) {
  const [elementos, relaciones, vistas] = await Promise.all(['elementos', 'relaciones', 'vistas'].map(c => contar(io, P, c)));
  return { elementos, relaciones, vistas };
}
/* Modelo completo { elementos, relaciones, vistas } (Map por id), leído una vez y sin sondeo. */
export async function leerModelo(io, P) {
  const A = await abrirModelo(io, P, { sondeoMs: 3600000 });
  try { return A.modelo(); } finally { A.parar(); }
}
/* Capacidades no retiradas, ordenadas por código visible. */
export async function capacidades(io, P) {
  const M = await leerModelo(io, P);
  return [...M.elementos.values()].filter(e => e.tipo === 'capacidad' && e.estado !== 'Retirado')
    .sort((a, b) => String(a.codigo || '').localeCompare(String(b.codigo || ''), 'es', { numeric: true }));
}
const porCodigo = (a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true });
/* Equipos y software no retirados, que Configuración puede traer a su árbol: { ref, codigo, nombre, software, version }. */
export function recursosDe(M) {
  return [...M.elementos.values()].filter(e => ['recurso', 'software'].includes(e.tipo) && e.estado !== 'Retirado')
    .map(e => ({ ref: 'arq:' + e.id, codigo: e.codigo || e.id, nombre: e.nombre || e.id, software: e.tipo === 'software', version: 'r' + (e.rev || 1) })).sort(porCodigo);
}
export async function recursos(io, P) { return recursosDe(await leerModelo(io, P)); }
/* ADR aceptados y sin sustituir, que puede citar el CCB: { id, titulo }. */
export const adrAceptadosDe = M => listaAdr(M, null).filter(f => f.estado === 'Aceptado').map(f => ({ id: f.id, titulo: f.adr.titulo }));
export async function adrAceptados(io, P) { return adrAceptadosDe(await leerModelo(io, P)); }
