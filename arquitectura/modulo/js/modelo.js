/* =====================================================================
   Vértice · Arquitectura — operaciones puras sobre el modelo (sin DOM).
   M = { elementos: Map<id,El>, relaciones: Map<id,Rel>, vistas: Map<id,Vista> }
   ===================================================================== */
import { TIPOS, RELACIONES, VISTAS } from './catalogo.js';

/** Siguiente id libre: PREFIJO-NNNN (máximo existente + 1). Acepta una clave de TIPOS o un prefijo ('REL','VIS'). */
export function siguienteId(tipoOPrefijo, idsExistentes) {
  const prefijo = TIPOS[tipoOPrefijo] ? TIPOS[tipoOPrefijo].prefijo : tipoOPrefijo;
  const ini = prefijo + '-';
  let max = 0;
  for (const id of idsExistentes || []) {
    if (typeof id !== 'string' || !id.startsWith(ini)) continue;
    const n = id.slice(ini.length);
    if (/^\d+$/.test(n)) max = Math.max(max, parseInt(n, 10));
  }
  return ini + String(max + 1).padStart(4, '0');
}

/** ¿Admite la relación `tipoRel` de un elemento de tipo `tipoDe` a uno de tipo `tipoA`? */
export function relacionPermitida(tipoRel, tipoDe, tipoA) {
  const r = RELACIONES[tipoRel];
  if (!r) return false;
  return r.permitidas.some(([d, a]) =>
    (d === '*' || (d === '=' ? tipoDe === tipoA : d === tipoDe)) &&
    (a === '*' || (a === '=' ? tipoDe === tipoA : a === tipoA)));
}

/** ¿Cerraría un círculo la relación «especializa» de → a? (A sería un tipo de sí mismo.) */
export function cierraCiclo(M, { tipo, de, a }) {
  if (tipo !== 'especializa') return false;
  const generales = new Set([a]);
  for (const x of generales) for (const r of M.relaciones.values()) if (r.tipo === tipo && r.de === x) generales.add(r.a);
  return generales.has(de);
}

export function elementosDeVista(M, vistaId) {
  const v = M.vistas.get(vistaId);
  if (!v) return [];
  return (v.elementos || []).map(id => M.elementos.get(id)).filter(Boolean);
}

/** Relaciones del tipo admitido por la vista con ambos extremos en ella. */
export function relacionesDeVista(M, vistaId) {
  const v = M.vistas.get(vistaId);
  const def = v && VISTAS[v.codigoNaf];
  if (!def) return [];
  const en = new Set((v.elementos || []).filter(id => M.elementos.has(id)));
  return [...M.relaciones.values()].filter(r => def.relaciones.includes(r.tipo) && en.has(r.de) && en.has(r.a));
}

/** Relaciones y vistas que usan el elemento (para avisar antes de borrarlo). */
export function usosDe(M, elId) {
  return {
    relaciones: [...M.relaciones.values()].filter(r => r.de === elId || r.a === elId),
    vistas: [...M.vistas.values()].filter(v => (v.elementos || []).includes(elId)),
  };
}

const TIPOS_CADENA = new Set(['contribuye', 'soporta', 'implementa', 'ejecuta', 'realiza']);

// Recorrido en anchura sobre las aristas de la cadena; `haciaA` sigue de→a (arriba), si no a→de (abajo).
function recorrer(M, elId, haciaA) {
  const rels = [...M.relaciones.values()].filter(r => TIPOS_CADENA.has(r.tipo));
  const vistos = new Set([elId]);
  const salida = [];
  let frente = [elId];
  while (frente.length) {
    const sig = [];
    for (const cur of frente) {
      for (const r of rels) {
        const origen = haciaA ? r.de : r.a, destino = haciaA ? r.a : r.de;
        if (origen !== cur || vistos.has(destino)) continue;
        vistos.add(destino);
        const e = M.elementos.get(destino);
        if (e) { salida.push(e); sig.push(destino); }
      }
    }
    frente = sig;
  }
  return salida;
}

/** Cadena de trazabilidad: arriba (hacia capacidades) y abajo (hacia recursos), más cercanos primero. */
export function cadena(M, elId) {
  return { arriba: recorrer(M, elId, true), abajo: recorrer(M, elId, false) };
}

/** Todo lo alcanzable por cualquier relación en ambos sentidos, sin el propio elemento. */
export function impacto(M, elId) {
  const vistos = new Set([elId]);
  const salida = [];
  let frente = [elId];
  const rels = [...M.relaciones.values()];
  while (frente.length) {
    const sig = [];
    for (const cur of frente) {
      for (const r of rels) {
        const otro = r.de === cur ? r.a : r.a === cur ? r.de : null;
        if (otro === null || vistos.has(otro)) continue;
        vistos.add(otro);
        const e = M.elementos.get(otro);
        if (e) { salida.push(e); sig.push(otro); }
      }
    }
    frente = sig;
  }
  return salida;
}

