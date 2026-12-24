/* =====================================================================
   Vértice · Arquitectura — intercambio con ArchiMate (Model Exchange File Format 3.x), sin DOM.
   ArchiMate es formato de intercambio y notación, no un segundo metamodelo: equivalencias fijas NAF ↔ ArchiMate.
   - tipoArchimate(e), relacionArchimate(r, M): tipo ArchiMate de un elemento o relación NAF.
   - exportarArchimate(M, { proyecto, requisitosDe }) → { xml, avisos }.
   - arbolDeDocumento(doc) (navegador) y libroDeArchimate(arbol, M) → el libro { elementos, relaciones } de importar.js.
   ===================================================================== */
import { VISTAS, ATRIBUTOS, TIPOS, RELACIONES } from './catalogo.js';
import { colocarVista } from './disposicion.js';
import { entradaDisposicion } from './dibujo.js';
import { relacionesDeVista, relacionPermitida, siguienteId } from './modelo.js';

export const NS_ARCHIMATE = 'http://www.opengroup.org/xsd/archimate/3.0/';
export const NS_XSI = 'http://www.w3.org/2001/XMLSchema-instance';

/* Tipos y especializaciones de «NAFv4.1 ArchiMate Implementation» (OTAN): el nodo es genérico (Grouping) y el recurso, un Device. */
export const TIPO_ARCHIMATE = {
  objetivo: 'Goal', capacidad: 'Capability', fase: 'Plateau', servicio: 'ApplicationService', interfaz: 'ApplicationInterface',
  nodo: 'Grouping', actividad: 'BusinessProcess', informacion: 'Flow', software: 'ApplicationComponent', recurso: 'Device',
  plataforma: 'Equipment', rol: 'BusinessRole', funcion: 'TechnologyProcess', interfazRecurso: 'TechnologyInterface', conexion: 'CommunicationNetwork', estandar: 'Contract',
};
export const CAPA_ARCHIMATE = {
  Capability: 'estrategia', Goal: 'motivacion', Outcome: 'motivacion', Constraint: 'motivacion', Principle: 'motivacion',
  BusinessActor: 'negocio', BusinessRole: 'negocio', BusinessFunction: 'negocio', BusinessProcess: 'negocio', BusinessService: 'negocio',
  BusinessInterface: 'negocio', BusinessObject: 'negocio', Contract: 'negocio',
  ApplicationComponent: 'aplicacion', ApplicationService: 'aplicacion', ApplicationInterface: 'aplicacion', ApplicationProcess: 'aplicacion',
  Node: 'tecnologia', Device: 'tecnologia', SystemSoftware: 'tecnologia', TechnologyService: 'tecnologia', TechnologyInterface: 'tecnologia', TechnologyProcess: 'tecnologia',
  CommunicationNetwork: 'tecnologia', DistributionNetwork: 'tecnologia', Path: 'tecnologia', Equipment: 'tecnologia', Facility: 'tecnologia', Artifact: 'tecnologia',
  Plateau: 'implementacion',
};
const CAPAS_TECNOLOGIA = ['Core Enterprise Services', 'Communications Services'];

/* La capa de una función de recurso decide su Process (NAFv4.1 §37.3). */
const PROCESO = { 'Aplicación': 'ApplicationProcess', Negocio: 'BusinessProcess' };
const CAPA_DE_PROCESO = { ApplicationProcess: 'Aplicación', TechnologyProcess: 'Tecnología' };
const REDES = { 'Energía': 'DistributionNetwork', 'Mecánica': 'DistributionNetwork' };
const esProtocolo = e => e?.tipo === 'estandar' && e.atributos?.clase === 'Protocolo';
export function tipoArchimate(e) {
  if (e?.tipo === 'servicio' && CAPAS_TECNOLOGIA.includes(e.capaC3)) return 'TechnologyService';
  if (esProtocolo(e)) return 'Artifact';
  if (e?.tipo === 'funcion') return PROCESO[e.atributos?.capaFuncion] || 'TechnologyProcess';
  if (e?.tipo === 'interfazRecurso') return e.atributos?.capaInterfaz === 'Aplicación' ? 'ApplicationInterface' : 'TechnologyInterface';
  if (e?.tipo === 'conexion') return REDES[e.atributos?.naturaleza] || TIPO_ARCHIMATE.conexion;
  return TIPO_ARCHIMATE[e?.tipo] || 'Grouping';
}
const ESPECIALIDAD = {
  objetivo: 'Goal', capacidad: 'Capability', fase: 'Enterprise Phase', servicio: 'Application Service', interfaz: 'Application Interface',
  nodo: 'Node', actividad: 'Operational Activity', informacion: 'Information Object', software: 'Application', recurso: 'Device',
  plataforma: 'Equipment', rol: 'Post', estandar: 'Standard',
};
/* Nombre de la especialización en la guía, con su «#»: «# Node». */
export function especialidad(e) {
  if (tipoArchimate(e) === 'TechnologyService') return '# Technology Service';
  if (['funcion', 'interfazRecurso', 'conexion'].includes(e?.tipo)) return '# ' + tipoArchimate(e).replace(/(?!^)([A-Z])/g, ' $1');
  return '# ' + (esProtocolo(e) ? 'Protocol' : ESPECIALIDAD[e?.tipo] || 'Grouping');
}

