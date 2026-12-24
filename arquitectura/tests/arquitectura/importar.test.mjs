import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { plantilla, leerLibro, analizar } from '../../app/modulos/arquitectura/js/importar.js';

const XL = createRequire(import.meta.url)('../../app/vendor/xlsx.full.min.js');

/* Libro de prueba: { Elementos: [[...cabecera], [...fila]…], Relaciones: […] } → bytes de un .xlsx */
function libro(hojas) {
  const wb = XL.utils.book_new();
  for (const [n, filas] of Object.entries(hojas)) XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(filas), n);
  return XL.write(wb, { type: 'array', bookType: 'xlsx' });
}
const CAB_E = ['Tipo', 'Código', 'Nombre', 'Descripción', 'Capa C3', 'Padre'];
const CAB_R = ['Tipo', 'Origen', 'Destino'];
const modelo = (els = [], rels = []) => ({ elementos: new Map(els.map(e => [e.id, e])), relaciones: new Map(rels.map(r => [r.id, r])), vistas: new Map() });
const EXISTE = { id: 'CAP-0001', tipo: 'capacidad', codigo: 'C1', nombre: 'Existente' };

test('la plantilla tiene sus tres hojas y se lee vacía', () => {
  const wb = plantilla(XL);
  assert.deepEqual(wb.SheetNames, ['Elementos', 'Relaciones', 'Valores']);
  const datos = XL.write(wb, { type: 'array', bookType: 'xlsx' });
  assert.deepEqual(leerLibro(XL, datos), { elementos: [], relaciones: [] });
  const valores = XL.utils.sheet_to_json(wb.Sheets.Valores, { header: 1 }).flat().join(' ');
  assert.match(valores, /Capability/); assert.match(valores, /depende de/); assert.match(valores, /Core Enterprise Services/);
});

test('leerLibro: títulos sin tildes ni mayúsculas, valores como texto recortado y filas vacías fuera', () => {
  const datos = libro({ elementos: [['TIPO', 'codigo', 'NOMBRE', 'descripcion', 'capa c3', 'padre'], ['capacidad', 1.1, '  Mando  ', '', '', ''], [], ['Servicio', ' S1 ', 'Mensajería', 'x', '', '']] });
  const l = leerLibro(XL, datos);
  assert.deepEqual(l.elementos.map(e => [e.fila, e.tipo, e.codigo, e.nombre]), [[2, 'capacidad', '1.1', 'Mando'], [4, 'Servicio', 'S1', 'Mensajería']]);
});

test('leerLibro: una sola hoja con otro nombre se lee como Elementos; un fichero que no es Excel da un error claro', () => {
  const l = leerLibro(XL, libro({ Hoja1: [CAB_E, ['capacidad', 'C9', 'Nueve']] }));
  assert.equal(l.elementos.length, 1);
  assert.throws(() => leerLibro(XL, libro({ A: [['x']], B: [['y']] })), /no tiene una hoja «Elementos» ni «Relaciones»/);
  assert.throws(() => leerLibro(XL, new TextEncoder().encode('\u0000\u0001no es un excel\u00ff')), /No se pudo leer el fichero como Excel/);
});

const analiza = (M, hojas) => analizar(M, leerLibro(XL, libro(hojas)));

test('analizar elementos: tipo por clave, nombre o NAF; capa sin mayúsculas; existe; repetido', () => {
  const a = analiza(modelo([EXISTE]), { Elementos: [CAB_E,
    ['capacidad', 'C2', 'Dos', '', 'core enterprise services', ''],
    ['Servicio', 'S1', 'Uno', '', '', ''],
    ['Capability', 'c3', 'Tres', '', '', ''],
    ['capacidad', ' c1 ', 'Ya está', '', '', ''],
    ['capacidad', 'C2', 'Repetida', '', '', ''],
    ['nave', 'X1', 'Rara', '', '', ''],
    ['capacidad', 'C4', 'Cuatro', '', 'Capa inventada', ''],
    ['capacidad', '', 'Sin código', '', '', '']] });
  const acc = a.elementos.map(e => e.accion);
  assert.deepEqual(acc, ['nuevo', 'nuevo', 'nuevo', 'existe', 'error', 'error', 'error', 'error']);
  assert.equal(a.elementos[0].datos.capaC3, 'Core Enterprise Services');
  assert.equal(a.elementos[1].datos.tipo, 'servicio');
  assert.equal(a.elementos[2].datos.tipo, 'capacidad');
  assert.match(a.elementos[4].motivo, /repetido/);
  assert.match(a.elementos[5].motivo, /tipo/i);
  assert.match(a.elementos[6].motivo, /capa/i);
  assert.match(a.elementos[7].motivo, /código/);
  assert.deepEqual([a.resumen.nuevos, a.resumen.existen, a.resumen.errores], [3, 1, 4]);
});

