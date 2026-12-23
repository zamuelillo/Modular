/* =====================================================================
   Vértice · Arquitectura — asignación de lo lógico a lo físico (L4-P4), sin DOM.
   Un recurso realiza una actividad por una función que «ejecuta», directamente o implementando un servicio que la
   soporta; un nodo «se asigna a» los recursos donde está.
   - matrizActividades, matrizNodos: las tablas de la pantalla Asignación.
   - huecos: avisos (no bloquean) de lo que falta por asignar.
   - asignarActividad, asignarNodo: escriben en el almacén y devuelven los cambios para un único paso de deshacer.
   ===================================================================== */
import { esExterno, llevaInformacion, CAPAS_FUNCION } from './catalogo.js';
import { relacionPermitida } from './modelo.js';
import { indice, alta, baja, porCodigo, etiqueta } from './flujos.js';
import { gobernados } from './decisiones.js';

const ACTIVOS = ['recurso', 'software', 'plataforma', 'rol'];

/* Índice con solo relaciones permitidas entre los tipos de sus extremos, y las consultas propias de la asignación. */
function indiceAsignacion(M) {
  const I = indice(M), el = id => M.elementos.get(id);
  const buena = r => relacionPermitida(r.tipo, el(r.de).tipo, el(r.a).tipo);
  const hacia = (tipo, id) => I.de(tipo, id).filter(buena).map(r => el(r.a)), desde = (tipo, id) => I.a(tipo, id).filter(buena).map(r => el(r.de));
  const vivos = (...tipos) => [...M.elementos.values()].filter(e => tipos.includes(e.tipo) && e.estado !== 'Retirado').sort(porCodigo);
  return { ...I, hacia, desde, vivos, recursos: vivos(...ACTIVOS) };
}

/* Quién realiza una actividad: Map<idRecurso, { funciones, directa, servicios }>. */
function realizadores(I, actividadId) {
  const out = new Map(), celda = id => { if (!out.has(id)) out.set(id, { funciones: [], directa: false, servicios: [] }); return out.get(id); };
  for (const x of I.desde('realiza', actividadId)) {
    if (x.tipo === 'funcion') for (const r of I.desde('ejecuta', x.id)) celda(r.id).funciones.push(x);
    else celda(x.id).directa = true;
  }
  for (const s of I.desde('soporta', actividadId)) for (const r of I.desde('implementa', s.id)) celda(r.id).servicios.push(s);
  for (const c of out.values()) { c.funciones.sort(porCodigo); c.servicios.sort(porCodigo); }
  return out;
}

const conHueco = (M, regla) => new Set(huecos(M).filter(h => h.regla === regla).map(h => h.elemento));
export function matrizActividades(M) {
  const I = indiceAsignacion(M), sin = conHueco(M, 'actividad-sin-recurso');
  return { recursos: I.recursos, filas: I.vivos('actividad').map(actividad => {
    const quien = realizadores(I, actividad.id);
    return { actividad, celdas: I.recursos.map(r => quien.get(r.id) || { funciones: [], directa: false, servicios: [] }), hueco: sin.has(actividad.id) };
  }) };
}
export function matrizNodos(M) {
  const I = indiceAsignacion(M), sin = conHueco(M, 'nodo-sin-recurso');
  return { recursos: I.recursos, filas: I.vivos('nodo').map(nodo => {
    const en = new Set(I.hacia('asigna', nodo.id).map(r => r.id));
    return { nodo, celdas: I.recursos.map(r => en.has(r.id)), hueco: sin.has(nodo.id) };
  }) };
}

