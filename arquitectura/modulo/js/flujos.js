/* =====================================================================
   Vértice · Arquitectura — flujos de información (L3) y conexiones físicas (P3), sin DOM.
   Un flujo es un elemento «informacion»: su nodo origen lo «emite», su nodo destino lo «recibe», y las conexiones
   que lo llevan lo «transportan». Una conexión «se conecta con» exactamente dos recursos, plataformas o aplicaciones.
   - catalogoFlujos, coberturaFlujos, impactoConexiones: las tablas de la pantalla Flujos.
   - bloqueantes: errores que impiden enviar a revisión o aprobar una L3/P3.
   ===================================================================== */
import { CRITICIDADES, HORIZONTE_DEFECTO, COMPONENTES, llevaInformacion, esEnlaceDirecto } from './catalogo.js';

export const porCodigo = (a, b) => String(a.codigo || a.id).localeCompare(String(b.codigo || b.id), 'es', { numeric: true });
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
export const etiqueta = e => `${e.codigo || e.id} «${e.nombre}»`;

/* Índice de relaciones vivas (los dos extremos existen y no están retirados), por tipo y extremo. */
export function indice(M) {
  const vivo = id => { const e = M.elementos.get(id); return e && e.estado !== 'Retirado' ? e : null; };
  const sale = new Map(), entra = new Map();
  const poner = (m, k, r) => { const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); };
  for (const r of M.relaciones.values()) if (vivo(r.de) && vivo(r.a)) { poner(sale, r.tipo + '|' + r.de, r); poner(entra, r.tipo + '|' + r.a, r); }
  const de = (tipo, id) => sale.get(tipo + '|' + id) || [], a = (tipo, id) => entra.get(tipo + '|' + id) || [];
  const el = id => M.elementos.get(id);
  const I = {
    vivo, de, a,
    emisores: f => a('emite', f).map(r => r.de).filter(id => el(id).tipo === 'nodo'),
    receptores: f => de('recibe', f).map(r => r.a).filter(id => el(id).tipo === 'nodo'),
    enlaces: f => a('transporta', f).map(r => el(r.de)).filter(e => e.tipo === 'conexion').sort(porCodigo),
    transportados: k => de('transporta', k).map(r => el(r.a)).filter(e => e.tipo === 'informacion').sort(porCodigo),
    extremos: k => [...a('conecta', k).map(r => r.de), ...de('conecta', k).map(r => r.a)].filter(id => COMPONENTES.includes(el(id).tipo)),
    needline: (x, y) => [...de('intercambia', x).filter(r => r.a === y), ...de('intercambia', y).filter(r => r.a === x)][0]?.id || null,
    flujos: () => [...M.elementos.values()].filter(e => e.tipo === 'informacion' && e.estado !== 'Retirado').sort(porCodigo),
    conexiones: () => [...M.elementos.values()].filter(e => e.tipo === 'conexion' && e.estado !== 'Retirado').sort(porCodigo),
  };
  return I;
}
const atributo = (e, k) => e.atributos?.[k] ?? (k === 'horizonte' ? HORIZONTE_DEFECTO : '');

export function extremosFlujo(M, id) { const I = indice(M); return { emisores: I.emisores(id), receptores: I.receptores(id) }; }
export function extremosConexion(M, id) { return indice(M).extremos(id); }
export function needlineDe(M, id, I = indice(M)) {
  const [e] = I.emisores(id), [r] = I.receptores(id);
  return e && r ? I.needline(e, r) : null;
}

export function catalogoFlujos(M) {
  const I = indice(M);
  return I.flujos().map(f => {
    const [e] = I.emisores(f.id), [r] = I.receptores(f.id);
    const fila = { id: f.id, codigo: f.codigo, nombre: f.nombre, origen: e ? M.elementos.get(e) : null, destino: r ? M.elementos.get(r) : null, needline: needlineDe(M, f.id, I) };
    for (const k of ['contenido', 'sentido', 'criticidad', 'periodicidad', 'latencia', 'volumen', 'clasificacion', 'escenario', 'horizonte']) fila[k] = atributo(f, k);
    return fila;
  });
}

const estadoRutas = n => n === 0 ? 'SIN ASIGNAR' : n === 1 ? '1 ruta' : `${n} rutas (redundante)`;
export function coberturaFlujos(M) {
  const I = indice(M);
  /* Interno: sus dos nodos están en un mismo recurso; no necesita conexión. */
  const donde = ids => ids.flatMap(n => I.de('asigna', n).map(r => r.a));
  const interno = f => { const a = new Set(donde(I.receptores(f))); return donde(I.emisores(f)).some(r => a.has(r)); };
  return I.flujos().map(f => { const enlaces = I.enlaces(f.id); return { flujo: f, enlaces, estado: !enlaces.length && interno(f.id) ? 'INTERNO' : estadoRutas(enlaces.length) }; });
}

