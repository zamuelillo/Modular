/* =====================================================================
   Vértice · Arquitectura — ICD por componente y contratos entre componentes, sin DOM.
   Un «acuerdo» es un documento guardado: el ICD de un componente (un extremo) o el contrato de una pareja (dos).
   Solo guarda lo que el modelo no sabe y sus versiones aprobadas; el contenido se calcula siempre del modelo.
   - componentes, fronteras: las dos listas de la pantalla, con el estado de cada documento.
   - contenido, cambios: lo que se aprueba y en qué se diferencia de la última versión.
   - editar, aRevision, vistoBueno, aprobar, retirar: transiciones; devuelven el acuerdo nuevo o lanzan el motivo.
   `requisitosDe(id)` da las referencias de un elemento, o [null] si no se han podido leer.
   ===================================================================== */
import { COMPONENTES, ATRIBUTOS, NATURALEZAS, CAPAS_INTERFAZ, HORIZONTE_DEFECTO, esExterno } from './catalogo.js';
import { indice, bloqueantes, alta, baja, porCodigo, etiqueta } from './flujos.js';
import { canon, clone, ahora } from '../../../motor/util.js';

const cod = e => e.codigo || e.id;
const nom = e => `${cod(e)} ${e.nombre}`;
const orden = ids => [...ids].sort();
/* Los ids de sus extremos lo identifican: no puede haber dos documentos de lo mismo. */
export const idAcuerdo = extremos => (extremos.length === 1 ? 'ICD.' : 'CTR.') + orden(extremos).join('.');
export const esIcd = ac => ac.extremos.length === 1;
export const vigente = ac => ac?.versiones?.at(-1) || null;
const acuerdosDe = M => M.acuerdos || new Map();
const proveedorDe = ac => ac?.proveedor?.referencia ? [ac.proveedor.referencia, ac.proveedor.version && 'ed. ' + ac.proveedor.version].filter(Boolean).join(' ') : '';

/* Un índice por cálculo, con las consultas propias. */
function contexto(M, requisitosDe) {
  const I = indice(M), el = id => M.elementos.get(id), tipo = t => e => e.tipo === t;
  const hacia = (rel, id, t) => I.de(rel, id).map(r => el(r.a)).filter(tipo(t)).sort(porCodigo);
  const Q = {
    M, I, el, requisitosDe,
    interfaces: c => hacia('ofrece', c, 'interfazRecurso'), usadas: k => hacia('usa', k, 'interfazRecurso'), normas: id => hacia('cumple', id, 'estandar'),
    duenos: t => I.a('ofrece', t).map(r => el(r.de)).filter(e => COMPONENTES.includes(e.tipo)).sort(porCodigo),
    usos: t => I.a('usa', t).map(r => el(r.de)).filter(tipo('conexion')).sort(porCodigo),
    sitios: nodos => [...new Set(nodos.flatMap(n => I.de('asigna', n).map(r => r.a)))].map(el).filter(e => COMPONENTES.includes(e.tipo)).sort(porCodigo),
  };
  /* Las conexiones que unen dos componentes distintos: por pareja, y cada una con sus dos ids ordenados. */
  const parejas = new Map(), pareja = new Map(), porComponente = new Map(), sumar = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  for (const k of I.conexiones()) {
    const p = orden(new Set(I.extremos(k.id))); if (p.length !== 2) continue;
    pareja.set(k.id, p); sumar(parejas, idAcuerdo(p), k); p.forEach(id => sumar(porComponente, id, k));
  }
  Q.pareja = k => pareja.get(k) || null; Q.conexionesDe = c => porComponente.get(c) || [];
  Q.conexiones = extremos => parejas.get(idAcuerdo(extremos)) || [];
  Q.parejas = parejas;
  Q.flujos = ks => [...new Set(ks.flatMap(k => I.transportados(k.id)))].sort(porCodigo);
  return Q;
}

