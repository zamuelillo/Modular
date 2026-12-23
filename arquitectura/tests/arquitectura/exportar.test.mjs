import test from 'node:test';
import assert from 'node:assert/strict';
import { vistaMarkdown, proyectoMarkdown, escaparMermaid, nombreFichero } from '../../app/modulos/arquitectura/js/exportar.js';

const el = (id, tipo, codigo, nombre, extra = {}) => ({ id, tipo, codigo, nombre, estado: 'Propuesto', ...extra });
const rel = (id, tipo, de, a) => ({ id, tipo, de, a });
const M = {
  elementos: new Map([
    el('OBJ-0001', 'objetivo', 'O1', 'Misión "A"|B', { capaC3: 'Operational Context', descripcion: 'línea1\nlínea2 | x' }),
    el('CAP-0001', 'capacidad', 'C1', 'Mando'), el('ACT-0001', 'actividad', 'A1', 'Planear'),
    el('SRV-0001', 'servicio', 'S1', 'Mensajería', { capaC3: 'Core Enterprise Services' }),
    el('SRV-0002', 'servicio', 'S2', 'Sin cadena'),
  ].map(e => [e.id, e])),
  relaciones: new Map([
    rel('R1', 'descompone', 'OBJ-0001', 'CAP-0001'), rel('R2', 'contribuye', 'ACT-0001', 'CAP-0001'), rel('R3', 'soporta', 'SRV-0001', 'ACT-0001'),
  ].map(r => [r.id, r])),
  vistas: new Map([
    ['VIS-1', { id: 'VIS-1', codigoNaf: 'C1', nombre: 'C1', proposito: 'Qué capacidades', elementos: ['OBJ-0001', 'CAP-0001'], supuestos: '', estado: 'Aprobado' }],
    ['VIS-2', { id: 'VIS-2', codigoNaf: 'S1', nombre: 'S1', proposito: 'Servicios', elementos: ['SRV-0001', 'SRV-0002'], supuestos: 'Se asume X.', estado: 'Aprobado' }],
    ['VIS-3', { id: 'VIS-3', codigoNaf: 'L4', nombre: 'L4', elementos: [], estado: 'Propuesto' }],
  ]),
};
const opts = { requisitosDe: id => id === 'SRV-0001' ? ['req:EPS-L1-001', 'req:EPS-L1-002'] : [] };

test('escaparMermaid', () => assert.equal(escaparMermaid('a"b\nc'), 'a#quot;b c'));

test('C1: cabecera, tabla, mermaid con comillas escapadas y sin trazabilidad', () => {
  const t = vistaMarkdown(M, 'VIS-1', opts);
  assert.ok(t.startsWith('## [Vista C1] Capability Taxonomy (Taxonomía de Capacidades)\n'));
  assert.match(t, /\*\*Propósito:\*\* Qué capacidades/);
  assert.match(t, /\| ID \| Nombre \| Tipo NAF \| Capa C3 \| Descripción \|/);
  assert.match(t, /\| O1 \| Misión "A"\\\|B \| Enterprise Goal \| Operational Context \| línea1 línea2 \\\| x \|/);
  assert.match(t, /```mermaid\nflowchart TB\n/);
  assert.match(t, /n1\["O1 Misión #quot;A#quot;\|B"\]/);
  assert.match(t, /n1 -->\|descompone\| n0/);
  assert.ok(!t.includes('### Trazabilidad'));
  assert.match(t, /### Supuestos y huecos\n\nNinguno\./);
  assert.match(t, /- La capacidad C1 «Mando» no está trazada a ningún requisito\./);
});

test('S1: tabla de trazabilidad con cadena y requisitos, y supuestos', () => {
  const t = vistaMarkdown(M, 'VIS-2', opts);
  assert.match(t, /\| Elemento \(S\/P\) \| Capa C3 \| Actividad soportada \(L4\) \| Capacidad \(C1\) \| Requisitos \|/);
  assert.match(t, /\| S1 Mensajería \| Core Enterprise Services \| A1 \| C1 \| EPS-L1-001, EPS-L1-002 \|/);
  assert.match(t, /\| S2 Sin cadena \| — \| — \| — \| — \|/);
  assert.match(t, /Se asume X\./);
  assert.match(t, /- El servicio S2 «Sin cadena» no soporta ninguna actividad\./);
});

test('proyectoMarkdown: solo aprobadas, título y orden C, S', () => {
  const t = proyectoMarkdown(M, { ...opts, proyecto: 'DEMO' });
  assert.ok(t.startsWith('# Arquitectura — DEMO\n'));
  assert.ok(t.indexOf('[Vista C1]') < t.indexOf('[Vista S1]'));
  assert.ok(!t.includes('[Vista L4]'));
});

test('I3: el HTML y la sintaxis de bloque del texto compartido no llegan crudos al Markdown', () => {
  const malo = '<img src=x onerror=alert(1)>';
  const M2 = {
    elementos: new Map([['CAP-0001', { id: 'CAP-0001', tipo: 'capacidad', codigo: 'C<1>', nombre: malo, descripcion: 'a & b', estado: 'Propuesto' }]]),
    relaciones: new Map(),
    vistas: new Map([
      ['VIS-1', { id: 'VIS-1', codigoNaf: 'C1', proposito: '# no título ' + malo, elementos: ['CAP-0001'], supuestos: '```x\ncódigo', estado: 'Aprobado' }],
      ['VIS-2', { id: 'VIS-2', codigoNaf: 'S1', elementos: [], supuestos: '# Título falso', estado: 'Aprobado' }],
      ['VIS-3', { id: 'VIS-3', codigoNaf: 'X(', nombre: '<b>raro</b>', elementos: [], supuestos: '1. lista', estado: 'Aprobado' }],
    ]),
  };
  const t = proyectoMarkdown(M2, { proyecto: '<script>' });
  assert.ok(!/<img|<script|<b>|<1>/.test(t), t);
  assert.match(t, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(t, /a &amp; b/);
  assert.match(t, /C#lt;1#gt; #lt;img/);                       // etiqueta Mermaid
  assert.match(t, /\n\\```x código\n/);                     // la valla queda neutralizada
  assert.match(t, /\n\\# Título falso\n/);
  assert.match(t, /\n1\\\. lista\n/);
  assert.equal((t.match(/^```/gm) || []).length, 6);           // solo las vallas propias (3 diagramas)
  assert.match(t, /## \[Vista S1\]/);                         // la vista siguiente no queda dentro de una valla
});

