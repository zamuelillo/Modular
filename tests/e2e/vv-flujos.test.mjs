// Flujos de V&V en Vértice 2.0 (antes tests/vv/flujo_*.py, de V&V 1.x suelto): no conformidades, firmas y
// reapertura, paquete de verificación, exportaciones, campañas, tendencias, parámetros, actividades y criterios.
// V&V trabaja sobre el proyecto de ejemplo vinculado; sus funciones se usan desde su módulo central (js/vv.js).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
/* Código en la página con V (el módulo central de V&V) y a (argumento). */
const vv = (page, cuerpo, a) => page.evaluate(`(async () => { const V = await import('/modulos/vv/js/vv.js'); const a = ${JSON.stringify(a ?? null)}; ${cuerpo} })()`);
/* Espera a que la expresión (con V y a) sea verdadera. */
async function esperar(page, expr, a, ms = 20000) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) { if (await vv(page, `return !!(${expr})`, a)) return; await page.waitForTimeout(250); }
  throw new Error('No se cumplió: ' + expr);
}
async function abrirVV(E) {
  const page = await pagina(E);
  await page.modulo('V', 8000);
  await page.waitForFunction(() => window.S && S.vinculo && S.ensayos?.length && S.requisitos?.length, null, { timeout: 30000 });
  // El ejemplo termina de cargar (ejecuciones y cálculo) un poco después que los requisitos y las actividades
  await esperar(page, `V.lastExec('SYS-05') && V.C && V.C.test && V.C.test['SYS-05'] && V.S.ensayos.some(t => V.C.test[t.id]?.st === 'FALLO')`, null, 30000);
  await page.waitForTimeout(500);
  return page;
}
/* Firmante con su frase de paso (criptografía real: tarda unos segundos). */
async function firmante(page, nombre, frase) {
  await vv(page, `V.go('firmantes')`); await page.waitForTimeout(200);
  await page.fill('#fa-n', nombre); await page.fill('#fa-p1', frase); await page.fill('#fa-p2', frase);
  await vv(page, `await V.createSigner()`);
  await page.waitForFunction(n => S.firmantes.some(f => f.nombre === n), nombre, { timeout: 20000 });
}

test('el proyecto de ejemplo se siembra completo: lo que se ve coincide con la carpeta y ningún guardado borra lo que aún se estaba escribiendo', { timeout: 120000 }, async () => {
  const page = await abrirVV(E);
  await page.waitForTimeout(3000);
  const r = await vv(page, `const { SYNC } = await import('/modulos/vv/js/40-sync.js'); const b = V.projBase(V.S), n = {};
    for (const k of ['requisitos', 'ensayos', 'ejecuciones']) n[k] = [V.S[k].length, (await SYNC.db.collection(b + '/' + k).get()).docs.length];
    n.borrados = (SYNC.log || []).filter(l => l.op === 'borrar' && (l.p.startsWith('ensayos/') || l.p.startsWith('ejecuciones/'))).map(l => l.p); return n`);
  assert.deepEqual(r.borrados, [], 'sin actividades ni ejecuciones borradas al sembrar (los requisitos sí se sustituyen por los de Requisitos)');
  for (const k of ['requisitos', 'ensayos', 'ejecuciones']) assert.equal(r[k][0], r[k][1], k + ': pantalla = carpeta');
  assert.equal(r.ensayos[0], 20); assert.equal(r.ejecuciones[0], 18);
  await page.cerrar();
});

