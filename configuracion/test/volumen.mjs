// Volumen (fase F): modelo, conversión de datos antiguos, CSV, trading de volumen, T8 y unidades.
export default async function ({ abrir, prueba, ok, wait }) {
  const cerca = (a, b) => Math.abs(a - b) < 1e-9;

  await prueba('Volumen: demo, conversión de sesiones y CSV antiguos', async () => {
    const t = await abrir();
    ok(cerca(t.ev('M.metricas(Store.motor.state).vol'), 0.0101) && cerca(t.ev('M.metricas(Store.motor.state).volMax'), 0.0109), 'Volúmenes de la demo');
    ok(t.ev('Store.motor.tradingVol.estado') === 'INACTIVO' && t.ev('Store.motor.esc.nivelActual') === 'L2', 'La demo no nace en L2');
    // Sesión de una versión anterior (sin campos de volumen ni mercado de volumen)
    const r = t.ev(`(() => { const o = clone(Store.sesion()); delete o.motor.tradingVol;
      for (const m of [o.motor.base, o.motor.state]) { delete m.aeronave.volumenMax_m3; for (const n of Object.values(m.nodos)) { delete n.volumen_m3; delete n.asignacion_vol_m3; } }
      const okc = Store.cargarSesion(o); const k = M.metricas(Store.motor.state);
      return JSON.stringify({ okc, tv: Store.motor.tradingVol.estado, vol: k.vol, max: k.volMax, err: M.validar(Store.motor.state).errores.length }); })()`);
    ok(r === JSON.stringify({ okc: true, tv: 'INACTIVO', vol: 0, max: 0, err: 0 }), 'Conversión de sesión antigua: ' + r);
    // CSV antiguo sin volumen y CSV con columnas en litros
    const base = 'tipo;id;nombre;padre;masa_g;asignacion_g;x_mm;valor\nAERONAVE;mtow_g;;;;;;1000\nAERONAVE;longitud_referencia_mm;;;;;;1000\nAERONAVE;cdg_ideal_pct;;;;;;50\nAERONAVE;cdg_tolerancia_pct;;;;;;5\nSISTEMA;S1;Sis;;;900;;\n';
    const viejo = t.ev(`JSON.stringify((r => r.modelo && { e: r.errores, v: r.modelo.nodos.C1.volumen_m3, max: r.modelo.aeronave.volumenMax_m3 })(LineaBase.desdeCSV(${JSON.stringify(base + 'COMPONENTE;C1;Comp;S1;800;;500;\n')})))`);
    ok(viejo === JSON.stringify({ e: [], v: 0, max: 0 }), 'CSV antiguo: ' + viejo);
    const litros = (base.replace('x_mm;valor', 'x_mm;valor;volumen_l;asignacion_vol_l').replace('SISTEMA;S1;Sis;;;900;;', 'SISTEMA;S1;Sis;;;900;;;;3')) + 'AERONAVE;volumen_max_l;;;;;;3\nCOMPONENTE;C1;Comp;S1;800;;500;;2;\n';
    const l = JSON.parse(t.ev(`JSON.stringify((r => ({ e: r.errores, m: r.modelo && [r.modelo.nodos.C1.volumen_m3, r.modelo.nodos.S1.asignacion_vol_m3, r.modelo.aeronave.volumenMax_m3] }))(LineaBase.desdeCSV(${JSON.stringify(litros)})))`));
    ok(l.m && cerca(l.m[0], 0.002) && cerca(l.m[1], 0.003) && cerca(l.m[2], 0.003), 'CSV en litros: ' + JSON.stringify(l));
    // Ida y vuelta por CSV
    const rt = t.ev(`(() => { const r = LineaBase.desdeCSV(LineaBase.aCSV(mockState)); return !!r.modelo && Object.values(mockState.nodos).every(n => n.tipo !== 'COMPONENTE' || Math.abs(r.modelo.nodos[n.id].volumen_m3 - n.volumen_m3) < 1e-12) && r.modelo.nodos.EST.asignacion_vol_m3 === 0.0058 && r.modelo.aeronave.volumenMax_m3 === 0.0109; })()`);
    ok(rt === true, 'Ida y vuelta por CSV pierde el volumen');
    // Variaciones en litros
    const vl = t.ev(`Variaciones.desdeCSV('eco;titulo;accion;objetivo;atributo;op;valor\\nE1;t;MOD;AVI-COM-01;volumen_l;+;0,3', Store.motor.state).deltas[0].cambios[0].valor`);
    ok(cerca(vl, 0.0003), 'Variación en litros: ' + vl);
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Volumen: trading independiente (T6), T8 y enclavamiento', async () => {
    const t = await abrir();
    t.ev(`Store.encolar({ id: 'ECO-V1', titulo: 'Datalink más voluminoso', cambios: [{ accion: 'MOD', objetivo: 'AVI-COM-01', atributo: 'volumen_m3', op: '+', valor: 0.0003 }] })`); await wait(30);
    await t.tab('var');
    await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.at(-1).uid')}"]`);
    ok(t.ev('Store.motor.tradingVol.estado') === 'ABIERTO' && t.ev('Store.motor.trading.estado') === 'INACTIVO', 'El déficit de volumen no abre solo su mercado');
    ok(t.ev('Store.motor.esc.nivelActual') === 'L1' && !t.ev('Store.motor.esc.bloqueado') && t.ev('Store.motor.esc.activos.some(x => x.includes("T6"))'), 'T6 no lleva a L1 sin enclavar');
    await t.tab('resumen');
    ok(/Trading de volumen entre sistemas/.test(t.txt('dashboard-arbitro')), 'No aparece el panel de trading de volumen');
    await t.click('dashboard-arbitro [data-accion="auto"][data-mag="vol"]');
    ok(t.ev('Store.motor.tradingVol.estado') === 'RESUELTO' && t.ev('Store.motor.esc.nivelActual') === 'L2', 'Auto-cubrir de volumen no resuelve');
    ok(cerca(t.ev('M.metricas(Store.motor.state).sistemas.find(s => s.id === "AVI").asigVol'), 0.0018), 'La cesión de volumen no llega a Aviónica');
    // T8: volumen total por encima del máximo
    t.ev(`Store.encolar({ id: 'ECO-V2', titulo: 'Motor voluminoso', cambios: [{ accion: 'MOD', objetivo: 'PRO-MOT-01', atributo: 'volumen_m3', op: '+', valor: 0.002 }] })`); await wait(30);
    const val = t.ev(`Store.valorar([Store.cola.at(-1).delta])`);
    ok(val.nivelOpt === 'L0' && val.activos.some(x => x.includes('T8')), 'La valoración no detecta T8');
    await t.tab('var'); await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${t.ev('Store.cola.at(-1).uid')}"]`);
    ok(t.ev('Store.motor.esc.bloqueado && Store.motor.esc.nivel') === 'L0', 'T8 no enclava en L0');
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="revertir"]');
    ok(t.ev('Store.motor.tradingVol.estado') === 'RESUELTO' && t.ev('M.metricas(Store.motor.state).vol') < 0.0109, 'Revertir no restaura el volumen');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Volumen: selector m³/L en pantalla sin cambiar los datos', async () => {
    const t = await abrir();
    await t.click('barra-estado [data-uv="L"]');
    ok(t.ev('UV.u') === 'L' && /L/.test(t.txt('barra-estado')), 'No cambia a litros');
    await t.tab('arbol'); await t.click('vista-arbol [data-codigo="EST-FUS-01"]');
    ok(t.$('vista-arbol input[data-e="volumen_m3"]').value === '0.4', 'El árbol no muestra litros: ' + t.$('vista-arbol input[data-e="volumen_m3"]').value);
    await t.set('vista-arbol input[data-e="volumen_m3"]', '0,5');
    ok(cerca(t.ev('Object.values(Store.arbol.elementos).find(e => e.codigo === "EST-FUS-01").swap.volumen_m3'), 0.0005), 'El árbol no guarda en m³');
    await t.click('vista-arbol [data-accion="importar-trader"]');
    t.ev(`Store.proponer('AVI-COM-01', 'volumen_m3')`); await wait(50);
    await t.set('panel-simulador [data-l="0"][data-k="valor"]', '0,1', 400);
    await t.click('panel-simulador [data-accion="form-encolar"]');
    ok(cerca(t.ev('Store.cola.at(-1).delta.cambios[0].valor'), 0.0001), 'La variación no se guarda en m³: ' + t.ev('Store.cola.at(-1).delta.cambios[0].valor'));
    await t.click('barra-estado [data-uv="m3"]');
    await t.tab('arbol'); await t.click('vista-arbol [data-codigo="EST-FUS-01"]');
    ok(t.$('vista-arbol input[data-e="volumen_m3"]').value === '0.0004', 'No vuelve a m³');
    ok(cerca(t.ev('Store.motor.base.nodos["EST-FUS-01"].volumen_m3'), 0.0004), 'Los datos cambiaron con la unidad');
    // Asistente: volumen máximo escrito en litros
    await t.click('barra-estado [data-uv="L"]');
    await t.tab('asistente'); await t.click('vista-asistente [data-accion="demo"]'); await t.click('vista-asistente [data-paso="1"]');
    await t.set('vista-asistente [data-a="volumen_max_m3"]', '12');
    ok(cerca(t.ev('Store.asistente.m.aeronave.volumenMax_m3'), 0.012), 'El asistente no convierte el volumen máximo');
    await t.click('vista-asistente [data-paso="3"]'); await t.set('vista-asistente [data-n="PRO-MOT-01"][data-c="volumen_m3"]', '3');
    ok(t.checks().some(c => /déficit de volumen/.test(c)), 'El asistente no detecta el déficit de volumen: ' + t.checks());
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
