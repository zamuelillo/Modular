// Rutas ortogonales entre cajas: búsqueda A* en una rejilla de `paso` px que rodea las cajas.
// Módulo puro, sin DOM. Determinista: mismas entradas, mismas rutas.

const QUIEBRO = 3;          // penalización por quiebro, en pasos
const USO = 2;              // penalización por pisar una celda ya usada por otra ruta, en pasos
const MAX_CELDAS = 400000;  // por encima (cajas muy separadas), rutas simples: la búsqueda costaría segundos y cientos de MB
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];   // derecha, abajo, izquierda, arriba

/** Ruta ortogonal de 4 puntos: abajo-centro del origen → quiebro a media altura → arriba-centro del destino. */
export function rutaSimple(o, d) {
  const x1 = o.x + o.w / 2, y1 = o.y + o.h, x2 = d.x + d.w / 2, y2 = d.y, medio = (y1 + y2) / 2;
  return [{ x: x1, y: y1 }, { x: x1, y: medio }, { x: x2, y: medio }, { x: x2, y: y2 }];
}

const centro = c => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });

/* Lado por el que sale el origen hacia el destino (y el opuesto para el destino): la mayor diferencia de centros manda. */
function lados(o, d) {
  const co = centro(o), cd = centro(d), dx = cd.x - co.x, dy = cd.y - co.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ['der', 'izq'] : ['izq', 'der'];
  return dy >= 0 ? ['aba', 'arr'] : ['arr', 'aba'];
}
const HORIZONTAL = { der: true, izq: true, arr: false, aba: false };

