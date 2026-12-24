/* =====================================================================
   Vértice · Arquitectura — exportación a PlantUML (.puml), sin DOM.
   exportarPlantuml(M, { vistas, notacion, proyecto, fecha, requisitosDe }) → { texto, avisos }
   Un bloque @startuml…@enduml por vista. Las cajas las coloca PlantUML (no se conservan las posiciones).
   Toda etiqueta va en una sola línea y entre comillas: un nombre no puede formar una orden (!include…).
   ===================================================================== */
import { VISTAS, TIPOS, esExterno } from './catalogo.js';
import { elementosDeVista, relacionesDeVista } from './modelo.js';
import { tipoArchimate, relacionArchimate, especialidad, porVista, porCodigo } from './archimate.js';
import { estereotipo, relacionUml } from './uml.js';
import { COLOR_FILA } from './dibujo.js';
import { extremosFlujo, needlineDe } from './flujos.js';

/* Macros de la biblioteca archimate de PlantUML (comprobadas con PlantUML 1.2025.4). */
const MACRO = {
  Capability: 'Strategy_Capability', Goal: 'Motivation_Goal', Constraint: 'Motivation_Constraint',
  BusinessRole: 'Business_Role', BusinessProcess: 'Business_Process', BusinessObject: 'Business_Object', Contract: 'Business_Contract',
  ApplicationComponent: 'Application_Component', ApplicationService: 'Application_Service', ApplicationInterface: 'Application_Interface',
  Device: 'Technology_Device', Artifact: 'Technology_Artifact', TechnologyService: 'Technology_Service', CommunicationNetwork: 'Technology_CommunicationNetwork',
  TechnologyInterface: 'Technology_Interface', DistributionNetwork: 'Physical_DistributionNetwork',
  ApplicationProcess: 'Application_Process', TechnologyProcess: 'Technology_Process',
  Equipment: 'Physical_Equipment', Plateau: 'Implementation_Plateau',
};

