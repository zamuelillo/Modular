import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { idAcuerdo, componentes, fronteras, contenido, firma, cambios, acuerdoNuevo, editar, aRevision, vistoBueno, aprobar, retirar, crearInterfaz, usarInterfaz, avisosAcuerdos, documentosDe, acuerdosDeVistas }
  from '../../app/modulos/arquitectura/js/acuerdos.js';
import { acuerdoMarkdown } from '../../app/modulos/arquitectura/js/exportar.js';
import { ficherosPaquete } from '../../app/modulos/arquitectura/js/paquete.js';
import { contenidoDocumento } from '../../app/modulos/arquitectura/js/documento.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { crearDisposicion } from '../../app/modulos/arquitectura/js/barra.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const PREFIJO = { R: 'recurso', W: 'software', P: 'plataforma', N: 'nodo', K: 'conexion', I: 'informacion', T: 'interfazRecurso', E: 'estandar' };
/* modelo('R1 R2* K1', 'conecta R1 K1', …): el tipo sale de la letra; «*» = externo, «!» = retirado. */
function modelo(ids, ...rels) {
  const elementos = new Map(), relaciones = new Map();
  for (const x of ids.split(' ')) { const id = x.replace(/[*!]/, ''); elementos.set(id, { id, codigo: id, nombre: 'n' + id, tipo: PREFIJO[id[0]], estado: x.endsWith('!') ? 'Retirado' : 'Propuesto', capaC3: 'SMC', atributos: x.endsWith('*') ? { ambito: 'Externo' } : {} }); }
  rels.flat().forEach((r, i) => { const [tipo, de, a] = r.split(' '); relaciones.set('r' + i, { id: 'r' + i, tipo, de, a }); });
  return { elementos, relaciones, vistas: new Map(), acuerdos: new Map() };
}
const cnx = (k, x, y) => [`conecta ${x} ${k}`, `conecta ${k} ${y}`];
const flujo = (id, de, a, ...ks) => [`emite ${de} ${id}`, `recibe ${id} ${a}`, ...ks.map(k => `transporta ${k} ${id}`)];
const at = (M, id, atributos) => Object.assign(M.elementos.get(id).atributos, atributos);
const SIN = () => [], NO_LEIDOS = () => [null];
const poner = (M, ac) => { M.acuerdos.set(ac.id, ac); return ac; };
/* Abre, envía y aprueba (Ana edita, Luis aprueba). */
function aprobado(M, extremos, requisitosDe = SIN) {
  const id = idAcuerdo(extremos), previo = M.acuerdos.get(id) || acuerdoNuevo(M, extremos, 'ana'), ac = previo.estado === 'En revisión' ? previo : aRevision(M, previo, { cuenta: 'ana', requisitosDe });
  return poner(M, aprobar(M, ac, { cuenta: 'luis', visto: firma(contenido(M, extremos, requisitosDe)), requisitosDe }));
}
const estadoDe = (M, extremos, req = SIN) => [...componentes(M, req), ...fronteras(M, req)].find(f => f.id === idAcuerdo(extremos))?.estado;
const reglas = (M, req = SIN) => avisosAcuerdos(M, req).map(a => a.regla + ':' + a.elemento).sort();

test('ICD: interfaces con normas y requisitos; que alguien se conecte no lo cambia', () => {
  const M = modelo('R1 R2 T1 T2! E1 K1', 'ofrece R1 T1', 'ofrece R1 T2', 'cumple T1 E1', cnx('K1', 'R1', 'R2')); at(M, 'T1', { medio: 'RJ45' });
  const c = contenido(M, ['R1'], id => id === 'T1' ? ['req:A-1'] : []), fila = c.grupos[1].filas[0];
  assert.deepEqual(c.grupos.map(g => [g.titulo, g.filas.map(f => f.cod)]), [['Componente', ['R1']], ['Interfaces', ['T1']]]);
  assert.equal(fila.campos.Medio, 'RJ45'); assert.equal(fila.campos.Naturaleza, 'Información'); assert.equal(fila.campos['Normas y protocolos'], 'E1 nE1');
  assert.deepEqual(c.requisitos, [{ id: 'T1', cod: 'T1', refs: ['A-1'] }]);
  aprobado(M, ['R1']); assert.equal(estadoDe(M, ['R1']), 'Aprobado v1');
  M.relaciones.set('u', { id: 'u', tipo: 'usa', de: 'K1', a: 'T1' });
  assert.equal(estadoDe(M, ['R1']), 'Aprobado v1'); assert.deepEqual(componentes(M, SIN)[0].interfaces.map(i => [i.interfaz.id, i.usos.map(u => u.conexion.id + ' ' + u.con.map(e => e.id))]), [['T1', ['K1 R2']]]);
  at(M, 'T1', { naturaleza: 'Información' }); assert.equal(estadoDe(M, ['R1']), 'Aprobado v1', 'el valor por defecto escrito no es un cambio');
});

