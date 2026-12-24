/* =====================================================================
   Vértice · Arquitectura — dibujo SVG de una vista (genera el elemento, sin estado propio).
   Todo texto del modelo entra con textContent: nunca se interpreta como HTML.
   ===================================================================== */
import { TIPOS, VISTAS, CAPAS_C3, esExterno } from './catalogo.js';
import { colocarVista } from './disposicion.js';
import { elementosDeVista, relacionesDeVista } from './modelo.js';
import { flujosPorNeedline } from './flujos.js';
import { estereotipo, relacionUml } from './uml.js';
import { tipoArchimate, relacionArchimate, especialidad, CAPA_ARCHIMATE } from './archimate.js';

const NS = 'http://www.w3.org/2000/svg';
const ANCHO_CAJA = 180, ALTO_CAJA = 64, MARGEN = 24, CAR_LINEA = 22, MAX_LINEAS = 2;   // 22 caracteres a 12,5 px caben en los 160 px útiles de la caja

/* Un color por fila NAF (nunca solo el color: cada tipo lleva además su letra). */
export const COLOR_FILA = { C: '#2f7fd8', S: '#7a52c4', L: '#1f9a6a', P: '#d9822b', A: '#7a8794' };
/* Capas C3: color y sigla corta (la sigla identifica la capa aunque se confundan los tonos). */
const COLOR_CAPA = ['#8c6d3f', '#2f7fd8', '#1f9a6a', '#7a52c4', '#c2509a', '#d9822b', '#c0392b', '#4a7f8a'];
const SIGLA_CAPA = ['CTX', 'CAP', 'APP', 'COI', 'CES', 'COM', 'IA', 'SMC'];
const SIN_CAPA = { color: '#8a949e', sigla: '–' };
const AMBAR = '#e0a100';
/* Notación ArchiMate: relleno por capa e icono del tipo (16×16, trazo oscuro). */
const COLOR_AM = { estrategia: '#f5deaa', motivacion: '#ccccff', negocio: '#ffffb5', aplicacion: '#b5ffff', tecnologia: '#c9e7b7', implementacion: '#ffe0e0' };
const TINTA_AM = '#1b1f24';
const c = (cx, cy, r) => ['circle', { cx, cy, r }], p = d => ['path', { d }], r = (x, y, width, height, rx = 0) => ['rect', { x, y, width, height, rx }];
const ICONOS_AM = {
  Capability: [p('M2 14h4v-4h4V6h4v8H2z'), p('M6 14v-4h4v4M10 10V6')],
  Goal: [c(8, 8, 6.5), c(8, 8, 3.5), c(8, 8, 0.8)],
  Plateau: [p('M5 4h9M3.5 8h9M2 12h9')],
  ApplicationService: [r(1, 4, 14, 8, 4)], TechnologyService: [r(1, 4, 14, 8, 4)], BusinessService: [r(1, 4, 14, 8, 4)],
  ApplicationInterface: [c(11, 8, 3.5), p('M1 8h6.5')], TechnologyInterface: [c(11, 8, 3.5), p('M1 8h6.5')],
  Grouping: [r(1, 5, 14, 9), p('M1 5V2h8v3')],
  BusinessRole: [p('M4 4h8M4 12h8M4 4a2 4 0 0 0 0 8'), ['ellipse', { cx: 12, cy: 8, rx: 2, ry: 4 }]],
  BusinessProcess: [p('M1 6h8V3l6 5-6 5v-3H1z')], ApplicationProcess: [p('M1 6h8V3l6 5-6 5v-3H1z')], TechnologyProcess: [p('M1 6h8V3l6 5-6 5v-3H1z')],
  BusinessObject: [r(1, 3, 14, 10), p('M1 6h14')], Contract: [r(1, 3, 14, 10), p('M1 6h14M1 10h14')],
  ApplicationComponent: [r(4, 2, 11, 12), r(1.5, 4.5, 5, 2.5), r(1.5, 9, 5, 2.5)],
  Device: [r(2, 2, 12, 9, 1.5), p('M4 11l-3 3h14l-3-3')], Artifact: [p('M3 1h7l3 3v11H3zM10 1v3h3')],
  Equipment: [c(6, 10, 4), c(11.5, 4.5, 2.8)],
  DistributionNetwork: [p('M1 8h14M4 5L1 8l3 3M12 5l3 3-3 3')],
  /* UML: nodo físico. El software lleva el de componente, que es el mismo en las dos notaciones. */
  Nodo: [p('M1 5h10v10H1zM1 5l4-4h10v10l-4 4M11 5l4-4')],
  CommunicationNetwork: [p('M1 12L5 4h9l-4 8z'), c(5, 4, 1.4), c(14, 4, 1.4), c(10, 12, 1.4), c(1, 12, 1.4)],
};
function icono(tipo) {
  const g = el('g', { class: 'icono-am', fill: 'none', stroke: TINTA_AM, 'stroke-width': 1.2, 'stroke-linejoin': 'round' });
  for (const [n, a] of ICONOS_AM[tipo] || [r(2, 2, 12, 12)]) g.append(el(n, a));
  return g;
}
/* Marcadores de las relaciones ArchiMate: [atributos del path, marcador al inicio, marcador al final]. */
const ESTILO_REL_AM = {
  Composition: [{}, 'rombo', null], Aggregation: [{}, 'rombo-hueco', null], Realization: [{ 'stroke-dasharray': '5 3' }, null, 'hueca'], Serving: [{}, null, 'abierta'],
  Specialization: [{}, null, 'hueca'],
  Assignment: [{}, 'punto', 'llena'], Association: [{}, null, null], Flow: [{ 'stroke-dasharray': '6 3' }, null, 'llena'],
};
/* Líneas de UML: igual que las de ArchiMate, con los mismos marcadores. */
const ESTILO_REL_UML = {
  composicion: [{}, 'rombo', null], generalizacion: [{}, null, 'hueca'], realizacion: [{ 'stroke-dasharray': '5 3' }, null, 'hueca'],
  dependencia: [{ 'stroke-dasharray': '6 3' }, null, 'abierta'], asociacion: [{}, null, null],
};
const ICONO_UML = { software: 'ApplicationComponent', recurso: 'Nodo', plataforma: 'Nodo' }, REDONDEADAS_UML = ['actividad', 'funcion'];
function marcadoresAm(defs, prefijo) {
  const m = (id, attrs, hijo) => { const k = el('marker', { id: prefijo + id, viewBox: '0 0 12 12', refX: attrs.refX, refY: 6, markerWidth: 10, markerHeight: 10, orient: 'auto-start-reverse' }); k.append(hijo); defs.append(k); };
  /* Los de inicio se dibujan girados: refX en su extremo final los deja fuera de la caja. */
  m('am-rombo', { refX: 11 }, el('path', { d: 'M1 6L6 2l5 4-5 4z', style: `fill:${TINTA_AM};stroke:${TINTA_AM}` }));
  m('am-rombo-hueco', { refX: 11 }, el('path', { d: 'M1 6L6 2l5 4-5 4z', style: `fill:#ffffff;stroke:${TINTA_AM}` }));
  m('am-hueca', { refX: 11 }, el('path', { d: 'M1 1l10 5-10 5z', style: `fill:#ffffff;stroke:${TINTA_AM}` }));
  m('am-abierta', { refX: 11 }, el('path', { d: 'M1 1l10 5-10 5', style: `fill:none;stroke:${TINTA_AM}` }));
  m('am-llena', { refX: 11 }, el('path', { d: 'M1 1l10 5-10 5z', style: `fill:${TINTA_AM};stroke:${TINTA_AM}` }));
  m('am-punto', { refX: 5.5 }, el('circle', { cx: 3, cy: 6, r: 2.5, style: `fill:${TINTA_AM}` }));
}

