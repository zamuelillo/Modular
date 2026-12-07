/* Reloj fijo para generar el proyecto de presentación: con la misma fecha de referencia, las mismas marcas de tiempo
   e ids aleatorios (Date.now, new Date() sin argumentos y Math.random). Arranca a las 09:00 UTC y avanza 1 s por
   lectura. Devuelve la función que deja el reloj real. */
export function fijarReloj(fechaRef, { semilla = 1 } = {}) {
  const RealDate = Date, realRandom = Math.random;
  let t = RealDate.parse(fechaRef + 'T09:00:00Z'); if (Number.isNaN(t)) throw new Error('Fecha de referencia no válida: ' + fechaRef);
  const ahora = () => (t += 1000);
  let s = semilla >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  class FalsaDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(ahora()); }
    static now() { return ahora(); }
  }
  globalThis.Date = FalsaDate;
  return () => { globalThis.Date = RealDate; Math.random = realRandom; };
}
/* AAAA-MM-DD desplazada n días naturales. */
export function dia(fechaRef, n) { const d = new Date(fechaRef + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
