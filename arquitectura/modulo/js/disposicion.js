// Disposición automática de vistas: en árbol y por capas. Módulo puro, sin DOM.
// Solo conoce ids, aristas y la marca `jerarquia`; no depende del motor.

import { trazarRutas } from './rutas.js';

const MEDIDA_POR_DEFECTO = { w: 180, h: 64, sepX: 40, sepY: 80 };

const porId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Coloca los nodos sin ninguna arista en una fila final, ordenados por id.
function filaFinal(aislados, cajas, m, yFila) {
  const ids = [...aislados].sort(porId);
  ids.forEach((id, i) => {
    cajas.set(id, { x: i * (m.w + m.sepX), y: yFila, w: m.w, h: m.h });
  });
}

function disponerArbol(ids, validas, m) {
  // Padre = primer `de` por orden de aristas; una arista que cierre un ciclo no es jerárquica.
  const padre = new Map();
  for (const ar of validas) {
    if (!ar.jerarquia || ar.de === ar.a || padre.has(ar.a)) continue;
    let p = ar.de;
    let ciclo = false;
    while (p !== undefined) {
      if (p === ar.a) { ciclo = true; break; }
      p = padre.get(p);
    }
    if (!ciclo) padre.set(ar.a, ar.de);
  }
  const hijos = new Map(ids.map((id) => [id, []]));
  for (const [h, p] of padre) hijos.get(p).push(h);
  for (const l of hijos.values()) l.sort(porId);

  // Solo cuentan las aristas jerárquicas (sin bucles propios): lo demás va a la fila final.
  const conAristas = new Set();
  for (const ar of validas) if (ar.jerarquia && ar.de !== ar.a) { conAristas.add(ar.de); conAristas.add(ar.a); }
  const aislados = ids.filter((id) => !conAristas.has(id));
  const raices = ids.filter((id) => !padre.has(id) && conAristas.has(id)).sort(porId);

  const cajas = new Map();
  let cursor = 0;
  let maxProf = -1;
  const colocar = (id, prof) => {
    maxProf = Math.max(maxProf, prof);
    const hs = hijos.get(id);
    let cx;
    if (hs.length === 0) {
      cx = cursor + m.w / 2;
      cursor += m.w + m.sepX;
    } else {
      const xs = hs.map((h) => colocar(h, prof + 1));
      cx = (xs[0] + xs[xs.length - 1]) / 2;
    }
    cajas.set(id, { x: cx - m.w / 2, y: prof * (m.h + m.sepY), w: m.w, h: m.h });
    return cx;
  };
  for (const r of raices) colocar(r, 0);
  if (aislados.length) filaFinal(aislados, cajas, m, (maxProf + 1) * (m.h + m.sepY));
  return cajas;
}

