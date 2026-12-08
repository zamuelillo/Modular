/* =====================================================================
   Datos de otro módulo que un módulo aún no ha recogido. Algunos resúmenes se calculan sobre el de otro módulo
   (Requisitos sobre V&V, Costes sobre Planificación) y apuntan en «fuentes» la versión («generado») que usaron. Si la
   fuente ha publicado otra después, lo que enseña ese módulo (y lo que leen de él Conexiones o Roadmap) puede no estar
   al día hasta que alguien con rol lo abra. El motor solo avisa: no escribe datos de ningún módulo.
   Sin dependencias del DOM.
   ===================================================================== */
import * as MOD from './modulos.js';

async function leer(io, ruta) { try { const l = await io.leer(ruta); return l ? JSON.parse(l.texto) : null; } catch { return null; } }

/* [{ modulo, fuente, texto }] para cada módulo cuya fuente publicó después de la versión que usó. ocultos: módulos que no
   se nombran (Costes para quien no tiene acceso). */
export async function datosSinRecoger(io, P, { ocultos = [] } = {}) {
  const dir = String(P).replace(/[\\/]+$/, ''), res = {};
  for (const m of MOD.modulos()) { const r = MOD.resumenPublico(m.id); if (r) res[m.id] = await leer(io, dir + '/' + r); }
  const out = [];
  for (const [id, r] of Object.entries(res)) for (const [f, usado] of Object.entries(r?.fuentes || {})) {
    const g = res[f]?.generado; if (!g || (usado && g <= usado) || ocultos.includes(id) || ocultos.includes(f)) continue;
    out.push({ modulo: id, fuente: f, texto: `${MOD.nombre(id)} aún no ha recogido los últimos datos de ${MOD.nombre(f)}: se actualiza cuando lo abre alguien con rol en ${MOD.nombre(id)}.` });
  }
  return out;
}
