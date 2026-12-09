/* =====================================================================
   Requisitos nuevos por CSV (los que no vienen de DOORS). Sin DOM.
   Entran siempre como «Propuesto», con quien importa como autor, y a
   partir de ahí son requisitos como los creados en el módulo.
   La lectura del fichero (codificación, separador, comillas) es la de DOORS.
   ===================================================================== */

import * as M from './modelo.js';
import { proponerMetodo, partirMetodos } from './doors.js';

export const CAMPOS = ['texto', 'sistema', 'nivel', 'titulo', 'tipo', 'padre', 'metodos', 'justificacion', 'notas'];
export const OBLIGATORIOS = ['texto', 'sistema', 'nivel'];
export const NOMBRES_CAMPOS = { texto: 'Texto', sistema: 'Sistema', nivel: 'Nivel', titulo: 'Título', tipo: 'Tipo', padre: 'Padre (ID de Vértice)',
  metodos: 'Métodos de verificación', justificacion: 'Justificación', notas: 'Notas' };
const CABECERAS = ['Texto*', 'Sistema*', 'Nivel*', 'Título', 'Tipo', 'Padre', 'Métodos', 'Justificación', 'Notas'];

/* Pueden importar el Técnico, el Responsable y el Administrador de Requisitos. */
export const ROLES_IMPORTAN = ['autor', 'autoridad', 'admin'];
export const puedeImportar = roles => (roles || []).some(r => ROLES_IMPORTAN.includes(r));

const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\*/g, '').toLowerCase().trim();
const SINONIMOS = {
  texto: ['texto', 'text', 'requisito', 'requirement', 'requirement text', 'descripcion', 'description'],
  sistema: ['sistema', 'system', 'subsistema', 'subsystem'],
  nivel: ['nivel', 'level'],
  titulo: ['titulo', 'title', 'heading'],
  tipo: ['tipo', 'type', 'categoria', 'category'],
  padre: ['padre', 'parent', 'padre (id de vertice)', 'parent id'],
  metodos: ['metodos', 'metodo', 'metodos de verificacion', 'metodo de verificacion', 'verification method', 'verification', 'method', 'methods'],
  justificacion: ['justificacion', 'rationale', 'justification'],
  notas: ['notas', 'notes', 'comentarios', 'comments']
};
export function proponerColumnas(cabeceras) {
  const out = Object.fromEntries(CAMPOS.map(c => [c, ''])), usadas = new Set();
  for (const c of CAMPOS) for (const s of SINONIMOS[c]) {
    const h = cabeceras.find(x => norm(x) === s && !usadas.has(x));
    if (h) { out[c] = h; usadas.add(h); break; }
  }
  return out;
}

