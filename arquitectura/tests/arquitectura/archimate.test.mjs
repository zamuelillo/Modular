import test from 'node:test';
import assert from 'node:assert/strict';
import { tipoArchimate, relacionArchimate, especialidad, exportarArchimate } from '../../app/modulos/arquitectura/js/archimate.js';

function modelo() {
  const elementos = new Map(), relaciones = new Map(), vistas = new Map();
  const el = (tipo, id, codigo, extra = {}) => elementos.set(id, { id, tipo, codigo, nombre: 'Nombre ' + codigo, descripcion: '', capaC3: '', estado: 'Propuesto', atributos: {}, rev: 1, ...extra });
  el('objetivo', 'OBJ-1', 'O-1'); el('capacidad', 'CAP-1', 'C-1', { nombre: 'A & <B> "c"' }); el('capacidad', 'CAP-2', 'C-2');
  el('servicio', 'SRV-1', 'S-1', { capaC3: 'COI Services' }); el('servicio', 'SRV-2', 'S-2', { capaC3: 'Communications Services' });
  el('actividad', 'ACT-1', 'A-1'); el('rol', 'ROL-1', 'RL-1'); el('recurso', 'REC-1', 'R-1'); el('recurso', 'REC-2', 'R-2');
  el('estandar', 'EST-1', 'E-1'); el('nodo', 'NOD-1', 'N-1'); el('nodo', 'NOD-2', 'N-2');
  el('informacion', 'INF-1', 'X-1', { atributos: { criticidad: 'Alta', contenido: 'Pistas' } }); el('informacion', 'INF-2', 'X-2');
  el('conexion', 'CNX-1', 'K-1', { atributos: { medio: 'Radio' } });
  let n = 0; const rel = (tipo, de, a) => { const id = 'REL-' + (++n); relaciones.set(id, { id, tipo, de, a }); return id; };
  rel('descompone', 'CAP-1', 'CAP-2'); rel('descompone', 'OBJ-1', 'CAP-1'); rel('realiza', 'ROL-1', 'ACT-1'); rel('realiza', 'REC-1', 'ACT-1');
  rel('contribuye', 'ACT-1', 'CAP-1'); rel('cumple', 'REC-1', 'EST-1'); rel('soporta', 'SRV-1', 'ACT-1');
  rel('intercambia', 'NOD-1', 'NOD-2'); rel('emite', 'NOD-1', 'INF-1'); rel('recibe', 'INF-1', 'NOD-2'); rel('transporta', 'CNX-1', 'INF-1');
  rel('emite', 'NOD-1', 'INF-2'); rel('conecta', 'REC-1', 'CNX-1'); rel('conecta', 'CNX-1', 'REC-2');
  vistas.set('VIS-1', { id: 'VIS-1', codigoNaf: 'C1', nombre: 'Capacidades', estado: 'Aprobado', elementos: ['CAP-1', 'CAP-2'], posiciones: { 'CAP-1': { x: -40, y: -10 } } });
  vistas.set('VIS-2', { id: 'VIS-2', codigoNaf: 'L3', nombre: 'Nodos', estado: 'Propuesto', elementos: ['NOD-1', 'NOD-2'], posiciones: {} });
  return { elementos, relaciones, vistas };
}
const etiquetas = (xml, nombre) => [...xml.matchAll(new RegExp(`<${nombre}\\b[^>]*>`, 'g'))].map(m => m[0]);
const attr = (tag, a) => tag.match(new RegExp(`\\s${a}="([^"]*)"`))?.[1];

test('tipoArchimate: equivalencias y servicio según su capa C3', () => {
  const M = modelo(), t = id => tipoArchimate(M.elementos.get(id));
  assert.equal(t('OBJ-1'), 'Goal'); assert.equal(t('CAP-1'), 'Capability'); assert.equal(t('ACT-1'), 'BusinessProcess');
  assert.equal(t('SRV-1'), 'ApplicationService'); assert.equal(t('SRV-2'), 'TechnologyService');
  assert.equal(t('NOD-1'), 'Grouping'); assert.equal(t('REC-1'), 'Device'); assert.equal(t('ROL-1'), 'BusinessRole');
  assert.equal(t('CNX-1'), 'CommunicationNetwork'); assert.equal(t('EST-1'), 'Contract'); assert.equal(t('INF-1'), 'Flow');
  assert.equal(tipoArchimate({ tipo: 'fase' }), 'Plateau'); assert.equal(tipoArchimate({ tipo: 'plataforma' }), 'Equipment');
  assert.equal(tipoArchimate({ tipo: 'software' }), 'ApplicationComponent'); assert.equal(tipoArchimate({ tipo: 'interfaz' }), 'ApplicationInterface');
});

