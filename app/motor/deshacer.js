/* =====================================================================
   Deshacer y rehacer (común a todos los módulos)
   ---------------------------------------------------------------------
   Un paso es un guardado del usuario: los elementos que cambió, cómo
   estaban y cómo quedaron ({ clave, antes, despues }; undefined = no
   existía). Se guardan los 3 últimos, solo en memoria.
   El módulo aporta aplicar(cambios, sentido): lee lo actual, comprueba
   con comprobar() que nadie lo ha cambiado después y escribe por su
   camino normal; si algo cambió lanza ErrorCambiado y no escribe nada.
   ===================================================================== */

const canon = v => v === undefined ? '\u0000' : JSON.stringify(ordenar(v));
function ordenar(v) {
  if (Array.isArray(v)) return v.map(ordenar);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenar(v[k])]));
  return v;
}
export const iguales = (a, b) => canon(a) === canon(b);

/* Elementos que difieren entre dos fotos (Map clave → valor). */
export function diferencias(antes, despues) {
  const out = [], claves = [...new Set([...antes.keys(), ...despues.keys()])];
  for (const clave of claves) { const a = antes.get(clave), b = despues.get(clave); if (!iguales(a, b)) out.push({ clave, antes: a, despues: b }); }
  return out;
}

/* Claves que ya no están como las dejó el paso: al deshacer deben estar como «después»; al rehacer, como «antes». */
export function comprobar(actual, cambios, sentido) {
  const esperado = c => sentido === 'rehacer' ? c.antes : c.despues;
  return cambios.filter(c => !iguales(actual.get(c.clave), esperado(c))).map(c => c.clave);
}

export class ErrorCambiado extends Error {
  constructor(quien = '') { super('esos datos han cambiado después' + (quien ? ` (${quien})` : '')); this.name = 'ErrorCambiado'; this.quien = quien; }
}

/* Valor que hay que escribir en cada clave para ir en ese sentido. */
export const destino = (c, sentido) => sentido === 'rehacer' ? c.despues : c.antes;

export function crearDeshacer({ max = 3, aplicar, alCambiar = () => { }, avisar = () => { } } = {}) {
  let atras = [], adelante = [], aplicando = false;
  const oyentes = new Set([alCambiar]);
  const avisa = () => { for (const f of oyentes) { try { f(); } catch { } } };
  async function mover(desde, hacia, sentido) {
    if (aplicando || !desde.length) return false;
    const p = desde.pop(); aplicando = true;
    try { await aplicar(p.cambios, sentido); hacia.push(p); return true; }
    catch (e) {
      if (e instanceof ErrorCambiado || e?.name === 'ErrorCambiado') avisar(`No se puede ${sentido === 'rehacer' ? 'rehacer' : 'deshacer'}: ${e.message}. Nada ha cambiado.`);
      else { desde.push(p); avisar(`No se pudo ${sentido === 'rehacer' ? 'rehacer' : 'deshacer'}: ${e?.message || e}`); }
      return false;
    } finally { aplicando = false; avisa(); }
  }
  return {
    registrar({ etiqueta = 'último cambio', cambios = [] } = {}) {
      if (aplicando || !cambios.length) return;
      atras.push({ etiqueta, cambios }); if (atras.length > max) atras.shift();
      adelante = []; avisa();
    },
    deshacer: () => mover(atras, adelante, 'deshacer'),
    rehacer: () => mover(adelante, atras, 'rehacer'),
    vaciar() { if (!atras.length && !adelante.length) { avisa(); return; } atras = []; adelante = []; avisa(); },
    estado: () => ({ deshacer: atras.at(-1)?.etiqueta ?? null, rehacer: adelante.at(-1)?.etiqueta ?? null }),
    get aplicando() { return aplicando; },
    escuchar(f) { oyentes.add(f); return () => oyentes.delete(f); },
  };
}

/* Documento JSON → elementos. Listas no vacías cuyos elementos tienen id: «clave#id»; objetos no vacíos: «clave/subclave»;
   lo demás (y las listas u objetos vacíos), «clave» entero. omitir: claves de control (revisión, autor…). */
const esMapa = v => v && typeof v === 'object' && !Array.isArray(v);
export function elementos(doc, { omitir = [] } = {}) {
  const m = new Map();
  for (const [k, v] of Object.entries(doc || {})) {
    if (omitir.includes(k) || v === undefined) continue;
    if (Array.isArray(v) && v.length && v.every(x => esMapa(x) && x.id != null)) v.forEach(x => m.set(k + '#' + x.id, x));
    else if (esMapa(v) && Object.keys(v).length) Object.entries(v).forEach(([s, x]) => { if (x !== undefined) m.set(k + '/' + s, x); });
    else m.set(k, v);
  }
  return m;
}
/* Escribe en doc los valores de los cambios para ir en ese sentido (primero las claves enteras, luego los elementos). */
export function reponer(doc, cambios, sentido) {
  const copia = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const parte = c => { const i = c.clave.search(/[#/]/); return i < 0 ? [c.clave] : [c.clave.slice(0, i), c.clave[i], c.clave.slice(i + 1)]; };
  for (const c of [...cambios].sort((a, b) => parte(a).length - parte(b).length)) {
    const [k, sep, id] = parte(c), v = copia(destino(c, sentido));
    if (!sep) { if (v === undefined) delete doc[k]; else doc[k] = v; continue; }
    if (sep === '#') {
      if (!Array.isArray(doc[k])) doc[k] = [];
      const i = doc[k].findIndex(x => String(x?.id) === id);
      if (v === undefined) { if (i >= 0) doc[k].splice(i, 1); } else if (i >= 0) doc[k][i] = v; else doc[k].push(v);
    } else {
      if (!esMapa(doc[k])) doc[k] = {};
      if (v === undefined) delete doc[k][id]; else doc[k][id] = v;
    }
  }
  return doc;
}

/* Etiqueta corta de un paso a partir de sus cambios: «cambio en X», «X y 2 más». nombre(clave) da el nombre legible. */
export function etiquetaDe(cambios, nombre = c => c) {
  if (!cambios.length) return '';
  const n = nombre(cambios[0].clave), resto = cambios.length - 1;
  return resto ? `${n} y ${resto} más` : n;
}
