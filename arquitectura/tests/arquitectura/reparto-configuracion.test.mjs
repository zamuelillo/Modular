import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asignadoA, repartoDeSistema } from '../../app/modulos/configuracion/js/publico.js';
import * as B from '../../app/modulos/arquitectura/js/presupuestos.js';
import { leerRequisitos } from '../../app/modulos/arquitectura/js/trazas.js';
import { criterioVacio, earsVacio, swapVacio } from '../../app/modulos/requisitos/js/ears.js';

const reparto = [{ uid: 'E1', codigo: 'ENE', nombre: 'Energía', masa_g: 1000, volumen_m3: null, decision: 'D-002' }, { uid: 'E2', codigo: 'BAT', nombre: 'Baterías', masa_g: 500, volumen_m3: 0.001, decision: 'D-004' }, { uid: 'E3', codigo: 'EST', nombre: 'Estructura', masa_g: 420, volumen_m3: null, decision: null }];
const l = (de, a, activo = true) => ({ de, a, activo });

test('reparto de un sistema: la traza manda, si no el código, y varios elementos suman', () => {
  assert.deepEqual(repartoDeSistema({ reparto }, [l('req:sis/EPS', 'cfg:E1'), l('cfg:E2', 'req:sis/EPS'), l('req:sis/EPS', 'cfg:E3', false)], 'EPS'), { masa_g: 1500, volumen_m3: 0.001, elementos: ['ENE', 'BAT'], decision: 'D-004' });
  assert.deepEqual(repartoDeSistema({ reparto }, [], 'EST'), { masa_g: 420, volumen_m3: null, elementos: ['EST'], decision: null });
  assert.equal(repartoDeSistema({ reparto }, [], 'EPS'), null); assert.equal(repartoDeSistema({}, [], 'EST'), null);
});

const masa = (valor, unidad = 'kg', swap = true) => ({ magnitud: 'masa', dir: '<=', valor, swap, original: { nombre: 'Masa', obj: valor / 1000, unidad } });
test('lo asignado a un requisito, en su unidad: por sistema, o de toda la aeronave si es el vinculado', () => {
  const C = { resumen: { reparto }, enlaces: [l('req:sis/EPS', 'cfg:E1')], vinculos: { mtow_g: 'req:U' } };
  assert.deepEqual(asignadoA(C, { ref: 'req:A', sistema: 'EPS', limites: [masa(4200)] }), ['Masa: 1 de 4,2 kg asignados a ENE (D-002)']);
  assert.deepEqual(asignadoA(C, { ref: 'req:A', sistema: 'EPS', limites: [masa(4200, 'kg', false)] }), [], 'un criterio suelto no es del sistema entero');
  assert.deepEqual(asignadoA({ ...C, resumen: { reparto, sistemas: [{ asignacion_g: 1000 }, { asignacion_g: 420 }] } }, { ref: 'req:U', sistema: 'UAV', limites: [masa(12000)] }), ['Masa: 1,42 de 12 kg asignados a los sistemas']);
  assert.deepEqual(asignadoA(null, { ref: 'req:A', sistema: 'EPS', limites: [masa(1)] }), []);
});

const requisito = (uid, criterio, extra = {}) => ({ uid, id: uid, titulo: uid, texto: '', estado: 'Aprobado', rev: 1, tipo: 'PRE', nivel: 'L1', sistema: 's', modo: 'libre', ears: earsVacio(), criterio: { ...criterioVacio(), nombre: 'X', ...criterio }, swap: swapVacio(), ...extra });
const io = fs => ({ leer: async p => { const k = Object.keys(fs).find(k => p.endsWith(k)); return k ? { texto: JSON.stringify(fs[k]) } : null; }, listar: async () => [] });
const documento = { formato: 'vertice-requisitos', esquema: 99, revision: 1, config: {}, usuarios: {}, sistemas: { s: { uid: 's', codigo: 'EPS', nombre: 'E' } }, planes: {}, relaciones: {}, revisiones: {}, registro: [],
  requisitos: { AUT: requisito('AUT', { dir: '>=', obj: '60', unidad: 'min' }), LAT: requisito('LAT', { dir: '<=', obj: '200', unidad: 'ms' }) } };
test('la autonomía vinculada se reparte en Configuración; su presupuesto se conserva y avisa', async () => {
  const { FORMATO, ESQUEMA } = await import('../../app/modulos/requisitos/js/modelo.js'), d = { ...documento, formato: FORMATO, esquema: ESQUEMA };
  const sin = await leerRequisitos(io({ '/requisitos/requisitos.json': d }), 'P'); assert.equal(sin.get('req:AUT').limite.obj, 60); assert.equal(sin.get('req:AUT').enConfiguracion, false);
  const con = await leerRequisitos(io({ '/requisitos/requisitos.json': d, '/configuracion/kv/limites.json': { autonomia_min: 'req:AUT' } }), 'P'), a = con.get('req:AUT');
  assert.deepEqual([a.limite, a.enConfiguracion, a.swap], [null, true, ['X ≥ 60 min']]); assert.equal(con.get('req:LAT').limite.obj, 200);
  const M = { elementos: new Map(), decisiones: new Map(), presupuestos: new Map([['P1', { id: 'P1', nombre: 'P', requisito: 'req:AUT', regla: 'Suma', notas: '', partidas: [], base: { version: 'rev 1', dir: '>=', obj: 60, unidad: 'min' }, riesgo: null, estado: 'Abierto', historial: [] }]]) };
  const [f] = B.listaPresupuestos(M, con); assert.equal(f.porRevisar, 'Ahora se reparte en Configuración'); assert.equal(f.limite.obj, 60);
  assert.throws(() => B.repasado(M, f.p, { requisitos: con, cuenta: 'a' })); assert.equal(B.retirar(f.p, 'a').estado, 'Retirado');
});