/* ---------- Contenido ---------- */
const DEFECTO = { naturaleza: NATURALEZAS[0], capaInterfaz: CAPAS_INTERFAZ[0], horizonte: HORIZONTE_DEFECTO, ambito: 'Propio' };
/* Ficha de un elemento: sus campos van por su nombre visible, que es lo que se enseña y se compara. */
function ficha(Q, e, antes = {}) {
  const campos = {}, poner = (k, v) => { if (String(v ?? '').trim()) campos[k] = String(v); };
  for (const [k, v] of Object.entries(antes)) poner(k, v);
  poner('Descripción', e.descripcion);
  for (const a of ATRIBUTOS[e.tipo] || []) poner(a.nombre, e.atributos?.[a.clave] || DEFECTO[a.clave]);
  poner('Normas y protocolos', Q.normas(e.id).map(nom).join(', '));
  return { id: e.id, cod: cod(e), nombre: e.nombre || '', campos };
}
const NADIE = id => ({ id, codigo: id, nombre: '(ya no está en el modelo)', tipo: '', atributos: {} });

function calcular(Q, extremos) {
  const comps = extremos.map(id => Q.el(id) || NADIE(id)).sort(porCodigo), lista = es => es.map(cod).join(', ');
  let grupos, els;
  if (comps.length === 1) {
    const ts = Q.interfaces(comps[0].id); els = [comps[0], ...ts];
    grupos = [{ titulo: 'Componente', filas: [ficha(Q, comps[0])] }, { titulo: 'Interfaces', filas: ts.map(t => ficha(Q, t)) }];
  } else {
    const ks = Q.conexiones(extremos), fs = Q.flujos(ks), ids = new Set(extremos), propias = t => Q.duenos(t.id).filter(e => ids.has(e.id));
    const ts = [...new Set(ks.flatMap(k => Q.usadas(k.id)))].filter(t => propias(t).length).sort(porCodigo), nodos = xs => xs.map(id => nom(Q.el(id))).join(', ');
    els = [...comps, ...ks, ...ts, ...fs];
    grupos = [
      { titulo: 'Extremos', filas: comps.map(c => ficha(Q, c, { 'ICD del proveedor': esExterno(c) ? proveedorDe(acuerdosDe(Q.M).get(idAcuerdo([c.id]))) : '' })) },
      { titulo: 'Conexiones', filas: ks.map(k => ficha(Q, k, { Interfaces: lista(Q.usadas(k.id).filter(t => ts.includes(t))) })) },
      { titulo: 'Interfaces', filas: ts.map(t => ficha(Q, t, { Componente: propias(t).map(nom).join(', ') })) },
      { titulo: 'Flujos', filas: fs.map(f => ficha(Q, f, { Origen: nodos(Q.I.emisores(f.id)), Destino: nodos(Q.I.receptores(f.id)), Conexiones: lista(Q.I.enlaces(f.id).filter(k => ks.includes(k))) })) },
    ];
  }
  const refs = els.map(e => [e, Q.requisitosDe(e.id) || []]);
  const requisitos = refs.some(([, r]) => r.includes(null)) ? null
    : refs.filter(([, r]) => r.length).map(([e, r]) => ({ id: e.id, cod: cod(e), refs: r.map(x => String(x).replace(/^req:/, '')).sort() })).sort((a, b) => porCodigo({ codigo: a.cod }, { codigo: b.cod }));
  return { grupos, requisitos };
}
export const contenido = (M, extremos, requisitosDe) => calcular(contexto(M, requisitosDe), extremos);
export const firma = c => canon(c);