test('relacionArchimate: tipo propio solo con par válido; si no, Association', () => {
  const M = modelo(), r = id => relacionArchimate(M.relaciones.get(id), M);
  assert.equal(r('REL-1'), 'Composition'); assert.equal(r('REL-2'), 'Association');
  assert.equal(r('REL-3'), 'Assignment'); assert.equal(r('REL-4'), 'Association');
  assert.equal(r('REL-5'), 'Realization'); assert.equal(r('REL-6'), 'Association', 'cumple (NAFv4.1 §35.3)'); assert.equal(r('REL-7'), 'Serving');
  assert.equal(r('REL-8'), 'Flow', 'needline (NAFv4.1 §24.3)');
  assert.equal(relacionArchimate({ tipo: 'descompone', de: 'NOD-1', a: 'NOD-2' }, M), 'Aggregation', 'un nodo agrega nodos (§24.3)');
});

test('exportarArchimate: XML con elementos, relaciones, flujos como Flow y propiedades', () => {
  const M = modelo();
  const { xml, avisos } = exportarArchimate(M, { proyecto: 'P & Q', requisitosDe: id => id === 'CAP-1' ? ['EPS-1', 'EPS-2'] : [] });
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<model xmlns="http:\/\/www.opengroup.org\/xsd\/archimate\/3.0\/"/);
  assert.match(xml, /<name xml:lang="es">P &amp; Q<\/name>/);
  const els = etiquetas(xml, 'element');
  assert.equal(els.length, M.elementos.size - 1, 'todos menos el INF que va como Flow');
  assert.ok(els.some(t => attr(t, 'identifier') === 'id-CAP-1' && attr(t, 'xsi:type') === 'Capability'));
  assert.ok(els.some(t => attr(t, 'identifier') === 'id-INF-2' && attr(t, 'xsi:type') === 'BusinessObject'), 'INF sin receptor');
  assert.equal(avisos.length, 1); assert.match(avisos[0], /X-2/);
  assert.match(xml, /A &amp; &lt;B&gt; &quot;c&quot;/);
  const rels = etiquetas(xml, 'relationship');
  const flow = rels.find(t => attr(t, 'xsi:type') === 'Flow' && attr(t, 'identifier') === 'id-INF-1');
  assert.equal(attr(flow, 'source'), 'id-NOD-1'); assert.equal(attr(flow, 'target'), 'id-NOD-2'); assert.equal(attr(flow, 'identifier'), 'id-INF-1');
  assert.equal(rels.filter(t => attr(t, 'xsi:type') === 'Flow').length, 2, 'el flujo y su needline');
  /* emite/recibe/transporta del INF-1 van dentro del Flow; las del INF-2 (BusinessObject) sí salen. */
  assert.equal(rels.length, M.relaciones.size - 3 + 1);
  const tipos = new Set(['Composition', 'Serving', 'Realization', 'Assignment', 'Association', 'Flow']);
  for (const t of rels) assert.ok(tipos.has(attr(t, 'xsi:type')), attr(t, 'xsi:type'));
  const bloque = xml.slice(xml.indexOf('identifier="id-INF-1"'), xml.indexOf('</relationship>', xml.indexOf('identifier="id-INF-1"')));
  for (const v of ['X-1', 'Alta', 'Pistas', 'K-1']) assert.match(bloque, new RegExp(`<value xml:lang="es">${v}</value>`));
  assert.match(xml, /<value xml:lang="es">EPS-1, EPS-2<\/value>/);
  for (const n of ['NAF código', 'NAF tipo', 'NAF relación', 'Estado', 'Capa C3', 'Requisitos', 'NAF transportado por', 'Criticidad', 'Medio'])
    assert.match(xml, new RegExp(`<propertyDefinition identifier="[^"]+" type="string"><name xml:lang="es">${n}</name>`));
  const orden = ['<elements>', '<relationships>', '<propertyDefinitions>', '<views>'].map(s => xml.indexOf(s));
  assert.deepEqual([...orden].sort((a, b) => a - b), orden);
  assert.ok(orden.every(i => i > 0));
});

