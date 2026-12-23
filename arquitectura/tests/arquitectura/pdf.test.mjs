import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pintarPdf } from '../../app/modulos/arquitectura/js/pdf.js';

const require = createRequire(import.meta.url);
const { jsPDF } = require('../../app/vendor/jspdf.umd.min.js');
require('../../app/vendor/jspdf.plugin.autotable.min.js').applyPlugin(jsPDF);
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
const vista = (i, extra = {}) => ({ id: 'V' + i, titulo: 'Vista ' + i, proposito: '', supuestos: '', elementos: [], trazabilidad: [], avisos: [], ...extra });
const contenido = vistas => ({ portada: { titulo: 'Documento de arquitectura', proyecto: 'P', origen: 'Estado actual', fecha: '2026-12-20', autor: 'a' }, vistas, anexos: [{ titulo: 'Anexo A', cabecera: ['x'], filas: [] }] });
const anchos = doc => Array.from({ length: doc.getNumberOfPages() }, (_, i) => { doc.setPage(i + 1); return Math.round(doc.internal.pageSize.getWidth()); });

test('índice de más de una página: se reservan las que hacen falta y lista todas las entradas', () => {
  const vs = Array.from({ length: 45 }, (_, i) => vista(i + 1));
  const doc = pintarPdf(jsPDF, contenido(vs));
  assert.equal(doc.getNumberOfPages(), 1 + 2 + 45 + 1, 'portada, dos de índice, vistas y anexo');
  const txt = doc.output();
  assert.ok(txt.includes('(Vista 45)') && txt.includes('(Anexo A)'));
  assert.ok(txt.includes('(48)'), 'el anexo va en la página 48 (sin contar la portada)');
  assert.ok(txt.includes('gina 48 de 48'));
});

test('diagrama muy ancho: va en una página apaisada y lo demás sigue en vertical', () => {
  const doc = pintarPdf(jsPDF, contenido([vista(1, { elementos: [['A', 'B', 'C', 'D', 'E']] }), vista(2)]), new Map([['V1', { png: PNG, ancho: 2400, alto: 500 }], ['V2', { png: PNG, ancho: 600, alto: 400 }]]));
  assert.deepEqual(anchos(doc), [210, 210, 297, 210, 210, 210]);
});
