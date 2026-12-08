/* =====================================================================
   Importación de requisitos de DOORS por CSV (sin DOM: se prueba en Node).
   DOORS manda sobre sus requisitos: se reconocen por módulo + ID, se
   actualizan al reimportar y en Vértice no se edita su contenido.
   ===================================================================== */

import { celdaLeida } from '../../../motor/seguridad.js';
import * as M from './modelo.js';
import * as E from './ears.js';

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
  const filas = utiles.slice(1).map(({ linea, fila }) => ({ linea, celdas: Object.fromEntries(cabeceras.map((h, k) => [h, celdaLeida((fila[k] ?? '').trim())])) }));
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

// ---------------------------------------------------------------- análisis

const clave = (modulo, id) => `${modulo}\u0000${id}`;
const tituloDe = texto => { const p = String(texto).replace(/\s+/g, ' ').trim().split(' ').slice(0, 8).join(' '); return p.length > 80 ? p.slice(0, 77) + '…' : p; };
const COMPARADOS = ['titulo', 'texto', 'tipo', 'nivel', 'sistema', 'padre', 'justificacion'];

/* Qué haría cada fila, sin tocar el documento. conf = { modulo, columnas, fijos: { sistema, nivel }, metodos: { valor: { metodo, fase, moc } } }. */
export function analizar(d, filas, conf, { cuenta } = {}) {
  const col = conf.columnas || {}, fijos = conf.fijos || {}, metodos = conf.metodos || {};
  const celda = (f, c) => (col[c] ? f.celdas[col[c]] ?? '' : '').trim();
  const existentes = new Map(Object.values(d.requisitos).filter(r => r.doors).map(r => [clave(r.doors.modulo, r.doors.id), r]));
  const sistemas = Object.values(d.sistemas || {}), tipos = d.config?.tipos || M.TIPOS_DEF;
  const enFichero = new Map(), vistos = new Set();
  for (const f of filas) { const m = celda(f, 'modulo') || conf.modulo, id = celda(f, 'id'); if (id) { const k = clave(m, id); enFichero.set(k, (enFichero.get(k) || 0) + 1); } }
  const out = filas.map(f => {
    const modulo = celda(f, 'modulo') || conf.modulo || '', doorsId = celda(f, 'id'), errores = [], avisos = [], k = clave(modulo, doorsId);
    const texto = celda(f, 'texto');
    if (!modulo) errores.push('Falta el módulo de DOORS');
    if (!doorsId) errores.push('Falta el ID de DOORS');
    else if (enFichero.get(k) > 1) errores.push(`ID ${doorsId} repetido en el fichero`);
    if (!texto) errores.push('Falta el texto');
    const vSis = col.sistema ? celda(f, 'sistema') : null;
    const sis = vSis === null ? sistemas.find(s => s.uid === fijos.sistema) : sistemas.find(s => norm(s.codigo) === norm(vSis) || norm(s.nombre) === norm(vSis));
    if (!sis) errores.push(vSis ? `Sistema desconocido: ${vSis}` : 'Falta el sistema');
    const vNiv = col.nivel ? celda(f, 'nivel').toUpperCase() : fijos.nivel;
    if (!M.NIVELES.includes(vNiv)) errores.push(vNiv ? `Nivel desconocido: ${vNiv}` : 'Falta el nivel');
    let tipo = '';
    if (col.tipo && celda(f, 'tipo')) { const t = tipos.find(x => norm(x.codigo) === norm(celda(f, 'tipo')) || norm(x.nombre) === norm(celda(f, 'tipo'))); if (t) tipo = t.codigo; else avisos.push(`Tipo desconocido: ${celda(f, 'tipo')} (queda sin tipo)`); }
    let padre = null; const vPad = celda(f, 'padre');
    if (vPad) {
      const kp = clave(modulo, vPad);
      if (existentes.has(kp)) padre = existentes.get(kp).uid; else if (enFichero.has(kp)) padre = { fichero: kp }; else errores.push(`Padre inexistente en el módulo ${modulo}: ${vPad}`);
    }
    const planes = [];
    if (col.metodo) for (const v of partirMetodos(celda(f, 'metodo'))) {
      const m = metodos[v]; if (!m || !m.metodo) { if (!m) avisos.push(`Método sin correspondencia: ${v}`); continue; }
      if (!planes.some(p => p.metodo === m.metodo)) planes.push({ metodo: m.metodo, fase: m.fase || d.config?.fases?.[0] || M.FASES_DEF[0], moc: Number.isInteger(+m.moc) ? +m.moc : 4 });
    }
    const cur = existentes.get(k);
    const datos = { titulo: celda(f, 'titulo') || (cur && !col.titulo ? cur.titulo : tituloDe(texto)), texto, tipo: col.tipo ? tipo : (cur ? cur.tipo : ''), nivel: vNiv, sistema: sis?.uid,
      padre: col.padre ? padre : (cur ? cur.padre : null), justificacion: col.justificacion ? celda(f, 'justificacion') : (cur ? cur.justificacion : ''), notas: celda(f, 'notas') };
    if (errores.length) return { linea: f.linea, modulo, doorsId, accion: 'error', campos: [], errores, avisos, datos, planes: [] };
    vistos.add(k);
    if (!cur) return { linea: f.linea, modulo, doorsId, accion: 'nuevo', campos: [], errores, avisos, datos, planes };
    const actuales = M.planesDe(d, cur.uid).filter(p => p.estadoVV !== 'Eliminado');
    if (col.metodo) for (const p of actuales) if (!planes.some(x => x.metodo === p.metodo)) avisos.push(`El plan de ${M.METODOS[p.metodo] || p.metodo} ya no viene de DOORS: se conserva`);
    const nuevos = planes.filter(p => !actuales.some(x => x.metodo === p.metodo));
    const campos = COMPARADOS.filter(c => typeof datos[c] === 'object' && datos[c] ? true : !M.igual(cur[c] ?? null, datos[c] ?? null));
    if (cur.estado === 'Eliminado') campos.push('estado');
    return { linea: f.linea, modulo, doorsId, uid: cur.uid, accion: campos.length ? 'cambia' : 'igual', campos, errores, avisos, datos, planes: nuevos };
  });
  const modulosImportados = new Set(out.filter(x => x.modulo).map(x => x.modulo));
  const desaparecidos = [...existentes].filter(([k, r]) => modulosImportados.has(r.doors.modulo) && !enFichero.has(k) && r.estado !== 'Eliminado')
    .map(([, r]) => ({ uid: r.uid, id: r.id, modulo: r.doors.modulo, doorsId: r.doors.id }));
  const n = a => out.filter(x => x.accion === a).length;
  return { filas: out, desaparecidos, resumen: { nuevos: n('nuevo'), cambian: n('cambia'), iguales: n('igual'), errores: n('error'), planes: out.reduce((s, x) => s + x.planes.length, 0) } };
}

