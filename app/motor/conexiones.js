/* =====================================================================
   Conexiones del proyecto: grafo de los elementos de todos los módulos, unido por las trazas (enlaces/) y por la
   jerarquía de cada módulo (cuelgaDe del gancho objetosTrazables). Calcula el impacto de un cambio en un elemento y
   los elementos que incumplen las reglas de conexión esperada. Solo lectura y sin dependencias del DOM.
   Diseño: docs/superpowers/specs/2026-12-07-conexiones-proyecto-design.md
   ===================================================================== */
import * as MOD from './modulos.js';
import { trazaCambiada } from './enlaces.js';

const moduloDe = ref => MOD.leerRef(ref)?.modulo || null;

/* G a partir de los enlaces (leerEnlaces) y los objetos trazables (iterable o Map de Objeto).
   ocultos: módulos que no se muestran (Costes sin acceso): fuera sus objetos y sus aristas. */
export function grafo(enlaces, objetos, { ocultos = [] } = {}) {
  const oculto = ref => ocultos.includes(moduloDe(ref));
  const lista = objetos instanceof Map ? [...objetos.values()] : [...(objetos || [])];
  const nodos = new Map(), quitados = new Set();
  for (const ob of lista) {
    if (!ob?.ref || oculto(ob.ref)) continue;
    if (moduloDe(ob.ref) === 'requisitos' && ob.estado === 'Rechazado') { quitados.add(ob.ref); continue; }
    nodos.set(ob.ref, ob);
  }
  const ady = new Map(), add = (ref, v) => { let l = ady.get(ref); if (!l) ady.set(ref, l = []); l.push(v); };
  const valida = ref => !!moduloDe(ref) && !oculto(ref) && !quitados.has(ref);
  for (const e of enlaces || []) {
    if (!e?.activo || !valida(e.de) || !valida(e.a) || e.de === e.a) continue;
    // Por revisar: alguno de los dos extremos cambió de versión desde que se confirmó la traza. Se marca la traza
    // vista desde los dos lados (quien cambió el elemento también ve qué tiene que revisar) y se dice qué lado cambió.
    const rev = otro => !!e.versiones && trazaCambiada({ otro, versiones: e.versiones }, nodos.get(otro)?.version);
    const cambio = [e.de, e.a].filter(rev);
    add(e.de, { ref: e.a, clase: 'traza', uid: e.uid, porRevisar: cambio.length > 0, cambio });
    add(e.a, { ref: e.de, clase: 'traza', uid: e.uid, porRevisar: cambio.length > 0, cambio });
  }
  for (const ob of nodos.values()) for (const p of ob.cuelgaDe || []) {
    if (!nodos.has(p) || p === ob.ref) continue;
    add(p, { ref: ob.ref, clase: 'baja', porRevisar: false, cambio: [] });
    add(ob.ref, { ref: p, clase: 'sube', porRevisar: false, cambio: [] });
  }
  const modulosConDatos = new Set([...nodos.keys()].map(moduloDe));
  return {
    nodos, modulosConDatos,
    existe: ref => nodos.has(ref),
    tipo: ref => { const ob = nodos.get(ref), m = moduloDe(ref); return ob && m ? `${m}:${ob.tipo}` : null; },
    vecinos: ref => ady.get(ref) || [],
  };
}

/* ¿Se puede abrir su ficha con ?ir=? Los sistemas de Requisitos y los programas de Calificación entran en el grafo
   por la jerarquía, pero su módulo no tiene ficha para ellos: se muestran sin enlace. */
const SIN_FICHA = new Set(['requisitos:sistema', 'calificacion:programa']);
export const tieneFicha = (G, ref) => G.existe(ref) && !SIN_FICHA.has(G.tipo(ref));

/* Impacto de un cambio en ref: [{ ref, saltos, camino: [{ ref, clase }], porRevisar, cambio, existe }], sin el propio ref.
   porRevisar y cambio (los extremos que cambiaron de versión) son de la traza por la que se llegó.
   Trazas en los dos sentidos; «cuelga» solo hacia abajo. Regla de parada: si se llegó a N por traza desde un
   elemento de clase T, desde N no se cruzan trazas hacia elementos de clase T. Cada elemento se visita una vez, por
   su llegada más corta (anchura): un camino más largo no lo vuelve a abrir con otra clase de llegada. */
export function impacto(G, ref, { profundidad = Infinity } = {}) {
  const visto = new Set([ref]), mejor = new Map(), cola = [{ ref, b: null, saltos: 0, camino: [{ ref, clase: null }], porRevisar: false, cambio: [] }];
  for (let i = 0; i < cola.length; i++) {
    const s = cola[i];
    if (s.saltos >= profundidad || (s.ref !== ref && !G.existe(s.ref))) continue;
    // Origen que ya no existe en su módulo: su tipo no se sabe; la regla de parada frena por su módulo.
    const tN = G.tipo(s.ref) || (s.ref === ref ? (MOD.leerRef(ref)?.modulo || '?') + ':*' : null);
    for (const v of G.vecinos(s.ref)) {
      if (v.clase === 'sube') continue;
      if (v.clase === 'traza' && s.b && (G.tipo(v.ref) === s.b || (s.b.endsWith(':*') && moduloDe(v.ref) + ':*' === s.b))) continue;
      if (visto.has(v.ref)) continue; visto.add(v.ref);
      const n = { ref: v.ref, b: v.clase === 'traza' ? tN : null, saltos: s.saltos + 1, camino: [...s.camino, { ref: v.ref, clase: v.clase }], porRevisar: v.porRevisar, cambio: v.cambio || [] };
      cola.push(n); mejor.set(v.ref, n);
    }
  }
  return [...mejor.values()].map(n => ({ ref: n.ref, saltos: n.saltos, camino: n.camino, porRevisar: n.porRevisar, cambio: n.cambio, existe: G.existe(n.ref) }))
    .sort((a, b) => a.saltos - b.saltos || String(moduloDe(a.ref)).localeCompare(String(moduloDe(b.ref))) || a.ref.localeCompare(b.ref, 'es', { numeric: true }));
}