test('exportarArchimate: vistas con posiciones no negativas y conexiones de lo exportado', () => {
  const { xml } = exportarArchimate(modelo(), { proyecto: 'P' });
  const views = etiquetas(xml, 'view');
  assert.equal(views.length, 2);
  assert.match(xml, /<view identifier="id-VIS-1" xsi:type="Diagram"><name xml:lang="es">C1 · Taxonomía de Capacidades — Capacidades<\/name>/);
  const nodos = etiquetas(xml, 'node');
  assert.equal(nodos.length, 4);
  for (const n of nodos) { assert.ok(+attr(n, 'x') >= 0 && +attr(n, 'y') >= 0); assert.ok(+attr(n, 'w') > 0); }
  const cap1 = nodos.find(n => attr(n, 'elementRef') === 'id-CAP-1');
  assert.equal(attr(cap1, 'identifier'), 'n-VIS-1-CAP-1'); assert.equal(attr(cap1, 'x'), '0'); assert.equal(attr(cap1, 'y'), '0');
  const cons = etiquetas(xml, 'connection');
  assert.equal(cons.length, 2, 'C1: descompone; L3: intercambia');
  const c = cons.find(t => attr(t, 'relationshipRef') === 'id-REL-1');
  assert.equal(attr(c, 'source'), 'n-VIS-1-CAP-1'); assert.equal(attr(c, 'target'), 'n-VIS-1-CAP-2');
});

test('exportarArchimate: modelo vacío sin secciones vacías', () => {
  const { xml } = exportarArchimate({ elementos: new Map(), relaciones: new Map(), vistas: new Map() }, { proyecto: 'P' });
  assert.doesNotMatch(xml, /<elements>|<relationships>|<views>/);
  assert.match(xml, /<propertyDefinitions>/);
});

/* --- Importar --- */
import { libroDeArchimate } from '../../app/modulos/arquitectura/js/archimate.js';
import { analizar } from '../../app/modulos/arquitectura/js/importar.js';

/* Solo del test: XML bien formado → { nombre, atributos, hijos, texto } (nombres sin prefijo, como arbolDeDocumento). */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const des = s => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENT[e]);
const local = n => n.includes(':') ? n.split(':')[1] : n;
function xmlAArbol(xml) {
  const raiz = { hijos: [] }, pila = [raiz];
  for (const [tok] of xml.matchAll(/<[^>]+>|[^<]+/g)) {
    const cima = pila.at(-1);
    if (tok.startsWith('<?') || tok.startsWith('<!')) continue;
    if (tok.startsWith('</')) { pila.pop(); continue; }
    if (tok.startsWith('<')) {
      const [, n, resto] = tok.match(/^<([\w:.-]+)([\s\S]*?)\/?>$/);
      const atributos = {};
      for (const [, k, v] of resto.matchAll(/([\w:.-]+)="([^"]*)"/g)) if (!k.startsWith('xmlns')) atributos[local(k)] = des(v);
      const nodo = { nombre: local(n), atributos, hijos: [], texto: '' };
      cima.hijos.push(nodo);
      if (!tok.endsWith('/>')) pila.push(nodo);
      continue;
    }
    if (cima !== raiz) cima.texto += des(tok);
  }
  return raiz.hijos[0];
}
const vacio = () => ({ elementos: new Map(), relaciones: new Map(), vistas: new Map() });
const clave = r => `${r.tipo}|${r.origen}|${r.destino}`;

