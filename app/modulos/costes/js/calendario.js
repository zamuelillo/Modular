/* Calendario laboral de Costes: el mismo que publica Planificación en su resumen ({ noLaborables, laborables }):
   lunes a viernes salvo los no laborables, más los laborables extra. Sin dependencias del DOM. */
const DIA = 864e5;
const t = f => Date.parse(f + 'T00:00:00Z');
export const iso = ms => new Date(ms).toISOString().slice(0, 10);

/* Día laborable (aaaa-mm-dd) según el calendario. */
export function laborableEn(cal) {
  const off = new Set(cal?.noLaborables || []), on = new Set(cal?.laborables || []);
  return f => on.has(f) || (!off.has(f) && ![0, 6].includes(new Date(t(f)).getUTCDay()));
}
export const LABORABLE = laborableEn();
/* Días hábiles de trabajo de una actividad { inicio, fin, tramos? } (con tramos, solo los de tramo), ordenados. */
export function diasDe(a, lab = LABORABLE) {
  const out = new Set();
  for (const [s, e] of a.tramos?.length ? a.tramos : [[a.inicio, a.fin]]) {
    if (!s || !e) continue;
    for (let d = t(s), f = t(e); d <= f; d += DIA) { const x = iso(d); if (lab(x)) out.add(x); }
  }
  return [...out].sort();
}
/* ¿aaaa-mm-dd y existe? */
export const fechaValida = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && !Number.isNaN(t(f)) && iso(t(f)) === f;
/* El primer día laborable desde f (incluido); null si no hay ninguno en un año. */
export function laborableDesde(f, lab = LABORABLE) {
  let d = t(f);
  for (let k = 0; k < 366; k++, d += DIA) if (lab(iso(d))) return iso(d);
  return null;
}
