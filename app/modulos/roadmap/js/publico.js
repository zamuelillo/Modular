/* API pública de Roadmap para los demás módulos (y para su propia página).
   roadmap/roadmap.json: documento único con bloqueo y revisión ({ formato, revision, escenario, registro, guardado }):
   el escenario de SinerMap (familias, nodos, dependencias, infraestructuras, decisiones, rutas, capacidades, efectos, incrementos).
   Los demás módulos solo leen. Sin dependencias del DOM. */
import { carpetaDatos } from '../../../motor/modulos.js';
import { conBloqueo } from '../../../motor/almacen/documento.js';

export const FORMATO = 'vertice-roadmap';
const F = 'roadmap.json', L = F + '.lock';
const dir = P => carpetaDatos(P, 'roadmap');
export const documentoVacio = () => ({ formato: FORMATO, version: 1, revision: 0, escenario: null, registro: [], iteracion: { decisiones: [], revisado: {}, movimientos: [] } });
/* El documento oficial (null si el proyecto aún no tiene la parte de Roadmap). */
export async function leer(io, P) { const l = await io.leer(dir(P) + '/' + F); if (!l) return null; try { const d = JSON.parse(l.texto); return d.formato === FORMATO ? d : null; } catch { return null; } }
/* Solo Roadmap: cambia el documento con bloqueo y publicación condicionada a la revisión. */
export async function guardar(io, P, ident, cambio) {
  return conBloqueo(io, dir(P), L, ident, async token => {
    const actual = await leer(io, P), d = actual ? JSON.parse(JSON.stringify(actual)) : documentoVacio();
    await cambio(d); d.revision = (actual?.revision || 0) + 1; d.actualizado = new Date().toISOString(); d.publicadoPor = { cuenta: ident.cuenta, sello: token };
    await io.publicar(dir(P), F, L, token, actual?.revision ?? 0, JSON.stringify(d, null, 1), 50);
    return d;
  }, { mensaje: t => `Roadmap está ocupado por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` });
}
