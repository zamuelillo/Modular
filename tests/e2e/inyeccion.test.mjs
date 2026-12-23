// Seguridad: lo que llega de la carpeta compartida (nombres, títulos, textos, mensajes, trazas) nunca se interpreta
// como HTML. Se escriben cargas de inyección en esos campos, por los caminos de guardado de cada módulo, y se
// recorren las vistas: ninguna debe ejecutarse ni aparecer como elemento de la página.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
// Si se ejecuta, anota window.__xss; si se interpreta como HTML, deja un elemento [data-xss]
const X = n => `${n} <img src=x data-xss onerror="window.__xss=(window.__xss||[]).concat('${n}')"> "><svg data-xss onload="window.__xss=['${n}']"></svg> '<b data-xss>${n}</b>`;
const C = Object.fromEntries(['ficha', 'usuario', 'asunto', 'texto', 'autor', 'motivo', 'req-titulo', 'vv-actividad', 'vv-nc', 'pbs-nodo', 'pbs-tarea', 'cal-programa', 'cal-elemento', 'cal-evidencia'].map(n => [n, X(n)]));
const seVe = async (page, n, donde) => assert.ok(await page.evaluate(n => document.body.innerText.includes(n + ' <img src=x data-xss'), n), `${n} no se ve como texto en ${donde}`);
async function limpio(page, donde) {
  const r = await page.evaluate(() => ({ x: window.__xss || null, el: document.querySelectorAll('[data-xss]').length }));
  assert.deepEqual(r, { x: null, el: 0 }, `inyección interpretada en ${donde}: ${JSON.stringify(r)}`);
}

