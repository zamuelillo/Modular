// Roles: el proyecto gobierna. Lo que se asigna en el registro decide quién edita en cada módulo; sin el rol
// adecuado se ve todo en solo lectura y no se escribe nada en la carpeta.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('Calificación: edita el Técnico; el Revisor y quien no tiene rol, solo lectura (sin escribir en la carpeta)', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C');                                       // Ana (superusuaria): prepara el programa de ejemplo
  const estado = () => page.evaluate(() => ({ escribe: Store.puedeEscribir(), banner: document.getElementById('banner').innerText, roles: Store.roles }));
  assert.equal((await estado()).escribe, true);
  for (const [u, escribe, texto] of [['DEMO\\luis', true, ''], ['DEMO\\nferrer', false, 'Revisor'], ['DEMO\\marta', false, 'no tienes rol']]) {
    await page.ir('modulos/calificacion/index.html?usuario=' + encodeURIComponent(u), 5000);
    const r = await estado();
    assert.equal(r.escribe, escribe, `${u}: ${JSON.stringify(r)}`);
    if (texto) assert.ok(r.banner.includes('Solo lectura') && r.banner.includes(texto), `${u}: ${r.banner}`);
  }
  // Marta intenta guardar: el fichero del programa no cambia
  const ruta = await page.evaluate(() => Store.dir + '/programas/' + S.progId + '.json');
  const leer = () => page.evaluate(async r => (await Store.io.leer(r)).texto, ruta), antes = await leer();
  await page.evaluate(async () => { const p = prog(); p.nombre += ' (cambio)'; await saveProg(p); }); await page.waitForTimeout(600);
  assert.equal(await leer(), antes);
  await page.cerrar();
});

test('Planificación: el Revisor no puede editar ni añadir trazas; Requisitos refleja los roles del registro', { timeout: 240000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P');
  await page.ir('modulos/planificacion/index.html?ir=plan:TAC-AIR&usuario=' + encodeURIComponent('DEMO\\mcastillo'), 7000);
  assert.equal(await page.isDisabled('#mode-btn'), true, 'Editar deshabilitado');
  assert.equal(await page.locator('#vx-trazas [data-trz-anadir]').count(), 0, 'sin «Añadir traza»');
  assert.ok((await page.locator('#vx-who').innerText()).includes('Revisor'));
  // Cambio de rol en el registro: Requisitos lo aplica
  await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, [ana, , , castillo] = PR.DEMO_USUARIOS;
    await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: PR.usuarioDe(R, castillo.cuenta).clave, req: ['autor'] })); });
  await page.ir('modulos/requisitos/index.html?usuario=' + encodeURIComponent('DEMO\\mcastillo'), 6000);
  assert.deepEqual(await page.evaluate(() => window.__C.roles()), ['autor']);
  await page.cerrar();
});

test('Acceso por módulo: sin rol ni solo lectura, el módulo no aparece ni se abre por enlace; usuarios por CSV', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\marta'), 2500);
  const visibles = () => page.$$eval('#perfiles .perfil', bs => bs.filter(b => b.getBoundingClientRect().height > 0).map(b => b.dataset.p));   // que de verdad no se vean, no solo el atributo
  assert.deepEqual(await visibles(), ['requisitos', 'vv', 'planificacion', 'calificacion', 'roadmap', 'cuadro'], 'en la demo, Marta tiene solo lectura en todo');
  // Le quitan la solo lectura de Calificación
  await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, [ana] = PR.DEMO_USUARIOS;
    await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: PR.usuarioDe(R, 'DEMO\\marta').clave, lectura: ['requisitos', 'vv', 'planificacion', 'roadmap'] })); });
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\marta'), 2500);
  assert.deepEqual(await visibles(), ['requisitos', 'vv', 'planificacion', 'roadmap']);
  await page.keyboard.press('c'); await page.waitForTimeout(800);
  assert.match(page.url(), /inicio\.html/, 'la tecla C no entra');
  // Por enlace directo: vuelve a la pantalla inicial con el aviso
  await page.goto(E.base + 'modulos/calificacion/index.html?usuario=' + encodeURIComponent('DEMO\\marta'));
  await page.waitForURL(/sinacceso=calificacion/, { timeout: 15000 }); await page.waitForTimeout(1500);
  assert.match(await page.locator('#sin-modulos').innerText(), /No tienes acceso a Calificación/);
  // Ana (superusuaria) carga un usuario por CSV desde «Usuarios y roles»
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\ana'), 2500);
  await page.click('button.ajb[data-ajuste=usuarios]'); await page.waitForSelector('#csv-imp');
  await page.click('#csv-imp');
  const cab = await page.evaluate(async () => (await import('/motor/proyecto.js')).columnasCsvUsuarios().join(';'));
  await page.fill('#c-t', `${cab}\nDEMO\\pablo;Pablo Ortiz;;Técnico;lectura;;;`);
  await page.click('#c-rev');
  assert.match(await page.locator('#c-res').innerText(), /1 altas/);
  await page.click('#c-ok'); await page.waitForTimeout(1500);
  assert.ok((await page.locator('table.t').first().innerText()).includes('Pablo Ortiz'));
  // (en la demostración solo se entra con los usuarios de ejemplo: se comprueba en el registro)
  const vis = await page.evaluate(async () => { const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    return PR.modulosVisibles(await PR.leerRegistro(io, PR.CARPETA_DEMO), 'DEMO\\pablo').map(m => m.id); });
  assert.deepEqual(vis, ['requisitos', 'vv']);
  await page.cerrar();
});

