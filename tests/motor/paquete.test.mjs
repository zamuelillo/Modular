// Paquete de proyecto completo (.vertice): V&V viaja con sus datos reales (vv/vertice/…), sin conflictos pendientes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirColeccion } from '../../app/motor/almacen/coleccion.js';

globalThis.location = globalThis.location || { search: '' };
const P = 'red/UAV-X1', [ana, , , , , , marta] = PR.DEMO_USUARIOS;
async function proyecto() {
  const kv = new KvMemoria(), io = new IoSimulado(kv); await PR.asegurarDemo(io, P, { cualquiera: true });
  const vv = abrirColeccion(io, P + '/vv', { quien: () => ana.cuenta, sondeoMs: 1e9 });
  await vv.doc('proyectos/p1').set({ id: 'p1', proyecto: { nombre: 'UAV-X1' }, vinculo: { carpeta: P } });
  await vv.doc('proyectos/p1/ensayos/ACT-12').set({ id: 'ACT-12', nombre: 'Vuelo de resistencia' });
  await io.escribir(P + '/vv/vertice/conflictos/2026-pc1.json', JSON.stringify({ k: 'proyectos/p1/ensayos/ACT-12', mia: {} }));
  return { kv, io, vv };
}
const rutas = paq => paq.ficheros.map(f => f.ruta);

test('exportar: incluye los sobres de V&V y excluye conflictos y bloqueos', async () => {
  const { io } = await proyecto();
  await io.escribir(P + '/vv/proyecto.json', JSON.stringify({ formato: 'vertice-vv', S: { viejo: true } }));   // instantánea antigua
  const paq = await PR.exportarPaquete(io, P, ana), rs = rutas(paq);
  assert.ok(rs.includes('vv/vertice/proyectos/p1.json') && rs.includes('vv/vertice/proyectos/p1/ensayos/ACT-12.json'));
  assert.ok(!rs.some(r => r.includes('conflictos')), 'sin conflictos'); assert.ok(!rs.some(r => r.endsWith('.lock')), 'sin bloqueos');
  assert.ok(!rs.includes('vv/proyecto.json'), 'con datos reales, la instantánea antigua no va');
  const c = await PR.comprobarPaquete(paq); assert.ok(c.ok, c.problemas.join('; ')); assert.equal(c.resumen.vv, true);
});

test('exportar: sin datos en vv/vertice, la instantánea antigua sí va (proyecto de 1.6 sin abrir en Modular)', async () => {
  const kv = new KvMemoria(), io = new IoSimulado(kv); await PR.asegurarDemo(io, P, { cualquiera: true });
  await io.escribir(P + '/vv/proyecto.json', JSON.stringify({ formato: 'vertice-vv', S: { id: 'x' } }));
  const paq = await PR.exportarPaquete(io, P, ana); assert.ok(rutas(paq).includes('vv/proyecto.json'));
  assert.equal((await PR.comprobarPaquete(paq)).resumen.vv, true);
});

test('importar en carpeta vacía: V&V se lee igual con la colección del motor', async () => {
  const { io } = await proyecto(); const paq = await PR.exportarPaquete(io, P, ana);
  await PR.importarPaquete(io, 'red/COPIA', ana, paq);
  const vv = abrirColeccion(io, 'red/COPIA/vv', { sondeoMs: 1e9 });
  assert.deepEqual((await vv.doc('proyectos/p1/ensayos/ACT-12').get()).data(), { id: 'ACT-12', nombre: 'Vuelo de resistencia' });
  assert.equal((await vv.collection('proyectos').get()).docs.length, 1);
});

test('reemplazar: los sobres de V&V que no están en el paquete se borran y quedan en la copia de seguridad', async () => {
  const { io, vv } = await proyecto(); const paq = await PR.exportarPaquete(io, P, ana);
  await vv.doc('proyectos/p1/ensayos/ACT-99').set({ id: 'ACT-99' });
  await assert.rejects(PR.importarPaquete(io, P, ana, paq), /ya hay un proyecto/);
  await assert.rejects(PR.importarPaquete(io, P, marta, paq, { reemplazar: true }), /superusuario/);
  const r = await PR.importarPaquete(io, P, ana, paq, { reemplazar: true });
  assert.equal(await io.leer(P + '/vv/vertice/proyectos/p1/ensayos/ACT-99.json'), null);
  assert.ok(await io.leer(r.copia + '/vv/vertice/proyectos/p1/ensayos/ACT-99.json'));
  assert.ok(await io.leer(P + '/vv/vertice/proyectos/p1/ensayos/ACT-12.json'));
});