/* Relación NAF → { tipo ArchiMate: pares (de|a) válidos }. Fuera de la tabla: Association (siempre válida). */
const REL_ARCHIMATE = {
  depende: { Serving: ['Capability|Capability'] },
  soporta: { Serving: ['ApplicationService|BusinessProcess', 'TechnologyService|BusinessProcess'] },
  contribuye: { Realization: ['BusinessProcess|Capability'] },
  implementa: { Realization: ['ApplicationComponent|ApplicationService', 'Device|TechnologyService'] },
  realiza: { Assignment: ['BusinessRole|BusinessProcess'], Serving: ['TechnologyProcess|BusinessProcess', 'ApplicationProcess|BusinessProcess', 'BusinessProcess|BusinessProcess'] },
  ejecuta: { Assignment: ['Device|TechnologyProcess', 'Equipment|TechnologyProcess', 'ApplicationComponent|ApplicationProcess', 'BusinessRole|BusinessProcess'] },
  ofrece: { Composition: ['Device|TechnologyInterface', 'ApplicationComponent|ApplicationInterface'] },
  intercambia: { Flow: ['Grouping|Grouping'] },
};

/* ¿Tiene esta clase de relación símbolo propio entre algún par de tipos? Las demás son siempre Association. */
export const conSimboloArchimate = tipo => tipo === 'descompone' || tipo === 'especializa' || Object.hasOwn(REL_ARCHIMATE, tipo);

export function relacionArchimate(r, M) {
  const de = tipoArchimate(M.elementos.get(r.de)), a = tipoArchimate(M.elementos.get(r.a));
  if (r.tipo === 'descompone') return de !== a ? 'Association' : de === 'Grouping' ? 'Aggregation' : 'Composition';
  if (r.tipo === 'especializa') return de === a ? 'Specialization' : 'Association';
  return Object.entries(REL_ARCHIMATE[r.tipo] || {}).find(([, pares]) => pares.includes(`${de}|${a}`))?.[0] || 'Association';
}

/* --- XML --- */
const escXml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
export const idXml = (...partes) => partes.map(p => String(p).replace(/[^A-Za-z0-9_.-]/g, '_')).join('-');
const nombre = s => `<name xml:lang="es">${escXml(s)}</name>`;
const doc = s => String(s ?? '').trim() ? `<documentation xml:lang="es">${escXml(s)}</documentation>` : '';

/* Definiciones de propiedad: nombre visible → identificador. */
export const PROPIEDADES = ['NAF código', 'NAF tipo', 'NAF relación', 'Estado', 'Capa C3', 'Requisitos', 'NAF transportado por', 'NAF especialización',
  ...new Set(Object.values(ATRIBUTOS).flat().map(a => a.nombre))];
const PD = new Map(PROPIEDADES.map((n, i) => [n, 'pd-' + (i + 1)]));
const nombreAtributo = new Map(Object.values(ATRIBUTOS).flat().map(a => [a.clave, a.nombre]));
function propiedades(pares) {
  const ps = pares.filter(([, v]) => String(v ?? '').trim() !== '');
  return ps.length ? `<properties>${ps.map(([n, v]) => `<property propertyDefinitionRef="${PD.get(n)}"><value xml:lang="es">${escXml(v)}</value></property>`).join('')}</properties>` : '';
}
const deAtributos = e => Object.entries(e.atributos || {}).filter(([k]) => nombreAtributo.has(k)).map(([k, v]) => [nombreAtributo.get(k), v]);

const FILAS = 'CSLPA', orden = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
export const porVista = (a, b) => {
  const fa = FILAS.indexOf((a.codigoNaf || '?')[0]), fb = FILAS.indexOf((b.codigoNaf || '?')[0]);
  return (fa < 0 ? 9 : fa) - (fb < 0 ? 9 : fb) || orden.compare(a.codigoNaf || '', b.codigoNaf || '') || orden.compare(a.id, b.id);
};
export const porCodigo = (a, b) => orden.compare(a.codigo || a.id, b.codigo || b.id);

