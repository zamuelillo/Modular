// Fases 3 y 4 de Informes: trazabilidad, informe de ECO, extracto del registro y cuadro ejecutivo.
export default async function ({ abrir, prueba, ok, wait }) {
  await prueba('Informes: cuadro ejecutivo, trazabilidad, informe de ECO y extracto', async () => {
    const t = await abrir();
    const css = [...t.d.querySelectorAll('style')].map(s => s.textContent).join('');
    const esc = c => c.replace(/([!:.\[\]\/%#()+])/g, '\\$1').replace(/,/g, '\\2c ').replace(/^(\d)/, '\\3$1');
    const clases = new Set(), recoger = () => t.d.querySelectorAll('vista-informes [class]').forEach(e => e.classList.forEach(c => clases.add(c)));
    const txt = () => t.txt('vista-informes');
    await t.tab('informes');
    ok(/Estado del programa/.test(txt()) && /Autonomía de ingeniería/.test(txt()), 'El cuadro no es la vista por defecto o no muestra el estado');
    ok(t.d.querySelectorAll('vista-informes #zona-impresion .grid > div.rounded.border').length >= 4, 'Faltan semáforos');
    ok(/a partir de dos líneas base/.test(txt()), 'Con una sola línea base no avisa de la tendencia');
    recoger();
    // Segunda línea base → aparece la tendencia
    await t.tab('arbol'); await t.click('vista-arbol [data-sec="aero"]'); await t.set('vista-arbol [data-aero="mtow_g"]', '5300');
    await t.click('vista-arbol [data-accion="publicar"]', 150);
    await t.tab('informes'); await wait(80);
    ok(t.d.querySelectorAll('vista-informes svg polyline').length === 2, 'La tendencia no dibuja las dos series');
    ok(/Margen de masa/.test(txt()) && /Margen de volumen/.test(txt()), 'Falta la leyenda de la tendencia');
    recoger();
    // ECO aplicado → L1 en el cuadro y en actividad
    await t.tab('var');
    const u = id => t.ev(`Store.cola.find(i => i.delta.id === "${id}").uid`);
    await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${u('ECO-0142')}"]`);
    await t.tab('informes');
    ok(/Trading entre sistemas en curso/.test(txt()) && /ECO aplicados\s*1/.test(txt()), 'El cuadro no refleja el ECO aplicado');
    // Escalamiento y disposición → tiempo medio
    t.ev(`Store.encolar({ id: 'ECO-L0', titulo: 'Motor atrás', cambios: [{ accion: 'MOD', objetivo: 'PRO-MOT-01', atributo: 'x_mm', op: '+', valor: 300 }] })`); await wait(30);
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="auto"]');
    await t.tab('var'); await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.at(-1).uid')}"]`);
    await t.tab('informes');
    ok(/Escalamiento abierto desde/.test(txt()) && /Escalado a aeronave/.test(txt()), 'El cuadro no muestra el escalamiento abierto');
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="revertir"]'); await t.click('dashboard-arbitro [data-accion="disposicion"]');
    await t.tab('informes');
    ok(!/Tiempo medio hasta disposición\s*—/.test(txt()), 'No calcula el tiempo hasta la disposición');
    recoger();
    // Trazabilidad
    await t.click('vista-informes [data-i="sec"][data-v="traz"]');
    ok(/Requisitos → pruebas → elementos/.test(txt()) && /Pruebas invalidadas por repetir.*VV-01/.test(txt()), 'La trazabilidad no muestra las invalidadas');
    t.ev('window.__dl = []; descargar = (n, x) => __dl.push([n, x]);');
    await t.click('vista-informes [data-i="traz-csv"]');
    ok(t.ev('__dl.at(-1)[1].trim().split("\\n").length') === t.ev('Store.motor.state.pruebas.length') + 1, 'El CSV de trazabilidad no tiene una fila por prueba');
    recoger();
    // Informe de ECO desde la cola (aplicado y pendiente)
    await t.tab('var'); await t.click(`panel-simulador [data-accion="informe"][data-uid="${u('ECO-0142')}"]`, 60);
    ok(!t.$('[data-vista="informes"]').hidden && /ECO-0142 · Rediseño carenado/.test(txt()) && /en el momento de aplicarlo/.test(txt()), 'El informe del ECO aplicado no se abre');
    ok(/VV-01/.test(t.txt('vista-informes #zona-impresion')) && /Decisión del foro/.test(txt()), 'El informe no lista pruebas o la casilla de decisión');
    await t.set('vista-informes #eco-sel', 'ECO-0144');
    ok(/ECO-0144/.test(txt()) && /T4/.test(txt()), 'El informe del ECO pendiente no muestra T4');
    recoger();
    // Extracto del registro con fechas
    await t.click('vista-informes [data-i="sec"][data-v="registro"]');
    const ayer = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    await t.set('vista-informes #reg-hasta', ayer);
    ok(/\b0 de \d+/.test(txt()), 'El filtro de fechas no filtra');
    t.ev('window.__imp = 0; window.print = () => { __imp++; };');
    await t.click('vista-informes [data-i="imprimir"]');
    ok(t.ev('__imp') === 1, 'No imprime el extracto');
    recoger();
    const faltan = [...clases].filter(c => c !== 'no-imprimir' && !css.includes('.' + esc(c)));
    ok(!faltan.length, 'Clases sin estilo: ' + faltan.join(' '));
    ok(t.ev('Registro.verificar().ok'), 'La cadena no verifica');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
