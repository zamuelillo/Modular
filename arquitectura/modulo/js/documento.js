/* =====================================================================
   Vértice · Arquitectura — contenido del documento de arquitectura (sin DOM): portada, una sección por vista aprobada
   (o por vista de una línea base cerrada) y anexos, como texto y tablas. Lo pinta pdf.js.
   Con una línea base todo sale de su modelo congelado y de sus trazas, nunca del modelo actual.
   ===================================================================== */
import { TIPOS, VISTAS } from './catalogo.js';
import { elementosDeVista, cadena } from './modelo.js';
import { validar } from './validacion.js';
import { filasMatriz, celdasDeFila, COLUMNAS } from './matriz.js';
import { tablasFlujos } from './flujos-ui.js';
import { modeloDe } from './lineas-base.js';
import { acuerdosDeVistas, resumen } from './acuerdos.js';
import { fotoPresupuestos, textoLimite, cifra } from './presupuestos.js';
import { adrsDeVistas, listaAdr, listaAsr, codReq, estadoEscrito } from './decisiones.js';
import { esExterno } from './catalogo.js';

/* Las fuentes estándar del PDF solo tienen WinAnsi: «→» pasa a «->» y lo demás que falte a «?». */
const CP1252 = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export const pdfTexto = s => [...String(s ?? '').replace(/→/g, '->')]
  .map(c => { const n = c.codePointAt(0); return n === 10 || (n >= 32 && n <= 126) || (n >= 160 && n <= 255) || CP1252.includes(c) ? c : '?'; }).join('');

const orden = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
const FILAS = 'CSLPA';
const fila = v => { const i = FILAS.indexOf((v.codigoNaf || '?')[0]); return i < 0 ? 9 : i; };
const cod = e => e.codigo || e.id;
const nombreNaf = v => { const n = String(VISTAS[v.codigoNaf]?.nombreNaf ?? ''); return n.startsWith(v.codigoNaf + ' ') ? n.slice(v.codigoNaf.length + 1) : n; };

function seccion(M, v, requisitosDe, avisos) {
  const els = elementosDeVista(M, v.id).slice().sort((a, b) => orden.compare(a.codigo || '', b.codigo || '') || orden.compare(a.id, b.id));
  const ids = new Set(els.map(e => e.id));
  return {
    id: v.id, titulo: [v.codigoNaf, nombreNaf(v), v.nombre].filter(Boolean).join(' · '), proposito: v.proposito || '', supuestos: v.supuestos || '',
    elementos: els.map(e => [cod(e), e.nombre || '', TIPOS[e.tipo]?.nombreNaf || e.tipo, e.capaC3 || '', e.descripcion || '']),
    trazabilidad: els.filter(e => ['S', 'P'].includes(TIPOS[e.tipo]?.fila)).map(e => {
      const arriba = cadena(M, e.id).arriba.filter(x => x.estado !== 'Retirado'), lista = t => arriba.filter(x => x.tipo === t).map(cod).join(', ');
      return [`${cod(e)} ${e.nombre || ''}`, e.capaC3 || '', lista('actividad'), lista('capacidad'), requisitosDe(e.id).filter(Boolean).map(r => String(r).replace(/^req:/, '')).join(', ')];
    }),
    avisos: avisos.filter(a => ids.has(a.elemento)).map(a => a.texto),
  };
}

function filaAcuerdo({ ac, fila, componentes, contenido, cambios, pendiente }) {
  const linea = f => `${f.cod} ${f.nombre}${Object.keys(f.campos).length ? ' (' + Object.entries(f.campos).map(([k, v]) => `${k}: ${v}`).join('; ') + ')' : ''}`;
  return [ac.referencia, componentes.map(e => `${cod(e)} ${e.nombre}${esExterno(e) ? ' (externo)' : ''}`).join(' - '), fila.estado + (pendiente ? '. Pendiente de aceptación' : ''),
    contenido.grupos.filter(g => !['Componente', 'Extremos'].includes(g.titulo) && g.filas.length).map(g => `${g.titulo}: ${g.filas.map(linea).join('. ')}`).join('\n') || '—', cambios.join('\n') || '—'];
}

/* Todos los ASR y los ADR que salen con esas vistas. */
function filasDecisiones(M, vistas, requisitos) {
  const en = new Set(adrsDeVistas(M, vistas)), lista = xs => xs.join(', ') || '—', texto = (t, x) => x ? `${t}: ${x}` : '';
  return [...listaAsr(M, requisitos).filter(f => f.estado !== 'No es ASR').map(f => ['ASR ' + codReq(f.ref), f.requisito?.titulo || '—', estadoEscrito(f, requisitos), `${f.asr.driver}: ${f.asr.motivo}`, lista(f.adrs), '—']),
    ...listaAdr(M, requisitos).filter(f => en.has(f.id)).map(f => [f.id, f.adr.titulo, estadoEscrito(f, requisitos), [texto('Contexto', f.adr.contexto), texto('Alternativas', f.adr.alternativas), texto('Decisión', f.adr.decision), texto('Consecuencias', f.adr.consecuencias), texto('Riesgos', f.adr.riesgos)].filter(Boolean).join('\n') || '—',
      lista([...f.adr.asrs.map(codReq), ...(f.adr.sustituye ? ['sustituye a ' + f.adr.sustituye] : []), ...(f.sustituidoPor ? ['sustituido por ' + f.sustituidoPor] : [])]), lista(f.adr.elementos.map(id => cod(M.elementos.get(id) || { id })))])];
}