/* ---------- Diferencias ---------- */
const UNO = { Componente: ['Componente', 'o'], Extremos: ['Extremo', 'o'], Interfaces: ['Interfaz', 'a'], Conexiones: ['Conexión', 'a'], Flujos: ['Flujo', 'o'] };
export function diferencias(antes, hoy) {
  const out = [], v = x => x || '—';
  for (const g of hoy.grupos) {
    const [uno, o] = UNO[g.titulo], B = new Map((antes.grupos.find(x => x.titulo === g.titulo)?.filas || []).map(f => [f.id, f])), A = new Set(g.filas.map(f => f.id));
    for (const f of g.filas) {
      const b = B.get(f.id); if (!b) { out.push(`${uno} nuev${o}: ${f.cod} ${f.nombre}`); continue; }
      const x = { Código: b.cod, Nombre: b.nombre, ...b.campos }, y = { Código: f.cod, Nombre: f.nombre, ...f.campos };
      for (const k of new Set([...Object.keys(y), ...Object.keys(x)])) if (x[k] !== y[k]) out.push(`${f.cod} · ${k}: ${v(x[k])} → ${v(y[k])}`);
    }
    for (const b of B.values()) if (!A.has(b.id)) out.push(`${uno} quitad${o}: ${b.cod} ${b.nombre}`);
  }
  if (antes.requisitos && hoy.requisitos) {
    const mapa = c => new Map(c.requisitos.map(r => [r.id, r])), B = mapa(antes), A = mapa(hoy), txt = r => v(r?.refs.join(', '));
    for (const r of [...new Map([...B, ...A]).values()].sort((a, b) => porCodigo({ codigo: a.cod }, { codigo: b.cod }))) if (txt(B.get(r.id)) !== txt(A.get(r.id))) out.push(`${r.cod} · Requisitos: ${txt(B.get(r.id))} → ${txt(A.get(r.id))}`);
  }
  return out;
}
const cambiosQ = (Q, ac) => vigente(ac) ? diferencias(vigente(ac).contenido, calcular(Q, ac.extremos)) : [];
/* Qué ha cambiado en el modelo desde la última versión aprobada. */
export const cambios = (M, ac, requisitosDe) => cambiosQ(contexto(M, requisitosDe), ac);

/* ---------- Listas ---------- */
function estado(Q, ac) {
  if (ac.estado === 'Retirado') return 'Retirado';
  const n = vigente(ac)?.n;
  if (ac.estado !== 'Aprobado') return ac.estado + (n ? ` (vigente v${n})` : '');
  return `Aprobado v${n}` + (cambiosQ(Q, ac).length ? ', con cambios' : '');
}
const externosPrimero = externo => (a, b) => externo(b) - externo(a);

function componentesQ(Q) {
  const guardados = [...acuerdosDe(Q.M).values()].filter(esIcd);
  const vivos = [...Q.M.elementos.values()].filter(e => COMPONENTES.includes(e.tipo) && e.estado !== 'Retirado');
  const fila = (c, est) => {
    const acuerdo = acuerdosDe(Q.M).get(idAcuerdo([c.id])) || null, externo = esExterno(c);
    const otros = k => Q.I.extremos(k.id).filter(id => id !== c.id).map(Q.el);
    const interfaces = Q.interfaces(c.id).map(interfaz => ({ interfaz, usos: Q.usos(interfaz.id).filter(k => Q.I.extremos(k.id).includes(c.id)).map(conexion => ({ conexion, con: otros(conexion) })) }));
    const conexiones = Q.conexionesDe(c.id), usan = new Set(interfaces.flatMap(i => i.usos.map(u => u.conexion.id)));
    return { id: idAcuerdo([c.id]), componente: c, externo, interfaces, acuerdo, sinInterfaz: conexiones.filter(k => !usan.has(k.id)).map(conexion => ({ conexion, con: otros(conexion) })),
      contratos: [...new Set(conexiones.map(k => idAcuerdo(Q.pareja(k.id))))],
      estado: est || (externo ? (proveedorDe(acuerdo) ? 'DEL PROVEEDOR · ' + proveedorDe(acuerdo) : 'SIN REFERENCIA') : acuerdo ? estado(Q, acuerdo) : 'SIN ICD') };
  };
  return [...vivos.sort(porCodigo).map(c => fila(c)).sort(externosPrimero(f => f.externo)),
    ...guardados.filter(a => !Q.I.vivo(a.extremos[0])).map(a => fila(Q.el(a.extremos[0]) || NADIE(a.extremos[0]), a.estado === 'Retirado' ? 'Retirado' : 'SIN COMPONENTE'))];
}