test('importar: ida y vuelta Vértice → ArchiMate → modelo vacío', () => {
  const M = modelo();
  const libro = libroDeArchimate(xmlAArbol(exportarArchimate(M, { proyecto: 'P' }).xml), vacio());
  const a = analizar(vacio(), libro);
  assert.equal(a.resumen.errores, 0, JSON.stringify(a.elementos.filter(e => e.accion === 'error')));
  assert.equal(a.resumen.relErrores, 0, JSON.stringify(a.relaciones.filter(e => e.accion === 'error')));
  const porCodigo = new Map(a.elementos.map(e => [e.datos.codigo, e.datos]));
  for (const e of M.elementos.values()) {
    const d = porCodigo.get(e.codigo);
    assert.ok(d, e.codigo);
    assert.equal(d.tipo, e.tipo, e.codigo); assert.equal(d.nombre, e.nombre); assert.equal(d.capaC3, e.capaC3);
    assert.deepEqual(d.atributos || {}, e.atributos);
  }
  const cod = id => M.elementos.get(id).codigo;
  const esperadas = [...M.relaciones.values()].map(r => `${r.tipo}|${cod(r.de)}|${cod(r.a)}`).sort();
  assert.deepEqual(a.relaciones.map(clave).sort(), esperadas);
  assert.ok(libro.elementos.every(f => f.hoja === 'ArchiMate (elementos)'));
});

const ajeno = `<?xml version="1.0"?><model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="m">
<name>Otro</name><elements>
<element identifier="a1" xsi:type="Capability"><name>Mando</name></element>
<element identifier="a2" xsi:type="Capability"><name>Control</name></element>
<element identifier="a3" xsi:type="Requirement"><name>Debe</name></element>
<element identifier="a4" xsi:type="Artifact"><name>Fichero</name></element>
<element identifier="a5" xsi:type="BusinessActor"><name>Cuartel</name></element>
<element identifier="a6" xsi:type="BusinessActor"><name>Unidad</name></element>
<element identifier="a7" xsi:type="Node"><name>Servidor</name></element>
<element identifier="a8" xsi:type="Device"><name>Radio</name></element>
</elements><relationships>
<relationship identifier="r1" source="a1" target="a2" xsi:type="Composition"/>
<relationship identifier="r2" source="a5" target="a6" xsi:type="Flow"><name>Órdenes</name></relationship>
<relationship identifier="r3" source="a5" target="a6" xsi:type="Association"/>
<relationship identifier="r4" source="a7" target="a8" xsi:type="Flow"/>
<relationship identifier="r5" source="a1" target="a3" xsi:type="Realization"/>
</relationships></model>`;

test('importar: modelo ajeno sin propiedades NAF', () => {
  const M = modelo(); M.elementos.get('CAP-1').codigo = 'CAP-0003';
  const libro = libroDeArchimate(xmlAArbol(ajeno), M);
  const a = analizar(M, libro);
  const nuevos = a.elementos.filter(e => e.accion === 'nuevo');
  const caps = nuevos.filter(e => e.datos.tipo === 'capacidad').map(e => e.datos.codigo);
  assert.deepEqual(caps, ['CAP-0004', 'CAP-0005'], 'siguen a los códigos del modelo y no se repiten');
  const errores = a.elementos.filter(e => e.accion === 'error').map(e => e.motivo);
  assert.ok(errores.some(m => /«Debe».*Requirement: los requisitos van en el módulo Requisitos/.test(m)), errores.join(' / '));
  assert.ok(errores.some(m => /«Fichero».*Artifact: sin equivalente NAF/.test(m)));
  const inf = nuevos.find(e => e.datos.tipo === 'informacion');
  assert.equal(inf.datos.nombre, 'Órdenes');
  const rels = a.relaciones.filter(r => r.accion === 'nuevo').map(r => r.tipo).sort();
  assert.deepEqual(rels, ['descompone', 'emite', 'intercambia', 'recibe'], 'una sola intercambia aunque haya Flow y Association');
  const relErr = a.relaciones.filter(r => r.accion === 'error').map(r => r.motivo);
  assert.ok(relErr.some(m => /Flow solo entre nodos/.test(m)), relErr.join(' / '));
  assert.ok(relErr.some(m => /no se ha importado/.test(m)), 'relación hacia un elemento descartado');
  assert.ok(a.relaciones.every(r => r.hoja === 'ArchiMate (relaciones)' || r.hoja === 'Elementos'));
});

