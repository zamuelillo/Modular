// Pruebas de extremo a extremo sobre dist/swap.html con jsdom. Uso: node test/run.mjs [parte/de]; p. ej. 0/3, 1/3 y 2/3 a la vez
// Salida compacta: una línea por prueba y el detalle solo de los fallos.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom');
const HTML = readFileSync(new URL('../dist/swap.html', import.meta.url), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function abrir(prev = {}) {
  const vc = new VirtualConsole(), errs = [];
  vc.on('jsdomError', e => { if (!/navigation/.test(e.message)) errs.push(e.message); });
  vc.on('error', e => errs.push(String(e)));
  const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://arbitro.test/', virtualConsole: vc,
    beforeParse(w) {
      w.structuredClone = structuredClone; w.scrollTo = () => {}; w.CSS = { escape: s => String(s).replace(/["\\]/g, '\\$&') };
      w.URL.createObjectURL = () => 'blob:x'; w.URL.revokeObjectURL = () => {};
      if (!w.Blob.prototype.arrayBuffer) w.Blob.prototype.arrayBuffer = function () { return new Promise(r => { const fr = new w.FileReader(); fr.onload = () => r(fr.result); fr.readAsArrayBuffer(this); }); };
      if (!w.TextDecoder) w.TextDecoder = TextDecoder;
      for (const [k, v] of Object.entries(prev)) w.localStorage.setItem(k, v);
    } });
  const w = dom.window, d = w.document;
  await wait(250);
  const $ = s => { const el = typeof s === 'string' ? d.querySelector(s) : s; if (!el) throw new Error('No existe ' + s); return el; };
  const t = {
    w, d, errs, $, ev: s => w.eval(s),
    click: async (s, ms = 30) => { $(s).dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); },
    set: async (s, v, ms = 20) => { const el = $(s); if (el.type === 'checkbox') el.checked = v; else { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); } el.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(ms); },
    tab: async n => t.click(`#pestanas [data-tab="${n}"]`, 50),
    txt: s => $(s).textContent.replace(/\s+/g, ' '),
    checks: () => [...d.querySelectorAll('vista-asistente li')].map(l => l.textContent.replace(/\s+/g, ' ').trim()),
    cerrar: () => w.close()
  };
  return t;
}

const res = [], [PARTE, DE] = (process.argv[2] || '0/1').split('/').map(Number);
let orden = 0;
async function prueba(nombre, fn) {
  if ((nombre.startsWith('Sync:') ? 0 : orden++ % DE) !== PARTE) return;   // las de Sync comparten carpeta: van seguidas
  let t;
  try { t = await fn(); res.push([true, nombre]); }
  catch (e) { res.push([false, nombre, e.message]); }
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };

/* ---------- 1. Arranque y dependencias externas ---------- */
await prueba('Arranque sin errores ni recursos externos', async () => {
  ok(!/<script[^>]+src=|<link[^>]+href=["']https?:/i.test(HTML), 'Hay scripts o estilos externos');
  ok(!/cdn\.tailwindcss/.test(HTML), 'Queda la referencia al CDN de Tailwind');
  const t = await abrir();
  ok(t.ev('Store.motor && Store.fuente') === 'Demo interna (UAV-X7)', 'No arranca con la demo');
  for (const tab of ['proyectos', 'resumen', 'arbol', 'config', 'elec', 'vv', 'var', 'datos', 'asistente', 'manual']) await t.tab(tab);
  ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
});

/* ---------- 2. Cobertura del CSS compilado ---------- */
await prueba('Todas las clases usadas existen en el CSS compilado', async () => {
  const t = await abrir();
  const css = [...t.d.querySelectorAll('style')].map(s => s.textContent).join('\n');
  const vistas = new Set();
  const recoger = () => t.d.querySelectorAll('[class]').forEach(el => el.classList.forEach(c => vistas.add(c)));
  for (const tab of ['proyectos', 'resumen', 'arbol', 'config', 'elec', 'vv', 'var', 'datos']) { await t.tab(tab); recoger(); }
  t.ev(`Store.arbol && document.querySelector('vista-arbol')`); await t.tab('arbol'); await t.click('vista-arbol [data-codigo="EST-FUS-01"]'); recoger();
  for (const s of ['aero', 'param', 'rev', 'csv', 'bom', 'cots', 'cmp']) { await t.tab('arbol'); await t.click(`vista-arbol [data-sec="${s}"]`); recoger(); }
  await t.tab('vv'); await t.click('vista-vv [data-accion="nueva"]'); recoger();
  await t.tab('var'); await t.click('panel-simulador [data-accion="add-alta"]'); await t.click('panel-simulador [data-accion="add-baja"]');
  await t.click('panel-simulador [data-accion="form-valorar"]'); recoger();
  const uid = t.ev('Store.cola[0].uid'); await t.click(`panel-simulador [data-accion="valorar"][data-uid="${uid}"]`);
  await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`); await t.tab('resumen'); recoger();
  await t.tab('asistente'); await t.click('vista-asistente [data-accion="demo"]');
  for (const p of [0, 1, 2, 3, 4, 5]) { await t.click(`vista-asistente [data-paso="${p}"]`); recoger(); }
  await t.tab('manual');
  for (const sec of ['pres', 'tut', 'quiz', 'glos']) { await t.click(`vista-manual [data-m="sec"][data-v="${sec}"]`); recoger(); }
  for (let i = 0; i < 5; i++) { await t.click('vista-manual [data-m="sec"][data-v="pres"]'); t.ev(`Manual.s.slide=${i}`); t.$('vista-manual').render(); recoger(); }
  const esc = c => c.replace(/([!:.\[\]\/%#()+])/g, '\\$1').replace(/,/g, '\\2c ').replace(/^(\d)/, '\\3$1');
  const faltan = [...vistas].filter(c => c !== 'dark' && !css.includes('.' + esc(c)));
  ok(!faltan.length, 'Sin estilo: ' + faltan.join(' ')); t.cerrar();
});

/* ---------- 3. Asistente de principio a fin ---------- */
await prueba('Asistente: proyecto desde cero hasta cargarlo en el Árbitro', async () => {
  const t = await abrir(); await t.tab('asistente');
  await t.set('[data-a="programa"]', 'UAV-Z'); await t.click('[data-accion="nuevo"]');
  for (const [k, v] of [['mtow_g', '3000'], ['longitud_referencia_mm', '1000'], ['cdg_ideal_pct', '40'], ['cdg_tolerancia_pct', '3'], ['cdg_lateral_tol_mm', '10'], ['margen_electrico_min_pct', '20'], ['autonomia_min', '60']]) await t.set(`[data-a="${k}"]`, v);
  ok(!t.checks().length, 'L0 con incidencias: ' + t.checks());
  await t.click('[data-paso="2"]'); await t.click('[data-accion="add-sis"]'); await t.click('[data-accion="add-sis"]');
  await t.set('[data-n="SIS1"][data-c="nombre"]', 'Estructura'); await t.set('[data-n="SIS2"][data-c="nombre"]', 'Aviónica');
  await t.set('[data-n="SIS1"][data-c="id"]', 'EST');
  await t.set('[data-n="EST"][data-c="asignacion_g"]', '2000'); await t.set('[data-n="SIS2"][data-c="asignacion_g"]', '1500');
  ok(t.checks().some(c => /más que el MTOW/.test(c)), 'No detecta Σ asignaciones > MTOW');
  await t.click('[data-paso="3"]'); await t.click('[data-accion="add-comp"][data-id="EST"]');
  await t.set('[data-n="EST-01"][data-c="nombre"]', 'Fuselaje'); await t.set('[data-n="EST-01"][data-c="masa_g"]', '1200'); await t.set('[data-n="EST-01"][data-c="x_mm"]', '400');
  await t.click('[data-accion="add-sub"][data-id="SIS2"]'); await t.set('[data-n="SIS2-S1"][data-c="nombre"]', 'FCS');
  await t.click('[data-accion="add-comp"][data-id="SIS2-S1"]');
  await t.set('[data-n="SIS2-S1-01"][data-c="nombre"]', 'FCC'); await t.set('[data-n="SIS2-S1-01"][data-c="masa_g"]', '300'); await t.set('[data-n="SIS2-S1-01"][data-c="x_mm"]', '350');
  await t.set('[data-n="SIS2-S1-01"][data-c="elec"]', 'CARGA'); await t.set('[data-n="SIS2-S1-01"][data-c="potencia_w"]', '20');
  await t.click('[data-accion="add-comp"][data-id="SIS2"]');
  await t.set('[data-n="SIS2-01"][data-c="nombre"]', 'Batería'); await t.set('[data-n="SIS2-01"][data-c="masa_g"]', '400'); await t.set('[data-n="SIS2-01"][data-c="x_mm"]', '380');
  await t.set('[data-n="SIS2-01"][data-c="elec"]', 'BATERIA'); await t.set('[data-n="SIS2-01"][data-c="potencia_w"]', '100'); await t.set('[data-n="SIS2-01"][data-c="capacidad_wh"]', '50');
  await t.click('[data-accion="fit-sis"][data-id="EST"]');
  ok(t.ev('Store.asistente.m.nodos.EST.asignacion_g') === 1260, 'Ajustar asignación no da 1260 g');
  ok(!t.checks().some(c => /^ERROR/.test(c)), 'L2 con errores: ' + t.checks());
  await t.click('[data-paso="4"]'); await t.click('[data-accion="add-wb"]'); await t.click('[data-accion="add-test"]');
  await t.set('[data-t="1"][data-c="nombre"]', 'Vibración FCC'); await t.set('[data-t="1"][data-c="dep"]', 'SIS2-S1-01');
  await t.click('[data-paso="3"]'); await t.set('[data-n="SIS2-S1-01"][data-c="id"]', 'AVI-FCC');
  ok(t.ev('Store.asistente.m.pruebas[1].dependencias[0]') === 'AVI-FCC', 'El renombrado no llega a la prueba');
  await t.click('[data-paso="5"]');
  ok(!t.$('vista-asistente [data-accion="cargar"]').disabled, 'Carga bloqueada: ' + t.checks());
  await t.click('vista-asistente [data-accion="cargar"]', 80);
  ok(t.ev('Store.fuente') === 'Asistente: UAV-Z' && t.ev('Store.motor.esc.nivelActual') === 'L2', 'No se cargó en L2');
  ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
});

await prueba('Asistente: nacimiento escalado, carga forzada y borrado en cascada', async () => {
  const t = await abrir(); await t.tab('asistente');
  await t.click('[data-accion="demo"]'); await t.click('[data-paso="3"]');
  await t.set('[data-n="PRO-MOT-01"][data-c="masa_g"]', '1100');
  ok(t.checks().some(c => /nacería en déficit/.test(c)), 'No detecta el déficit al nacer');
  await t.click('[data-paso="5"]');
  ok(t.$('vista-asistente [data-accion="cargar"]').disabled && t.d.querySelector('vista-asistente [data-accion="cargar-forzar"]'), 'Sin opción de carga forzada');
  await t.click('vista-asistente [data-accion="cargar-forzar"]', 80);
  ok(t.ev('Store.motor.trading.estado') === 'ABIERTO', 'La carga forzada no abre el trading');
  await t.tab('asistente'); await t.click('[data-paso="2"]');
  await t.click('[data-accion="del"][data-id="ENE"]'); await t.click('[data-accion="del"][data-id="ENE"]');
  ok(!t.ev('Store.asistente.m.nodos.ENE') && t.ev('Store.asistente.m.pruebas.find(x=>x.id==="VV-06").dependencias.length') === 0, 'Borrado en cascada incorrecto');
  await t.click('[data-paso="4"]');
  ok(t.checks().some(c => /nunca se invalidaría/.test(c)), 'No avisa de la prueba sin dependencias');
  t.cerrar();
});

/* ---------- 4. Manual: práctica completa ---------- */
await prueba('Manual: todas las lecciones se completan y la sesión se restaura', async () => {
  const t = await abrir();
  t.ev(`Store.cargarBase(clone(mockState), 'MI-PROYECTO.csv')`); await wait(50);
  await t.tab('manual'); await t.click('vista-manual [data-m="sec"][data-v="tut"]');
  await t.click('vista-manual [data-m="empezar"]', 150);
  ok(t.ev('Manual.s.practica'), 'No entra en práctica');
  await t.tab('config'); await t.tab('manual');
  await t.click('vista-manual [data-m="leccion"][data-v="2"]'); await t.click('vista-manual [data-m="resp"][data-v="ENE"]');
  await t.tab('var');
  const u = id => t.ev(`Store.cola.find(i=>i.delta.id==="${id}").uid`);
  await t.click(`panel-simulador [data-accion="valorar"][data-uid="${u('ECO-0142')}"]`);
  await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${u('ECO-0142')}"]`);
  await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="auto"]');
  await t.tab('vv'); await t.click('vista-vv [data-accion="superada"][data-id="VV-01"]');
  t.ev(`Store.proponer('PRO-MOT-01','x_mm')`); await wait(50);
  await t.set('panel-simulador [data-l="0"][data-k="valor"]', '250', 400);
  await t.click('panel-simulador [data-accion="form-encolar"]');
  await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.at(-1).uid')}"]`);
  ok(t.ev('Store.motor.esc.bloqueado && Store.motor.esc.nivel') === 'L0', 'No llega a L0');
  await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="revertir"]'); await t.click('dashboard-arbitro [data-accion="disposicion"]');
  await t.tab('var'); await t.click(`panel-simulador [data-accion="valorar"][data-uid="${u('ECO-0144')}"]`);
  await t.tab('asistente'); await t.click('vista-asistente [data-accion="demo"]'); await t.click('vista-asistente [data-paso="5"]', 400);
  await t.tab('informes');
  await t.tab('manual'); await t.click('vista-manual [data-m="leccion"][data-v="12"]');
  await t.click('vista-manual [data-m="terminar"]', 200);
  ok(!t.ev('Manual.s.practica') && t.ev('Store.fuente') === 'MI-PROYECTO.csv' && t.ev('Store.motor.historial.length') === 0, 'La sesión no se restauró');
  ok(t.ev('Manual.s.done.length') === t.ev('LECCIONES.length'), 'Lecciones completadas: ' + t.ev('JSON.stringify(Manual.s.done)'));
  ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
});