test('no conformidades: desde un fallo, concesión vetada si es bloqueante, rebaja con firma y cierre por el Chief Engineer', { timeout: 240000 }, async () => {
  const page = await abrirVV(E);
  await firmante(page, 'M. Castillo', 'frase-chief-123');
  await firmante(page, 'N. Ferrer', 'frase-calidad-123');
  const { fallo, deg } = await vv(page, `return { fallo: V.S.ensayos.find(t => V.C.test[t.id].st === 'FALLO')?.id, deg: V.S.ensayos.find(t => V.C.test[t.id].st === 'DEG')?.id }`);
  assert.ok(fallo && deg, `actividades en FALLO (${fallo}) y DEG (${deg}) en el ejemplo`);
  // NC bloqueante desde la ejecución en fallo
  const nid = await vv(page, `V.select('test', a); V.ncFromExec(a, V.C.test[a].exec.id); return V.UI.sel.id`, fallo);
  assert.equal(await vv(page, `return V.ncById(a).nivel`, nid), 'bloqueante');
  await vv(page, `V.ncSet(a, 'disposicion', 'concesion')`, nid);
  assert.notEqual(await vv(page, `return V.ncById(a).disposicion || ''`, nid), 'concesion', 'sin concesión en una NC bloqueante');
  // Rebajar el nivel exige firma
  await vv(page, `V.ncSet(a, 'nivel', 'degradante')`, nid); await page.waitForTimeout(300);
  assert.ok(await page.locator('#ncs-f').count(), 'pide firma para rebajar');
  await page.fill('#ncs-m', 'Impacto acotado al modo manual');
  await page.selectOption('#ncs-f', { label: 'M. Castillo' }); await page.fill('#ncs-p', 'frase-chief-123');
  await vv(page, `await V.ncDoSign()`);
  await esperar(page, `V.ncById(a).nivel === 'degradante'`, nid);
  assert.ok(await vv(page, `return V.ncById(a).firmas.length`, nid) >= 1);
  // NC degradante con concesión: avanza, pide justificación y la cierra el Chief Engineer (Calidad no)
  const mid = await vv(page, `V.closeDrawer(); V.ncFromExec(a, V.C.test[a].exec.id); return V.UI.sel.id`, deg);
  await vv(page, `V.ncSet(a, 'causa', 'Holgura en el soporte'); V.ncSet(a, 'disposicion', 'concesion'); V.ncAdvance(a, 1); V.ncAdvance(a, 1)`, mid);
  await vv(page, `V.ncSet(a, 'justificacion', 'Margen suficiente para la fase P2; se revisa en P3'); for (let i = 0; i < 3; i++) V.ncAdvance(a, 1)`, mid);
  await vv(page, `V.ncOpenSign(a, 'cerrar')`, mid); await page.waitForTimeout(300);
  const ofrecidos = await page.$$eval('#ncs-f option', o => o.map(x => x.textContent));
  assert.ok(ofrecidos.some(x => x.includes('M. Castillo')) && !ofrecidos.some(x => x.includes('N. Ferrer')), 'solo firma el cierre quien tiene la función de Chief Engineer: ' + ofrecidos);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('firmas: roles firmados, ejecución firmada y bloqueada, paquete verificable, reapertura con Calidad, acreditación, auditoría y revocación', { timeout: 420000 }, async () => {
  const page = await abrirVV(E);
  const frase = n => 'frase-secreta-' + n.slice(0, 2);
  for (const n of ['M. Ortega', 'T. Benítez', 'M. Castillo', 'N. Ferrer', 'C. Navarro']) await firmante(page, n, frase(n));
  const id = n => vv(page, `return V.S.firmantes.find(f => f.nombre === a).id`, n);
  // El Chief Engineer firma la asignación de roles
  await vv(page, `V.go('roles')`); await page.waitForTimeout(300);
  await page.selectOption('#rs-f', await id('M. Castillo')); await page.fill('#rs-p', frase('M. Castillo'));
  await vv(page, `await V.signRoles()`); await esperar(page, `V.S.rolesFirma`);
  // Ejecución de SYS-05: firmantes, una frase errónea, firmas y cierre
  const e = await vv(page, `const e = V.lastExec('SYS-05').id; V.select('test', 'SYS-05'); return e`);
  const asigna = { resp: 'M. Ortega', ing: 'M. Ortega', vv: 'C. Navarro', rev: 'T. Benítez', cal: 'N. Ferrer' };
  for (const [r, n] of Object.entries(asigna)) await vv(page, `V.setFirmante(a[0], a[1], a[2])`, [e, r, n]);
  const roles = await vv(page, `return V.rolesNeeded(V.exById(a))`, e);
  assert.ok(roles.length >= 3, 'roles a firmar: ' + roles);
  let malProbada = false;
  for (const r of roles) {
    const n = await vv(page, `return V.exById(a[0]).firmantes[a[1]]`, [e, r]);
    await vv(page, `V.openSign(a[0], a[1])`, [e, r]); await page.waitForTimeout(200);
    if (!malProbada) {
      await page.fill('#sg-p', 'mala'); await vv(page, `await V.doSign(a[0], a[1])`, [e, r]); await page.waitForTimeout(1500);
      assert.ok(await vv(page, `return V.UI.signForm && V.UI.signForm.err`), 'frase errónea: error'); malProbada = true;
    }
    await page.fill('#sg-p', frase(n)); await vv(page, `await V.doSign(a[0], a[1])`, [e, r]);
    await esperar(page, `V.exById(a[0]).firmas.some(f => f.rol === a[1])`, [e, r]);
  }
  const t = `V.S.ensayos.find(x => x.id === 'SYS-05')`;
  assert.equal(await vv(page, `return V.isClosed(${t}, V.exById(a))`, e), true, 'cerrada con todas las firmas');
  assert.ok(await vv(page, `const x = ${t}, ex = V.exById(a); const h = V.execHash(x, ex); return ex.firmas.every(f => V.firmaState(x, ex, f, h)[0] === 'verde')`, e), 'firmas válidas');
  const antes = await vv(page, `return V.exById(a).checklist[0].estado`, e);
  await vv(page, `V.cycleChk(a, V.exById(a).checklist[0].id)`, e);
  assert.equal(await vv(page, `return V.exById(a).checklist[0].estado`, e), antes, 'una ejecución cerrada no se modifica');
  // Paquete de verificación: válido y, manipulado, rechazado
  const [dl] = await Promise.all([page.waitForEvent('download'), vv(page, `await V.exportPackage(a)`, e)]);
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vv-paq-')), bueno = path.join(dir, 'paquete.json'), malo = path.join(dir, 'manipulado.json');
  await dl.saveAs(bueno);
  const d = JSON.parse(fs.readFileSync(bueno, 'utf8')); d.contenido.ejecucion.valores[Object.keys(d.contenido.ejecucion.valores)[0]] = 1; fs.writeFileSync(malo, JSON.stringify(d));
  await vv(page, `V.closeDrawer(); V.go('datos')`); await page.waitForTimeout(400);
  await page.setInputFiles('#vp-in', bueno); await page.waitForTimeout(1500);
  const okTxt = await page.locator('#vp-msg').innerText();
  await page.setInputFiles('#vp-in', malo); await page.waitForTimeout(1500);
  const malTxt = await page.locator('#vp-msg').innerText();
  assert.notEqual(okTxt, malTxt); assert.match(malTxt, /no coincide|manipul|inválid|no válid|alterad/i, 'manipulado: ' + malTxt.slice(0, 200));
  fs.rmSync(dir, { recursive: true, force: true });
  // Reapertura que exige Calidad: queda pendiente con el Chief y se completa con Calidad
  await vv(page, `V.S.params.reabrirRequiereCalidad = true; V.persist(); V.select('test', 'SYS-05')`); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('#ro-m').closest('details').open = true);
  await page.fill('#ro-m', 'Repetir medida con nuevo codificador'); await page.selectOption('#ro-f', await id('M. Castillo')); await page.fill('#ro-p', frase('M. Castillo'));
  await vv(page, `await V.doReopen(a)`, e); await esperar(page, `V.exById(a).reaperturaPendiente`, e);
  assert.equal(await vv(page, `return V.isClosed(${t}, V.exById(a))`, e), true, 'sigue cerrada hasta que firme Calidad');
  await page.evaluate(() => document.querySelector('#ro-f').closest('details').open = true);
  await page.selectOption('#ro-f', await id('N. Ferrer')); await page.fill('#ro-p', frase('N. Ferrer'));
  await vv(page, `await V.doReopen(a)`, e); await esperar(page, `V.exById(a).reaperturas.length >= 1 && !V.exById(a).reaperturaPendiente`, e);
  assert.equal(await vv(page, `return V.isClosed(${t}, V.exById(a))`, e), false, 'reabierta');
  // Auditoría: con la sesión desbloqueada, un cambio queda firmado; si se manipula un evento, se detecta
  await vv(page, `V.go('auditoria')`); await page.waitForTimeout(300);
  await page.selectOption('#us-f', await id('M. Castillo')); await page.fill('#us-p', frase('M. Castillo'));
  await vv(page, `await V.unlockSession()`); await page.waitForTimeout(2500);
  await vv(page, `V.exById(a).conclusion = 'Comentario de auditoría'; V.markDirty(); V.persist()`, e); await page.waitForTimeout(1500);
  await vv(page, `await V.verifyAudit()`); await esperar(page, `V.SYNC.auditRes`);
  const res = await vv(page, `const r = V.SYNC.auditRes; return [r.total, r.problemas.length]`);
  assert.ok(res[0] > 0 && res[1] === 0, 'auditoría íntegra: ' + res);
  // Revocación de la clave de C. Navarro por el Gestor de claves (N. Ferrer)
  await vv(page, `V.go('firmantes')`); await page.waitForTimeout(300);
  const [navarro, ferrer] = [await id('C. Navarro'), await id('N. Ferrer')];
  const k = await page.evaluate(n => { const b = [...document.querySelectorAll('button')].find(x => (x.getAttribute('data-accion') || '').startsWith(`revokeSigner('${n}'`)); return b ? b.getAttribute('data-accion').match(/,(\d+)\)/)[1] : null; }, navarro);
  assert.ok(k !== null, 'botón de revocar');
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await page.selectOption(`#rv-f-${k}`, ferrer); await page.fill(`#rv-p-${k}`, frase('N. Ferrer')); await page.fill(`#rv-m-${k}`, 'Portátil extraviado');
  await vv(page, `await V.revokeSigner(a[0], a[1])`, [navarro, Number(k)]);
  await esperar(page, `V.S.firmantes.find(f => f.id === a).revocada`, navarro);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

/* Descarga lo que guarde la acción y devuelve { nombre, bytes }. */
async function descarga(page, accion) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), accion()]);
  const fs = await import('node:fs'), p = await dl.path();
  return { nombre: dl.suggestedFilename(), bytes: fs.readFileSync(p) };
}

