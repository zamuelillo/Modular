/* =====================================================================
   Importación de requisitos de DOORS por CSV (sin DOM: se prueba en Node).
   DOORS manda sobre sus requisitos: se reconocen por módulo + ID, se
   actualizan al reimportar y en Vértice no se edita su contenido.
   ===================================================================== */

import * as M from './modelo.js';

// ---------------------------------------------------------------- lectura

/* Texto del fichero: UTF-8 (con o sin BOM) o, si no es UTF-8 válido, Windows-1252 (habitual en DOORS). */
export function decodificar(bytes) {
  let s;
  if (typeof bytes === 'string') s = bytes;
  else {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('windows-1252').decode(b); }
  }
  return s.replace(/^﻿/, '');
}

function separador(texto) {
  const cuenta = { ';': 0, ',': 0, '\t': 0 }; let q = false;
  for (const c of texto) { if (c === '"') q = !q; else if (!q && (c === '\n' || c === '\r')) break; else if (!q && c in cuenta) cuenta[c]++; }
  const [mejor, n] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
  return n ? mejor : ';';
}

/* Filas del CSV con el número de línea del fichero donde empiezan (1 = cabecera). */
export function leerCsv(texto) {
  const sep = separador(texto), regs = []; let celda = '', fila = [], q = false, linea = 1, inicio = 1;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (q) {
      if (c === '"') { if (texto[i + 1] === '"') { celda += '"'; i++; } else q = false; }
      else { if (c === '\n') linea++; celda += c; }
    } else if (c === '"') q = true;
    else if (c === sep) { fila.push(celda); celda = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(celda); regs.push({ linea: inicio, fila }); fila = []; celda = ''; linea++; inicio = linea;
    } else celda += c;
  }
  if (celda !== '' || fila.length) { fila.push(celda); regs.push({ linea: inicio, fila }); }
  const utiles = regs.filter(r => r.fila.some(x => x.trim() !== ''));
  if (!utiles.length) return { cabeceras: [], filas: [] };
  const cabeceras = utiles[0].fila.map(x => x.trim());
  const filas = utiles.slice(1).map(({ linea, fila }) => ({ linea, celdas: Object.fromEntries(cabeceras.map((h, k) => [h, (fila[k] ?? '').trim()])) }));
  return { cabeceras, filas };
}

// ---------------------------------------------------------------- correspondencias

export const CAMPOS = ['id', 'texto', 'titulo', 'sistema', 'nivel', 'tipo', 'padre', 'metodo', 'justificacion', 'notas', 'modulo'];
export const NOMBRES_CAMPOS = { id: 'ID de DOORS', texto: 'Texto', titulo: 'Título', sistema: 'Sistema', nivel: 'Nivel', tipo: 'Tipo', padre: 'Padre (ID de DOORS)',
  metodo: 'Método de verificación', justificacion: 'Justificación', notas: 'Notas', modulo: 'Módulo de DOORS' };
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const SINONIMOS = {
  id: ['object identifier', 'absolute number', 'id', 'identifier', 'doors id'],
  texto: ['object text', 'text', 'texto', 'requirement', 'requisito', 'requirement text'],
  titulo: ['object heading', 'heading', 'title', 'titulo'],
  sistema: ['system', 'sistema', 'subsystem', 'subsistema'],
  nivel: ['level', 'nivel'],
  tipo: ['type', 'tipo', 'category', 'categoria', 'requirement type'],
  padre: ['parent', 'padre', 'parent id'],
  metodo: ['verification method', 'metodo de verificacion', 'metodo', 'method', 'verification'],
  justificacion: ['rationale', 'justificacion', 'justification'],
  notas: ['notes', 'notas', 'comments', 'comentarios'],
  modulo: ['module', 'modulo', 'doors module']
};
export function proponerColumnas(cabeceras) {
  const out = Object.fromEntries(CAMPOS.map(c => [c, ''])), usadas = new Set();
  for (const c of CAMPOS) for (const s of SINONIMOS[c]) {
    const h = cabeceras.find(x => norm(x) === s && !usadas.has(x));
    if (h) { out[c] = h; usadas.add(h); break; }
  }
  return out;
}

const METODO_PALABRAS = [['T', ['test', 'ensayo', 'prueba']], ['A', ['analysis', 'analisis', 'calculo']], ['I', ['inspection', 'inspeccion', 'review', 'revision']],
  ['D', ['demonstration', 'demostracion']], ['S', ['similarity', 'similaridad', 'similitud']]];
export function proponerMetodo(valor) {
  const v = norm(valor); if (!v) return '';
  if (/^[taids]$/.test(v)) return v.toUpperCase();
  const m = METODO_PALABRAS.find(([, ps]) => ps.some(p => v.startsWith(p)));
  return m ? m[0] : '';
}
export const partirMetodos = celda => [...new Set(String(celda ?? '').split(/[\/,;\s]+/).map(x => x.trim()).filter(Boolean))];
