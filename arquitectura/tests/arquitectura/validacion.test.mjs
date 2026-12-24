import test from 'node:test';
import assert from 'node:assert/strict';
import { informe, bloqueosDeVista } from '../../app/modulos/arquitectura/js/rigor.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';

const el = (id, tipo, extra = {}) => ({ id, tipo, codigo: id, nombre: 'N-' + id, descripcion: '', capaC3: 'Core', estado: 'Propuesto', ...extra });
const rel = (id, tipo, de, a) => ({ id, tipo, de, a, descripcion: '' });
function modelo(els, rels = []) {
  return { elementos: new Map(els.map(e => [e.id, e])), relaciones: new Map(rels.map(r => [r.id, r])), vistas: new Map() };
}
const reglas = av => av.map(a => a.regla);

test('servicio sin actividad', () => {
  const av = validar(modelo([el('SRV-1', 'servicio')]));
  assert.deepEqual(reglas(av), ['servicio-sin-actividad']);
  assert.equal(av[0].elemento, 'SRV-1');
  assert.equal(av[0].nivel, 'aviso');
  assert.match(av[0].texto, /SRV-1/);
  const ok = modelo([el('SRV-1', 'servicio'), el('ACT-1', 'actividad'), el('CAP-1', 'capacidad')],
    [rel('R1', 'soporta', 'SRV-1', 'ACT-1'), rel('R2', 'contribuye', 'ACT-1', 'CAP-1')]);
  assert.deepEqual(reglas(validar(ok)), ['capacidad-sin-requisito']);
});

test('recurso sin servicio', () => {
  for (const t of ['recurso', 'software', 'plataforma', 'rol']) {
    assert.deepEqual(reglas(validar(modelo([el('X-1', t)]))), ['recurso-sin-servicio'], t);
  }
  const m = modelo([el('S-1', 'servicio'), el('A-1', 'actividad'), el('C-1', 'capacidad'), el('R-1', 'recurso'), el('R-2', 'rol')],
    [rel('1', 'soporta', 'S-1', 'A-1'), rel('2', 'contribuye', 'A-1', 'C-1'), rel('3', 'implementa', 'R-1', 'S-1'), rel('4', 'realiza', 'R-2', 'A-1')]);
  assert.deepEqual(reglas(validar(m, { requisitosDe: () => ['REQ-1'] })), ['realizacion-directa']);
});

test('actividad sin capacidad', () => {
  assert.deepEqual(reglas(validar(modelo([el('A-1', 'actividad')]))), ['actividad-sin-capacidad']);
});

test('sin capa C3', () => {
  const av = validar(modelo([el('S-1', 'servicio', { capaC3: '' }), el('A-1', 'actividad')],
    [rel('1', 'soporta', 'S-1', 'A-1')]));
  assert.deepEqual(reglas(av), ['actividad-sin-capacidad', 'sin-capa-c3']);
  assert.ok(av.some(a => a.regla === 'sin-capa-c3' && a.elemento === 'S-1'));
  assert.deepEqual(reglas(validar(modelo([el('N-1', 'nodo', { capaC3: '' })]))), []);
});

test('relación no permitida', () => {
  const m = modelo([el('A-1', 'actividad'), el('B-1', 'actividad')], [rel('R9', 'soporta', 'A-1', 'B-1')]);
  const av = validar(m).filter(a => a.regla === 'relacion-no-permitida');
  assert.equal(av.length, 1);
  assert.equal(av[0].elemento, 'R9');
  assert.equal(av[0].nivel, 'error');
});

test('relaciones con extremos ausentes se ignoran', () => {
  const m = modelo([el('A-1', 'actividad')], [rel('R1', 'soporta', 'X', 'A-1')]);
  assert.ok(!reglas(validar(m)).includes('relacion-no-permitida'));
});

test('código duplicado', () => {
  const m = modelo([el('N-1', 'nodo', { codigo: 'D' }), el('N-2', 'nodo', { codigo: 'D' }), el('N-3', 'nodo', { codigo: 'E' })]);
  const av = validar(m);
  assert.deepEqual(av.map(a => [a.regla, a.elemento]), [['codigo-duplicado', 'N-1'], ['codigo-duplicado', 'N-2']]);
});

test('retirados no se validan ni satisfacen', () => {
  const m = modelo([el('S-1', 'servicio', { estado: 'Retirado' })]);
  assert.deepEqual(validar(m), []);
  const m2 = modelo([el('S-1', 'servicio'), el('A-1', 'actividad', { estado: 'Retirado' })], [rel('1', 'soporta', 'S-1', 'A-1')]);
  assert.ok(reglas(validar(m2)).includes('servicio-sin-actividad'));
});

test('requisitos', () => {
  const m = modelo([el('CAP-1', 'capacidad'), el('S-1', 'servicio'), el('A-1', 'actividad')],
    [rel('1', 'soporta', 'S-1', 'A-1'), rel('2', 'contribuye', 'A-1', 'CAP-1')]);
  assert.deepEqual(reglas(validar(m)), ['capacidad-sin-requisito']);
  assert.deepEqual(validar(m, { requisitosDe: id => (id === 'CAP-1' ? ['REQ-1'] : []) }), []);
  const av = validar(m, { requisitosDe: id => (id === 'CAP-1' ? ['REQ-1'] : []), exigirRequisitoEnServicios: true });
  assert.deepEqual(av.map(a => [a.regla, a.elemento]), [['servicio-sin-requisito', 'S-1']]);
});

