/* API pública de Cuadro de mando para los demás módulos (y para su propia página).
   cuadro/cuadro.json: documento único con bloqueo y revisión ({ formato, revision, elementos: [{ id, titulo, por, ts }] }).
   Los demás módulos solo leen. Sin dependencias del DOM. */
import { carpetaDatos } from '../../../motor/modulos.js';
import { conBloqueo } from '../../../motor/almacen/documento.js';

export const FORMATO = 'vertice-cuadro';
const F = 'cuadro.json', L = F + '.lock';
const dir = P => carpetaDatos(P, 'cuadro');
export const documentoVacio = () => ({ formato: FORMATO, version: 1, revision: 0, elementos: [] });
/* El documento oficial (null si el proyecto aún no tiene la parte de Cuadro de mando). */
export async function leer(io, P) { const l = await io.leer(dir(P) + '/' + F); if (!l) return null; try { const d = JSON.parse(l.texto); return d.formato === FORMATO ? d : null; } catch { return null; } }
/* Solo Cuadro de mando: cambia el documento con bloqueo y publicación condicionada a la revisión. */
export async function guardar(io, P, ident, cambio) {
  return conBloqueo(io, dir(P), L, ident, async token => {
    const actual = await leer(io, P), d = actual ? JSON.parse(JSON.stringify(actual)) : documentoVacio();
    await cambio(d); d.revision = (actual?.revision || 0) + 1; d.actualizado = new Date().toISOString(); d.publicadoPor = { cuenta: ident.cuenta, sello: token };
    await io.publicar(dir(P), F, L, token, actual?.revision ?? 0, JSON.stringify(d, null, 1), 50);
    return d;
  }, { mensaje: t => `Cuadro de mando está ocupado por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` });
}
