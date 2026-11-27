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
  const salida = execFileSync('python3', [path.join(tmp, 'herramientas/nuevo-modulo.py'), 'planificacion', '--nombre', 'Planificación', '--prefijo', 'plan', '--icono', 'calendario', '--raiz', path.join(tmp, 'app')], { encoding: 'utf8' });
  assert.match(salida, /Módulo «Planificación» creado/);
  assert.equal(huella(path.join(tmp, 'app/motor')), antes, 'el generador no toca el motor');
  for (const f of ['modulo.json', 'index.html', 'js/app.js', 'js/motor.js', 'js/publico.js', 'README.md']) assert.ok(fs.existsSync(path.join(tmp, 'app/modulos/planificacion', f)), f);
  assert.throws(() => execFileSync('python3', [path.join(tmp, 'herramientas/nuevo-modulo.py'), 'otro', '--nombre', 'Otro', '--prefijo', 'req', '--raiz', path.join(tmp, 'app')], { stdio: 'pipe' }), 'prefijo repetido');

  const imp = f => import(path.join(tmp, 'app', f));
  const MOD = await imp('motor/modulos.js'), PR = await imp('motor/proyecto.js'), { IoSimulado, KvMemoria } = await imp('motor/almacen/io.js');
  assert.deepEqual(MOD.ids(), ['requisitos', 'vv', 'planificacion']);
  assert.equal(MOD.modulo('planificacion').tecla, '3'); assert.equal(MOD.entrada('planificacion'), 'modulos/planificacion/index.html');
  assert.equal(MOD.leerRef('plan:E-1').modulo, 'planificacion');

  // Demo: la parte de cada módulo y el registro con los roles que declara el manifiesto
  const [ana, luis] = PR.DEMO_USUARIOS, io = new IoSimulado(new KvMemoria()), P = 'red/DEMO';
  await PR.asegurarDemo(io, P, { cualquiera: true });
  assert.ok(await io.leer(P + '/planificacion/planificacion.json'), 'sembrarDemo del módulo');
  let R = await PR.leerRegistro(io, P), k = MOD.claveRegistro('planificacion');
  assert.deepEqual(PR.usuarioDe(R, ana.cuenta)[k], ['admin']);
  assert.deepEqual(PR.rolesEn(R, luis.cuenta, 'planificacion'), []);
  assert.ok(PR.puedeGestionar(R, ana.cuenta, 'planificacion') && !PR.puedeGestionar(R, luis.cuenta, 'planificacion'));
  await assert.rejects(PR.modificarRegistro(io, P, luis, R => PR.guardarUsuario(R, luis.cuenta, { clave: PR.usuarioDe(R, luis.cuenta).clave, [k]: ['tec'] })), /administrador de Planificación/);
  R = await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: PR.usuarioDe(R, luis.cuenta).clave, [k]: ['tec', 'no-existe'] }));
  assert.deepEqual(PR.rolesEn(R, luis.cuenta, 'planificacion'), ['tec']);
  assert.ok(PR.resumenRoles(R, PR.usuarioDe(R, luis.cuenta)).includes('Técnico de Planificación'));
  assert.deepEqual(MOD.catalogo(R, 'planificacion').map(r => r.nombre), ['Administrador', 'Responsable', 'Técnico', 'Revisor']);
  const v = await PR.verificarRegistro(await PR.leerRegistro(io, P)); assert.ok(v.ok, v.problemas.join('; '));

  // Proyecto nuevo: cada módulo crea su parte
  const inf = await PR.crearProyecto(io, 'red/NUEVO', ana, { nombre: 'Nuevo', codigo: 'NV' });
  assert.ok(inf.modulos.requisitos.hay && inf.modulos.planificacion.hay && !inf.modulos.vv.hay);
  assert.deepEqual(await PR.listarDemo({ kv: { keys: async () => [] } }), []);

  // Paquete: el módulo nuevo viaja y se comprueba con su gancho
  const pub = await imp('modulos/planificacion/js/publico.js');
  await pub.guardar(io, P, ana, d => { d.elementos.push({ id: 'E-1', titulo: 'Hito 1' }); });
  const paq = await PR.exportarPaquete(io, P, ana), c = await PR.comprobarPaquete(paq);
  assert.ok(paq.ficheros.some(f => f.ruta === 'planificacion/planificacion.json'));
  assert.ok(c.ok, c.problemas.join('; ')); assert.ok(c.resumen.textos.includes('1 elementos de Planificación'));
  await PR.importarPaquete(io, 'red/COPIA', ana, paq);
  assert.equal((await pub.leer(io, 'red/COPIA')).elementos[0].titulo, 'Hito 1');
  fs.rmSync(tmp, { recursive: true, force: true });
});
