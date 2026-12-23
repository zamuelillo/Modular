/* Topes que el Trader asume de Requisitos: los de la aeronave (por vínculo) y los de cada sistema (por traza o por código).
   Vale el último valor aprobado; aquí no se guarda ninguno. Sin dependencias del DOM. */
export const CLAVES = { mtow_g: 'masa', volumenMax_m3: 'volumen', potenciaMax_w: 'potencia', autonomia_min: 'tiempo' };
const DE_SISTEMA = new Set(['masa', 'volumen', 'potencia']);
const sentido = clave => clave === 'autonomia_min' ? '>=' : '<=';

/* El más estricto de una magnitud, o null. */
function estricto(ls, magnitud, dir) {
  const v = ls.filter(l => l.magnitud === magnitud && l.dir === dir).map(l => l.valor);
  return v.length ? (dir === '<=' ? Math.min : Math.max)(...v) : null;
}
/* Requisitos que pueden fijar un límite de la aeronave. valor: el vigente o, si aún no se ha aprobado, el escrito. */
export function candidatos(limites, clave) {
  return [...(limites?.values() || [])].map(r => ({ ref: r.ref, id: r.id, titulo: r.titulo, estado: r.estado, valor: estricto(r.vigente?.limites || r.limites, CLAVES[clave], sentido(clave)) }))
    .filter(c => c.valor != null).sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
}
/* { aeronave: { [clave]: tope }, sistemas: [{ sistema, nodos: [código], topes: { masa, volumen, potencia } }], avisos }, con
   tope = { ref, id, rev, valor, origen }. null si no se ha podido leer Requisitos: entonces no se cambia nada.
   Si un sistema de Requisitos son varios elementos, el tope es del conjunto. */
export function vigentes({ limites, vinculos, enlaces, elementos }) {
  if (!limites) return null;
  const aeronave = {}, avisos = [], tope = (r, valor) => ({ ref: r.ref, id: r.id, rev: r.vigente.rev, valor, origen: r.origen });
  for (const [clave, ref] of Object.entries(vinculos || {})) {
    if (!ref || !CLAVES[clave]) continue;
    const r = limites.get(ref), id = ref.slice(4), v = r?.vigente ? estricto(r.vigente.limites, CLAVES[clave], sentido(clave)) : null;
    if (v != null) aeronave[clave] = tope(r, v);
    else avisos.push({ clave, ref, texto: !r ? `${id} ya no está en Requisitos` : !r.vigente ? `${id} no tiene ningún valor aprobado` : `${id} ya no limita esta magnitud` });
  }
  const usados = new Set(Object.values(vinculos || {})), porUid = new Map(elementos.map(e => [e.uid, e.codigo])), trazados = new Map(), sistemas = new Map();
  for (const e of enlaces || []) {
    if (!e.activo) continue;
    const s = [e.de, e.a].find(x => String(x).startsWith('req:sis/')), c = [e.de, e.a].find(x => String(x).startsWith('cfg:')), cod = c && porUid.get(c.slice(4));
    if (s && cod) trazados.set(s.slice(8), [...new Set([...(trazados.get(s.slice(8)) || []), cod])]);
  }
  const codigos = new Set(porUid.values());
  for (const r of limites.values()) {
    const sis = r.vigente?.sistema; if (!sis || usados.has(r.ref)) continue;
    const nodos = trazados.get(sis) || (codigos.has(sis) ? [sis] : null); if (!nodos) continue;
    for (const l of r.vigente.limites) {
      if (!l.swap || !DE_SISTEMA.has(l.magnitud)) continue;
      if (!sistemas.has(sis)) sistemas.set(sis, { sistema: sis, nodos, topes: {} });
      const t = sistemas.get(sis).topes; if (!t[l.magnitud] || l.valor < t[l.magnitud].valor) t[l.magnitud] = tope(r, l.valor);
    }
  }
  return { aeronave, sistemas: [...sistemas.values()], avisos };
}
