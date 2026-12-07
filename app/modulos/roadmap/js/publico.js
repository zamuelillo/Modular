/* API pública de Roadmap para los demás módulos (y para su propia página).
   roadmap/roadmap.json: documento único con bloqueo y revisión ({ formato, revision, escenario, registro, guardado }):
   el escenario de SinerMap (familias, nodos, dependencias, infraestructuras, decisiones, rutas, capacidades, efectos, incrementos).
   Los demás módulos solo leen. Sin dependencias del DOM. */
import { carpetaDatos } from '../../../motor/modulos.js';
import { escribirDirecto } from '../../../motor/almacen/directo.js';

export const FORMATO = 'vertice-roadmap';
const F = 'roadmap.json', L = F + '.lock';
const dir = P => carpetaDatos(P, 'roadmap');
export const documentoVacio = () => ({ formato: FORMATO, version: 1, revision: 0, escenario: null, registro: [], iteracion: { decisiones: [], revisado: {}, movimientos: [] } });
/* El documento oficial (null si el proyecto aún no tiene la parte de Roadmap). */
export async function leer(io, P) { const l = await io.leer(dir(P) + '/' + F); if (!l) return null; try { const d = JSON.parse(l.texto); return d.formato === FORMATO ? d : null; } catch { return null; } }
/* Solo Roadmap: cambia el documento con la escritura directa común (bloqueo y publicación condicionada a la revisión). */
export async function guardar(io, P, ident, cambio) {
  const r = await escribirDirecto(io, { carpeta: dir(P), fichero: F, bloqueo: L, ident, copias: 50, mensaje: t => `Roadmap está ocupado por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` }, async (actual, { token, revision }) => {
    const d = actual?.formato === FORMATO ? actual : documentoVacio();
    await cambio(d); d.revision = revision; d.actualizado = new Date().toISOString(); d.publicadoPor = { cuenta: ident.cuenta, sello: token };
    return d;
  });
  return r.doc;
}

/* Vista de Roadmap donde se ve un objeto (para ?ir=road:<id>); null si no está en el escenario. */
export function vistaDeRef(e, id) {
  if (!e || !id) return null;
  const en = k => (e[k] || []).some(x => x.id === id);
  if (en('familias')) return 'cartera';
  if (en('nodos')) return 'sinergias';
  if (en('capacidades')) return 'capacidades';
  if (en('decisiones')) return 'decisiones';
  if (en('infraestructuras') || en('incrementos') || en('ensayos') || (e.ventanas || []).some(v => `${v.infra}/${v.id}` === id) || (e.infraestructuras || []).some(i => id.startsWith(i.id + '/'))) return 'iteraciones';
  return null;
}
