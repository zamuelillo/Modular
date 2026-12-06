/* API de Costes (para su propia página y, en lo que se publica, para los demás módulos).
   costes/costes.json: documento único con bloqueo y revisión
     { formato: 'vertice-costes', version: 1, revision, ajustes: { moneda, cierre, cifrado, resumenDireccion },
       tarifas: [Tarifa], partidas: { [idActividad]: [Linea] }, reales: [Real, ver js/reales.js], cierres: [Cierre mensual, ver js/indicadores.js],
       lineasBase: [LineaBase, ver js/lineabase.js], lineaBase: id de la que mide el cuadro (o null) }
   Con ajustes.cifrado, el fichero es un sobre cifrado (js/cifrado.js) con la revisión en claro, y hace falta la frase de
   paso para leerlo y guardarlo. Al activar el cifrado o cambiar la frase se borran las copias anteriores del historial
   (estaban en claro o con la frase anterior).
   Lo único que leen los demás módulos es el resumen agregado (costes/resumen.json, ver js/resumen.js).
   Sin dependencias del DOM. */
import { carpetaDatos } from '../../../motor/modulos.js';
import { conBloqueo } from '../../../motor/almacen/documento.js';
import { cifrar, descifrar, esSobre } from './cifrado.js';
import { FORMATO_RESUMEN } from './resumen.js';

export const FORMATO = 'vertice-costes';
const F = 'costes.json', L = F + '.lock';
const dir = P => carpetaDatos(P, 'costes');
export const rutaDocumento = P => dir(P) + '/' + F;
const error = (code, msg) => Object.assign(new Error(msg), { code });
export const documentoVacio = () => ({ formato: FORMATO, version: 1, revision: 0,
  ajustes: { moneda: 'EUR', cierre: 'mensual', cifrado: false, resumenDireccion: false }, tarifas: [], partidas: {}, reales: [], cierres: [], lineasBase: [], lineaBase: null, compromisos: {} });
const completar = d => { const v = documentoVacio(); return { ...v, ...d, ajustes: { ...v.ajustes, ...(d.ajustes || {}) }, tarifas: d.tarifas || [], partidas: d.partidas || {}, reales: d.reales || [], cierres: d.cierres || [], lineasBase: d.lineasBase || [], lineaBase: d.lineaBase ?? null, compromisos: d.compromisos || {} }; };

// ---------------------------------------------------------------- resumen para los demás módulos (Dirección)
export { FORMATO_RESUMEN };
export const rutaResumen = P => dir(P) + '/resumen.json';
/* El resumen agregado que publica Costes (null si aún no hay). Formato en js/resumen.js. */
export async function leerResumen(io, P) {
  const l = await io.leer(rutaResumen(P)); if (!l) return null;
  try { const d = JSON.parse(l.texto); return d && d.formato === FORMATO_RESUMEN ? d : null; } catch { return null; }
}

async function crudo(io, P) {
  const l = await io.leer(rutaDocumento(P)); if (!l) return null;
  try { const d = JSON.parse(l.texto); return d && (d.formato === FORMATO || esSobre(d)) ? d : null; } catch { return null; }
}
async function abrir(c, frase) {
  if (!c) return null;
  if (!esSobre(c)) return completar(c);
  if (!frase) throw error('frase-necesaria', 'El fichero de costes está cifrado: hace falta la frase de paso');
  const d = JSON.parse(await descifrar(c, frase)); d.revision = c.revision; return completar(d);
}
/* Sin frase: si hay documento, si está cifrado y su revisión. */
export async function estado(io, P) { const c = await crudo(io, P); return { hay: !!c, cifrado: esSobre(c), revision: c?.revision || 0 }; }
/* El documento (null si aún no hay). Cifrado: sin frase, error 'frase-necesaria'; frase mala, 'frase-incorrecta'. */
export async function leer(io, P, { frase } = {}) { return abrir(await crudo(io, P), frase); }

async function borrarHistorial(io, P) {
  const h = dir(P) + '/historial', ls = async d => { try { return await io.listar(d); } catch { return []; } };
  for (const e of await ls(h)) if (!e.d && e.n.startsWith('costes-')) await io.borrar(h + '/' + e.n).catch(() => { });
  for (const e of await ls(h + '/diario')) if (!e.d && e.n.startsWith('costes-')) await io.borrar(h + '/diario/' + e.n).catch(() => { });
}
/* Cambia el documento con bloqueo: relee el oficial, aplica cambio(d) y publica la revisión siguiente.
   frase: la actual (si está cifrado); fraseNueva: al activar el cifrado o cambiar la frase. Sin la frase necesaria,
   error 'falta-frase' sin escribir nada. */
export async function guardar(io, P, ident, cambio, { frase, fraseNueva } = {}) {
  return conBloqueo(io, dir(P), L, ident, async token => {
    const c = await crudo(io, P), estabaCifrado = esSobre(c);
    if (estabaCifrado && !frase) throw error('falta-frase', 'Hace falta la frase de paso para guardar');
    const actual = await abrir(c, frase), d = actual ? JSON.parse(JSON.stringify(actual)) : documentoVacio();
    await cambio(d);
    const rev = (c?.revision || 0) + 1, meta = { revision: rev, actualizado: new Date().toISOString(), publicadoPor: { cuenta: ident.cuenta, sello: token } };
    let texto, purgar = false;
    if (d.ajustes?.cifrado) {
      const k = fraseNueva || frase; if (!k) throw error('falta-frase', 'Para cifrar el fichero hace falta una frase de paso');
      purgar = !estabaCifrado || !!fraseNueva;
      const { revision, ...plano } = d;
      texto = JSON.stringify({ ...(await cifrar(JSON.stringify(plano), k)), ...meta });   // revisión y autor, en claro
    } else texto = JSON.stringify({ ...d, ...meta }, null, 1);
    await io.publicar(dir(P), F, L, token, c?.revision ?? 0, texto, purgar ? 0 : 50);
    if (purgar) await borrarHistorial(io, P);
    return completar({ ...d, ...meta });
  }, { mensaje: t => `Costes está ocupado por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` });
}
