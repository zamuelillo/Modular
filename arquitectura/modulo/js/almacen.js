/* =====================================================================
   Vértice · Arquitectura — almacén del modelo sobre la colección del motor.
   Un fichero JSON por elemento / relación / vista en <carpeta>/arquitectura/vertice/{elementos,relaciones,vistas,acuerdos,decisiones,presupuestos,excepciones}/.
   Mantiene el modelo M en memoria (ver modelo.js) al día con los cambios propios y de otros equipos.
   ===================================================================== */
import { acotar } from './disposicion.js';
import { abrirColeccion, estable, nombreFichero } from '../../../motor/almacen/coleccion.js';
import { carpetaDatos } from '../../../motor/modulos.js';
import { ErrorCambiado } from '../../../motor/deshacer.js';
import { siguienteId, relacionPermitida, cierraCiclo, usosDe, reabrirSiCambia, fusionarVista, fusionarPosiciones } from './modelo.js';
import { esEnlaceDirecto } from './catalogo.js';
import { esAdr, cerrado, firmaAdr } from './decisiones.js';

const COLECCIONES = { elementos: 'elementos', relaciones: 'relaciones', vistas: 'vistas', acuerdos: 'acuerdos', decisiones: 'decisiones', presupuestos: 'presupuestos', excepciones: 'excepciones' };
const MAX_INTENTOS = 5;
const MSG_CIRCULO = 'Cerraría un círculo: un elemento acabaría siendo un tipo de sí mismo';
const MSG_CONFLICTO_ELEMENTO = 'Otro usuario cambió este elemento; revisa Conflictos';
const MSG_CONFLICTO_VISTA = 'Otro usuario cambió esta vista; revisa Conflictos';
const MSG_CONFLICTO_ACUERDO = 'Otro usuario cambió este documento; revisa Conflictos';
const copia = o => JSON.parse(JSON.stringify(o));
/* Error de conflicto con otro usuario: `conflicto` lo distingue de otros errores y `conflictos` da los ids de los registros
   que dejó esta operación en conflictos/ (para poder quitarlos si luego se resuelve). */
const errorConflicto = (msg, ids = []) => Object.assign(new Error(msg), { conflicto: true, conflictos: ids });
/* Nombre de fichero de un registro de conflicto: sin rutas, sin «:» (flujo alternativo en NTFS) ni caracteres de control. */
const ID_CONFLICTO = /^[A-Za-z0-9_~ -][A-Za-z0-9._~ -]*$/;

/* Bloqueo de altas: caduca a los `ttl` ms y se espera hasta intentos × espera ms (más que el ttl: un bloqueo
   abandonado caduca antes de rendirse). Se renueva entre intentos de alta. */
const BLOQUEO = { ttl: 15000, intentos: 170, espera: 100 };
const MAX_POR_RUTA = 10;
const MSG_OCUPADO = 'Otro usuario está dando de alta en este proyecto o la carpeta compartida no responde; vuelve a intentarlo en unos segundos';

/* abrirModelo(io, P, { quien, cliente, alCambio, alConflicto, sondeoMs, bloqueo }) → Promise<Almacen>
   Se resuelve cuando la carga inicial de las siete colecciones ha terminado. */
const MAX_MOVER = 3;
const MSG_MOVER = 'Otro usuario estaba cambiando esta vista a la vez; vuelve a mover la caja';
const espera = ms => new Promise(r => setTimeout(r, ms));