/* Prefijo propio de cada dibujo: dos SVG en la misma página no comparten ids de recorte ni de punta de flecha. */
let dibujos = 0;

function el(nombre, atributos = {}, texto) {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/* Parte `texto` en líneas de ~`ancho` caracteres (máx. `max`); si no cabe, la última acaba en «…». */
export function cortarNombre(texto, ancho = CAR_LINEA, max = MAX_LINEAS) {
  const palabras = String(texto ?? '').split(/\s+/).filter(Boolean);
  const lineas = [];
  let actual = '', recortado = false;
  const cerrar = () => { if (actual) { lineas.push(actual); actual = ''; } };
  outer: for (let palabra of palabras) {
    while (palabra.length > ancho) {            // palabra más larga que la línea: se parte
      cerrar();
      lineas.push(palabra.slice(0, ancho)); palabra = palabra.slice(ancho);
      if (lineas.length >= max) { recortado = true; break outer; }
    }
    if (!palabra) continue;
    if (actual && (actual + ' ' + palabra).length > ancho) cerrar();
    if (lineas.length >= max) { recortado = true; break; }
    actual = actual ? actual + ' ' + palabra : palabra;
  }
  if (!recortado) cerrar();
  if (lineas.length > max) { lineas.length = max; recortado = true; }
  if (recortado && lineas.length) {
    const u = lineas.length - 1;
    lineas[u] = lineas[u].slice(0, ancho - 1).replace(/\s+$/, '') + '…';
  }
  return lineas;
}

function estiloElemento(e, colorPor, notacion) {
  const def = TIPOS[e.tipo];
  if (notacion === 'archimate') { const t = tipoArchimate(e); return { color: '#5b6876', relleno: COLOR_AM[CAPA_ARCHIMATE[t]] || '#ffffff', am: t, especialidad: especialidad(e) }; }
  /* UML: caja blanca; el color del tipo o de la capa queda en el borde, y la sigla de la capa junto al estereotipo. */
  if (notacion === 'uml') { const b = estiloElemento(e, colorPor); return { color: b.color, relleno: '#ffffff', am: ICONO_UML[e.tipo] || '', radio: REDONDEADAS_UML.includes(e.tipo) ? 18 : 0, especialidad: `«${estereotipo(e)}»` + (colorPor === 'capa' ? ' · ' + b.sigla : '') }; }
  if (colorPor === 'capa') {
    const i = CAPAS_C3.indexOf(e.capaC3);
    return i < 0 ? SIN_CAPA : { color: COLOR_CAPA[i], sigla: SIGLA_CAPA[i] };
  }
  return { color: COLOR_FILA[def?.fila] || SIN_CAPA.color, sigla: def?.letra || '?' };
}

function dibujarCaja(e, caja, estilo, marca, prefijo) {
  const g = el('g', { 'data-id': e.id, class: 'caja', 'data-x': caja.x, 'data-y': caja.y, transform: `translate(${caja.x},${caja.y})`, tabindex: 0 });
  g.append(el('title', {}, `${e.codigo ? e.codigo + ' · ' : ''}${e.nombre || ''} (${TIPOS[e.tipo]?.nombre || e.tipo})`));
  const clip = el('clipPath', { id: prefijo + 'clip-' + String(e.id).replace(/[^A-Za-z0-9_-]/g, '_') });
  clip.append(el('rect', { x: 0, y: 0, width: caja.w - 6, height: caja.h }));
  g.append(clip);
  const am = 'am' in estilo, tinta = am ? { style: `fill:${TINTA_AM}` } : {};
  /* En ArchiMate el relleno va en style (gana a la hoja de estilos; la selección lo pisa con !important). */
  g.append(el('rect', { class: 'fondo' + (am ? ' am' : ''), width: caja.w, height: caja.h, rx: estilo.radio ?? 6, stroke: estilo.color, ...(esExterno(e) ? { 'stroke-dasharray': '7 4' } : {}), ...(am ? { style: `fill:${estilo.relleno}` } : {}) }));
  if (!am) {
    g.append(el('rect', { class: 'banda', width: 5, height: caja.h, rx: 2, fill: estilo.color }));
    g.append(el('circle', { cx: 22, cy: 16, r: 10, fill: estilo.color }));
    g.append(el('text', { class: 'letra', x: 22, y: 20, 'text-anchor': 'middle' }, estilo.sigla));
  } else if (estilo.am) {
    const ic = icono(estilo.am); ic.setAttribute('transform', `translate(${caja.w - (marca ? 48 : 24)},7)`);
    ic.append(el('title', {}, estilo.am)); g.append(ic);
  }
  /* El código se recorta antes de la marca de requisitos (si la hay) y del icono ArchiMate, en la esquina superior derecha. */
  const clipCod = el('clipPath', { id: clip.id + '-cod' });
  clipCod.append(el('rect', { x: 0, y: 0, width: caja.w - (marca ? 28 : 6) - (estilo.am ? 22 : 0), height: 28 }));
  g.append(clipCod);
  const gCod = el('g', { 'clip-path': `url(#${clipCod.id})` });
  gCod.append(el('text', { class: 'codigo', x: am ? 12 : 38, y: am ? 14 : 20, ...tinta }, e.codigo || e.id));
  if (am) gCod.append(el('text', { class: 'especialidad', x: 12, y: 25, style: `fill:${TINTA_AM};font-size:9px` }, estilo.especialidad));
  g.append(gCod);
  const gNombre = el('g', { 'clip-path': `url(#${clip.id})` });
  cortarNombre(e.nombre).forEach((linea, i) => gNombre.append(el('text', { class: 'nombre', x: am ? 12 : 14, y: 40 + i * 14, ...tinta }, linea)));
  g.append(gNombre);
  if (marca) {
    const aviso = marca.cambiado, sin = !aviso && !marca.requisitos;
    const color = aviso ? '#c0392b' : sin ? AMBAR : '#1f9a6a';
    const txt = aviso ? '!' : String(marca.requisitos || 0);
    const m = el('g', { class: 'marca' + (aviso ? ' cambiado' : sin ? ' sin' : ''), transform: `translate(${caja.w - 15},15)` });   // r 10: queda 5 px dentro del borde
    m.append(el('title', {}, aviso ? 'Algún requisito cambió desde la última revisión' : sin ? 'Sin requisitos trazados' : `${marca.requisitos} requisito(s) trazados`));
    m.append(el('circle', { r: 10, fill: color }));
    m.append(el('text', { class: 'marca-txt', y: 4, 'text-anchor': 'middle' }, txt));
    g.append(m);
  }
  return g;
}

/* Leyenda: solo lo que aparece en la vista. Devuelve el grupo y su alto. */
function leyenda(elementos, colorPor, ancho, notacion) {
  const g = el('g', { class: 'leyenda' });
  const items = [];
  if (notacion === 'archimate') {
    const vistos = new Map();
    for (const e of elementos) vistos.set(especialidad(e), e);
    for (const [n, e] of vistos) items.push({ color: COLOR_AM[CAPA_ARCHIMATE[tipoArchimate(e)]] || '#ffffff', sigla: '', texto: `${n} (${TIPOS[e.tipo]?.nombre || e.tipo})`, borde: true });
  } else if (notacion === 'uml') {
    const vistos = new Map(elementos.map(e => [estereotipo(e) + e.tipo, e]));
    for (const e of vistos.values()) items.push({ color: colorPor === 'capa' ? '#ffffff' : COLOR_FILA[TIPOS[e.tipo].fila], sigla: '', texto: `«${estereotipo(e)}» (${TIPOS[e.tipo].nombre})`, borde: true });
  }
  if (notacion === 'archimate' || notacion === 'uml' && colorPor !== 'capa') { /* ya están los tipos */ } else if (colorPor === 'capa') {
    const usadas = new Set(elementos.map(e => CAPAS_C3.indexOf(e.capaC3)));
    [...usadas].sort((a, b) => a - b).forEach(i => items.push(i < 0 ? { ...SIN_CAPA, texto: 'Sin capa C3' } : { color: COLOR_CAPA[i], sigla: SIGLA_CAPA[i], texto: CAPAS_C3[i] }));
  } else {
    const vistos = new Set(elementos.map(e => e.tipo));
    for (const t of Object.keys(TIPOS)) if (vistos.has(t)) items.push({ color: COLOR_FILA[TIPOS[t].fila], sigla: TIPOS[t].letra, texto: `${TIPOS[t].nombre} (${TIPOS[t].nombreNaf})` });
  }
  if (elementos.some(esExterno)) items.push({ color: 'none', sigla: '', texto: 'Externo (borde discontinuo)', borde: true, raya: true });
  let x = 0, y = 0;
  for (const it of items) {
    const w = 40 + it.texto.length * 6.4;
    if (x > 0 && x + w > ancho) { x = 0; y += 24; }
    const f = el('g', { transform: `translate(${x},${y})` });
    f.append(el('circle', { cx: 9, cy: 9, r: 9, fill: it.color, ...(it.borde ? { stroke: '#5b6876' } : {}), ...(it.raya ? { 'stroke-dasharray': '4 3' } : {}) }), el('text', { class: 'letra', x: 9, y: 13, 'text-anchor': 'middle' }, it.sigla), el('text', { class: 'leyenda-txt', x: 24, y: 13 }, it.texto));
    g.append(f); x += w;
  }
  return { g, alto: items.length ? y + 24 : 0 };
}

function trazado(puntos) { return puntos.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' '); }