test('importar: un fichero que no es ArchiMate', () => {
  assert.throws(() => libroDeArchimate({ nombre: 'html', atributos: {}, hijos: [], texto: '' }, vacio()), /No se pudo leer el fichero como ArchiMate \(\.xml\)/);
  assert.throws(() => libroDeArchimate(null, vacio()), /No se pudo leer el fichero como ArchiMate/);
});

test('especialidad: el nombre «#» de la guía NAFv4.1', () => {
  const e = (tipo, mas = {}) => especialidad({ tipo, ...mas });
  assert.deepEqual(['objetivo', 'capacidad', 'fase', 'interfaz', 'nodo', 'actividad', 'informacion', 'recurso', 'software', 'plataforma', 'rol', 'conexion'].map(t => e(t)),
    ['# Goal', '# Capability', '# Enterprise Phase', '# Application Interface', '# Node', '# Operational Activity', '# Information Object', '# Device', '# Application', '# Equipment', '# Post', '# Communication Network']);
  assert.equal(e('servicio', { capaC3: 'COI Services' }), '# Application Service'); assert.equal(e('servicio', { capaC3: 'Communications Services' }), '# Technology Service');
  assert.equal(e('estandar'), '# Standard'); assert.equal(e('estandar', { atributos: { clase: 'Norma' } }), '# Standard');
  assert.equal(e('estandar', { atributos: { clase: 'Protocolo' } }), '# Protocol'); assert.equal(tipoArchimate({ tipo: 'estandar', atributos: { clase: 'Protocolo' } }), 'Artifact');
});

test('exportar e importar: especialización y clase del estándar', () => {
  const M = modelo(); M.elementos.get('EST-1').atributos = { clase: 'Protocolo' };
  const { xml } = exportarArchimate(M);
  assert.ok(xml.includes('<value xml:lang="es"># Node</value>')); assert.ok(xml.includes('<value xml:lang="es"># Protocol</value>'));
  const libro = libroDeArchimate(xmlAArbol(xml), { elementos: new Map(), relaciones: new Map(), vistas: new Map() });
  const est = libro.elementos.find(e => e.codigo === 'E-1');
  assert.equal(est.tipo, 'estandar'); assert.equal(est['at:clase'], 'Protocolo');
  assert.equal(libro.relaciones.filter(r => r.tipo === 'cumple').length, 1); assert.equal(libro.relaciones.filter(r => r.tipo === 'intercambia').length, 1);
  assert.ok(libro.relaciones.every(r => !r.motivo));
});

const minimo = (els, rels, props = '') => xmlAArbol(`<?xml version="1.0"?><model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" identifier="m"><name>X</name><elements>${els.map(([id, t]) => `<element identifier="${id}" xsi:type="${t}"><name>${id}</name></element>`).join('')}</elements><relationships>${rels}</relationships>${props}</model>`);

test('needline: formato nuevo, antiguo y ajeno dan lo mismo', () => {
  const pd = '<propertyDefinitions><propertyDefinition identifier="p1" type="string"><name>NAF relación</name></propertyDefinition></propertyDefinitions>';
  const rel = (t, naf) => `<relationship identifier="r" source="a" target="b" xsi:type="${t}">${naf ? '<properties><property propertyDefinitionRef="p1"><value>intercambia</value></property></properties>' : ''}</relationship>`;
  for (const [t, naf] of [['Flow', true], ['Association', true], ['Association', false]]) {
    const l = libroDeArchimate(minimo([['a', 'BusinessActor'], ['b', 'BusinessActor']], rel(t, naf), pd), vacio());
    assert.deepEqual(l.relaciones.map(r => [r.tipo, r.motivo]), [['intercambia', undefined]], t + naf); assert.equal(l.elementos.length, 2);
  }
});