const q = v => { v = String(v ?? ''); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const csv = filas => '﻿' + filas.map(r => r.map(q).join(';')).join('\r\n') + '\r\n';

/* Plantilla para Excel con dos filas de ejemplo que usan sistemas reales del proyecto. */
export function plantilla(d) {
  const sis = M.arbolSistemas(d).map(x => x.s), a = sis[0]?.codigo || 'SIS', b = (sis[1] || sis[0])?.codigo || a;
  const tipo = (d.config?.tipos || M.TIPOS_DEF)[0]?.codigo || '';
  return csv([CABECERAS,
    ['When the datalink is lost, the UAV shall return to the launch point.', a, 'L0', 'Retorno por pérdida de enlace', tipo, '', 'T, A', 'Requisito del cliente', 'Ejemplo: bórralo'],
    ['The ground station shall display the battery level.', b, 'L1', '', '', '', 'D', '', 'Ejemplo: bórralo']]);
}

const tituloDe = texto => { const p = String(texto).replace(/\s+/g, ' ').trim().split(' ').slice(0, 8).join(' '); return p.length > 80 ? p.slice(0, 77) + '…' : p; };
const textoComparable = t => norm(t).replace(/\s+/g, ' ').replace(/[.\s]+$/, '');

/* Qué haría cada fila, sin tocar el documento. columnas = { campo: cabecera }. */
export function analizar(d, filas, columnas = {}) {
  const celda = (f, c) => (columnas[c] ? f.celdas[columnas[c]] ?? '' : '').trim();
  const sistemas = Object.values(d.sistemas || {}), tipos = d.config?.tipos || M.TIPOS_DEF, fase = d.config?.fases?.[0] || M.FASES_DEF[0];
  const vivos = Object.values(d.requisitos).filter(r => r.estado !== 'Eliminado');
  const porId = new Map(vivos.map(r => [norm(r.id), r]));
  const existentes = new Map(); for (const r of vivos) if (r.texto) existentes.set(r.sistema + '\u0000' + textoComparable(r.texto), r);
  const enFichero = new Map();
  const out = filas.map(f => {
    const errores = [], avisos = [], texto = celda(f, 'texto');
    if (!texto) errores.push('Falta el texto');
    const vSis = celda(f, 'sistema'), sis = vSis && sistemas.find(s => norm(s.codigo) === norm(vSis) || norm(s.nombre) === norm(vSis));
    if (!sis) errores.push(vSis ? `Sistema desconocido: ${vSis}` : 'Falta el sistema');
    const nivel = celda(f, 'nivel').toUpperCase();
    if (!M.NIVELES.includes(nivel)) errores.push(nivel ? `Nivel desconocido: ${nivel}` : 'Falta el nivel');
    let tipo = ''; const vTipo = celda(f, 'tipo');
    if (vTipo) { const t = tipos.find(x => norm(x.codigo) === norm(vTipo) || norm(x.nombre) === norm(vTipo)); if (t) tipo = t.codigo; else avisos.push(`Tipo desconocido: ${vTipo} (queda sin tipo)`); }
    let padre = null; const vPad = celda(f, 'padre');
    if (vPad) { const p = porId.get(norm(vPad)); if (p) padre = p.uid; else errores.push(`Padre inexistente: ${vPad}`); }
    const planes = [];
    for (const v of partirMetodos(celda(f, 'metodos'))) {
      const m = proponerMetodo(v);
      if (!m) avisos.push(`Método desconocido: ${v} (se ignora)`); else if (!planes.some(p => p.metodo === m)) planes.push({ metodo: m, fase, moc: 4 });
    }
    if (texto && sis) {
      const k = sis.uid + '\u0000' + textoComparable(texto), ya = existentes.get(k), antes = enFichero.get(k);
      if (ya) avisos.push(`Posible duplicado de ${ya.id}`);
      if (antes) avisos.push(`Posible duplicado de la línea ${antes}`); else enFichero.set(k, f.linea);
    }
    const datos = { titulo: celda(f, 'titulo') || tituloDe(texto), texto, tipo, nivel, sistema: sis?.uid, padre, justificacion: celda(f, 'justificacion'), notas: celda(f, 'notas') };
    return { linea: f.linea, accion: errores.length ? 'error' : 'nuevo', errores, avisos, datos, planes: errores.length ? [] : planes };
  });
  const n = a => out.filter(x => x.accion === a).length;
  return { filas: out, resumen: { nuevos: n('nuevo'), errores: n('error'), planes: out.reduce((s, x) => s + x.planes.length, 0), avisos: out.filter(x => x.avisos.length).length } };
}

/* Crea los requisitos en una copia del documento (para publicarDocumento). Todo o nada. */
export function aplicar(doc, analisis, { cuenta, fichero = '' } = {}) {
  if (analisis.resumen.errores) throw new Error(`El fichero tiene ${analisis.resumen.errores} filas con error: no se importa nada`);
  const t = M.ahora(), ids = [];
  const reg = e => doc.registro.push(Object.assign({ n: (doc.registro.at(-1)?.n || 0) + 1, uid: M.uid('g'), fecha: t, cuenta }, e));
  for (const f of analisis.filas) {
    const r = M.requisitoNuevo(doc, { ...f.datos, cuenta, estado: 'Propuesto' });
    r.ver = 1; doc.requisitos[r.uid] = r; ids.push(r.id);
    for (const p of f.planes) { const pl = M.planNuevo({ requisito: r.uid, cuenta, metodo: p.metodo, fase: p.fase, moc: p.moc, estadoVV: 'No probado' }); pl.ver = 1; doc.planesVV[pl.uid] = pl; }
    reg({ tipo: 'importacion-csv-requisito', requisito: r.uid, id: r.id, rev: 1, estadoA: 'Propuesto', detalle: `Creado por importación CSV${fichero ? ` (${fichero}, línea ${f.linea})` : ''}` });
  }
  return doc;
}

export function informe(analisis) {
  const ACC = { nuevo: 'Nuevo', error: 'Error' };
  return csv([['linea', 'accion', 'titulo', 'errores', 'avisos'],
    ...analisis.filas.map(f => [f.linea, ACC[f.accion], f.datos.titulo, f.errores.join(' | '), f.avisos.join(' | ')])]);
}