/* ids que contienen o componen a `id` (todos los niveles), con él mismo. */
function conjunto(I, id) {
  const out = new Set([id]);
  for (const paso of [x => I.desde('descompone', x), x => I.hacia('descompone', x)]) {
    const vistos = new Set([id]);
    for (const x of vistos) for (const e of paso(x)) { vistos.add(e.id); out.add(e.id); }
  }
  return out;
}
/* ¿Unen esas conexiones alguno de los recursos de `desde` con alguno de los de `hasta`? Admite saltos intermedios. */
function llega(I, desde, hasta, conexiones) {
  const alcanzado = new Set(desde.flatMap(r => [...conjunto(I, r)])), quedan = new Set(conexiones.map(k => I.extremos(k.id)));
  for (let avanza = true; avanza;) {
    avanza = false;
    for (const ex of quedan) if (ex.some(x => alcanzado.has(x))) { ex.forEach(x => conjunto(I, x).forEach(y => alcanzado.add(y))); quedan.delete(ex); avanza = true; }
  }
  return hasta.some(r => alcanzado.has(r));
}

export function huecos(M) {
  const I = indiceAsignacion(M), out = [];
  const poner = (regla, e, texto) => out.push({ regla, elemento: e.id, texto, nivel: 'aviso' });
  /* Con hijos cuentan los hijos; un hijo vale si vale alguno de sus padres (a cualquier nivel). */
  const tieneHijos = e => I.hacia('descompone', e.id).length > 0;
  const cubierto = (e, vale) => { const vistos = new Set([e]); for (const x of vistos) { if (vale(x)) return true; I.desde('descompone', x.id).forEach(p => vistos.add(p)); } return false; };

  if (I.recursos.length) {
    for (const a of I.vivos('actividad')) if (!tieneHijos(a) && !cubierto(a, x => realizadores(I, x.id).size > 0)) poner('actividad-sin-recurso', a, `Ningún recurso realiza la actividad ${etiqueta(a)}.`);
    for (const n of I.vivos('nodo')) if (!esExterno(n) && !tieneHijos(n) && !cubierto(n, x => I.hacia('asigna', x.id).length > 0)) poner('nodo-sin-recurso', n, `El nodo ${etiqueta(n)} no está asignado a ningún recurso.`);
  }
  const conFlujos = new Set(I.conexiones().filter(k => I.transportados(k.id).length || !llevaInformacion(k)).flatMap(k => I.extremos(k.id)));
  const util = r => conFlujos.has(r.id) || I.desde('asigna', r.id).length > 0 || ['implementa', 'realiza', 'ejecuta'].some(t => I.hacia(t, r.id).length > 0);
  const decididos = gobernados(M);
  for (const r of I.recursos) if (!decididos.has(r.id) && !esExterno(r) && !tieneHijos(r) && !cubierto(r, util)) poner('recurso-sin-servicio', r, `${etiqueta(r)} no tiene asignación lógica: no implementa ningún servicio, no realiza ninguna actividad ni ejecuta ninguna función, no aloja ningún nodo ni lleva flujos.`);

  for (const f of I.vivos('funcion')) {
    if (tieneHijos(f)) continue;
    const falta = [cubierto(f, x => I.desde('ejecuta', x.id).length > 0) ? '' : 'recurso que la ejecute', cubierto(f, x => I.hacia('realiza', x.id).length > 0) ? '' : 'actividad que realice'].filter(Boolean);
    if (falta.length) poner('funcion-incompleta', f, `La función ${etiqueta(f)} no tiene ${falta.join(' ni ')}.`);
  }
  for (const a of I.vivos('actividad')) for (const [id, c] of realizadores(I, a.id))
    if (c.directa && !c.funciones.length) poner('realizacion-directa', a, `${etiqueta(M.elementos.get(id))} realiza la actividad ${etiqueta(a)} directamente, sin función de recurso.`);

  for (const f of I.flujos()) {
    const ks = I.enlaces(f.id), donde = ns => ns.flatMap(n => I.hacia('asigna', n).map(r => r.id)), de = donde(I.emisores(f.id)), a = donde(I.receptores(f.id));
    if (ks.length && de.length && a.length && !llega(I, de, a, ks)) poner('flujo-no-llega', f, `Las conexiones del flujo ${etiqueta(f)} no unen los recursos de su nodo origen con los de su nodo destino.`);
  }
  return out;
}

/* Lo que se puede marcar en una celda: las funciones que ya ejecuta el recurso o que ya realizan la actividad.
   `fija`: compartida por otros recursos y otras actividades a la vez; quitarla aquí cambiaría otras celdas. */