test('importar sin propiedades NAF: tipos y relaciones de antes, y Contract; Grouping y Artifact se descartan', () => {
  const l = libroDeArchimate(minimo([['ac', 'BusinessActor'], ['f', 'BusinessFunction'], ['p', 'BusinessProcess'], ['n', 'Node'], ['d', 'Device'], ['k', 'Constraint'], ['c', 'Contract'], ['s', 'ApplicationService'], ['w', 'ApplicationComponent'], ['g', 'Grouping'], ['x', 'Artifact'], ['r', 'BusinessRole'], ['cp', 'Capability']],
    [['Realization', 'n', 'k'], ['Association', 'd', 'c'], ['Realization', 'w', 's'], ['Assignment', 'r', 'f'], ['Realization', 'f', 'cp'], ['Serving', 's', 'f']].map(([t, a, b], i) => `<relationship identifier="r${i}" source="${a}" target="${b}" xsi:type="${t}"/>`).join('')), vacio());
  assert.deepEqual(l.elementos.map(e => e.motivo ? 'no' : e.tipo), ['nodo', 'actividad', 'actividad', 'recurso', 'recurso', 'estandar', 'estandar', 'servicio', 'software', 'no', 'no', 'rol', 'capacidad']);
  assert.deepEqual(l.relaciones.map(r => r.motivo || r.tipo), ['cumple', 'cumple', 'implementa', 'realiza', 'contribuye', 'soporta']);
});

/* Una función por capa, con su ejecutor, y un nodo asignado a un recurso externo. */
function modeloL4P4() {
  const elementos = new Map(), relaciones = new Map();
  const el = (tipo, id, atributos = {}) => elementos.set(id, { id, tipo, codigo: id, nombre: 'N ' + id, descripcion: '', capaC3: '', estado: 'Propuesto', atributos, rev: 1 });
  el('actividad', 'ACT-1'); el('funcion', 'FUN-1'); el('funcion', 'FUN-2', { capaFuncion: 'Aplicación' }); el('funcion', 'FUN-3', { capaFuncion: 'Negocio' });
  el('recurso', 'REC-1', { ambito: 'Externo' }); el('software', 'SW-1'); el('rol', 'ROL-1'); el('plataforma', 'PLT-1'); el('nodo', 'NOD-1');
  const rel = (id, tipo, de, a) => relaciones.set(id, { id, tipo, de, a });
  rel('e1', 'ejecuta', 'REC-1', 'FUN-1'); rel('e2', 'ejecuta', 'SW-1', 'FUN-2'); rel('e3', 'ejecuta', 'ROL-1', 'FUN-3'); rel('e4', 'ejecuta', 'PLT-1', 'FUN-1'); rel('e5', 'ejecuta', 'REC-1', 'FUN-2');
  for (const n of [1, 2, 3]) rel('r' + n, 'realiza', 'FUN-' + n, 'ACT-1');
  rel('a1', 'asigna', 'NOD-1', 'REC-1');
  return { elementos, relaciones, vistas: new Map([['V', { id: 'V', codigoNaf: 'L4-P4', nombre: 'Funciones', estado: 'Propuesto', elementos: [...elementos.keys()].filter(i => i !== 'NOD-1'), posiciones: {} }]]) };
}

test('función: su capa decide el Process y su especialización', () => {
  const f = capaFuncion => ({ tipo: 'funcion', atributos: capaFuncion ? { capaFuncion } : {} });
  assert.deepEqual([undefined, 'Tecnología', 'Aplicación', 'Negocio'].map(c => tipoArchimate(f(c))), ['TechnologyProcess', 'TechnologyProcess', 'ApplicationProcess', 'BusinessProcess']);
  assert.deepEqual([undefined, 'Aplicación', 'Negocio'].map(c => especialidad(f(c))), ['# Technology Process', '# Application Process', '# Business Process']);
});

test('ejecuta es Assignment si casan las capas y Association si no; función → actividad es Serving; nodo → recurso, Association', () => {
  const M = modeloL4P4(), r = id => relacionArchimate(M.relaciones.get(id), M);
  assert.deepEqual(['e1', 'e2', 'e3', 'e4', 'e5'].map(r), ['Assignment', 'Assignment', 'Assignment', 'Assignment', 'Association']);
  assert.deepEqual(['r1', 'r2', 'r3', 'a1'].map(r), ['Serving', 'Serving', 'Serving', 'Association']);
});