test('ICD externo: del proveedor o sin referencia, y no se puede aprobar', () => {
  const M = modelo('R1* R2 K1 T1', cnx('K1', 'R1', 'R2'), 'ofrece R1 T1'); assert.equal(estadoDe(M, ['R1']), 'SIN REFERENCIA');
  const ac = poner(M, editar(acuerdoNuevo(M, ['R1'], 'ana'), { proveedor: { referencia: 'ICD-NAV-07', version: '3' } }, 'ana'));
  assert.equal(estadoDe(M, ['R1']), 'DEL PROVEEDOR · ICD-NAV-07 ed. 3');
  assert.throws(() => aRevision(M, ac, { cuenta: 'ana', requisitosDe: SIN }), /proveedor/);
});

test('ICD sin interfaces: no se envía a revisión', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')); assert.throws(() => aRevision(M, acuerdoNuevo(M, ['R1'], 'ana'), { cuenta: 'ana', requisitosDe: SIN }), /ninguna interfaz/);
});

test('fronteras: una por pareja con todas sus conexiones; externa primero, y nada entre dos externos', () => {
  const M = modelo('R1 R2 R3* R4* K1 K2 K3 K4 K5!', cnx('K1', 'R1', 'R2'), cnx('K2', 'R2', 'R1'), cnx('K3', 'R2', 'R3'), cnx('K4', 'R3', 'R4'), cnx('K5', 'R1', 'R4'));
  assert.deepEqual(fronteras(M, SIN).map(f => [f.extremos.map(e => e.id).join('-'), f.externa, f.conexiones.map(k => k.id).join('+'), f.estado]), [['R2-R3', true, 'K3', 'SIN CONTRATO'], ['R1-R2', false, 'K1+K2', 'SIN CONTRATO']]);
});

test('un componente sin conexiones ni interfaces también sale, para poder declararle la primera', () => {
  assert.deepEqual(componentes(modelo('R1 R2!'), SIN).map(c => c.estado), ['SIN ICD']);
});

test('documentosDe: ICD y contratos que tocan un componente, una conexión o una interfaz', () => {
  const M = modelo('R1 R2 R3* R4* K1 K2 K3 T1 N1', cnx('K1', 'R1', 'R2'), cnx('K2', 'R1', 'R3'), cnx('K3', 'R3', 'R4'), 'ofrece R1 T1', 'usa K1 T1'), ids = id => documentosDe(M, id).map(d => d.id);
  assert.deepEqual(ids('R1'), ['ICD.R1', 'CTR.R1.R2', 'CTR.R1.R3']); assert.deepEqual(ids('K1'), ['CTR.R1.R2']); assert.deepEqual(ids('K3'), []);
  assert.deepEqual(ids('T1'), ['ICD.R1', 'CTR.R1.R2']); assert.deepEqual(ids('N1'), []); assert.equal(documentosDe(M, 'K1')[0].texto, 'CTR R1 / R2');
});

test('un repetidor en medio da dos fronteras', () => {
  const M = modelo('R1 R2 R3 K1 K2', cnx('K1', 'R1', 'R2'), cnx('K2', 'R2', 'R3')); assert.equal(fronteras(M, SIN).length, 2);
});