export function opcionesCelda(M, actividadId, recursoId) {
  const I = indiceAsignacion(M), fs = new Map();
  for (const f of [...I.hacia('ejecuta', recursoId), ...I.desde('realiza', actividadId)]) if (f.tipo === 'funcion') fs.set(f.id, f);
  const funciones = [...fs.values()].sort(porCodigo).map(funcion => {
    const as = I.hacia('realiza', funcion.id), rs = I.desde('ejecuta', funcion.id);
    const otrasActividades = as.filter(x => x.id !== actividadId).sort(porCodigo), otrosRecursos = rs.filter(x => x.id !== recursoId).sort(porCodigo);
    const marcada = as.some(x => x.id === actividadId) && rs.some(x => x.id === recursoId);
    return { funcion, marcada, otrasActividades, otrosRecursos, fija: marcada && !!otrasActividades.length && !!otrosRecursos.length };
  });
  return { directa: I.desde('realiza', actividadId).some(x => x.id === recursoId), funciones };
}

/* Capa propuesta para una función nueva según quién la ejecuta. */
export const capaPropuesta = r => r?.tipo === 'software' ? 'Aplicación' : r?.tipo === 'rol' ? 'Negocio' : CAPAS_FUNCION[0];

function escritor(almacen) {
  const cambios = [], M = almacen.modelo();
  const existe = id => { const e = M.elementos.get(id); if (!e || e.estado === 'Retirado') throw new Error('Un elemento de la asignación ya no existe o está retirado'); return e; };
  const iguales = (tipo, de, a) => [...almacen.modelo().relaciones.values()].filter(r => r.tipo === tipo && r.de === de && r.a === a);
  return { cambios, existe,
    async poner(tipo, de, a) { if (!iguales(tipo, de, a).length) cambios.push(alta('relacion', await almacen.crearRelacion({ tipo, de, a }))); },
    async quitar(tipo, de, a) { for (const r of iguales(tipo, de, a)) { await almacen.borrarRelacion(r.id); cambios.push(baja(r)); } } };
}

/* Solo se escribe lo que se pide cambiar: `poner` y `quitar` son ids de función; `nueva`, { nombre, capaFuncion };
   `directa`, true, false o undefined (no tocar). Lo que otro añadió mientras tanto se queda. */
export async function asignarActividad(almacen, { actividad, recurso, poner = [], quitar = [], nueva = null, directa }) {
  await almacen.pollNow();
  const E = escritor(almacen); [actividad, recurso, ...poner].forEach(E.existe);
  const fuera = opcionesCelda(almacen.modelo(), actividad, recurso).funciones.filter(o => o.marcada && quitar.includes(o.funcion.id));
  const fija = fuera.find(o => o.fija);
  if (fija) throw new Error(`La función ${etiqueta(fija.funcion)} también es de otras celdas: quítala desde su ficha`);
  if (nueva) {
    const f = await almacen.crearElemento({ tipo: 'funcion', nombre: nueva.nombre, atributos: { capaFuncion: nueva.capaFuncion } });
    E.cambios.push(alta('elemento', f)); poner = [...poner, f.id];
  }
  for (const f of poner) { await E.poner('ejecuta', recurso, f); await E.poner('realiza', f, actividad); }
  for (const o of fuera) await (o.otrasActividades.length ? E.quitar('realiza', o.funcion.id, actividad) : E.quitar('ejecuta', recurso, o.funcion.id));
  if (directa === true) await E.poner('realiza', recurso, actividad);
  if (directa === false) await E.quitar('realiza', recurso, actividad);
  return { cambios: E.cambios };
}

export async function asignarNodo(almacen, { nodo, recurso, poner }) {
  await almacen.pollNow();
  const E = escritor(almacen);
  if (poner) { E.existe(nodo); E.existe(recurso); await E.poner('asigna', nodo, recurso); }
  else await E.quitar('asigna', nodo, recurso);
  return { cambios: E.cambios };
}