test('analizar padres: más abajo vale; inexistente o no permitido es error de la fila', () => {
  const a = analiza(modelo([EXISTE]), { Elementos: [CAB_E,
    ['capacidad', 'C1.1', 'Hija', '', '', 'C1.0'],
    ['capacidad', 'C1.0', 'Madre', '', '', ''],
    ['capacidad', 'C1.2', 'Nieta de existente', '', '', 'c1'],
    ['capacidad', 'C1.3', 'Huérfana', '', '', 'NOEXISTE'],
    ['servicio', 'S1', 'Servicio', '', '', ''],
    ['capacidad', 'C1.4', 'Hija de servicio', '', '', 'S1']] });
  assert.deepEqual(a.elementos.map(e => e.accion), ['nuevo', 'nuevo', 'nuevo', 'error', 'nuevo', 'error']);
  assert.match(a.elementos[3].motivo, /padre/);
  assert.match(a.elementos[5].motivo, /descompone/);
  const rp = a.relaciones.filter(r => r.hoja === 'Elementos');
  assert.deepEqual(rp.map(r => [r.tipo, r.origen, r.destino, r.accion]), [['descompone', 'C1.0', 'C1.1', 'nuevo'], ['descompone', 'C1', 'C1.2', 'nuevo']]);
});

test('analizar relaciones: extremos en error, no permitida, repetida en la hoja y ya existente', () => {
  const S = { id: 'SRV-0001', tipo: 'servicio', codigo: 'S0', nombre: 'Servicio' };
  const a = analiza(modelo([EXISTE, S], [{ id: 'REL-0001', tipo: 'depende', de: 'CAP-0001', a: 'CAP-0001' }]), {
    Elementos: [CAB_E, ['capacidad', 'C2', 'Dos', '', '', ''], ['nave', 'X1', 'Mal', '', '', '']],
    Relaciones: [CAB_R,
      ['depende de', 'C2', 'C1'],
      ['depende', 'c2', 'C1'],
      ['depende', 'C2', 'X1'],
      ['depende', 'C2', 'S0'],
      ['depende', 'C1', 'C1'],
      ['inventada', 'C2', 'C1'],
      ['depende', 'C2', 'NADA']] });
  const r = a.relaciones.filter(x => x.hoja === 'Relaciones');
  assert.deepEqual(r.map(x => x.accion), ['nuevo', 'error', 'error', 'error', 'existe', 'error', 'error']);
  assert.match(r[1].motivo, /repetida/);
  assert.match(r[2].motivo, /error/);
  assert.match(r[3].motivo, /no está permitida/);
  assert.match(r[5].motivo, /tipo/i);
  assert.match(r[6].motivo, /no existe/);
  assert.deepEqual([a.resumen.relNuevas, a.resumen.relExisten, a.resumen.relErrores], [1, 1, 5]);
});

/* ---- Ejecutar y deshacer (Task 2) ---- */
import { afterEach } from 'node:test';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { crearDisposicion } from '../../app/modulos/arquitectura/js/barra.js';
import { ejecutar } from '../../app/modulos/arquitectura/js/importar.js';

const abiertos = [];
afterEach(() => { abiertos.splice(0).forEach(x => x.parar()); });
async function almacen() {
  const io = new IoSimulado(new KvMemoria());
  const A = await abrirModelo(io, 'Z:/p', { quien: () => 'DEMO\\luis', cliente: 'A', sondeoMs: 50 });
  abiertos.push(A);
  return { A, io, D: crearDisposicion({ almacen: A, colocacion: () => ({}), quien: () => 'DEMO\\luis' }) };
}
const HOJAS = { Elementos: [CAB_E, ['objetivo', 'O1', 'Objetivo', '', '', ''], ['capacidad', 'C1', 'Uno', '', '', 'O1'], ['servicio', 'S1', 'Servicio', '', '', '']],
  Relaciones: [CAB_R, ['depende', 'C1', 'C1']] };

