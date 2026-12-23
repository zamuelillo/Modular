// Escrituras simultáneas en la carpeta compartida.
// Calificación guarda cada fichero con el bloqueo del motor: si dos usuarios que leyeron la misma versión guardan a la
// vez, uno guarda y el otro recibe un conflicto (antes los dos pasaban la comprobación y el segundo pisaba al primero).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Calificación: dos guardados simultáneos del mismo programa → uno guarda y el otro recibe conflicto', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 6000);
  const r = await page.evaluate(async () => {
    const path = 'programas/' + S.progId + '.json';
    const base = await Store.read(path);
    // Dos usuarios con la misma lectura de partida (cada uno con su registro de versiones leídas)
    const A = Object.assign(Object.create(Store), { mtimes: { ...Store.mtimes } });
    const B = Object.assign(Object.create(Store), { mtimes: { ...Store.mtimes } });
    const res = await Promise.allSettled([
      A.write(path, { ...base, nombre: 'Cambio de A' }),
      B.write(path, { ...base, nombre: 'Cambio de B' }),
    ]);
    const final = await Store.read(path);
    // Después, quien recibió el conflicto relee y guarda sin problema
    const perdedor = res[0].status === 'rejected' ? A : B;
    await perdedor.read(path); await perdedor.write(path, { ...final, nombre: 'Tras releer' });
    return { estados: res.map(x => x.status), conflicto: res.map(x => !!x.reason?.conflict), final: final.nombre, tras: (await Store.read(path)).nombre };
  });
  assert.deepEqual(r.estados.slice().sort(), ['fulfilled', 'rejected'], 'uno guarda y el otro no: ' + JSON.stringify(r));
  assert.ok(r.conflicto.includes(true), 'el rechazado es un conflicto');
  assert.ok(['Cambio de A', 'Cambio de B'].includes(r.final));
  assert.equal(r.tras, 'Tras releer');
  // El bloqueo no deja ficheros en la carpeta de datos que se listen como programas
  const n = await page.evaluate(async () => (await Store.list('programas')).filter(p => !p || !p.id).length);
  assert.equal(n, 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
