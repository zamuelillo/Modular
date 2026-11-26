/* =====================================================================
   Almacén del motor · colección de sobres (un JSON por elemento)
   ---------------------------------------------------------------------
   Para los módulos con muchos elementos que cambian por separado (V&V: requisitos, actividades,
   ejecuciones, NC, firmantes, eventos…). Emula una base de datos de documentos
   (doc / collection / onSnapshot) sobre cualquier `io` del motor (IoTauri o IoSimulado):

     <raiz>/vertice/<ruta lógica>.json        p. ej. vertice/proyectos/p1/ensayos/ACT-12.json
     <raiz>/vertice/conflictos/<fecha>-<equipo>.json

   Cada fichero es un sobre {k, v, por, ts, d}: k = ruta lógica, v = versión, por = autor, ts = fecha,
   d = datos. Antes de escribir se compara la versión con la última leída: si otro usuario cambió el
   mismo elemento, no se sobrescribe; la versión propia se guarda en conflictos/ y se avisa.
   Los cambios de otros se detectan sondeando la carpeta.

   Es el mismo formato que la FolderDB de V&V (escritorio, Vértice 1.6): los datos existentes se leen
   sin migrar.
   ===================================================================== */

/* JSON estable (claves ordenadas) para comparar contenidos; igual que stable() de V&V. */
export function estable(o) {
  if (Array.isArray(o)) return '[' + o.map(estable).join(',') + ']';
  if (o && typeof o === 'object') return '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + estable(o[k])).join(',') + '}';
  return JSON.stringify(o === undefined ? null : o);
}
export const nombreFichero = id => String(id).replace(/:/g, '~3a') + '.json';
export const idDeFichero = n => n.slice(0, -5).replace(/~3a/g, ':');

/* abrirColeccion(io, raiz, opciones) → { base, doc(ruta), collection(ruta), pollNow(), parar(), estado }
   opciones:
     quien()          autor de los cambios (cuenta)            cliente   identificador del equipo
     pendiente(ruta)  true si la app tiene un cambio local sin guardar de esa ruta (no se pisa)
     alConflicto(r)   aviso de conflicto (r: {id, k, accion, por, ts, mia, suya, suyaPor, suyaTs})
     alCambioEstado() la lectura falló o se recuperó, o hay copias en conflicto nuevas
     sondeoMs         intervalo de sondeo (3000 ms)
   estado: { error, ultimaLectura, copias:[{file,k,por,ts}] } */
