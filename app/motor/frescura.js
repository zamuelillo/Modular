/* =====================================================================
   Fecha de los datos de cada módulo (lo que leen el Cuadro de mando, el panel de trazas y Conexiones)
   ---------------------------------------------------------------------
   La fecha de un módulo es la de lo que publica: «generado» de su resumen público (se renueva solo cuando cambia el
   contenido) o, si el módulo tiene el gancho fechaDatos(io, P), la que da él (Requisitos y Roadmap: «actualizado» de
   su documento oficial). Con más de UMBRAL_DIAS días se avisa en ámbar. Sin dependencias del DOM.
   ===================================================================== */
import * as MOD from './modulos.js';

export const UMBRAL_DIAS = 3;
const DIA = 864e5;

export const fechaDe = d => (d && (d.generado || d.actualizado)) || null;
const valida = iso => !!iso && !Number.isNaN(Date.parse(iso));
export const diasDesde = (iso, ahora = Date.now()) => valida(iso) ? Math.floor((ahora - Date.parse(iso)) / DIA) : null;
export const antiguo = (iso, ahora = Date.now(), dias = UMBRAL_DIAS) => valida(iso) && ahora - Date.parse(iso) > dias * DIA;
const dos = n => String(n).padStart(2, '0');
/* «datos del dd/mm hh:mm» en hora local. */
export function textoFecha(iso) {
  if (!valida(iso)) return 'sin fecha';
  const d = new Date(iso);
  return `datos del ${dos(d.getDate())}/${dos(d.getMonth() + 1)} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
/* Explicación para el aviso en ámbar. */
export const textoAntiguo = (iso, ahora = Date.now()) => `Datos de hace ${diasDesde(iso, ahora)} días: el módulo no ha publicado cambios desde entonces (se publican al abrirlo con permiso de edición)`;

async function leerJSON(io, f) { try { const l = await io.leer(f); return l ? JSON.parse(l.texto) : null; } catch { return null; } }

/* { modulo: iso | null } de los módulos que publican datos (los que tienen resumen o el gancho fechaDatos). */
export async function fechasModulos(io, P) {
  const propias = await MOD.llamar('fechaDatos', io, P), out = {}, raiz = String(P).replace(/[\\/]+$/, '');
  for (const m of MOD.modulos()) {
    if (m.id in propias) out[m.id] = propias[m.id] || null;
    else if (m.resumen) out[m.id] = fechaDe(await leerJSON(io, `${raiz}/${m.resumen}`));
  }
  return out;
}

/* Lista para pintar: [{ modulo, nombre, fecha, texto, antiguo, dias }] en el orden de «ids». */
export function lineaFechas(fechas, ids, ahora = Date.now()) {
  return ids.filter(id => id in fechas).map(id => { const f = fechas[id];
    return { modulo: id, nombre: MOD.nombre(id), fecha: f, texto: textoFecha(f), antiguo: antiguo(f, ahora), dias: diasDesde(f, ahora) }; });
}
