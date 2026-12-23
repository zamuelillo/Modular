// Planificación: un producto desactivado en modo edición no se ve en visualización (inicio, indicadores, Gantt global,
// informes), pero sus datos se conservan y vuelve a verse al activarlo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Planificación: desactivar un producto lo oculta en visualización sin borrar sus datos', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  const id = 'PROD-TAC';
  const estado = () => page.evaluate(i => ({ tarjeta: document.getElementById('home-container').innerText.includes(i), productos: productsList().length,
    gantt: planHTML(null).includes(globalNodes[i].name), ganttPadre: planHTML(globalNodes[i].parentId).includes(globalNodes[i].name), propio: planHTML(i).includes(globalNodes[i].name), informes: scopeNodes().some(n => n.id === i), existe: !!globalNodes[i], tareas: globalNodes[i].tasks.length }), id);
  const antes = await estado();
  assert.ok(antes.tarjeta && antes.gantt && antes.informes, JSON.stringify(antes));
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=' + id).first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').uncheck();
  await page.waitForTimeout(400);
  assert.ok((await page.locator('#home-container').innerText()).includes('DESACTIVADO'), 'en edición se ve, marcado');
  await page.click('#mode-btn'); await page.waitForTimeout(600);
  const despues = await estado();
  assert.deepEqual({ tarjeta: despues.tarjeta, gantt: despues.gantt, ganttPadre: despues.ganttPadre, informes: despues.informes }, { tarjeta: false, gantt: false, ganttPadre: false, informes: false });
  assert.equal(despues.propio, true, 'abierto el propio producto, su Gantt se ve');
  assert.equal(despues.productos, antes.productos - 1);
  assert.equal(despues.existe, true); assert.equal(despues.tareas, antes.tareas, 'sus datos se conservan');
  // Se guarda (columna Active del CSV) y se puede reactivar
  assert.match(await page.evaluate(() => document.getElementById('csv-input').value), /;no\s*$/m);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  await page.locator('#home-container > * >> text=' + id).first().locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]').locator('input[type=checkbox]').check();
  await page.click('#mode-btn'); await page.waitForTimeout(600);
  assert.equal((await estado()).tarjeta, true);
  // Una familia (rama) con todos sus productos desactivados tampoco se ve en la planificación
  const fam = await page.evaluate(() => {
    const c = Object.values(globalNodes).find(n => !/^product$/i.test(n.type) && n.parentId && allNodes(n).some(x => /^product$/i.test(x.type)));
    const ps = allNodes(c).filter(x => /^product$/i.test(x.type)), antes = planHTML(null).includes('data-fila="n:' + c.id + '"');
    ps.forEach(p => { p.inactive = true; });
    const r = { nombre: c.name, antes, despues: planHTML(null).includes('data-fila="n:' + c.id + '"') };
    ps.forEach(p => { p.inactive = false; }); return r; });
  assert.deepEqual([fam.antes, fam.despues], [true, false], 'familia sin productos activos: ' + fam.nombre);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: la planificación se exporta en PDF (Gantt) y para Microsoft Project (XML)', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await page.evaluate(() => openPlan()); await page.waitForTimeout(800);
  const bajar = async texto => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('details[data-exportar] > summary').then(() => page.click(`details[data-exportar] button:has-text("${texto}")`))]);
    const fs = await import('node:fs'); return { nombre: dl.suggestedFilename(), bytes: fs.readFileSync(await dl.path()) }; };
  // Una dependencia fin-inicio con 2 días de desfase entre dos actividades
  await page.evaluate(() => { const its = planItems().filter(i => i.type !== 'ms'); its[1].pred = [{ id: its[0].id, lag: 2 }]; });
  // Project: XML bien formado, con la jerarquía de la PBS, actividades, dependencias, recursos y calendario
  const x = await bajar('Microsoft Project (XML)');
  assert.match(x.nombre, /^planificacion-.*\.xml$/);
  const r = await page.evaluate(t => { const d = new DOMParser().parseFromString(t, 'application/xml'), q = s => d.getElementsByTagName(s);
    const tareas = [...q('Task')], acts = planExportRows(null).rows;
    return { error: !!q('parsererror').length, ns: d.documentElement.namespaceURI, tareas: tareas.length, filas: acts.length, resumen: tareas.filter(t => t.querySelector('Summary').textContent === '1').length,
      niveles: Math.max(...tareas.map(t => +t.querySelector('OutlineLevel').textContent)), preds: q('PredecessorLink').length, recursos: q('Resource').length, asignaciones: q('Assignment').length,
      dias: q('WeekDay').length, predsDatos: acts.filter(a => a.kind === 'act').reduce((n, a) => n + (a.i.pred || []).filter(p => acts.some(b => b.kind === 'act' && b.i.id === p.id)).length, 0), hitos: tareas.filter(t => t.querySelector('Milestone').textContent === '1').length,
      fechas: tareas.every(t => /^\d{4}-\d{2}-\d{2}T08:00:00$/.test(t.querySelector('Start').textContent) && t.querySelector('Start').textContent.slice(0, 10) <= t.querySelector('Finish').textContent.slice(0, 10)) }; }, x.bytes.toString('utf8'));
  assert.equal(r.error, false); assert.equal(r.ns, 'http://schemas.microsoft.com/project');
  assert.equal(r.tareas, r.filas); assert.ok(r.resumen > 0 && r.niveles >= 3, JSON.stringify(r));
  assert.equal(r.preds, r.predsDatos, 'una dependencia por cada predecesora'); assert.ok(r.preds >= 1); assert.ok(x.bytes.toString('utf8').includes('<LinkLag>9600</LinkLag>'), 'desfase de 2 días en décimas de minuto'); assert.ok(r.recursos > 0 && r.asignaciones > 0 && r.dias === 7 && r.fechas, JSON.stringify(r));
  // PDF: un fichero PDF real (jsPDF), con una página o más
  const p = await bajar('PDF del Gantt');
  assert.match(p.nombre, /^planificacion-.*\.pdf$/); assert.equal(p.bytes.subarray(0, 5).toString(), '%PDF-');
  assert.ok((p.bytes.toString('latin1').match(/\/Type \/Page\b/g) || []).length >= 1);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: escala de tiempos (días, semanas, meses, trimestres, ajustar), «Hoy» y la escala se recuerda', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await page.evaluate(() => openPlan()); await page.waitForTimeout(600);
  const medir = () => page.evaluate(() => { const s = document.getElementById('gantt-scroll'); return { ancho: s.scrollWidth, visible: s.clientWidth, x: s.scrollLeft,
    marcas: [...s.querySelectorAll('.h-6 span.absolute')].slice(0, 3).map(e => e.textContent) }; });
  const ajustar = await medir();
  assert.ok(ajustar.ancho <= ajustar.visible + 2, 'ajustar: todo el plan cabe');
  const anchos = {};
  for (const k of ['trimestres', 'meses', 'semanas', 'dias']) {
    await page.selectOption('#plan-escala', k); await page.waitForTimeout(500); anchos[k] = await medir();
  }
  assert.ok(anchos.trimestres.ancho < anchos.meses.ancho && anchos.meses.ancho < anchos.semanas.ancho && anchos.semanas.ancho < anchos.dias.ancho, JSON.stringify(anchos));
  assert.match(anchos.trimestres.marcas[0], /^T[1-4] \d{4}$/); assert.match(anchos.semanas.marcas[0], /^\d{2}\/\d{2}$/); assert.match(anchos.dias.marcas[0], /^\d{1,2}( [a-z]{3})?$/);
  assert.ok(anchos.dias.x > 0, '«Hoy» desplaza el calendario');
  // La columna de nombres no se va al desplazar
  await page.evaluate(() => { document.getElementById('gantt-scroll').scrollLeft = 3000; });
  assert.ok(await page.evaluate(() => { const c = document.querySelector('#gantt-scroll .sticky'); return c.getBoundingClientRect().left - document.getElementById('gantt-scroll').getBoundingClientRect().left < 2; }));
  // Se recuerda
  await page.evaluate(() => { goHome(); openPlan(); }); await page.waitForTimeout(500);
  assert.equal(await page.inputValue('#plan-escala'), 'dias');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: arrastrar hitos del nodo — de fecha, a otro nodo y anclados al fin de una actividad (con desfase o desanclados)', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await page.evaluate(() => { openPlan(); }); await page.waitForTimeout(500);
  await page.selectOption('#plan-escala', 'semanas'); await page.waitForTimeout(400);
  // En modo edición cada rombo está en su fecha y todas las filas comparten el mismo origen del calendario
  assert.deepEqual(await page.evaluate(() => ({ origenes: new Set([...document.querySelectorAll('#gantt-scroll [data-tn]')].map(w => Math.round(w.getBoundingClientRect().left))).size,
    mal: [...document.querySelectorAll('[data-msdrag]')].filter(e => { const w = e.closest('[data-tn]'), r = e.getBoundingClientRect(), wr = w.getBoundingClientRect(); return Math.abs(+w.dataset.t0 + (r.left + r.width / 2 - wr.left) / wr.width * +w.dataset.tn - +e.dataset.d) > 1; }).length })), { origenes: 1, mal: 0 });
  await page.click('#mode-btn'); await page.waitForTimeout(500);
  const arrastrar = async (desde, a) => { if (typeof a === 'number') { await desde.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' })); a = await centro(desde, a); } const b = await desde.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 10, b.y + b.height / 2, { steps: 3 }); await page.mouse.move(a.x, a.y, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(500); };
  const centro = async (loc, dx = 0) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2 + dx, y: b.y + b.height / 2 }; };
  // Un rombo (hito del nodo, en la fila de su nodo) que se vea y quede encima en su sitio (centrado en el calendario)
  const visible = async () => { const n = await page.locator('[data-msdrag="plan"]').count();
    for (let j = 0; j < n; j++) { const l = page.locator('[data-msdrag="plan"]').nth(j); await l.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' }));
      if (await l.evaluate(e => { const r = e.getBoundingClientRect(); return !e.closest('[data-fila^="a:"]') && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; })) return l; } };
  const rombo = await visible();
  const id = await rombo.getAttribute('data-id'), nodo = await page.evaluate(id => planItems().find(x => x.id === id).nodeId, id);
  const fechaPbs = () => page.evaluate(([n, id]) => (globalNodes[n].milestones.find(m => m.id === id) || {}).date, [nodo, id]);
  // 1) En horizontal: cambia la fecha (también la del hito en la PBS)
  const antes = await fechaPbs();
  await arrastrar(rombo, await centro(rombo, 9 * 14));
  const despues = await fechaPbs();
  assert.ok(despues > antes, `fecha ${antes} → ${despues}`);
  // 2) Sobre una actividad, junto a su fin (imán ±2 días): queda anclado a su fin y sigue en su nodo
  const actId = await page.evaluate(() => planItems().find(x => x.type !== 'ms').id);
  const hito = await page.evaluate(([id, a]) => { const t = schedule(gplan()).res[a].e;
    moverHito({ kind: 'plan', id, d: t, delta: 0, destino: 'a:' + a });
    const i = planItems().find(x => x.id === id); return { id, pred: i.pred, nodo: i.nodeId, enPbs: globalNodes[i.nodeId].milestones.some(m => m.id === id) }; }, [id, actId]);
  assert.deepEqual(hito.pred, [{ id: actId, lag: 0 }]); assert.equal(hito.nodo, nodo); assert.equal(hito.enPbs, true);
  // 3) Anclado y movido a la derecha: conserva el ancla con desfase
  const rp = page.locator(`[data-msdrag="plan"][data-id="${hito.id}"]`); await rp.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' }));
  await arrastrar(rp, 9 * 14);
  const p3 = await page.evaluate(id => planItems().find(x => x.id === id).pred, hito.id);
  assert.equal(p3.length, 1); assert.equal(p3[0].id, actId); assert.ok(p3[0].lag >= 5, 'desfase en días hábiles: ' + p3[0].lag);
  assert.match(await rp.getAttribute('title'), /anclado a/);
  // 4) Llevado antes del fin de la actividad: se desancla con fecha fija
  await arrastrar(rp, -9 * 60);
  const p4 = await page.evaluate(id => { const i = planItems().find(x => x.id === id); return { pred: i.pred, start: i.start }; }, hito.id);
  assert.deepEqual(p4.pred, []); assert.match(p4.start, /^\d{4}-\d{2}-\d{2}$/);
  // 4b) Soltado en mitad de la barra de una actividad: queda en esa fecha, en su fila y sin ancla; después del fin, anclado con desfase
  const mitad = await page.evaluate(([id, a, nodo0]) => { const q = schedule(gplan()).res[a], d = nextWork(Math.round((q.s + q.e) / 2));
    moverHito({ kind: 'plan', id, d, delta: 0, destino: 'a:' + a }); const i = planItems().find(x => x.id === id);
    const r1 = { pred: i.pred, start: i.start, d: fromDay(d), s: fromDay(schedule(gplan()).res[id].s), nodo: i.nodeId === nodo0 };
    moverHito({ kind: 'plan', id, d: nextWork(q.e + 10), delta: 0, destino: 'a:' + a }); return { r1, r2: planItems().find(x => x.id === id).pred }; }, [hito.id, actId, nodo]);
  assert.deepEqual(mitad.r1.pred, []); assert.equal(mitad.r1.start, mitad.r1.d); assert.equal(mitad.r1.s, mitad.r1.d, 'se queda donde se suelta'); assert.ok(mitad.r1.nodo, 'antes del fin: fecha fija y sigue en su nodo');
  assert.equal(mitad.r2.length, 1); assert.ok(mitad.r2[0].lag >= 5, 'después del fin: anclado con desfase ' + JSON.stringify(mitad.r2));
  await page.evaluate(id => desanclarHito(id), hito.id);
  // 5) Sobre otro nodo: el hito pasa a ese nodo
  const otro = await page.evaluate(id => { const i = planItems().find(x => x.id === id), o = Object.keys(globalNodes).find(k => k !== i.nodeId);
    moverHito({ kind: 'plan', id, d: toDay(i.start), delta: 0, destino: 'n:' + o }); return o; }, hito.id);
  assert.deepEqual(await page.evaluate(([id, o]) => [planItems().find(x => x.id === id).nodeId, globalNodes[o].milestones.some(m => m.id === id)], [hito.id, otro]), [otro, true]);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: importar de Project (XML) — vista previa, ida y vuelta por ID, nodos nuevos, los cuatro tipos de dependencia y festivos', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); await page.evaluate(() => openPlan()); await page.waitForTimeout(500);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  const fechas = () => page.evaluate(() => { const r = schedule(gplan()).res; return Object.fromEntries(planItems().map(i => [i.id, [r[i.id].s, r[i.id].e, i.pr, JSON.stringify(i.pred)]])); });
  // 1) Lo exportado vuelve sin cambios: todo se reconoce por su ID y ninguna fecha se mueve
  const antes = await fechas();
  const ida = await page.evaluate(() => { const an = analizarProject(leerMspdi(planToMspdi('')), { modo: 'nodos', nodo: '' }); aplicarProject(an); return { act: an.actualizar, crear: an.crear, nodos: an.nodosNuevos.length, avisos: an.avisos }; });
  assert.equal(ida.crear, 0); assert.equal(ida.nodos, 0); assert.deepEqual(ida.avisos, []); assert.equal(ida.act, Object.keys(antes).length);
  assert.deepEqual(await fechas(), antes, 'reimportar lo exportado no cambia la planificación');
  // 2) Fichero modificado en Project, cargado con el botón: vista previa y aplicar
  const { xml, a } = await page.evaluate(() => {
    const a = planItems().find(x => x.type !== 'ms'), xml = planToMspdi('')
      .replace(new RegExp(`<Task>((?:(?!</Task>).)*?)Actividad ${a.id} ·`, 's'), (m) => m.replace(/<PercentComplete>\d+</, '<PercentComplete>40<').replace(/<Duration>PT(\d+)H/, (q, h) => `<Duration>PT${+h + 24}H`))
      .replace(/<\/WeekDays>(<Exceptions>)?/, (m, e) => '</WeekDays><Exceptions><Exception><TimePeriod><FromDate>2027-08-16T00:00:00</FromDate><ToDate>2027-08-16T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>Asunción</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>' + (e ? '' : '</Exceptions>'))
      .replace('</Tasks>', '<Task><UID>9001</UID><Name>Fase importada</Name><OutlineLevel>2</OutlineLevel><Summary>1</Summary></Task>'
        + '<Task><UID>9002</UID><Name>Trabajo nuevo</Name><OutlineLevel>3</OutlineLevel><Start>2027-02-01T08:00:00</Start><Duration>PT40H0M0S</Duration><PercentComplete>0</PercentComplete></Task>'
        + '<Task><UID>9003</UID><Name>Hito nuevo</Name><OutlineLevel>3</OutlineLevel><Milestone>1</Milestone><Duration>PT0H0M0S</Duration><PredecessorLink><PredecessorUID>9002</PredecessorUID><Type>3</Type><LinkLag>9600</LinkLag></PredecessorLink></Task>'
        + '<Task><UID>9004</UID><Name>Otra</Name><OutlineLevel>3</OutlineLevel><Start>2027-02-01T08:00:00</Start><Duration>PT8H0M0S</Duration><PredecessorLink><PredecessorUID>9002</PredecessorUID><Type>2</Type></PredecessorLink></Task></Tasks>');
    return { xml, a: { id: a.id, dur: a.dur } };
  });
  await page.click('[data-importar-plan]');
  await page.locator('#asi-modal [data-asi-file]').setInputFiles({ name: 'plan.xml', mimeType: 'text/xml', buffer: Buffer.from(xml) });
  await page.waitForSelector('#asi-body input[name=asi-pm]');
  const sig = () => page.click('#asi-pie button:has-text("SIGUIENTE")'), atras = () => page.click('#asi-pie button:has-text("ATRÁS")');
  await sig();
  const n = async t => +(await page.locator(`#asi-body [data-asi="${t}"]`).textContent());
  assert.equal(await n('nuevos'), 3); assert.equal(await n('nodos'), 1); assert.equal(await n('dias'), 1);
  const avisos = await page.locator('#asi-body [data-asi-avisos]').textContent();
  assert.doesNotMatch(avisos, /convertida|no se admite/, 'los cuatro tipos se importan sin convertir (2.0.18)'); assert.match(avisos, /40 % redondeado a 50 %/);
  // Todas al nodo elegido: no se crean nodos
  await atras(); await page.locator('#asi-body input[name=asi-pm]').nth(1).check(); await sig();
  assert.equal(await n('nodos'), 0);
  await atras(); await page.locator('#asi-body input[name=asi-pm]').nth(0).check(); await sig();
  await page.click('#asi-ok'); await page.waitForTimeout(600);
  const r = await page.evaluate(id => {
    const it = planItems().find(x => x.id === id), t = planItems().find(x => x.name === 'Trabajo nuevo'), h = planItems().find(x => x.name === 'Hito nuevo'), o = planItems().find(x => x.name === 'Otra');
    return { dur: it.dur, pr: it.pr, nodo: globalNodes[t.nodeId]?.name, tipo: globalNodes[t.nodeId]?.type, start: t.start, dur2: t.dur, hPred: h.pred.map(p => [p.id === t.id, p.lag, p.tipo]), oPred: o.pred.map(p => [p.id === t.id, p.lag, p.tipo]), mismo: h.nodeId === t.nodeId, fest: calSets().off.has(toDay('2027-08-16')) };
  }, a.id);
  assert.equal(r.dur, a.dur + 3); assert.equal(r.pr, 50);
  assert.equal(r.nodo, 'Fase importada'); assert.ok(r.tipo); assert.equal(r.start, '2027-02-01'); assert.equal(r.dur2, 5);
  assert.deepEqual(r.hPred, [[true, 2, 'II']], 'comienzo-comienzo +2 se conserva como II +2'); assert.ok(r.mismo);
  assert.deepEqual(r.oPred, [[true, 0, 'IF']], 'comienzo-fin se conserva como IF');
  assert.ok(r.fest, 'festivo importado al calendario laboral');
  // Un fichero que no es de Project se rechaza con un aviso
  await page.click('[data-importar-plan]');
  await page.locator('#asi-modal [data-asi-file]').setInputFiles({ name: 'x.xml', mimeType: 'text/xml', buffer: Buffer.from('<a/>') });
  await page.waitForTimeout(300);
  assert.match(await page.textContent('#asi-err'), /No se reconoce el formato/);
  await page.evaluate(() => closeImport());
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: reordenar actividades arrastrando en el Gantt y llevarlas a otro nodo', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); await page.evaluate(() => openPlan()); await page.waitForTimeout(500);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  const orden = n => page.evaluate(n => (nodePlans()[n] || []).map(x => x.id), n);
  const n = await page.evaluate(() => Object.keys(nodePlans()).find(k => nodePlans()[k].filter(x => x.tk).length >= 3));
  const o0 = await orden(n);
  // Arrastrar el asa de la tercera a la mitad superior de la primera: queda la primera (también en las tareas de la PBS)
  const asa = page.locator(`[data-actdrag="${o0[2]}"]`); await asa.evaluate(e => e.scrollIntoView({ block: 'center' }));
  const b = await asa.boundingBox(), t = await page.locator(`[data-fila="a:${o0[0]}"]`).boundingBox();
  await page.mouse.move(b.x + 4, b.y + 4); await page.mouse.down(); await page.mouse.move(b.x + 4, b.y - 10, { steps: 3 });
  await page.mouse.move(t.x + 200, t.y + 5, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(600);
  assert.deepEqual(await orden(n), [o0[2], o0[0], o0[1], ...o0.slice(3)]);
  assert.deepEqual((await page.evaluate(n => globalNodes[n].tasks.map(t => t.id), n)).slice(0, 3), [o0[2], o0[0], o0[1]], 'mismo orden en las tareas de la PBS');
  // A otro nodo (sin relación): pasa allí con su tarea y conserva sus dependencias (valen entre cualquier nodo desde la 2.0.18)
  const r = await page.evaluate(([n, id]) => {
    const otro = Object.keys(globalNodes).find(k => k !== n && k !== globalNodes[n].parentId && globalNodes[k].parentId !== n && !globalNodes[k].children.length);
    const vecino = nodePlans()[n].find(x => x.id !== id); vecino.pred = [{ id, lag: 0 }];
    moverActividad(id, 'n:' + otro, 'dentro');
    return { otro, nodo: planItems().find(x => x.id === id).nodeId, tarea: globalNodes[otro].tasks.some(t => t.id === id), fuera: !globalNodes[n].tasks.some(t => t.id === id), predVecino: planItems().find(x => x.id === vecino.id).pred };
  }, [n, o0[2]]);
  assert.equal(r.nodo, r.otro); assert.ok(r.tarea && r.fuera, 'la tarea de la PBS pasa al otro nodo'); assert.deepEqual(r.predVecino, [{ id: o0[2], lag: 0 }]);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: los recursos que se quitan desaparecen del Gantt (ficha de la actividad y equipo de un nodo)', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); await page.evaluate(() => openPlan()); await page.waitForTimeout(500);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  // Desde la ficha: la actividad de una tarea se queda sin recursos (no vuelve el responsable), también tras sincronizar
  const r = await page.evaluate(async () => {
    const it = planItems().find(x => x.tk && x.type !== 'ms' && (x.res || []).length), antes = [...it.res];
    openAct(it.id); await new Promise(r => setTimeout(r, 200));
    const casillas = [...document.querySelectorAll('#act-body input[id^="ar-"]:checked, #act-body input[id^="ak-"]:checked')].length;
    document.querySelectorAll('#act-body input[id^="ar-"], #act-body input[id^="ak-"]').forEach(c => { c.checked = false; }); saveAct(); await new Promise(r => setTimeout(r, 300));
    syncTaskPlan(false); refreshPlanView(); await new Promise(r => setTimeout(r, 200));
    return { id: it.id, antes, casillas, despues: planItems().find(x => x.id === it.id).res, gantt: antes.some(n => document.querySelector(`[data-fila="a:${it.id}"]`).textContent.includes(n)) };
  });
  assert.equal(r.casillas, r.antes.length, 'cada recurso asignado tiene su casilla, también los de fuera del equipo'); assert.deepEqual(r.despues, [], JSON.stringify(r)); assert.equal(r.gantt, false);
  // Quitar a alguien del equipo de un nodo lo quita de las actividades de ese nodo y de sus hijos
  const q = await page.evaluate(() => {
    const it = planItems().find(x => (x.res || []).some(p => !isHire(p) && !isSub(p) && globalNodes[x.nodeId].team.includes(p)));
    const nm = it.res.find(p => globalNodes[it.nodeId].team.includes(p)), n = globalNodes[it.nodeId];
    quitarDePlan(nm, allNodes(n)); n.team = n.team.filter(x => x !== nm); syncTaskPlan(false);
    return { nm, quedan: allNodes(n).flatMap(m => (nodePlans()[m.id] || []).filter(i => (i.res || []).includes(nm))).map(i => i.id) };
  });
  assert.deepEqual(q.quedan, [], q.nm);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: los proveedores de la PBS pasan a la lista del proyecto (motor) sin duplicarse', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\ana'), 1500);
  await page.modulo('P');
  const motor = () => page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), PV = await import('/motor/proveedores.js'), io = await PR.abrirIo(PR.identidadDemo());
    return (await PV.leerProveedores(io, PR.CARPETA_DEMO)).lista.map(p => p.nombre); });
  await page.evaluate(async () => { cur().providers = [{ name: 'Acme Aero', area: 'Estructuras', contact: 'a@acme' }, { name: 'Beta Sistemas', area: 'Aviónica', contact: '' }]; await vxProveedores(); });
  assert.deepEqual((await motor()).sort(), ['Acme Aero', 'Beta Sistemas']);
  await page.evaluate(async () => { await vxProveedores(); });
  assert.equal((await motor()).length, 2, 'no se duplican');
  assert.deepEqual(await page.evaluate(() => provs().map(p => p.name).sort()), ['Acme Aero', 'Beta Sistemas']);
  await page.evaluate(() => showTab('prov')); await page.waitForTimeout(300);
  assert.match(await page.textContent('#panel-prov'), /Ajustes › Proveedores y socios/);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: cambios en bloque según el rol — el superusuario importa toda la PBS; un Técnico edita pero no importa ni vacía', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await page.waitForFunction(() => vxLinked() && VX.estado === 'ok', null, { timeout: 20000 });
  assert.deepEqual(await page.evaluate(() => [bloqueRol().todo, puedeBloque(null), alcancesBloque()[0].id]), [true, true, null], 'superusuario: toda la PBS');
  await page.evaluate(() => { openConfig('base'); });
  assert.equal(await page.isVisible('[data-vx-sec=bloque] > summary'), true, 'acciones en bloque, a la vista del superusuario');
  assert.equal(await page.isVisible('#tab-prov'), false, 'en Vértice no hay pestañas');
  await page.evaluate(() => toggleModal(false));
  const r = await page.evaluate(() => {
    const roles = VX.roles; VX.roles = ['tec'];
    const x = { todo: puedeBloque(null), alc: alcancesBloque().length, escribe: vxCanWrite() };
    openImport(); x.abierto = !!document.getElementById('asi-modal') && !document.getElementById('asi-modal').classList.contains('hidden');
    editMode = true; x.vaciar = planHTML(null).includes('Vaciar planificación'); x.importar = planHTML(null).includes('data-importar-plan'); editMode = false;
    VX.roles = roles; return x;
  });
  assert.deepEqual(r, { todo: false, alc: 0, escribe: true, abierto: false, vaciar: false, importar: true });
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: Configuración en Vértice es una sola pantalla — resumen, importar/exportar, familias, equipo, productos y plegables', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);
  await page.waitForFunction(() => vxLinked() && VX.estado === 'ok', null, { timeout: 20000 });
  await page.evaluate(() => openConfig('team'));
  assert.equal(await page.isVisible('#vx-config'), true);
  for (const t of ['#tab-base', '#tab-team', '#tab-dash', '#cfg-sub']) assert.equal(await page.isVisible(t), false, t + ' oculto en Vértice');
  assert.match(await page.textContent('#app-ver'), /^Vértice \d+\.\d+\.\d+$/);
  const res = await page.textContent('[data-vx-config=resumen]');
  assert.match(res, /\d+ productos?/); assert.match(res, /\d+ nodos?/); assert.match(res, /\d+ tareas?/);
  assert.equal(await page.isVisible('#vx-config [data-importar]'), true);
  assert.equal(await page.isVisible('#vx-config [data-exportar] > summary'), true);
  assert.equal(await page.locator('#vx-config #fr-fams').count(), 1, 'familias editables en la misma pantalla');
  assert.match(await page.textContent('[data-vx-config=equipo]'), /\d+ persona/);
  assert.equal(await page.locator('[data-vx-config=equipo] button', { hasText: 'Usuarios y roles' }).count(), 1);
  // Productos del proyecto: uno por fila, con su responsable y su casilla «activo»
  const prods = await page.evaluate(() => Object.values(globalNodes).filter(n => /^product$/i.test(n.type)).map(n => ({ id: n.id, owner: n.owner || '' })));
  assert.ok(prods.length >= 2, 'el ejemplo del proyecto tiene varios productos');
  assert.equal(await page.locator('[data-vx-prod]').count(), prods.length);
  assert.ok((await page.textContent(`[data-vx-prod="${prods[0].id}"]`)).includes(prods[0].owner));
  await page.locator(`[data-vx-prod="${prods[1].id}"] input[type=checkbox]`).uncheck();
  assert.equal(await page.evaluate(id => globalNodes[id].inactive, prods[1].id), true);
  await page.locator(`[data-vx-prod="${prods[1].id}"] input[type=checkbox]`).check();
  assert.equal(await page.evaluate(id => !!globalNodes[id].inactive, prods[1].id), false);
  assert.equal(await page.locator('#vx-config [data-vx-alta]').count(), 1, '+ Añadir producto');
  // Plegables: el CSV y el historial viven aquí, cerrados
  assert.equal(await page.locator('[data-vx-sec=csv] #csv-input').count(), 1);
  assert.equal(await page.locator('[data-vx-sec=historial] #data-body').count(), 1);
  assert.equal(await page.isVisible('#csv-input'), false, 'plegado');
  // Abrir un producto lleva a él y cierra Configuración
  await page.locator(`[data-vx-prod="${prods[0].id}"] [data-vx-abrir]`).click();
  assert.equal(await page.isVisible('#data-modal'), false);
  assert.equal(await page.evaluate(() => currentRoot), prods[0].id);
  // Un Técnico no ve las acciones en bloque
  await page.evaluate(() => { window.__r = VX.roles; VX.roles = ['tec']; openConfig(); });
  assert.equal(await page.locator('[data-vx-sec=bloque]').isHidden(), true);
  await page.evaluate(() => { VX.roles = window.__r; toggleModal(false); });
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: una tarea con costes en Costes no se convierte en hito; una sin costes, sí', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('S', 5000);   // Costes publica su resumen, con las actividades que tienen costes
  await page.modulo('P', 6000); await page.evaluate(() => openPlan()); await page.waitForTimeout(500);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  const con = await page.evaluate(async () => (await vxConCoste()).lista);
  assert.ok(con && con.includes('PORTFOLIO-T1'), JSON.stringify(con));
  await page.evaluate(() => openAct('PORTFOLIO-T1')); await page.click('#act-ms'); await page.waitForTimeout(300);
  assert.match(await page.textContent('#act-err'), /«PORTFOLIO-T1» tiene costes en Costes/);
  assert.equal(await page.evaluate(() => planItems().find(i => i.id === 'PORTFOLIO-T1').type), 'task');
  // Una tarea sin costes: confirmación y pasa a rombo en la fila de su nodo
  const id = await page.evaluate(c => { closeAct(); return planItems().find(i => i.tk && i.type !== 'ms' && !c.includes(i.id)).id; }, con);
  await page.evaluate(i => openAct(i), id); await page.click('#act-ms'); await page.waitForTimeout(300);
  assert.match(await page.textContent('#cf-msg'), /pasa a ser un hito de «/);
  await page.click('#confirm-modal button[onclick="cfClose(true)"]'); await page.waitForTimeout(600);
  assert.equal(await page.evaluate(i => planItems().find(x => x.id === i).type, id), 'ms');
  assert.equal(await page.locator(`[data-hito="${id}"]`).count() >= 1, true, 'rombo en el Gantt');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Planificación: al cambiar el código de un nodo sus trazas de otros módulos pasan al código nuevo', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000); await page.evaluate(() => openPlan()); await page.waitForTimeout(500);
  await page.click('#mode-btn'); await page.waitForTimeout(400);
  const contar = ref => page.evaluate(async r => { const ENL = await import('../../motor/enlaces.js'); return ENL.contarRef(await ENL.leerEnlaces(VX.io, VX.P), r).total; }, ref);
  const antes = await contar('plan:TAC-AIR');
  assert.ok(antes > 0, 'la demo tiene trazas a TAC-AIR');
  assert.match(await page.evaluate(() => vxContarTrazas('TAC-AIR')), /^\d+ trazas? \(/);
  assert.equal(await page.evaluate(() => renombrarNodo('TAC-AIR', 'AIR-01')), '');
  await page.evaluate(() => vxTerminarRenombres());
  assert.deepEqual([await contar('plan:TAC-AIR'), await contar('plan:AIR-01')], [0, antes]);
  assert.equal(await page.evaluate(() => !!globalNodes['AIR-01'] && !globalNodes['TAC-AIR']), true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