test('sin definir: un flujo sin conexión da una fila aunque el nodo tenga dos recursos; INTERNO no sale', () => {
  const base = ['asigna N1 R1', 'asigna N1 R2', 'asigna N2 R3'], M = modelo('N1 N2 R1 R2 R3 I1 I2', base, flujo('I1', 'N1', 'N2'), flujo('I2', 'N2', 'N1')), fs = fronteras(M, SIN);
  assert.deepEqual(fs.map(f => [f.lados.map(l => l.map(e => e.id).join('+')).join('-'), f.estado, f.flujos.map(x => x.id).join('+')]), [['R1+R2-R3', 'SIN DEFINIR', 'I1+I2']]);
  assert.deepEqual(fronteras(modelo('N1 N2 R1 R2 R3 I1', base, 'asigna N2 R1', flujo('I1', 'N1', 'N2')), SIN), []);
  assert.deepEqual(fronteras(modelo('N1 N2 R1 I1', 'asigna N1 R1', flujo('I1', 'N1', 'N2')), SIN), [], 'un nodo sin recurso ya sale en Huecos');
});

test('estados: sin abrir, borrador, en revisión, v1, con cambios, v2, retirado y sin frontera', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')), p = ['R2', 'R1'], id = idAcuerdo(p); assert.equal(id, idAcuerdo(['R1', 'R2']));
  const ve = x => assert.equal(estadoDe(M, p), x); ve('SIN CONTRATO');
  let ac = poner(M, acuerdoNuevo(M, p, 'ana')); ve('Borrador'); assert.equal(ac.referencia, 'CTR R1 / R2');
  ac = poner(M, vistoBueno(aRevision(M, ac, { cuenta: 'ana', requisitosDe: SIN }), 'rosa')); ve('En revisión'); assert.equal(ac.vistoBueno.por, 'rosa');
  aprobado(M, p); ve('Aprobado v1'); at(M, 'K1', { capacidad: '8' }); ve('Aprobado v1, con cambios');
  aprobado(M, p); ve('Aprobado v2'); assert.deepEqual(M.acuerdos.get(id).versiones.map(v => [v.n, v.por]), [[1, 'luis'], [2, 'luis']]);
  M.elementos.get('K1').estado = 'Retirado'; ve('SIN FRONTERA'); assert.deepEqual(reglas(M), ['acuerdo-suelto:R1']);
  poner(M, retirar(M.acuerdos.get(id), 'ana')); ve('Retirado'); assert.deepEqual(reglas(M), []);
});

test('los extremos van por código, y el orden del documento no cambia aunque cambien los códigos', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')), p = ['R1', 'R2']; M.elementos.get('R1').codigo = 'Z'; const ac = aprobado(M, p); assert.deepEqual([ac.referencia, ac.extremos], ['CTR R2 / Z', ['R2', 'R1']]);
  M.elementos.get('R1').codigo = 'A'; assert.deepEqual(fronteras(M, SIN)[0].extremos.map(e => e.id), ['R2', 'R1']); assert.deepEqual(cambios(M, ac, SIN), ['A · Código: Z → A']);
});

test('un aprobado sin cambios no vuelve a revisión, y editarlo lo devuelve a borrador con sus versiones', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')), ac = aprobado(M, ['R1', 'R2']);
  assert.throws(() => aRevision(M, ac, { cuenta: 'ana', requisitosDe: SIN }), /no ha cambiado/);
  const e = poner(M, editar(ac, { condiciones: 'Disponibilidad 99 %' }, 'ana')); assert.equal(estadoDe(M, ['R1', 'R2']), 'Borrador (vigente v1)'); assert.equal(e.versiones.length, 1); assert.equal(e.versiones[0].datos.condiciones, '');
});

test('cambiar una interfaz marca su ICD y solo los contratos que la usan', () => {
  const M = modelo('R1 R2 R3 K1 K2 T1', cnx('K1', 'R1', 'R2'), cnx('K2', 'R1', 'R3'), 'ofrece R1 T1', 'usa K1 T1');
  for (const p of [['R1'], ['R1', 'R2'], ['R1', 'R3']]) aprobado(M, p);
  at(M, 'T1', { formato: 'Protobuf' });
  assert.deepEqual([['R1'], ['R1', 'R2'], ['R1', 'R3']].map(p => estadoDe(M, p)), ['Aprobado v1, con cambios', 'Aprobado v1, con cambios', 'Aprobado v1']);
  assert.deepEqual(cambios(M, M.acuerdos.get(idAcuerdo(['R1', 'R2'])), SIN), ['T1 · Formato de datos: — → Protobuf']);
});

