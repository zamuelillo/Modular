/* =====================================================================
   Contrato común de almacén (2.0.14): una sola forma de leer, cambiar, detectar cambios de otros y tratar conflictos
   para todos los módulos, sobre los motores que ya existen. No cambia ficheros, nombres, bloqueos ni revisiones.

   abrirAlmacen({ io, P, modulo, ident, motor, modo?, carpeta, ... }) → almacén
     motor 'documento', modo 'operaciones': SincronizadorDocumento (cola de operaciones + fusión por operación)
        opciones: fichero, modelo, local, bloqueo?   ·   cambiar(op) encola la operación
     motor 'documento', modo 'directo': bloqueo → leer → fn(copia) → publicar condicionado a la revisión
        opciones: fichero, bloqueo?, vacio(), copias  ·   cambiar(fn, { base }): con base (revisión sobre la que se editó),
        si otro guardó entre medias no se escribe: queda un conflicto y se recarga. Sin base, fn se aplica a lo actual.
     motor 'coleccion': abrirColeccion (un sobre por elemento) con la cola de escritura del motor (cola.js, 2.0.16)
        opciones: colecciones (las que se vigilan), alConflicto(registro) y alEscribir({ op, ruta, ok, error? }) del módulo
        cambiar({ ruta, datos } | { ruta, borrar: true }) encola y vacía; si la carpeta falla queda pendiente (estado.pendientes)
        y se reintenta en cada lectura del sondeo · cola (poner, borrar, pendiente, enviados…) · resolver(id) borra su registro
   Común: iniciar() · parar() · leer() · sincronizar() · estado { fase, revision, ultimaLectura, error, pendientes } ·
   conflictos [{ id, modulo, que, mia, suya, por, fecha }] · resolver(id, eleccion) · on('cambio'|'estado'|'conflicto', cb) ·
   publicarResumen(r) · sondeo (el del motor común: tick, pronto…).
   Con sondeoExterno: true no se crea sondeo: tareaSondeo() → { id, leer } se añade al sondeo de la página.
   Modo operaciones: opción sincronizador para usar uno ya creado (p. ej. el de Requisitos).
     motor 'documento', modo 'copia': copia local del módulo + publicación del documento entero con fusión a tres bandas
        opciones: fichero, bloqueo?, copias, copia { leer, escribir }, fusionar, extraer, envolver, mensajeOcupado?  ·  cambiar() publica
        copia.escribir({ contenido, base, revision, soloBase }): con soloBase solo cambian la base y la revisión (la copia local se conserva)
   opciones.sondeo: { intervalo, ahora, oculto } (pruebas).
   ===================================================================== */
import { SincronizadorDocumento, LocalMemoria, conBloqueo, unir } from './documento.js';
import { escribirDirecto, ConflictoDatos } from './directo.js';
import { abrirColeccion, estable, nombreFichero } from './coleccion.js';
import { crearCola } from './cola.js';
import { crearSondeo } from '../sondeo.js';
import { publicarResumen } from './resumen.js';
import { normalizarConflicto } from './conflictos.js';
import { clone, ahora } from '../util.js';

/* Fases del sincronizador de documentos → fases comunes (motor/interfaz/estado.js). */
const FASE_SINCRONIZADOR = { inicio: 'inicio', sincronizado: 'ok', pendientes: 'pendiente', conflictos: 'conflicto', 'sin-conexion': 'sin-conexion', 'sin-almacen': 'sin-datos', 'sin-oficial': 'sin-datos' };

function base({ io, P, modulo, ident, rutaResumen }) {
  const subs = { cambio: new Set(), estado: new Set(), conflicto: new Set() };
  const a = {
    io, P, modulo, ident,
    estado: { fase: 'inicio', revision: 0, ultimaLectura: null, error: null, pendientes: 0 },
    conflictos: [],
    on(ev, cb) { subs[ev]?.add(cb); return () => subs[ev]?.delete(cb); },
    emitir(ev, d) { for (const cb of subs[ev] || []) { try { cb(d); } catch (e) { console.error(e); } } },
    async publicarResumen(r) {
      if (!rutaResumen) throw new Error(`${modulo}: el almacén no tiene ruta de resumen`);
      return publicarResumen(io, rutaResumen, r);
    },
  };
  return a;
}

