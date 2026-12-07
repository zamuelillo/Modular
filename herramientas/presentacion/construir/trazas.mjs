/* Trazas del proyecto de presentación. Requisito↔V&V con la forma de las asignaciones de V&V (ensayo|requisito);
   el resto, trazas genéricas con la versión de cada requisito al enlazar (las del requisito estrella quedan «por
   revisar» tras su cambio). */
import * as PR from '../../../app/motor/proyecto.js';
import { crearEnlace, crearTraza } from '../../../app/motor/enlaces.js';
import { irA, dia } from '../reloj.mjs';

export async function construir(io, P, H, ctx) {
  const ana = PR.DEMO_USUARIOS[0], quien = { por: ana.nombre, cuenta: ana.cuenta };
  const rev = id => 'rev ' + (id === H.cambio.requisito ? ctx.requisitos[id].rev - 1 : ctx.requisitos[id].rev);
  irA(dia(H.fechaRef, -88));
  for (const a of H.vv) for (const id of a.requisitos)
    await crearEnlace(io, P, { ensayo: a.id, requisito: ctx.requisitos[id].uid, requisitoId: id, plan: null, de: 'vv:' + a.id, a: 'req:' + id, ...quien, perfil: 'vv', motivo: 'Asignación del plan de verificación' });
  irA(dia(H.fechaRef, -86));
  for (const n of H.pbs) for (const id of n.requisitos)
    await crearTraza(io, P, { de: 'plan:' + n.id, a: 'req:' + id, ...quien, perfil: 'planificacion', motivo: 'Asignación del requisito al nodo de la PBS', versiones: { ['req:' + id]: rev(id) } });
  await trazasCalificacion(io, P, H, ctx);
  await trazasRoadmap(io, P, H, ctx);
}

/* Calificación: cada requisito normativo con la actividad de V&V que aporta su evidencia, y cada elemento publicado
   (las ramas no se publican) con su nodo de la PBS. */
export async function trazasCalificacion(io, P, H, ctx) {
  if (!ctx.cal) return;
  const ana = PR.DEMO_USUARIOS[0], quien = { por: ana.nombre, cuenta: ana.cuenta }, pg = ctx.cal.programa;
  irA(dia(H.fechaRef, -60));
  for (const [k, q] of H.calificacion.requisitos.entries())
    await crearTraza(io, P, { de: `cal:${pg}/${ctx.cal.items[k]}`, a: 'vv:' + q.actividad, ...quien, perfil: 'calificacion', motivo: 'Evidencia de cumplimiento' });
  for (const e of H.calificacion.elementos) if (e.tipo !== 'rama')
    await crearTraza(io, P, { de: `cal:${pg}/el/${e.id}`, a: 'plan:' + e.nodoPbs, ...quien, perfil: 'calificacion', motivo: 'Elemento del árbol de producto en la PBS' });
}

/* Roadmap: cada capacidad con los requisitos que la definen (las de la lista de sueltos previstos quedan sin ellos). */
export async function trazasRoadmap(io, P, H, ctx) {
  if (!ctx.road) return;
  const ana = PR.DEMO_USUARIOS[0], quien = { por: ana.nombre, cuenta: ana.cuenta };
  irA(dia(H.fechaRef, -140));
  for (const c of H.roadmap.capacidades) for (const id of c.requisitos)
    await crearTraza(io, P, { de: ctx.road.capacidades[c.id], a: 'req:' + id, ...quien, perfil: 'roadmap', motivo: 'Requisito que define la capacidad', versiones: { ['req:' + id]: 'rev ' + (id === H.cambio.requisito ? ctx.requisitos[id].rev - 1 : ctx.requisitos[id].rev) } });
}
