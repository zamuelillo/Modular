/* Conversión de unidades entre módulos: el único sitio que convierte. Base: g, m³, W, Wh y min. Sin dependencias del DOM. */
const BASE = { masa: 'g', volumen: 'm³', potencia: 'W', energia: 'Wh', tiempo: 'min' };
const TABLA = new Map(Object.entries({
  'µg': ['masa', 1e-6], mg: ['masa', 1e-3], g: ['masa', 1], kg: ['masa', 1e3], t: ['masa', 1e6],
  'mm³': ['volumen', 1e-9], 'cm³': ['volumen', 1e-6], 'dm³': ['volumen', 1e-3], 'm³': ['volumen', 1], ml: ['volumen', 1e-6], cl: ['volumen', 1e-5], l: ['volumen', 1e-3],
  mW: ['potencia', 1e-3], W: ['potencia', 1], kW: ['potencia', 1e3], MW: ['potencia', 1e6],
  mWh: ['energia', 1e-3], Wh: ['energia', 1], kWh: ['energia', 1e3], MWh: ['energia', 1e6],
  ms: ['tiempo', 1 / 6e4], s: ['tiempo', 1 / 60], min: ['tiempo', 1], h: ['tiempo', 60]
}));
/* En W y Wh las mayúsculas distinguen mili de mega; en las demás da igual cómo se escriban. */
const clave = u => {
  const x = String(u ?? '').trim().replace('μ', 'µ').replace(/m3$/i, 'm³'), w = /^([mMkK]?)w(h?)$/i.exec(x);
  return w ? (w[1] === 'K' ? 'k' : w[1]) + 'W' + (w[2] ? 'h' : '') : x.toLowerCase();
};
const limpio = x => Number(x.toPrecision(12));   // sin restos de coma flotante

/* { magnitud, valor, unidad } en la unidad base, o null si no conoce la unidad o el valor no es un número. */
export function aBase(valor, unidad) {
  const f = TABLA.get(clave(unidad)); if (!f || !Number.isFinite(valor)) return null;
  return { magnitud: f[0], valor: limpio(valor * f[1]), unidad: BASE[f[0]] };
}
export function deBase(valor, unidad) { const f = TABLA.get(clave(unidad)); return f ? limpio(valor / f[1]) : NaN; }
