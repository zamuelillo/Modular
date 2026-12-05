/* =====================================================================
   Contrato común de almacén (2.0.14): una sola forma de leer, cambiar, detectar cambios de otros y tratar conflictos
   para todos los módulos, sobre los motores que ya existen. No cambia ficheros, nombres, bloqueos ni revisiones.

   abrirAlmacen({ io, P, modulo, ident, motor, modo?, carpeta, ... }) → almacén
     motor 'documento', modo 'operaciones': SincronizadorDocumento (cola de operaciones + fusión por operación)
        opciones: fichero, modelo, local, bloqueo?   ·   cambiar(op) encola la operación
     motor 'documento', modo 'directo': bloqueo → leer → fn(copia) → publicar condicionado a la revisión
        opciones: fichero, bloqueo?, vacio(), copias  ·   cambiar(fn, { base }): con base (revisión sobre la que se editó),
        si otro guardó entre medias no se escribe: queda un conflicto y se recarga. Sin base, fn se aplica a lo actual.
     motor 'coleccion': abrirColeccion (un sobre por elemento)
        opciones: colecciones (las que se vigilan)   ·   cambiar({ ruta, datos } | { ruta, borrar: true })
   Común: iniciar() · parar() · leer() · sincronizar() · estado { fase, revision, ultimaLectura, error, pendientes } ·
   conflictos [{ id, modulo, que, mia, suya, por, fecha }] · resolver(id, eleccion) · on('cambio'|'estado'|'conflicto', cb) ·
   publicarResumen(r) · sondeo (el del motor común: tick, pronto…).
   opciones.sondeo: { intervalo, ahora, oculto } (pruebas). El modo 'copia' (Planificación) llega en la 2.0.15.
   ===================================================================== */
import { SincronizadorDocumento, LocalMemoria, conBloqueo, unir } from './documento.js';
import { abrirColeccion } from './coleccion.js';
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
  const a = base(o), s = new SincronizadorDocumento({ io: o.io, local: o.local || new LocalMemoria(), ident: o.ident, carpeta: o.carpeta, modelo: o.modelo, fichero: o.fichero, ...(o.bloqueo ? { bloqueo: o.bloqueo } : {}), sondeo: o.sondeo?.intervalo || 15000 });
  let nConf = 0;
  const reflejar = () => {
    const e = s.estado;
    Object.assign(a.estado, { fase: e.publicando ? 'guardando' : FASE_SINCRONIZADOR[e.fase] || 'error', revision: e.revision, error: e.error, pendientes: s.pendientes.length, ultimaLectura: s.sondeo$?.estado('documento')?.ultimaLectura ?? a.estado.ultimaLectura });
    a.conflictos = s.conflictos.map(c => normalizarConflicto(o.modulo, c));
    a.emitir('cambio'); a.emitir('estado', a.estado);
    if (a.conflictos.length > nConf) a.emitir('conflicto', a.conflictos.at(-1));
    nConf = a.conflictos.length;
  };
  s.addEventListener('cambio', reflejar);
  return Object.assign(a, {
    sincronizador: s,
    async iniciar() { await s.iniciar(); reflejar(); await s.arrancarSondeo(o.sondeo || {}); a.sondeo = s.sondeo$; return a; },
    parar() { s.pararSondeo(); },
    leer: () => s.vista,
    cambiar: op => s.encolar(op),
    async sincronizar() { await s.publicar(); reflejar(); },
    resolver: (id, eleccion) => s.resolver(id, eleccion),
  });
}

