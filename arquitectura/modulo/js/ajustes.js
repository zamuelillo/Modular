/* Ajustes del módulo, comunes a todo el equipo: <proyecto>/arquitectura/ajustes.json.
   Fichero pequeño; el último en guardar gana (solo lo cambia el administrador). Si falta,
   está dañado o no se puede leer, valen los valores por defecto. */
import { carpetaDatos } from '../../../motor/modulos.js';

export const AJUSTES_DEFECTO = Object.freeze({ exigirRequisitoEnServicios: false });

export const rutaAjustes = P => carpetaDatos(P, 'arquitectura') + '/ajustes.json';

const limpiar = (obj, convertir) => Object.fromEntries(Object.keys(AJUSTES_DEFECTO).map(k => [k, convertir(obj?.[k], k)]));

export async function leerAjustes(io, P) {
  try {
    const f = await io.leer(rutaAjustes(P));
    const obj = f ? JSON.parse(f.texto) : null;
    return limpiar(obj, (v, k) => typeof v === 'boolean' ? v : AJUSTES_DEFECTO[k]);
  } catch { return { ...AJUSTES_DEFECTO }; }
}

export async function guardarAjustes(io, P, ajustes, { por }) {
  const limpio = limpiar(ajustes, v => !!v);
  const ts = await io.horaServidor();
  await io.escribir(rutaAjustes(P), JSON.stringify({ ...limpio, por, ts }, null, 2));
  return limpio;
}