const rango = f => CRITICIDADES.indexOf(atributo(f, 'criticidad'));
export function impactoConexiones(M) {
  const I = indice(M);
  const conexiones = I.conexiones().map(k => {
    const flujos = I.transportados(k.id);
    const siCae = flujos.filter(f => I.enlaces(f.id).length === 1).sort((a, b) => rango(b) - rango(a) || porCodigo(a, b));
    return { conexion: k, extremos: I.extremos(k.id).map(id => M.elementos.get(id)), flujos, huerfano: !flujos.length && llevaInformacion(k), siCae };
  });
  const justificados = new Set(conexiones.filter(c => !c.huerfano).flatMap(c => c.extremos.map(e => e.id)));
  const enP3 = new Set([...M.vistas.values()].filter(v => v.codigoNaf === 'P3').flatMap(v => v.elementos || []));
  const recursosHuerfanos = [...enP3].map(id => I.vivo(id)).filter(e => e && COMPONENTES.includes(e.tipo) && !justificados.has(e.id)).sort(porCodigo);
  return { conexiones, recursosHuerfanos };
}

export function bloqueantes(M) {
  const I = indice(M), out = [];
  const poner = (regla, e, texto, relacionados = []) => out.push({ regla, elemento: e.id, texto, nivel: 'error', relacionados });

  const enL3 = new Set([...M.vistas.values()].filter(v => v.codigoNaf === 'L3').flatMap(v => v.elementos || []));
  for (const id of enL3) {
    const n = I.vivo(id);
    if (!n || n.tipo !== 'nodo') continue;
    if (!I.de('intercambia', id).length && !I.a('intercambia', id).length && !I.de('emite', id).length && !I.a('recibe', id).length)
      poner('nodo-aislado', n, `El nodo ${etiqueta(n)} está aislado: no intercambia ni emite o recibe ningún flujo.`);
  }

  const vistos = new Map();       // clave emisor|receptor|información|escenario → primer flujo con ella
  for (const f of I.flujos()) {
    const em = I.emisores(f.id), re = I.receptores(f.id);
    if (em.length !== 1 || re.length !== 1) {
      const falta = !em.length ? 'no tiene nodo origen' : !re.length ? 'no tiene nodo destino' : em.length > 1 ? 'tiene más de un nodo origen' : 'tiene más de un nodo destino';
      poner('flujo-sin-dueno', f, `El flujo ${etiqueta(f)} ${falta}.`, [...em, ...re]);
      continue;
    }
    const [e, r] = [em[0], re[0]], info = norm(atributo(f, 'contenido') || f.nombre), esc = norm(atributo(f, 'escenario'));
    const clave = (x, y) => [x, y, info, esc].join('|');
    const otro = vistos.get(clave(e, r)) || (atributo(f, 'sentido') === 'bidireccional' ? vistos.get(clave(r, e)) : null);
    if (otro) {
      const distinto = ['clasificacion', 'criticidad'].filter(k => atributo(otro, k) !== atributo(f, k));
      if (distinto.length) poner('flujo-contradictorio', f, `El flujo ${etiqueta(f)} contradice a ${etiqueta(otro)}: mismos nodos e información, distinta ${distinto.map(k => k === 'clasificacion' ? 'clasificación' : 'criticidad').join(' y ')}.`, [otro.id, e, r]);
      else poner('flujo-duplicado', f, `El flujo ${etiqueta(f)} duplica a ${etiqueta(otro)}: mismos nodos, información y escenario.`, [otro.id, e, r]);
    } else {
      vistos.set(clave(e, r), f);
      if (atributo(f, 'sentido') === 'bidireccional' && !vistos.has(clave(r, e))) vistos.set(clave(r, e), f);
    }
    const enlaces = I.enlaces(f.id);
    if (atributo(f, 'horizonte') !== 'Objetivo' && enlaces.length && enlaces.every(k => atributo(k, 'horizonte') === 'Objetivo'))
      poner('horizonte-incoherente', f, `El flujo ${etiqueta(f)} es actual, pero todas sus conexiones son solo objetivo: hoy no tiene ruta.`, [e, r, ...enlaces.map(k => k.id)]);
  }

  for (const k of I.conexiones()) {
    const ex = I.extremos(k.id);
    if (ex.length !== 2) poner('conexion-mal-formada', k, `La conexión ${etiqueta(k)} tiene ${ex.length} extremo${ex.length === 1 ? '' : 's'}; debe unir exactamente dos recursos, plataformas o aplicaciones.`, ex);
  }
  return out;
}

/* Map<idNeedline, nº de flujos> para la etiqueta de las flechas de la L3. */
export function flujosPorNeedline(M) {
  const I = indice(M), out = new Map();
  for (const f of I.flujos()) { const id = needlineDe(M, f.id, I); if (id) out.set(id, (out.get(id) || 0) + 1); }
  return out;
}