test('el contrato guarda en qué versión de cada ICD se basa; un proveedor con versión nueva lo marca', () => {
  const M = modelo('R1 R2* K1 T1', cnx('K1', 'R1', 'R2'), 'ofrece R1 T1'), prov = v => poner(M, editar(M.acuerdos.get(idAcuerdo(['R2'])) || acuerdoNuevo(M, ['R2'], 'ana'), { proveedor: { referencia: 'X', version: v } }, 'ana'));
  prov('1'); assert.deepEqual(aprobado(M, ['R1', 'R2']).versiones[0].base, { R1: null, R2: 'X ed. 1' });
  aprobado(M, ['R1']); assert.equal(estadoDe(M, ['R1', 'R2']), 'Aprobado v1', 'aprobar el ICD no cambia el contrato');
  prov('2'); assert.deepEqual(cambios(M, M.acuerdos.get(idAcuerdo(['R1', 'R2'])), SIN), ['R2 · ICD del proveedor: X ed. 1 → X ed. 2']);
  assert.deepEqual(aprobado(M, ['R1', 'R2']).versiones[1].base, { R1: 'v1', R2: 'X ed. 2' });
});

test('diferencias: atributo, conexión y flujo nuevos y quitados, y requisitos', () => {
  const M = modelo('N1 N2 R1 R2 K1 K2 I1 I2', cnx('K1', 'R1', 'R2'), flujo('I1', 'N1', 'N2', 'K1'), flujo('I2', 'N1', 'N2')); at(M, 'I1', { latencia: '< 5 min' });
  const ac = aprobado(M, ['R1', 'R2'], id => id === 'K1' ? ['req:A'] : []);
  at(M, 'I1', { latencia: '< 1 min' }); M.elementos.get('K1').estado = 'Retirado';
  [...cnx('K2', 'R1', 'R2'), 'transporta K2 I1', 'transporta K2 I2'].forEach((r, i) => { const [tipo, de, a] = r.split(' '); M.relaciones.set('z' + i, { id: 'z' + i, tipo, de, a }); });
  assert.deepEqual(cambios(M, ac, id => id === 'I1' ? ['req:B'] : []), ['Conexión nueva: K2 nK2', 'Conexión quitada: K1 nK1', 'I1 · Conexiones: K1 → K2', 'I1 · Latencia: < 5 min → < 1 min', 'Flujo nuevo: I2 nI2', 'I1 · Requisitos: — → B', 'K1 · Requisitos: A → —']);
});

test('sin leer los requisitos no hay cambios falsos y no se aprueba', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')), p = ['R1', 'R2'], ac = aprobado(M, p, () => ['req:A']);
  assert.deepEqual(cambios(M, ac, NO_LEIDOS), []); assert.equal(contenido(M, p, NO_LEIDOS).requisitos, null);
  const r = aRevision(M, editar(ac, { condiciones: 'x' }, 'ana'), { cuenta: 'ana', requisitosDe: NO_LEIDOS });
  assert.throws(() => aprobar(M, r, { cuenta: 'luis', visto: firma(contenido(M, p, NO_LEIDOS)), requisitosDe: NO_LEIDOS }), /requisitos/);
});

test('no se aprueba si el contenido no es el visto, si no está en revisión o si lo editó el mismo', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')), p = ['R1', 'R2'], b = acuerdoNuevo(M, p, 'ana'), visto = firma(contenido(M, p, SIN)), o = { cuenta: 'luis', visto, requisitosDe: SIN };
  assert.throws(() => aprobar(M, b, o), /en revisión/); const r = aRevision(M, b, { cuenta: 'ana', requisitosDe: SIN });
  assert.throws(() => aprobar(M, r, { ...o, cuenta: 'ana' }), /editaste por último/); assert.throws(() => vistoBueno(b, 'rosa'), /en revisión/);
  at(M, 'K1', { medio: 'HF' }); assert.throws(() => aprobar(M, r, o), /ha cambiado mientras/);
});

