// Comprobaciones de seguridad comunes del motor (motor/seguridad.js): rutas, ficheros ejecutables, celdas de CSV y parámetros de cifrado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rutaSegura, esEjecutable, adjuntoAbrible, celdaCsv, celdaLeida, iteracionesValidas } from '../../app/motor/seguridad.js';

test('rutaSegura: también se exporta desde proyecto.js', async () => {
  const PR = await import('../../app/motor/proyecto.js');
  assert.equal(PR.rutaSegura, rutaSegura);
});

test('esEjecutable: programas y guiones de Windows, macOS y Linux, sin distinguir mayúsculas', () => {
  for (const n of ['setup.exe', 'X.BAT', 'a.cmd', 'a.com', 'a.msi', 'a.ps1', 'a.vbs', 'a.js', 'a.jse', 'a.wsf', 'a.scr', 'a.lnk', 'a.hta', 'a.cpl', 'a.reg', 'a.jar',
    'a.app', 'a.command', 'a.sh', 'a.pkg', 'a.dmg', 'a.workflow', 'a.terminal', 'a.scpt', 'a.url', 'a.webloc', 'C:\\x\\run.exe', '/Applications/Calculator.app', '/Applications/Calculator.app/', 'informe.pdf.exe', 'a.exe '])
    assert.equal(esEjecutable(n), true, n);
  for (const n of ['vuelo.mp4', 'log.ulg', 'foto.JPG', 'informe.pdf', 'datos.csv', 'notas.txt', 'execucion.txt', 'app.log', ''])
    assert.equal(esEjecutable(n), false, n);
});

test('adjuntoAbrible: fichero dentro de la carpeta y no ejecutable; enlace web o ruta no ejecutable (con aviso)', () => {
  assert.deepEqual(adjuntoAbrible({ tipo: 'fichero', ruta: 'vv/adjuntos/U-01/vuelo.mp4', nombre: 'vuelo.mp4' }), { ok: true, aviso: null });
  assert.equal(adjuntoAbrible({ tipo: 'fichero', ruta: '../../x/vuelo.mp4', nombre: 'vuelo.mp4' }).ok, false);
  assert.equal(adjuntoAbrible({ tipo: 'fichero', ruta: 'vv/adjuntos/U-01/setup.exe', nombre: 'setup.exe' }).ok, false);
  assert.equal(adjuntoAbrible({ tipo: 'fichero', ruta: 'vv/adjuntos/U-01/x.mp4', nombre: 'setup.exe' }).ok, false, 'el nombre también cuenta');
  assert.deepEqual(adjuntoAbrible({ tipo: 'enlace', url: 'https://intranet/x' }), { ok: true, aviso: null });
  assert.equal(adjuntoAbrible({ tipo: 'enlace', url: 'javascript:alert(1)' }).ok, false);
  assert.equal(adjuntoAbrible({ tipo: 'enlace', url: 'file:///Applications/Calculator.app' }).ok, false);
  const red = adjuntoAbrible({ tipo: 'enlace', url: '\\\\servidor\\ensayos\\vuelo.mp4' });
  assert.equal(red.ok, true); assert.match(red.aviso, /servidor/);
  assert.equal(adjuntoAbrible({ tipo: 'enlace', url: '\\\\servidor\\x\\run.exe' }).ok, false);
  assert.equal(adjuntoAbrible({ tipo: 'enlace', url: '/Applications/Calculator.app' }).ok, false);
  assert.equal(adjuntoAbrible(null).ok, false);
});

test('celdaCsv: neutraliza fórmulas y entrecomilla separadores, comillas y saltos', () => {
  assert.equal(celdaCsv('Batería'), 'Batería');
  assert.equal(celdaCsv(12.5), '12.5');
  assert.equal(celdaCsv(-3), '-3', 'un número negativo no es una fórmula');
  assert.equal(celdaCsv(null), '');
  assert.equal(celdaCsv('=HYPERLINK("http://x","y")'), `"'=HYPERLINK(""http://x"",""y"")"`);
  for (const p of ['+1+1', '-1+1', '@SUM(A1)', '\tx', '\rx']) assert.ok(celdaCsv(p).replace(/^"/, '').startsWith("'"), JSON.stringify(p));
  assert.equal(celdaCsv('a;b'), '"a;b"');
  assert.equal(celdaCsv('a,b', ','), '"a,b"');
  assert.equal(celdaCsv('l1\nl2'), '"l1\nl2"');
});

test('iteracionesValidas: PBKDF2 entre 100 000 y 10 000 000; fuera de rango o no entero, error', () => {
  assert.equal(iteracionesValidas(310000), 310000);
  for (const n of [0, 1, 99999, 10000001, 1e12, 2.5, '310000', null, NaN]) assert.throws(() => iteracionesValidas(n), /iteraciones/, String(n));
});

test('celdaLeida: quita la marca que pone celdaCsv (ida y vuelta) y deja lo demás', () => {
  for (const v of ['=SUMA(A1)', '+34 600', '-nota', '@x', 'normal', "'cita", '-3', '']) assert.equal(celdaLeida(celdaCsv(v).replace(/^"(.*)"$/s, '$1').replace(/""/g, '"')), v, v);
  assert.equal(celdaLeida("'=x"), '=x'); assert.equal(celdaLeida("'hola"), "'hola"); assert.equal(celdaLeida(null), '');
});

test('CSV del motor: usuarios y proveedores salen sin fórmulas y vuelven igual al importarlos', async () => {
  globalThis.location = globalThis.location || { search: '' };
  const PR = await import('../../app/motor/proyecto.js'), PV = await import('../../app/motor/proveedores.js');
  const lista = [{ id: 'p1', nombre: '=HYPERLINK("http://x")', tipo: 'proveedor', area: '+34 Área', contacto: '@correo', activo: true }];
  const csv = PV.proveedoresACsv(lista);
  assert.ok(!/(^|;)"?[=+@]/m.test(csv), csv);
  assert.deepEqual(PV.leerCsvProveedores(csv).map(p => [p.nombre, p.area, p.contacto]), [['=HYPERLINK("http://x")', '+34 Área', '@correo']]);
  const R = PR.registroVacio({ codigo: 'X' });
  R.usuarios['c:demo\\ana'] = { clave: 'c:demo\\ana', cuenta: 'DEMO\\ana', nombre: '=cmd|calc', acceso: true, activo: true, super: true, lectura: [] };
  PR.normalizar(R);
  const u = PR.usuariosACsv(R);
  assert.ok(!/(^|;)"?=/m.test(u), u);
  const r = PR.analizarCsvUsuarios(R, 'DEMO\\ana', u);
  assert.deepEqual(r.errores, []); assert.equal(r.filas[0].nombre, '=cmd|calc');
});

test('CSV de Requisitos (matriz): un título con fórmula sale neutralizado', async () => {
  const MZ = await import('../../app/modulos/requisitos/js/matriz.js');
  const f = { id: 'R-1', titulo: '=cmd|calc', sistema: '', nivel: 'L1', estado: 'Aprobado', rev: 1, padre: '', hijos: [], relaciones: [], planes: [], actividades: [], trazas: [], verificado: false, huecos: [] };
  const csv = MZ.csvMatriz({ directa: [f], inversa: [] });
  assert.ok(csv.includes("'=cmd|calc"), csv); assert.ok(!/(^|;)"?=/m.test(csv), csv);
});
