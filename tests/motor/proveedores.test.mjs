// Lista de proveedores y socios del proyecto (motor): guardado con revisión y bloqueo, permisos, fusión y CSV.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import * as PV from '../../app/motor/proveedores.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', [ana, luis] = PR.DEMO_USUARIOS;
async function demo() { const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, P, { cualquiera: true }); return io; }

test('guardar, renombrar con id estable, duplicados y revisión', async () => {
  const io = await demo();
  assert.deepEqual(await PV.leerProveedores(io, P), { revision: 0, lista: [] });
  const d1 = await PV.guardarProveedores(io, P, ana, [{ nombre: 'Acme', tipo: 'proveedor', area: 'Estructuras', contacto: 'a@acme' }, { nombre: 'Univ. Norte', tipo: 'socio' }], { revisionBase: 0 });
  assert.equal(d1.revision, 1); assert.ok(d1.lista.every(p => /^pv-/.test(p.id) && p.activo === true));
  const id = d1.lista[0].id;
  const d2 = await PV.guardarProveedores(io, P, ana, d1.lista.map(p => p.id === id ? { ...p, nombre: 'Acme Aero' } : p), { revisionBase: 1 });
  assert.equal(PV.resolverProveedor(d2.lista, id).nombre, 'Acme Aero');
  assert.deepEqual(await PV.leerProveedores(io, P), { revision: 2, lista: d2.lista });
  await assert.rejects(PV.guardarProveedores(io, P, ana, [...d2.lista, { nombre: 'acme aero', tipo: 'proveedor' }], { revisionBase: 2 }), /repetido/i);
  await assert.rejects(PV.guardarProveedores(io, P, ana, [{ nombre: '', tipo: 'proveedor' }], { revisionBase: 2 }), /nombre/i);
  await assert.rejects(PV.guardarProveedores(io, P, ana, d2.lista, { revisionBase: 1 }), /Otro usuario cambió/);
});

test('solo superusuario y administradores editan', async () => {
  const io = await demo(), R = await PR.leerRegistro(io, P);
  assert.equal(PV.puedeEditarProveedores(R, ana.cuenta), true);
  assert.equal(PV.puedeEditarProveedores(R, luis.cuenta), false);
  assert.equal(PV.puedeEditarProveedores(R, 'DEMO\\mcastillo'), true);
  await assert.rejects(PV.guardarProveedores(io, P, luis, [{ nombre: 'X', tipo: 'proveedor' }], { revisionBase: 0 }), /superusuario y los administradores/);
});

test('fusionar: añadir actualiza y añade; sustituir da de baja', () => {
  const base = [{ id: 'pv-1', nombre: 'Acme', tipo: 'proveedor', area: 'A', contacto: '', activo: true }, { id: 'pv-2', nombre: 'Beta', tipo: 'proveedor', area: '', contacto: '', activo: true }];
  const a = PV.fusionarProveedores(base, [{ nombre: 'ACME', tipo: 'socio', area: '', contacto: 'c@acme' }, { nombre: 'Gamma', tipo: 'proveedor', area: 'G', contacto: '' }], { modo: 'añadir' });
  assert.equal(a.length, 3); const acme = a.find(p => p.id === 'pv-1');
  assert.equal(acme.area, 'A'); assert.equal(acme.contacto, 'c@acme'); assert.equal(acme.tipo, 'socio');
  const s = PV.fusionarProveedores(base, [{ nombre: 'Beta', tipo: 'proveedor', area: '', contacto: '' }], { modo: 'sustituir' });
  assert.equal(s.find(p => p.id === 'pv-1').activo, false); assert.equal(s.find(p => p.id === 'pv-2').activo, true);
  const r = PV.fusionarProveedores(s, [{ nombre: 'acme', tipo: 'proveedor', area: '', contacto: '' }], { modo: 'añadir' });
  assert.equal(r.find(p => p.id === 'pv-1').activo, true, 'reactivar al volver a añadirlo');
});

test('CSV nuevo, antiguo de Planificación e ida y vuelta', () => {
  assert.deepEqual(PV.leerCsvProveedores('Name;Area;Contact\nAcme;Estructuras;a@acme x\n'), [{ nombre: 'Acme', tipo: 'proveedor', area: 'Estructuras', contacto: 'a@acme x' }]);
  assert.deepEqual(PV.leerCsvProveedores('Acme;Estructuras;a@acme\n'), [{ nombre: 'Acme', tipo: 'proveedor', area: 'Estructuras', contacto: 'a@acme' }]);
  assert.deepEqual(PV.leerCsvProveedores('Nombre;Tipo;Área;Contacto\nUniv;Socio;I+D;"x;y"\n'), [{ nombre: 'Univ', tipo: 'socio', area: 'I+D', contacto: 'x;y' }]);
  const lista = [{ id: 'pv-1', nombre: 'Acme; S.A.', tipo: 'proveedor', area: 'A', contacto: 'c', activo: true }, { id: 'pv-2', nombre: 'Baja', tipo: 'socio', area: '', contacto: '', activo: false }];
  const csv = PV.proveedoresACsv(lista);
  assert.match(csv, /^﻿Nombre;Tipo;Área;Contacto/); assert.doesNotMatch(csv, /Baja/);
  assert.deepEqual(PV.leerCsvProveedores(csv), [{ nombre: 'Acme; S.A.', tipo: 'proveedor', area: 'A', contacto: 'c' }]);
});
