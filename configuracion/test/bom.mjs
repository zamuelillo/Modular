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
    ok(b.pn === 'MOT-2306' && b.fuente === 'COMPRA' && b.proveedor === 'Proveedor X', 'el COTS no rellena PN, proveedor y «comprar»: ' + JSON.stringify(b));
    t.ev(`Store.arbol.elementos["${u(padre)}"].bom = { ...Bom.vacio(), pn: 'ASM-1', cant: 2 }`);
    const pl = t.ev('Bom.plana(Store.arbol)');
    ok(pl.filas.find(f => f.pn === 'MOT-2306')?.cant === 8, 'cantidad total incorrecta: ' + JSON.stringify(pl.filas));
    // Efectividad: el motor solo vale hasta el SN-010
    t.ev(`Arbol.porCodigo(Store.arbol, "${hoja}").bom.efHasta = 'SN-010'`);
    ok(t.ev(`Bom.plana(Store.arbol, 'SN-012').filas.some(f => f.pn === 'MOT-2306')`) === false && t.ev(`Bom.plana(Store.arbol, 'SN-005').filas.some(f => f.pn === 'MOT-2306')`) === true, 'la efectividad no filtra');
    ok(/MOT-2306/.test(t.ev('Bom.aCSV(Store.arbol)')), 'el CSV no lleva el PN');
    await t.click(`vista-arbol [data-sec="bom"]`, 60);
    ok(/MOT-2306/.test(t.txt('vista-arbol section')) && /BOM plana/.test(t.txt('vista-arbol')), 'la BOM plana no se pinta');
    // Comparador: la revisión de partida frente al estado actual
    await t.click(`vista-arbol [data-sec="cmp"]`, 60);
    const txt = t.txt('vista-arbol [data-comparador]');
    ok(new RegExp(`CAMBIO ${hoja}.*pn: — → MOT-2306`).test(txt), 'el comparador no muestra el cambio de PN: ' + txt.slice(0, 200));
    // El SWaP no cambia por la BOM
    ok(t.ev('Arbol.pendiente()') === false, 'la BOM no debe generar cambios para el Trader');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