await prueba('Manual: glosario con búsqueda, filtro y enlaces', async () => {
  const t = await abrir(); await t.tab('manual'); await t.click('vista-manual [data-m="sec"][data-v="glos"]');
  const n = () => t.txt('vista-manual').match(/(\d+) de (\d+) términos/);
  ok(+n()[1] === +n()[2] && +n()[2] > 60, 'Glosario incompleto');
  const q = t.$('#glos-q'); q.focus(); q.value = 'cdg'; q.dispatchEvent(new t.w.Event('input', { bubbles: true })); await wait(300);
  ok(+n()[1] > 0 && +n()[1] < +n()[2] && t.d.activeElement?.id === 'glos-q', 'La búsqueda falla o pierde el foco');
  q.value = ''; t.$('#glos-q').value = ''; t.$('#glos-q').dispatchEvent(new t.w.Event('input', { bubbles: true })); await wait(300);
  await t.click('vista-manual [data-m="gcat"][data-v="Disparadores"]');
  ok(+n()[1] === 9, 'Filtro de disparadores');
  await t.click('vista-manual [data-m="ir"][data-v="elec"]');
  ok(!t.$('[data-vista="elec"]').hidden, 'El enlace no lleva a la pestaña'); t.cerrar();
});

/* ---------- 5. Protecciones del modo práctica (fase A) ---------- */
for (const f of ['practica.mjs', 'volumen.mjs', 'asistente-cde.mjs', 'registro.mjs', 'fichas.mjs', 'informes.mjs', 'motor.mjs', 'almacen.mjs', 'proyectos.mjs', 'arbol.mjs', 'bom.mjs', 'sync.mjs', 'topes.mjs', 'arquitectura.mjs']) {
  try { const m = await import(new URL('./' + f, import.meta.url)); await m.default({ abrir, prueba, ok, wait }); if (m.diario) await m.diario({ abrir, prueba, ok, wait }); }
  catch (e) { res.push([false, 'Carga de test/' + f, e.message]); }
}

const fallos = res.filter(r => !r[0]);
for (const [b, n, m] of res) console.log(`${b ? '✓' : '✗'} ${n}${b ? '' : '\n    → ' + m}`);
console.log(`${res.length - fallos.length}/${res.length} pruebas superadas`);
process.exit(fallos.length ? 1 : 0);
