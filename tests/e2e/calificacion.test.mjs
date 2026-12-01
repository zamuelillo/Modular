// Calificación: el árbol de producto se reorganiza arrastrando (o con «Mover a…») y, al eliminar un programa,
// se retiran sus trazas con los demás módulos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const trazasDe = (page, prefijo) => page.evaluate(async x => { const ENL = await import('/motor/enlaces.js'); return (await ENL.leerEnlaces(Store.io, Store.P)).filter(e => e.activo && [e.de, e.a].some(r => String(r).startsWith(x))).length; }, prefijo);

test('Calificación: mover un elemento a otro segmento arrastrando; eliminar el programa retira sus trazas', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo(4, 7000);
  await page.evaluate(() => { S.view = 'producto'; render(); }); await page.waitForTimeout(400);
  // Un elemento (subsistema o equipo) y un segmento (rama) distinto del suyo
  const { id, destino, nombre } = await page.evaluate(() => { const p = prog(), n = p.nodos.find(x => x.tipo === 'subsistema' && hijos(p, x.id).length === 0) || p.nodos.find(x => x.tipo === 'equipo');
    const d = p.nodos.find(x => x.tipo === 'rama' && x.id !== n.parentId && !descendientes(p, n.id).includes(x.id)); return { id: n.id, destino: d.id, nombre: n.nombre }; });
  await page.locator(`.tree-row[data-nodo="${id}"]`).dragTo(page.locator(`.tree-row[data-nodo="${destino}"]`));
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(i => nodo(prog(), i).parentId, id), destino, `«${nombre}» cuelga ahora del segmento`);
  assert.equal(await page.evaluate(async i => { const p = JSON.parse((await Store.io.leer(Store.dir + '/programas/' + prog().id + '.json')).texto); return p.nodos.find(n => n.id === i).parentId; }, id), destino, 'guardado');
  // Se queda donde se suelta: en el borde superior de un hermano, delante de él; en el inferior, detrás
  const her = await page.evaluate(([i, d]) => hijos(prog(), d).map(x => x.id).filter(x => x !== i), [id, destino]);
  if (her.length) {
    const fila = page.locator(`.tree-row[data-nodo="${her[0]}"]`), alto = (await fila.boundingBox()).height;
    await page.locator(`.tree-row[data-nodo="${id}"]`).dragTo(fila, { targetPosition: { x: 40, y: 2 } }); await page.waitForTimeout(800);
    assert.deepEqual(await page.evaluate(d => hijos(prog(), d).map(x => x.id), destino), [id, ...her], 'delante del primero');
    await page.locator(`.tree-row[data-nodo="${id}"]`).dragTo(page.locator(`.tree-row[data-nodo="${her[0]}"]`), { targetPosition: { x: 40, y: alto - 2 } }); await page.waitForTimeout(800);
    assert.deepEqual(await page.evaluate(d => hijos(prog(), d).map(x => x.id), destino), [her[0], id, ...her.slice(1)], 'detrás del primero');
  }
  // Un segmento no se arrastra y un elemento no cae dentro de sí mismo
  assert.equal(await page.locator('.tree-row[draggable="true"]').evaluateAll(rs => rs.every(r => !/^(rama|sistema)$/.test(nodo(prog(), r.dataset.nodo).tipo))), true);
  assert.equal(await page.evaluate(i => destinoValido(prog(), i, i), id), false);
  // Eliminar el programa: sus trazas (requisitos normativos y elementos) quedan retiradas
  const progId = await page.evaluate(() => prog().id), antes = await trazasDe(page, `cal:${progId}/`);
  assert.ok(antes > 0, 'el ejemplo tiene trazas: ' + antes);
  await page.evaluate(() => { S.view = 'ajustes'; render(); }); await page.waitForTimeout(300);
  await page.click('[data-act="delProg"]'); await page.click('form button[type=submit]'); await page.waitForTimeout(1500);
  assert.equal(await trazasDe(page, `cal:${progId}/`), 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