function fronterasQ(Q) {
  const out = [], hechas = new Set();
  for (const [id, conexiones] of Q.parejas) {
    const acuerdo = acuerdosDe(Q.M).get(id) || null, par = Q.pareja(conexiones[0].id).map(Q.el); if (par.every(esExterno)) continue;
    /* En el orden del documento, que es el de sus responsables. */
    const extremos = acuerdo ? acuerdo.extremos.map(Q.el) : par.sort(porCodigo); hechas.add(id);
    out.push({ id, extremos, lados: extremos.map(e => [e]), externa: extremos.some(esExterno), conexiones, flujos: Q.flujos(conexiones), acuerdo, estado: acuerdo ? estado(Q, acuerdo) : 'SIN CONTRATO' });
  }
  /* Flujos que no tienen por dónde ir: si un nodo está en varios recursos, el modelo no sabe cuál y se nombran todos. */
  const sin = new Map();
  for (const f of Q.I.flujos()) {
    if (Q.I.enlaces(f.id).length) continue;
    const lados = [Q.sitios(Q.I.emisores(f.id)), Q.sitios(Q.I.receptores(f.id))], [a, b] = lados;
    if (!a.length || !b.length || a.some(e => b.includes(e)) || [...a, ...b].every(esExterno)) continue;
    const clave = 'DEF.' + orden(lados.map(l => l.map(e => e.id).join('+'))).join('.');
    if (!sin.has(clave)) sin.set(clave, { id: clave, extremos: [...a, ...b], lados, externa: a.every(esExterno) || b.every(esExterno), conexiones: [], flujos: [], acuerdo: null, estado: 'SIN DEFINIR' });
    sin.get(clave).flujos.push(f);
  }
  const clave = f => f.lados.map(l => cod(l[0])).join(' '), porPareja = (a, b) => porCodigo({ codigo: clave(a) }, { codigo: clave(b) });
  const sueltos = [...acuerdosDe(Q.M).values()].filter(a => !esIcd(a) && !hechas.has(a.id)).map(acuerdo => {
    const extremos = acuerdo.extremos.map(id => Q.el(id) || NADIE(id));
    return { id: acuerdo.id, extremos, lados: extremos.map(e => [e]), externa: extremos.some(esExterno), conexiones: [], flujos: [], acuerdo, estado: acuerdo.estado === 'Retirado' ? 'Retirado' : 'SIN FRONTERA' };
  });
  return [...[...out, ...sin.values()].sort(porPareja).sort(externosPrimero(f => f.externa)), ...sueltos.sort(porPareja)];
}
export const componentes = (M, requisitosDe) => componentesQ(contexto(M, requisitosDe));
export const fronteras = (M, requisitosDe) => fronterasQ(contexto(M, requisitosDe));

/* ICD y contratos que tocan un componente, una conexión o una interfaz: [{ id, texto }], estén abiertos o no. */
export function documentosDe(M, id) {
  const Q = contexto(M, () => []), e = Q.el(id), t = e?.tipo;
  const comps = COMPONENTES.includes(t) ? [e] : t === 'interfazRecurso' ? Q.duenos(id) : [];
  const ks = COMPONENTES.includes(t) ? Q.conexionesDe(id) : t === 'interfazRecurso' ? Q.usos(id) : t === 'conexion' ? [e] : [];
  const pares = ks.map(k => Q.pareja(k.id)).filter(p => p && !p.map(Q.el).every(esExterno));
  return [...new Map([...comps.map(c => [c.id]), ...pares].map(x => [idAcuerdo(x), { id: idAcuerdo(x), texto: acuerdosDe(M).get(idAcuerdo(x))?.referencia || (x.length === 1 ? 'ICD ' : 'CTR ') + x.map(Q.el).sort(porCodigo).map(cod).join(' / ') }])).values()];
}

