/* =====================================================================
   Proveedores y socios del proyecto: una lista del motor que leen los
   módulos (Planificación, Requisitos). <proyecto>/proveedores.json con
   revisión, bloqueo e historial, como la ficha del proyecto.
   Sin dependencias del DOM.
   ===================================================================== */
import * as M from '../../../../app/motor/util.js';
import * as MOD from '../../../../app/motor/modulos.js';
import { conBloqueo } from '../../../../app/motor/almacen/documento.js';
import { leerRegistro, esSuper, rolesEn, nombreDe } from './proyecto.js';

export const FORMATO_PROVEEDORES = 'vertice-proveedores';
export const TIPOS_PROVEEDOR = { proveedor: 'Proveedor', socio: 'Socio' };
const F = 'proveedores.json', L = 'proveedores';
const dir = P => String(P).replace(/[\\/]+$/, '');
const sinTildes = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export async function leerProveedores(io, P) {
  try { const l = await io.leer(dir(P) + '/' + F); const d = l ? JSON.parse(l.texto) : null; if (d && d.formato === FORMATO_PROVEEDORES) return { revision: d.revision || 0, lista: d.lista || [] }; } catch { }
  return { revision: 0, lista: [] };
}

/* Superusuario o administrador de cualquier módulo. Sin registro todavía, cualquiera (como al crear la ficha). */
export function puedeEditarProveedores(R, cuenta) {
  if (!R) return true;
  return esSuper(R, cuenta) || MOD.modulos().some(m => rolesEn(R, cuenta, m.id).includes(MOD.idRol(m.id, 'admin')));
}

function validar(lista) {
  const vistos = new Set();
  return lista.map(p => {
    const nombre = String(p.nombre ?? '').trim(); if (!nombre) throw new Error('Cada proveedor necesita un nombre');
    const k = sinTildes(nombre); if (vistos.has(k)) throw new Error(`Proveedor repetido: ${nombre}`); vistos.add(k);
    return { id: p.id || M.uid('pv-'), nombre, tipo: TIPOS_PROVEEDOR[p.tipo] ? p.tipo : 'proveedor', area: String(p.area ?? '').trim(), contacto: String(p.contacto ?? '').trim(), activo: p.activo !== false };
  });
}

export async function guardarProveedores(io, P, ident, lista, { revisionBase } = {}) {
  const R = await leerRegistro(io, P).catch(() => null);
  if (!puedeEditarProveedores(R, ident.cuenta)) throw new Error('La lista de proveedores la editan el superusuario y los administradores');
  const limpia = validar(lista);
  return conBloqueo(io, dir(P), L, ident, async token => {
    const antes = await leerProveedores(io, P);
    if (revisionBase != null && revisionBase !== antes.revision) throw new Error('Otro usuario cambió la lista de proveedores; vuelve a abrirla');
    const d = { formato: FORMATO_PROVEEDORES, revision: antes.revision + 1, lista: limpia, actualizado: M.ahora(), por: { cuenta: ident.cuenta, nombre: nombreDe(R, ident.cuenta, ident.nombre) } };
    await io.publicar(dir(P), F, L, token, antes.revision, JSON.stringify(d, null, 1), 20);
    return d;
  }, { mensaje: t => `La lista de proveedores está ocupada por ${t?.cuenta || 'otro equipo'}; inténtalo de nuevo` });
}

/* Empareja por nombre (sin mayúsculas ni tildes). añadir: actualiza lo no vacío, reactiva y añade; sustituir: además da de baja lo que no viene. */
export function fusionarProveedores(lista, entrantes, { modo = 'añadir' } = {}) {
  const out = M.clone(lista), vienen = new Set();
  for (const e of entrantes) {
    const k = sinTildes(e.nombre); if (!k) continue; vienen.add(k);
    const ex = out.find(p => sinTildes(p.nombre) === k);
    if (ex) { ex.activo = true; if (e.tipo && TIPOS_PROVEEDOR[e.tipo]) ex.tipo = e.tipo; if (e.area) ex.area = e.area; if (e.contacto) ex.contacto = e.contacto; }
    else out.push({ id: M.uid('pv-'), nombre: String(e.nombre).trim(), tipo: TIPOS_PROVEEDOR[e.tipo] ? e.tipo : 'proveedor', area: e.area || '', contacto: e.contacto || '', activo: true });
  }
  if (modo === 'sustituir') for (const p of out) if (!vienen.has(sinTildes(p.nombre))) p.activo = false;
  return out;
}

export const resolverProveedor = (lista, id) => (lista || []).find(p => p.id === id) || null;

// ---------------------------------------------------------------- CSV
const q = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const proveedoresACsv = lista => '﻿' + [['Nombre', 'Tipo', 'Área', 'Contacto'], ...lista.filter(p => p.activo !== false).map(p => [p.nombre, TIPOS_PROVEEDOR[p.tipo] || p.tipo, p.area, p.contacto])].map(r => r.map(q).join(';')).join('\r\n');

function filas(texto) {
  const out = []; let fila = [], c = '', dentro = false; texto = String(texto).replace(/^﻿/, '');
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (dentro) { if (ch === '"') { if (texto[i + 1] === '"') { c += '"'; i++; } else dentro = false; } else c += ch; }
    else if (ch === '"') dentro = true; else if (ch === ';') { fila.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texto[i + 1] === '\n') i++; fila.push(c); out.push(fila); fila = []; c = ''; }
    else c += ch;
  }
  if (c || fila.length) { fila.push(c); out.push(fila); }
  return out.filter(f => f.some(x => x.trim()));
}
/* Nombre;Tipo;Área;Contacto, o el antiguo Name;Area;Contact de Planificación (también sin cabecera). */
export function leerCsvProveedores(texto) {
  const fs = filas(texto); if (!fs.length) return [];
  const cab = fs[0].map(sinTildes), nuevo = cab[0] === 'nombre' && cab.includes('tipo'), conCab = nuevo || ['name', 'nombre', 'proveedor'].includes(cab[0]);
  return (conCab ? fs.slice(1) : fs).map(f => f.map(x => x.trim())).filter(f => f[0]).map(f => nuevo
    ? { nombre: f[0], tipo: /^(socio|partner)$/.test(sinTildes(f[1])) ? 'socio' : 'proveedor', area: f[2] || '', contacto: f.slice(3).join(' ').trim() }
    : { nombre: f[0], tipo: 'proveedor', area: f[1] || '', contacto: f.slice(2).join(' ').trim() });
}