test('un bloqueante de sus flujos impide enviar el contrato', () => {
  const M = modelo('N1 N2 R1 R2 K1 I1', cnx('K1', 'R1', 'R2'), 'emite N1 I1', 'transporta K1 I1');
  assert.throws(() => aRevision(M, acuerdoNuevo(M, ['R1', 'R2'], 'ana'), { cuenta: 'ana', requisitosDe: SIN }), /I1.*nodo destino/);
});

test('interfaz borrada o con dos dueños, y componente borrado: se avisa y nada falla', () => {
  const M = modelo('R1 R2 K1 T1 T2', cnx('K1', 'R1', 'R2'), 'ofrece R1 T1', 'ofrece R2 T1', 'usa K1 T1', 'usa K1 T9');
  assert.deepEqual(reglas(M), ['componente-sin-icd:R1', 'componente-sin-icd:R2', 'interfaz-sin-componente:T1', 'interfaz-sin-componente:T2']);
  assert.deepEqual(contenido(M, ['R1', 'R2'], SIN).grupos[2].filas.map(f => f.cod), ['T1']);
  aprobado(M, ['R1']); M.elementos.delete('R1'); assert.equal(estadoDe(M, ['R1']), 'SIN COMPONENTE'); assert.ok(reglas(M).includes('acuerdo-suelto:R1'));
});

test('un ICD o contrato abierto sin versión aprobada se avisa hasta que se aprueba o se retira', () => {
  const M = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')), sin = () => reglas(M).filter(r => r.startsWith('acuerdo-'));
  const icd = acuerdoNuevo(M, ['R1'], 'ana'), ctr = acuerdoNuevo(M, ['R1', 'R2'], 'ana'); poner(M, icd); poner(M, ctr);
  assert.deepEqual(sin(), ['acuerdo-sin-aprobar:K1', 'acuerdo-sin-aprobar:R1']);
  poner(M, retirar(icd, 'ana')); assert.deepEqual(sin(), ['acuerdo-sin-aprobar:K1']);
  M.acuerdos.clear(); aprobado(M, ['R1', 'R2']); assert.deepEqual(sin(), []);
  at(M, 'K1', { medio: 'HF' }); assert.deepEqual(sin(), ['acuerdo-con-cambios:K1']);
});

test('avisos: cada uno en su caso; ninguno bloquea y sin interfaces declaradas no salen los suyos', () => {
  const simple = modelo('R1 R2 K1', cnx('K1', 'R1', 'R2')); assert.deepEqual(reglas(simple), []);
  const ext = modelo('R1 R2* K1', cnx('K1', 'R1', 'R2')); assert.deepEqual(reglas(ext), ['frontera-sin-contrato:K1']);
  poner(ext, acuerdoNuevo(ext, ['R1', 'R2'], 'ana')); assert.deepEqual(reglas(ext), ['acuerdo-sin-aprobar:K1', 'externo-sin-referencia:R2']);
  const crit = modelo('N1 N2 R1 R2 K1 I1', cnx('K1', 'R1', 'R2'), flujo('I1', 'N1', 'N2', 'K1')); at(crit, 'I1', { criticidad: 'Alta' }); assert.deepEqual(reglas(crit), ['frontera-sin-contrato:K1']);
  const con = modelo('R1 R2 K1 T1', cnx('K1', 'R1', 'R2'), 'ofrece R1 T1'); assert.deepEqual(reglas(con), ['componente-sin-icd:R1', 'conexion-sin-interfaz:K1']);
  const def = modelo('N1 N2 R1 R2 I1', 'asigna N1 R1', 'asigna N2 R2', flujo('I1', 'N1', 'N2')); assert.deepEqual(reglas(def), ['frontera-sin-definir:I1']);
  aprobado(simple, ['R1', 'R2']); at(simple, 'K1', { medio: 'HF' }); assert.deepEqual(reglas(simple), ['acuerdo-con-cambios:K1']);
  for (const M of [simple, ext, crit, con, def]) assert.ok(avisosAcuerdos(M, SIN).every(a => a.nivel === 'aviso' && a.texto));
  assert.ok(validar(ext, {}).some(a => a.regla === 'externo-sin-referencia')); const { acuerdos, ...viejo } = simple; assert.ok(Array.isArray(validar(viejo, {})));
  aprobado(crit, ['R1', 'R2'], () => ['req:A']); assert.ok(!validar(crit, {}).some(a => a.regla === 'acuerdo-con-cambios'), 'validar sin trazas no inventa cambios');
});

