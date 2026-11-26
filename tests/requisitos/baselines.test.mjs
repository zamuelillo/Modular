// Baselines (propuesta y cerrada), reabrir un aprobado y filtros de la entrega A.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import * as B from '../../app/modulos/requisitos/js/baselines.js';
import * as PR from '../../app/motor/proyecto.js';
import * as MEN from '../../app/motor/mensajes.js';
import * as ENL from '../../app/motor/enlaces.js';
import * as RQP from '../../app/modulos/requisitos/js/publico.js';
import * as VVP from '../../app/modulos/vv/js/publico.js';
const V = { ...MEN, ...ENL, ...RQP, ...VVP };
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', [ana, luis, eva] = PR.DEMO_USUARIOS;
async function demo() { const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true }); return { io, A: await V.carpetaAlmacen(io, P), d: await V.leerOficial(io, P) }; }

test('propuesta con todos los activos; al cerrar solo los aprobados, con hash e inmutable', async () => {
  const { io, A, d } = await demo();
  const act = Object.values(d.requisitos).filter(r => M.ESTADOS_ACTIVOS.includes(r.estado)), apr = act.filter(r => r.estado === 'Aprobado');
  const p = await B.proponer(io, A, d, { nombre: 'PDR', por: 'Ana', cuenta: ana.cuenta });
  assert.equal(p.estado, 'propuesta'); assert.equal(p.requisitos.length, act.length);
  assert.ok(B.comparar(p, d).iguales);
  const c = await B.cerrar(io, A, d, p.id, { por: 'Eva', cuenta: eva.cuenta });
  assert.equal(c.requisitos.length, apr.length); assert.ok(c.requisitos.every(r => r.estado === 'Aprobado'));
  assert.equal(c.excluidos.length, act.length - apr.length); assert.ok(await B.verificar(c));
  await assert.rejects(B.proponer(io, A, d, { id: p.id, nombre: 'PDR' }), /cerrada/);
  await assert.rejects(B.cerrar(io, A, d, p.id, {}), /ya está cerrada/);
  const L = await V.leerBaselines(io, P); assert.equal(V.baselineVigente(L).id, p.id);
  const alterada = { ...c, requisitos: c.requisitos.map((r, i) => i ? r : { ...r, texto: 'x' }) }; assert.equal(await B.verificar(alterada), false);
});

test('comparar: cambios de contenido, de estado, nuevos y fuera', async () => {
  const { io, A, d } = await demo();
  const p = await B.proponer(io, A, d, { nombre: 'CDR' });
  const x = M.clone(d), [r1, r2, r3] = Object.values(x.requisitos);
  r1.texto += ' (cambiado)'; r1.rev += 1; r2.estado = 'Eliminado'; r3.estado = r3.estado === 'Aprobado' ? 'En progreso' : 'Aprobado';
  x.requisitos.nuevo = { ...M.clone(r3), uid: 'nuevo', id: 'NEW-1', estado: 'En progreso' };
  const c = B.comparar(p, x);
  assert.deepEqual(c.cambiados.map(y => y.id), [r1.id]); assert.ok(c.cambiados[0].campos.includes('texto'));
  assert.deepEqual(c.eliminados.map(y => y.id), [r2.id]); assert.deepEqual(c.estado.map(y => y.id), [r3.id]); assert.deepEqual(c.nuevos.map(y => y.id), ['NEW-1']);
});

test('reabrir un aprobado: autoridad o administrador, con comentario obligatorio', () => {
  const d = M.documentoNuevo({ nombre: 'X', codigo: 'X', cuenta: 'D\\adm' });
  d.usuarios['D\\aut'] = { cuenta: 'D\\aut', roles: ['autoridad'], activo: true }; d.usuarios['D\\val'] = { cuenta: 'D\\val', roles: ['validador'], activo: true };
  const s = M.sistemaNuevo({ codigo: 'S', nombre: 'S' }); d.sistemas[s.uid] = s;
  const r = M.requisitoNuevo(d, { sistema: s.uid, cuenta: 'D\\adm', titulo: 't', texto: 'The S shall x.' }); r.estado = 'Aprobado'; r.ver = 1; d.requisitos[r.uid] = r;
  assert.deepEqual(M.transicionesPosibles(d, r, 'D\\val').map(t => t.a), []);
  assert.ok(M.transicionesPosibles(d, r, 'D\\aut').some(t => t.a === 'En progreso' && t.etiqueta === 'Reabrir'));
  assert.ok(M.transicionesPosibles(d, r, 'D\\adm').some(t => t.a === 'En progreso'));
  const sin = M.aplicar(d, [M.op('decision', { requisito: r.uid, rev: r.rev, de: 'Aprobado', a: 'En progreso', rol: 'autoridad', comentario: '' }, { cuenta: 'D\\aut' })]);
  assert.match(sin.conflictos[0].motivo, /comentario/);
  const con = M.aplicar(d, [M.op('decision', { requisito: r.uid, rev: r.rev, de: 'Aprobado', a: 'En progreso', rol: 'autoridad', comentario: 'Cambio de alcance' }, { cuenta: 'D\\aut' })]);
  assert.equal(con.doc.requisitos[r.uid].estado, 'En progreso'); assert.equal(con.doc.registro.at(-1).comentario, 'Cambio de alcance');
});
