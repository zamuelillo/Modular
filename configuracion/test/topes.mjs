// Topes que el Trader asume de Requisitos (04c-topes.js).
export default async function ({ abrir, prueba, ok, wait }) {
  const tope = (id, valor, origen = '') => ({ ref: 'req:' + id, id, rev: 3, valor, origen });
  const con = async (T, o = {}) => {
    const t = await abrir();
    t.poner = v => { t.w.VERTICE_CFG = { topes: () => v, vinculos: () => o.vinculos || {}, candidatos: () => [], esCCB: () => true, puedeEditar: () => o.editar !== false, equipo: () => [], activa: () => null }; };
    t.poner(T); return t;
  };
  const T = (aeronave = {}, sistemas = [], avisos = []) => ({ aeronave, sistemas, avisos });

  await prueba('Topes: asumir un límite crea una línea base, una sola vez, y conserva ECO y cesiones', async () => {
    const t = await con(T());
    t.ev(`Store.aplicar(Store.cola[0])`);
    t.ev(`Store.mutar(m => { m.state.nodos.EST.asignacion_g -= 7; m.state.nodos.AVI.asignacion_g += 7; })`);
    const n = t.ev('Store.proyecto.lbSeq'), h = t.ev('Store.motor.historial.length');
    ok(h === 1, 'la ECO de prueba no se aplicó');
    t.poner(T({ mtow_g: tope('U', 12000) }));
    ok(t.ev('Store.asumirLimites()') === 1, 'debe asumir un cambio');
    ok(t.ev('Store.motor.base.aeronave.mtow_g') === 12000 && t.ev('Store.motor.state.aeronave.mtow_g') === 12000 && t.ev('Store.motor.historial[0].state.aeronave.mtow_g') === 12000, 'MTOW no asumido en base, estado e historial');
    ok(t.ev('Store.motor.historial.length') === h && t.ev('Store.motor.state.nodos.AVI.asignacion_g - Store.motor.base.nodos.AVI.asignacion_g') === 7, 'se perdió la ECO o la cesión');
    ok(t.ev('Store.asumirLimites()') === 0 && t.ev('Store.proyecto.lbSeq') === n + 1, 'repetirlo no debe crear otra línea base');
    ok(/MTOW: 5000 → 12\.000 g \(U rev 3\)/.test(t.ev('Registro.lista.map(e => e.detalle).join("\\n")')), 'el registro no cita el requisito');
    ok(!t.ev('Arbol.pendiente()') && !t.ev('Store.arbol.desalineada') && t.ev('Store.arbol.aeronave.mtow_g') === 12000, 'el árbol no quedó alineado');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
  await prueba('Topes: las ediciones del árbol sin publicar se conservan', async () => {
    const t = await con(T({ mtow_g: tope('U', 12000) }));
    t.ev(`Arbol.porCodigo(Store.arbol, 'EST-FUS-01').swap.masa_g = 160`);
    t.ev('Store.asumirLimites()');
    ok(t.ev(`Arbol.porCodigo(Store.arbol, 'EST-FUS-01').swap.masa_g`) === 160 && t.ev('Arbol.pendiente()') && !t.ev('Store.arbol.desalineada'), 'la edición se perdió o quedó desalineada');
    ok(t.ev('Arbol.publicar().cambios.length') === 1, 'solo debe quedar por publicar la edición'); t.cerrar();
  });
  await prueba('Topes: un límite por debajo de la masa escala con T3', async () => {
    const t = await con(T({ mtow_g: tope('U', 4000) })); t.ev('Store.asumirLimites()');
    ok(t.ev('Store.motor.esc.bloqueado') && /T3/.test(t.ev('Store.motor.esc.activos.join()')), 'no escala'); t.cerrar();
  });
  await prueba('Topes: sin leer Requisitos, sin permiso o en práctica no se cambia nada', async () => {
    let t = await con(null); ok(t.ev('Store.asumirLimites()') === 0 && t.ev('Topes.sinLeer'), 'sin leer'); t.cerrar();
    t = await con(T({ mtow_g: tope('U', 12000) }), { editar: false });
    ok(t.ev('Store.asumirLimites()') === 0 && t.ev('Store.motor.base.aeronave.mtow_g') === 5000, 'asumió sin permiso');
    await t.tab('resumen'); t.ev('Store.emit()'); await wait(60); ok(/pendiente de asumir/.test(t.d.body.textContent), 'no avisa a quien consulta'); t.cerrar();
  });
  await prueba('Topes: ni una cesión ni una asignación escrita pasan del requisito', async () => {
    const S = (masa, nodos = ['AVI']) => T({}, [{ sistema: 'AVI', nodos, topes: { masa: tope('A', masa) } }]), t = await con(S(700));
    t.ev('Store.asumirLimites()');
    ok(t.ev('Store.motor.state.nodos.AVI.asignacion_g') === 700, 'la asignación de 740 g debe bajar al tope de 700');
    t.poner(S(720));
    t.ev(`Store.motor.state.nodos['AVI-FCS-01'].masa_g += 100; Store.mutar(m => m.recalcularTrading())`);   // 780 g en AVI
    t.ev(`Store.mutar(m => m.ceder('EST', 'AVI', 1000))`);
    ok(t.ev('Store.motor.state.nodos.AVI.asignacion_g') === 720, 'la cesión debe parar en 720 y da ' + t.ev('Store.motor.state.nodos.AVI.asignacion_g'));
    ok(/tope.*A.*faltan 60/.test(t.ev('Store.motor.log.map(l => l.msg).join("\\n")')), 'no dice cuánto falta');
    t.ev(`Store.mutar(m => m.autoTrading())`); ok(t.ev('Store.motor.state.nodos.AVI.asignacion_g') === 720, 'el automático pasa del tope');
    t.ev(`(() => { const m = clone(mockState); m.nodos.AVI.asignacion_g = 900; Store.cargarBase(m, 'X.csv'); })()`);
    ok(t.ev('Store.motor.base.nodos.AVI.asignacion_g') === 720, 'la carga por CSV pasa del tope');
    await t.tab('arbol'); await t.click('vista-arbol [data-codigo="AVI"]'); await t.set('vista-arbol [data-e="asignacion_g"]', '999', 60);
    ok(t.ev(`Arbol.porCodigo(Store.arbol, 'AVI').swap.asignacion_g`) === 720 && /720 g \(A rev 3\)/.test(t.txt('vista-arbol')), 'el árbol admite más que el tope');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
  await prueba('Topes: un sistema repartido en dos elementos comparte el tope', async () => {
    const t = await con(T({}, [{ sistema: 'X', nodos: ['EST', 'AVI'], topes: { masa: tope('X', 1180) } }])); t.ev('Store.asumirLimites()');
    const s = t.ev('Store.motor.base.nodos.EST.asignacion_g + Store.motor.base.nodos.AVI.asignacion_g');
    ok(Math.abs(s - 1180) < 1e-6, 'suman ' + s); t.cerrar();
  });
  await prueba('Topes: el campo con requisito no se edita en el árbol ni en el asistente', async () => {
    const t = await con(T({ mtow_g: tope('U', 12000) }), { vinculos: { mtow_g: 'req:U' } }); t.ev('Store.asumirLimites()');
    await t.tab('arbol'); await t.click('vista-arbol [data-sec="aero"]');
    ok(t.$('vista-arbol [data-aero="mtow_g"]').disabled && !t.$('vista-arbol [data-aero="cdg_ideal_pct"]').disabled, 'árbol');
    await t.tab('asistente'); t.ev(`(() => { const v = document.querySelector('vista-asistente'); v.S.paso = 1; v.render(); })()`); await wait(40);
    ok(t.$('vista-asistente [data-a="mtow_g"]').disabled && t.$('vista-asistente [data-a="mtow_g"]').value === '12000', 'asistente');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