function disponerCapas(ids, validas, m) {
  const conAristas = new Set();
  for (const ar of validas) if (ar.de !== ar.a) { conAristas.add(ar.de); conAristas.add(ar.a); }   // un bucle propio no saca de los aislados
  const aislados = ids.filter((id) => !conAristas.has(id));
  const activos = ids.filter((id) => conAristas.has(id)).sort(porId);

  // Sucesores ordenados por id; se ignoran bucles propios.
  const suc = new Map(activos.map((id) => [id, new Set()]));
  for (const ar of validas) if (ar.de !== ar.a) suc.get(ar.de)?.add(ar.a);

  // DFS en orden de id: las aristas de retroceso se invierten.
  const estado = new Map(); // 1 = en pila, 2 = terminado
  const dir = new Map(activos.map((id) => [id, new Set()])); // DAG resultante
  const visitar = (u) => {
    estado.set(u, 1);
    for (const v of [...suc.get(u)].sort(porId)) {
      if (estado.get(v) === 1) dir.get(v).add(u);
      else {
        dir.get(u).add(v);
        if (!estado.has(v)) visitar(v);
      }
    }
    estado.set(u, 2);
  };
  for (const id of activos) if (!estado.has(id)) visitar(id);

  // Capa = camino más largo (orden topológico de Kahn con desempate por id).
  const entrantes = new Map(activos.map((id) => [id, 0]));
  for (const s of dir.values()) for (const v of s) entrantes.set(v, entrantes.get(v) + 1);
  const capa = new Map(activos.map((id) => [id, 0]));
  const listos = activos.filter((id) => entrantes.get(id) === 0);
  while (listos.length) {
    listos.sort(porId);
    const u = listos.shift();
    for (const v of [...dir.get(u)].sort(porId)) {
      capa.set(v, Math.max(capa.get(v), capa.get(u) + 1));
      entrantes.set(v, entrantes.get(v) - 1);
      if (entrantes.get(v) === 0) listos.push(v);
    }
  }
  const nCapas = activos.length ? Math.max(...capa.values()) + 1 : 0;
  const filas = Array.from({ length: nCapas }, () => []);
  for (const id of activos) filas[capa.get(id)].push(id);
  filas.forEach((f) => f.sort(porId));

  // Vecinos no dirigidos para el baricentro.
  const vec = new Map(activos.map((id) => [id, new Set()]));
  for (const [u, s] of dir) for (const v of s) { vec.get(u).add(v); vec.get(v).add(u); }
  const pos = new Map();
  const indexar = () => filas.forEach((f) => f.forEach((id, i) => pos.set(id, i)));
  indexar();
  const ordenar = (k, vecina) => {
    const bari = new Map();
    for (const id of filas[k]) {
      const xs = [...vec.get(id)].filter((v) => capa.get(v) === vecina).map((v) => pos.get(v));
      bari.set(id, xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : pos.get(id));
    }
    filas[k].sort((a, b) => bari.get(a) - bari.get(b) || pos.get(a) - pos.get(b) || porId(a, b));
    filas[k].forEach((id, i) => pos.set(id, i));
  };
  for (let pasada = 0; pasada < 4; pasada++) {
    if (pasada % 2 === 0) for (let k = 1; k < nCapas; k++) ordenar(k, k - 1);
    else for (let k = nCapas - 2; k >= 0; k--) ordenar(k, k + 1);
  }

  const cajas = new Map();
  filas.forEach((f, k) => f.forEach((id, i) => {
    cajas.set(id, { x: i * (m.w + m.sepX), y: k * (m.h + m.sepY), w: m.w, h: m.h });
  }));
  if (aislados.length) filaFinal(aislados, cajas, m, nCapas * (m.h + m.sepY));
  return cajas;
}

/** Coordenadas guardadas dentro de ±LIMITE_POSICION (también al leer un fichero dañado). */
export const LIMITE_POSICION = 20000;
export const acotar = v => Math.max(-LIMITE_POSICION, Math.min(LIMITE_POSICION, Math.round(+v || 0)));

/** Solo las cajas de `disponer`, sin trazar rutas. */
export function disponerCajas({ nodos, aristas, modo, medida } = {}) {
  const m = { ...MEDIDA_POR_DEFECTO, ...(medida || {}) };
  const ids = [], vistos = new Set();
  for (const n of nodos || []) if (!vistos.has(n.id)) { vistos.add(n.id); ids.push(n.id); }
  const validas = (aristas || []).filter((a) => vistos.has(a.de) && vistos.has(a.a));
  return modo === 'arbol' ? disponerArbol(ids, validas, m) : disponerCapas(ids, validas, m);
}

export function disponer({ nodos, aristas, modo, medida } = {}) {
  const m = { ...MEDIDA_POR_DEFECTO, ...(medida || {}) };
  const ids = [];
  const vistos = new Set();
  for (const n of nodos || []) if (!vistos.has(n.id)) { vistos.add(n.id); ids.push(n.id); }
  const validas = (aristas || []).filter((a) => vistos.has(a.de) && vistos.has(a.a));

  const cajas = modo === 'arbol' ? disponerArbol(ids, validas, m) : disponerCapas(ids, validas, m);

  let ancho = 0;
  let alto = 0;
  for (const c of cajas.values()) {
    ancho = Math.max(ancho, c.x + c.w);
    alto = Math.max(alto, c.y + c.h);
  }
  return { nodos: cajas, aristas: trazarRutas({ cajas, aristas: validas }), ancho, alto };
}

