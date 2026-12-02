// Fase 2 de Informes: fichas de línea base (código, huella, diferencias, título/motivo, aprobación, impresión).
export default async function ({ abrir, prueba, ok, wait }) {
  await prueba('Fichas: se generan solas, con código, diferencias y aprobación registradas', async () => {
    const t = await abrir();
    const vers = async () => { t.ev('DB.listarVersiones().then(l => { window.__v = l.map(v => ({ id: v.id, codigo: v.codigo, huella: v.huella, ecos: v.ecos, titulo: v.titulo, motivo: v.motivo, aprobada: v.aprobada })); })'); await wait(60); return JSON.parse(t.ev('JSON.stringify(window.__v)')); };
    await wait(50); let l = await vers();
    ok(l.length === 1 && l[0].codigo === 'LB-001' && /^[0-9a-f]{64}$/.test(l[0].huella), 'La línea base inicial no tiene ficha LB-001');
    // Edición: cambia el MTOW y guarda → LB-002 con diferencia
    await t.tab('arbol'); await t.click('vista-arbol [data-sec="aero"]');
    await t.set('vista-arbol [data-aero="mtow_g"]', '5200');
    await t.click('vista-arbol [data-accion="publicar"]', 120);
    l = await vers();
    ok(l[0].codigo === 'LB-002', 'Guardar no crea LB-002: ' + l.map(x => x.codigo));
    ok(t.ev('Registro.lista.some(e => e.tipo === "LINEA_BASE" && e.datos?.codigo === "LB-002" && e.datos?.huella)'), 'El registro no cita LB-002 con su huella');
    await t.tab('informes'); await t.click('vista-informes [data-i="sec"][data-v="lineas"]');
    ok(/LB-002/.test(t.txt('vista-informes')) && /VIGENTE/.test(t.txt('vista-informes')), 'La ficha vigente no se muestra');
    ok(/MTOW: 5000 → 5200/.test(t.txt('vista-informes')), 'Las diferencias con LB-001 no aparecen');
    // Título, motivo y aprobación
    await t.set(`vista-informes [data-lb="${l[0].id}"][data-c="titulo"]`, 'Configuración vuelo 1', 80);
    await t.set(`vista-informes [data-lb="${l[0].id}"][data-c="motivo"]`, 'MTOW revisado por certificación', 80);
    await t.click(`vista-informes [data-i="aprobar"][data-v="${l[0].id}"]`, 120);
    l = await vers();
    ok(l[0].titulo === 'Configuración vuelo 1' && l[0].motivo === 'MTOW revisado por certificación' && l[0].aprobada?.quien, 'Título, motivo o aprobación no guardados');
    ok(t.ev('Registro.lista.filter(e => e.tipo === "FICHA" && e.datos?.codigo === "LB-002").length') === 3, 'Los cambios de la ficha no quedan en el registro');
    ok(/APROBADA/.test(t.txt('vista-informes')) && /Configuración vuelo 1/.test(t.txt('vista-informes')), 'La ficha no refleja la aprobación');
    // Congelar tras aplicar un ECO → LB-003 con el ECO incorporado y su diferencia
    await t.tab('var');
    await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.find(i => i.delta.id === "ECO-0142").uid')}"]`);
    await t.tab('datos'); await t.click('vista-datos [data-accion="congelar"]', 120);
    l = await vers();
    ok(l[0].codigo === 'LB-003' && l[0].ecos.includes('ECO-0142'), 'Congelar no incorpora el ECO: ' + JSON.stringify(l[0]));
    await t.click(`vista-datos [data-accion="ver-ficha"][data-id="${l[1].id}"]`, 60);
    ok(!t.$('[data-vista="informes"]').hidden && /LB-002/.test(t.txt('vista-informes article')), 'El botón Ficha de Datos no abre su ficha');
    await t.click(`vista-informes [data-i="lb"][data-v="${l[0].id}"]`);
    ok(/EST-FUS-01.*masa_g 150 → 300/.test(t.txt('vista-informes article')), 'La diferencia del ECO no aparece en LB-003');
    // Imprimir y CSS
    t.ev('window.__imp = 0; window.print = () => { __imp++; };');
    await t.click('vista-informes [data-i="imprimir"]');
    ok(t.ev('__imp') === 1 && t.d.getElementById('zona-impresion'), 'Imprimir no funciona');
    const css = [...t.d.querySelectorAll('style')].map(s => s.textContent).join('');
    const esc = c => c.replace(/([!:.\[\]\/%#()+])/g, '\\$1').replace(/,/g, '\\2c ').replace(/^(\d)/, '\\3$1');
    const faltan = [...new Set([...t.d.querySelectorAll('vista-informes [class]')].flatMap(e => [...e.classList]))].filter(c => c !== 'no-imprimir' && !css.includes('.' + esc(c)));
    ok(!faltan.length, 'Clases sin estilo: ' + faltan.join(' '));
    ok(t.ev('Registro.verificar().ok'), 'La cadena del registro no verifica');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
