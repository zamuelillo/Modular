/* Reloj fijo para generar el proyecto de presentación: con la misma fecha de referencia, las mismas marcas de tiempo
   e ids aleatorios (Date.now, new Date() sin argumentos, Math.random y crypto.getRandomValues). Arranca a las 09:00 UTC y avanza 1 s por
   lectura. Devuelve la función que deja el reloj real. */
let mover = null;
export function fijarReloj(fechaRef, { semilla = 1 } = {}) {
  const RealDate = Date, realRandom = Math.random;
  const base = f => { const x = RealDate.parse(f + 'T09:00:00Z'); if (Number.isNaN(x)) throw new Error('Fecha no válida: ' + f); return x; };
  let t = base(fechaRef);
  const ahora = () => (t += 1000);
  mover = f => { t = base(f); };
  let s = semilla >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  class FalsaDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(ahora()); }
    static now() { return ahora(); }
  }
  globalThis.Date = FalsaDate;
  // Los ids del motor (motor/util.js) salen de crypto.getRandomValues: con la misma semilla
  const realGRV = crypto.getRandomValues;
  crypto.getRandomValues = a => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); return a; };
  return () => { globalThis.Date = RealDate; Math.random = realRandom; crypto.getRandomValues = realGRV; mover = null; };
}
/* Lleva el reloj fijo a las 09:00 de un día (para fechar cada paso de la historia). */
export function irA(fecha) { if (!mover) throw new Error('El reloj no está fijado'); mover(fecha); }
/* AAAA-MM-DD desplazada n días naturales. */
export function dia(fechaRef, n) { const d = new Date(fechaRef + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
