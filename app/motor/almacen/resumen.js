/* =====================================================================
   Almacén del motor · resumen publicado de un módulo (<carpeta del módulo>/resumen.json)
   Cada módulo publica un resumen para los demás. Se escribe solo si cambia el contenido (sin contar «generado»),
   así «generado» es la fecha del último cambio de verdad. Un fichero ausente, ilegible o a medio sincronizar se
   sobrescribe. Sin dependencias del DOM.
   ===================================================================== */
export async function publicarResumen(io, ruta, r) {
  const t = JSON.stringify(r);
  try {
    const l = await io.leer(ruta);
    if (l) { const { generado, ...resto } = JSON.parse(l.texto); if (JSON.stringify(resto) === t) return false; }
  } catch { /* ilegible: se reescribe */ }
  await io.escribir(ruta, JSON.stringify({ ...r, generado: new Date().toISOString() }, null, 1));
  return true;
}