/* El esquema no admite secciones vacías. */
const seccion = (etq, items) => items.length ? `\n<${etq}>${items.join('\n')}</${etq}>` : '';

export function exportarArchimate(M, { proyecto = '', requisitosDe = () => [] } = {}) {
  const avisos = [];
  const el = id => M.elementos.get(id);
  const rels = [...M.relaciones.values()].filter(r => el(r.de) && el(r.a));
  /* Un flujo con un emisor y un receptor (nodos) va como Flow; sus emite/recibe/transporta van dentro. */
  const flows = new Map();
  for (const f of [...M.elementos.values()].filter(e => e.tipo === 'informacion').sort(porCodigo)) {
    const em = rels.find(r => r.tipo === 'emite' && r.a === f.id && el(r.de).tipo === 'nodo');
    const re = rels.find(r => r.tipo === 'recibe' && r.de === f.id && el(r.a).tipo === 'nodo');
    if (em && re) flows.set(f.id, { de: em.de, a: re.a, cnx: rels.filter(r => r.tipo === 'transporta' && r.a === f.id && el(r.de).tipo === 'conexion').map(r => el(r.de)).sort(porCodigo) });
    else avisos.push(`El flujo ${f.codigo || f.id} no tiene emisor y receptor: se exporta como Business Object.`);
  }
  const dentroDeFlow = r => ['emite', 'recibe', 'transporta'].includes(r.tipo) && flows.has(r.tipo === 'recibe' ? r.de : r.a);
  const tipoEl = e => e.tipo === 'informacion' ? 'BusinessObject' : tipoArchimate(e);
  const propsEl = e => [['NAF código', e.codigo], ['NAF tipo', e.tipo], ['Estado', e.estado], ['Capa C3', e.capaC3], ...deAtributos(e), ['Requisitos', (requisitosDe(e.id) || []).join(', ')]];

  const elementos = [...M.elementos.values()].filter(e => !flows.has(e.id)).sort(porCodigo).map(e =>
    `<element identifier="${idXml('id', e.id)}" xsi:type="${tipoEl(e)}">${nombre(e.nombre)}${doc(e.descripcion)}${propiedades([...propsEl(e), ['NAF especialización', especialidad(e)]])}</element>`);
  const exportadas = rels.filter(r => !dentroDeFlow(r));
  const relaciones = [
    ...exportadas.map(r => `<relationship identifier="${idXml('id', r.id)}" source="${idXml('id', r.de)}" target="${idXml('id', r.a)}" xsi:type="${relacionArchimate(r, M)}">${r.descripcion ? doc(r.descripcion) : ''}${propiedades([['NAF relación', r.tipo]])}</relationship>`),
    ...[...flows].map(([id, f]) => { const e = el(id); return `<relationship identifier="${idXml('id', id)}" source="${idXml('id', f.de)}" target="${idXml('id', f.a)}" xsi:type="Flow">${nombre(e.nombre)}${doc(e.descripcion)}${propiedades([...propsEl(e), ['NAF relación', 'informacion'], ['NAF transportado por', f.cnx.map(k => k.codigo || k.id).join(', ')]])}</relationship>`; }),
  ];
  const exportada = new Set(exportadas.map(r => r.id));

  const vistas = [...M.vistas.values()].sort(porVista).map(v => {
    const dis = colocarVista(entradaDisposicion(M, v.id)), ref = id => idXml('n', v.id, id);
    const nodos = [...dis.nodos].map(([id, c]) => `<node identifier="${ref(id)}" elementRef="${idXml('id', id)}" xsi:type="Element" x="${Math.round(c.x - dis.minX)}" y="${Math.round(c.y - dis.minY)}" w="${Math.round(c.w)}" h="${Math.round(c.h)}"/>`);
    const cons = relacionesDeVista(M, v.id).filter(r => exportada.has(r.id) && dis.nodos.has(r.de) && dis.nodos.has(r.a))
      .map(r => `<connection identifier="${idXml('c', v.id, r.id)}" relationshipRef="${idXml('id', r.id)}" xsi:type="Relationship" source="${ref(r.de)}" target="${ref(r.a)}"/>`);
    const titulo = `${v.codigoNaf} · ${VISTAS[v.codigoNaf]?.nombre || ''} — ${v.nombre || ''}`;
    return `<view identifier="${idXml('id', v.id)}" xsi:type="Diagram">${nombre(titulo)}${nodos.join('')}${cons.join('')}</view>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<model xmlns="${NS_ARCHIMATE}" xmlns:xsi="${NS_XSI}" identifier="id-modelo">${nombre(proyecto || 'Arquitectura')}`
    + seccion('elements', elementos) + seccion('relationships', relaciones)
    + `\n<propertyDefinitions>${PROPIEDADES.map(n => `<propertyDefinition identifier="${PD.get(n)}" type="string">${nombre(n)}</propertyDefinition>`).join('')}</propertyDefinitions>`
    + (vistas.length ? `\n<views><diagrams>${vistas.join('\n')}</diagrams></views>` : '') + '\n</model>\n';
  return { xml, avisos };
}

/* --- Importar --- */
export const ILEGIBLE = 'No se pudo leer el fichero como ArchiMate (.xml)';
const IMPORTA = {
  Goal: 'objetivo', Outcome: 'objetivo', Capability: 'capacidad', Plateau: 'fase',
  ApplicationService: 'servicio', TechnologyService: 'servicio', BusinessService: 'servicio',
  ApplicationInterface: 'interfaz', TechnologyInterface: 'interfaz', BusinessInterface: 'interfaz',
  BusinessActor: 'nodo', BusinessFunction: 'actividad', BusinessProcess: 'actividad',
  ApplicationComponent: 'software', SystemSoftware: 'software', Node: 'recurso', Device: 'recurso',
  Equipment: 'plataforma', Facility: 'plataforma', BusinessRole: 'rol', CommunicationNetwork: 'conexion', DistributionNetwork: 'conexion', Path: 'conexion', ApplicationProcess: 'funcion', TechnologyProcess: 'funcion',
  Constraint: 'estandar', Principle: 'estandar', Contract: 'estandar',
};

/* DOM (DOMParser) → árbol { nombre, atributos, hijos, texto } con nombres sin prefijo (xsi:type queda en atributos.type). */
export function arbolDeDocumento(doc) {
  const de = n => {
    const atributos = {};
    for (const a of n.attributes) if (a.prefix !== 'xmlns' && a.name !== 'xmlns') atributos[a.localName] = a.value;
    const hijos = [...n.children].map(de);
    return { nombre: n.localName, atributos, hijos, texto: hijos.length ? '' : n.textContent };
  };
  return doc?.documentElement ? de(doc.documentElement) : null;
}

const hijos = (n, nombre) => (n?.hijos || []).filter(h => h.nombre === nombre);
const hijo = (n, nombre) => hijos(n, nombre)[0];
const txt = n => String(n?.texto ?? '').trim();

/* Libro para analizar(): una fila por elemento con equivalente (y las descartadas con su motivo) y una por relación. */
export function libroDeArchimate(arbol, M) {
  if (arbol?.nombre !== 'model') throw new Error(ILEGIBLE);
  const defs = new Map(hijos(hijo(arbol, 'propertyDefinitions'), 'propertyDefinition').map(d => [d.atributos.identifier, txt(hijo(d, 'name'))]));
  const props = n => new Map(hijos(hijo(n, 'properties'), 'property').map(p => [defs.get(p.atributos.propertyDefinitionRef), txt(hijo(p, 'value'))]));
  const atributosDe = (pr, tipo) => Object.fromEntries((ATRIBUTOS[tipo] || []).filter(a => pr.get(a.nombre)).map(a => ['at:' + a.clave, pr.get(a.nombre)]));
  const els = hijos(hijo(arbol, 'elements'), 'element'), rels = hijos(hijo(arbol, 'relationships'), 'relationship');

  /* Códigos ya usados: los del modelo y los que trae el fichero; los nuevos siguen al mayor de su prefijo. */
  const usados = [...M.elementos.values()].map(e => e.codigo).filter(Boolean);
  for (const n of [...els, ...rels]) { const c = props(n).get('NAF código'); if (c) usados.push(c); }
  const codigo = (pr, tipo) => { const c = pr.get('NAF código'); if (c) return c; const n = siguienteId(tipo, usados); usados.push(n); return n; };

  const elementos = [], relaciones = [], porId = new Map();
  const fe = f => elementos.push({ fila: elementos.length + 1, hoja: 'ArchiMate (elementos)', ...f });
  const fr = f => relaciones.push({ fila: relaciones.length + 1, hoja: 'ArchiMate (relaciones)', ...f });
  for (const n of els) {
    const t = n.atributos.type, pr = props(n), nom = txt(hijo(n, 'name'));
    const tipo = TIPOS[pr.get('NAF tipo')] ? pr.get('NAF tipo') : IMPORTA[t];
    if (!tipo) {
      fe({ tipo: t, nombre: nom, motivo: `«${nom}» — ${t}: ${t === 'Requirement' ? 'los requisitos van en el módulo Requisitos' : 'sin equivalente NAF'}` });
      continue;
    }
    const c = codigo(pr, tipo);
    porId.set(n.atributos.identifier, { codigo: c, tipo });
    fe({ tipo, codigo: c, nombre: nom, descripcion: txt(hijo(n, 'documentation')), capa: pr.get('Capa C3') || '', ...(tipo === 'funcion' && !pr.get('NAF tipo') ? { 'at:capaFuncion': CAPA_DE_PROCESO[t] } : {}), ...(t === 'DistributionNetwork' ? { 'at:naturaleza': 'Energía' } : {}), ...atributosDe(pr, tipo) });
  }

  /* Needlines: una por par de nodos (en cualquier sentido), contando las del modelo. */
  const par = (x, y) => [x, y].sort().join('|');
  const needlines = new Set([...M.relaciones.values()].filter(r => r.tipo === 'intercambia').map(r => par(M.elementos.get(r.de)?.codigo, M.elementos.get(r.a)?.codigo)));
  const intercambia = (o, d) => { const k = par(o, d); if (needlines.has(k)) return; needlines.add(k); fr({ tipo: 'intercambia', origen: o, destino: d }); };
  /* Tipo NAF de una relación sin «NAF relación»: la primera cuyo tipo ArchiMate y par de tipos coinciden. */
  const inferir = (t, de, a) => {
    if ((t === 'Composition' || t === 'Aggregation') && de === a) return 'descompone';
    /* Como se exportaban antes de NAFv4.1, y como las traen otras herramientas. */
    if (t === 'Association' && de === 'nodo' && a === 'nodo') return 'intercambia';
    if (t === 'Realization' && a === 'estandar') return 'cumple';
    if (t === 'Assignment' && a === 'funcion' && relacionPermitida('ejecuta', de, a)) return 'ejecuta';
    const fx = { elementos: new Map([['d', { tipo: de }], ['a', { tipo: a }]]) };
    return Object.keys(RELACIONES).find(k => relacionPermitida(k, de, a) && relacionArchimate({ tipo: k, de: 'd', a: 'a' }, fx) === t) || null;
  };
  for (const n of rels) {
    const t = n.atributos.type, pr = props(n), nom = txt(hijo(n, 'name')) || t;
    const o = porId.get(n.atributos.source), d = porId.get(n.atributos.target);
    if (!o || !d) { fr({ tipo: pr.get('NAF relación') || t, origen: '', destino: '', motivo: `«${nom}»: ${!o ? 'el origen' : 'el destino'} no se ha importado` }); continue; }
    if (t === 'Flow' && pr.get('NAF relación') !== 'intercambia') {
      if (o.tipo !== 'nodo' || d.tipo !== 'nodo') { fr({ tipo: 'Flow', origen: o.codigo, destino: d.codigo, motivo: `«${nom}»: Flow solo entre nodos` }); continue; }
      const c = codigo(pr, 'informacion');
      fe({ tipo: 'informacion', codigo: c, nombre: txt(hijo(n, 'name')) || `Flujo ${o.codigo} → ${d.codigo}`, descripcion: txt(hijo(n, 'documentation')), ...atributosDe(pr, 'informacion') });
      fr({ tipo: 'emite', origen: o.codigo, destino: c }); fr({ tipo: 'recibe', origen: c, destino: d.codigo }); intercambia(o.codigo, d.codigo);
      for (const k of (pr.get('NAF transportado por') || '').split(',').map(x => x.trim()).filter(Boolean)) fr({ tipo: 'transporta', origen: k, destino: c });
      continue;
    }
    const naf = RELACIONES[pr.get('NAF relación')] ? pr.get('NAF relación') : inferir(t, o.tipo, d.tipo);
    if (!naf) { fr({ tipo: t, origen: o.codigo, destino: d.codigo, motivo: `«${nom}» — ${t}: sin equivalente NAF entre ${TIPOS[o.tipo].nombre} y ${TIPOS[d.tipo].nombre}` }); continue; }
    if (naf === 'intercambia') intercambia(o.codigo, d.codigo);
    else fr({ tipo: naf, origen: o.codigo, destino: d.codigo });
  }
  return { elementos, relaciones };
}