test('escaparMermaid: < > & como entidades de Mermaid', () => assert.equal(escaparMermaid('<a & b>'), '#lt;a #amp; b#gt;'));

test('una barra invertida en una celda no escapa la barra vertical de la tabla', () => {
  const M2 = { ...M, elementos: new Map([...M.elementos, ['CAP-0002', el('CAP-0002', 'capacidad', 'C2', 'fin\\')]]),
    vistas: new Map([['V', { id: 'V', codigoNaf: 'C1', elementos: ['CAP-0002'], estado: 'Propuesto' }]]) };
  const fila = vistaMarkdown(M2, 'V').split('\n').find(l => l.startsWith('| C2'));
  assert.ok(fila.includes('fin\\\\ |'), fila);
});

test('«a\\|b» en una celda: conserva la barra invertida y la barra vertical sigue escapada', () => {
  const M2 = { ...M, elementos: new Map([...M.elementos, ['CAP-0002', el('CAP-0002', 'capacidad', 'C2', 'a\\|b')]]),
    vistas: new Map([['V', { id: 'V', codigoNaf: 'C1', elementos: ['CAP-0002'], estado: 'Propuesto' }]]) };
  const fila = vistaMarkdown(M2, 'V').split('\n').find(l => l.startsWith('| C2'));
  assert.ok(fila.includes('a\\\\\\|b'), fila);                       // a \\ \| b
  assert.equal(fila.replace(/\\./g, '').split('|').length, fila.split('|').length - 1, 'una sola barra vertical escapada');
});

test('nombreFichero: sin caracteres raros y nunca vacío', () => {
  assert.equal(nombreFichero('EPS 2026/1'), 'EPS_2026_1');
  assert.equal(nombreFichero('***'), 'proyecto');
  assert.equal(nombreFichero(''), 'proyecto');
});

test('proyectoMarkdown: sección de flujos con atributos y cobertura (solo si hay flujos)', () => {
  assert.ok(!proyectoMarkdown(M, opts).includes('## Flujos de información'));
  const F = { ...M, elementos: new Map(M.elementos), relaciones: new Map(M.relaciones) };
  F.elementos.set('NOD-1', el('NOD-1', 'nodo', 'N1', 'Mando')); F.elementos.set('NOD-2', el('NOD-2', 'nodo', 'N2', 'Unidad'));
  F.elementos.set('INF-1', el('INF-1', 'informacion', 'IE-1', 'Órdenes', { atributos: { contenido: 'OPORD', criticidad: 'Crítica', clasificacion: 'RESERVADO' } }));
  F.relaciones.set('R8', rel('R8', 'emite', 'NOD-1', 'INF-1')); F.relaciones.set('R9', rel('R9', 'recibe', 'INF-1', 'NOD-2'));
  const t = proyectoMarkdown(F, opts);
  assert.match(t, /## Flujos de información/);
  assert.match(t, /\| IE-1 \| Órdenes \| N1 · Mando \| N2 · Unidad \|.*OPORD.*Crítica.*RESERVADO/);
  assert.match(t, /### Cobertura L3 → P3[\s\S]*IE-1.*SIN ASIGNAR/);
});
