// Configuración 3: BOM industrial sobre el árbol (PN, revisión, fabricar/comprar, cantidades, efectividad, COTS, comparador).
export default async function ({ abrir, prueba, ok }) {
  await prueba('BOM: PN y cantidades por rama, COTS, efectividad por nº de serie y comparador de revisiones', async () => {
    const t = await abrir(); await t.tab('arbol');
    const u = c => t.ev(`Arbol.porCodigo(Store.arbol, "${c}").uid`);
    const hoja = t.ev(`Object.values(Store.arbol.elementos).find(e => e.padre && Arbol.hijos(Store.arbol, e.uid).length === 0).codigo`);
    const padre = t.ev(`Store.arbol.elementos[Arbol.porCodigo(Store.arbol, "${hoja}").padre].codigo`);
    // Revisión de partida para el comparador
    t.ev(`Arbol.revisar(Store.arbol, 'antes de la BOM')`);
    // COTS desde el catálogo
    await t.click(`vista-arbol [data-sec="cots"]`); await t.click('vista-arbol [data-accion="cots-add"]', 60);
    const id = t.ev('Object.keys(Store.arbol.cots)[0]');
    await t.set(`vista-arbol [data-k="${id}"][data-c="pn"]`, 'MOT-2306', 60); await t.set(`vista-arbol [data-k="${id}"][data-c="proveedor"]`, 'Proveedor X', 60);
    // Elemento hoja: COTS y cantidad 4; su conjunto, cantidad 2 → 8 en total
    await t.click(`vista-arbol [data-sec="arbol"]`); await t.click(`vista-arbol [data-codigo="${hoja}"]`, 60);
    ok(t.$('vista-arbol [data-bom]'), 'no aparece el bloque de BOM en el detalle');
    await t.set(`vista-arbol [data-b="cots"]`, id, 60); await t.set(`vista-arbol [data-b="cant"]`, '4', 60);
    const b = t.ev(`Arbol.porCodigo(Store.arbol, "${hoja}").bom`);
    ok(b.pn === 'MOT-2306' && b.mb === 'BUY' && b.proveedor === 'Proveedor X', 'el COTS no rellena PN, proveedor y «comprar»: ' + JSON.stringify(b));
    t.ev(`Store.arbol.elementos["${u(padre)}"].bom = { ...Bom.vacio(), pn: 'ASM-1', cant: 2 }`);
    const pl = t.ev('Bom.plana(Store.arbol)');
    ok(pl.filas.find(f => f.pn === 'MOT-2306')?.cant === 8, 'cantidad total incorrecta: ' + JSON.stringify(pl.filas));
    // Efectividad: el motor solo vale hasta el SN-010
    t.ev(`Arbol.porCodigo(Store.arbol, "${hoja}").bom.efHasta = 'SN-010'`);
    ok(t.ev(`Bom.plana(Store.arbol, 'SN-012').filas.some(f => f.pn === 'MOT-2306')`) === false && t.ev(`Bom.plana(Store.arbol, 'SN-005').filas.some(f => f.pn === 'MOT-2306')`) === true, 'la efectividad no filtra');
    ok(/MOT-2306/.test(t.ev('Bom.aCSV(Store.arbol)')), 'el CSV no lleva el PN');
    await t.click(`vista-arbol [data-sec="bom"]`, 60);
    ok(/MOT-2306/.test(t.txt('vista-arbol section')) && /\bBOM\b/.test(t.txt('vista-arbol')), 'la BOM no se pinta');
    // Comparador: la revisión de partida frente al estado actual
    await t.click(`vista-arbol [data-sec="cmp"]`, 60);
    const txt = t.txt('vista-arbol [data-comparador]');
    ok(new RegExp(`CAMBIO ${hoja}.*pn: [^·]* → MOT-2306`).test(txt), 'el comparador no muestra el cambio de PN: ' + txt.slice(0, 200));
    // El SWaP no cambia por la BOM
    ok(t.ev('Arbol.pendiente()') === false, 'la BOM no debe generar cambios para el Trader');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('EBOM: tipos y make/buy, conversión de árboles antiguos, efectividad por configuración y FUNC fuera de la BOM', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(() => {
      const els = { A: { uid: 'A', codigo: 'X', tipo: 'FISICO', padre: null }, B: { uid: 'B', codigo: 'X-1', tipo: 'FISICO', padre: 'A', bom: { fuente: 'COMPRA', pn: 'P1' } },
        C: { uid: 'C', codigo: 'X-2', tipo: 'FISICO', padre: 'A', bom: { fuente: 'FAB' } }, D: { uid: 'D', codigo: 'D', tipo: 'DOCUMENTAL', padre: null }, L: { uid: 'L', codigo: 'L', tipo: 'LOGICO', padre: null } };
      Arbol.migrarElems(els);
      const tipos = Object.values(els).map(e => e.tipo).join(','), mbs = [els.B.bom.mb, els.C.bom.mb, 'fuente' in els.B.bom].join(',');
      const a = Store.arbol, f = Arbol.uidNuevo(a), h = Arbol.uidNuevo(a);
      a.elementos[f] = { uid: f, codigo: 'F-GRP', nombre: 'Funcional', tipo: 'FUNC', padre: null, swap: Arbol.swapVacio(false), bom: { ...Bom.vacio(), cant: 5 } };
      a.elementos[h] = { uid: h, codigo: 'F-GRP-1', nombre: 'Kit EO', tipo: 'HW_COTS', padre: f, swap: Arbol.swapVacio(false), bom: { ...Bom.vacio(), pn: 'KIT-EO', mb: 'BUY', cant: 2, ef: 'CFG-02, EO-IR' } };
      const todas = Bom.plana(a).filas.find(x => x.pn === 'KIT-EO'), cfg1 = Bom.plana(a, { cfg: 'CFG-01' }).filas.some(x => x.pn === 'KIT-EO'), eo = Bom.plana(a, { cfg: 'eo-ir' }).filas.some(x => x.pn === 'KIT-EO');
      const csv = Arbol.aCSV(a), imp = Arbol.desdeTexto(a, 'SW-1;Firmware FCC;SW_FW;;NO;;;;;;;;;;;FW-FCC;1.2.0;MAKE;1;u;NO;ALL;Build CI\\nMAL-1;x;HW_CUSTOM;;NO;;;;;;;;;;;P;A;REGALO;0');
      const sw = Arbol.porCodigo(a, 'SW-1');
      return { tipos, mbs, cant: todas?.cant, cfg1, eo, fGrp: Bom.plana(a).filas.some(x => x.usos.includes('F-GRP')), csv: /;pn;rev;mb;cant;unidad;sn;efectividad;notas/.test(csv),
        sw: [sw?.tipo, sw?.bom?.pn, sw?.bom?.rev, sw?.bom?.notas, sw?.swap?.incluido].join('|'), errs: imp.errores.length };
    })()`);
    ok(r.tipos === 'ASSEMBLY,HW_COTS,HW_CUSTOM,DOC,FUNC', 'conversión de tipos: ' + r.tipos);
    ok(r.mbs === 'BUY,MAKE,false', 'conversión de fabricar/comprar: ' + r.mbs);
    ok(r.cant === 2 && !r.fGrp, 'FUNC no multiplica ni sale en la BOM: ' + JSON.stringify(r));
    ok(r.cfg1 === false && r.eo === true, 'la efectividad por configuración no filtra');
    ok(r.csv && r.sw === 'SW_FW|FW-FCC|1.2.0|Build CI|false' && r.errs === 2, 'CSV de la EBOM: ' + JSON.stringify(r));
    await t.tab('arbol');
    ok(/Part Number \/ Estructura/.test(t.txt('vista-arbol [data-ebom]')) && t.d.querySelectorAll('vista-arbol [data-ebom] .eb-ASSEMBLY').length > 0, 'la tabla EBOM no se pinta');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
