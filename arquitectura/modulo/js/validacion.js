// Reglas de validación del modelo de arquitectura. Lógica pura, sin DOM.
import { relacionPermitida } from './modelo.js';
import { esEnlaceDirecto } from './catalogo.js';
import { bloqueantes } from './flujos.js';
import { huecos } from './asignacion.js';
import { avisosAcuerdos } from './acuerdos.js';
import { avisosDecisiones } from './decisiones.js';
import { avisosPresupuestos } from './presupuestos.js';

const porCodigo = (a, b) => String(a.codigo).localeCompare(String(b.codigo), 'es', { numeric: true });
const etiqueta = e => `${e.codigo} «${e.nombre}»`;

export function validar(M, { requisitosDe: leidos, requisitos = null, exigirRequisitoEnServicios = false } = {}) {
  const requisitosDe = leidos || (() => []);
  const activos = [...M.elementos.values()].filter(e => e.estado !== 'Retirado').sort(porCodigo);
  const rels = [...M.relaciones.values()].filter(r => M.elementos.has(r.de) && M.elementos.has(r.a));
  /* Una relación cuenta si además está permitida hacia el tipo de su destino (la que no, sale como error aparte). */
  const sale = (id, tipo) => rels.some(r => r.tipo === tipo && r.de === id && M.elementos.get(r.a).estado !== 'Retirado'
    && relacionPermitida(tipo, M.elementos.get(id).tipo, M.elementos.get(r.a).tipo));
  const out = [];
  const reglaEl = (regla, tipos, nivel, cond, msg) => {
    for (const e of activos) if (tipos.includes(e.tipo) && cond(e)) out.push({ regla, elemento: e.id, texto: msg(e), nivel });
  };

  reglaEl('servicio-sin-actividad', ['servicio'], 'aviso', e => !sale(e.id, 'soporta'),
    e => `El servicio ${etiqueta(e)} no soporta ninguna actividad.`);
  reglaEl('actividad-sin-capacidad', ['actividad'], 'aviso', e => !sale(e.id, 'contribuye'),
    e => `La actividad ${etiqueta(e)} no contribuye a ninguna capacidad.`);
  reglaEl('sin-capa-c3', ['servicio', 'software', 'recurso', 'plataforma'], 'aviso', e => !e.capaC3,
    e => `${etiqueta(e)} no tiene capa de la Taxonomía C3.`);

  for (const r of rels.sort((a, b) => String(a.id).localeCompare(String(b.id), 'es', { numeric: true }))) {
    const d = M.elementos.get(r.de), a = M.elementos.get(r.a);
    if (d.estado === 'Retirado' || a.estado === 'Retirado') continue;
    if (esEnlaceDirecto(r, M)) {
      out.push({ regla: 'enlace-directo', elemento: r.id, nivel: 'aviso',
        texto: `El enlace ${r.id} entre ${etiqueta(d)} y ${etiqueta(a)} es directo: conviértelo en conexión física («Convertir enlaces directos» en una P3).` });
    } else if (!relacionPermitida(r.tipo, d.tipo, a.tipo)) {
      out.push({ regla: 'relacion-no-permitida', elemento: r.id, nivel: 'error',
        texto: `La relación ${r.id} («${r.tipo}») no está permitida entre ${etiqueta(d)} y ${etiqueta(a)}.` });
    }
  }

  const porCod = new Map();
  for (const e of activos) if (e.codigo) porCod.set(e.codigo, [...(porCod.get(e.codigo) || []), e]);
  for (const e of activos) {
    if (e.codigo && (porCod.get(e.codigo) || []).length > 1) {
      out.push({ regla: 'codigo-duplicado', elemento: e.id, nivel: 'aviso',
        texto: `El código ${e.codigo} está repetido: ${etiqueta(e)}.` });
    }
  }

  reglaEl('capacidad-sin-requisito', ['capacidad'], 'aviso', e => !(requisitosDe(e.id) || []).length,
    e => `La capacidad ${etiqueta(e)} no está trazada a ningún requisito.`);
  if (exigirRequisitoEnServicios) {
    reglaEl('servicio-sin-requisito', ['servicio'], 'aviso', e => !(requisitosDe(e.id) || []).length,
      e => `El servicio ${etiqueta(e)} no está trazado a ningún requisito.`);
  }
  out.push(...huecos(M), ...avisosAcuerdos(M, leidos || (() => [null])), ...avisosDecisiones(M, requisitos), ...avisosPresupuestos(M, requisitos), ...bloqueantes(M));
  return out;
}

/* Bloqueantes de flujos que afectan a una vista L3 o P3: impiden enviarla a revisión y aprobarla. */
const REGLAS_FLUJO = new Set(['nodo-aislado', 'flujo-sin-dueno', 'flujo-duplicado', 'flujo-contradictorio', 'horizonte-incoherente', 'conexion-mal-formada']);
export function bloqueantesDeVista(M, vistaId, avisos) {
  const v = M.vistas.get(vistaId);
  if (!v || !['L3', 'P3'].includes(v.codigoNaf)) return [];
  const en = new Set(v.elementos || []);
  return avisos.filter(a => a.nivel === 'error' && REGLAS_FLUJO.has(a.regla) && [a.elemento, ...(a.relacionados || [])].some(id => en.has(id)));
}
