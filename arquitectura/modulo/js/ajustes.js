/* Ajustes del módulo, comunes a todo el equipo: <proyecto>/arquitectura/ajustes.json.
   Fichero pequeño; el último en guardar gana (solo lo cambia el administrador). Si falta, valen los valores por
   defecto. Si existe y no se puede leer, también, pero con `ilegible`: el perfil decide qué se puede aprobar, y no
   saberlo no es lo mismo que «Exploración». */
import { carpetaDatos } from '../../../motor/modulos.js';

/* Cuánto se exige, de menos a más (qué bloquea cada uno: rigor.js). */
export const PERFILES = ['Exploración', 'Estándar', 'Estricto'];
export const AJUSTES_DEFECTO = Object.freeze({ exigirRequisitoEnServicios: false, perfil: PERFILES[0], cambiosPerfil: [] });
const MAX_CAMBIOS = 50;

export const rutaAjustes = P => carpetaDatos(P, 'arquitectura') + '/ajustes.json';

export async function leerAjustes(io, P) {
  try {
    const f = await io.leer(rutaAjustes(P));
    if (!f) return { ...AJUSTES_DEFECTO, cambiosPerfil: [] };
    const { exigirRequisitoEnServicios: exigir, perfil = PERFILES[0], cambiosPerfil } = JSON.parse(f.texto);
    if (!PERFILES.includes(perfil)) throw new Error('Perfil desconocido');
    return { exigirRequisitoEnServicios: exigir === true, perfil, cambiosPerfil: Array.isArray(cambiosPerfil) ? cambiosPerfil : [] };
  } catch { return { ...AJUSTES_DEFECTO, cambiosPerfil: [], ilegible: true }; }
}

export async function guardarAjustes(io, P, { exigirRequisitoEnServicios, perfil = PERFILES[0] }, { por }) {
  if (!PERFILES.includes(perfil)) throw new Error('Perfil desconocido');
  const antes = await leerAjustes(io, P), ts = await io.horaServidor();
  const cambiosPerfil = antes.perfil === perfil && !antes.ilegible ? antes.cambiosPerfil : [...antes.cambiosPerfil, { de: antes.ilegible ? 'ilegible' : antes.perfil, a: perfil, por, ts }].slice(-MAX_CAMBIOS);
  const limpio = { exigirRequisitoEnServicios: !!exigirRequisitoEnServicios, perfil, cambiosPerfil };
  await io.escribir(rutaAjustes(P), JSON.stringify({ ...limpio, por, ts }, null, 2));
  return limpio;
}