/* Recorrido por columnas para el gráfico: una columna por salto (hasta maxCol) con, como mucho, maxFilas filas.
   Lo que no cabe en una columna se agrupa por módulo ({modulo, n}); lo «por revisar» se dibuja antes que lo demás.
   fuera: elementos a más saltos de los que caben en el gráfico (siguen en la lista). */
export function columnas(lista, { maxCol = 6, maxFilas = 11 } = {}) {
  const cols = [];
  for (let s = 1; s <= maxCol; s++) {
    const xs = lista.filter(x => x.saltos === s); if (!xs.length) continue;
    const orden = [...xs.filter(x => x.porRevisar), ...xs.filter(x => !x.porRevisar)];
    let k = Math.min(xs.length, maxFilas);
    const gruposDe = resto => [...resto.reduce((m, x) => m.set(moduloDe(x.ref), (m.get(moduloDe(x.ref)) || 0) + 1), new Map())].map(([modulo, n]) => ({ modulo, n, items: resto.filter(x => moduloDe(x.ref) === modulo) }));
    while (k > 0 && k < xs.length && k + gruposDe(orden.slice(k)).length > maxFilas) k--;
    const dentro = new Set(orden.slice(0, k));
    cols.push({ saltos: s, total: xs.length, nodos: xs.filter(x => dentro.has(x)), grupos: gruposDe(orden.slice(k)) });
  }
  return { cols, fuera: lista.filter(x => x.saltos > maxCol).length };
}

/* Reglas de conexión esperada (tabla fija). herencia: 'sube' (cuenta si lo están todos sus hijos de la misma clase),
   'baja' (cuenta si lo está algún antecesor de la misma clase) o null. */
export const REGLAS = [
  { id: 'sin-verificar', nombre: 'Sin verificar', de: 'requisitos:requisito', con: ['vv:actividad'], herencia: 'sube' },
  { id: 'fuera-pbs', nombre: 'Fuera de la PBS', de: 'requisitos:requisito', con: ['planificacion:nodo'], herencia: 'baja' },
  { id: 'nodo-sin-requisitos', nombre: 'Nodo sin requisitos', de: 'planificacion:nodo', con: ['requisitos:requisito'], herencia: 'sube' },
  { id: 'sin-evidencia', nombre: 'Sin evidencia prevista', de: 'calificacion:requisito', con: ['vv:actividad'], herencia: 'sube' },
  { id: 'elemento-fuera-pbs', nombre: 'Elemento fuera de la PBS', de: 'calificacion:elemento', con: ['planificacion:nodo'], herencia: 'baja' },
  { id: 'actividad-sin-objeto', nombre: 'Actividad que no verifica nada', de: 'vv:actividad', con: ['requisitos:requisito', 'calificacion:requisito'], herencia: null },
  { id: 'capacidad-sin-definir', nombre: 'Capacidad sin definir', de: 'roadmap:capacidad', con: ['requisitos:requisito'], herencia: null },
];

/* Elementos que incumplen cada regla: { sueltos: [{ ref, regla }], omitidas: [id] } (omitida: falta alguno de los módulos). */
export function sinConectar(G, reglas = REGLAS) {
  const sueltos = [], omitidas = [], porClase = new Map();
  for (const ref of G.nodos.keys()) { const c = G.tipo(ref); if (!porClase.has(c)) porClase.set(c, []); porClase.get(c).push(ref); }
  for (const r of reglas) {
    const propios = porClase.get(r.de) || [];
    if (!propios.length || !r.con.some(c => G.modulosConDatos.has(c.split(':')[0]))) { omitidas.push(r.id); continue; }
    const directo = ref => G.vecinos(ref).some(v => v.clase === 'traza' && G.existe(v.ref) && r.con.includes(G.tipo(v.ref)));
    const familia = (ref, clase) => G.vecinos(ref).filter(v => v.clase === clase && G.tipo(v.ref) === r.de).map(v => v.ref);
    const memo = new Map(), enCurso = new Set();
    const conectado = ref => {
      if (memo.has(ref)) return memo.get(ref);
      if (enCurso.has(ref)) return false;
      enCurso.add(ref);
      let ok = directo(ref);
      if (!ok && r.herencia === 'sube') { const h = familia(ref, 'baja'); ok = h.length > 0 && h.every(conectado); }
      if (!ok && r.herencia === 'baja') ok = familia(ref, 'sube').some(conectado);
      enCurso.delete(ref); memo.set(ref, ok); return ok;
    };
    for (const ref of propios) if (!conectado(ref)) sueltos.push({ ref, regla: r.id });
  }
  return { sueltos, omitidas };
}