/* Aristas para disponer: en el árbol el padre es `de` (en L4, `contribuye` tiene la capacidad como padre; en `especializa`, el general). */
function aristasDisposicion(rels, def) {
  return rels.map(r => {
    if (r.tipo === 'contribuye' && def?.disposicion === 'arbol') return { id: r.id, de: r.a, a: r.de, jerarquia: true, real: r };
    if (r.tipo === 'especializa') return { id: r.id, de: r.a, a: r.de, jerarquia: true, real: r };
    return { id: r.id, de: r.de, a: r.a, jerarquia: r.tipo === 'descompone', real: r };
  });
}

/** Lo que necesitan colocarVista, disponer y recolocarSeleccion para una vista: { nodos, aristas, modo, posiciones }. */
export function entradaDisposicion(M, vistaId) {
  const vista = M.vistas.get(vistaId), def = vista && VISTAS[vista.codigoNaf];
  return {
    nodos: elementosDeVista(M, vistaId).map(e => ({ id: e.id })),
    aristas: aristasDisposicion(relacionesDeVista(M, vistaId), def).map(({ id, de, a, jerarquia }) => ({ id, de, a, jerarquia })),
    modo: def?.disposicion || 'arbol',
    posiciones: vista?.posiciones || {},
  };
}

/* dibujarVista(M, vistaId, { colorPor, marcas, notacion: null (cajas propias) | 'uml' | 'archimate' }) → SVGSVGElement */
export function dibujarVista(M, vistaId, { colorPor = 'tipo', marcas, notacion = null } = {}) {
  const am = notacion === 'archimate', uml = notacion === 'uml';
  const vista = M.vistas.get(vistaId);
  const def = vista && VISTAS[vista.codigoNaf];
  const elementos = elementosDeVista(M, vistaId), rels = relacionesDeVista(M, vistaId);
  const aristas = aristasDisposicion(rels, def);
  const dis = colocarVista(entradaDisposicion(M, vistaId));

  const ley = leyenda(elementos, colorPor, Math.max(dis.ancho, 480), notacion);
  const ancho = Math.max(dis.ancho, 480) + 2 * MARGEN;
  const altoDibujo = dis.alto + MARGEN;
  const alto = altoDibujo + (ley.alto ? ley.alto + MARGEN : 0) + MARGEN;

  const prefijo = 'v' + (++dibujos) + '-';
  const svg = el('svg', { xmlns: NS, class: 'vista-svg', viewBox: `0 0 ${ancho} ${alto}`, role: 'img', 'aria-label': def ? `Vista ${vista.codigoNaf} ${def.nombre}` : 'Vista' });
  svg.append(el('defs', {}, undefined));
  const marcador = el('marker', { id: prefijo + 'flecha', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse' });
  marcador.append(el('path', { d: 'M0 0 L10 5 L0 10 z', class: 'punta' }));
  svg.firstChild.append(marcador);
  if (am || uml) marcadoresAm(svg.firstChild, prefijo);
  if (!elementos.length) svg.append(el('text', { class: 'vacio', x: ancho / 2, y: 60, 'text-anchor': 'middle' }, 'La vista no tiene elementos todavía'));

  /* Las posiciones guardadas pueden ser negativas: el mundo se traslada para que todo quede dentro del viewBox. */
  const mundo = el('g', { class: 'mundo', transform: `translate(${MARGEN - dis.minX},${MARGEN - dis.minY})` });
  const gAristas = el('g', { class: 'aristas' }), gCajas = el('g', { class: 'cajas' });
  const trazaDe = new Map(aristas.map(a => [a.id, a.real]));
  const nFlujos = rels.some(r => r.tipo === 'intercambia') ? flujosPorNeedline(M) : new Map();
  const marcasDe = (extra, ini, fin) => ({ ...(extra['stroke-dasharray'] ? { style: `stroke-dasharray:${extra['stroke-dasharray']}` } : {}), ...(ini ? { 'marker-start': `url(#${prefijo}am-${ini})` } : {}), ...(fin ? { 'marker-end': `url(#${prefijo}am-${fin})` } : {}) });
  for (const ar of dis.aristas) {
    const real = trazaDe.get(ar.id);
    /* La flecha va siempre en el sentido real de→a, aunque la disposición use otro padre. */
    const puntos = ar.de === real.de ? ar.puntos : [...ar.puntos].reverse();
    /* «descompone» es la línea del árbol (todo–parte), sin punta; el resto lleva flecha en el sentido de→a. */
    let marcas = real.tipo === 'descompone' ? {} : { 'marker-end': `url(#${prefijo}flecha)` }, clase = 'arista ' + real.tipo;
    if (am) {
      const t = relacionArchimate(real, M), [extra, ini, fin] = ESTILO_REL_AM[t] || ESTILO_REL_AM.Association;
      clase += ' am-' + t;
      marcas = marcasDe(extra, ini, fin);
    }
    const u = uml && relacionUml(real, M);
    if (u) {
      const [extra, ...puntas] = ESTILO_REL_UML[u.clase], [ini, fin] = u.alReves ? puntas.reverse() : puntas;
      clase += ' uml-' + u.clase; marcas = marcasDe(extra, ini, fin);
    }
    const p = el('path', { d: trazado(puntos), class: clase, ...marcas, 'data-rel': real.id, 'data-de': real.de, 'data-a': real.a });
    p.append(el('title', {}, real.tipo + (real.descripcion ? ': ' + real.descripcion : '')));
    gAristas.append(p);
    /* En la L3, cada needline dice cuántos flujos de información lleva. */
    const n = real.tipo === 'intercambia' ? nFlujos.get(real.id) : 0;
    const texto = n ? `${n} flujo${n === 1 ? '' : 's'}` : u?.etiqueta;
    if (texto) {
      /* En el tramo más largo: en uno corto pisaría la punta. */
      const largo = i => Math.hypot(puntos[i + 1].x - puntos[i].x, puntos[i + 1].y - puntos[i].y);
      let i = 0; for (let j = 1; j < puntos.length - 1; j++) if (largo(j) > largo(i)) i = j;
      const m = puntos[i], s = puntos[i + 1];
      gAristas.append(el('text', { class: 'etiqueta-arista', x: (m.x + s.x) / 2, y: (m.y + s.y) / 2 - 4, 'text-anchor': 'middle', 'data-rel': real.id }, texto));
    }
  }
  for (const e of elementos) {
    const caja = dis.nodos.get(e.id);
    if (caja) gCajas.append(dibujarCaja(e, caja, estiloElemento(e, colorPor, notacion), marcas?.get(e.id), prefijo));
  }
  mundo.append(gAristas, gCajas);
  svg.append(mundo);
  if (ley.alto) { ley.g.setAttribute('transform', `translate(${MARGEN},${altoDibujo + MARGEN})`); svg.append(ley.g); }
  return svg;
}