/* ---- Con almacén ---- */
const reposo = () => new Promise(r => setTimeout(r, 80)), abiertos = [];
afterEach(() => { abiertos.splice(0).forEach(A => A.parar()); });
async function almacen(kv = new KvMemoria(), cliente = 'A', conflictos = []) {
  const A = await abrirModelo(new IoSimulado(kv), 'Z:/p', { quien: () => cliente, cliente, sondeoMs: 3600000, alConflicto: c => conflictos.push(c) }); abiertos.push(A);
  return { A, kv, conflictos, el: tipo => A.crearElemento({ tipo, codigo: tipo, nombre: tipo }).then(e => e.id) };
}

test('crearInterfaz y usarInterfaz: una por extremo, sustituye a la anterior y se deshace', async () => {
  const { A, el } = await almacen(), [r1, w1, k1] = [await el('recurso'), await el('software'), await el('conexion')], M = A.modelo();
  await A.crearRelacion({ tipo: 'conecta', de: r1, a: k1 }); await A.crearRelacion({ tipo: 'conecta', de: k1, a: w1 });
  const nueva = async c => { const r = await crearInterfaz(A, { componente: c, datos: { codigo: 'x', nombre: 'x', atributos: {} } }); assert.deepEqual(r.cambios.map(x => x.doc), ['elemento', 'relacion']); return r.interfaz.id; };
  const [t1, t2, t3] = [await nueva(r1), await nueva(r1), await nueva(w1)], usa = () => [...M.relaciones.values()].filter(r => r.tipo === 'usa').map(r => r.a).sort();
  await usarInterfaz(A, { conexion: k1, componente: r1, interfaz: t1 }); await usarInterfaz(A, { conexion: k1, componente: w1, interfaz: t3 }); assert.deepEqual(usa(), [t1, t3]);
  const { cambios: c } = await usarInterfaz(A, { conexion: k1, componente: r1, interfaz: t2 }); assert.deepEqual(usa(), [t2, t3]);
  const D = crearDisposicion({ almacen: A, colocacion: () => ({}), quien: () => 'A' }); await D.anotar('interfaz', c); await D.deshacer(); assert.deepEqual(usa(), [t1, t3]);
  await usarInterfaz(A, { conexion: k1, componente: r1, interfaz: null }); assert.deepEqual(usa(), [t3]);
  await assert.rejects(usarInterfaz(A, { conexion: k1, componente: r1, interfaz: t3 }), /no es de/);
});

test('dos usuarios abren el mismo: queda uno, y dos ediciones a la vez dejan conflicto sin perder versiones', async () => {
  const uno = await almacen(), r1 = await uno.el('recurso'), dos = await almacen(uno.kv, 'B'), M = uno.A.modelo();
  const res = await Promise.allSettled([uno.A.guardarAcuerdo(acuerdoNuevo(M, [r1], 'A')), dos.A.guardarAcuerdo(acuerdoNuevo(M, [r1], 'B'))]);
  assert.deepEqual(res.map(r => r.status).sort(), ['fulfilled', 'rejected']); assert.match(res.find(r => r.reason).reason.message, /Otro usuario/);
  await reposo(); await uno.A.pollNow(); await dos.A.pollNow(); const id = idAcuerdo([r1]), de = x => x.A.modelo().acuerdos.get(id); assert.deepEqual(de(uno), de(dos));
  const v = { ...editar(de(uno), { notas: 'de A' }, 'A'), versiones: [{ n: 1 }] }; await uno.A.guardarAcuerdo(v);
  await assert.rejects(dos.A.guardarAcuerdo(editar(de(dos), { notas: 'de B' }, 'B')), /Otro usuario/); assert.equal(dos.conflictos.length, 1);
  await reposo(); await dos.A.aplicarMiVersion(dos.conflictos[0]);
  assert.deepEqual([de(dos).notas, de(dos).estado, de(dos).versiones], ['de B', 'Borrador', [{ n: 1 }]]);
});

