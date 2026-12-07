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
}
