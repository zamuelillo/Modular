// Librerías de app/vendor (Excel y PDF): las versiones al día y lo que de ellas usa la app sigue funcionando.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });

test('SheetJS 0.20.3, jsPDF 4.2.1 y AutoTable 5: Excel de ida y vuelta y tablas en el PDF', { timeout: 60000 }, async () => {
  const page = await pagina(E);
  await page.ir('inicio.html?elegir', 1500);
  const r = await page.evaluate(async () => {
    const carga = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s); });
    await carga('vendor/xlsx.full.min.js'); await carga('vendor/jspdf.umd.min.js'); await carga('vendor/jspdf.plugin.autotable.min.js');
    // Excel: escribir y volver a leer, con tildes, números y una celda que parece fórmula
    const ws = XLSX.utils.aoa_to_sheet([['Requisito', 'Estado', 'Horas'], ['EPS-L1-001 · Autonomía', 'Verificado', 12.5], ["'=1+1", 'Pendiente', 0]]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Matriz');
    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    const filas = XLSX.utils.sheet_to_json(XLSX.read(bytes, { type: 'array' }).Sheets.Matriz, { header: 1 });
    // PDF con dos tablas encadenadas (como los informes de V&V)
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    doc.autoTable({ startY: 20, head: [['A', 'B']], body: Array.from({ length: 80 }, (_, i) => ['fila ' + i, 'valor']) });
    const y1 = doc.lastAutoTable.finalY;
    doc.autoTable({ startY: y1 + 10, head: [['C']], body: [['otra tabla']] });
    const pdf = doc.output('arraybuffer');
    return { xlsx: XLSX.version, jspdf: window.jspdf.jsPDF.version, filas, y1, paginas: doc.getNumberOfPages(), cabecera: String.fromCharCode(...new Uint8Array(pdf.slice(0, 5))) };
  });
  assert.equal(r.xlsx, '0.20.3');
  assert.equal(r.jspdf, '4.2.1');
  assert.deepEqual(r.filas, [['Requisito', 'Estado', 'Horas'], ['EPS-L1-001 · Autonomía', 'Verificado', 12.5], ["'=1+1", 'Pendiente', 0]]);
  assert.ok(typeof r.y1 === 'number' && r.y1 > 0, 'lastAutoTable.finalY');
  assert.ok(r.paginas >= 2, 'la tabla larga salta de página');
  assert.equal(r.cabecera, '%PDF-');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
