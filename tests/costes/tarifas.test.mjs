// Catálogo de tarifas desde CSV: Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerTarifasCsv, incidenciasVigencia, tarifaVigente, fusionarTarifas, CABECERA } from '../../app/modulos/costes/js/tarifas.js';

const CAB = 'Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta';
test('tarifas: cabecera exacta', () => assert.equal(CABECERA, CAB));
test('tarifas: CSV correcto', () => {
  const { tarifas, incidencias } = leerTarifasCsv([CAB, 'ING-SR;Ingeniero senior;Ingeniero;hora;60;2027-01-01;', 'TEC;Técnico;Técnico;día;320;;', 'PRB;Probeta;Material;unidad;12.5;;'].join('\n'));
  assert.deepEqual(incidencias, []);
  assert.deepEqual(tarifas[0], { codigo: 'ING-SR', nombre: 'Ingeniero senior', perfil: 'Ingeniero', unidad: 'hora', importe: 60, desde: '2027-01-01', hasta: '' });
  assert.equal(tarifas[1].unidad, 'día'); assert.equal(tarifas[2].importe, 12.5);
});
test('tarifas: CSV de hoja de cálculo (BOM, coma decimal, ; entre comillas, blancos, dd/mm/aaaa, cabecera sin tildes)', () => {
  const csv = '﻿codigo;nombre;perfil;unidad;importe;vigente desde;vigente hasta\r\n\r\nING-SR;"Ingeniero; senior";Ingeniero;Hora;"45,50";01/02/2027;31/12/2027\r\n   \r\nTEC;Técnico;Técnico;dia;1.234,5;;\r\n';
  const { tarifas, incidencias } = leerTarifasCsv(csv);
  assert.deepEqual(incidencias, []);
  assert.equal(tarifas.length, 2);
  assert.equal(tarifas[0].nombre, 'Ingeniero; senior'); assert.equal(tarifas[0].importe, 45.5);
  assert.equal(tarifas[0].unidad, 'hora'); assert.equal(tarifas[0].desde, '2027-02-01'); assert.equal(tarifas[0].hasta, '2027-12-31');
  assert.equal(tarifas[1].unidad, 'día'); assert.equal(tarifas[1].importe, 1234.5);
});
test('tarifas: filas malas dan incidencia con su número de fila y no entran', () => {
  const { tarifas, incidencias } = leerTarifasCsv([CAB, 'A;A;P;semana;10;;', 'B;B;P;hora;diez;;', 'C;C;P;hora;10;2027-05-01;2027-01-01', ';Sin código;P;hora;10;;', 'D;D;P;hora;10;;'].join('\n'));
  assert.deepEqual(tarifas.map(t => t.codigo), ['D']);
  assert.deepEqual(incidencias.map(i => i.fila), [2, 3, 4, 5]);
  assert.match(incidencias[0].texto, /unidad/i); assert.match(incidencias[1].texto, /importe/i); assert.match(incidencias[2].texto, /vigen/i); assert.match(incidencias[3].texto, /código/i);
});
test('tarifas: sin la cabecera esperada, una incidencia y nada más', () => {
  const r = leerTarifasCsv('a;b;c\n1;2;3');
  assert.equal(r.tarifas.length, 0); assert.equal(r.incidencias.length, 1); assert.equal(r.incidencias[0].fila, 1);
});
const T = (desde, hasta, importe = 50) => ({ codigo: 'ING-SR', nombre: 'Ing', perfil: 'Ing', unidad: 'hora', importe, desde, hasta });
test('tarifas: solapes y huecos entre tramos del mismo código', () => {
  assert.deepEqual(incidenciasVigencia([T('2027-01-01', '2027-06-30'), T('2027-07-01', '')]), []);
  const sol = incidenciasVigencia([T('2027-01-01', '2027-06-30'), T('2027-06-01', '')]);
  assert.equal(sol.length, 1); assert.match(sol[0].texto, /solap/i); assert.equal(sol[0].codigo, 'ING-SR');
  const hue = incidenciasVigencia([T('2027-01-01', '2027-06-30'), T('2027-08-01', '')]);
  assert.equal(hue.length, 1); assert.match(hue[0].texto, /hueco/i);
});
test('tarifas: la vigente en una fecha', () => {
  const ts = [T('2027-01-01', '2027-06-30', 50), T('2027-07-01', '', 55)];
  assert.equal(tarifaVigente(ts, 'ING-SR', '2027-03-15').importe, 50);
  assert.equal(tarifaVigente(ts, 'ING-SR', '2027-07-01').importe, 55);
  assert.equal(tarifaVigente(ts, 'ING-SR', '2026-12-31'), null);
  assert.equal(tarifaVigente(ts, 'OTRA', '2027-03-15'), null);
});
test('tarifas: al cargar, una tarifa en uso que falta no se borra: se cierra su vigencia', () => {
  const actuales = [T('', ''), { ...T('', ''), codigo: 'VIEJA' }, { ...T('', ''), codigo: 'SUELTA' }];
  const r = fusionarTarifas(actuales, [T('', '', 70)], new Set(['VIEJA']), '2027-03-10');
  assert.deepEqual(r.tarifas.map(t => [t.codigo, t.hasta, t.importe]), [['ING-SR', '', 70], ['VIEJA', '2027-03-09', 50]]);
  assert.equal(r.avisos.length, 1); assert.match(r.avisos[0], /VIEJA/);
});
