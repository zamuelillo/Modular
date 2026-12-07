/* Ficha y registro de usuarios del proyecto de presentación: los usuarios y roles de la demo, con el nombre de ATALAYA-200. */
import * as PR from '../../../app/motor/proyecto.js';
import { escribirDirecto } from '../../../app/motor/almacen/directo.js';
import { irA, dia } from '../reloj.mjs';

export async function construir(io, P, H) {
  const ana = PR.DEMO_USUARIOS[0];
  irA(dia(H.fechaRef, -185));
  await PR.crearRegistroDemo(io, P);
  await PR.modificarRegistro(io, P, ana, R => { R.proyecto = { ...H.proyecto }; return [{ tipo: 'proyecto', detalle: 'Proyecto de presentación ' + H.proyecto.codigo }]; });
  await PR.cambiarFicha(io, P, ana, { ...H.proyecto, descripcion: 'Proyecto de presentación: el ciclo completo de ingeniería y su seguimiento económico.' }, { creando: true });
  // La fecha de referencia de la historia, para que la grabación compruebe que se graba el mismo día (Costes usa el hoy real)
  await escribirDirecto(io, { carpeta: P, fichero: 'proyecto.json', bloqueo: 'proyecto.json.lock', ident: ana, copias: 20 }, async (f, { revision }) => ({ ...f, presentacion: { fechaRef: H.fechaRef }, revision }));
}