export async function abrirModelo(io, P, { quien = () => '', cliente = '', alCambio = () => {}, alConflicto = () => {}, sondeoMs = 3000, bloqueo = BLOQUEO } = {}) {
  const M = { elementos: new Map(), relaciones: new Map(), vistas: new Map(), acuerdos: new Map(), decisiones: new Map(), presupuestos: new Map(), excepciones: new Map() };
  /* Conflictos del motor, numerados y por ruta: una escritura mira solo los llegados a su ruta desde que empezó.
     Se guardan los últimos de cada ruta: acotado por el número de documentos, nunca se pierde el de una escritura en curso. */
  let nConflictos = 0;
  const porRuta = new Map();
  const anotar = (k, id) => { const l = porRuta.get(k) || []; l.push({ n: ++nConflictos, id }); if (l.length > MAX_POR_RUTA) l.shift(); porRuta.set(k, l); };
  const desde = (n, k) => (porRuta.get(k) || []).filter(x => x.n > n).map(x => x.id);
  /* Rutas cuyo conflicto no se avisa: altas (colisión de id) y movimientos de cajas (se reintentan fusionando por caja). */
  const creando = new Set();
  let parado = false;

  /* En el escritorio, sin proyecto elegido la ruta saldría de la raíz del disco (y fuera del ámbito permitido). */
  if (!String(P ?? '').trim()) throw new Error('No hay ningún proyecto abierto: elígelo o créalo en la pantalla inicial.');
  const col = abrirColeccion(io, carpetaDatos(P, 'arquitectura'), {
    quien, cliente, sondeoMs,
    alConflicto(r) {
      anotar(r.k, r.id);
      if (creando.has(r.k)) { io.borrar(col.base + '/conflictos/' + r.id + '.json').catch(() => {}); return; }
      alConflicto(r);
    },
  });

  function aplicar(nombre, snap) {
    const mapa = M[nombre]; let hubo = false;
    for (const c of snap.docChanges()) {
      const id = c.doc.id;
      if (c.type === 'removed') { if (mapa.delete(id)) hubo = true; continue; }
      const d = c.doc.data(), previo = mapa.get(id);
      if (previo && estable(previo) === estable(d)) continue;
      mapa.set(id, d); hubo = true;
    }
    if (hubo && !parado) alCambio();
  }

  await Promise.all(Object.values(COLECCIONES).map(nombre => new Promise((ok, ko) => {
    let primera = true;
    col.collection(nombre).onSnapshot(snap => { aplicar(nombre, snap); if (primera) { primera = false; ok(); } },
      e => { if (primera) { primera = false; ko(new Error('No se pudo leer la colección ' + nombre + (col.estado.error ? ': ' + col.estado.error : e && e.code ? ' (' + e.code + ')' : ''))); } });
  }))).catch(e => { col.parar(); throw e; });

  const ruta = (nombre, id) => nombre + '/' + id;
  const cambio = () => { if (!parado) alCambio(); };

  /* Escribe un documento; devuelve null si se guardó o los ids de los conflictos que dejó. */
  async function escribir(nombre, obj) {
    const p = ruta(nombre, obj.id), antes = nConflictos;
    await col.doc(p).set(obj);
    const ids = desde(antes, p);
    if (ids.length) return ids;
    M[nombre].set(obj.id, copia(obj)); cambio();
    return null;
  }

  /* Borra un documento; devuelve null si se borró o los ids de los conflictos que dejó. */
  async function borrarDoc(nombre, id) {
    const p = ruta(nombre, id), antes = nConflictos;
    await col.doc(p).delete();
    const ids = desde(antes, p);
    if (ids.length) return ids;
    M[nombre].delete(id); cambio();
    return null;
  }

  /* Alta con id libre: prueba el siguiente número si el id ya existe o si otro equipo lo escribió a la vez. */
  async function crear(nombre, tipoOPrefijo, construir) {
    const probados = [];
    /* El motor no escribe de forma atómica: dos equipos que leen «no existe» a la vez se pisarían.
       Se serializan las altas con un bloqueo corto en la carpeta compartida. */
    const dirBloqueo = col.base + '/altas', bq = await io.bloquear(dirBloqueo, 'alta.lock', quien() || 'arquitectura', cliente, bloqueo.ttl, bloqueo.intentos, bloqueo.espera);
    if (!bq.obtenido) throw new Error(MSG_OCUPADO);
    /* Sin renovación (caducó y otro equipo lo tomó, o la carpeta falla) no se sigue: dos altas a la vez darían el mismo id. */
    const renovar = async () => { if (await io.renovar(dirBloqueo, 'alta.lock', bq.token).catch(() => false) === false) throw new Error(MSG_OCUPADO); };
    try {
      return await intentarAlta(nombre, tipoOPrefijo, construir, probados, renovar);
    } finally { await io.liberar(dirBloqueo, 'alta.lock', bq.token).catch(() => {}); }
  }

  /* Alta con un id fijo (rehacer): bajo el mismo bloqueo; si el id ya está ocupado, ErrorCambiado. */
  async function restaurar(nombre, obj) {
    if (!['elementos', 'relaciones'].includes(nombre) || !obj?.id) throw new Error('Nada que restaurar');
    if (nombre === 'relaciones') {
      const ed = M.elementos.get(obj.de), ea = M.elementos.get(obj.a);
      /* Un enlace directo antiguo («se conecta con» entre recursos) se puede reponer al deshacer su conversión. */
      if (!ed || !ea || !(relacionPermitida(obj.tipo, ed.tipo, ea.tipo) || esEnlaceDirecto(obj, M))) throw new ErrorCambiado('falta un extremo de la relación');
      if (cierraCiclo(M, obj)) throw new ErrorCambiado(MSG_CIRCULO);
    }
    const dirBloqueo = col.base + '/altas', bq = await io.bloquear(dirBloqueo, 'alta.lock', quien() || 'arquitectura', cliente, bloqueo.ttl, bloqueo.intentos, bloqueo.espera);
    if (!bq.obtenido) throw new Error(MSG_OCUPADO);
    try {
      const p = ruta(nombre, obj.id);
      if (M[nombre].has(obj.id) || (await col.doc(p).get()).exists || await io.leer(col.base + '/' + nombre + '/' + nombreFichero(obj.id))) throw new ErrorCambiado('ese identificador ya está ocupado');
      creando.add(p);
      const antes = nConflictos;
      try { await col.doc(p).set(copia(obj)); } finally { creando.delete(p); }
      if (desde(antes, p).length) throw new ErrorCambiado('ese identificador ya está ocupado');
      M[nombre].set(obj.id, copia(obj)); cambio();
      return copia(obj);
    } finally { await io.liberar(dirBloqueo, 'alta.lock', bq.token).catch(() => {}); }
  }

  async function intentarAlta(nombre, tipoOPrefijo, construir, probados, renovar) {
    for (let i = 0; i < MAX_INTENTOS; i++) {
      if (i) await renovar();
      /* El id de un borrado con ICD, contrato o ADR no se reutiliza: el nuevo heredaría su documento. */
      const id = siguienteId(tipoOPrefijo, [...M[nombre].keys(), ...[...M.acuerdos.values()].flatMap(a => a.extremos), ...[...M.decisiones.values()].flatMap(d => d.elementos || []), ...[...M.presupuestos.values()].flatMap(p => p.partidas.map(x => x.elemento)), ...probados]), p = ruta(nombre, id);
      probados.push(id);
      /* Ocupado si hay cualquier fichero con ese id, aunque esté dañado o a medio sincronizar: no se pisa. */
      if ((await col.doc(p).get()).exists || await io.leer(col.base + '/' + nombre + '/' + nombreFichero(id))) continue;
      const obj = construir(id);
      creando.add(p);
      const antes = nConflictos;
      try { await col.doc(p).set(obj); } finally { creando.delete(p); }
      if (desde(antes, p).length) continue;
      M[nombre].set(id, copia(obj)); cambio();
      return copia(obj);
    }
    throw new Error('No se pudo asignar un identificador');
  }

  /* Edición desfasada (Ruling 13): el objeto que se guarda trae el `rev` que tenía al leerse; si ya no es el
     actual (otro lo cambió o lo borró y el sondeo lo trajo), es un conflicto: se anota como los del motor y se avisa. */
  const desfasado = (obj, previo) => !previo || (obj.rev || 0) !== (previo.rev || 0);
  async function conflictoDesfase(nombre, mia, suya) {
    const ts = new Date().toISOString(), id = ts.replace(/[:.]/g, '-') + '-' + cliente + '-rev';
    const rec = { k: ruta(nombre, mia.id), accion: 'guardar', por: quien(), ts, mia: copia(mia), suya: suya ? copia(suya) : null, suyaPor: '', suyaTs: '' };
    try { await io.escribir(col.base + '/conflictos/' + id + '.json', JSON.stringify(rec, null, 1)); } catch { }
    if (!parado) alConflicto({ id, ...rec });
    return [id];
  }

  /* Escribe una vista con el rev siguiente; un cambio de contenido en una vista aprobada la reabre (Ruling 15).
     Devuelve { obj } o { conflictos }. */
  async function escribirVista(v) {
    const previo = M.vistas.get(v.id);
    const obj = reabrirSiCambia(previo, { ...copia(v), rev: Math.max(previo?.rev || 0, v.rev || 0) + 1 });
    /* Una caja que sale de la vista pierde su posición (si vuelve, se coloca sola). */
    if (obj.posiciones) obj.posiciones = Object.fromEntries(Object.entries(obj.posiciones).filter(([id]) => (obj.elementos || []).includes(id)));
    const ids = await escribir('vistas', obj);
    return ids ? { conflictos: ids } : { obj };
  }

  /* Un documento de id conocido. El alta va bajo el bloqueo de altas: si otro lo acaba de abrir, no se pisa. */
  async function guardarDocumento(nombre, ac, { forzar = false } = {}) {
    const previo = M[nombre].get(ac.id), obj = { ...copia(ac), rev: Math.max(previo?.rev || 0, ac.rev || 0) + 1 };
    const guardar = async () => { const ids = await escribir(nombre, obj); if (ids) throw errorConflicto(MSG_CONFLICTO_ACUERDO, ids); return copia(obj); };
    if (!previo && !ac.rev) {
      const dirBloqueo = col.base + '/altas', bq = await io.bloquear(dirBloqueo, 'alta.lock', quien() || 'arquitectura', cliente, bloqueo.ttl, bloqueo.intentos, bloqueo.espera);
      if (!bq.obtenido) throw new Error(MSG_OCUPADO);
      try {
        if (await io.leer(col.base + '/' + nombre + '/' + nombreFichero(ac.id))) throw errorConflicto('Otro usuario acaba de abrir este documento');
        return await guardar();
      } finally { await io.liberar(dirBloqueo, 'alta.lock', bq.token).catch(() => {}); }
    }
    if (!forzar && desfasado(ac, previo)) throw errorConflicto(MSG_CONFLICTO_ACUERDO, await conflictoDesfase(nombre, ac, previo));
    return guardar();
  }

  const almacen = {
    modelo: () => M,

    crearElemento: ({ tipo, codigo = '', nombre = '', descripcion = '', capaC3 = '', estado = 'Propuesto', atributos = {} }) =>
      crear('elementos', tipo, id => ({ id, tipo, codigo, nombre, descripcion, capaC3, estado, atributos: { ...atributos }, rev: 1 })),

    /* forzar: guarda aunque el rev esté desfasado («Aplicar mi versión»). */
    async guardarElemento(el, { forzar = false } = {}) {
      const previo = M.elementos.get(el.id);
      if (!forzar && desfasado(el, previo)) throw errorConflicto(MSG_CONFLICTO_ELEMENTO, await conflictoDesfase('elementos', el, previo));
      const rev = Math.max(previo?.rev || 0, el.rev || 0) + 1;
      const obj = { ...copia(el), rev };
      const ids = await escribir('elementos', obj);
      if (ids) throw errorConflicto(MSG_CONFLICTO_ELEMENTO, ids);
      return copia(obj);
    },

    async crearRelacion({ tipo, de, a, descripcion = '' }) {
      const ed = M.elementos.get(de), ea = M.elementos.get(a);
      if (!ed || !ea) throw new Error('La relación apunta a un elemento que no existe');
      if (!relacionPermitida(tipo, ed.tipo, ea.tipo)) throw new Error(`Relación «${tipo}» no permitida entre ${ed.tipo} y ${ea.tipo}`);
      if (cierraCiclo(M, { tipo, de, a })) throw new Error(MSG_CIRCULO);
      return crear('relaciones', 'REL', id => ({ id, tipo, de, a, descripcion }));
    },

    crearVista: ({ codigoNaf, nombre = '', proposito = '' }) =>
      crear('vistas', 'VIS', id => ({ id, codigoNaf, nombre, proposito, elementos: [], posiciones: {}, supuestos: '', estado: 'Propuesto', rev: 1 })),

    async guardarVista(v, { forzar = false } = {}) {
      const previo = M.vistas.get(v.id);
      if (!forzar && desfasado(v, previo)) throw errorConflicto(MSG_CONFLICTO_VISTA, await conflictoDesfase('vistas', v, previo));
      const r = await escribirVista(v);
      if (r.conflictos) throw errorConflicto(MSG_CONFLICTO_VISTA, r.conflictos);
      return copia(r.obj);
    },

    /* ICD o contrato (ver acuerdos.js). */
    guardarAcuerdo: (ac, op) => guardarDocumento('acuerdos', ac, op),

    /* ASR o ADR (ver decisiones.js). Un ADR sin id recibe el siguiente ADR-NNNN; el texto de uno aceptado o rechazado no cambia. */
    async guardarDecision(d, op) {
      if (!d.id) return crear('decisiones', 'ADR', id => ({ ...copia(d), id, rev: 1 }));
      const previo = M.decisiones.get(d.id);
      if (previo && cerrado(previo) && (firmaAdr(previo) !== firmaAdr(d) || previo.estado !== d.estado)) throw new Error(`${d.id} ya está ${previo.estado.toLowerCase()} y no se puede cambiar`);
      return guardarDocumento('decisiones', d, op);
    },

    /* Presupuesto (ver presupuestos.js); sin id recibe el siguiente PTO-NNNN. */
    guardarPresupuesto: (p, op) => p.id ? guardarDocumento('presupuestos', p, op) : crear('presupuestos', 'PTO', id => ({ ...copia(p), id, rev: 1 })),

    /* Excepción a un perfil de rigor (ver excepciones.js). */
    guardarExcepcion: (x, op) => guardarDocumento('excepciones', x, op),

    /* Guarda posiciones de cajas {id: {x, y, ts} | null} sin tocar estado, visto bueno ni último autor (disposición,
       no contenido). Ignora ids que no están en la vista. Si otro guardó la vista a la vez, relee y vuelve a fusionar
       por caja (gana el ts más reciente), sin avisos de conflicto; tras 3 intentos, error de conflicto. */
    async moverCajas(vistaId, cambios) {
      const p = ruta('vistas', vistaId);
      for (let i = 0; i < MAX_MOVER; i++) {
        if (i) { await espera(20 * i); await col.pollNow(); }
        const actual = M.vistas.get(vistaId);
        if (!actual) throw new Error('La vista ya no existe');
        const en = new Set(actual.elementos || []);
        const mias = Object.fromEntries(Object.entries(cambios || {}).filter(([id]) => en.has(id))
          .map(([id, q]) => [id, q && { ...q, x: acotar(q.x), y: acotar(q.y) }]));
        const obj = { ...copia(actual), posiciones: fusionarPosiciones(actual.posiciones, mias), rev: (actual.rev || 0) + 1 };
        creando.add(p);
        let ids;
        try { ids = await escribir('vistas', obj); } finally { creando.delete(p); }
        if (!ids) return copia(obj);
      }
      throw errorConflicto(MSG_MOVER, []);    // sus registros ya se borraron: no hay nada que revisar en Conflictos
    },

    /* «Aplicar mi versión» de un conflicto {k, mia}: relee la carpeta y guarda sobre la versión actual.
       Elemento: la mía entera. ICD o contrato: mis datos en borrador, con las versiones aprobadas que haya ahora.
       ASR o ADR: mis datos, propuestos otra vez. Presupuesto: mis datos, sin riesgo aceptado. Excepción: la mía. Vista: fusión con la actual (Ruling 14), nunca quita lo que añadió otro. */
    async aplicarMiVersion(c) {
      const [nombre, id] = String(c.k).split('/');
      if (!c.mia || !id || !['elementos', 'vistas', 'acuerdos', 'decisiones', 'presupuestos', 'excepciones'].includes(nombre)) throw new Error('No hay una versión propia que aplicar');
      await col.pollNow();
      if (nombre === 'elementos') return almacen.guardarElemento(c.mia, { forzar: true });
      if (nombre === 'acuerdos') return almacen.guardarAcuerdo({ ...c.mia, estado: 'Borrador', vistoBueno: null, versiones: M.acuerdos.get(id)?.versiones || c.mia.versiones || [] }, { forzar: true });
      if (nombre === 'presupuestos') return almacen.guardarPresupuesto({ ...c.mia, riesgo: null, porUltimo: quien(), historial: M.presupuestos.get(id)?.historial || c.mia.historial }, { forzar: true });
      if (nombre === 'excepciones') return almacen.guardarExcepcion({ ...c.mia, historial: [...(M.excepciones.get(id)?.historial || []), ...c.mia.historial.slice(-1)] }, { forzar: true });
      if (nombre === 'decisiones') {
        const hoy = M.decisiones.get(id);
        return almacen.guardarDecision({ ...c.mia, estado: 'Propuesto', historial: hoy?.historial || c.mia.historial, ...(esAdr(c.mia) ? { vistoBueno: null, porUltimo: quien() } : { version: null, propuestoPor: quien() }) }, { forzar: true });
      }
      const actual = M.vistas.get(id), f = fusionarVista(actual, c.mia, x => M.elementos.has(x));
      return almacen.guardarVista({ ...f, rev: actual ? actual.rev : f.rev }, { forzar: !actual });
    },

    /* Borra el elemento y sus relaciones, y lo quita de las vistas. Devuelve cuántas relaciones y vistas afectó. */
    async borrarElemento(id) {
      const usos = usosDe(M, id), parada = ids => errorConflicto('Borrado detenido: otro usuario cambió datos relacionados; revisa Conflictos y vuelve a intentarlo', ids);
      for (const r of usos.relaciones) { const ids = await borrarDoc('relaciones', r.id); if (ids) throw parada(ids); }
      for (const v of usos.vistas) {
        const nueva = { ...copia(v), elementos: v.elementos.filter(x => x !== id) };
        if (nueva.posiciones) delete nueva.posiciones[id];
        const r = await escribirVista(nueva); if (r.conflictos) throw parada(r.conflictos);
      }
      const ids = await borrarDoc('elementos', id); if (ids) throw parada(ids);
      return { relaciones: usos.relaciones.length, vistas: usos.vistas.length };
    },

    async borrarRelacion(id) { const ids = await borrarDoc('relaciones', id); if (ids) throw errorConflicto('Otro usuario cambió esta relación; revisa Conflictos', ids); return true; },
    async borrarVista(id) { const ids = await borrarDoc('vistas', id); if (ids) throw errorConflicto(MSG_CONFLICTO_VISTA, ids); return true; },

    /* Quita el registro de un conflicto ya resuelto o descartado de <carpeta>/conflictos/. */
    async olvidarConflicto(c) {
      const id = String(c?.id || '');
      if (!ID_CONFLICTO.test(id)) { console.warn('Registro de conflicto con un nombre no válido; no se borra:', id); return false; }
      try { await io.borrar(col.base + '/conflictos/' + id + '.json'); return true; } catch { return false; }
    },

    restaurar,

    pollNow: () => col.pollNow(),
    estado: col.estado,
    parar() { parado = true; col.parar(); },
  };
  return almacen;
}
