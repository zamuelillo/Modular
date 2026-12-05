/* =====================================================================
   Fusión a tres bandas común (modo «copia» del motor documento): base = última versión común, local = la de este
   equipo, remota = la publicada. Es la de la PBS (vxMerge) sin nada propio de la PBS.
   Por cada valor: si la local no cambió, gana la remota; si la remota no cambió (o las dos coinciden), gana la local;
   si cambiaron las dos de forma distinta, conflicto y gana la remota (lo publicado no se pisa).
   Claves de primer nivel: con regla, por elementos (reglas[k] = { aMapa(v) → Map, deMapa(fusionado, remota, local) → v,
   nombre(clave) → texto }); un objeto, por sus claves; lo demás, entero.
   ===================================================================== */
const J = o => JSON.stringify(o === undefined ? null : o);

export function fusionar3(base, local, remota, reglas = {}) {
  const conflicts = [];
  const elegir = (bv, lv, rv, what) => {
    const sb = J(bv), sl = J(lv), sr = J(rv);
    if (sl === sb) return rv; if (sr === sb || sl === sr) return lv;
    conflicts.push({ what, local: lv }); return rv;
  };
  const porClave = (bm, lm, rm, nombre) => {
    const out = new Map();
    for (const k of new Set([...rm.keys(), ...lm.keys(), ...bm.keys()])) { const v = elegir(bm.get(k), lm.get(k), rm.get(k), nombre(k)); if (v !== undefined && v !== null) out.set(k, v); }
    return out;
  };
  const b = base || {}, l = local || {}, r = remota || {}, out = {};
  for (const k of new Set([...Object.keys(r), ...Object.keys(l), ...Object.keys(b)])) {
    const bv = b[k], lv = l[k], rv = r[k], regla = reglas[k];
    if (regla) {
      const lm = regla.aMapa(lv), rm = regla.aMapa(rv);
      out[k] = regla.deMapa(porClave(regla.aMapa(bv), lm, rm, regla.nombre), rm, lm);
    } else if ([bv, lv, rv].every(v => v === undefined || (v && typeof v === 'object' && !Array.isArray(v)))) {
      const m = x => new Map(Object.entries(x || {}));
      const o = Object.fromEntries(porClave(m(bv), m(lv), m(rv), s => k + ' · ' + s));
      if (Object.keys(o).length || lv !== undefined || rv !== undefined) out[k] = o;
    } else { const v = elegir(bv, lv, rv, k); if (v !== undefined) out[k] = v; }
  }
  return { out, conflicts };
}
