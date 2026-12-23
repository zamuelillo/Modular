/* Solicitudes de cambio de un límite que manda Configuración cuando una variación no cabe en el requisito (mensaje «limite»).
   Aquí se decide: se prepara el cambio en un borrador, que se revisa y aprueba como cualquier otro, o se rechaza. */
import * as E from './ears.js';
import { aBase, deBase } from '../../../motor/unidades.js';

export const solicitudesDe = (mensajes, ref) => (mensajes || []).filter(m => m.tipo === 'limite' && m.ref === ref && !m.respuesta);
/* El valor necesario en la unidad del requisito, o null si esa unidad no es de la misma magnitud. */
export const valorPedido = (s, unidad) => aBase(1, unidad)?.magnitud === s.magnitud ? deBase(s.necesario, unidad) : null;

/* Lleva el valor pedido al borrador b: solo a los límites de esa magnitud que se quedan cortos. false si no hay ninguno. */
export function aplicarPedido(b, s, cfg = E.REDACCION_DEF) {
  let hecho = false; const dir = s.magnitud === 'tiempo' ? '>=' : '<=';
  const corto = (c, donde, campo) => {
    const v = c && c.dir === dir && Number.isFinite(c.obj) ? valorPedido(s, c.unidad) : null; if (v == null) return;
    const peor = (x, y) => dir === '<=' ? x < y : x > y; if (!peor(c.obj, v)) return;
    donde[campo] = E.fmt(v); hecho = true;
    const m = donde === b.ears ? b.criterio : donde;
    for (const k of ['acc', 'lim']) if (Number.isFinite(E.num(m[k])) && peor(E.num(m[k]), v)) m[k] = '';
  };
  corto(E.criterioDe(b, cfg), b.modo === 'ears' ? b.ears : b.criterio, b.modo === 'ears' ? 'valor' : 'obj');
  for (const d of Object.keys(E.DIMS)) corto(E.criterioSwap(b, d, cfg), b.swap[d], 'asignado');
  return hecho;
}