/* Los abiertos (sin retirar) que tocan unas vistas: su componente, o alguna conexión del contrato, está en ellas. */
export function acuerdosDeVistas(M, vistaIds) {
  const Q = contexto(M, () => []), en = new Set(vistaIds.flatMap(id => M.vistas.get(id)?.elementos || []));
  const toca = ac => esIcd(ac) ? Q.I.vivo(ac.extremos[0]) && en.has(ac.extremos[0]) : Q.conexiones(ac.extremos).some(k => en.has(k.id));
  return [...acuerdosDe(M).values()].filter(ac => ac.estado !== 'Retirado' && toca(ac))
    .sort((a, b) => esIcd(b) - esIcd(a) || porCodigo({ codigo: a.referencia }, { codigo: b.referencia })).map(ac => ac.id);
}
/* Un documento abierto con todo lo que se enseña de él, o null: fila de la lista, contenido actual y diferencias. */
export function resumen(M, id, requisitosDe) {
  const ac = acuerdosDe(M).get(id); if (!ac) return null;
  const Q = contexto(M, requisitosDe), icd = esIcd(ac), fronts = fronterasQ(Q), fila = (icd ? componentesQ(Q) : fronts).find(f => f.id === id);
  const externo = icd ? fila.externo : fila.externa;
  return { ac, icd, fila, externo, contratos: new Map(fronts.map(f => [f.id, f.estado])), contenido: calcular(Q, ac.extremos), cambios: cambiosQ(Q, ac),
    componentes: icd ? [fila.componente] : fila.extremos, pendiente: !icd && externo && !ac.aceptacion?.por };
}

/* ---------- Transiciones ---------- */
export function acuerdoNuevo(M, extremos, cuenta) {
  const es = extremos.map(id => M.elementos.get(id) || NADIE(id)).sort(porCodigo), ids = es.map(e => e.id), codigos = es.map(cod);
  const comun = { id: idAcuerdo(ids), extremos: ids, responsables: ids.map(() => ''), estado: 'Borrador', vistoBueno: null, porUltimo: cuenta, versiones: [], rev: 0 };
  return ids.length === 1 ? { ...comun, referencia: 'ICD ' + codigos[0], notas: '', proveedor: { referencia: '', version: '' } }
    : { ...comun, referencia: 'CTR ' + codigos.join(' / '), condiciones: '', aceptacion: { por: '', fecha: '' } };
}
const DATOS = ['referencia', 'responsables', 'notas', 'proveedor', 'condiciones', 'aceptacion'];
const datosDe = ac => clone(Object.fromEntries(DATOS.filter(k => k in ac).map(k => [k, ac[k]])));
/* Cualquier edición lo devuelve a borrador; la última versión aprobada sigue vigente. */
export const editar = (ac, datos, cuenta) => ({ ...ac, ...clone(Object.fromEntries(DATOS.filter(k => k in ac && k in datos).map(k => [k, datos[k]]))), estado: 'Borrador', vistoBueno: null, porUltimo: cuenta });
export const retirar = (ac, cuenta) => ({ ...ac, estado: 'Retirado', vistoBueno: null, porUltimo: cuenta });

/* Lo que impide revisarlo o aprobarlo, o null. */
function impide(Q, ac) {
  if (ac.extremos.some(id => !Q.I.vivo(id))) return 'Un componente ya no está en el modelo';
  if (esIcd(ac)) {
    if (esExterno(Q.el(ac.extremos[0]))) return 'El ICD de un componente externo lo aprueba su proveedor: anota aquí su referencia y versión';
    return Q.interfaces(ac.extremos[0]).length ? null : 'El componente no declara ninguna interfaz';
  }
  const ks = Q.conexiones(ac.extremos); if (!ks.length) return 'Ya no hay ninguna conexión entre los dos componentes';
  const ids = new Set([...ks, ...Q.flujos(ks)].map(e => e.id)), b = bloqueantes(Q.M).find(x => [x.elemento, ...x.relacionados].some(id => ids.has(id)));
  return b ? 'Antes hay que resolver: ' + b.texto : null;
}
const exigir = motivo => { if (motivo) throw new Error(motivo); };