/* ---- Vistas en equipo: contenido, reapertura y fusión ---- */
/* Las posiciones son disposición, no contenido revisable: mover cajas no reabre una vista aprobada. */
const CONTENIDO_VISTA = { codigoNaf: '', nombre: '', proposito: '', supuestos: '', elementos: [] };
const FLUJO_VISTA = ['estado', 'vistoBueno', 'rev', 'porUltimo'];
const igual = (a, b) => JSON.stringify(ordenado(a)) === JSON.stringify(ordenado(b));
const ordenado = o => Array.isArray(o) ? o.map(ordenado) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, ordenado(o[k])])) : o;

/** ¿Cambia el contenido revisable de la vista (no su estado de aprobación)? */
export function cambiaContenidoVista(previa, nueva) {
  return Object.entries(CONTENIDO_VISTA).some(([k, def]) => !igual(previa?.[k] ?? def, nueva?.[k] ?? def));
}

/** Un cambio de contenido en una vista «Aprobado» la devuelve a «En revisión»; en «Aprobado» o «En revisión» se anula el visto bueno. */
export function reabrirSiCambia(previa, nueva) {
  if (!previa || !['Aprobado', 'En revisión'].includes(previa.estado) || !cambiaContenidoVista(previa, nueva)) return nueva;
  return { ...nueva, estado: nueva.estado === 'Aprobado' ? 'En revisión' : nueva.estado, vistoBueno: null };
}

/** «Aplicar mi versión» de una vista: sobre la actual, une elementos y posiciones y toma de la mía los demás campos de contenido.
    El estado de aprobación es el de la actual, pero el último autor es el de la mía (quien aplica no puede aprobar su cambio).
    Nunca quita lo que añadió otro. `existe(id)` filtra elementos borrados. */
export function fusionarVista(actual, mia, existe = () => true) {
  if (!actual) return { ...mia };
  const out = { ...actual };
  for (const [k, v] of Object.entries(mia)) if (!FLUJO_VISTA.includes(k) && k !== 'elementos' && k !== 'posiciones') out[k] = v;
  if (mia.porUltimo) out.porUltimo = mia.porUltimo;
  out.elementos = [...new Set([...(actual.elementos || []), ...(mia.elementos || [])])].filter(existe);
  const pos = fusionarPosiciones(actual.posiciones, mia.posiciones);
  out.posiciones = Object.fromEntries(Object.entries(pos).filter(([id]) => out.elementos.includes(id)));
  return out;
}

/** Posiciones de dos versiones de una vista: por caja gana la de `ts` más reciente (a igualdad, la mía).
    Un valor null en la mía quita la posición de esa caja. */
export function fusionarPosiciones(actuales = {}, mias = {}) {
  const out = { ...(actuales || {}) };
  for (const [id, p] of Object.entries(mias || {})) {
    if (p === null) { delete out[id]; continue; }
    if (!out[id] || String(p.ts || '') >= String(out[id].ts || '')) out[id] = p;
  }
  return out;
}

/** Relaciones que se pueden crear al unir dos cajas en una vista: válidas entre sus tipos y dibujadas por la vista,
    primero en el sentido dibujado (de → a) y luego en el contrario, sin las que ya existen iguales. */
export function relacionesPosibles(M, codigoNaf, deId, aId) {
  const def = VISTAS[codigoNaf], de = M.elementos.get(deId), a = M.elementos.get(aId);
  if (!def || !de || !a || deId === aId) return [];
  const existe = (tipo, x, y) => [...M.relaciones.values()].some(r => r.tipo === tipo && r.de === x && r.a === y);
  const out = [];
  for (const [x, y] of [[de, a], [a, de]])
    for (const tipo of def.relaciones)
      if (relacionPermitida(tipo, x.tipo, y.tipo) && !existe(tipo, x.id, y.id) && !cierraCiclo(M, { tipo, de: x.id, a: y.id })) out.push({ tipo, nombre: RELACIONES[tipo].nombre, de: x.id, a: y.id });
  return out;
}

/** Texto para el aviso de borrado: en qué vistas está y cuántas relaciones de cada tipo tiene. */
export function resumenUsos(M, elId) {
  const u = usosDe(M, elId);
  if (!u.vistas.length && !u.relaciones.length) return 'No está en ninguna vista ni relación.';
  const vistas = u.vistas.map(v => `${v.codigoNaf ? v.codigoNaf + ' · ' : ''}${v.nombre || VISTAS[v.codigoNaf]?.nombre || v.id}`);
  const porTipo = new Map();
  for (const r of u.relaciones) { const n = RELACIONES[r.tipo]?.nombre || r.tipo; porTipo.set(n, (porTipo.get(n) || 0) + 1); }
  const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  return `Está en ${pl(vistas.length, 'vista', 'vistas')}${vistas.length ? ` (${vistas.join(', ')})` : ''} y en ${pl(u.relaciones.length, 'relación', 'relaciones')}${porTipo.size ? ` (${[...porTipo].map(([n, c]) => `${n}: ${c}`).join(', ')})` : ''}.`;
}
