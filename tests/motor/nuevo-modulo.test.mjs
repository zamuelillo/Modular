// Aceptación de la fase 4: un módulo nuevo creado con herramientas/nuevo-modulo.py funciona sin tocar el motor.
// Se trabaja sobre una copia de app/ en una carpeta temporal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const huella = dir => { const h = crypto.createHash('sha256'); const ir = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) ir(p); else h.update(path.relative(dir, p) + '\0' + fs.readFileSync(p)); }); ir(dir); return h.digest('hex'); };
globalThis.location = globalThis.location || { search: '' };

test('nuevo módulo: se crea sin tocar el motor y el motor lo usa entero', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vertice-modulo-'));
  fs.cpSync(path.join(RAIZ, 'app/motor'), path.join(tmp, 'app/motor'), { recursive: true });
  fs.cpSync(path.join(RAIZ, 'app/modulos'), path.join(tmp, 'app/modulos'), { recursive: true });
  fs.cpSync(path.join(RAIZ, 'herramientas'), path.join(tmp, 'herramientas'), { recursive: true });
  const antes = huella(path.join(tmp, 'app/motor'));
  const salida = execFileSync('python3', [path.join(tmp, 'herramientas/nuevo-modulo.py'), 'prueba', '--nombre', 'Prueba', '--prefijo', 'prb', '--icono', 'calendario', '--raiz', path.join(tmp, 'app')], { encoding: 'utf8' });
  assert.match(salida, /Módulo «Prueba» creado/);
  assert.equal(huella(path.join(tmp, 'app/motor')), antes, 'el generador no toca el motor');
  for (const f of ['modulo.json', 'index.html', 'js/app.js', 'js/motor.js', 'js/publico.js', 'README.md']) assert.ok(fs.existsSync(path.join(tmp, 'app/modulos/prueba', f)), f);
  assert.ok(fs.readFileSync(path.join(tmp, 'app/modulos/prueba/index.html'), 'utf8').includes('Content-Security-Policy'), 'el módulo nuevo lleva la política de seguridad');
  assert.throws(() => execFileSync('python3', [path.join(tmp, 'herramientas/nuevo-modulo.py'), 'otro', '--nombre', 'Otro', '--prefijo', 'req', '--raiz', path.join(tmp, 'app')], { stdio: 'pipe' }), 'prefijo repetido');

  const imp = f => import(path.join(tmp, 'app', f));
  const MOD = await imp('motor/modulos.js'), PR = await imp('motor/proyecto.js'), { IoSimulado, KvMemoria } = await imp('motor/almacen/io.js');
  const previos = fs.readdirSync(path.join(RAIZ, 'app/modulos'), { withFileTypes: true }).filter(d => d.isDirectory()).length;
  assert.ok(MOD.ids().includes('prueba') && MOD.ids().length === previos + 1);
  const usadas = new Set(MOD.ids().filter(i => i !== 'prueba').map(i => MOD.modulo(i).tecla));   // la primera tecla libre
  assert.equal(MOD.modulo('prueba').tecla, String([...'123456789'].find(t => !usadas.has(t)))); assert.equal(MOD.entrada('prueba'), 'modulos/prueba/index.html');
  assert.equal(MOD.leerRef('prb:E-1').modulo, 'prueba');

  // Demo: la parte de cada módulo y el registro con los roles que declara el manifiesto
  const [ana, luis] = PR.DEMO_USUARIOS, io = new IoSimulado(new KvMemoria()), P = 'red/DEMO';
  await PR.asegurarDemo(io, P, { cualquiera: true });
  assert.ok(await io.leer(P + '/prueba/prueba.json'), 'sembrarDemo del módulo');
  let R = await PR.leerRegistro(io, P), k = MOD.claveRegistro('prueba');
  assert.deepEqual(PR.usuarioDe(R, ana.cuenta)[k], ['admin']);
  assert.deepEqual(PR.rolesEn(R, luis.cuenta, 'prueba'), []);
  assert.ok(PR.puedeGestionar(R, ana.cuenta, 'prueba') && !PR.puedeGestionar(R, luis.cuenta, 'prueba'));
  await assert.rejects(PR.modificarRegistro(io, P, luis, R => PR.guardarUsuario(R, luis.cuenta, { clave: PR.usuarioDe(R, luis.cuenta).clave, [k]: ['tec'] })), /administrador de Prueba/);
  R = await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: PR.usuarioDe(R, luis.cuenta).clave, [k]: ['tec', 'no-existe'] }));
  assert.deepEqual(PR.rolesEn(R, luis.cuenta, 'prueba'), ['tec']);
  assert.ok(PR.resumenRoles(R, PR.usuarioDe(R, luis.cuenta)).includes('Técnico de Prueba'));
  assert.deepEqual(MOD.catalogo(R, 'prueba').map(r => r.nombre), ['Administrador', 'Responsable', 'Técnico', 'Revisor']);
  const v = await PR.verificarRegistro(await PR.leerRegistro(io, P)); assert.ok(v.ok, v.problemas.join('; '));

  // Proyecto nuevo: cada módulo crea su parte
  const inf = await PR.crearProyecto(io, 'red/NUEVO', ana, { nombre: 'Nuevo', codigo: 'NV' });
  assert.ok(inf.modulos.requisitos.hay && inf.modulos.prueba.hay && !inf.modulos.vv.hay);
  assert.deepEqual(await PR.listarDemo({ kv: { keys: async () => [] } }), []);

  // Paquete: el módulo nuevo viaja y se comprueba con su gancho
  const pub = await imp('modulos/prueba/js/publico.js');
  await pub.guardar(io, P, ana, d => { d.elementos.push({ id: 'E-1', titulo: 'Hito 1' }); });
  const paq = await PR.exportarPaquete(io, P, ana), c = await PR.comprobarPaquete(paq);
  assert.ok(paq.ficheros.some(f => f.ruta === 'prueba/prueba.json'));
  assert.ok(c.ok, c.problemas.join('; ')); assert.ok(c.resumen.textos.includes('1 elementos de Prueba'));
  await PR.importarPaquete(io, 'red/COPIA', ana, paq);
  assert.equal((await pub.leer(io, 'red/COPIA')).elementos[0].titulo, 'Hito 1');
  fs.rmSync(tmp, { recursive: true, force: true });
});