function operaciones(o) {
  const a = base(o), s = o.sincronizador || new SincronizadorDocumento({ io: o.io, local: o.local || new LocalMemoria(), ident: o.ident, carpeta: o.carpeta, modelo: o.modelo, fichero: o.fichero, ...(o.bloqueo ? { bloqueo: o.bloqueo } : {}), sondeo: o.sondeo?.intervalo || 15000 });
  let nConf = 0;
  const reflejarEstado = () => {
    const e = s.estado;
    Object.assign(a.estado, { fase: e.publicando ? 'guardando' : FASE_SINCRONIZADOR[e.fase] || 'error', revision: e.revision, error: e.error, pendientes: s.pendientes.length, ultimaLectura: s.sondeo$?.estado('documento')?.ultimaLectura ?? a.estado.ultimaLectura });
    a.conflictos = s.conflictos.map(c => normalizarConflicto(o.modulo, c));
  };
  /* El sincronizador avisa de 'cambio' solo cuando algo cambia: entonces se reflejan estado, vista y conflictos. */
  const reflejar = () => {
    reflejarEstado();
    a.emitir('cambio'); a.emitir('estado', a.estado);
    if (a.conflictos.length > nConf) a.emitir('conflicto', a.conflictos.at(-1));
    nConf = a.conflictos.length;
  };
  s.addEventListener('cambio', reflejar);
  return Object.assign(a, {
    sincronizador: s,
    async iniciar() {
      await s.iniciar(); reflejar();
      if (!o.sondeoExterno) { await s.arrancarSondeo(o.sondeo || {}); a.sondeo = s.sondeo$; }
      return a;
    },
    /* La misma lectura que el sondeo propio del sincronizador, para el sondeo de la página. */
    tareaSondeo: () => ({ id: o.modulo, leer: async () => {
      if (s.estado.publicando) return;
      await s.refrescar(); a.estado.ultimaLectura = ahora(); reflejarEstado();   // si hubo novedades, el sincronizador ya avisó
      if (s.estado.red === false) throw new Error(s.estado.error || 'Sin conexión con la carpeta');
    } }),
    parar() { s.pararSondeo(); },
    leer: () => s.vista,
    cambiar: op => s.encolar(op),
    async sincronizar() { await s.publicar(); reflejar(); },
    resolver: (id, eleccion) => s.resolver(id, eleccion),
  });
}

function directo(o) {
  const a = base(o), fichero = o.fichero, ruta = unir(o.carpeta, fichero);
  let doc = null, huella = '', fallo = null;     // fallo: null | 'red' | 'ilegible'
  const fase = () => a.conflictos.length ? 'conflicto' : fallo === 'red' ? 'sin-conexion' : fallo ? 'error' : doc ? 'ok' : 'sin-datos';
  const avisar = () => { a.estado.fase = fase(); a.estado.revision = doc?.revision || 0; a.emitir('estado', a.estado); };
  const fallar = (tipo, e) => { fallo = tipo; a.estado.error = String(e?.message || e); avisar(); };
  async function leerFichero() {
    let l; try { l = await o.io.leer(ruta); } catch (e) { fallar('red', e); throw e; }
    a.estado.ultimaLectura = ahora();
    const h = l ? `${l.m}:${l.t}` : '';
    if (h !== huella) {
      // Un fichero a medio sincronizar no se toma: se conserva la última versión buena y se reintenta
      let nuevo; try { nuevo = l ? JSON.parse(l.texto) : null; } catch (e) { fallar('ilegible', new Error(`${fichero}: el fichero no se puede leer (¿a medio sincronizar?)`)); throw e; }
      huella = h; doc = nuevo; fallo = null; a.estado.error = null; avisar(); a.emitir('cambio');
    } else { fallo = null; a.estado.error = null; avisar(); }
  }
  return Object.assign(a, {
    async iniciar() {
      await leerFichero().catch(() => {});
      if (!o.sondeoExterno) { a.sondeo = crearSondeo({ intervalo: 8000, ...o.sondeo, tareas: [a.tareaSondeo()] }); await a.sondeo.iniciar(); }
      return a;
    },
    tareaSondeo: () => ({ id: o.modulo, leer: leerFichero }),
    parar() { a.sondeo?.parar(); },
    leer: () => doc && clone(doc),
    async sincronizar() { await leerFichero(); },
    /* Devuelve { escrito: true, doc } o { escrito: false, conflicto }. Un fallo de red se relanza (y el estado lo dice). */
    async cambiar(fn, { base: revBase } = {}) {
      let r;
      try {
        r = await escribirDirecto(o.io, { carpeta: o.carpeta, fichero, bloqueo: o.bloqueo, ident: o.ident, base: revBase, copias: o.copias ?? 50,
          mensaje: t => `${o.modulo} está ocupado por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` }, async (actual, { token, revision }) => {
          const d = actual || (o.vacio ? o.vacio() : {});
          try { await fn(d); } catch (e) { throw Object.assign(e instanceof Error ? e : new Error(String(e)), { delCambio: true }); }
          d.revision = revision; d.actualizado = ahora(); d.publicadoPor = { cuenta: o.ident.cuenta, sello: token };
          return d;
        });
      } catch (e) {
        if (e instanceof ConflictoDatos) {
          const actual = e.actual;
          r = { escrito: false, conflicto: { id: `${ahora().replace(/[:.]/g, '-')}-${o.ident.equipo || ''}`, modulo: o.modulo, que: fichero, mia: null, suya: actual, por: actual?.publicadoPor?.cuenta || '', fecha: actual?.actualizado || ahora() } };
          a.conflictos.push(r.conflicto); avisar(); a.emitir('conflicto', r.conflicto);
        } else { if (!e.ocupado && !e.delCambio) fallar(e.ilegible ? 'ilegible' : 'red', e); throw e; }   // un error del propio cambio no es de la carpeta
      }
      huella = ''; await leerFichero().catch(() => {});
      return r;
    },
    /* El conflicto de un documento entero no se fusiona: tras recargar, se descarta del registro. */
    async resolver(id) { a.conflictos = a.conflictos.filter(c => c.id !== id); avisar(); },
  });
}