test('una carpeta sin acuerdos se abre igual, y otro usuario los ve al sondear', async () => {
  const uno = await almacen(), r1 = await uno.el('recurso'), dos = await almacen(uno.kv, 'B'); assert.equal(dos.A.modelo().acuerdos.size, 0);
  await uno.A.guardarAcuerdo(acuerdoNuevo(uno.A.modelo(), [r1], 'A')); await reposo(); await dos.A.pollNow(); assert.equal(dos.A.modelo().acuerdos.size, 1);
});

test('300 conexiones, 300 interfaces y 600 flujos, con 300 contratos aprobados: menos de 200 ms', () => {
  const ids = ['N1', 'N2', 'R0'], rels = [];
  for (let i = 1; i <= 300; i++) { ids.push('R' + i, 'K' + i, 'T' + i, 'I' + i, 'I' + (i + 300)); rels.push(...cnx('K' + i, 'R0', 'R' + i), `ofrece R${i} T${i}`, `usa K${i} T${i}`, ...flujo('I' + i, 'N1', 'N2', 'K' + i), ...flujo('I' + (i + 300), 'N2', 'N1', 'K' + i)); }
  const M = modelo(ids.join(' '), rels);
  for (let i = 1; i <= 300; i++) { const extremos = ['R0', 'R' + i], ac = acuerdoNuevo(M, extremos, 'a'); poner(M, { ...ac, estado: 'Aprobado', versiones: [{ n: 1, por: 'b', ts: '', datos: {}, base: {}, contenido: contenido(M, extremos, SIN) }] }); }
  const t = performance.now(); componentes(M, SIN); fronteras(M, SIN); avisosAcuerdos(M, SIN); const ms = performance.now() - t; assert.ok(ms < 200, ms + ' ms');
});

/* ---- Salidas ---- */
function conAcuerdos() {
  const M = modelo('N1 N2 R1 R2* R3 K1 K2 T1 I1', cnx('K1', 'R1', 'R2'), cnx('K2', 'R1', 'R3'), 'ofrece R1 T1', 'usa K1 T1', flujo('I1', 'N1', 'N2', 'K1')); at(M, 'T1', { capacidad: '4 Mbit/s' });
  aprobado(M, ['R1']); aprobado(M, ['R1', 'R2']); at(M, 'T1', { capacidad: '8 | 9' });
  M.vistas.set('V1', { id: 'V1', codigoNaf: 'P3', nombre: 'Uno', estado: 'Aprobado', elementos: ['R1', 'K1'] }); M.vistas.set('V2', { id: 'V2', codigoNaf: 'P3', nombre: 'Dos', estado: 'Aprobado', elementos: ['R3', 'K2'] });
  return M;
}

test('acuerdosDeVistas: los abiertos cuyo componente o conexión está en las vistas', () => {
  const M = conAcuerdos(); assert.deepEqual(acuerdosDeVistas(M, ['V1']), ['ICD.R1', 'CTR.R1.R2']); assert.deepEqual(acuerdosDeVistas(M, ['V2']), []);
  poner(M, retirar(M.acuerdos.get('ICD.R1'), 'ana')); assert.deepEqual(acuerdosDeVistas(M, ['V1']), ['CTR.R1.R2']); assert.deepEqual(acuerdosDeVistas({ ...M, acuerdos: undefined }, ['V1']), []);
});

test('ficha md de un ICD: interfaces, quién las usa, versiones y cambios', () => {
  const t = acuerdoMarkdown(conAcuerdos(), 'ICD.R1', { requisitosDe: id => id === 'T1' ? ['req:A-1'] : [] });
  for (const s of ['# ICD R1', '**Estado:** Aprobado v1, con cambios', '- T1 · Capacidad: 4 Mbit/s → 8 | 9', 'Capacidad: 8 \\| 9', '| T1 nT1 | K1 | R2 nR2 (externo) | Aprobado v1, con cambios |', '| v1 | ', '| T1 | A-1 |']) assert.ok(t.includes(s), s + '\n' + t);
});