/** Rutas de las aristas, en su orden. Las que tienen un extremo sin caja se descartan. */
export function trazarRutas({ cajas, aristas = [], paso = 8 } = {}) {
  const validas = aristas.filter(a => cajas.has(a.de) && cajas.has(a.a));
  if (!validas.length) return [];

  /* Rejilla sobre el rectángulo envolvente, ampliado lo justo para rodear las cajas de los bordes con su margen. */
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of cajas.values()) { minX = Math.min(minX, c.x); minY = Math.min(minY, c.y); maxX = Math.max(maxX, c.x + c.w); maxY = Math.max(maxY, c.y + c.h); }
  const x0 = Math.floor(minX / paso) * paso - 4 * paso, y0 = Math.floor(minY / paso) * paso - 4 * paso;
  const W = Math.ceil((maxX - x0) / paso) + 5, H = Math.ceil((maxY - y0) / paso) + 5, N = W * H;
  const gx = i => x0 + i * paso, gy = j => y0 + j * paso;

  /* Lazos: bucle por la esquina superior derecha; varios lazos de la misma caja, cada uno más fuera. */
  const lazos = new Map();
  function lazo(c, ar) {
    const k = (lazos.get(ar.de) || 0) + 1; lazos.set(ar.de, k);
    const e = paso * (2 + k), x1 = c.x + c.w - Math.min(c.w / 2, e), y2 = c.y + Math.min(c.h / 2, e);
    return [{ x: x1, y: c.y }, { x: x1, y: c.y - e }, { x: c.x + c.w + e, y: c.y - e }, { x: c.x + c.w + e, y: y2 }, { x: c.x + c.w, y: y2 }];
  }
  if (!(N <= MAX_CELDAS)) return validas.map(ar => ({ id: ar.id, de: ar.de, a: ar.a, puntos: ar.de === ar.a ? lazo(cajas.get(ar.de), ar) : rutaSimple(cajas.get(ar.de), cajas.get(ar.a)) }));

  /* Celdas bloqueadas: dentro de una caja ampliada un paso (borde exterior libre). */
  const bloqueada = new Uint8Array(N);
  for (const c of cajas.values()) {
    const i1 = Math.max(0, Math.floor((c.x - paso - x0) / paso) + 1), i2 = Math.min(W - 1, Math.ceil((c.x + c.w + paso - x0) / paso) - 1);
    const j1 = Math.max(0, Math.floor((c.y - paso - y0) / paso) + 1), j2 = Math.min(H - 1, Math.ceil((c.y + c.h + paso - y0) / paso) - 1);
    for (let j = j1; j <= j2; j++) bloqueada.fill(1, j * W + i1, j * W + i2 + 1);
  }
  const uso = new Uint8Array(N);

  /* Puertos: por caja y lado, los extremos se reparten sobre líneas de la rejilla, ordenados por la posición del otro extremo. */
  const extremos = new Map();     // `${caja}|${lado}` → [{arista, fin, orden}]
  const ladosDe = new Map();
  for (const ar of validas) {
    if (ar.de === ar.a) continue;
    const o = cajas.get(ar.de), d = cajas.get(ar.a), [lo, ld] = lados(o, d);
    ladosDe.set(ar, [lo, ld]);
    for (const [cid, lado, otra, fin] of [[ar.de, lo, d, 0], [ar.a, ld, o, 1]]) {
      const k = cid + '|' + lado, oc = centro(otra);
      if (!extremos.has(k)) extremos.set(k, []);
      extremos.get(k).push({ ar, fin, orden: HORIZONTAL[lado] ? oc.y : oc.x });
    }
  }
  const puerto = new Map();       // arista → [puerto origen, puerto destino]
  for (const [k, lista] of extremos) {
    const [cid, lado] = k.split('|'), c = cajas.get(cid), h = HORIZONTAL[lado];
    lista.sort((p, q) => p.orden - q.orden || (p.ar.id < q.ar.id ? -1 : p.ar.id > q.ar.id ? 1 : 0) || p.fin - q.fin);
    /* Líneas de la rejilla a lo largo del lado, a un paso de las esquinas. */
    const ini = h ? c.y : c.x, fin = h ? c.y + c.h : c.x + c.w, base = h ? y0 : x0;
    const l1 = Math.ceil((ini + paso - base) / paso), l2 = Math.floor((fin - paso - base) / paso);
    const lc = Math.round(((ini + fin) / 2 - base) / paso), n = lista.length;
    const sep = Math.max(1, Math.min(3, Math.floor((l2 - l1 + 1) / n)));
    lista.forEach((e, i) => {
      const l = Math.min(l2, Math.max(l1, lc + Math.round((i - (n - 1) / 2) * sep))), v = base + l * paso;
      const p = lado === 'der' ? { x: c.x + c.w, y: v } : lado === 'izq' ? { x: c.x, y: v } : lado === 'arr' ? { x: v, y: c.y } : { x: v, y: c.y + c.h };
      if (!puerto.has(e.ar)) puerto.set(e.ar, []);
      puerto.get(e.ar)[e.fin] = { ...p, lado };
    });
  }

  /* Salida a la rejilla: el primer nudo fuera del margen, en línea recta desde el puerto. */
  const nudo = p => {
    let i = (p.x - x0) / paso, j = (p.y - y0) / paso;
    if (p.lado === 'der') i = Math.ceil((p.x + paso - x0) / paso);
    else if (p.lado === 'izq') i = Math.floor((p.x - paso - x0) / paso);
    else if (p.lado === 'aba') j = Math.ceil((p.y + paso - y0) / paso);
    else j = Math.floor((p.y - paso - y0) / paso);
    return Number.isInteger(i) && Number.isInteger(j) && i >= 0 && j >= 0 && i < W && j < H ? j * W + i : -1;
  };
  const dirLado = { der: 0, aba: 1, izq: 2, arr: 3 };

  /* A* con estado (nudo, dirección): coste = longitud + quiebros + celdas ya usadas. */
  const S = N * 4, g = new Float64Array(S), visto = new Uint32Array(S), cerrado = new Uint32Array(S), padre = new Int32Array(S);
  let gen = 0;
  function buscar(desde, dirIni, hasta) {
    gen++;
    const ti = hasta % W, tj = (hasta - ti) / W;
    const heur = n => { const i = n % W, j = (n - i) / W; return Math.abs(i - ti) + Math.abs(j - tj); };
    const monton = new Monton();
    const s0 = desde * 4 + dirIni;
    g[s0] = 0; visto[s0] = gen; padre[s0] = -1; monton.meter(heur(desde), s0);
    while (monton.n) {
      const s = monton.sacar();
      if (cerrado[s] === gen) continue;
      cerrado[s] = gen;
      const n = s >> 2, dir = s & 3;
      if (n === hasta) return s;
      const i = n % W, j = (n - i) / W;
      for (let nd = 0; nd < 4; nd++) {
        if (nd === ((dir + 2) & 3)) continue;
        const ni = i + DX[nd], nj = j + DY[nd];
        if (ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const m = nj * W + ni;
        if (bloqueada[m] && m !== hasta) continue;
        const t = m * 4 + nd, c = g[s] + 1 + (nd !== dir ? QUIEBRO : 0) + uso[m] * USO;
        if (visto[t] === gen && c >= g[t]) continue;
        visto[t] = gen; g[t] = c; padre[t] = s;
        monton.meter(c + heur(m), t);
      }
    }
    return -1;
  }

  function ruta(ar) {
    const o = cajas.get(ar.de), d = cajas.get(ar.a);
    if (ar.de === ar.a) return lazo(o, ar);
    const [po, pd] = puerto.get(ar), a = nudo(po), b = nudo(pd);
    if (a < 0 || b < 0 || bloqueada[a] || bloqueada[b]) return rutaSimple(o, d);
    const fin = buscar(a, dirLado[po.lado], b);
    if (fin < 0) return rutaSimple(o, d);
    const nudos = [];
    for (let s = fin; s >= 0; s = padre[s]) nudos.push(s >> 2);
    nudos.reverse();
    for (const n of nudos) if (uso[n] < 200) uso[n]++;
    const pts = [{ x: po.x, y: po.y }, ...nudos.map(n => { const i = n % W; return { x: gx(i), y: gy((n - i) / W) }; }), { x: pd.x, y: pd.y }];
    return simplificar(pts);
  }

  return validas.map(ar => ({ id: ar.id, de: ar.de, a: ar.a, puntos: ruta(ar) }));
}