/* Modo copia (Planificación): el módulo trabaja sobre su copia local ({ contenido, base, revision }); lo pendiente es lo
   que difiere de la base. Publicar: bloqueo → oficial → si otro publicó, fusión a tres bandas (o.fusionar) → nueva
   revisión solo si cambia algo. Leer: si otro publicó y no hay pendientes, la copia pasa a ser lo publicado. */
function copia(o) {
  const a = base(o), fichero = o.fichero, bloqueo = o.bloqueo || fichero + '.lock', ruta = unir(o.carpeta, fichero), C = o.copia;
  let fallo = null, publicando = false, oficial = null;
  const pendiente = c => !!c && estable(c.contenido) !== estable(c.base);
  const fase = c => a.conflictos.length ? 'conflicto' : fallo === 'red' ? 'sin-conexion' : fallo ? 'error' : publicando ? 'guardando' : !c ? 'sin-datos' : pendiente(c) ? 'pendiente' : 'ok';
  const avisar = () => { const c = C.leer(); Object.assign(a.estado, { fase: fase(c), revision: c?.revision || 0, pendientes: pendiente(c) ? 1 : 0 }); a.emitir('estado', a.estado); };
  const fallar = (tipo, e) => { fallo = tipo; a.estado.error = String(e?.message || e); avisar(); };
  const bien = () => { fallo = null; a.estado.error = null; };
  async function leerOficial() {
    let l; try { l = await o.io.leer(ruta); } catch (e) { fallar('red', e); throw e; }
    try { return l ? JSON.parse(l.texto) : null; } catch (e) { fallar('ilegible', new Error(`${fichero}: el fichero no se puede leer (¿a medio sincronizar?)`)); throw e; }
  }
  const tomar = (contenido, revision) => { C.escribir({ contenido, base: contenido, revision }); a.emitir('cambio'); };
  async function leer() {
    const off = await leerOficial(); bien(); a.estado.ultimaLectura = ahora(); oficial = off;
    const c = C.leer();
    if (off && (!c || c.revision !== off.revision)) { if (pendiente(c)) await a.cambiar(); else tomar(o.extraer(off), off.revision); }
    avisar();
  }
  async function cambiar() {
    const c = C.leer(); if (!c || publicando) return { publicado: false };
    publicando = true; avisar();
    try {
      const r = await conBloqueo(o.io, o.carpeta, bloqueo, o.ident, async token => {
        const off = await leerOficial(); let next = c.contenido, conflicts = [];
        if (off && off.revision !== c.revision) ({ out: next, conflicts } = o.fusionar(c.base || {}, c.contenido, o.extraer(off)));
        const por = off?.publicadoPor?.nombre || off?.publicadoPor?.cuenta || '', ts = ahora();
        conflicts.forEach((x, i) => a.conflictos.push(normalizarConflicto(o.modulo, { id: `${ts.replace(/[:.]/g, '-')}-${i}`, k: x.what, mia: x.local, por, ts })));
        if (off && estable(next) === estable(o.extraer(off))) return { revision: off.revision, next, conflicts, publicado: false };
        const revision = (off?.revision || 0) + 1, doc = o.envolver(next, { revision, actual: off, ident: o.ident });
        await o.io.publicar(o.carpeta, fichero, bloqueo, token, off ? off.revision : 0, JSON.stringify(doc), o.copias ?? 50);
        oficial = doc; return { revision, next, conflicts, publicado: true };
      }, { mensaje: o.mensajeOcupado || (t => `${o.modulo} está ocupado por ${t?.cuenta || 'otro equipo'}; se reintentará`) });
      if (estable(r.next) !== estable(c.contenido)) tomar(r.next, r.revision);
      else C.escribir({ contenido: c.contenido, base: c.contenido, revision: r.revision, soloBase: true });   // soloBase: lo que se edite mientras tanto sigue pendiente
      bien(); a.estado.ultimaLectura = ahora();
      if (r.conflicts.length) a.emitir('conflicto', a.conflictos.at(-1));
      return r;
    } catch (e) { if (!fallo && !e.ocupado) fallar('red', e); throw e; }
    finally { publicando = false; avisar(); }
  }
  return Object.assign(a, {
    copia: C,
    async iniciar() {
      await leer().catch(() => {});
      if (!o.sondeoExterno) { a.sondeo = crearSondeo({ intervalo: 6000, ...o.sondeo, tareas: [a.tareaSondeo()] }); await a.sondeo.iniciar(); }
      return a;
    },
    tareaSondeo: () => ({ id: o.modulo, leer: async () => { if (!publicando) await leer(); } }),
    parar() { a.sondeo?.parar(); },
    leer: () => C.leer()?.contenido ?? null,
    oficial: () => oficial,
    cambiar,
    async sincronizar() { await leer(); },
    async resolver(id) { a.conflictos = a.conflictos.filter(c => c.id !== id); avisar(); },
  });
}