const linea = s => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim();
/* Sin esto PlantUML toma <b> por negrita, <T> por un parámetro de la clase y «x» por un estereotipo. Volver a pasarla no cambia nada. */
const etiqueta = s => linea(s).replace(/"/g, "'").replace(/<(?!U\+[0-9A-F]{4}>)/g, '<U+003C>').replace(/«/g, '<U+00AB>').replace(/»/g, '<U+00BB>');
const nombreBloque = id => String(id).replace(/[^A-Za-z0-9_]/g, '_');
const textoEl = e => [e.codigo, e.nombre, esExterno(e) ? '(externo)' : ''].filter(Boolean).map(etiqueta).join('\\n');

/* UML: los diagramas de estructura compuesta con componentes; los demás, de clases. */
const CON_COMPONENTES = ['L2', 'L3', 'P2', 'P3'];
const LINEA_UML = { composicion: '*--', generalizacion: '--|>', realizacion: '..|>', dependencia: '..>', asociacion: '--' };

function bloque(M, v, { am, uml, proyecto, fecha, requisitosDe, flujos }) {
  const ids = new Map(), usados = new Set();
  const idDe = elId => {
    if (!ids.has(elId)) { const base = 'e_' + nombreBloque(elId); let id = base, n = 1; while (usados.has(id)) id = `${base}_${++n}`; usados.add(id); ids.set(elId, id); }
    return ids.get(elId);
  };
  const def = VISTAS[v.codigoNaf], els = elementosDeVista(M, v.id).sort(porCodigo), rels = relacionesDeVista(M, v.id);
  const out = [`@startuml ${nombreBloque(v.id)}`, `title ${linea(v.codigoNaf)} · ${def?.nombre || ''} — ${etiqueta(v.nombre)} (${linea(v.estado)})`];
  if (proyecto) out.push(`' ${linea([proyecto, fecha].filter(Boolean).join(' · '))}`);
  if (am) out.push('!include <archimate/Archimate>');
  if (!els.length) return [...out, 'note "Vista sin elementos" as N1', '@enduml'];
  const caja = CON_COMPONENTES.includes(v.codigoNaf) ? 'component' : 'class';
  if (uml && caja === 'class') out.push('hide circle', 'hide members');
  if (!am && !uml) for (const t of [...new Set(els.map(e => e.tipo))]) out.push(`skinparam rectangle<<${t}>> {`, `  BackgroundColor ${COLOR_FILA[TIPOS[t]?.fila] || '#7a8794'}`, '  FontColor #ffffff', '}');
  for (const e of els) {
    const reqs = (requisitosDe(e.id) || []).map(linea).filter(Boolean);
    if (reqs.length) out.push(`' ${linea(e.codigo || e.id)}: ${reqs.join(', ')}`);
    if (uml) out.push(`${caja} "${textoEl(e)}" as ${idDe(e.id)} <<${estereotipo(e)}>>`);
    else out.push(am ? `${MACRO[tipoArchimate(e)] || 'Grouping'}(${idDe(e.id)}, "«${especialidad(e)}»\\n${textoEl(e)}")` : `rectangle "${textoEl(e)}" <<${e.tipo}>> as ${idDe(e.id)}`);
  }
  const flecha = (de, a, texto, tipoAm) => am ? `Rel_${tipoAm}(${idDe(de)}, ${idDe(a)}, "${etiqueta(texto)}")` : `${idDe(de)} ${tipoAm === 'Composition' ? '*--' : '-->'} ${idDe(a)} : ${etiqueta(texto)}`;
  const lineaUml = (de, a, { clase, etiqueta: t, alReves }) => { const [x, y] = alReves ? [a, de] : [de, a]; return `${idDe(x)} ${LINEA_UML[clase]} ${idDe(y)}${t ? ' : ' + etiqueta(t) : ''}`; };
  for (const r of rels) {
    const fs = r.tipo === 'intercambia' ? flujos.get(r.id) || [] : [];
    if (uml) out.push(...(fs.length ? fs.map(f => lineaUml(f.de, f.a, { clase: 'dependencia', etiqueta: '«OperationalExchange» ' + textoEl(f.e).replace('\\n', ' ') })) : [lineaUml(r.de, r.a, relacionUml(r, M))]));
    else if (fs.length) for (const f of fs) out.push(flecha(f.de, f.a, textoEl(f.e).replace('\\n', ' '), 'Flow'));
    else out.push(flecha(r.de, r.a, r.tipo, am ? relacionArchimate(r, M) : r.tipo === 'descompone' ? 'Composition' : ''));
  }
  return [...out, '@enduml'];
}

export function exportarPlantuml(M, { vistas = null, notacion = 'naf', proyecto = '', fecha = '', requisitosDe = () => [] } = {}) {
  const vs = (vistas ? vistas.map(id => M.vistas.get(id)).filter(Boolean) : [...M.vistas.values()].sort(porVista));
  /* Flujos de información por needline (intercambia): en la vista, cada uno es una flecha emisor → receptor. */
  const flujos = new Map(), avisos = [];
  const infos = [...M.elementos.values()].filter(e => e.tipo === 'informacion').sort(porCodigo);
  for (const e of infos) {
    const { emisores: [de], receptores: [a] } = extremosFlujo(M, e.id), nl = de && a ? needlineDe(M, e.id) : null;
    if (nl) flujos.set(nl, [...(flujos.get(nl) || []), { e, de, a }]);
    else if (!de || !a) avisos.push(`El flujo ${e.codigo || e.id} no tiene emisor y receptor: no aparece en ningún diagrama.`);
  }
  const conNeedline = vs.some(v => relacionesDeVista(M, v.id).some(r => r.tipo === 'intercambia'));
  const texto = vs.map(v => bloque(M, v, { am: notacion === 'archimate', uml: notacion === 'uml', proyecto, fecha, requisitosDe, flujos }).join('\n')).join('\n\n') + '\n';
  return { texto, avisos: conNeedline ? avisos : [] };
}