test('un sobre de V&V alterado en el paquete se detecta', async () => {
  const { io } = await proyecto(); const paq = await PR.exportarPaquete(io, P, ana);
  const f = paq.ficheros.find(x => x.ruta === 'vv/vertice/proyectos/p1/ensayos/ACT-12.json'); f.texto = f.texto.replace('resistencia', 'otra cosa');
  const c = await PR.comprobarPaquete(paq); assert.equal(c.ok, false); assert.match(c.problemas.join(' '), /ACT-12\.json/);
});

/* Seguridad: un paquete no puede escribir fuera de la carpeta del proyecto (los hashes los calcula quien lo fabrica). */
test('rutaSegura: solo rutas relativas dentro de la carpeta', () => {
  for (const r of ['usuarios/usuarios.json', 'vv/vertice/proyectos/p1.json', 'proyecto.json', 'a.b/c-d_e.json']) assert.equal(PR.rutaSegura(r), true, r);
  for (const r of ['../x.json', 'vv/../../x.json', 'vv/..', '/etc/passwd', '\\\\servidor\\x', 'C:/Windows/x', 'c:x', 'vv\\..\\x', 'vv//x', '', './x', 'vv/./x', 'x\u0000.json', null, 42])
    assert.equal(PR.rutaSegura(r), false, String(r));
});
test('importar: un paquete con una ruta que sale de la carpeta se rechaza y no escribe nada', async () => {
  const { io } = await proyecto();
  const paq = await PR.exportarPaquete(io, P, ana);
  const malo = { ruta: '../../fuera/x.json', texto: '{}' };
  malo.sha256 = await (await import('../../app/motor/util.js')).sha256(malo.texto);
  paq.ficheros.push(malo);
  const M = await import('../../app/motor/util.js');
  paq.hash = await M.sha256(M.canon(paq.ficheros.map(f => [f.ruta, f.sha256])));
  const c = await PR.comprobarPaquete(paq);
  assert.equal(c.ok, false); assert.ok(c.problemas.some(p => p.includes('../../fuera/x.json')), c.problemas.join('; '));
  const io2 = new IoSimulado(new KvMemoria());
  await assert.rejects(PR.importarPaquete(io2, 'red/OTRO', ana, paq), /ruta/);
  assert.equal(await io2.leer('fuera/x.json'), null);
  assert.equal(await io2.leer('red/OTRO/usuarios/usuarios.json'), null, 'no escribe nada');
});

test('exportar: los ficheros del sistema (.DS_Store, ._*, Thumbs.db, desktop.ini, ~$*) no van en el paquete', async () => {
  const { io } = await proyecto();
  for (const f of ['.DS_Store', 'vv/.DS_Store', 'pbs/._pbs.json', 'requisitos/Thumbs.db', 'desktop.ini', 'docs/~$informe.docx'])
    await io.escribir(P + '/' + f, 'x');
  const rs = rutas(await PR.exportarPaquete(io, P, ana));
  assert.deepEqual(rs.filter(r => /DS_Store|\/\._|Thumbs|desktop\.ini|~\$/.test(r)), []);
});

test('exportar: un fichero que no es de texto no impide exportar; se omite y se dice cuál', async () => {
  const { io } = await proyecto();
  await io.escribir(P + '/docs/plano.pdf', 'binario');
  const leer = io.leer.bind(io);
  io.leer = async p => { if (p.endsWith('/docs/plano.pdf')) throw new Error(p + ': stream did not contain valid UTF-8'); return leer(p); };
  const paq = await PR.exportarPaquete(io, P, ana);
  assert.ok(!rutas(paq).includes('docs/plano.pdf'));
  assert.deepEqual(paq.omitidos, ['docs/plano.pdf']);
  assert.equal((await PR.comprobarPaquete(paq)).ok, true, 'el paquete sigue siendo válido');
});

test('reemplazar: un fichero que no es de texto (.DS_Store) se copia tal cual a la copia de seguridad', async () => {
  const { io } = await proyecto(); const paq = await PR.exportarPaquete(io, P, ana);
  await io.escribir(P + '/.DS_Store', 'binario');
  const leer = io.leer.bind(io);
  io.leer = async p => { if (p.endsWith('/.DS_Store')) throw new Error(p + ': stream did not contain valid UTF-8'); return leer(p); };
  const r = await PR.importarPaquete(io, P, ana, paq, { reemplazar: true });
  assert.equal((await leer(r.copia + '/.DS_Store')).texto, 'binario');
});