/* informe: el de rigor.js, o lo que guardó la línea base al cerrarse (sin bloqueos: si no, no se habría cerrado). */
function filasListo({ bloqueos = [], fuera = [], eximidos, avisos }) {
  const texto = t => t.replaceAll('≤', '<=').replaceAll('≥', '>='), f = estado => x => { const e = x.excepcion || x; return [estado, x.bloque, texto(x.texto), e.motivo ? `${e.motivo}. ${e.por}, hasta el ${e.fecha}` : '—']; };
  return [...bloqueos.map(f('Bloquea')), ...fuera.map(f('Bloquea vistas sin aprobar')), ...eximidos.map(f('Eximido')), ...avisos.map(f('Aviso'))];
}

/* requisitos: Map para los ASR, o null si no se han podido leer. reqs: Map de trazas, o null si no se han podido leer. vistas: ids elegidos (en cualquier estado); null = las aprobadas, o todas las de la línea base. */
export function contenidoDocumento(actual, { reqs = new Map(), proyecto = '', origen = { tipo: 'actual' }, autor = '', fecha = '', vistas: elegidas = null, requisitos = null, informe = null } = {}) {
  const lb = origen.tipo === 'linea' ? origen.lb : null;
  const M = lb ? modeloDe(lb) : actual;
  const R = lb ? new Map(Object.entries(lb.trazas || {}).map(([id, refs]) => [id, { refs }])) : reqs || new Map();
  const requisitosDe = id => !lb && !reqs ? [null] : R.get(id)?.refs || [];
  const vistas = [...M.vistas.values()].filter(v => elegidas ? elegidas.includes(v.id) : lb || v.estado === 'Aprobado')
    .sort((a, b) => fila(a) - fila(b) || orden.compare(a.codigoNaf || '', b.codigoNaf || '') || orden.compare(a.id, b.id));
  const avisos = validar(M, { requisitosDe });
  const T = tablasFlujos(M);
  const anexos = [
    { titulo: 'Anexo A. Matriz de trazabilidad', cabecera: COLUMNAS, filas: filasMatriz(M, R).map(celdasDeFila) },
    { titulo: 'Anexo B. Flujos de información y cobertura', cabecera: ['ID', 'Flujo', 'Origen -> destino', 'Criticidad', 'Enlaces asignados', 'Estado'], filas: T.cobertura.map(f => f.celdas) },
    { titulo: 'Anexo C. Bloqueantes', cabecera: ['Regla', 'Elemento', 'Motivo'], filas: T.calidad.map(f => f.celdas) },
  ];
  if (lb) anexos.push({ titulo: 'Anexo D. Vistas fuera de la línea base', cabecera: ['Vista', 'Estado al cerrar'], filas: (lb.excluidas || []).map(x => [x.nombre || x.id, x.estado]) });
  /* ICD y contratos de esas vistas; una línea base no los congela. */
  const acuerdos = lb ? [] : acuerdosDeVistas(M, vistas.map(v => v.id));
  if (acuerdos.length) anexos.push({ titulo: 'Anexo D. ICD y contratos', cabecera: ['Documento', 'Componentes', 'Estado', 'Contenido actual', 'Cambios desde lo aprobado'], filas: acuerdos.map(id => filaAcuerdo(resumen(M, id, requisitosDe))) });
  const decisiones = lb ? [] : filasDecisiones(M, vistas.map(v => v.id), requisitos);
  if (decisiones.length) anexos.push({ titulo: `Anexo ${'ABCDEF'[anexos.length]}. ASR y decisiones`, cabecera: ['Documento', 'Título', 'Estado', 'Contenido', 'Relacionados', 'Elementos'], filas: decisiones });
  /* A diferencia de los anteriores, la línea base sí los congela. */
  const presupuestos = fotoPresupuestos(M, vistas.map(v => v.id), requisitos), n = x => x === null ? '—' : cifra(x);
  if (presupuestos.length) anexos.push({ titulo: `Anexo ${'ABCDEF'[anexos.length]}. Presupuestos`, cabecera: ['Presupuesto', 'Límite', 'Partidas (cuota / previsto)', 'Previsto', 'Margen', 'Estado'], filas: presupuestos.map(f => [`${f.id} ${f.nombre}`, `${textoLimite(f.limite)} (${f.requisito}, ${f.version}). ${f.regla}`.replace('≤', '<=').replace('≥', '>='),
    f.partidas.map(x => `${x.codigo} ${x.nombre}: ${x.cuota || '—'} / ${n(x.previsto)}${x.superaCuota ? ' (supera su cuota)' : ''}`).join('\n') || '—', n(f.total), n(f.margen), f.estado + (f.riesgo ? `: ${f.riesgo.motivo}. Se encarga ${f.riesgo.encargado}; se revisa el ${f.riesgo.fecha}` : '')]) });
  const listo = lb ? lb.listo : informe;
  if (listo) anexos.push({ titulo: `Anexo ${'ABCDEFG'[anexos.length]}. Estado para la línea base: ${listo.estado || 'LISTO'}, perfil ${listo.perfil}`, cabecera: ['Estado', 'Bloque', 'Qué pasa', 'Motivo y fecha de la excepción'], filas: filasListo(listo) });
  return {
    portada: { titulo: 'Documento de arquitectura', proyecto, fecha, autor,
      origen: lb ? `Línea base ${lb.nombre}, cerrada el ${String(lb.cerrada || '').slice(0, 10)} por ${lb.cerradaPor || '—'} (hash ${String(lb.hash || '').slice(0, 12)})` : elegidas ? 'Estado actual: vistas elegidas' : 'Estado actual: vistas aprobadas' },
    /* Elegidas a mano puede haberlas sin aprobar: cada una dice su estado. */
    vistas: vistas.map(v => { const s = seccion(M, v, requisitosDe, avisos); return elegidas ? { ...s, titulo: `${s.titulo} (${v.estado})` } : s; }),
    anexos,
  };
}