test('ficha md de un contrato: conexiones, interfaces, flujos, versiones base y «Pendiente de aceptación»', () => {
  const M = conAcuerdos(), t = acuerdoMarkdown(M, 'CTR.R1.R2', { requisitosDe: SIN });
  for (const s of ['# CTR R1 / R2', '## Conexiones', '## Interfaces', '## Flujos', 'Origen: N1 nN1', 'Se basa en ICD R1: v1', 'Pendiente de aceptación']) assert.ok(t.includes(s), s + '\n' + t);
  M.elementos.get('R1').nombre = '<img src=x>'; assert.ok(!acuerdoMarkdown(M, 'CTR.R1.R2', { requisitosDe: SIN }).includes('<img'));
  assert.ok(acuerdoMarkdown(M, 'CTR.R1.R2', { requisitosDe: NO_LEIDOS }).includes('No se han podido leer los requisitos'));
});

test('paquete: icd/ y contratos/ solo con los de las vistas elegidas, enlazados en LEEME', () => {
  const M = conAcuerdos(), o = { proyecto: 'x', fecha: 'y', origen: 'z', requisitosDe: SIN }, rutas = vs => ficherosPaquete(M, { ...o, vistas: vs }).ficheros;
  const fs = rutas(['V1']), leeme = fs[0].texto; assert.deepEqual(fs.slice(-2).map(f => f.ruta), ['icd/ICD_R1.md', 'contratos/CTR_R1_R2.md']);
  for (const r of ['icd/ICD_R1.md', 'contratos/CTR_R1_R2.md']) assert.ok(leeme.includes(`](${r})`), leeme);
  assert.ok(!rutas(['V2']).some(f => /^(icd|contratos)/.test(f.ruta))); assert.ok(!rutas(['V2'])[0].texto.includes('ICD'));
  M.acuerdos.get('ICD.R1').referencia = '../../a'; assert.ok(rutas(['V1']).every(f => !f.ruta.includes('..')));
});

test('PDF: Anexo D con ICD y contratos; en una línea base sigue siendo «Vistas fuera de la línea base»', () => {
  const M = conAcuerdos(), c = contenidoDocumento(M, { vistas: ['V1'] }), d = c.anexos.at(-1); assert.equal(d.titulo, 'Anexo D. ICD y contratos');
  assert.deepEqual(d.filas.map(f => f.slice(0, 3)), [['ICD R1', 'R1 nR1', 'Aprobado v1, con cambios'], ['CTR R1 / R2', 'R1 nR1 - R2 nR2 (externo)', 'Aprobado v1, con cambios. Pendiente de aceptación']]);
  assert.match(d.filas[0][3], /T1 nT1.*Capacidad: 8/); assert.match(d.filas[0][4], /4 Mbit/);
  assert.match(contenidoDocumento(M, { vistas: ['V2'] }).anexos.at(-1).titulo, /Anexo C/);
  const lb = { id: 'H', nombre: 'H', cerrada: '', hash: '', vistas: [M.vistas.get('V1')], elementos: [...M.elementos.values()], relaciones: [...M.relaciones.values()], trazas: {}, excluidas: [] }, cl = contenidoDocumento(M, { origen: { tipo: 'linea', lb } });
  assert.match(cl.anexos.at(-1).titulo, /Vistas fuera/); assert.ok(!JSON.stringify(cl.vistas).includes('no tiene ICD') && !JSON.stringify(cl.vistas).includes('no tiene contrato'), 'los acuerdos no se congelan: no se dice que falten');
  assert.ok(!JSON.stringify(contenidoDocumento(M, { vistas: ['V1'], reqs: null })).includes('null'));
});

test('un componente nuevo no hereda el ICD de uno borrado', async () => {
  const { A, el } = await almacen(), r1 = await el('recurso'); await A.guardarAcuerdo(acuerdoNuevo(A.modelo(), [r1], 'A'));
  await A.borrarElemento(r1); const r2 = await el('recurso'); assert.notEqual(r2, r1); assert.deepEqual(componentes(A.modelo(), SIN).map(c => [c.componente.id, c.estado]), [[r2, 'SIN ICD'], [r1, 'SIN COMPONENTE']]);
});
