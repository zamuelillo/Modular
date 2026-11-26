/* =====================================================================
   Ganchos de V&V para el motor (motor/modulos.js los llama por el manifiesto):
   informar de lo que hay y ajustar su parte del paquete .vertice. V&V crea su parte del proyecto
   la primera vez que se abre (connectFolder). Sin dependencias del DOM.
   ===================================================================== */
import { carpetaDatos } from '../../../motor/modulos.js';

const conDatos = rs => rs.some(r => r.startsWith('vv/vertice/proyectos/'));
export async function info(io, P) {
  let hay = false; try { hay = (await io.listar(carpetaDatos(P, 'vv') + '/vertice/proyectos')).length > 0 || !!(await io.leer(carpetaDatos(P, 'vv') + '/proyecto.json')); } catch { }
  return { hay };
}
/* La copia antigua vv/proyecto.json (Vértice 1.6) solo va si V&V aún no tiene datos en vv/vertice. */
export function filtrarExportacion(rutas) { return conDatos(rutas) ? rutas.filter(r => r !== 'vv/proyecto.json') : rutas; }
/* Al importar una copia antigua se marca, para que V&V la cargue al abrir. */
export function ajustarImportado(ruta, texto, fecha) {
  if (ruta !== 'vv/proyecto.json') return texto;
  const o = JSON.parse(texto); o.importado = fecha; return JSON.stringify(o);
}
export function comprobarPaquete(por, ficheros) {
  const vv = !!por('vv/proyecto.json') || conDatos(ficheros.map(f => f.ruta));
  return { problemas: [], resumen: { vv }, texto: vv ? 'con proyecto de V&V' : 'sin proyecto de V&V' };
}