test('ningún texto de la carpeta compartida se interpreta como HTML (cuatro módulos, buzón, trazas y usuarios)', { timeout: 420000 }, async () => {
  const page = await pagina(E);
  for (const t of ['V', 'P', 'C']) await page.modulo(t);          // V&V vinculado, PBS y programa de calificación de ejemplo
  // Motor: ficha del proyecto, nombre de un usuario, mensaje del buzón y traza con motivo
  await page.evaluate(async C => {
    const PR = await import('/motor/proyecto.js'), MEN = await import('/motor/mensajes.js'), ENL = await import('/motor/enlaces.js');
    const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, [ana, luis] = PR.DEMO_USUARIOS;
    await PR.cambiarFicha(io, P, ana, { codigo: 'UAV-X1', nombre: C.ficha });
    await PR.modificarRegistro(io, P, ana, R => PR.guardarUsuario(R, ana.cuenta, { clave: PR.usuarioDe(R, luis.cuenta).clave, nombre: C.usuario }));
    await MEN.enviarMensaje(io, P, { tipo: 'nota', de: 'vv', para: null, asunto: C.asunto, texto: C.texto, por: C.autor, cuenta: ana.cuenta, requisitoId: 'EPS-L1-001' });
    await ENL.crearTraza(io, P, { de: 'req:EPS-L1-001', a: 'plan:TAC-GCS', por: C.autor, cuenta: ana.cuenta, perfil: 'requisitos', motivo: C.motivo });
  }, C);
  // Requisitos: título de un requisito, publicado
  await page.modulo('R', 4000);
  await page.evaluate(async C => { const S = window.__C.sync, r = Object.values(window.__C.d.requisitos).find(x => x.id === 'EPS-L1-001');
    await S.guardar('requisitos', { ...r, titulo: C['req-titulo'] }); await S.publicar(); }, C);
  // V&V: nombre de una actividad y título de una no conformidad (se guardan en la carpeta)
  await page.modulo('V');
  await page.evaluate(async C => { S.ensayos.find(t => t.id === 'I-01').nombre = C['vv-actividad']; if (S.ncs?.[0]) S.ncs[0].titulo = C['vv-nc']; markDirty(); persist(); }, C);
  await page.waitForTimeout(4000);
  // Planificación: nombre de un nodo y de una tarea
  await page.modulo('P');
  await page.evaluate(C => { globalNodes['TAC-AIR'].name = C['pbs-nodo']; globalNodes['TAC-AIR'].tasks[0].text = C['pbs-tarea']; persist(); }, C);
  await page.waitForTimeout(4000);
  // Calificación: programa, elemento y evidencia de un requisito normativo
  await page.modulo('C');
  await page.evaluate(async C => { const p = S.programas[0]; p.nombre = C['cal-programa']; p.nodos.find(n => n.tipo === 'equipo').nombre = C['cal-elemento']; p.base[0].evidencia = C['cal-evidencia']; await saveProg(p); }, C);
  await page.waitForTimeout(1500);

  // Recorrido: cada módulo con sus vistas principales, el buzón, el buscador y el panel de trazas
  const buzon = async donde => { const b = page.locator('.vbz-btn'); if (await b.count()) { await b.first().click(); await page.waitForTimeout(600); await limpio(page, donde + ' · buzón'); await page.keyboard.press('Escape'); } };
  const buscar = async (q, donde) => { await page.keyboard.press('Control+k'); await page.waitForTimeout(300); await page.keyboard.type(q); await page.waitForTimeout(500); await limpio(page, donde + ' · buscador'); await page.keyboard.press('Escape'); };
  await page.ir('inicio.html?elegir', 2500); await limpio(page, 'pantalla inicial');
  await page.ir('usuarios.html', 2500); await limpio(page, 'usuarios y roles');
  await page.ir('conexiones.html?ref=' + encodeURIComponent('req:EPS-L1-001'), 4000); await limpio(page, 'Conexiones · impacto');
  await page.ir('conexiones.html?ref=' + encodeURIComponent('plan:TAC-AIR'), 4000); await limpio(page, 'Conexiones · impacto de un nodo');
  await page.click('#tab-sueltos'); await page.waitForTimeout(400); await limpio(page, 'Conexiones · sin conectar');
  await page.ir('modulos/requisitos/index.html?ir=req:EPS-L1-001', 6000); await limpio(page, 'Requisitos · ficha y trazas');
  for (const t of ['diagrama', 'baselines', 'registro', 'usuarios']) { const b = page.locator(`[data-tab="${t}"]`); if (await b.count()) { await b.first().click(); await page.waitForTimeout(800); await limpio(page, 'Requisitos · ' + t); } }
  await buzon('Requisitos'); await buscar('EPS', 'Requisitos');
  await page.ir('modulos/vv/index.html?ir=vv:I-01', 9000); await limpio(page, 'V&V · actividad y trazas'); await page.evaluate(() => closeDrawer()); await page.waitForTimeout(300);
  for (const t of ['Ejecución', 'Calidad', 'Configuración', 'Trazabilidad']) { const b = page.locator('nav button, .tabs button', { hasText: t }); if (await b.count()) { await b.first().click(); await page.waitForTimeout(900); await limpio(page, 'V&V · ' + t); } }
  await buzon('V&V'); await buscar('I-01', 'V&V');
  await page.ir('modulos/planificacion/index.html?ir=plan:TAC-AIR', 7000); await limpio(page, 'Planificación · nodo y trazas');
  for (const t of ['home', 'openPlan()', 'openHires()', 'openSub()']) { await page.click(`[data-vx-tab="${t}"]`); await page.waitForTimeout(1200); await limpio(page, 'Planificación · ' + t); }
  await buzon('Planificación'); await buscar('TAC', 'Planificación');
  await page.ir('modulos/calificacion/index.html', 6000);
  for (const v of ['resumen', 'producto', 'matriz', 'baselines']) { await page.click(`[data-view="${v}"]`); await page.waitForTimeout(700); await limpio(page, 'Calificación · ' + v); }
  await page.evaluate(() => { S.view = 'producto'; S.openItem = S.programas[0].base[0].id; S.nodoId = S.programas[0].base[0].nodoId; render(); }); await page.waitForTimeout(1500); await limpio(page, 'Calificación · requisito normativo y trazas');
  await buzon('Calificación'); await buscar('UAS', 'Calificación');
  // Las cargas siguen ahí como texto: se ven, pero escapadas
  const visibles = await page.evaluate(() => document.body.innerText.includes('<img src=x data-xss'));
  assert.ok(visibles, 'la carga se muestra como texto');
  assert.deepEqual(erroresReales(page).filter(e => !/x:1|\/x\b|Failed to load resource/.test(e)), []);
  await page.cerrar();
});