export function aRevision(M, ac, { cuenta, requisitosDe }) {
  const Q = contexto(M, requisitosDe); exigir(impide(Q, ac));
  exigir(ac.estado === 'En revisión' ? 'Ya está en revisión' : ac.estado === 'Retirado' ? 'Está retirado: edítalo para volver a abrirlo' : ac.estado === 'Aprobado' && !cambiosQ(Q, ac).length ? 'Está aprobado y no ha cambiado' : '');
  return { ...ac, estado: 'En revisión', vistoBueno: null, porUltimo: cuenta };
}
const enRevision = ac => exigir(ac.estado === 'En revisión' ? '' : 'Primero debe estar en revisión');
export function vistoBueno(ac, cuenta) { enRevision(ac); return { ...ac, vistoBueno: { por: cuenta, ts: ahora() } }; }

/* `visto`: firma del contenido que el responsable tenía en pantalla. */
export function aprobar(M, ac, { cuenta, visto, requisitosDe }) {
  enRevision(ac); exigir(ac.porUltimo === cuenta ? 'No puedes aprobar un documento que editaste por último' : '');
  const Q = contexto(M, requisitosDe); exigir(impide(Q, ac));
  const hoy = calcular(Q, ac.extremos);
  exigir(!hoy.requisitos ? 'No se han podido leer los requisitos; vuelve a intentarlo' : firma(hoy) !== visto ? 'El modelo ha cambiado mientras lo leías: revisa el contenido actual y vuelve a aprobar' : '');
  const version = { n: (vigente(ac)?.n || 0) + 1, por: cuenta, ts: ahora(), vistoBueno: ac.vistoBueno, contenido: hoy, datos: datosDe(ac) };
  if (!esIcd(ac)) version.base = Object.fromEntries(ac.extremos.map(id => [id, baseDe(Q, id)]));
  return { ...ac, estado: 'Aprobado', versiones: [...ac.versiones, version] };
}
/* Versión vigente del ICD de un componente: «v2», la del proveedor o null. */
function baseDe(Q, id) {
  const icd = acuerdosDe(Q.M).get(idAcuerdo([id]));
  return esExterno(Q.el(id)) ? proveedorDe(icd) || null : vigente(icd) ? 'v' + vigente(icd).n : null;
}
export const basesDe = (M, ac) => { const Q = contexto(M, () => []); return Object.fromEntries(ac.extremos.map(id => [id, baseDe(Q, id)])); };

/* ---------- Interfaces (escriben en el almacén; devuelven los cambios para un único paso de deshacer) ---------- */
export async function crearInterfaz(almacen, { componente, datos }) {
  if (!COMPONENTES.includes(almacen.modelo().elementos.get(componente)?.tipo)) throw new Error('El componente ya no existe');
  const interfaz = await almacen.crearElemento({ ...datos, tipo: 'interfazRecurso' });
  return { interfaz, cambios: [alta('elemento', interfaz), alta('relacion', await almacen.crearRelacion({ tipo: 'ofrece', de: componente, a: interfaz.id }))] };
}
/* Deja `interfaz` (o ninguna, con null) como la que usa la conexión en el extremo de ese componente. */
export async function usarInterfaz(almacen, { conexion, componente, interfaz }) {
  await almacen.pollNow();
  const Q = contexto(almacen.modelo(), () => []), suyas = new Set(Q.interfaces(componente).map(t => t.id)), out = [];
  if (!Q.I.vivo(conexion) || !Q.I.extremos(conexion).includes(componente)) throw new Error('La conexión ya no llega a ese componente');
  if (interfaz && !suyas.has(interfaz)) throw new Error('Esa interfaz no es de ese componente');
  const actuales = Q.I.de('usa', conexion).filter(r => suyas.has(r.a));
  for (const r of actuales) if (r.a !== interfaz) { await almacen.borrarRelacion(r.id); out.push(baja(r)); }
  if (interfaz && !actuales.some(r => r.a === interfaz)) out.push(alta('relacion', await almacen.crearRelacion({ tipo: 'usa', de: conexion, a: interfaz })));
  return { cambios: out };
}

