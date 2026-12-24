/* Ganchos de Arquitectura para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM.
   La colección se crea al guardar el primer elemento: no hace falta preparar nada al crear el proyecto. */
import { resumen } from './publico.js';
import { guardarAjustes } from './ajustes.js';
import { abrirModelo } from './almacen.js';
import { objetosDeModelo } from './trazas.js';

/* Proyecto nuevo: guarda la notación que se eligió al crearlo (modulo.json, opcionesCrear). */
export async function crear(io, P, ident, datos) {
  const notacion = datos?.opciones?.arquitectura?.notacion;
  return notacion ? guardarAjustes(io, P, { notacion }, { por: ident.cuenta }) : null;
}
export async function info(io, P) { const r = await resumen(io, P); return { hay: r.elementos + r.vistas > 0, ...r }; }
export async function sembrarDemo(io, P, usuarios) { return (await import('./demo.js')).sembrarDemo(io, P, usuarios); }
export function comprobarPaquete(por, ficheros = []) {
  const n = ficheros.filter(f => f.ruta.startsWith('arquitectura/vertice/') && f.ruta.endsWith('.json')).length;
  return { problemas: [], texto: n ? `${n} ficheros de Arquitectura` : '' };
}

/* Objetos que se pueden enlazar desde otros módulos: capacidades, servicios, nodos, actividades y recursos (por su id estable). */
export async function objetosTrazables(io, P) {
  const A = await abrirModelo(io, P, { sondeoMs: 3600000 }).catch(() => null); if (!A) return [];
  try { return objetosDeModelo(A.modelo()); } finally { A.parar(); }
}