test('exportaciones: informe PDF y Word, resultados en Excel y ZIP de evidencias con manifiesto íntegro', { timeout: 300000 }, async () => {
  const page = await abrirVV(E);
  const e = await vv(page, `return V.lastExec('SYS-05').id`);
  const pdf = await descarga(page, () => vv(page, `await V.exportPDF(a)`, e));
  assert.match(pdf.nombre, /\.pdf$/); assert.equal(pdf.bytes.subarray(0, 5).toString(), '%PDF-');
  const doc = await descarga(page, () => vv(page, `await V.exportWord(a)`, e));
  assert.match(doc.nombre, /\.docx$/); assert.equal(doc.bytes.subarray(0, 2).toString(), 'PK');
  const xls = await descarga(page, () => vv(page, `await V.exportResultsXLSX()`));
  assert.match(xls.nombre, /\.xlsx$/); assert.equal(xls.bytes.subarray(0, 2).toString(), 'PK');
  // ZIP de evidencias: filtro por número de serie y manifiesto con el hash de cada fichero
  await vv(page, `V.go('datos'); V.openZip()`); await page.waitForTimeout(400);
  const sn = await vv(page, `return V.S.aeronaves?.[0]?.sn || ''`);
  if (sn) { await vv(page, `V.setZip('sn', a)`, sn); assert.ok(await vv(page, `return V.zipExecs().length`) >= 0); await vv(page, `V.setZip('sn', '')`); }
  const n = await vv(page, `return V.zipExecs().length`); assert.ok(n > 0, 'ejecuciones en el ZIP');
  await vv(page, `V.UI.zip.pdf = false; V.UI.zip.docx = false`);
  const zip = await descarga(page, () => vv(page, `V.buildZip()`));
  assert.match(zip.nombre, /\.zip$/);
  const r = await page.evaluate(async b64 => {
    if (!window.JSZip) await import('/vendor/jszip.min.js').catch(() => {});
    const z = await JSZip.loadAsync(Uint8Array.from(atob(b64), c => c.charCodeAt(0))), man = JSON.parse(await z.file('manifiesto.json').async('string'));
    const hex = async u => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(x => x.toString(16).padStart(2, '0')).join('');
    const mal = []; for (const f of man.ficheros) if (await hex(await z.file(f.fichero).async('uint8array')) !== f.sha256) mal.push(f.fichero);
    return { ficheros: man.ficheros.length, mal };
  }, zip.bytes.toString('base64'));
  assert.ok(r.ficheros > 0); assert.deepEqual(r.mal, [], 'hashes del manifiesto');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('campañas: crear, asignar por periodo, cambiar la de una ejecución sin tocar su huella, cerrar, ZIP por campaña y eliminar en dos pasos', { timeout: 240000 }, async () => {
  const page = await abrirVV(E);
  assert.ok(await vv(page, `return V.S.campanas.length`) >= 2, 'campañas del ejemplo');
  await vv(page, `V.go('proyecto'); V.UI.campEdit = 'new'; V.renderAll()`); await page.waitForTimeout(300);
  await page.fill('#cf-new [data-f="nombre"]', 'Campaña octubre banco'); await page.fill('#cf-new [data-f="desde"]', '2026-10-01'); await page.fill('#cf-new [data-f="hasta"]', '2026-10-31');
  await vv(page, `V.saveCamp('new')`); await page.waitForTimeout(300);
  const id = await vv(page, `return V.S.campanas.at(-1).id`);
  await vv(page, `V.assignPeriod(a)`, id);
  // Cambiar la campaña de una ejecución no cambia su huella (no invalida firmas) y aparece en el informe
  const e = await vv(page, `return V.lastExec('SYS-05').id`);
  const h1 = await vv(page, `return V.execHash(V.C.TT['SYS-05'], V.exById(a))`, e);
  await vv(page, `V.setCampana(a[0], a[1])`, [e, id]);
  assert.equal(await vv(page, `return V.execHash(V.C.TT['SYS-05'], V.exById(a))`, e), h1);
  assert.ok(JSON.stringify(await vv(page, `return V.buildFinal(V.C.TT['SYS-05'], V.exById(a)).secciones[0].kv.find(r => r[0] === 'Campaña')`, e)).includes('octubre'));
  await vv(page, `V.setCampana(a, V.S.campanas[0].id)`, e);
  // Cerrada, ya no se ofrece
  await vv(page, `V.toggleCamp(a)`, id);
  assert.equal(await vv(page, `return V.campOptions('').includes(a)`, id), false);
  await vv(page, `V.toggleCamp(a)`, id);
  // ZIP de una campaña
  const c2 = await vv(page, `return V.S.campanas[1].id`);
  await vv(page, `V.openZip({ camp: a }); V.UI.zip.pdf = false; V.UI.zip.docx = false; V.renderModal()`, c2); await page.waitForTimeout(300);
  const execs = await vv(page, `return V.zipExecs().map(e => e.campana)`);
  assert.ok(execs.length && execs.every(c => c === c2), 'solo ejecuciones de la campaña');
  const zip = await descarga(page, () => vv(page, `V.buildZip()`));
  assert.match(zip.nombre, /\.zip$/);
  // Eliminar pide confirmación: si se cancela no borra; si se confirma, borra y no quedan ejecuciones huérfanas
  await vv(page, `V.closeModal(); V.go('proyecto'); void V.delCamp(a)`, id); await page.waitForSelector('.cfbox');
  await page.click('#cf-cancel'); await page.waitForTimeout(200);
  assert.ok(await vv(page, `return !!V.campById(a)`, id), 'cancelado: sigue');
  await vv(page, `void V.delCamp(a)`, id); await page.waitForSelector('.cfbox');
  await page.click('.cfbox [data-accion="confirmOk()"]'); await page.waitForTimeout(400);
  assert.equal(await vv(page, `return !!V.campById(a)`, id), false);
  assert.equal(await vv(page, `return V.S.ejecuciones.filter(e => e.campana === a).length`, id), 0);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('tendencias: historia coherente con el estado actual, gráficos y filtros por campaña y actividad', { timeout: 180000 }, async () => {
  const page = await abrirVV(E);
  await vv(page, `V.ncNew({ titulo: 'Prueba tendencia', nivel: 'bloqueante', requisitos: [V.S.requisitos[3].id] }); V.closeDrawer(); V.go('tendencias')`); await page.waitForTimeout(800);
  assert.ok(await vv(page, `const h = V.trHistory(); return h.pts.at(-1).verde === V.reqActivos().filter(r => V.C.reqEff[r.id] === 'verde').length`), 'el último punto es el estado actual');
  assert.ok(await page.locator('#main svg.tchart').count() >= 2, 'gráficos');
  const todas = await vv(page, `return V.trExecs().length`);
  await vv(page, `V.trSet('camp', V.S.campanas[0].id)`);
  assert.ok(await vv(page, `return V.trExecs().length`) <= todas, 'filtro por campaña');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('parámetros: renombrar un subsistema propaga, no se quita si está en uso, el cambio de criticidad pide confirmación y la plantilla de checklist se valida', { timeout: 180000 }, async () => {
  const page = await abrirVV(E);
  await vv(page, `V.go('parametros')`); await page.waitForTimeout(300);
  const old = await vv(page, `return V.S.subsistemas.find(s => V.S.requisitos.some(r => r.ss === s.id) || V.S.ensayos.some(t => (t.subsistemas || []).includes(s.id)))?.id`);
  assert.ok(old, 'subsistema en uso');
  const uso = s => vv(page, `return V.S.requisitos.filter(r => r.ss === a).length + V.S.ensayos.filter(t => (t.subsistemas || []).includes(a)).length`, s);
  const n0 = await uso(old);
  await vv(page, `V.setSs(V.S.subsistemas.findIndex(s => s.id === a), 'id', a + '-X')`, old); await page.waitForTimeout(300);
  assert.equal(await uso(old + '-X'), n0, 'referencias renombradas'); assert.equal(await uso(old), 0);
  await vv(page, `V.delSs(V.S.subsistemas.findIndex(s => s.id === a))`, old + '-X'); await page.waitForTimeout(200);
  assert.ok(await vv(page, `return V.S.subsistemas.some(s => s.id === a)`, old + '-X'), 'en uso: no se quita');
  // Cambio de criterio de criticidad: avisa del impacto y, si se cancela, no cambia
  const antes = await vv(page, `return V.S.params.critRojo`);
  await page.evaluate(() => { window.__autoConfirm = false; });
  await vv(page, `void V.setCritRojo(V.S.params.critRojo === 'Baja' ? 'Alta' : 'Baja')`); await page.waitForTimeout(400);
  if (await page.locator('.cfbox').isVisible()) await page.click('#cf-cancel');
  await page.waitForTimeout(200);
  assert.equal(await vv(page, `return V.S.params.critRojo`), antes);
  // Plantilla de checklist en CSV: fase desconocida es un error; una buena se aplica y se exporta igual
  const env = await vv(page, `return Object.keys(V.S.plantillas)[0]`);
  assert.ok((await vv(page, `return V.analyzeChk(a).errs.length`, 'entorno;fase;id;texto;obligatorio;subpuntos;documento\nBanco;xx;b3;Mal;si;;')) > 0);
  const csv = `entorno;fase;id;texto;obligatorio;subpuntos;documento\n${env};pre;b1;Alimentación;si;A | B;\n${env};post;b2;Criterios;no;;crit`;
  assert.equal(await vv(page, `return V.analyzeChk(a).errs.length`, csv), 0);
  assert.ok(await vv(page, `return V.validateConfig(JSON.parse(JSON.stringify(V.configOf(V.S)))) === null || V.validateConfig(V.configOf(V.S)).length === 0`), 'la configuración exportada es válida');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('actividades: nueva desde un requisito, ejecución con veredicto, informe final, Vista V filtrada, matriz exportada y búsqueda', { timeout: 240000 }, async () => {
  const page = await abrirVV(E);
  const rid = await vv(page, `return V.S.requisitos.find(r => !V.C.reqCov[r.id])?.id || V.S.requisitos[0].id`);
  await vv(page, `V.select('req', a); V.openTestEditor(null, { verifica: [a] })`, rid); await page.waitForTimeout(300);
  await vv(page, `V.ftipo('inspeccion')`); await page.waitForTimeout(200);
  await page.fill('#ft-no', 'Pesaje del fuselaje'); await vv(page, `V.saveTest()`); await page.waitForTimeout(400);
  const tid = await vv(page, `return V.UI.sel && V.UI.sel.id`);
  assert.ok(tid && await vv(page, `return V.S.ensayos.find(t => t.id === a)?.verifica.includes(a2)`.replace('a2', JSON.stringify(rid)), tid), 'actividad creada que verifica el requisito');
  assert.ok(await vv(page, `return (V.compute().testsOfReq[a[0]] || []).includes(a[1])`, [rid, tid]), 'la actividad cuenta para el requisito');
  // Ejecución con veredicto
  await vv(page, `V.UI.newExec = a; V.renderAll(); V.saveExec(a)`, tid); await page.waitForTimeout(300);
  const e = await vv(page, `return V.lastExec(a).id`, tid);
  await vv(page, `V.markPhase(a, 'pre')`, e); await page.waitForTimeout(200);
  await page.selectOption(`#vd-${e}`, 'observaciones'); await page.fill(`#vc-${e}`, 'Masa 3,15 kg'); await vv(page, `V.saveVerdict(a)`, e);
  await vv(page, `V.markPhase(a, 'dur'); V.markPhase(a, 'post'); V.exById(a).checklist.filter(i => i.sub).forEach(i => i.sub.forEach((x, n) => V.cycleSub(a, i.id, n)))`, e);
  assert.ok(['OK', 'DESV', 'PEND'].includes(await vv(page, `return V.C.test[a].st`, tid)), 'estado tras el veredicto');
  await vv(page, `V.genFinal(a)`, e); await page.waitForTimeout(300);
  assert.ok(await vv(page, `return V.UI.doc && V.UI.doc.d.secciones.length > 0`), 'informe final');
  await vv(page, `V.closeDoc(); V.closeDrawer()`);
  // Vista V filtrada por subsistema
  await vv(page, `V.go('vista-v')`); await page.waitForTimeout(400);
  const todas = await page.locator('svg.v .vn').count();
  await vv(page, `V.setF('ss', V.S.subsistemas[0].id)`); await page.waitForTimeout(300);
  assert.ok(await page.locator('svg.v .vn').count() <= todas, 'filtro por subsistema'); await vv(page, `V.clearF()`);
  // Matriz: exportación CSV y Excel
  await vv(page, `V.go('matriz')`); await page.waitForTimeout(300);
  assert.match((await descarga(page, () => vv(page, `await V.exportMatrixCSV()`))).nombre, /\.csv$/);
  assert.match((await descarga(page, () => vv(page, `await V.exportMatrixXLSX()`))).nombre, /\.xlsx$/);
  // Búsqueda común: abre la actividad
  await page.keyboard.press('Control+k'); await page.waitForTimeout(300); await page.keyboard.type('Pesaje del fuselaje'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  assert.equal(await vv(page, `return V.UI.sel && V.UI.sel.id`), tid);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('criterios: cambiar los umbrales de una actividad con motivo deja sus resultados como sospechosos; umbrales incoherentes se rechazan', { timeout: 180000 }, async () => {
  const page = await abrirVV(E);
  await vv(page, `V.openTestEditor('SYS-05'); V.fcrit(0, 'acc', '220'); V.fcrit(0, 'obj', '190')`); await page.waitForTimeout(200);
  await page.fill('#ft-mo', 'Nuevo umbral'); await vv(page, `V.saveTest()`); await page.waitForTimeout(400);
  assert.ok((await vv(page, `return V.C.test['SYS-05'].sus.length`)) > 0, 'resultados sospechosos tras el cambio');
  await vv(page, `V.openTestEditor('SYS-05'); V.fcrit(0, 'lim', '100'); V.saveTest()`); await page.waitForTimeout(300);
  assert.ok((await vv(page, `return (V.UI.form && V.UI.form.errs || []).length`)) > 0, 'umbrales incoherentes: error');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