test('tampoco en Costes, Roadmap, proveedores y Conexiones de sus objetos', { timeout: 300000 }, async () => {
  const page = await pagina(E);
  await page.modulo('P', 4000); await page.waitForTimeout(2500);   // Planificación publica su resumen (actividades)
  await page.modulo('O', 5000);                                     // Roadmap siembra su escenario
  await page.ir('modulos/costes/index.html', 5000);               // Costes siembra su documento
  const Y = Object.fromEntries(['cos-tasa', 'cos-concepto', 'rm-familia', 'rm-capacidad', 'rm-corto', 'rm-hito', 'rm-infra', 'prov', 'prov-area'].map(n => [n, X(n)]));
  const refs = await page.evaluate(async Y => {
    const PR = await import('/motor/proyecto.js'), CO = await import('/modulos/costes/js/publico.js'), RM = await import('/modulos/roadmap/js/publico.js'), PV = await import('/motor/proveedores.js');
    const io = await PR.abrirIo(PR.identidadDemo()), P = PR.CARPETA_DEMO, [ana] = PR.DEMO_USUARIOS;
    let act = null;
    await CO.guardar(io, P, ana, d => { d.tarifas[0].nombre = Y['cos-tasa'];
      const [id, ls] = Object.entries(d.partidas).find(([, ls]) => Array.isArray(ls) && ls.length) || []; if (ls) { act = id; ls[0].concepto = Y['cos-concepto']; } });
    let fam = null, cap = null;
    await RM.guardar(io, P, ana, d => { const e = d.escenario; e.familias[0].nombre = Y['rm-familia']; e.capacidades[0].nombre = Y['rm-capacidad']; e.capacidades[0].corto = Y['rm-corto'];
      e.incrementos[0].nombre = Y['rm-hito']; if (e.infraestructuras?.[0]) e.infraestructuras[0].nombre = Y['rm-infra']; fam = e.familias[0].id; cap = e.capacidades[0].id; });
    await PV.guardarProveedores(io, P, ana, [...(await PV.leerProveedores(io, P))?.lista || [], { nombre: Y.prov, tipo: 'socio', area: Y['prov-area'] }]);
    return { act, fam, cap };
  }, Y);
  assert.ok(refs.act && refs.fam && refs.cap, 'cargas escritas: ' + JSON.stringify(refs));

  await page.ir('modulos/costes/index.html', 5000);
  for (const v of ['resumen', 'presupuesto', 'reales', 'subcontratos', 'tarifas', 'ajustes']) { const b = page.locator(`[data-vista="${v}"]`); if (await b.count()) { await b.first().click(); await page.waitForTimeout(900); await limpio(page, 'Costes · ' + v); if (v === 'tarifas') await seVe(page, 'cos-tasa', 'Costes · tasas'); } }
  const abrir = page.locator(`tr.act[data-act="${refs.act}"] [data-abrir]`);
  if (await abrir.count()) { await page.click('[data-vista="presupuesto"]'); await page.waitForTimeout(600); await abrir.first().click(); await page.waitForTimeout(800); await limpio(page, 'Costes · líneas de una actividad'); await page.keyboard.press('Escape'); }
  await page.ir('modulos/roadmap/index.html', 6000);
  for (const v of ['cartera', 'roadmap', 'capacidades', 'decisiones', 'sinergias', 'grafos', 'calendario', 'iteraciones', 'datos']) {
    await page.evaluate(v => { location.hash = '#' + v; }, v); await page.waitForTimeout(900); await limpio(page, 'Roadmap · ' + v); if (v === 'roadmap') await seVe(page, 'rm-hito', 'Roadmap · roadmap'); if (v === 'decisiones') await seVe(page, 'rm-familia', 'Roadmap · decisiones'); }
  // «Añadir desde…» de Datos: lo que llega de otro módulo (aquí, una actividad de V&V) y el aviso de cambio en el origen
  await page.evaluate(async n => { const VV = await import('/modulos/vv/js/publico.js'), PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo());
    await VV.escribirResumen(io, PR.CARPETA_DEMO, { ensayos: [{ id: 'ACT-XSS', nombre: n, tipo: n, entorno: n, st: 'PEND' }], ejecuciones: [] }); }, X('rm-origen'));
  await page.click('[data-act="dtab"][data-t="ensayos"]'); await page.waitForTimeout(400);
  await page.click('[data-act="desde"]'); await page.waitForSelector('.rm-desde [data-desde-add]', { timeout: 10000 });
  await limpio(page, 'Roadmap · Añadir desde V&V'); await seVe(page, 'rm-origen', 'Roadmap · Añadir desde V&V');
  await page.locator('.rm-desde input[data-ref="vv:ACT-XSS"]').check(); await page.click('.rm-desde [data-desde-add]'); await page.waitForTimeout(500);
  await limpio(page, 'Roadmap · borrador desde V&V');
  await page.ir('inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\ana'), 2500);
  await page.click('button.ajb[data-ajuste=proveedores]'); await page.waitForTimeout(800); await limpio(page, 'Proveedores y socios'); await seVe(page, 'prov', 'Proveedores y socios');
  await page.keyboard.press('Escape');
  for (const r of ['road:' + refs.fam, 'road:' + refs.cap, 'cos:' + refs.act]) {
    await page.ir('conexiones.html?ref=' + encodeURIComponent(r), 4000); await limpio(page, 'Conexiones · ' + r); if (r.startsWith('road:F') || r === 'road:' + refs.fam) await seVe(page, 'rm-familia', 'Conexiones · ' + r);
    await page.click('#tab-sueltos'); await page.waitForTimeout(400); await limpio(page, 'Conexiones · sin conectar · ' + r);
  }
  await page.ir('conexiones.html', 4000); await page.keyboard.press('Control+k'); await page.waitForTimeout(300); await page.keyboard.type('rm-'); await page.waitForTimeout(600); await limpio(page, 'Conexiones · buscador');
  assert.deepEqual(erroresReales(page).filter(e => !/x:1|\/x\b|Failed to load resource/.test(e)), []);
  await page.cerrar();
});