test('Usuarios: un indicador por módulo, detalle plegado, filtro por acceso y módulos plegables en la ficha', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 2500);
  await page.click('button.ajb[data-ajuste=usuarios]'); await page.waitForTimeout(400);
  const nMods = await page.locator('#perfiles .perfil').count();
  // Columnas fijas (persona, módulos, estado y acción), sea cual sea el número de módulos; un indicador por módulo y persona
  assert.equal(await page.locator('table.usu thead th').count(), 4);
  const filas = await page.locator('tr.fila-u').count();
  assert.equal(await page.locator('tr.fila-u .mi').count(), filas * nMods);
  // Pulsar una persona despliega sus roles por módulo; volver a pulsar la pliega
  await page.locator('tr.fila-u').nth(1).click(); await page.waitForTimeout(200);
  assert.equal(await page.locator('tr.fila-det .det-m').count(), nMods);
  await page.locator('tr.fila-u').nth(1).click(); await page.waitForTimeout(200);
  assert.equal(await page.locator('tr.fila-det').count(), 0);
  // Filtro: con rol en Calificación
  await page.selectOption('#fm', 'calificacion'); await page.waitForTimeout(200);
  const con = await page.locator('tr.fila-u').count();
  assert.ok(con > 0 && con < filas, `filtradas ${con} de ${filas}`);
  assert.equal(await page.locator('tr.fila-u').evaluateAll(fs => fs.every(f => [...f.querySelectorAll('.mi')].some(m => m.dataset.st === 'rol' && /Calificación/.test(m.title)))), true);
  await page.selectOption('#fm', ''); await page.waitForTimeout(200);
  // Ficha: un bloque plegable por módulo; abiertos solo los que tienen roles o funciones
  const k = await page.locator('tr.fila-u').evaluateAll(fs => fs.findIndex(f => { const st = [...f.querySelectorAll('.mi')].map(m => m.dataset.st); return st.includes('rol') && st.some(x => x !== 'rol'); }));
  await page.locator('tr.fila-u').nth(k).locator('[data-ed]').click(); await page.waitForTimeout(300);
  assert.equal(await page.locator('.modal details.mod-ed').count(), nMods);
  const abiertos = await page.locator('.modal details.mod-ed[open]').count();
  assert.ok(abiertos >= 1 && abiertos < nMods, 'abiertos: ' + abiertos);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('Perfil profesional: se escribe en «Usuarios y roles» y Planificación lo usa en su equipo', { timeout: 180000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 6000);                                 // crea la PBS del proyecto
  await page.ir('inicio.html?elegir', 2500);
  await page.click('button.ajb[data-ajuste=usuarios]'); await page.waitForTimeout(400);
  await page.locator('tr.fila-u', { hasText: 'Luis Gómez' }).locator('[data-ed]').click(); await page.waitForTimeout(300);
  const campo = page.locator('.modal [data-mt=planificacion]');
  assert.equal(await campo.count(), 1);
  await campo.evaluate(i => i.closest('details').open = true);
  await campo.fill('Ingeniero de sistemas');
  await page.click('.modal #e-ok'); await page.waitForTimeout(800);
  await page.modulo('P', 6000);
  const rol = await page.evaluate(() => (cur().team || []).find(m => m.name === 'Luis Gómez')?.role);
  assert.equal(rol, 'Ingeniero de sistemas');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