function directo(o) {
  const a = base(o), fichero = o.fichero, bloqueo = o.bloqueo || fichero + '.lock', ruta = unir(o.carpeta, fichero);
  let doc = null, huella = '', red = true;
  const fase = () => a.conflictos.length ? 'conflicto' : !red ? 'sin-conexion' : doc ? 'ok' : 'sin-datos';
  const avisar = () => { a.estado.fase = fase(); a.estado.revision = doc?.revision || 0; a.emitir('estado', a.estado); };
  async function leerFichero() {
    try {
      const l = await o.io.leer(ruta); red = true; a.estado.error = null; a.estado.ultimaLectura = ahora();
      const h = l ? `${l.m}:${l.t}` : '';
      if (h !== huella) { huella = h; doc = l ? JSON.parse(l.texto) : null; avisar(); a.emitir('cambio'); } else avisar();
    } catch (e) { red = false; a.estado.error = String(e?.message || e); avisar(); throw e; }
  }
  return Object.assign(a, {
    async iniciar() {
      await leerFichero().catch(() => {});
      a.sondeo = crearSondeo({ intervalo: 8000, ...o.sondeo, tareas: [{ id: 'documento', leer: leerFichero }] });
      await a.sondeo.iniciar(); return a;
    },
    parar() { a.sondeo?.parar(); },
    leer: () => doc && clone(doc),
    async sincronizar() { await leerFichero(); },
    /* Devuelve { escrito: true, doc } o { escrito: false, conflicto }. */
    async cambiar(fn, { base: revBase } = {}) {
      const r = await conBloqueo(o.io, o.carpeta, bloqueo, o.ident, async token => {
        const l = await o.io.leer(ruta), actual = l ? JSON.parse(l.texto) : null;
        if (revBase != null && (actual?.revision || 0) !== revBase) {
          return { escrito: false, conflicto: { id: `${ahora().replace(/[:.]/g, '-')}-${o.ident.equipo || ''}`, modulo: o.modulo, que: fichero, mia: null, suya: actual, por: actual?.publicadoPor?.cuenta || '', fecha: actual?.actualizado || ahora() } };
        }
        const d = actual ? clone(actual) : (o.vacio ? o.vacio() : {});
        await fn(d); d.revision = (actual?.revision || 0) + 1; d.actualizado = ahora(); d.publicadoPor = { cuenta: o.ident.cuenta, sello: token };
        await o.io.publicar(o.carpeta, fichero, bloqueo, token, actual?.revision ?? 0, JSON.stringify(d, null, 1), o.copias ?? 50);
        return { escrito: true, doc: d };
      }, { mensaje: t => `${o.modulo} está ocupado por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` });
      if (!r.escrito) { a.conflictos.push(r.conflicto); avisar(); a.emitir('conflicto', r.conflicto); }
      huella = ''; await leerFichero().catch(() => {});
      return r;
    },
    /* El conflicto de un documento entero no se fusiona: tras recargar, se descarta del registro. */
    async resolver(id) { a.conflictos = a.conflictos.filter(c => c.id !== id); avisar(); },
  });
}

function coleccion(o) {
  const a = base(o);
  const avisar = () => { a.estado.fase = a.conflictos.length ? 'conflicto' : c.estado.errorLectura ? 'sin-conexion' : 'ok'; a.estado.error = c.estado.error || null; a.estado.ultimaLectura = c.estado.ultimaLectura; a.emitir('estado', a.estado); };
  const c = abrirColeccion(o.io, o.carpeta, {
    quien: () => o.ident.cuenta, cliente: o.ident.equipo || '', sondeoMs: 2 ** 30,   // el sondeo es el común, no el propio
    alConflicto: r => { const n = normalizarConflicto(o.modulo, r); a.conflictos.push(n); avisar(); a.emitir('conflicto', n); },
    alCambioEstado: () => avisar(),
  });
  const quitar = [];
  return Object.assign(a, {
    coleccion: c,
    async iniciar() {
      for (const col of o.colecciones || []) quitar.push(c.collection(col).onSnapshot(s => { if (s.docChanges().length) a.emitir('cambio', { coleccion: col, cambios: s.docChanges() }); }, () => avisar()));
      a.sondeo = crearSondeo({ intervalo: 3000, ...o.sondeo, tareas: [{ id: 'coleccion', leer: async () => {
        await c.pollNow(); avisar(); if (c.estado.errorLectura) throw new Error(c.estado.error || 'Sin conexión con la carpeta');
      } }] });
      await a.sondeo.iniciar(); return a;
    },
    parar() { a.sondeo?.parar(); quitar.splice(0).forEach(f => f()); c.parar(); },
    leer: () => c,
    async sincronizar() { await c.pollNow(); avisar(); },
    async cambiar({ ruta, datos, borrar }) { const d = c.doc(ruta); await (borrar ? d.delete() : d.set(datos)); avisar(); },
    async resolver(id) { a.conflictos = a.conflictos.filter(x => x.id !== id); avisar(); },
  });
}

export function abrirAlmacen(o) {
  if (o.motor === 'coleccion') return coleccion(o);
  if (o.motor === 'documento' && o.modo === 'operaciones') return operaciones(o);
  if (o.motor === 'documento' && (o.modo || 'directo') === 'directo') return directo(o);
  throw new Error(`abrirAlmacen: motor o modo desconocido (${o.motor}/${o.modo})`);
}