/* Quita puntos repetidos y los intermedios de tramos rectos. */
function simplificar(pts) {
  const out = [];
  for (const p of pts) {
    if (out.length && out.at(-1).x === p.x && out.at(-1).y === p.y) continue;
    if (out.length >= 2) {
      const a = out.at(-2), b = out.at(-1);
      if ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y)) out.pop();
    }
    out.push(p);
  }
  return out;
}

/* Montículo binario de mínimos. La clave une prioridad (entera) y orden de llegada: desempate determinista. */
class Monton {
  constructor() { this.k = new Float64Array(1024); this.v = new Int32Array(1024); this.n = 0; this.c = 0; }
  meter(p, v) {
    if (this.n === this.k.length) { const k = new Float64Array(this.n * 2), w = new Int32Array(this.n * 2); k.set(this.k); w.set(this.v); this.k = k; this.v = w; }
    const K = this.k, V = this.v, clave = p * 16777216 + (this.c++ % 16777216);
    let i = this.n++;
    while (i) { const q = (i - 1) >> 1; if (K[q] <= clave) break; K[i] = K[q]; V[i] = V[q]; i = q; }
    K[i] = clave; V[i] = v;
  }
  sacar() {
    const K = this.k, V = this.v, v = V[0], u = --this.n;
    if (u) {
      const clave = K[u], w = V[u];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = l;
        if (l >= u) break;
        if (r < u && K[r] < K[l]) m = r;
        if (K[m] >= clave) break;
        K[i] = K[m]; V[i] = V[m]; i = m;
      }
      K[i] = clave; V[i] = w;
    }
    return v;
  }
}
