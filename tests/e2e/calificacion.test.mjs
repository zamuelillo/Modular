// Calificación: el árbol de producto se reorganiza arrastrando (o con «Mover a…») y, al eliminar un programa,
// se retiran sus trazas con los demás módulos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const trazasDe = (page, prefijo) => page.evaluate(async x => { const ENL = await import('/motor/enlaces.js'); return (await ENL.leerEnlaces(Store.io, Store.P)).filter(e => e.activo && [e.de, e.a].some(r => String(r).startsWith(x))).length; }, prefijo);

test('Calificación: mover un elemento a otro segmento arrastrando; eliminar el programa retira sus trazas', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 7000);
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

test('Calificación: catálogo con filtros y borrado de varias normas; recuento de la base; matriz por cualquier elemento y dominio', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C', 7000);
  // Catálogo: filtro «sin usar», marcar las visibles y eliminarlas
  await page.evaluate(() => { S.view = 'catalogo'; render(); }); await page.waitForTimeout(300);
  const total = await page.evaluate(() => S.catalogo.normas.length);
  await page.selectOption('[data-catf="uso"]', 'sin'); await page.waitForTimeout(200);
  const sinUso = await page.locator('[data-catmark]').count();
  assert.ok(sinUso > 0 && sinUso < total, `sin usar: ${sinUso} de ${total}`);
  await page.check('[data-catmarcatodas]'); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => S.catMarca.size), sinUso);
  await page.click('[data-act="delMarcadas"]'); await page.click('form button[type=submit]'); await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => S.catalogo.normas.length), total - sinUso);
  // En uso: elegir eliminar solo las libres no borra ninguna (todas están en uso)
  await page.selectOption('[data-catf="uso"]', 'en'); await page.waitForTimeout(200);
  await page.locator('[data-catmark]').first().check(); await page.waitForTimeout(150);
  await page.click('[data-act="delMarcadas"]'); await page.waitForTimeout(300);
  assert.equal(await page.locator('form input[name=modo][value=todas]').isChecked(), true, 'si todas están en uso, la única opción es quitarlas de las bases');
  await page.click('form [data-m=cancel]'); await page.waitForTimeout(200);
  // Filtros por dominio y ámbito
  const dom = await page.evaluate(() => S.catalogo.normas[0].dominio || 'Sin dominio');
  await page.selectOption('[data-catf="uso"]', ''); await page.selectOption('[data-catf="dominio"]', dom); await page.waitForTimeout(200);
  assert.equal(await page.evaluate(d => normasCatalogo().every(n => (n.dominio || 'Sin dominio') === d), dom), true);
  // Producto: un segmento muestra «propios · con los de debajo» y puede listar los de sus elementos
  await page.evaluate(() => { S.view = 'producto'; const p = prog(); S.nodoId = p.nodos.find(n => n.tipo === 'rama' && descendientes(p, n.id).length > 1 && p.base.some(b => descendientes(p, n.id).includes(b.nodoId) && b.nodoId !== n.id)).id; render(); });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const p = prog(), n = nodo(p, S.nodoId); return { propios: p.base.filter(b => b.nodoId === n.id).length, total: totalNodo(p, n) }; });
  assert.ok(r.total > r.propios, JSON.stringify(r));
  assert.match(await page.locator('[data-act=nodoTab][data-t=base]').innerText(), new RegExp(`\\(${r.propios} · ${r.total} con los de debajo\\)`));
  await page.click('input[data-act="conHijos"]'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#view .divide-y > *').length), r.total, 'con los de debajo se listan todos');
  await page.click('input[data-act="conHijos"]'); await page.waitForTimeout(200);
  // Matriz: filtro por un elemento cualquiera (no solo segmentos) y por dominio
  const sub = await page.evaluate(() => { const p = prog(); return p.nodos.find(n => n.tipo !== 'rama' && n.tipo !== 'sistema' && p.base.some(b => b.nodoId === n.id)).id; });
  await page.evaluate(() => { S.view = 'matriz'; render(); }); await page.waitForTimeout(300);
  await page.selectOption('[data-filtro="rama"]', sub); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(id => { const p = prog(), ids = new Set(descendientes(p, id)); return itemsFiltrados(p).length === p.base.filter(b => ids.has(b.nodoId)).length && itemsFiltrados(p).length > 0; }, sub), true);
  await page.selectOption('[data-filtro="rama"]', ''); await page.selectOption('[data-filtro="dominio"]', { index: 1 }); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => { const p = prog(), d = S.filtro.dominio; return itemsFiltrados(p).every(b => (findNorma(b.normaId)?.dominio || 'Sin dominio') === d); }), true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
