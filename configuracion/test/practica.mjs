// Protecciones del modo práctica (fase A). La carga run.mjs.
export default async function ({ abrir, prueba, ok, wait }) {
  await prueba('Práctica: tu sesión, tu árbol y tu copia quedan a salvo', async () => {
    const t = await abrir();
    t.ev(`Store.cargarBase(clone(mockState), 'MI-PROYECTO.csv')`); await wait(50);
    // Cambio en el árbol sin publicar
    await t.tab('arbol'); await t.click('vista-arbol [data-sec="aero"]');
    await t.set('vista-arbol [data-aero="programa"]', 'MI-BORRADOR');
    ok(t.ev('Store.arbol.aeronave.programa') === 'MI-BORRADOR', 'No se guardó el cambio del árbol');
    await t.tab('manual'); await t.click('vista-manual [data-m="sec"][data-v="tut"]'); await t.click('vista-manual [data-m="empezar"]', 150);
    ok(t.ev('Manual.s.practica'), 'No entra en práctica');
    await t.tab('arbol');
    ok(/Modo práctica: el árbol refleja la demo/.test(t.txt('vista-arbol')), 'Falta el aviso en el Árbol');
    // Datos: acciones de línea base bloqueadas
    await t.tab('datos');
    ok(t.$('vista-datos [data-accion="demo"]').disabled && t.$('vista-datos [data-accion="congelar"]').disabled && t.$('vista-datos input[data-archivo="base"]').disabled, 'Acciones de Datos sin bloquear');
    // Copia de seguridad: exporta la sesión guardada, no la de práctica
    t.ev('window.__dl = []; descargar = (n, x) => __dl.push([n, x]);');
    await t.click('vista-datos [data-accion="exp-copia"]', 80);
    const copia = JSON.parse(t.ev('__dl.at(-1)?.[1] || "null"'));
    ok(copia?.sesion?.fuente === 'MI-PROYECTO.csv', 'La copia exporta la sesión de práctica: ' + copia?.sesion?.fuente);
    ok(copia?.arbol?.aeronave?.programa === 'MI-BORRADOR', 'La copia no lleva tu árbol');
    // Asistente: carga bloqueada
    await t.tab('asistente'); await t.click('vista-asistente [data-accion="demo"]'); await t.click('vista-asistente [data-paso="5"]');
    ok(t.$('vista-asistente [data-accion="cargar"]').disabled && /termina la práctica/.test(t.txt('vista-asistente')), 'El asistente permite cargar en práctica');
    t.ev(`document.querySelector('vista-asistente').cargar(true)`); await wait(50);
    ok(t.ev('Store.fuente').startsWith('Práctica'), 'La carga se coló en la práctica');
    // Fin: sesión y borrador restaurados
    await t.tab('manual'); await t.click('vista-manual [data-m="leccion"][data-v="12"]'); await t.click('vista-manual [data-m="terminar"]', 200);
    ok(t.ev('Store.fuente') === 'MI-PROYECTO.csv', 'No se restauró la sesión');
    ok(t.ev('Store.arbol?.aeronave?.programa') === 'MI-BORRADOR', 'No se restauró el árbol');
    await t.tab('arbol'); await t.click('vista-arbol [data-sec="aero"]');
    ok(t.$('vista-arbol [data-aero="programa"]').value === 'MI-BORRADOR', 'La vista del árbol no recupera los cambios');
    await t.tab('datos');
    ok(!t.$('vista-datos [data-accion="demo"]').disabled, 'Datos sigue bloqueado tras la práctica');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