test('orden por regla y luego código', () => {
  const m = modelo([el('S-2', 'servicio'), el('S-1', 'servicio'), el('A-1', 'actividad')]);
  assert.deepEqual(validar(m).map(a => a.elemento), ['S-1', 'S-2', 'A-1']);
});

test('I5: los elementos sin código no se avisan como código repetido', () => {
  const M = { elementos: new Map([
    ['CAP-0001', { id: 'CAP-0001', tipo: 'capacidad', codigo: '', nombre: 'A', estado: 'Propuesto' }],
    ['CAP-0002', { id: 'CAP-0002', tipo: 'capacidad', codigo: '', nombre: 'B', estado: 'Propuesto' }],
    ['CAP-0005', { id: 'CAP-0005', tipo: 'capacidad', nombre: 'E', estado: 'Propuesto' }],
    ['CAP-0006', { id: 'CAP-0006', tipo: 'capacidad', nombre: 'F', estado: 'Propuesto' }],
    ['CAP-0003', { id: 'CAP-0003', tipo: 'capacidad', codigo: 'X', nombre: 'C', estado: 'Propuesto' }],
    ['CAP-0004', { id: 'CAP-0004', tipo: 'capacidad', codigo: 'X', nombre: 'D', estado: 'Propuesto' }],
  ]), relaciones: new Map(), vistas: new Map() };
  const d = validar(M, { requisitosDe: () => ['req:R'] }).filter(a => a.regla === 'codigo-duplicado');
  assert.deepEqual(d.map(a => a.elemento), ['CAP-0003', 'CAP-0004']);
});

test('una relación hacia un tipo equivocado no cuenta como «sale»', () => {
  const av = validar(modelo([el('SRV-1', 'servicio'), el('CAP-1', 'capacidad')], [rel('R1', 'soporta', 'SRV-1', 'CAP-1')]));
  assert.ok(reglas(av).includes('servicio-sin-actividad'));
  assert.ok(reglas(av).includes('relacion-no-permitida'));
});

test('flujos: enlace directo es aviso (no «no permitida»), los bloqueantes son errores y bloquean todas las vistas que tocan', () => {
  const m = modelo([el('R-1', 'recurso'), el('R-2', 'plataforma'), el('N-1', 'nodo', { capaC3: '' }), el('F-1', 'informacion', { capaC3: '', atributos: {} })],
    [rel('X1', 'conecta', 'R-1', 'R-2'), rel('X2', 'emite', 'N-1', 'F-1')]);
  m.vistas.set('L', { id: 'L', codigoNaf: 'L3', elementos: ['N-1'] }); m.vistas.set('C', { id: 'C', codigoNaf: 'C1', elementos: ['N-1'] });
  const av = validar(m);
  assert.ok(!reglas(av).includes('relacion-no-permitida'));
  const ed = av.find(a => a.regla === 'enlace-directo');
  assert.equal(ed.nivel, 'aviso'); assert.equal(ed.elemento, 'X1'); assert.match(ed.texto, /conviértelo en conexión física/);
  const sd = av.find(a => a.regla === 'flujo-sin-dueno');
  assert.equal(sd.nivel, 'error'); assert.equal(sd.elemento, 'F-1');
  const i = informe(m, { avisos: av, perfil: 'Exploración', reqs: new Map(), hoy: '2027-01-01' });
  for (const v of ['L', 'C']) assert.deepEqual(bloqueosDeVista(i, v).map(a => a.regla), ['flujo-sin-dueno']);
});

import { entradaDisposicion } from '../../app/modulos/arquitectura/js/dibujo.js';
import { colocarVista } from '../../app/modulos/arquitectura/js/disposicion.js';
test('especializa en círculo (dos equipos a la vez): un error por implicado, bloquea siempre y la vista se coloca', () => {
  const M = modelo([el('R1', 'recurso'), el('R2', 'recurso'), el('R3', 'recurso')], [rel('A', 'especializa', 'R1', 'R2'), rel('B', 'especializa', 'R2', 'R1'), rel('C', 'especializa', 'R3', 'R1')]);
  M.vistas = new Map([['V', { id: 'V', codigoNaf: 'P1', elementos: ['R1', 'R2', 'R3'], estado: 'Aprobado' }]]);
  const avisos = validar(M).filter(a => a.regla === 'especializa-en-circulo');
  assert.deepEqual(avisos.map(a => [a.elemento, a.nivel]), [['R1', 'error'], ['R2', 'error']]); assert.match(avisos[0].texto, /R1 «N-R1».*círculo/);
  assert.equal(bloqueosDeVista(informe(M, { avisos, perfil: 'Exploración', hoy: '2026-12-24' }), 'V').length, 2);
  assert.equal(colocarVista(entradaDisposicion(M, 'V')).nodos.size, 3);
});
test('especializa: en el árbol, el general queda arriba', () => {
  const M = modelo([el('R1', 'recurso'), el('R2', 'recurso')], [rel('A', 'especializa', 'R1', 'R2')]);
  M.vistas = new Map([['V', { id: 'V', codigoNaf: 'P1', elementos: ['R1', 'R2'] }]]);
  assert.deepEqual(entradaDisposicion(M, 'V').aristas, [{ id: 'A', de: 'R2', a: 'R1', jerarquia: true }]);
});