export function abrirColeccion(io, raiz, { quien = () => '', cliente = '', pendiente = () => false, alConflicto = () => {}, alCambioEstado = () => {}, sondeoMs = 3000 } = {}) {
  const base = String(raiz).replace(/[\\/]+$/, '') + '/vertice';
  const estado = { error: '', errorLectura: false, ultimaLectura: null, copias: [] };
  const vistos = new Map();        // ruta lógica → versión en la que se basa el estado local
  const subs = new Map();          // colección → {cbs:[], known:Map(nombre→{m,v,j,d}), first, busy, failed}
  const ficheroDe = p => { const a = p.split('/'); const ult = a.pop(); return base + '/' + (a.length ? a.join('/') + '/' : '') + nombreFichero(ult); };
  const dirDe = c => base + '/' + c;
  async function leerSobre(f) { const l = await io.leer(f); if (!l) return null; try { return JSON.parse(l.texto); } catch { return { corrupto: true }; } }
  async function conflicto(p, mia, suya, accion) {
    const ts = new Date().toISOString(), id = ts.replace(/[:.]/g, '-') + '-' + cliente;
    const rec = { k: p, accion, por: quien(), ts, mia, suya: suya ? suya.d : null, suyaPor: suya ? suya.por : '', suyaTs: suya ? suya.ts : '' };
    try { await io.escribir(base + '/conflictos/' + id + '.json', JSON.stringify(rec, null, 1)); } catch { }
    alConflicto(Object.assign({ id }, rec));
  }
  async function listarColeccion(c) {
    let l; try { l = await io.listar(dirDe(c)); } catch (e) { estado.error = String(e && e.message || e); estado.errorLectura = true; alCambioEstado(); throw e; }
    return l.filter(e => !e.d && e.n.endsWith('.json') && !e.n.startsWith('.'));
  }
  const mkDoc = (id, d) => ({ id, exists: d != null, data: () => d == null ? undefined : JSON.parse(JSON.stringify(d)) });
  async function leerDocs(c, known, cambios) {
    const fs = await listarColeccion(c), ahora = new Set();
    for (const e of fs) {
      const id = idDeFichero(e.n), p = c + '/' + id; ahora.add(e.n);
      const k = known && known.get(e.n); if (k && k.m === e.m) continue;
      const s = await leerSobre(dirDe(c) + '/' + e.n); if (!s) continue;
      if (s.corrupto || s.k !== p) {   // copia en conflicto de OneDrive (otro nombre, misma ruta lógica) o fichero dañado
        const file = dirDe(c) + '/' + e.n;
        if (!estado.copias.some(x => x.file === file)) { estado.copias.push({ file, k: s.k || '(dañado)', por: s.por || '', ts: s.ts || '' }); alCambioEstado(); }
        continue;
      }
      if (pendiente(p)) continue;
      const j = estable(s.d); if (k && k.j === j) { k.m = e.m; k.v = s.v; vistos.set(p, s.v); continue; }
      if (known) known.set(e.n, { m: e.m, v: s.v, j, d: s.d }); vistos.set(p, s.v);
      if (cambios) cambios.push({ type: k ? 'modified' : 'added', doc: mkDoc(id, s.d) });
    }
    if (known) [...known.keys()].forEach(n => {
      if (ahora.has(n)) return; const id = idDeFichero(n), p = c + '/' + id; if (pendiente(p)) return;
      const k = known.get(n); known.delete(n); vistos.delete(p); if (cambios) cambios.push({ type: 'removed', doc: mkDoc(id, k.d) });
    });
    return fs;
  }
  const snapDe = (sub, cambios) => ({ docs: [...sub.known.entries()].map(([n, k]) => mkDoc(idDeFichero(n), k.d)), docChanges: () => cambios, metadata: { fromCache: false } });
  async function sondear(c) {
    const sub = subs.get(c); if (!sub || sub.busy) return; sub.busy = true;
    try {
      const ch = []; await leerDocs(c, sub.known, ch); estado.ultimaLectura = new Date();
      const recuperada = !!sub.failed; sub.failed = false;
      if (estado.errorLectura) { estado.errorLectura = false; estado.error = ''; alCambioEstado(); }
      if (ch.length || !sub.first || recuperada) { sub.first = true; const s = snapDe(sub, ch); sub.cbs.slice().forEach(x => { try { x.cb(s); } catch (e) { console.error(e); } }); }
    } catch (e) { estado.error = String(e && e.message || e); sub.failed = true; sub.cbs.forEach(x => x.err && x.err({ code: 'unavailable' })); }
    sub.busy = false;
  }
  let timer = null, parado = false;
  const tick = async () => { for (const c of [...subs.keys()]) await sondear(c); if (!parado) timer = setTimeout(tick, sondeoMs); };
  return {
    base, estado,
    pollNow: async () => { for (const c of [...subs.keys()]) await sondear(c); },
    parar() { parado = true; clearTimeout(timer); timer = null; },
    doc(p) {
      const f = ficheroDe(p), id = p.split('/').pop();
      return {
        async get() { const s = await leerSobre(f); if (s && !s.corrupto && s.k === p) { vistos.set(p, s.v); return mkDoc(id, s.d); } return mkDoc(id, null); },
        async set(data) {
          const cur = await leerSobre(f), j = estable(data);
          if (cur && !cur.corrupto && estable(cur.d) === j) { vistos.set(p, cur.v); return; }
          const base0 = vistos.get(p), curV = cur && !cur.corrupto ? cur.v : 0;
          if (cur && !cur.corrupto && curV !== base0) { await conflicto(p, data, cur, 'guardar'); return; }
          const s = { k: p, v: curV + 1, por: quien(), ts: new Date().toISOString(), d: data };
          await io.escribir(f, JSON.stringify(s)); vistos.set(p, s.v);
          const c = p.split('/').slice(0, -1).join('/'); if (subs.has(c)) setTimeout(() => sondear(c), 30);
        },
        async delete() {
          const cur = await leerSobre(f); if (!cur) { vistos.delete(p); return; }
          if (!cur.corrupto && vistos.has(p) && cur.v !== vistos.get(p)) { await conflicto(p, null, cur, 'borrar'); return; }
          await io.borrar(f); vistos.delete(p);
          const c = p.split('/').slice(0, -1).join('/'), sub = subs.get(c); if (sub) sub.known.delete(nombreFichero(id));
        },
      };
    },
    collection(c) {
      return {
        async get() { const tmp = new Map(); await leerDocs(c, tmp, null); return { docs: [...tmp.entries()].map(([n, k]) => mkDoc(idDeFichero(n), k.d)) }; },
        onSnapshot(cb, err) {
          let sub = subs.get(c); if (!sub) { sub = { cbs: [], known: new Map(), first: false }; subs.set(c, sub); }
          const x = { cb, err }; sub.cbs.push(x);
          if (sub.first) { const s = snapDe(sub, [...sub.known.entries()].map(([n, k]) => ({ type: 'added', doc: mkDoc(idDeFichero(n), k.d) }))); setTimeout(() => cb(s), 0); }
          else setTimeout(() => sondear(c), 0);
          if (!timer && !parado) timer = setTimeout(tick, sondeoMs);
          return () => { const i = sub.cbs.indexOf(x); if (i >= 0) sub.cbs.splice(i, 1); if (!sub.cbs.length) subs.delete(c); };
        },
      };
    },
  };
}