function coleccion(o) {
  const a = base(o);
  const avisar = () => {
    const errL = c.estado.errorLectura ? c.estado.error : '', errE = cola.error;
    a.estado.fase = a.conflictos.length ? 'conflicto' : errL || errE ? 'sin-conexion' : cola.ocupada || cola.tamano ? 'guardando' : 'ok';
    a.estado.error = errL || errE || null; a.estado.pendientes = cola.tamano; a.estado.ultimaLectura = c.estado.ultimaLectura;
    const f = [a.estado.fase, a.estado.error, a.estado.pendientes, a.conflictos.length, c.estado.copias.length].join('|');
    if (f !== firma) { firma = f; a.emitir('estado', a.estado); }   // una lectura sin novedades no avisa
  };
  let firma = '';
  /* La cola escribe con la colección: un conflicto lo registra la colección (no lanza); un fallo de la carpeta deja
     la operación pendiente en la cola. */
  const cola = crearCola({
    escribir: (ruta, op) => op.borrar ? c.doc(ruta).delete() : c.doc(ruta).set(op.datos),
    alEscribir: x => o.alEscribir?.(x),
    alCambiar: () => { if (c) avisar(); },
  });
  const c = abrirColeccion(o.io, o.carpeta, {
    quien: () => o.ident.cuenta, cliente: o.ident.equipo || '', sondeoMs: 2 ** 30,   // el sondeo es el común, no el propio
    pendiente: p => !!cola.pendiente(p),
    alConflicto: r => { o.alConflicto?.(r); const n = normalizarConflicto(o.modulo, r); a.conflictos.push(n); avisar(); a.emitir('conflicto', n); },
    alCambioEstado: () => avisar(),
  });
  const quitar = [];
  return Object.assign(a, {
    coleccion: c, cola,
    async iniciar() {
      for (const col of o.colecciones || []) quitar.push(c.collection(col).onSnapshot(s => { if (s.docChanges().length) a.emitir('cambio', { coleccion: col, cambios: s.docChanges() }); }, () => avisar()));
      if (!o.sondeoExterno) { a.sondeo = crearSondeo({ intervalo: 3000, ...o.sondeo, tareas: [a.tareaSondeo()] }); await a.sondeo.iniciar(); }
      return a;
    },
    tareaSondeo: () => ({ id: o.modulo, leer: async () => {
      await cola.vaciar(); await c.pollNow(); avisar();
      /* Solo un error de lectura alarga la espera del sondeo; si solo falla la escritura, la cola se reintenta en cada pasada. */
      if (c.estado.errorLectura) throw new Error(c.estado.error || 'Sin conexión con la carpeta');
    } }),
    parar() { a.sondeo?.parar(); quitar.splice(0).forEach(f => f()); c.parar(); },
    leer: () => c,
    async sincronizar() { await cola.vaciar(); await c.pollNow(); avisar(); },
    async cambiar({ ruta, datos, borrar }) { if (borrar) cola.borrar(ruta); else cola.poner(ruta, datos); await cola.vaciar(); avisar(); },
    async resolver(id) {
      try { await o.io.borrar(c.base + '/conflictos/' + nombreFichero(id)); } catch { }
      a.conflictos = a.conflictos.filter(x => x.id !== id); avisar();
    },
  });
}

export function abrirAlmacen(o) {
  if (o.motor === 'coleccion') return coleccion(o);
  if (o.motor === 'documento' && o.modo === 'operaciones') return operaciones(o);
  if (o.motor === 'documento' && o.modo === 'copia') return copia(o);
  if (o.motor === 'documento' && (o.modo || 'directo') === 'directo') return directo(o);
  throw new Error(`abrirAlmacen: motor o modo desconocido (${o.motor}/${o.modo})`);
}
