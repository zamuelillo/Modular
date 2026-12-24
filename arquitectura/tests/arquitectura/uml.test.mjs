// Notación UML con estereotipos de UAFML 1.2: qué símbolo le toca a cada tipo y a cada relación.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS, RELACIONES } from '../../app/modulos/arquitectura/js/catalogo.js';
import { estereotipo, relacionUml, sinSimbolo } from '../../app/modulos/arquitectura/js/uml.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';
import { bloquea, REGLAS } from '../../app/modulos/arquitectura/js/rigor.js';

const el = (id, tipo, extra = {}) => ({ id, tipo, codigo: id, nombre: 'N-' + id, descripcion: '', capaC3: 'Core', estado: 'Propuesto', ...extra });
const par = (tipo, de, a) => { const M = { elementos: new Map([['d', el('d', de)], ['a', el('a', a)]]), relaciones: new Map([['r', { id: 'r', tipo, de: 'd', a: 'a' }]]), vistas: new Map() }; return [M.relaciones.get('r'), M]; };
const uml = (...x) => { const { clase, etiqueta, alReves } = relacionUml(...par(...x)); return [clase, etiqueta, alReves]; };
const sin = (n, ...x) => sinSimbolo(...par(...x), n);

test('cada tipo del catálogo tiene su estereotipo de UAF', () => {
  for (const t of Object.keys(TIPOS)) assert.match(estereotipo({ tipo: t }) || '', /^[A-Z][A-Za-z]+$/, t);
  assert.deepEqual(['servicio', 'fase', 'plataforma', 'interfazRecurso', 'rol'].map(tipo => estereotipo({ tipo })), ['Service', 'ActualEnterprisePhase', 'ResourceArtifact', 'ResourcePort', 'Post']);
  assert.deepEqual(['Protocolo', 'Norma'].map(clase => estereotipo({ tipo: 'estandar', atributos: { clase } })), ['Protocol', 'Standard']);
});

test('cada relación tiene su línea; «se asigna a» lleva la punta en el nodo', () => {
  for (const [tipo, r] of Object.entries(RELACIONES)) assert.ok(['composicion', 'generalizacion', 'realizacion', 'dependencia', 'asociacion'].includes(uml(tipo, ...r.permitidas[0].map(t => t === '*' || t === '=' ? 'capacidad' : t))[0]), tipo);
  assert.deepEqual(uml('descompone', 'capacidad', 'capacidad'), ['composicion', '', false]);
  assert.deepEqual(uml('especializa', 'recurso', 'recurso'), ['generalizacion', '', false]);
  assert.deepEqual(uml('contribuye', 'actividad', 'capacidad'), ['dependencia', '«MapsToCapability»', false]);
  assert.deepEqual(uml('ejecuta', 'recurso', 'funcion'), ['dependencia', '«IsCapableToPerform»', false]);
  assert.deepEqual(uml('realiza', 'funcion', 'actividad'), ['dependencia', '«Implements»', false]);
  assert.deepEqual(uml('asigna', 'nodo', 'recurso'), ['dependencia', '«Implements»', true]);
  assert.deepEqual(uml('implementa', 'recurso', 'servicio'), ['realizacion', '', false]);
  assert.deepEqual(uml('cumple', 'conexion', 'estandar'), ['dependencia', 'conformsTo', false]);
  assert.deepEqual(uml('conecta', 'recurso', 'conexion'), ['asociacion', '', false]);
  assert.deepEqual(uml('realiza', 'recurso', 'actividad'), ['dependencia', '', false]);
  assert.deepEqual(uml('descompone', 'objetivo', 'capacidad'), ['dependencia', '', false]);
});

test('sin símbolo propio: depende de la notación y de los tipos', () => {
  assert.deepEqual(['uml', 'archimate'].map(n => !!sin(n, 'implementa', 'plataforma', 'servicio')), [false, true]);
  assert.deepEqual(['uml', 'archimate'].map(n => !!sin(n, 'realiza', 'rol', 'actividad')), [true, false]);
  for (const n of ['uml', 'archimate']) {
    assert.ok(sin(n, 'realiza', 'recurso', 'actividad'), n); assert.ok(sin(n, 'descompone', 'objetivo', 'capacidad'), n);
    for (const x of [['conecta', 'recurso', 'conexion'], ['cumple', 'conexion', 'estandar'], ['usa', 'conexion', 'interfazRecurso'], ['asigna', 'nodo', 'recurso'], ['depende', 'capacidad', 'capacidad']]) assert.equal(sin(n, ...x), null, n + ' ' + x);
  }
  assert.deepEqual(sin('uml', 'realiza', 'recurso', 'actividad'), { de: '«ResourceArtifact»', a: '«OperationalActivity»' });
  assert.deepEqual(sin('archimate', 'realiza', 'recurso', 'actividad'), { de: '# Device', a: '# Operational Activity' });
  assert.equal(sin(null, 'realiza', 'recurso', 'actividad'), null);
});

test('el aviso dice la relación, los tipos y la notación, y no bloquea con ningún perfil', () => {
  const [, M] = par('realiza', 'recurso', 'actividad'), avisos = n => validar(M, { notacion: n }).filter(a => a.regla === 'relacion-sin-simbolo');
  assert.equal(avisos('uml')[0].elemento, 'r'); assert.match(avisos('uml')[0].texto, /realiza.*d «N-d».*a «N-a».*UML.*«ResourceArtifact».*«OperationalActivity»/);
  assert.match(avisos('archimate')[0].texto, /ArchiMate/); assert.deepEqual(avisos(null), []); assert.deepEqual(validar(M).filter(a => a.regla === 'relacion-sin-simbolo'), []);
  assert.equal(REGLAS['relacion-sin-simbolo'].bloque, 'Modelo'); assert.ok(!bloquea('Estricto', 'relacion-sin-simbolo'));
  M.elementos.get('d').estado = 'Retirado'; assert.deepEqual(avisos('uml'), []);
});
