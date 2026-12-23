/* Vértice · Arquitectura — matriz de trazabilidad (sin DOM): una fila por servicio o recurso, con su cadena hacia
   las actividades (L4) y capacidades (C1) y los requisitos trazados al propio elemento. */
import { TIPOS } from './catalogo.js';
import { cadena } from './modelo.js';

export const COLUMNAS = ['Elemento', 'Tipo', 'Capa C3', 'Actividad (L4)', 'Capacidad (C1)', 'Requisitos'];
const orden = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

/* reqs: Map<id, { refs }> de requisitosPorElemento. Excluye los retirados; ordena por código. */
export function filasMatriz(M, reqs) {
  return [...M.elementos.values()]
    .filter(e => e.estado !== 'Retirado' && (e.tipo === 'servicio' || TIPOS[e.tipo]?.fila === 'P'))
    .sort((a, b) => orden.compare(a.codigo || '', b.codigo || '') || orden.compare(a.id, b.id))
    .map(e => {
      const arriba = cadena(M, e.id).arriba.filter(x => x.estado !== 'Retirado');
      return { elemento: e, capaC3: e.capaC3 || '', actividades: arriba.filter(x => x.tipo === 'actividad'),
        capacidades: arriba.filter(x => x.tipo === 'capacidad'), requisitos: [...(reqs?.get(e.id)?.refs || [])] };
    });
}

const nom = e => `${e.codigo ? e.codigo + ' · ' : ''}${e.nombre || e.id}`;
/* Celdas de texto de una fila, en el orden de COLUMNAS; '' = vacía. */
export const celdasDeFila = f => [nom(f.elemento), TIPOS[f.elemento.tipo]?.nombre || f.elemento.tipo, f.capaC3,
  f.actividades.map(nom).join('; '), f.capacidades.map(nom).join('; '), f.requisitos.map(r => r.replace(/^req:/, '')).join('; ')];