test('ejecutar crea lo nuevo como Propuesto y, con vista, solo mete los tipos que admite', async () => {
  const { A } = await almacen();
  const v = await A.crearVista({ codigoNaf: 'C1', nombre: 'C1' });
  const an = analizar(A.modelo(), leerLibro(XL, libro(HOJAS)));
  const pasos = [];
  const r = await ejecutar(A, an, { vista: v.id, quien: () => 'DEMO\\luis', progreso: (h, t) => pasos.push([h, t]) });
  assert.deepEqual(r.creados, { elementos: 3, relaciones: 2 });
  assert.equal(r.faltan, 0); assert.equal(r.error, undefined);
  const M = A.modelo(), porCodigo = c => [...M.elementos.values()].find(e => e.codigo === c);
  assert.ok(['O1', 'C1', 'S1'].every(c => porCodigo(c)?.estado === 'Propuesto'));
  assert.deepEqual([...M.relaciones.values()].map(x => x.tipo).sort(), ['depende', 'descompone']);
  assert.deepEqual(M.vistas.get(v.id).elementos.sort(), [porCodigo('O1').id, porCodigo('C1').id].sort());
  assert.deepEqual(pasos.at(-1), [5, 5]);
});

test('deshacer quita toda la importación en un paso y rehacer la repone con los mismos ids', async () => {
  const { A, D } = await almacen();
  const v = await A.crearVista({ codigoNaf: 'C1', nombre: 'C1' });
  const r = await ejecutar(A, analizar(A.modelo(), leerLibro(XL, libro(HOJAS))), { vista: v.id, quien: () => 'DEMO\\luis' });
  const ids = r.cambios.map(c => c.despues.id).sort();
  await D.anotar('importar Excel', r.cambios);
  await D.deshacer();
  assert.equal(A.modelo().elementos.size, 0); assert.equal(A.modelo().relaciones.size, 0);
  assert.deepEqual(A.modelo().vistas.get(v.id).elementos, []);
  await D.rehacer();
  assert.deepEqual([...A.modelo().elementos.keys(), ...A.modelo().relaciones.keys()].sort(), ids);
  assert.equal(A.modelo().vistas.get(v.id).elementos.length, 2);
});

test('si alguien enlaza algo importado con otro elemento, deshacer no borra nada', async () => {
  const { A, D } = await almacen();
  const otra = await A.crearElemento({ tipo: 'capacidad', codigo: 'X', nombre: 'Otra' });
  const r = await ejecutar(A, analizar(A.modelo(), leerLibro(XL, libro(HOJAS))), {});
  await D.anotar('importar Excel', r.cambios);
  const c1 = [...A.modelo().elementos.values()].find(e => e.codigo === 'C1');
  await A.crearRelacion({ tipo: 'depende', de: otra.id, a: c1.id });
  const antes = A.modelo().elementos.size;
  assert.equal(await D.deshacer(), false);
  assert.equal(A.modelo().elementos.size, antes);
});

test('si la carpeta falla a mitad, lo creado se queda y se dice cuántos faltan', async () => {
  const { A, io } = await almacen();
  const r = await ejecutar(A, analizar(A.modelo(), leerLibro(XL, libro(HOJAS))), { progreso: h => { if (h === 2) io.caida = true; } });
  io.caida = false;
  assert.equal(r.creados.elementos, 2);
  assert.equal(r.faltan, 3);
  assert.match(r.error, /carpeta/);
  assert.equal(r.cambios.length, 2);
});

