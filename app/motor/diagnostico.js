/* =====================================================================
   Diagnóstico de la sincronización del proyecto (sin DOM): de cuándo es lo publicado por cada módulo, peticiones y
   mensajes sin atender con su antigüedad, y copias en conflicto que crea OneDrive al sincronizar cambios simultáneos
   («nombre-EQUIPO.json» junto a «nombre.json»). texto() lo deja listo para copiar y enviar a soporte.
   ===================================================================== */
import * as MOD from './modulos.js';
import * as MEN from './mensajes.js';
import { leerEnlaces } from './enlaces.js';

async function leerJSON(io, f) { try { const l = await io.leer(f); return l ? JSON.parse(l.texto) : null; } catch { return null; } }
async function listar(io, d) { try { return await io.listar(d); } catch { return []; } }
const dias = (a, b) => Math.floor((Date.parse(b) - Date.parse(a)) / 86400000);

/* Copias en conflicto de OneDrive en una carpeta y sus subcarpetas (hasta 5 niveles). */
export async function copiasConflicto(io, dir, nivel = 0) {
  const fs = await listar(io, dir), nombres = new Set(fs.filter(f => !f.d).map(f => f.n)), out = [];
  for (const f of fs) {
    if (f.d) { if (nivel < 5) out.push(...await copiasConflicto(io, `${dir}/${f.n}`, nivel + 1)); continue; }
    const m = /^(.+)-[^-.]+(?:-\d+)?(\.[^.]+)$/.exec(f.n);
    if (m && nombres.has(m[1] + m[2])) out.push(`${dir}/${f.n}`);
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
  return { proyecto: P, hoy, modulos, pendientes, conflictos: await copiasConflicto(io, String(P).replace(/[\\/]+$/, '')), mensajes: ms.length, trazas: enl.length };
}

export function texto(d) {
  const L = [`Diagnóstico de sincronización · ${d.proyecto} · ${d.hoy}`, ''];
  L.push('Resúmenes publicados:'); for (const m of d.modulos.filter(x => x.resumen)) L.push(`  ${m.nombre}: ${m.publicado ? 'actualizado ' + (m.generado || 'sin fecha') : 'sin publicar'}`);
  L.push('', `Mensajes: ${d.mensajes} · trazas: ${d.trazas}`, `Peticiones y solicitudes sin atender: ${d.pendientes.length}`);
  for (const p of d.pendientes) L.push(`  ${p.tipo} de ${p.de} para ${p.para}${p.requisito ? ' · ' + p.requisito : ''} · ${p.por} · hace ${p.dias} día(s)`);
  L.push('', `Copias en conflicto de OneDrive: ${d.conflictos.length}`); for (const c of d.conflictos) L.push('  ' + c);
  return L.join('\n');
}
