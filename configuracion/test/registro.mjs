// Fase 1 de Informes: SHA-256, equipo, persona activa, registro automático, integridad y modo práctica.
export default async function ({ abrir, prueba, ok, wait }) {
  await prueba('Registro: SHA-256 conforme a los vectores de referencia', async () => {
    const t = await abrir();
    const v = [['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'], ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
      ['The quick brown fox jumps over the lazy dog', 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592'],
      ['a'.repeat(1000), '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3'], ['ñandú €', null]];
    for (const [s, h] of v) if (h) ok(t.ev(`sha256(${JSON.stringify(s)})`) === h, 'SHA-256 incorrecto para ' + JSON.stringify(s.slice(0, 20)));
    ok(/^[0-9a-f]{64}$/.test(t.ev(`sha256('ñandú €')`)), 'SHA-256 de texto con tildes');
    t.cerrar();
  });

  await prueba('Registro: decisiones firmadas, cadena íntegra y detección de manipulación', async () => {
    const t = await abrir();
    ok(t.ev('Registro.lista[0]?.tipo') === 'REGISTRO_INICIADO', 'No se inicia el registro');
    await t.tab('informes'); await t.click('vista-informes [data-i="sec"][data-v="equipo"]');
    await t.click('vista-informes [data-i="add-per"]');
    const id = t.ev('Store.proyecto.equipo[0].id');
    await t.set(`vista-informes [data-per="${id}"][data-c="nombre"]`, 'Ana Ruiz');
    await t.set(`vista-informes [data-per="${id}"][data-c="rol"]`, 'Jefe de sistema');
    ok(t.ev('Store.proyecto.activa') === id && /Ana Ruiz/.test(t.txt('barra-estado')), 'La persona activa no aparece');
    const n0 = t.ev('Registro.lista.length');
    await t.tab('var');
    const uid = t.ev('Store.cola.find(i => i.delta.id === "ECO-0142").uid');
    await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`);
    const tipos = () => t.ev('JSON.stringify(Registro.lista.slice(' + n0 + ').map(e => e.tipo))');
    ok(/ECO_APLICADO.*TRADING.*PRUEBAS/.test(tipos()), 'Faltan entradas al aplicar: ' + tipos());
    ok(t.ev(`Registro.lista.slice(${n0}).every(e => e.quien === 'Ana Ruiz')`), 'Las entradas no van firmadas');
    ok(t.ev('Registro.lista.find(e => e.tipo === "PRUEBAS").detalle').includes('VV-01'), 'No detalla las pruebas invalidadas');
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="auto"]');
    ok(/CESION/.test(tipos()) && t.ev('Registro.lista.at(-1).detalle').includes('RESUELTO'), 'No registra cesión y trading resuelto: ' + tipos());
    // Escalamiento y disposición con nota
    t.ev(`Store.encolar({ id: 'ECO-L0', titulo: 'Motor atrás', cambios: [{ accion: 'MOD', objetivo: 'PRO-MOT-01', atributo: 'x_mm', op: '+', valor: 250 }] })`); await wait(30);
    await t.tab('var'); await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.at(-1).uid')}"]`);
    ok(/ESCALAMIENTO/.test(tipos()), 'No registra el escalamiento');
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="revertir"]');
    await t.set('dashboard-arbitro [data-disp-nota]', 'Acta CCB-2026-14');
    await t.click('dashboard-arbitro [data-accion="disposicion"]');
    const d = JSON.parse(t.ev('JSON.stringify(Registro.lista.at(-1))'));
    ok(d.tipo === 'DISPOSICION' && d.nota === 'Acta CCB-2026-14' && /ECO_REVERTIDO/.test(tipos()), 'Disposición o reversión mal registradas: ' + tipos());
    // Integridad
    ok(t.ev('Registro.verificar().ok') === true, 'La cadena recién escrita no verifica');
    await t.tab('informes'); await t.click('vista-informes [data-i="sec"][data-v="registro"]');
    ok(/Integridad verificada/.test(t.txt('vista-informes')), 'La vista no muestra la verificación');
    t.ev(`Registro.lista[3].detalle += ' (retocado)'`); t.$('vista-informes').render();
    ok(t.ev('Registro.verificar().fallo') === 4 && /alterado desde la entrada 4/.test(t.txt('vista-informes')), 'No detecta la entrada modificada');
    t.ev(`Registro.lista[3].detalle = Registro.lista[3].detalle.replace(' (retocado)', '')`);
    t.ev(`Registro.lista.splice(2, 1)`);
    ok(t.ev('Registro.verificar().ok') === false, 'No detecta una entrada eliminada');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Registro: archivado que conserva la cadena y verificación del archivo', async () => {
    const t = await abrir();
    await t.tab('var'); await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.find(i => i.delta.id === "ECO-0142").uid')}"]`);
    const n = t.ev('Registro.lista.length'), sello = t.ev('Registro.verificar().sello'), ultima = t.ev('Registro.lista.at(-1).n');
    t.ev('window.__dl = []; descargar = (n, x) => __dl.push([n, x]);');
    await t.tab('informes'); await t.click('vista-informes [data-i="sec"][data-v="registro"]');
    await t.click('vista-informes [data-i="archivar"]');
    ok(t.ev('Registro.lista.length') === n && t.ev('__dl.length') === 0, 'Archiva sin confirmar');
    await t.click('vista-informes [data-i="archivar"]');
    const [nombre, txt] = JSON.parse(t.ev('JSON.stringify(__dl.at(-1))')), arch = JSON.parse(txt);
    ok(/^registro_archivo_00001-\d{5}\.json$/.test(nombre) && arch.entradas.length === n && arch.sello === sello, 'Archivo descargado incorrecto: ' + nombre);
    const e0 = JSON.parse(t.ev('JSON.stringify(Registro.lista[0])'));
    ok(t.ev('Registro.lista.length') === 1 && e0.tipo === 'REGISTRO_ARCHIVADO' && e0.prev === sello && e0.n === ultima + 1, 'El registro nuevo no enlaza con el archivo');
    ok(t.ev('Registro.verificar().ok') === true && /continúa el archivo/.test(t.txt('vista-informes')), 'El registro nuevo no verifica o no lo indica');
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="auto"]');
    ok(t.ev('Registro.lista.length') > 1 && t.ev('Registro.verificar().ok') === true && t.ev('Registro.lista[1].n') === ultima + 2, 'La cadena no continúa tras archivar');
    ok(t.ev(`Registro.verificarArchivo(${txt}).enlaza`) === true, 'El archivo no verifica o no se reconoce como el que continúa');
    const mal = JSON.parse(txt); mal.entradas[2].detalle += ' (retocado)';
    ok(t.ev(`Registro.verificarArchivo(${JSON.stringify(mal)}).fallo`) === 3, 'No detecta un archivo retocado');
    const falso = JSON.parse(txt); falso.sello = '0'.repeat(64);
    ok(t.ev(`Registro.verificarArchivo(${JSON.stringify(falso)}).ok`) === false, 'Acepta un sello declarado falso');
    t.ev(`Registro.lista[0].datos.sello = '${'f'.repeat(64)}'`);
    ok(t.ev('Registro.verificar().ok') === false, 'No detecta un enlace con el archivo manipulado');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Registro: el modo práctica no escribe y la copia lo incluye', async () => {
    const t = await abrir();
    await t.tab('manual'); await t.click('vista-manual [data-m="sec"][data-v="tut"]'); await t.click('vista-manual [data-m="empezar"]', 150);
    const n = t.ev('Registro.lista.length');
    await t.tab('var'); await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola[0].uid')}"]`);
    ok(t.ev('Registro.lista.length') === n, 'La práctica escribe en el registro');
    await t.tab('manual'); await t.click('vista-manual [data-m="leccion"][data-v="12"]'); await t.click('vista-manual [data-m="terminar"]', 200);
    t.ev('window.__dl = []; descargar = (n, x) => __dl.push([n, x]);');
    await t.tab('datos'); await t.click('vista-datos [data-accion="exp-copia"]', 80);
    const c = JSON.parse(t.ev('__dl.at(-1)[1]'));
    ok(Array.isArray(c.registro) && c.registro.length === t.ev('Registro.lista.length') && c.proyecto?.equipo, 'La copia no incluye registro y equipo');
    await t.tab('informes');
    const css = [...t.d.querySelectorAll('style')].map(s => s.textContent).join('');
    const esc = c => c.replace(/([!:.\[\]\/%#()+])/g, '\\$1').replace(/,/g, '\\2c ').replace(/^(\d)/, '\\3$1');
    const faltan = [...new Set([...t.d.querySelectorAll('vista-informes [class], barra-estado [class]')].flatMap(e => [...e.classList]))].filter(c => !css.includes('.' + esc(c)));
    ok(!faltan.length, 'Clases sin estilo en Informes: ' + faltan.join(' '));
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