// ---------------------------------------------------------------- aplicación

/* Aplica el análisis sobre una copia del documento (para publicarDocumento). Todo o nada. */
export function aplicarDoors(doc, analisis, conf, { cuenta, fichero = '', eliminarDesaparecidos = false } = {}) {
  if (analisis.resumen.errores) throw new Error(`El fichero tiene ${analisis.resumen.errores} filas con error: no se importa nada`);
  const t = M.ahora(), uidDe = new Map(), toca = (col, x) => { x.ver = (doc[col][x.uid]?.ver || 0) + 1; doc[col][x.uid] = x; };
  const marca = f => ({ modulo: f.modulo, id: f.doorsId, importado: t, por: cuenta, fichero });
  for (const f of analisis.filas) {
    if (f.accion === 'nuevo') {
      const { padre, ...resto } = f.datos;
      const r = M.requisitoNuevo(doc, { ...resto, padre: null, cuenta, estado: 'Aprobado', doors: marca(f) });
      r.ver = 0; toca('requisitos', r); uidDe.set(clave(f.modulo, f.doorsId), r.uid); f._uid = r.uid;
    } else if (f.uid) uidDe.set(clave(f.modulo, f.doorsId), f.uid);
  }
  const resolver = p => (p && typeof p === 'object') ? uidDe.get(p.fichero) || null : p;
  for (const f of analisis.filas) {
    if (f.accion === 'nuevo') { const r = doc.requisitos[f._uid]; r.padre = resolver(f.datos.padre); delete f._uid; }
    if (f.accion === 'cambia') {
      const cur = doc.requisitos[f.uid], datos = { ...f.datos, padre: resolver(f.datos.padre) };
      const campos = COMPARADOS.filter(c => !M.igual(cur[c] ?? null, datos[c] ?? null));
      const restaurar = cur.estado === 'Eliminado';
      if (campos.length || restaurar) {
        const n = M.clone(cur);
        if (campos.length) {
          doc.revisiones[`${cur.uid}@${cur.rev}`] = { requisito: cur.uid, rev: cur.rev, fecha: cur.modificado, cuenta: cur.modificadoPor, estado: cur.estado,
            datos: Object.fromEntries(M.CAMPOS_CONTENIDO.map(k => [k, cur[k]])) };
          for (const c of COMPARADOS) n[c] = datos[c];
          if (campos.includes('texto')) { const e = E.parseEars(datos.texto); n.modo = e ? 'ears' : 'libre'; if (e) n.ears = Object.assign(E.earsVacio(), e); }
          n.rev = cur.rev + 1;
        }
        if (restaurar) n.estado = 'Aprobado';
        n.modificado = t; n.modificadoPor = cuenta; n.doors = marca(f);
        toca('requisitos', n);
      }
    }
    const req = uidDe.get(clave(f.modulo, f.doorsId));
    if (req) for (const p of f.planes) toca('planesVV', Object.assign(M.planNuevo({ requisito: req, cuenta, metodo: p.metodo, fase: p.fase, moc: p.moc, estadoVV: 'No probado' }), { ver: 0 }));
  }
  if (eliminarDesaparecidos) for (const x of analisis.desaparecidos) { const r = M.clone(doc.requisitos[x.uid]); r.estado = 'Eliminado'; r.modificado = t; r.modificadoPor = cuenta; toca('requisitos', r); }
  doc.config = doc.config || {}; doc.config.doors = doc.config.doors || { modulos: {} }; doc.config.doors.modulos = doc.config.doors.modulos || {};
  doc.config.doors.modulos[conf.modulo] = M.clone({ columnas: conf.columnas || {}, fijos: conf.fijos || {}, metodos: conf.metodos || {} });
  return doc;
}

export function informeCSV(analisis) {
  const q = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const ACC = { nuevo: 'Nuevo', cambia: 'Cambia', igual: 'Sin cambios', error: 'Error' };
  return '﻿' + [['linea', 'modulo', 'id_doors', 'accion', 'campos', 'errores', 'avisos'],
    ...analisis.filas.map(f => [f.linea, f.modulo, f.doorsId, ACC[f.accion], f.campos.join(' '), f.errores.join(' | '), f.avisos.join(' | ')]),
    ...analisis.desaparecidos.map(x => ['', x.modulo, x.doorsId, 'Desaparecido', '', '', x.id])].map(r => r.map(q).join(';')).join('\r\n');
}