export function enlacesDirectos(M) {
  return [...M.relaciones.values()].filter(r => esEnlaceDirecto(r, M)).sort((a, b) => String(a.id).localeCompare(String(b.id), 'es', { numeric: true }));
}

/* ---------- Operaciones (escriben en el almacén; devuelven los cambios para un único paso de deshacer) ---------- */
export const alta = (doc, obj, extra = {}) => ({ clave: (doc === 'relacion' ? 'rel:' : 'elem:') + obj.id, doc, antes: undefined, despues: obj, ...extra });
export const baja = r => ({ clave: 'rel:' + r.id, doc: 'relacion', antes: { ...r }, despues: undefined });

/* Flujo nuevo de `emisor` a `receptor` (nodos); si entre ellos no hay needline («intercambia con»), la crea. */
export async function crearFlujo(almacen, { datos, emisor, receptor }) {
  if (!emisor || !receptor || emisor === receptor) throw new Error('El flujo necesita un nodo origen y otro destino distintos');
  const flujo = await almacen.crearElemento({ tipo: 'informacion', codigo: datos.codigo || '', nombre: datos.nombre || '', descripcion: datos.descripcion || '', estado: datos.estado || 'Propuesto', atributos: datos.atributos || {} });
  const cambios = [alta('elemento', flujo)];
  cambios.push(alta('relacion', await almacen.crearRelacion({ tipo: 'emite', de: emisor, a: flujo.id })));
  cambios.push(alta('relacion', await almacen.crearRelacion({ tipo: 'recibe', de: flujo.id, a: receptor })));
  if (!indice(almacen.modelo()).needline(emisor, receptor)) cambios.push(alta('relacion', await almacen.crearRelacion({ tipo: 'intercambia', de: emisor, a: receptor })));
  return { flujo, cambios };
}

/* Deja exactamente `cnxIds` como conexiones que transportan el flujo. */
export async function asignarConexiones(almacen, flujoId, cnxIds) {
  await almacen.pollNow();
  const quiero = new Set(cnxIds), cambios = [];
  const actuales = [...almacen.modelo().relaciones.values()].filter(r => r.tipo === 'transporta' && r.a === flujoId);
  for (const r of actuales) if (!quiero.has(r.de)) { await almacen.borrarRelacion(r.id); cambios.push(baja(r)); }
  const tiene = new Set(actuales.map(r => r.de));
  for (const k of cnxIds) if (!tiene.has(k)) cambios.push(alta('relacion', await almacen.crearRelacion({ tipo: 'transporta', de: k, a: flujoId })));
  return { cambios };
}

/* Cada «se conecta con» directa A→B pasa a A → CNX-n → B; la conexión entra en todas las P3 que tienen sus dos extremos
   (o, si ninguna, en la primera que tenga uno). */
export async function convertirEnlacesDirectos(almacen, { quien = () => '' } = {}) {
  await almacen.pollNow();
  const M = almacen.modelo(), cambios = [], creados = [];
  let n = Math.max(0, ...[...M.elementos.values()].map(e => /^CNX-(\d+)$/.exec(e.codigo || '')?.[1]).filter(Boolean).map(Number));
  const p3 = [...M.vistas.values()].filter(v => v.codigoNaf === 'P3').sort((a, b) => a.id < b.id ? -1 : 1);
  for (const r of enlacesDirectos(M)) {
    const a = M.elementos.get(r.de), b = M.elementos.get(r.a);
    const k = await almacen.crearElemento({ tipo: 'conexion', codigo: 'CNX-' + (++n), nombre: `${a.codigo || a.nombre} – ${b.codigo || b.nombre}`, descripcion: r.descripcion || '', atributos: { horizonte: HORIZONTE_DEFECTO } });
    const tiene = v => (v.elementos || []).includes(r.de) + (v.elementos || []).includes(r.a);
    const vs = p3.filter(v => tiene(v) === 2).map(v => v.id);
    if (!vs.length) { const v = p3.find(v => tiene(v)); if (v) vs.push(v.id); }
    for (const id of vs) { const actual = almacen.modelo().vistas.get(id); await almacen.guardarVista({ ...actual, elementos: [...(actual.elementos || []), k.id], porUltimo: quien() }); }
    cambios.push(alta('elemento', k, vs.length ? { vistas: vs } : {}));
    cambios.push(alta('relacion', await almacen.crearRelacion({ tipo: 'conecta', de: r.de, a: k.id })));
    cambios.push(alta('relacion', await almacen.crearRelacion({ tipo: 'conecta', de: k.id, a: r.a })));
    await almacen.borrarRelacion(r.id); cambios.push(baja(r));
    creados.push(almacen.modelo().elementos.get(k.id) || k);
  }
  /* Lo que se anota es el documento tal como quedó (el alta en la vista no cambia el elemento). */
  return { creados, cambios: cambios.map(c => c.doc === 'elemento' ? { ...c, despues: almacen.modelo().elementos.get(c.despues.id) || c.despues } : c) };
}
