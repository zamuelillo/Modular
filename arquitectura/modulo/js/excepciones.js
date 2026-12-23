/* =====================================================================
   Vértice · Arquitectura — excepciones a los perfiles de rigor, sin DOM.
   Un documento por regla y elemento en M.excepciones: quién deja pasar un bloqueo, por qué y hasta cuándo.
   Guarda lo que decían los avisos al darla: si dicen otra cosa, deja de valer. Qué se puede eximir lo dice rigor.js,
   y los roles los comprueba quien llama.
   ===================================================================== */
import { ahora } from '../../../motor/util.js';

const exigir = motivo => { if (motivo) throw new Error(motivo); };
const hecho = (d, que, por, motivo = '') => [...(d?.historial || []), { ts: ahora(), por, que, ...(motivo ? { motivo } : {}) }];
const textos = avisos => avisos.map(a => a.texto).sort();

export const idExcepcion = (regla, elemento) => `EXC.${regla}.${elemento}`;
/* Lo que el responsable tenía en pantalla. */
export const firma = avisos => JSON.stringify(textos(avisos));

/* `avisos`: todos los de esa regla y ese elemento, ahora; `visto`, la firma de los que se enseñaron. */
export function eximir(previo, avisos, { motivo, fecha, cuenta, visto, hoy = ahora().slice(0, 10) }) {
  exigir(!avisos.length ? 'Ya no hay nada que eximir' : firma(avisos) !== visto ? 'El aviso ha cambiado mientras lo leías: revísalo' : !String(motivo || '').trim() ? 'Escribe el motivo'
    : !/^\d{4}-\d\d-\d\d$/.test(fecha || '') || fecha < hoy ? 'Pon la fecha de revisión, de hoy en adelante' : '');
  const { regla, elemento } = avisos[0], m = motivo.trim();
  return { ...(previo || {}), id: idExcepcion(regla, elemento), regla, elemento, textos: textos(avisos), motivo: m, fecha, por: cuenta, ts: ahora(), estado: 'Vigente', historial: hecho(previo, 'Eximido', cuenta, `Hasta el ${fecha}. ${m}`) };
}
export function retirar(x, cuenta) { exigir(x.estado === 'Retirada' ? 'Ya está retirada' : ''); return { ...x, estado: 'Retirada', historial: hecho(x, 'Retirada', cuenta) }; }

export const estadoExcepcion = (x, avisos, hoy = ahora().slice(0, 10)) => x.estado === 'Retirada' ? 'Retirada' : x.fecha < hoy ? 'Vencida' : avisos.every(a => x.textos.includes(a.texto)) ? 'Vigente' : 'Cambiada';