test('ida y vuelta: función con su capa, ejecuta, asigna y ámbito', () => {
  const M = modeloL4P4(), l = libroDeArchimate(xmlAArbol(exportarArchimate(M).xml), vacio());
  assert.ok([...l.elementos, ...l.relaciones].every(x => !x.motivo));
  assert.deepEqual(l.elementos.filter(e => e.tipo === 'funcion').map(e => e['at:capaFuncion']), [undefined, 'Aplicación', 'Negocio']);
  assert.equal(l.elementos.find(e => e.codigo === 'REC-1')['at:ambito'], 'Externo');
  assert.deepEqual(l.relaciones.map(x => [x.tipo, x.origen, x.destino]).sort(), [...M.relaciones.values()].map(x => [x.tipo, x.de, x.a]).sort());
});

test('sin «NAF tipo»: Application/Technology Process → función con su capa; Business Process → actividad', () => {
  const l = libroDeArchimate(minimo([['ap', 'ApplicationProcess'], ['tp', 'TechnologyProcess'], ['bp', 'BusinessProcess'], ['w', 'ApplicationComponent'], ['d', 'Device']],
    [['Assignment', 'w', 'ap'], ['Assignment', 'd', 'tp'], ['Serving', 'ap', 'bp'], ['Serving', 'tp', 'bp']].map(([t, a, b], i) => `<relationship identifier="r${i}" source="${a}" target="${b}" xsi:type="${t}"/>`).join('')), vacio());
  assert.deepEqual(l.elementos.map(e => [e.tipo, e['at:capaFuncion']]), [['funcion', 'Aplicación'], ['funcion', 'Tecnología'], ['actividad', undefined], ['software', undefined], ['recurso', undefined]]);
  assert.deepEqual(l.relaciones.map(r => r.motivo || r.tipo), ['ejecuta', 'ejecuta', 'realiza', 'realiza']);
});

/* Un equipo con interfaz técnica, una aplicación con la suya y una conexión de cada clase de red. */
function modeloInterfaces() {
  const elementos = new Map(), relaciones = new Map();
  const el = (tipo, id, atributos = {}) => elementos.set(id, { id, tipo, codigo: id, nombre: 'N ' + id, descripcion: '', capaC3: '', estado: 'Propuesto', atributos, rev: 1 });
  el('recurso', 'REC-1'); el('software', 'SW-1'); el('plataforma', 'PLT-1');
  el('interfazRecurso', 'IFR-1', { naturaleza: 'Señal', medio: 'RJ45', formato: 'IPv6' }); el('interfazRecurso', 'IFR-2', { capaInterfaz: 'Aplicación' }); el('interfazRecurso', 'IFR-3');
  el('conexion', 'CNX-1'); el('conexion', 'CNX-2', { naturaleza: 'Energía' }); el('conexion', 'CNX-3', { naturaleza: 'Mecánica' });
  const rel = (id, tipo, de, a) => relaciones.set(id, { id, tipo, de, a });
  rel('o1', 'ofrece', 'REC-1', 'IFR-1'); rel('o2', 'ofrece', 'SW-1', 'IFR-2'); rel('o3', 'ofrece', 'PLT-1', 'IFR-3'); rel('u1', 'usa', 'CNX-1', 'IFR-1');
  rel('c1', 'conecta', 'REC-1', 'CNX-1'); rel('c2', 'conecta', 'CNX-1', 'SW-1');
  return { elementos, relaciones, vistas: new Map([['V', { id: 'V', codigoNaf: 'P3', nombre: 'P3', estado: 'Propuesto', elementos: [...elementos.keys()], posiciones: {} }]]) };
}

test('interfaz de recurso y redes: tipo, especialización y relaciones', () => {
  const M = modeloInterfaces(), t = id => tipoArchimate(M.elementos.get(id)), r = id => relacionArchimate(M.relaciones.get(id), M);
  assert.deepEqual(['IFR-1', 'IFR-2', 'CNX-1', 'CNX-2', 'CNX-3'].map(t), ['TechnologyInterface', 'ApplicationInterface', 'CommunicationNetwork', 'DistributionNetwork', 'DistributionNetwork']);
  assert.deepEqual(['IFR-1', 'IFR-2', 'CNX-2'].map(id => especialidad(M.elementos.get(id))), ['# Technology Interface', '# Application Interface', '# Distribution Network']);
  assert.deepEqual(['o1', 'o2', 'o3', 'u1', 'c2'].map(r), ['Composition', 'Composition', 'Association', 'Association', 'Association']);
});