/** Coloca una vista con posiciones guardadas: las cajas con posición van en ella; las demás se disponen entre sí
    y el bloque va debajo de las colocadas. Sin ninguna posición, igual que `disponer`. Las rutas rodean todas las cajas.
    minX/minY (pueden ser negativos) y ancho/alto describen el rectángulo que contiene cajas y rutas. */
export function colocarVista({ nodos, aristas, modo, posiciones = {}, medida, rutas: conRutas = true } = {}) {
  const m = { ...MEDIDA_POR_DEFECTO, ...(medida || {}) };
  const lista = [], vistos = new Set();
  for (const n of nodos || []) if (!vistos.has(n.id)) { vistos.add(n.id); lista.push(n); }
  const pos = posiciones || {};
  const conPos = lista.filter(n => pos[n.id] && Number.isFinite(pos[n.id].x) && Number.isFinite(pos[n.id].y));
  let cajas;
  if (!conPos.length) cajas = disponerCajas({ nodos: lista, aristas, modo, medida });
  else {
    cajas = new Map();
    for (const n of conPos) cajas.set(n.id, { x: acotar(pos[n.id].x), y: acotar(pos[n.id].y), w: m.w, h: m.h });
    const resto = lista.filter(n => !cajas.has(n.id));
    if (resto.length) {
      const ids = new Set(resto.map(n => n.id));
      const bloque = disponerCajas({ nodos: resto, aristas: (aristas || []).filter(a => ids.has(a.de) && ids.has(a.a)), modo, medida });
      const ox = Math.min(...[...cajas.values()].map(c => c.x)), oy = Math.max(...[...cajas.values()].map(c => c.y + c.h)) + m.sepY;
      for (const n of resto) { const c = bloque.get(n.id); cajas.set(n.id, { ...c, x: c.x + ox, y: c.y + oy }); }
    }
  }
  const validas = (aristas || []).filter(a => vistos.has(a.de) && vistos.has(a.a));
  const rutas = conRutas ? trazarRutas({ cajas, aristas: validas }) : [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const anota = (x, y) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); };
  for (const c of cajas.values()) { anota(c.x, c.y); anota(c.x + c.w, c.y + c.h); }
  for (const r of rutas) for (const p of r.puntos) anota(p.x, p.y);
  if (minX === Infinity) minX = minY = maxX = maxY = 0;
  return { nodos: cajas, aristas: rutas, minX, minY, ancho: maxX - minX, alto: maxY - minY };
}

/** Vuelve a disponer solo la selección (con sus aristas entre ellos), en la esquina superior izquierda que tenía. */
export function recolocarSeleccion({ nodos, aristas, modo, cajas, seleccion, medida } = {}) {
  const sel = [...new Set(seleccion || [])].filter(id => cajas.has(id) && (nodos || []).some(n => n.id === id));
  if (!sel.length) return {};
  const ids = new Set(sel);
  const d = disponerCajas({ nodos: sel.map(id => ({ id })), aristas: (aristas || []).filter(a => ids.has(a.de) && ids.has(a.a)), modo, medida });
  const ox = Math.min(...sel.map(id => cajas.get(id).x)), oy = Math.min(...sel.map(id => cajas.get(id).y));
  const dx = Math.min(...[...d.values()].map(c => c.x)), dy = Math.min(...[...d.values()].map(c => c.y));
  return Object.fromEntries(sel.map(id => [id, { x: d.get(id).x - dx + ox, y: d.get(id).y - dy + oy }]));
}