/* ---------- Avisos ---------- */
export function avisosAcuerdos(M, requisitosDe) {
  const Q = contexto(M, requisitosDe), out = [], poner = (regla, elemento, texto) => out.push({ regla, elemento, texto, nivel: 'aviso' });
  /* Una línea base no congela los acuerdos: ahí no se sabe si faltan. */
  const sabidos = !!M.acuerdos, comps = componentesQ(Q), abierto = ac => ac && ac.estado !== 'Retirado', sinAprobar = ac => abierto(ac) && !vigente(ac);
  const conContrato = new Set([...acuerdosDe(M).values()].filter(a => !esIcd(a) && abierto(a)).flatMap(a => a.extremos));
  for (const f of fronterasQ(Q)) {
    const entre = f.lados.map(l => l.map(cod).join(', ')).join(' y ');
    if (f.estado === 'SIN DEFINIR') for (const x of f.flujos) poner('frontera-sin-definir', x.id, `El flujo ${etiqueta(x)} va entre ${entre}, pero no tiene conexión: la frontera está sin definir.`);
    else if (f.estado === 'SIN FRONTERA') poner('acuerdo-suelto', f.extremos[0].id, `El contrato «${f.acuerdo.referencia}» ya no tiene ninguna conexión entre sus componentes.`);
    else if (sabidos && !abierto(f.acuerdo) && f.conexiones.length && (f.externa || f.flujos.some(x => ['Alta', 'Crítica'].includes(x.atributos?.criticidad)))) poner('frontera-sin-contrato', f.conexiones[0].id, `La frontera entre ${entre} es ${f.externa ? 'externa' : 'crítica'} y no tiene contrato.`);
    else if (f.estado.endsWith('con cambios')) poner('acuerdo-con-cambios', f.conexiones[0].id, `El contrato «${f.acuerdo.referencia}» ya no coincide con su versión aprobada.`);
    if (f.conexiones.length && sinAprobar(f.acuerdo)) poner('acuerdo-sin-aprobar', f.conexiones[0].id, `El contrato «${f.acuerdo.referencia}» no tiene ninguna versión aprobada.`);
  }
  for (const c of comps) {
    const e = c.componente;
    if (c.estado === 'SIN COMPONENTE') poner('acuerdo-suelto', e.id, `El ICD «${c.acuerdo.referencia}» es de un componente que ya no está en el modelo.`);
    else if (c.externo) { if (c.estado === 'SIN REFERENCIA' && conContrato.has(e.id)) poner('externo-sin-referencia', e.id, `${etiqueta(e)} es externo y no se ha anotado la referencia del ICD de su proveedor.`); }
    else if (sabidos && c.interfaces.length && !abierto(c.acuerdo)) poner('componente-sin-icd', e.id, `${etiqueta(e)} declara interfaces y no tiene ICD.`);
    else if (c.estado.endsWith('con cambios')) poner('acuerdo-con-cambios', e.id, `El ICD «${c.acuerdo.referencia}» ya no coincide con su versión aprobada.`);
    else if (sinAprobar(c.acuerdo)) poner('acuerdo-sin-aprobar', e.id, `El ICD «${c.acuerdo.referencia}» no tiene ninguna versión aprobada.`);
  }
  const declaran = new Set(comps.filter(c => c.interfaces.length).map(c => c.componente.id));
  for (const k of Q.I.conexiones()) if (Q.pareja(k.id)?.some(id => declaran.has(id)) && !Q.usadas(k.id).length) poner('conexion-sin-interfaz', k.id, `La conexión ${etiqueta(k)} no dice qué interfaz usa.`);
  for (const t of [...M.elementos.values()].filter(e => e.tipo === 'interfazRecurso' && e.estado !== 'Retirado').sort(porCodigo)) {
    const n = Q.duenos(t.id).length; if (n !== 1) poner('interfaz-sin-componente', t.id, `La interfaz ${etiqueta(t)} ${n ? 'la ofrecen varios componentes' : 'no la ofrece ningún componente'}.`);
  }
  return out;
}
