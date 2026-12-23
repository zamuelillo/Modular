// Lo que Configuración usa de Arquitectura: equipos que se traen al árbol y ADR que cita el CCB.
export default async function ({ abrir, prueba, ok, wait }) {
  const con = async (o = {}) => {
    const t = await abrir(); t.enl = [];
    t.w.VERTICE_CFG = { topes: () => ({ aeronave: {}, sistemas: [], avisos: [] }), vinculos: () => ({}), candidatos: () => [], esCCB: () => o.ccb !== false, puedeEditar: () => true, equipo: () => [], activa: () => null,
      recursosSinElemento: () => [{ ref: 'arq:R1', codigo: 'R-001', nombre: 'Terminal', software: false }, { ref: 'arq:S1', codigo: 'S-001', nombre: 'Piloto', software: true }].filter(r => !t.enl.some(e => e[1] === r.ref)),
      elementosConRecurso: () => new Set(t.enl.map(e => e[0])), enlazarRecurso: async (uid, ref) => { if (o.falla) throw new Error('sin carpeta'); t.enl.push([uid, ref]); }, montarTrazas: (el, uid) => { el.textContent = 'trazas de ' + uid; },
      adrs: () => o.adrs === undefined ? [{ id: 'ADR-0002', titulo: 'SATCOM' }] : o.adrs };
    t.ev(`Store.emit(); Store.emit('arbol')`); await wait(150); return t;   // las vistas se pintaron antes de este VERTICE_CFG
  };
  const el = (t, c) => JSON.parse(t.ev(`JSON.stringify(Arbol.porCodigo(Store.arbol, '${c}') || null)`));

  await prueba('Arquitectura: traer un equipo crea el elemento bajo el seleccionado, con traza y fuera del SWaP', async () => {
    const t = await con(); await t.tab('arbol'); await t.click('vista-arbol [data-codigo="AVI"]');
    await t.click('vista-arbol [data-accion="traer"]'); ok(/dentro de AVI/.test(t.txt('vista-arbol [data-traer]')), 'no dice dónde');
    await t.set('vista-arbol #tr-ref', 'arq:S1', 40); await t.click('vista-arbol [data-accion="traer-ok"]', 80);
    const s = el(t, 'S-001'); ok(s && s.tipo === 'SW_FW' && s.nombre === 'Piloto' && !s.swap.incluido && s.padre === el(t, 'AVI').uid, JSON.stringify(s));
    ok(JSON.stringify(t.enl) === JSON.stringify([[s.uid, 'arq:S1']]) && !t.ev('Arbol.pendiente()'), 'traza o árbol publicable');
    ok(t.txt('vista-arbol [data-trazas]') === 'trazas de ' + s.uid, 'sin panel de trazas');
    await t.click('vista-arbol [data-accion="traer"]'); ok(!/S-001/.test(t.txt('vista-arbol #tr-ref')) && /R-001/.test(t.txt('vista-arbol #tr-ref')), 'se vuelve a ofrecer');
    await t.set('vista-arbol #tr-ref', 'arq:R1', 40); await t.click('vista-arbol [data-accion="traer-ok"]', 80); ok(el(t, 'R-001').tipo === 'HW_CUSTOM', 'tipo');
    ok(/\d+ de hardware o software sin equipo/.test(t.txt('vista-arbol')), 'no cuenta los que no tienen equipo'); ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
  await prueba('Arquitectura: si la traza no se guarda, el elemento no se crea y se dice', async () => {
    const t = await con({ falla: true }), n = t.ev('Object.keys(Store.arbol.elementos).length'); await t.tab('arbol'); await t.click('vista-arbol [data-accion="traer"]');
    await t.set('vista-arbol #tr-ref', 'arq:R1', 40); await t.click('vista-arbol [data-accion="traer-ok"]', 80);
    ok(t.ev('Object.keys(Store.arbol.elementos).length') === n && /sin carpeta/.test(t.txt('vista-arbol')), 'creado sin traza'); t.cerrar();
  });
  /* Escala con una ECO y la revierte: queda pendiente la disposición. */
  const escalado = async o => { const t = await con(o); t.ev(`Store.cola = []; Store.encolar({ id: 'E', titulo: 'E', cambios: [{ accion: 'MOD', objetivo: 'EST-FUS-01', atributo: 'masa_g', op: '+', valor: 9000 }] }); Store.aplicar(Store.cola[0]); Store.revertir()`); await t.tab('resumen'); t.ev('Store.emit()'); await wait(150); return t; };
  const dis = 'dashboard-arbitro [data-accion="disposicion"]', bloq = t => t.ev('Store.motor.esc.bloqueado'), ult = t => JSON.parse(t.ev(`JSON.stringify(Registro.lista.findLast(e => e.tipo === 'DISPOSICION') || null)`));
  await prueba('CCB: si la decisión cambia la arquitectura, hace falta citar un ADR aceptado', async () => {
    const t = await escalado(); ok(bloq(t), 'no escaló');
    await t.click(dis); ok(bloq(t) && /cambia la arquitectura/i.test(t.txt('dashboard-arbitro [data-disp-aviso]')), 'sin responder no se registra');
    await t.set('dashboard-arbitro [data-disp-arq]', 'si', 40); await t.click(dis); ok(bloq(t) && !ult(t), '«sí» sin ADR no se registra');
    await t.set('dashboard-arbitro [data-disp-adr]', 'ADR-0002', 40); await t.click(dis); ok(!bloq(t) && ult(t).datos.adr === 'ADR-0002', 'no guarda el ADR'); ok(t.ev('Registro.verificar().ok'), 'registro'); t.cerrar();
  });
  await prueba('CCB: «no» registra sin ADR; sin Arquitectura no pregunta; quien no es del CCB no puede', async () => {
    let t = await escalado(); await t.set('dashboard-arbitro [data-disp-arq]', 'no', 40); await t.click(dis); ok(!bloq(t) && ult(t).datos.adr === null, '«no»'); t.cerrar();
    t = await escalado({ adrs: null }); ok(!t.d.querySelector('dashboard-arbitro [data-disp-arq]'), 'pregunta sin Arquitectura'); await t.click(dis); ok(!bloq(t), 'sin Arquitectura'); t.cerrar();
    const o = {}; t = await escalado(o); o.ccb = false; await t.set('dashboard-arbitro [data-disp-arq]', 'no', 40); await t.click(dis); ok(bloq(t), 'sin función de CCB'); t.cerrar();
  });
  await prueba('Lo que se está escribiendo (nota del CCB, motivo de la solicitud) no se pierde al repintar', async () => {
    const t = await escalado(), nota = () => t.$('dashboard-arbitro [data-disp-nota]').value;
    t.$('dashboard-arbitro [data-disp-nota]').value = 'Acta 7'; t.ev('Store.emit()'); await wait(150); ok(nota() === 'Acta 7', 'nota: ' + nota());
    t.$('dashboard-arbitro [data-disp-nota]').insertAdjacentHTML('afterend', t.ev(`Topes.cfg.solicitar = async () => [], Topes.htmlSolicitud([], 'solicitar', 'x')`));
    ok(t.$('dashboard-arbitro [data-motivo-req]').hasAttribute('data-borrador'), 'el motivo no se conserva'); t.cerrar();
  });
}
