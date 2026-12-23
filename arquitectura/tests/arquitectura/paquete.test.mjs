import test from 'node:test';
import assert from 'node:assert/strict';
import { ficherosPaquete } from '../../app/modulos/arquitectura/js/paquete.js';

function modelo(vistas) {
  const e = (id, tipo) => [id, { id, tipo, codigo: id, nombre: 'Nombre ' + id, descripcion: '', capaC3: '', estado: 'Propuesto', atributos: {}, rev: 1 }];
  return { elementos: new Map([e('CAP-1', 'capacidad'), e('NOD-1', 'nodo'), e('SRV-1', 'servicio')]), relaciones: new Map(),
    vistas: new Map(vistas.map(([codigoNaf, nombre, elementos, estado = 'Aprobado'], i) => ['VIS-' + (i + 1), { id: 'VIS-' + (i + 1), codigoNaf, nombre, estado, proposito: '', supuestos: '', elementos, posiciones: {} }])) };
}
const base = () => modelo([['L3', 'Nodos', ['NOD-1']], ['C1', 'Capacidades', ['CAP-1'], 'Propuesto'], ['S1', 'Fuera del paquete', ['SRV-1']]]);
const opciones = extra => ({ notacion: 'naf', proyecto: 'EJ · Ejemplo', fecha: '2026-12-23', origen: 'Estado actual', requisitosDe: () => [], ...extra });
const texto = (p, ruta) => p.ficheros.find(f => f.ruta === ruta)?.texto;

test('un .puml y un .md por vista elegida, en orden de la NAF Grid, y el índice', () => {
  const p = ficherosPaquete(base(), opciones({ vistas: ['VIS-1', 'VIS-2'], requisitosDe: id => id === 'CAP-1' ? ['req:EPS-1'] : [] }));
  assert.deepEqual(p.ficheros.map(f => f.ruta), ['LEEME.md', 'C1-Capacidades/C1-Capacidades.puml', 'C1-Capacidades/C1-Capacidades.md', 'L3-Nodos/L3-Nodos.puml', 'L3-Nodos/L3-Nodos.md']);
  for (const f of p.ficheros.filter(f => f.ruta.endsWith('.puml'))) assert.equal(f.texto.match(/^@startuml/gm).length, 1);
  assert.ok(texto(p, 'C1-Capacidades/C1-Capacidades.puml').includes("' CAP-1: EPS-1"), 'sin el prefijo req:');
  assert.match(texto(p, 'L3-Nodos/L3-Nodos.md'), /^## \[Vista L3\] Logical Interactions/);
  assert.ok(!JSON.stringify(p).includes('SRV-1')); assert.ok(!JSON.stringify(p).includes('Fuera del paquete'));
  assert.ok(texto(ficherosPaquete(base(), opciones({ vistas: ['VIS-1'], notacion: 'archimate' })), 'L3-Nodos/L3-Nodos.puml').includes('# Node'));
});

test('nombres hostiles: rutas seguras y distintas', () => {
  const nombres = ['../../x', 'Año/1', '', 'Mando', 'MANDO', 'a'.repeat(300), 'a'.repeat(299) + 'b', '...', 'Mando_2'];
  const M = modelo(nombres.map(n => ['C1', n, ['CAP-1']]));
  const rutas = ficherosPaquete(M, opciones({ vistas: [...M.vistas.keys()] })).ficheros.map(f => f.ruta).slice(1);
  assert.equal(rutas.length, nombres.length * 2);
  for (const r of rutas) { assert.match(r, /^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*\.(puml|md)$/); assert.ok(!r.includes('..'), r); assert.ok(r.split('/')[0].length <= 70, r); }
  assert.equal(new Set(rutas.map(r => r.toLowerCase())).size, rutas.length);
  assert.ok(rutas.includes('C1-Ano_1/C1-Ano_1.md'), rutas.join('\n'));
});

test('LEEME: proyecto, origen, notación, estado de cada vista y enlaces que existen', () => {
  const M = base(); M.vistas.get('VIS-2').nombre = 'Mando | control\n# x';
  const p = ficherosPaquete(M, opciones({ vistas: ['VIS-1', 'VIS-2'], notacion: 'archimate', origen: 'Línea base Hito 1' })), t = texto(p, 'LEEME.md');
  for (const s of ['EJ · Ejemplo', '2026-12-23', 'Línea base Hito 1', 'ArchiMate', 'documento.pdf', 'Propuesto', 'Aprobado', 'Mando \\| control # x']) assert.ok(t.includes(s), s);
  const enlaces = [...t.matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]), rutas = p.ficheros.map(f => f.ruta);
  assert.equal(enlaces.length, 5);
  for (const e of enlaces) assert.ok(e === 'documento.pdf' || rutas.includes(e), e);
});

test('avisos: un flujo sin extremos se avisa una sola vez', () => {
  const M = modelo([['L3', 'Uno', ['NOD-1', 'NOD-2']], ['L2', 'Dos', ['NOD-1', 'NOD-2']]]);
  M.elementos.set('NOD-2', { ...M.elementos.get('NOD-1'), id: 'NOD-2' }); M.elementos.set('INF-1', { ...M.elementos.get('NOD-1'), id: 'INF-1', tipo: 'informacion', codigo: 'X-1' });
  M.relaciones.set('REL-1', { id: 'REL-1', tipo: 'intercambia', de: 'NOD-1', a: 'NOD-2' });
  const { avisos } = ficherosPaquete(M, opciones({ vistas: ['VIS-1', 'VIS-2'] }));
  assert.equal(avisos.length, 1); assert.match(avisos[0], /X-1/);
});
