/* Requisitos, Configuración y Arquitectura juntos en el mismo proyecto. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E;
before(async () => { E = await arrancar(); });
after(async () => { await E.cerrar(); });

test('los dos módulos abren en el mismo proyecto', async () => {
  const page = await pagina(E);
  try {
    await page.modulo('N', 1000); assert.match(await page.title(), /Configuración/);
    await page.modulo('A', 1000); assert.match(await page.title(), /Arquitectura/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

const cfg = async page => { await page.ir('modulos/configuracion/index.html'); await page.waitForFunction(() => typeof Store !== 'undefined' && Store.motor && Store.arbol && window.__VCFG && Topes.v, null, { timeout: 20000 }); };
/* Cambia un requisito en su documento oficial, como lo dejaría Requisitos al aprobarlo. */
const cambiarRequisito = (page, id, masa, estado) => page.evaluate(async ([id, masa, estado]) => {
  const PR = await import('../../motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io), f = P + '/requisitos/requisitos.json';
  const d = JSON.parse((await io.leer(f)).texto), r = Object.values(d.requisitos).find(x => x.id === id);
  d.revisiones[`${r.uid}@${r.rev}`] = { requisito: r.uid, rev: r.rev, estado: r.estado, datos: structuredClone(r) };
  r.rev++; r.estado = estado; r.swap.weight.asignado = String(masa); d.revision++;
  await io.escribir(f, JSON.stringify(d));
}, [id, masa, estado]);

test('Configuración asume la masa máxima del requisito aprobado y no la de un borrador', async () => {
  const page = await pagina(E), mtow = () => page.evaluate(() => Store.motor.state.aeronave.mtow_g);
  try {
    await page.ir('inicio.html?elegir', 1500); await cfg(page); await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g === 12000);
    // sin vínculo se fija a mano; al vincularla vuelve a mandar el requisito
    await page.evaluate(async () => { await window.__VCFG.vincular('mtow_g', ''); Store.motor.base.aeronave.mtow_g = Store.motor.state.aeronave.mtow_g = 5000; Store.emit(); });
    await page.click('#pestanas [data-tab="arbol"]'); await page.click('vista-arbol [data-sec="aero"]');
    await page.selectOption('[data-vinculo="mtow_g"]', 'req:UAV-L0-001');
    await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g === 12000);
    await page.waitForSelector('[data-aero="mtow_g"][disabled]');
    await cambiarRequisito(page, 'UAV-L0-001', 11, 'En revisión'); await cfg(page); await page.waitForTimeout(800);
    assert.equal(await mtow(), 12000, 'un cambio sin aprobar no cuenta');
    await cambiarRequisito(page, 'UAV-L0-001', 10, 'Aprobado'); await cfg(page);
    await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g === 10000);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Requisitos con otra cuenta de la demo, en el mismo navegador y sobre el mismo requisito. */
const requisito = async (page, id, cuenta) => {
  await page.ir(`modulos/requisitos/index.html?usuario=${encodeURIComponent(cuenta)}`, 800);
  await page.fill('#fq', id); await page.click(`#arbol >> text=${id}`); await page.waitForSelector('#vx-trazas');
};
const encolar = (page, id, g) => page.evaluate(([id, g]) => { Store.encolar({ id, titulo: 'Batería mayor', cambios: [{ accion: 'MOD', objetivo: 'AVI-FCS-01', atributo: 'masa_g', op: '+', valor: g }] }); Store.ir('var'); return Store.uid; }, [id, g]);
const estadoEco = (page, id) => page.evaluate(id => Store.cola.find(i => i.delta.id === id)?.estado, id);
const guardado = page => page.evaluate(() => DB.guardar('sesion', Store.sesion())).then(() => page.waitForTimeout(400));

test('una variación que no cabe se solicita al requisito: aprobada se aplica y rechazada vuelve con su motivo', async () => {
  const page = await pagina(E);
  try {
    await page.ir('inicio.html?elegir', 1500); await cfg(page);
    await page.evaluate(() => window.__VCFG.vincular('mtow_g', 'req:UAV-L0-001'));
    const mtow = await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g > 5000 && Store.motor.state.aeronave.mtow_g).then(h => h.jsonValue());
    for (const id of ['ECO-SI', 'ECO-NO']) {
      const uid = await encolar(page, id, id === 'ECO-NO' ? 2 * mtow : mtow); await page.click(`[data-accion="aplicar"][data-uid="${uid}"]`);
      await page.fill(`[data-foco="mr-${uid}"]`, 'Más autonomía ' + id); await page.click(`[data-accion="solicitar"][data-uid="${uid}"]`);
      await page.waitForFunction(id => Store.cola.find(i => i.delta.id === id).estado === 'EN_ESPERA', id);
    }
    await guardado(page);
    // el Técnico rechaza una y prepara la otra
    await requisito(page, 'UAV-L0-001', 'DEMO\\luis');
    const nota = id => page.locator('[data-solicitud]', { hasText: id });
    await nota('ECO-NO').locator('[data-rechazar]').click(); await page.fill('.modal textarea', 'El cliente no lo admite'); await page.click('.modal button:has-text("Rechazar")');
    await nota('ECO-NO').waitFor({ state: 'detached' });
    await nota('ECO-SI').locator('[data-preparar]').click();
    const kg = await page.inputValue('[data-c="swap.weight.asignado"]'); assert.ok(+kg * 1000 > mtow, kg);
    assert.equal(await page.evaluate(() => document.querySelector('#guardar').disabled), false);
    // guardar y aprobar son el camino de siempre; aquí se deja el requisito aprobado con ese valor
    await cambiarRequisito(page, 'UAV-L0-001', kg, 'Aprobado');
    await cfg(page); await page.waitForFunction(() => Store.cola.find(i => i.delta.id === 'ECO-SI')?.estado === 'PENDIENTE');
    assert.equal(await estadoEco(page, 'ECO-NO'), 'RECHAZADA_REQ' ); assert.match(await page.evaluate(() => Store.cola.find(i => i.delta.id === 'ECO-NO').motivoReq), /cliente no lo admite/);
    const uid = await page.evaluate(() => { Store.ir('var'); return Store.cola.find(i => i.delta.id === 'ECO-SI').uid; }); await page.click(`[data-accion="aplicar"][data-uid="${uid}"]`);
    assert.equal(await estadoEco(page, 'ECO-SI'), 'APLICADO');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('el ejemplo trae la masa máxima y el sistema enlazados, y una variación que hay que solicitar al requisito', async () => {
  const page = await pagina(E);
  try {
    await page.ir('inicio.html?elegir', 1500); await cfg(page); await page.waitForFunction(() => Store.motor.state.aeronave.mtow_g === 12000);
    const s = await page.evaluate(() => window.__VCFG.topes().sistemas.find(x => x.id === 'EPS-L1-001' || x.ref === 'req:EPS-L1-001' || JSON.stringify(x).includes('EPS-L1-001')));
    assert.ok(JSON.stringify(s).includes('ENE'), JSON.stringify(s));
    const uid = await page.evaluate(() => { Store.ir('var'); return Store.cola.find(i => i.delta.id === 'ECO-0146').uid; });
    await page.click(`[data-accion="aplicar"][data-uid="${uid}"]`); await page.waitForSelector(`[data-accion="solicitar"][data-uid="${uid}"]`);
    assert.match(await page.textContent('vista-variaciones, [data-tab-panel="var"], body'), /EPS-L1-001/);
    assert.notEqual(await estadoEco(page, 'ECO-0146'), 'APLICADO'); assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

/* Espera a que Configuración publique un resumen que cumpla la condición. */
const publicado = (page, cumple) => page.evaluate(async src => {
  const f = new Function('return ' + src)(), PR = await import('../../motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io);
  for (let i = 0; i < 100; i++) { const l = await io.leer(P + '/configuracion/resumen.json').catch(() => null); if (l && f(JSON.parse(l.texto))) return; await new Promise(r => setTimeout(r, 250)); }
  throw new Error('Configuración no ha publicado lo esperado');
}, String(cumple));

/* La demo se siembra en la pantalla inicial y acaba con la traza de Arquitectura: salir antes la dejaría a medias. */
const sembrado = async page => {
  await page.ir('inicio.html?elegir', 1500);
  await page.evaluate(async () => {
    const [PR, { leerEnlaces }] = await Promise.all([import('./motor/proyecto.js'), import('./motor/enlaces.js')]), io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io);
    for (let i = 0; i < 100; i++) { if ((await leerEnlaces(io, P)).some(e => String(e.de).startsWith('arq:') && e.a === 'req:EPS-L1-001')) return; await new Promise(r => setTimeout(r, 250)); }
    throw new Error('La demo de Arquitectura no ha terminado de crearse');
  });
};

test('el requisito y el ASR enseñan lo que da Configuración, y el requisito, la arquitectura que lo cubre', async () => {
  const page = await pagina(E);
  try {
    await sembrado(page); await cfg(page);
    await publicado(page, r => r.reparto?.some(x => x.codigo === 'ENE' && x.masa_g));
    await page.modulo('A');
    await page.evaluate(async () => {
      const PR = await import('../../motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = await PR.carpetaProyecto(io), DE = await import('./js/decisiones.js'), { leerRequisitos } = await import('./js/trazas.js'), { abrirModelo } = await import('./js/almacen.js');
      const A = await abrirModelo(io, P, { quien: () => 'DEMO\\ana', cliente: 'NAVEGADOR', sondeoMs: 3600000 }), requisito = (await leerRequisitos(io, P)).get('req:EPS-L1-001');
      await A.guardarDecision(DE.proponer(null, { requisito, driver: 'Rendimiento', motivo: 'Pesa mucho' }, 'DEMO\\ana')); A.parar();
    });
    await requisito(page, 'EPS-L1-001', 'DEMO\\ana');
    assert.match(await page.textContent('#c-swap'), /Masa: [\d,.]+ de 4,2 kg asignados a ENE/);
    await page.waitForSelector('#vx-trazas a[href*="arquitectura"]');
    await page.modulo('A'); await page.click('#btn-decisiones'); await page.click('#de-asr'); await page.click('.acuerdos table [data-decision="ASR-EPS-L1-001"], .acuerdos table tr:has-text("EPS-L1-001") [data-decision]');
    await page.waitForSelector('#de-presupuestos [data-asignado]'); const t = await page.textContent('#de-presupuestos');
    assert.match(t, /Masa ≤ 4,?\.?2 kg: se reparte en Configuración/); assert.match(t, /asignados a ENE/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('un equipo de Arquitectura se trae al árbol y el CCB cita el ADR que cambia la arquitectura', async () => {
  const page = await pagina(E);
  try {
    await sembrado(page); await cfg(page);
    await page.click('#pestanas [data-tab="arbol"]'); await page.waitForSelector('[data-accion="traer"]');
    await page.click('vista-arbol [data-codigo="AVI"]'); await page.click('[data-accion="traer"]');
    const ref = await page.inputValue('#tr-ref'), texto = await page.$eval('#tr-ref', s => s.selectedOptions[0].textContent); await page.click('[data-accion="traer-ok"]');
    await page.waitForSelector('[data-traer]', { state: 'detached' }); await page.waitForSelector('[data-trazas] a[href*="arquitectura"]');
    const e = await page.evaluate(() => { const e = Store.arbol.elementos[document.querySelector('vista-arbol').sel]; e.swap.masa_g = 1250; Arbol.guardar(); return { uid: e.uid, codigo: e.codigo, padre: Store.arbol.elementos[e.padre].codigo }; });
    assert.ok(texto.startsWith(e.codigo), texto); assert.equal(e.padre, 'AVI');
    await page.click('[data-accion="traer"]'); assert.equal(await page.locator(`#tr-ref option[value="${ref}"]`).count(), 0, 'no se vuelve a ofrecer'); await page.click('[data-accion="traer-no"]');
    const [borrado, practica] = await page.evaluate(async ([uid, ref]) => {
      const x = Store.arbol.elementos[uid], esta = () => window.__VCFG.recursosSinElemento()?.some(r => r.ref === ref); delete Store.arbol.elementos[uid]; const b = esta(); Store.arbol.elementos[uid] = x;
      Manual.s.practica = true; const p = [window.__VCFG.recursosSinElemento(), window.__VCFG.adrs()]; Manual.s.practica = false; return [b, p];
    }, [e.uid, ref]);
    assert.equal(borrado, true, 'si se borra del árbol, se puede volver a traer'); assert.deepEqual(practica, [null, null], 'en modo práctica no se tocan los datos del proyecto');
    // el CCB dispone citando un ADR
    await page.evaluate(() => { Store.aplicar(Store.cola.find(i => i.delta.id === 'ECO-0143')); Store.revertir(); Store.ir('resumen'); });
    await page.selectOption('[data-disp-arq]', 'si'); await page.selectOption('[data-disp-adr]', 'ADR-0002'); await page.fill('[data-disp-nota]', 'Acta 7');
    await page.click('[data-accion="disposicion"]'); await page.waitForFunction(() => !Store.motor.esc.bloqueado);
    await publicado(page, r => r.disposiciones?.some(d => d.adr === 'ADR-0002') && r.elementos.some(x => x.masa_g === 1250));
    await page.modulo('A');
    await page.evaluate(id => window.__arq.seleccionar(id), ref.slice(4)); await page.waitForSelector('#vx-trazas a[href*="configuracion"]');
    const t = await page.textContent('#vx-trazas'); assert.ok(t.includes(e.codigo) && /1\.?250 g/.test(t), t);
    await page.click('#btn-decisiones'); await page.click('#de-adr'); await page.click('.acuerdos table [data-decision="ADR-0002"]');
    assert.match(await page.textContent('#de-citas'), /revisión L0 · Acta 7/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});

test('«Nuevo proyecto» pregunta la notación de Arquitectura, no crea sin ella y la deja guardada', async () => {
  const page = await pagina(E);
  try {
    await page.ir('inicio.html?elegir', 1500); await page.click('#p-nuevo');
    await page.fill('#n-n', 'Proyecto UML'); await page.fill('#n-c', 'UML-1');
    const sel = '[data-modulo="arquitectura"][data-opcion="notacion"]';
    assert.deepEqual(await page.locator(sel + ' option').evaluateAll(o => o.map(x => x.value)), ['', 'uml', 'archimate']);
    await page.click('#n-ok');
    await page.waitForFunction(() => [...document.querySelectorAll('.err')].some(e => /Elige Notación de Arquitectura/i.test(e.textContent)));
    await page.selectOption(sel, 'archimate'); await page.click('#n-ok');
    await page.waitForFunction(() => Object.values(localStorage).some(v => /^demo\/uml-1$/i.test(v)));
    await page.ir('modulos/arquitectura/index.html', 1500);
    await page.waitForFunction(() => window.__arq?.almacen);
    assert.equal(await page.evaluate(async () => { const PR = await import('../../motor/proyecto.js'), { leerAjustes } = await import('./js/ajustes.js'), io = window.__arq.io; return (await leerAjustes(io, await PR.carpetaProyecto(io))).notacion; }), 'archimate');
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});
