import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repartoDeSistema } from '../../app/modulos/configuracion/js/publico.js';

const reparto = [{ uid: 'E1', codigo: 'ENE', nombre: 'Energía', masa_g: 1000, volumen_m3: null, decision: 'D-002' }, { uid: 'E2', codigo: 'BAT', nombre: 'Baterías', masa_g: 500, volumen_m3: 0.001, decision: 'D-004' }, { uid: 'E3', codigo: 'EST', nombre: 'Estructura', masa_g: 420, volumen_m3: null, decision: null }];
const l = (de, a, activo = true) => ({ de, a, activo });

test('reparto de un sistema: la traza manda, si no el código, y varios elementos suman', () => {
  assert.deepEqual(repartoDeSistema({ reparto }, [l('req:sis/EPS', 'cfg:E1'), l('cfg:E2', 'req:sis/EPS'), l('req:sis/EPS', 'cfg:E3', false)], 'EPS'), { masa_g: 1500, volumen_m3: 0.001, elementos: ['ENE', 'BAT'], decision: 'D-004' });
  assert.deepEqual(repartoDeSistema({ reparto }, [], 'EST'), { masa_g: 420, volumen_m3: null, elementos: ['EST'], decision: null });
  assert.equal(repartoDeSistema({ reparto }, [], 'EPS'), null); assert.equal(repartoDeSistema({}, [], 'EST'), null);
});
