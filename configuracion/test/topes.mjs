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
    await t.tab('resumen'); t.ev('Store.emit()'); await wait(150); ok(/pendiente de asumir/.test(t.d.body.textContent), 'no avisa a quien consulta'); t.cerrar();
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

  /* ---- La variación que no cabe es una solicitud al requisito ---- */
  const eco = (id, g, nodo = 'EST-FUS-01') => ({ id, titulo: id, cambios: [{ accion: 'MOD', objetivo: nodo, atributo: 'masa_g', op: '+', valor: g }] });
  const conSolicitudes = async (Tx, o) => {
    const t = await con(Tx, o); t.env = []; t.resp = {}; t.cerradas = [];
    const poner = t.poner; t.poner = v => { poner(v); Object.assign(t.w.VERTICE_CFG, { solicitar: async l => l.map(x => { t.env.push(JSON.parse(JSON.stringify(x))); return 's' + t.env.length; }), respuesta: u => t.resp[u] || null, cerrar: async (u, r) => { t.cerradas.push(...u.map(x => [x, r.estado])); } }); };
    t.poner(Tx); t.ev('Store.asumirLimites()'); t.ev('Store.cola = []');
    t.encolar = d => { t.ev(`Store.encolar(${JSON.stringify(d)})`); return `Store.cola.find(i => i.delta.id === '${d.id}')`; };
    return t;
  };
  await prueba('Solicitud: una ECO que pasa del requisito no se aplica, ni como CCB, y dice cuánto necesita', async () => {
    const t = await conSolicitudes(T({ mtow_g: { ...tope('U', 12000), origen: 'N-01' } })), it = t.encolar(eco('E1', 9000)), masa = t.ev('M.metricas(Store.motor.state).masa');
    const [r, ...mas] = JSON.parse(t.ev(`JSON.stringify(Store.valorar([${it}.delta]).requisitos)`));
    ok(!mas.length && r.id === 'U' && r.codigo === 'AERONAVE' && r.magnitud === 'masa' && r.limite === 12000 && r.origen === 'N-01' && Math.abs(r.necesario - masa - 9000) < 0.1, JSON.stringify(r));
    t.ev(`Store.aplicar(${it})`);
    ok(t.ev(`${it}.estado`) !== 'APLICADO' && t.ev('Store.motor.historial.length') === 0 && t.ev(`${it}.resultado.requisitos.length`) === 1, 'se aplicó');
    await t.tab('var'); ok(/U.*12\.000 g/.test(t.txt('panel-simulador')) && /N-01/.test(t.txt('panel-simulador')), 'no explica el requisito');
    t.$('panel-simulador [data-motivo-req]').value = 'Batería mayor'; await t.click('panel-simulador [data-accion="solicitar"]', 80);
    ok(t.ev(`${it}.estado`) === 'EN_ESPERA' && t.env.length === 1 && t.env[0].motivo === 'Batería mayor' && t.env[0].eco === 'E1' && t.env[0].actual === 12000, 'no se envió: ' + JSON.stringify(t.env));
    ok(t.ev('Store.sesion().cola[0].solicitudes.join()') === 's1' && t.ev('Store.sesion().cola[0].estado') === 'EN_ESPERA', 'la sesión no lo conserva');
    // aprobado por menos: sigue en espera · ilegible: nada cambia · por lo pedido: pendiente y aplicable
    t.poner(T({ mtow_g: tope('U', 12500) })); t.ev('Store.asumirLimites(); Store.revisarEsperas()'); ok(t.ev(`${it}.estado`) === 'EN_ESPERA', 'menos de lo pedido no la desbloquea');
    t.poner(null); t.ev('Store.revisarEsperas()'); ok(t.ev(`${it}.estado`) === 'EN_ESPERA', 'ilegible'); t.ev(`Store.aplicar(${it})`); ok(t.ev('Store.motor.historial.length') === 0, 'aplicada sin poder comprobar');
    t.poner(T({ mtow_g: tope('U', t.env[0].necesario) })); t.ev('Store.asumirLimites(); Store.revisarEsperas()'); ok(t.ev(`${it}.estado`) === 'PENDIENTE' && String(t.cerradas) === 's1,aceptada', 'no vuelve a pendiente');
    t.ev(`Store.aplicar(${it})`); ok(t.ev(`${it}.estado`) === 'APLICADO', 'no se aplica'); ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
  await prueba('Solicitud: rechazada por Requisitos con su motivo', async () => {
    const t = await conSolicitudes(T({ mtow_g: tope('U', 12000) })), it = t.encolar(eco('E1', 9000));
    await t.ev(`Store.solicitar(${it}, 'x')`); t.resp.s1 = { estado: 'rechazada', texto: 'El cliente no lo admite' }; t.ev('Store.revisarEsperas()');
    ok(t.ev(`${it}.estado`) === 'RECHAZADA_REQ' && t.ev(`${it}.motivoReq`) === 'El cliente no lo admite', 'estado'); await t.tab('var');
    ok(/El cliente no lo admite/.test(t.txt('panel-simulador')), 'no enseña el motivo');
    await t.click('panel-simulador [data-accion="quitar"]'); ok(!t.cerradas.length, 'ya estaba cerrada'); t.cerrar();
  });
  await prueba('Solicitud: reducir un exceso se puede; dos que caben sueltas y no juntas, no', async () => {
    let t = await conSolicitudes(T({ mtow_g: tope('U', 4000) })), it = t.encolar(eco('BAJA', -20));
    ok(t.ev('Store.motor.esc.bloqueado') && t.ev(`Store.valorar([${it}.delta]).requisitos.length`) === 0, 'debe estar escalado y sin requisitos afectados');
    t.ev(`Store.aplicar(${it})`); ok(t.ev(`${it}.estado`) === 'APLICADO', 'reducir el exceso no se deja aplicar');
    it = t.encolar(eco('SUBE', 5)); t.ev(`Store.aplicar(${it})`); ok(t.ev(`${it}.estado`) !== 'APLICADO', 'empeorarlo no'); t.cerrar();
    t = await conSolicitudes(T({ mtow_g: tope('U', 12000) })); const libre = t.ev('12000 - M.metricas(Store.motor.state).masa');
    const a = t.encolar(eco('A', libre * 0.6)), b = t.encolar(eco('B', libre * 0.6)); t.ev(`Store.aplicar(${a})`);
    ok(t.ev(`${a}.estado`) === 'APLICADO', 'la primera cabe'); t.ev(`Store.motor.esc.bloqueado = false; Store.aplicar(${b})`); ok(t.ev(`${b}.estado`) !== 'APLICADO' && t.ev(`${b}.resultado.requisitos.length`) === 1, 'la segunda no'); t.cerrar();
  });
  await prueba('Solicitud: el exceso de una masa corregida en el árbol se puede pedir desde el aviso', async () => {
    const t = await conSolicitudes(T({}, [{ sistema: 'AVI', nodos: ['AVI'], topes: { masa: tope('A', 600) } }]));
    await t.tab('resumen'); t.ev('Store.emit()'); await wait(150);
    ok(/A \(rev 3\)|A rev 3/.test(t.txt('dashboard-arbitro [data-topes-exceso]')), 'no avisa');
    t.$('dashboard-arbitro [data-motivo-req]').value = 'Masa medida'; await t.click('dashboard-arbitro [data-accion="solicitar-exceso"]', 80);
    ok(t.env.length === 1 && t.env[0].ref === 'req:A' && !t.env[0].eco, JSON.stringify(t.env)); t.cerrar();
  });
}
