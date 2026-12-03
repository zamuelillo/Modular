// Propietario externo del requisito: dato de trabajo (no contenido), también en requisitos de DOORS.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as PR from '../../app/motor/proyecto.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', ana = PR.DEMO_USUARIOS[0];
async function demo() { const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true }); return RQP.leerOficial(io, P); }
const guardar = (d, r, cambios) => M.aplicar(d, [M.op('guardar', { col: 'requisitos', uid: r.uid, base: r, datos: { ...r, ...cambios } }, { cuenta: ana.cuenta })]);

test('poner y quitar el propietario no cambia la revisión ni el estado', async () => {
  const d = await demo(), r = Object.values(d.requisitos).find(x => x.estado === 'Aprobado');
  const a = guardar(d, r, { propietario: { id: 'pv-1', nombre: 'Acme' } });
  assert.equal(a.aplicadas.length, 1);
  const n = a.doc.requisitos[r.uid];
  assert.deepEqual(n.propietario, { id: 'pv-1', nombre: 'Acme' }); assert.equal(n.rev, r.rev); assert.equal(n.estado, 'Aprobado');
  const b = guardar(a.doc, n, { propietario: null });
  assert.equal(b.doc.requisitos[r.uid].propietario, null); assert.equal(b.doc.requisitos[r.uid].rev, r.rev);
});

test('un requisito de DOORS admite propietario', async () => {
  const d = await demo(), r = Object.values(d.requisitos).find(x => x.estado === 'Aprobado');
  d.requisitos[r.uid].doors = { modulo: 'SRS', id: '1', importado: '2026-12-03T00:00:00Z', por: ana.cuenta, fichero: 'srs.csv' };
  const a = guardar(d, d.requisitos[r.uid], { propietario: { id: 'pv-1', nombre: 'Acme' } });
  assert.equal(a.aplicadas.length, 1, JSON.stringify(a.conflictos));
  assert.equal(a.doc.requisitos[r.uid].propietario.nombre, 'Acme');
});
