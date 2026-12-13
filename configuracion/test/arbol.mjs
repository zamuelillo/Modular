// Fase B: Árbol de configuración (modelo maestro, proyección al Trader, importación, revisiones).
export default async function ({ abrir, prueba, ok, wait }) {
  const uidDe = (t, c) => t.ev(`Arbol.porCodigo(Store.arbol, "${c}").uid`);

  await prueba('Árbol: nace de la línea base, con ids estables y sin cambios pendientes', async () => {
    const t = await abrir();
    ok(t.ev('Object.keys(Store.arbol.elementos).length') === t.ev('Object.keys(Store.motor.base.nodos).length'), 'distinto nº de elementos');
    ok(t.ev('Object.values(Store.arbol.elementos).every(e => /^E\\d{4}$/.test(e.uid) && e.swap.incluido && esFis(e))'), 'ids o marcas incorrectas');
    ok(t.ev('Arbol.pendiente()') === false, 'la proyección difiere de la línea base');
    ok(t.ev('Arbol.proyectar(Store.arbol).errores.length') === 0, 'la proyección tiene errores');
    ok(t.ev('Store.arbol.revisiones.length') === 0 && t.ev('Store.arbol.rev') === 1, 'revisión inicial inesperada');
    await t.tab('arbol');
    ok(/Árbol de configuración/.test(t.txt('#pestanas')) && !/Edición línea base/.test(t.txt('#pestanas')), 'pestañas incorrectas');
    ok(t.d.querySelectorAll('vista-arbol [data-fila]').length === t.ev('Object.keys(Store.arbol.elementos).length'), 'el árbol no pinta todas las filas');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Árbol: excluir un elemento del SWaP lo saca del Trader pero no del árbol', async () => {
    const t = await abrir();
    const masa0 = t.ev('M.metricas(Store.motor.state).masa');
    await t.tab('arbol');
    const u = uidDe(t, 'AVI-PL-01');
    await t.set(`vista-arbol [data-tick="${u}"]`, false, 60);
    ok(/Revisión de impacto|Excluir 1 elemento/.test(t.txt('vista-arbol')) && t.ev('Arbol.porCodigo(Store.arbol, "AVI-PL-01").swap.incluido') === true, 'excluir no pide revisar el impacto antes');
    await t.click('vista-arbol [data-accion="pend-ok"]', 60);
    ok(t.txt('vista-arbol').includes('1 cambio(s) sin publicar') || /cambio\(s\) sin publicar/.test(t.txt('vista-arbol')), 'no detecta el cambio pendiente');
    await t.click('vista-arbol [data-accion="publicar"]', 150);
    ok(t.ev('!Store.motor.base.nodos["AVI-PL-01"]') && t.ev('Store.motor.state.nodos["AVI-PL-01"] === undefined'), 'sigue en el Trader');
    ok(t.ev('Arbol.porCodigo(Store.arbol, "AVI-PL-01").swap.incluido') === false, 'desaparece del árbol o conserva la marca');
    ok(t.ev('M.metricas(Store.motor.state).masa') < masa0, 'la masa no baja al excluirlo');
    ok(t.txt('vista-arbol').includes('fuera de SWaP'), 'no se ve como fuera de SWaP');
    // volver a incluirlo recupera sus datos
    await t.set(`vista-arbol [data-tick="${u}"]`, true, 60);
    await t.click('vista-arbol [data-accion="publicar"]', 150);
    ok(t.ev('Store.motor.base.nodos["AVI-PL-01"]?.masa_g') === 120, 'al volver a incluirlo se pierden sus datos');
    ok(t.ev('Store.arbol.revisiones.length') === 2 && t.ev('Store.arbol.revisiones.at(-1).lb') === 'LB-003', 'revisiones/LB incorrectas');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Árbol: un elemento incompleto impide publicar y no se asumen ceros', async () => {
    const t = await abrir();
    await t.tab('arbol');
    const u = uidDe(t, 'AVI-PL');
    await t.click(`vista-arbol [data-accion="sel"][data-id="${u}"]`);
    await t.click('vista-arbol [data-accion="add-hijo"]', 60);
    ok(t.$('vista-arbol [data-nuevo]') && t.ev('Object.keys(Store.arbol.elementos).length') === 40, '«＋ Hijo» no debe crear nada sin confirmar');
    await t.click('vista-arbol [data-accion="nuevo-ok"]', 60);
    const n = t.ev('Object.values(Store.arbol.elementos).at(-1).uid');
    await t.set(`vista-arbol [data-tick="${n}"]`, true, 60);
    ok(t.txt('vista-arbol').includes('INCOMPLETO'), 'no marca el elemento como incompleto');
    ok(t.$('vista-arbol [data-accion="publicar"]').disabled, 'permite publicar con datos incompletos');
    ok(/faltan datos SWaP \(masa_g, x_mm, y_mm, z_mm, volumen_m3\)/.test(t.txt('vista-arbol')), 'no lista los datos que faltan');
    for (const [c, v] of [['masa_g', '42'], ['x_mm', '100'], ['y_mm', '0'], ['z_mm', '0'], ['volumen_m3', '0,05']]) await t.set(`vista-arbol input[data-e="${c}"]`, v);
    ok(!t.$('vista-arbol [data-accion="publicar"]').disabled, 'no se puede publicar con los datos completos');
    await t.click('vista-arbol [data-accion="publicar"]', 150);
    ok(t.ev('Store.motor.base.nodos["AVI-PL-001"]?.masa_g') === 42, 'el componente nuevo no llega al Trader');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Árbol: elementos lógicos y documentales no entran en SWaP y no se borra lo que tiene hijos', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(() => {
      const a = Store.arbol, u = Arbol.uidNuevo(a);
      a.elementos[u] = { uid: u, codigo: 'DOC-001', nombre: 'Especificación', tipo: 'DOC', padre: null, swap: Arbol.swapVacio(false) };
      const antes = Arbol.pendiente();
      const r = Arbol.desdeTexto(a, 'DOC-002;Anexo;DOCUMENTAL;DOC-001;NO\\nDOC-003;Otro;LOGICO;DOC-999;NO\\nMAL CODIGO;x;FISICO;;SI');
      return { antes, errores: r.errores.length, nuevos: r.nuevos, hijo: Arbol.porCodigo(a, 'DOC-002').padre === u, pend: Arbol.pendiente() };
    })()`);
    ok(r.antes === false && r.pend === false, 'añadir documentos modifica el Trader');
    ok(r.nuevos === 2 && r.errores === 2 && r.hijo, 'importación: ' + JSON.stringify(r));
    t.ev(`Store.emit('arbol')`); await wait(60); await t.tab('arbol');
    await t.click(`vista-arbol [data-codigo="DOC-001"]`);
    await t.click('vista-arbol [data-accion="del"]'); await t.click('vista-arbol [data-accion="del"]', 60);
    ok(t.ev('!!Arbol.porCodigo(Store.arbol, "DOC-001")') && /tiene elementos dentro/.test(t.txt('vista-arbol')), 'permite borrar un elemento con hijos');
    ok(t.d.querySelector(`vista-arbol [data-tick="${uidDe(t, 'DOC-001')}"]`).disabled, 'se puede marcar un documento como SWaP');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Árbol: a más de 3 niveles los componentes cuelgan del subsistema y se avisa', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(() => {
      const a = Store.arbol, sub = Arbol.porCodigo(a, 'AVI-COM'), u = Arbol.uidNuevo(a), c = Arbol.porCodigo(a, 'AVI-COM-01');
      a.elementos[u] = { uid: u, codigo: 'AVI-COM-GRP', nombre: 'Grupo', tipo: 'ASSEMBLY', padre: sub.uid, swap: Arbol.swapVacio(true) };
      c.padre = u;
      const P = Arbol.proyectar(a);
      return { padre: P.mod.nodos['AVI-COM-01']?.padre, grp: !!P.mod.nodos['AVI-COM-GRP'], aviso: P.avisos.some(x => /más de 3 niveles/.test(x)), err: P.errores };
    })()`);
    ok(r.padre === 'AVI-COM' && !r.grp && r.aviso && !r.err.length, JSON.stringify(r));
    t.cerrar();
  });

  await prueba('Árbol: si la línea base cambia por otra vía, el árbol se realinea o avisa si hay cambios sin publicar', async () => {
    const t = await abrir();
    // sin cambios pendientes: se realinea solo
    t.ev(`(() => { const m = clone(mockState); m.aeronave.programa = 'PROGRAMA-NUEVO'; Store.cargarBase(m, 'OTRA.csv'); })()`); await wait(50);
    ok(t.ev('Store.arbol.desalineada') === false && t.ev('Store.arbol.aeronave.programa') === 'PROGRAMA-NUEVO' && t.ev('Arbol.pendiente()') === false, 'no se realinea sin cambios pendientes'); 
    // con cambios pendientes: avisa y conserva
    await t.tab('arbol'); await t.click('vista-arbol [data-sec="aero"]'); await t.set('vista-arbol [data-aero="mtow_g"]', '5100');
    t.ev(`(() => { const m = clone(mockState); m.aeronave.mtow_g = 5500; Store.cargarBase(m, 'OTRA2.csv'); })()`); await wait(60);
    ok(t.ev('Store.arbol.desalineada') === true && t.ev('Store.arbol.aeronave.mtow_g') === 5100, 'no avisa o pierde los cambios del árbol');
    await t.tab('arbol');
    ok(/ha cambiado fuera de esta pestaña/.test(t.txt('vista-arbol')), 'no muestra el aviso de desalineación');
    await t.click('vista-arbol [data-accion="importar-trader"]', 60);
    ok(t.ev('Store.arbol.desalineada') === false && t.ev('Store.arbol.aeronave.mtow_g') === t.ev('Store.motor.base.aeronave.mtow_g'), 'no trae la base del Trader');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Árbol: CSV de ida y vuelta y revisiones restaurables', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(() => {
      const a = Store.arbol, csv = Arbol.aCSV(a);
      const b = Arbol.desdeBase(Store.motor.base);
      const u = Arbol.uidNuevo(a); a.elementos[u] = { uid: u, codigo: 'X-1', nombre: 'Tmp', tipo: 'FUNC', padre: null, swap: Arbol.swapVacio(false) };
      const rr = Arbol.desdeTexto(b, csv);
      const mismo = JSON.stringify(Arbol.proyectar(b).mod.nodos) === JSON.stringify(Arbol.proyectar(Arbol.desdeBase(Store.motor.base)).mod.nodos);
      Arbol.revisar(a, 'prueba'); const rev = a.rev, n = Object.keys(a.elementos).length;
      delete a.elementos[u]; Arbol.restaurarRevision(a, rev);
      return { lineas: csv.split('\\n').length, errores: rr.errores.length, mismo, vuelve: !!Arbol.porCodigo(a, 'X-1'), n, n2: Object.keys(a.elementos).length };
    })()`);
    ok(r.errores === 0 && r.mismo, 'el CSV exportado no se reimporta igual: ' + JSON.stringify(r));
    ok(r.vuelve && r.n === r.n2, 'la revisión no restaura el árbol: ' + JSON.stringify(r));
    t.cerrar();
  });

  await prueba('Árbol: copia de seguridad conserva el árbol', async () => {
    const t = await abrir();
    t.ev(`Object.values(Store.arbol.elementos)[0].nombre = 'RENOMBRADO'; Arbol.guardar()`); await wait(80);
    t.ev('window.__dl = []; descargar = (n, x) => __dl.push([n, x]);');
    await t.tab('datos'); await t.click('vista-datos [data-accion="exp-copia"]', 100);
    const c = JSON.parse(t.ev('__dl.at(-1)?.[1] || "null"'));
    ok(c?.arbol?.elementos && Object.values(c.arbol.elementos).some(e => e.nombre === 'RENOMBRADO'), 'la copia no incluye el árbol');
    t.cerrar();
  });

  await prueba('Alcance: excluir deja el resultado PARCIAL, propone cómo resolverlo y se puede declarar fuera de alcance', async () => {
    const t = await abrir();
    await t.tab('arbol');
    const u = uidDe(t, 'AVI-PL-01');
    await t.set(`vista-arbol [data-tick="${u}"]`, false, 60); await t.click('vista-arbol [data-accion="pend-ok"]', 60);
    await t.click('vista-arbol [data-accion="publicar"]', 150);
    ok(t.ev('Arbol.alcance().parcial') === true && t.ev('Arbol.alcance().pendientes[0].codigo') === 'AVI-PL-01', 'no detecta el resultado parcial');
    ok(/PARCIAL/.test(t.txt('barra-estado')), 'la cabecera no avisa del resultado parcial');
    await t.tab('resumen'); ok(t.d.querySelector('dashboard-arbitro [data-alcance-parcial]'), 'el Resumen no avisa');
    await t.tab('config');
    const txt = t.txt('vista-configuracion');
    ok(/RESULTADO PARCIAL/.test(txt) && /AVI-PL-01/.test(txt) && /Propuesta: incluirlo/.test(txt) && /no equivalen a cumplimiento global/.test(txt), 'el Trader no explica ni propone: ' + txt.slice(0, 200));
    // sin motivo no se declara
    await t.click(`vista-configuracion [data-accion="fuera-t"][data-id="${u}"]`, 60);
    ok(t.ev('Arbol.alcance().parcial') === true, 'se declara fuera de alcance sin motivo');
    await t.set(`vista-configuracion [data-motivo="${u}"]`, 'Se define en la fase C'); await t.click(`vista-configuracion [data-accion="fuera-t"][data-id="${u}"]`, 80);
    ok(t.ev('Arbol.alcance().parcial') === false && t.ev('Arbol.alcance().fuera.length') === 1, 'no queda declarado fuera de alcance');
    ok(!/PARCIAL/.test(t.txt('barra-estado')), 'sigue el aviso parcial tras declararlo');
    ok(t.ev(`Registro.lista.some(e => e.tipo === 'ALCANCE' && /AVI-PL-01/.test(e.detalle))`), 'no queda en el registro');
    // reincorporar y resolver incluyéndolo
    await t.click(`vista-configuracion [data-accion="dentro-t"][data-id="${u}"]`, 80);
    ok(t.ev('Arbol.alcance().parcial') === true, 'reincorporar no vuelve a pendiente');
    await t.click(`vista-configuracion [data-accion="inc-pub"][data-id="${u}"]`, 200);
    ok(t.ev('Arbol.alcance().parcial') === false && t.ev('!!Store.motor.base.nodos["AVI-PL-01"]'), 'incluir y publicar no resuelve el alcance');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Alcance: revisión de impacto con ECO y pruebas, y selección masiva de ramas', async () => {
    const t = await abrir();
    await t.tab('arbol');
    const ef = t.ev(`(() => { const e = Arbol.efecto(Store.arbol, ['EST-FUS', 'EST-FUS-01', 'EST-FUS-02', 'EST-FUS-03'].map(c => Arbol.porCodigo(Store.arbol, c).uid), false); return { n: e.n, eco: e.eco.length, pruebas: e.pruebas.length, ok: !!(e.k0 && e.k1), dm: e.k0.masa - e.k1.masa }; })()`);
    ok(ef.n === 4 && ef.ok && ef.dm === 770 && ef.eco >= 1 && ef.pruebas >= 1, 'efecto de excluir EST-FUS: ' + JSON.stringify(ef));
    await t.click('vista-arbol [data-codigo="EST-FUS"]');
    await t.click('vista-arbol [data-accion="rama"][data-modo="excluir"]', 60);
    const card = t.txt('vista-arbol [role="alertdialog"]');
    ok(/Excluir 4 elemento/.test(card) && /ECO que tocan/.test(card) && /Pruebas V&V/.test(card) && /parcial/.test(card), 'la revisión de impacto no informa: ' + card.slice(0, 250));
    await t.click('vista-arbol [data-accion="pend-no"]', 40);
    ok(t.ev('Arbol.porCodigo(Store.arbol, "EST-FUS-01").swap.incluido') === true, 'cancelar aplica el cambio');
    await t.click('vista-arbol [data-accion="rama"][data-modo="excluir"]', 40); await t.click('vista-arbol [data-accion="pend-ok"]', 60);
    ok(t.ev('["EST-FUS","EST-FUS-01","EST-FUS-02","EST-FUS-03"].every(c => !Arbol.porCodigo(Store.arbol, c).swap.incluido)'), 'la rama no se excluye entera');
    await t.click('vista-arbol [data-accion="rama"][data-modo="incluir"]', 40); await t.click('vista-arbol [data-accion="pend-ok"]', 60);
    ok(t.ev('Arbol.pendiente()') === false, 'excluir e incluir la misma rama deja cambios pendientes');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Alcance: un conjunto con datos propios y elementos dentro no suma dos veces', async () => {
    const t = await abrir();
    const r = t.ev(`(() => { const a = Store.arbol, c = Arbol.porCodigo(a, 'AVI-COM'); c.swap.masa_g = 999; const P = Arbol.proyectar(a); return { aviso: P.avisos.some(x => /no se suma dos veces/.test(x)), masa: M.metricas(P.mod).masa, base: M.metricas(Store.motor.base).masa }; })()`);
    ok(r.aviso && r.masa === r.base, 'doble conteo: ' + JSON.stringify(r));
    t.cerrar();
  });
}
