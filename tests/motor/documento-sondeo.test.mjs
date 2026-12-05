// Sondeo común en el sincronizador de documentos (2.0.14): mismo motor de sondeo que el resto de módulos.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../app/modulos/requisitos/js/modelo.js';
import { Sincronizador, LocalMemoria } from '../../app/modulos/requisitos/js/sync.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

const CARPETA = '//srv/req', ID = n => ({ cuenta: `DOM\\${n}`, usuario: n, dominio: 'DOM', equipo: `PC-${n}`, fuente: 'prueba' });
const vivos = []; test.afterEach(() => { vivos.splice(0).forEach(s => s.pararSondeo()); });
async function dos() {
  const kv = new KvMemoria(), mk = async n => { const s = new Sincronizador({ io: new IoSimulado(kv, { ident: ID(n) }), local: new LocalMemoria(), ident: ID(n), carpeta: CARPETA, sondeo: 5000 }); s.programar = () => {}; await s.iniciar(); vivos.push(s); return s; };
  const a = await mk('ana'); await a.crearAlmacen({ nombre: 'UAV', codigo: 'UAV' }); const b = await mk('ana'); // otra sesión con permiso (la cuenta que creó el almacén es administradora)
  return { a, b };
}
const sistema = s => s.guardar('sistemas', M.sistemaNuevo({ codigo: 'S' + Math.random().toString(36).slice(2, 6), nombre: 'X' }));

test('documento: arrancarSondeo refresca con el sondeo común', async () => {
  const { a, b } = await dos(); let t = 0;
  await a.arrancarSondeo({ ahora: () => t, oculto: () => false });
  await sistema(b); await b.publicar();
  t = 10000; await a.sondeo$.tick();
  assert.equal(a.oficial.revision, b.oficial.revision);
  a.pararSondeo();
});
test('documento: con la pestaña oculta no refresca, pero publicar() sigue publicando lo pendiente', async () => {
  const { a, b } = await dos(); let t = 0;
  await a.arrancarSondeo({ ahora: () => t, oculto: () => true });
  await sistema(b); await b.publicar(); const rb = b.oficial.revision;
  t = 10000; await a.sondeo$.tick();
  assert.notEqual(a.oficial.revision, rb, 'oculta: no lee');
  await sistema(a); await a.publicar();
  assert.equal(a.pendientes.length, 0); assert.ok(a.oficial.revision > rb);
  a.pararSondeo();
});
test('documento: un error de lectura no para el sondeo; tras la espera vuelve a leer', async () => {
  const { a, b } = await dos(); let t = 0;
  await a.arrancarSondeo({ ahora: () => t, oculto: () => false });
  const leer = a.io.leer.bind(a.io); let falla = true; a.io.leer = async p => { if (falla) throw new Error('OneDrive'); return leer(p); };
  t = 10000; await a.sondeo$.tick();
  assert.equal(a.estado.red, false); assert.match(a.sondeo$.estado('documento').error, /OneDrive/);
  falla = false; await sistema(b); await b.publicar();
  t = 12000; await a.sondeo$.tick(); assert.notEqual(a.oficial.revision, b.oficial.revision, 'espera creciente: aún no relee');
  t = 30000; await a.sondeo$.tick(); assert.equal(a.oficial.revision, b.oficial.revision); assert.equal(a.estado.red, true);
  a.pararSondeo();
});
