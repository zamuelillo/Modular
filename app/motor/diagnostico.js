/* =====================================================================
   Diagnóstico de la sincronización del proyecto (sin DOM): de cuándo es lo publicado por cada módulo, peticiones y
   mensajes sin atender con su antigüedad, conflictos de datos de los últimos 30 días y copias en conflicto que crea OneDrive al sincronizar cambios simultáneos
   («nombre-EQUIPO.json» junto a «nombre.json»). texto() lo deja listo para copiar y enviar a soporte.
   ===================================================================== */
import * as MOD from './modulos.js';
import * as MEN from './mensajes.js';
import { leerEnlaces } from './enlaces.js';
import { leerConflictos } from './almacen/conflictos.js';

async function leerJSON(io, f) { try { const l = await io.leer(f); return l ? JSON.parse(l.texto) : null; } catch { return null; } }
async function listar(io, d) { try { return await io.listar(d); } catch { return []; } }
const dias = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / 86400000);

/* Copias en conflicto de OneDrive en una carpeta y sus subcarpetas (hasta 5 niveles): «nombre-EQUIPO.ext» junto a
   «nombre.ext» (el nombre del equipo puede llevar guiones: «requisitos-MacBook-de-Ana.json»). No cuentan las carpetas de
   copias de seguridad e historial ni las partes de una copia de V&V («copia-p0.json», «copia-p1.json»…). */
const SIN_CONFLICTOS = new Set(['copias', 'historial', 'baselines']);
export async function copiasConflicto(io, dir, nivel = 0) {
  const fs = await listar(io, dir), out = [];
  const bases = fs.filter(f => !f.d).map(f => { const i = f.n.lastIndexOf('.'); return i > 0 ? [f.n.slice(0, i), f.n.slice(i)] : null; }).filter(Boolean);
  for (const f of fs) {
    if (f.d) { if (nivel < 5 && !SIN_CONFLICTOS.has(f.n)) out.push(...await copiasConflicto(io, `${dir}/${f.n}`, nivel + 1)); continue; }
    const conflicto = bases.some(([b, ext]) => f.n.length > b.length + 1 + ext.length && f.n.startsWith(b + '-') && f.n.endsWith(ext)
      && !/^p\d+$/.test(f.n.slice(b.length + 1, f.n.length - ext.length)));
    if (conflicto) out.push(`${dir}/${f.n}`);
  }
  return out;
}

export async function diagnosticoProyecto(io, P, { hoy = new Date().toISOString() } = {}) {
  const modulos = [];
  for (const m of MOD.modulos()) {
    const r = m.resumen ? await leerJSON(io, `${String(P).replace(/[\\/]+$/, '')}/${m.resumen}`) : null;
    modulos.push({ id: m.id, nombre: m.nombre, resumen: m.resumen || null, generado: r?.generado || null, publicado: !!r });
  }
  const [ms, enl] = await Promise.all([MEN.leerMensajes(io, P).catch(() => []), leerEnlaces(io, P).catch(() => [])]);
  const pendientes = ms.filter(m => m.tipo !== MOD.TIPO_NOTA && MEN.destinoDe(m) && !MEN.atendida(m, enl))
    .map(m => ({ uid: m.uid, tipo: m.tipo, de: MEN.moduloDe(m), para: MEN.destinoDe(m), requisito: m.requisitoId || '', por: m.por || '', ts: m.ts, dias: dias(m.ts, hoy) }))
    .sort((a, b) => b.dias - a.dias);
  const desde = new Date(Date.parse(hoy) - 30 * 86400000).toISOString(), porModulo = new Map();
  for (const c of await leerConflictos(io, P, { desde })) { const m = porModulo.get(c.modulo); if (m) m.n++; else porModulo.set(c.modulo, { modulo: c.modulo, n: 1, ultimo: c.fecha }); }
  return { proyecto: P, hoy, modulos, pendientes, conflictosDatos: [...porModulo.values()], conflictos: await copiasConflicto(io, String(P).replace(/[\\/]+$/, '')), mensajes: ms.length, trazas: enl.length };
}

export function texto(d) {
  const L = [`Diagnóstico de sincronización · ${d.proyecto} · ${d.hoy}`, ''];
  L.push('Resúmenes publicados:'); for (const m of d.modulos.filter(x => x.resumen)) L.push(`  ${m.nombre}: ${m.publicado ? 'actualizado ' + (m.generado || 'sin fecha') : 'sin publicar'}`);
  L.push('', `Mensajes: ${d.mensajes} · trazas: ${d.trazas}`, `Peticiones y solicitudes sin atender: ${d.pendientes.length}`);
  for (const p of d.pendientes) L.push(`  ${p.tipo} de ${p.de} para ${p.para}${p.requisito ? ' · ' + p.requisito : ''} · ${p.por} · hace ${p.dias} día(s)`);
  const cd = d.conflictosDatos || [];
  L.push('', `Conflictos de datos (últimos 30 días): ${cd.reduce((n, c) => n + c.n, 0)}`); for (const c of cd) L.push(`  ${c.modulo}: ${c.n} · último ${c.ultimo}`);
  L.push('', `Copias en conflicto de OneDrive: ${d.conflictos.length}`); for (const c of d.conflictos) L.push('  ' + c);
  return L.join('\n');
}