test('atributos de flujos y conexiones: columnas opcionales, valores sin mayúsculas, errores claros', async () => {
  const cab = [...CAB_E, 'Criticidad', 'Clasificación', 'Horizonte', 'Medio', 'Información intercambiada'];
  const an = analizar(modelo(), leerLibro(XL, libro({ Elementos: [cab,
    ['informacion', 'IE-1', 'Órdenes', '', '', '', 'crítica', 'reservado', '', '', 'OPORD'],
    ['conexion', 'K1', 'SATCOM', '', '', '', '', '', 'objetivo', 'SATCOM', ''],
    ['informacion', 'IE-2', 'Mal', '', '', '', 'Urgentísima', '', '', '', ''],
    ['capacidad', 'C9', 'Cap', '', '', '', 'Alta', '', '', '', '']] })));
  const [f, k, mal, cap] = an.elementos;
  assert.deepEqual(f.datos.atributos, { criticidad: 'Crítica', clasificacion: 'RESERVADO', contenido: 'OPORD' });
  assert.deepEqual(k.datos.atributos, { horizonte: 'Objetivo', medio: 'SATCOM' });
  assert.equal(mal.accion, 'error'); assert.match(mal.motivo, /valor de «Criticidad» desconocido «Urgentísima»/);
  assert.equal(cap.accion, 'error'); assert.match(cap.motivo, /«Criticidad» no se aplica a Capacidad/);
  const { A } = await almacen();
  const an2 = analizar(A.modelo(), leerLibro(XL, libro({ Elementos: [cab, ['informacion', 'IE-1', 'Órdenes', '', '', '', 'Alta', '', '', '', '']] })));
  await ejecutar(A, an2, { quien: () => 'DEMO\\luis' });
  assert.equal([...A.modelo().elementos.values()][0].atributos.criticidad, 'Alta');
  const cols = XL.utils.sheet_to_json(plantilla(XL).Sheets.Elementos, { header: 1 })[0];
  assert.ok(['Criticidad', 'Clasificación', 'Medio', 'Horizonte'].every(c => cols.includes(c)), cols.join());
});

test('analizar: respeta el motivo y la hoja que trae la fila', async () => {
  const { analizar } = await import('../../app/modulos/arquitectura/js/importar.js');
  const M = { elementos: new Map(), relaciones: new Map(), vistas: new Map() };
  const a = analizar(M, { elementos: [{ fila: 1, hoja: 'H1', tipo: 'Requirement', nombre: 'x', motivo: 'no vale' }, { fila: 2, hoja: 'H1', tipo: 'capacidad', codigo: 'C-1', nombre: 'c' }],
    relaciones: [{ fila: 1, hoja: 'H2', tipo: 'descompone', origen: 'C-1', destino: 'C-1', motivo: 'tampoco' }] });
  assert.equal(a.elementos[0].accion, 'error'); assert.equal(a.elementos[0].motivo, 'no vale'); assert.equal(a.elementos[0].hoja, 'H1');
  assert.equal(a.elementos[1].accion, 'nuevo'); assert.equal(a.elementos[1].hoja, 'H1');
  assert.equal(a.relaciones[0].accion, 'error'); assert.equal(a.relaciones[0].motivo, 'tampoco'); assert.equal(a.relaciones[0].hoja, 'H2');
});

test('importar Excel: función con «Capa de la función», ámbito y relación «se asigna a»', () => {
  const a = analiza(modelo(), { Elementos: [['Tipo', 'Código', 'Nombre', 'Capa de la función', 'Ámbito'], ['Función de recurso', 'F1', 'Enrutar', 'aplicacion', ''], ['nodo', 'N1', 'Mando', '', 'externo'], ['recurso', 'R1', 'Radio', '', '']],
    Relaciones: [CAB_R, ['se asigna a', 'N1', 'R1'], ['ejecuta', 'R1', 'F1']] });
  assert.deepEqual(a.elementos.map(e => [e.accion, e.motivo]), [['nuevo', undefined], ['nuevo', undefined], ['nuevo', undefined]]);
  assert.equal(a.elementos[0].datos.atributos.capaFuncion, 'Aplicación'); assert.equal(a.elementos[1].datos.atributos.ambito, 'Externo');
  assert.deepEqual(a.relaciones.map(r => [r.accion, r.tipo ?? r.datos?.tipo]), [["nuevo", "asigna"], ['nuevo', 'ejecuta']]);
});

test('especializa: la fila que cierra un círculo es un error, con el modelo y con la propia hoja', () => {
  const M = modelo([{ id: 'REC-0001', tipo: 'recurso', codigo: 'R1', nombre: 'Uno' }, { id: 'REC-0002', tipo: 'recurso', codigo: 'R2', nombre: 'Dos' }], [{ id: 'REL-0001', tipo: 'especializa', de: 'REC-0001', a: 'REC-0002' }]);
  const r = analiza(M, { Elementos: [CAB_E, ['recurso', 'R3', 'Tres', '', '', '']], Relaciones: [CAB_R, ['especializa', 'R2', 'R3'], ['especializa a', 'R3', 'R1'], ['especializa', 'R1', 'R2']] });
  assert.deepEqual(r.relaciones.map(x => x.accion), ['nuevo', 'error', 'existe']); assert.match(r.relaciones[1].motivo, /círculo/);
});
