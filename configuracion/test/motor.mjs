// Huecos del Plan de verificación: reglas del motor, valoración acumulada, rechazos del CSV,
// edición de la línea base, restauración de copias y congelación de la configuración.
export default async function ({ abrir, prueba, ok, wait }) {
  const cerca = (a, b, e = 1e-6) => Math.abs(a - b) < e;
  const activo = (t, T) => t.ev(`Store.motor.esc.activos.some(x => x.includes('${T} ·'))`);
  const uidDe = (t, id) => t.ev(`Store.cola.find(i => i.delta.id === '${id}').uid`);
  const aplicarUid = async (t, uid) => { await t.tab('var'); await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`); };
  const aplicar = async (t, delta) => { t.ev(`Store.encolar(${JSON.stringify(delta)})`); await wait(30); await aplicarUid(t, t.ev('Store.cola.at(-1).uid')); };
  const revertirYDisponer = async (t, nota = '') => {
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="revertir"]');
    if (nota) await t.set('dashboard-arbitro [data-disp-nota]', nota);
    await t.click('dashboard-arbitro [data-accion="disposicion"]');
  };
  const subir = async (t, sel, texto, nombre) => {
    const inp = t.$(sel);
    Object.defineProperty(inp, 'files', { value: [new t.w.File([texto], nombre)], configurable: true });
    inp.dispatchEvent(new t.w.Event('change', { bubbles: true })); await wait(150);
  };
  const enL2 = t => t.ev('Store.motor.esc.nivel') === 'L2' && !t.ev('Store.motor.esc.bloqueado');

  await prueba('Motor: cesión manual limitada, cierre sin acuerdo (T1), reapertura y disposición', async () => {
    const t = await abrir();
    await aplicarUid(t, uidDe(t, 'ECO-0142'));                       // Estructuras +150 g: déficit 100 g, cubrible
    ok(t.ev('Store.motor.trading.estado') === 'ABIERTO' && activo(t, 'T0') && !t.ev('Store.motor.esc.bloqueado'), 'ECO-0142 no abre el trading en L1');
    await t.tab('resumen');
    await t.set('dashboard-arbitro input[data-ced="masa|AVI|EST"]', '1000');
    await t.click('dashboard-arbitro [data-accion="ceder"][data-donante="AVI"][data-receptor="EST"]');
    ok(t.ev('Store.motor.state.nodos.AVI.asignacion_g') === 680 && t.ev('Store.motor.state.nodos.EST.asignacion_g') === 1680, 'La cesión no se limita al margen del donante (60 g)');
    ok(cerca(t.ev('Store.motor.trading.deficit_g'), 40), 'El déficit restante no es 40 g: ' + t.ev('Store.motor.trading.deficit_g'));
    await t.click('dashboard-arbitro [data-accion="cerrar-trading"]:not([data-mag="vol"])');
    ok(t.ev('Store.motor.trading.estado') === 'FALLIDO' && activo(t, 'T1'), 'Cerrar sin acuerdo no deja FALLIDO con T1');
    ok(t.ev('Store.motor.esc.bloqueado') && t.ev('Store.motor.esc.nivel') === 'L0', 'T1 no enclava en L0');
    ok(t.$('dashboard-arbitro [data-accion="disposicion"]').disabled, 'La disposición está disponible con disparadores activos');
    await t.click('dashboard-arbitro [data-accion="reabrir"]');
    ok(t.ev('Store.motor.trading.estado') === 'ABIERTO' && t.ev('Store.motor.esc.bloqueado'), 'Reabrir no vuelve a ABIERTO o desenclava sin disposición');
    await t.click('dashboard-arbitro [data-accion="auto"]:not([data-mag="vol"])');
    ok(t.ev('Store.motor.trading.estado') === 'RESUELTO' && t.ev('Store.motor.esc.nivelActual') === 'L2', 'Auto-cubrir no resuelve tras reabrir');
    await t.set('dashboard-arbitro [data-disp-nota]', 'Acta CCB-07');
    await t.click('dashboard-arbitro [data-accion="disposicion"]');
    ok(enL2(t), 'La disposición no restaura L2');
    ok(t.ev(`Registro.lista.some(e => e.tipo === 'DISPOSICION' && e.nota === 'Acta CCB-07')`), 'La disposición no queda en el registro con su nota');
    ok(t.ev(`Registro.lista.some(e => e.tipo === 'TRADING' && e.datos?.a === 'FALLIDO')`) && t.ev(`Registro.lista.filter(e => e.tipo === 'CESION').length`) >= 2, 'Faltan entradas de trading o cesión en el registro');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Motor: MTOW (T3) con trading imposible, déficit eléctrico (T5) y margen eléctrico (T4)', async () => {
    const t = await abrir();
    await aplicar(t, { id: 'ECO-T3', titulo: 'Motor más pesado', cambios: [{ accion: 'MOD', objetivo: 'PRO-MOT-01', atributo: 'masa_g', op: '+', valor: 300 }] });
    ok(activo(t, 'T3') && activo(t, 'T1') && t.ev('Store.motor.trading.estado') === 'IMPOSIBLE', 'Superar el MTOW no activa T3 ni deja el trading IMPOSIBLE');
    ok(t.ev('Store.motor.esc.bloqueado') && t.ev('Store.motor.esc.nivel') === 'L0', 'T3 no enclava en L0');
    await revertirYDisponer(t);
    ok(enL2(t) && t.ev('M.metricas(Store.motor.state).masa') === 4800, 'Revertir y disponer no devuelve a L2 con la masa original');
    // Energía requerida en la demo: (104 − 90) W × 2 h = 28 Wh
    await aplicar(t, { id: 'ECO-T5', titulo: 'Batería pequeña', cambios: [{ accion: 'MOD', objetivo: 'ENE-BAT-01', atributo: 'capacidad_wh', op: '=', valor: 20 }] });
    ok(activo(t, 'T5') && t.ev('Store.motor.esc.bloqueado') && t.ev('Store.motor.esc.nivel') === 'L0', 'Una batería insuficiente no activa T5 en L0');
    await revertirYDisponer(t);
    ok(enL2(t), 'No vuelve a L2 tras T5');
    await aplicar(t, { id: 'ECO-T4', titulo: 'Batería justa', cambios: [{ accion: 'MOD', objetivo: 'ENE-BAT-01', atributo: 'capacidad_wh', op: '=', valor: 35 }] });
    ok(activo(t, 'T4') && !activo(t, 'T5'), 'Un margen de energía del 25 % no activa T4 (o activa T5)');
    ok(t.ev('Store.motor.esc.bloqueado') && t.ev('Store.motor.esc.nivel') === 'L1', 'T4 no enclava en L1');
    await revertirYDisponer(t);
    ok(enL2(t), 'No vuelve a L2 tras T4');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Motor: trading de volumen sin acuerdo o imposible (T7)', async () => {
    const t = await abrir();
    await aplicar(t, { id: 'ECO-V1', titulo: 'Datalink más voluminoso', cambios: [{ accion: 'MOD', objetivo: 'AVI-COM-01', atributo: 'volumen_m3', op: '+', valor: 0.0003 }] });
    ok(t.ev('Store.motor.tradingVol.estado') === 'ABIERTO', 'No abre el trading de volumen');
    await t.tab('resumen'); await t.click('dashboard-arbitro [data-accion="cerrar-trading"][data-mag="vol"]');
    ok(t.ev('Store.motor.tradingVol.estado') === 'FALLIDO' && t.ev('Store.motor.trading.estado') === 'INACTIVO', 'Cerrar sin acuerdo afecta al mercado equivocado');
    ok(activo(t, 'T7') && t.ev('Store.motor.esc.bloqueado') && t.ev('Store.motor.esc.nivel') === 'L0', 'El trading de volumen FALLIDO no activa T7 en L0');
    await revertirYDisponer(t);
    ok(enL2(t) && !activo(t, 'T7'), 'No vuelve a L2 tras T7');
    await aplicar(t, { id: 'ECO-V3', titulo: 'Datalink mucho mayor', cambios: [{ accion: 'MOD', objetivo: 'AVI-COM-01', atributo: 'volumen_m3', op: '+', valor: 0.0012 }] });
    ok(t.ev('Store.motor.tradingVol.estado') === 'IMPOSIBLE' && activo(t, 'T7') && activo(t, 'T8'), 'Un déficit mayor que el margen no deja IMPOSIBLE con T7 y T8');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Variaciones: valoración acumulada de varios ECO sin tocar el estado', async () => {
    const t = await abrir();
    const pend = t.ev(`JSON.stringify(Store.cola.filter(i => i.estado !== 'APLICADO').map(i => i.delta))`);
    const masa0 = t.ev('M.metricas(Store.motor.state).masa');
    await t.tab('var'); await t.click('panel-simulador [data-accion="valorar-acum"]');
    ok(t.ev('!!Store.acumulado'), 'No hay valoración acumulada');
    const acc = JSON.parse(t.ev('JSON.stringify(Store.acumulado)'));
    const indiv = JSON.parse(t.ev(`JSON.stringify(${pend}.map(d => Store.valorar([d])))`));
    const sumaMasa = indiv.reduce((s, v) => s + (v.despues.masa - v.antes.masa), 0);
    ok(cerca(acc.despues.masa - acc.antes.masa, sumaMasa, 1e-6), `La masa acumulada (${acc.despues.masa - acc.antes.masa}) no es la suma de los ECO (${sumaMasa})`);
    const ids = new Set(acc.invalidadas.map(x => x.id));
    ok(indiv.every(v => v.invalidadas.every(x => ids.has(x.id))), 'La acumulada no incluye todas las pruebas que invalida cada ECO');
    ok(t.ev('M.metricas(Store.motor.state).masa') === masa0 && t.ev('Store.motor.historial.length') === 0 && t.ev(`Store.cola.every(i => i.estado === 'PENDIENTE')`), 'Valorar ha cambiado el estado real');
    ok(/acumulado/i.test(t.txt('panel-simulador')), 'No se muestra el resultado acumulado');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Datos: un CSV de línea base con errores se rechaza y la línea base no cambia', async () => {
    const t = await abrir();
    const csv = t.ev('LineaBase.aCSV(Store.motor.base)'), huella0 = t.ev('sha256(JSON.stringify(Store.motor.base))');
    const fila = csv.split(/\r?\n/).find(l => l.startsWith('COMPONENTE;EST-FUS-01;'));
    const casos = [
      ['duplicado.csv', csv.trimEnd() + '\r\n' + fila, /EST-FUS-01.*duplicado/],
      ['huerfano.csv', csv.replace(/COMPONENTE;EST-FUS-01;([^;]*);EST-FUS;/, 'COMPONENTE;EST-FUS-01;$1;NOEXISTE;'), /EST-FUS-01[\s\S]*NOEXISTE|NOEXISTE[\s\S]*EST-FUS-01/],
      ['masa.csv', csv.replace(/(COMPONENTE;EST-FUS-01;[^;]*;EST-FUS;)150/, '$1ciento'), /Fila \d+.*EST-FUS-01/]
    ];
    await t.tab('datos');
    for (const [nombre, texto, re] of casos) {
      ok(texto !== csv, 'El caso ' + nombre + ' no modifica el CSV');
      await subir(t, 'vista-datos input[data-archivo="base"]', texto, nombre);
      const txt = t.txt('vista-datos');
      ok(re.test(txt) && !txt.includes(`${nombre} cargado como línea base`), `${nombre}: no se rechaza citando el elemento o la fila`);
      ok(t.ev('sha256(JSON.stringify(Store.motor.base))') === huella0, `${nombre}: la línea base ha cambiado`);
    }
    ok(t.ev('Store.motor.base.nodos["EST-FUS-01"].masa_g') === 150, 'La masa original no se conserva');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Árbol: publicar al Trader reaplica los ECO y traslada los ids renombrados', async () => {
    const t = await abrir();
    await aplicarUid(t, uidDe(t, 'ECO-0144'));                          // Datalink +30 g y +25 W, aplicado
    const nVer = t.ev('Store.versiones?.length ?? 0');
    await t.tab('arbol');
    await t.click('vista-arbol [data-codigo="EST-FUS-02"]'); await t.set('vista-arbol input[data-e="masa_g"]', '520');
    await t.click('vista-arbol [data-codigo="PRO-MOT-02"]'); await t.set('vista-arbol input[data-e="codigo"]', 'PRO-MOT-20');
    await t.click('vista-arbol [data-accion="publicar"]', 150);
    ok(t.ev('Store.motor.base.nodos["EST-FUS-02"].masa_g') === 520 && t.ev('!!Store.motor.base.nodos["PRO-MOT-20"]') && !t.ev('!!Store.motor.base.nodos["PRO-MOT-02"]'), 'La nueva línea base no recoge la masa ni el id renombrado');
    ok(t.ev('Store.motor.historial.length') === 1 && t.ev('Store.motor.state.nodos["AVI-COM-01"].masa_g') === 160 && t.ev('Store.motor.base.nodos["AVI-COM-01"].masa_g') === 130, 'El ECO aplicado no se reaplica sobre la nueva base');
    const c143 = JSON.parse(t.ev(`JSON.stringify(Store.cola.find(i => i.delta.id === 'ECO-0143').delta.cambios.map(c => c.objetivo))`));
    ok(c143.includes('PRO-MOT-20') && !c143.includes('PRO-MOT-02'), 'El ECO pendiente no usa el id renombrado: ' + c143.join(','));
    await t.tab('informes'); await t.click('vista-informes [data-i="sec"][data-v="lineas"]', 80);
    ok(/LB-002/.test(t.txt('vista-informes')) && /EST-FUS-02/.test(t.txt('vista-informes')), 'No aparece la ficha LB-002 con la diferencia');
    ok(t.ev(`Registro.lista.some(e => e.tipo === 'LINEA_BASE' && e.datos?.codigo === 'LB-002')`), 'El guardado no queda en el registro');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Datos: restaurar una copia de seguridad y congelar la configuración actual', async () => {
    const t = await abrir();
    await aplicarUid(t, uidDe(t, 'ECO-0142'));
    await aplicarUid(t, uidDe(t, 'ECO-0144'));
    const masaActual = t.ev('M.metricas(Store.motor.state).masa'), sello = t.ev('Registro.verificar().sello');
    t.ev('window.__dl = []; descargar = (n, x) => __dl.push([n, x]);');
    await t.tab('datos'); await t.click('vista-datos [data-accion="exp-copia"]', 150);
    const copia = JSON.parse(t.ev('__dl.at(-1)[1]'));
    ok(copia.app === 'arbitro-arquitectura' && copia.sesion.motor.historial.length === 2, 'La copia no contiene los dos ECO aplicados');
    t.cerrar();
    // Navegador limpio: restaurar la copia y simular la recarga con lo que queda guardado.
    const t2 = await abrir();
    ok(t2.ev('Store.motor.historial.length') === 0, 'El navegador limpio no parte de la demo');
    await t2.tab('datos'); await subir(t2, 'vista-datos input[data-archivo="copia"]', JSON.stringify(copia), 'copia.json'); await wait(150);
    const ls = {}; for (let i = 0; i < t2.w.localStorage.length; i++) { const k = t2.w.localStorage.key(i); ls[k] = t2.w.localStorage.getItem(k); }
    ok(t2.errs.length === 0, t2.errs.join(' | ')); t2.cerrar();
    const t3 = await abrir(ls);
    ok(t3.ev('Store.motor.historial.length') === 2 && t3.ev('M.metricas(Store.motor.state).masa') === masaActual, 'La restauración no recupera la configuración');
    ok(t3.ev('Registro.verificar().ok') === true && t3.ev('Registro.lista.some(e => e.hash === ' + JSON.stringify(sello) + ')'), 'El registro restaurado no verifica o no contiene el sello de la copia');
    await t3.tab('datos'); await t3.click('vista-datos [data-accion="congelar"]', 150);
    ok(t3.ev('Store.motor.historial.length') === 0 && t3.ev('M.metricas(Store.motor.base).masa') === masaActual, 'Congelar no convierte la configuración en línea base');
    const ultima = JSON.parse(t3.ev(`JSON.stringify(Registro.lista.filter(e => e.tipo === 'LINEA_BASE').at(-1).datos)`));
    ok(JSON.stringify(ultima.ecos) === JSON.stringify(['ECO-0142', 'ECO-0144']), 'La nueva línea base no lista los ECO incorporados: ' + JSON.stringify(ultima.ecos));
    ok(!t3.errs.length, t3.errs.join(' | ')); t3.cerrar();
  });
}