test('ida y vuelta: interfaces, sus atributos y la naturaleza de la conexión', () => {
  const M = modeloInterfaces(), l = libroDeArchimate(xmlAArbol(exportarArchimate(M).xml), vacio()), de = c => l.elementos.find(e => e.codigo === c);
  assert.ok([...l.elementos, ...l.relaciones].every(x => !x.motivo));
  assert.deepEqual([de('IFR-1').tipo, de('IFR-1')['at:naturaleza'], de('IFR-1')['at:medio'], de('IFR-1')['at:formato'], de('IFR-2')['at:capaInterfaz'], de('CNX-3')['at:naturaleza']], ['interfazRecurso', 'Señal', 'RJ45', 'IPv6', 'Aplicación', 'Mecánica']);
  assert.deepEqual(l.relaciones.map(x => [x.tipo, x.origen, x.destino]).sort(), [...M.relaciones.values()].map(x => [x.tipo, x.de, x.a]).sort());
});

test('ajenas: DistributionNetwork entra como conexión de Energía y las interfaces siguen siendo de servicio', () => {
  const l = libroDeArchimate(minimo([['n', 'DistributionNetwork'], ['i', 'ApplicationInterface'], ['j', 'TechnologyInterface']], ''), vacio());
  assert.deepEqual(l.elementos.map(e => [e.tipo, e['at:naturaleza']]), [['conexion', 'Energía'], ['interfaz', undefined], ['interfaz', undefined]]);
});

import { sembrarDemo } from '../../app/modulos/arquitectura/js/demo.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
test('importar: la demo entera, con sus interfaces de recurso, vuelve sin errores y con sus atributos', async () => {
  const io = new IoSimulado(new KvMemoria()); await sembrarDemo(io, 'Z:/p'); const A = await abrirModelo(io, 'Z:/p', { sondeoMs: 3600000 }), M = A.modelo(); A.parar();
  const a = analizar(vacio(), libroDeArchimate(xmlAArbol(exportarArchimate(M, { proyecto: 'P' }).xml), vacio()));
  assert.deepEqual([...a.elementos, ...a.relaciones].filter(x => x.accion === 'error').map(x => x.motivo), []);
  const de = (l, c) => l.find(e => (e.datos || e).codigo === c), ifr = [...M.elementos.values()].find(e => e.codigo === 'IFR-1'); assert.deepEqual(de(a.elementos, 'IFR-1').datos.atributos, ifr.atributos);
});

test('especializa: Specialization entre iguales, ida y vuelta, y al importar de otra herramienta', () => {
  const e = (id, tipo, capaC3 = '') => ({ id, tipo, codigo: id, nombre: id, descripcion: '', capaC3, estado: 'Propuesto' });
  const M = { elementos: new Map([e('R-1', 'recurso'), e('R-2', 'recurso'), e('S-1', 'servicio'), e('S-2', 'servicio', 'Communications Services')].map(x => [x.id, x])),
    relaciones: new Map([['REL-1', { id: 'REL-1', tipo: 'especializa', de: 'R-1', a: 'R-2' }], ['REL-2', { id: 'REL-2', tipo: 'especializa', de: 'S-1', a: 'S-2' }]]), vistas: new Map() };
  assert.equal(relacionArchimate(M.relaciones.get('REL-1'), M), 'Specialization');
  assert.equal(relacionArchimate(M.relaciones.get('REL-2'), M), 'Association', 'los dos servicios son de capas distintas');
  const r = analizar(vacio(), libroDeArchimate(xmlAArbol(exportarArchimate(M).xml), vacio()));
  assert.deepEqual(r.relaciones.filter(x => x.accion === 'nuevo').map(clave).sort(), ['especializa|R-1|R-2', 'especializa|S-1|S-2']);
  const sin = exportarArchimate(M).xml.replace(/<value[^>]*>especializa<\/value>/g, '<value></value>');
  assert.equal(libroDeArchimate(xmlAArbol(sin), vacio()).relaciones[0].tipo, 'especializa');
});
