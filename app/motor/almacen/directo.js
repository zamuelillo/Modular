/* =====================================================================
   Escritura directa común (modo «directo» del motor documento): bloqueo → leer → comprobar la base → escribir.
   La usan el almacén directo (Roadmap), la ficha, el registro de usuarios, los proveedores y Calificación.
   No cambia ficheros: cada llamador decide sus campos (autor, sello…) y el motor solo pone la mecánica.

   escribirDirecto(io, opciones, fn) → { escrito, doc, m }
     version 'revision': el documento lleva `revision`; fn(actual, { token, revision }) devuelve el nuevo con
        revision = actual.revision + 1 (o undefined para no escribir); se publica condicionado a la revisión.
     version 'mtime': sin revisión (Calificación); se compara la fecha de modificación y se escribe con io.escribir.
     base: la versión sobre la que se editó (revisión o fecha). Si otro guardó entre medias → ConflictoDatos y no se
        escribe. Sin base, fn se aplica sobre lo actual (cambios que son una suma).
   ===================================================================== */
import { conBloqueo } from './documento.js';

export class ConflictoDatos extends Error {
  constructor(mensaje, { actual = null, fichero = '' } = {}) { super(mensaje); this.name = 'ConflictoDatos'; this.conflicto = true; this.actual = actual; this.fichero = fichero; }
}

const clonar = o => o == null ? o : JSON.parse(JSON.stringify(o));
/* Por revisión, un fichero ilegible no se puede continuar (no se sabe su revisión). Por fecha (Calificación) se escribe
   encima, como hasta ahora: la comprobación es la fecha, no el contenido. */
function analizar(l, ruta, version) {
  if (!l) return null;
  try { return JSON.parse(l.texto); } catch { if (version === 'mtime') return null; throw Object.assign(new Error(`${ruta}: el fichero no se puede leer (¿a medio sincronizar?)`), { ilegible: true }); }
}

export async function escribirDirecto(io, { carpeta, fichero, bloqueo = fichero + '.lock', ident, base = null, version = 'revision', copias = 50, sangria = 1, mensaje, mensajeConflicto } = {}, fn) {
  const dir = String(carpeta).replace(/[\\/]+$/, ''), ruta = dir + '/' + fichero;
  return conBloqueo(io, dir, bloqueo, ident, async token => {
    const l = await io.leer(ruta), actual = analizar(l, ruta, version);
    const otro = version === 'mtime' ? base != null && !!l && l.m !== base : base != null && base !== (actual?.revision || 0);
    if (otro) throw new ConflictoDatos(mensajeConflicto || `Otro usuario ha cambiado ${fichero} mientras tanto`, { actual, fichero });
    const revision = (actual?.revision || 0) + 1;
    const doc = await fn(clonar(actual), { token, revision });
    if (doc === undefined) return { escrito: false, doc: actual, m: l ? l.m : null };
    const texto = JSON.stringify(doc, null, sangria);
    if (version === 'mtime') {
      await io.escribir(ruta, texto);
      const n = await io.leer(ruta); return { escrito: true, doc, m: n ? n.m : Date.now() };
    }
    if (doc.revision !== revision) throw new Error(`${fichero}: el documento nuevo debe llevar la revisión ${revision}`);
    const pub = await io.publicar(dir, fichero, bloqueo, token, actual?.revision ?? 0, texto, copias);
    return { escrito: true, doc, m: pub?.m ?? null };
  }, mensaje ? { mensaje } : {});
}
