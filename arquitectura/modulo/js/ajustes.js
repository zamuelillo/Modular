/* Ajustes del módulo, comunes a todo el equipo: <proyecto>/arquitectura/ajustes.json.
   Fichero pequeño; el último en guardar gana (solo lo cambia el administrador). Si falta, valen los valores por
   defecto. Si existe y no se puede leer, también, pero con `ilegible`: el perfil decide qué se puede aprobar, y no
   saberlo no es lo mismo que «Exploración». */
import { carpetaDatos } from '../../../motor/modulos.js';

/* Cuánto se exige, de menos a más (qué bloquea cada uno: rigor.js). */
export const PERFILES = ['Exploración', 'Estándar', 'Estricto'];
/* Notación del proyecto. Sin elegir (null), las cajas propias de siempre. */
export const NOTACIONES = { uml: 'UML', archimate: 'ArchiMate' };
export const nombreNotacion = n => NOTACIONES[n] || 'sin elegir (cajas propias)';
/* Las normas de las que salen los símbolos y las reglas de cada una. */
export const NORMAS = {
  uml: [['UML 2.5.1', 'https://www.omg.org/spec/UML/2.5.1'], ['UAFML 1.2', 'https://www.omg.org/spec/UAF/1.2']],
  archimate: [['ArchiMate 3.2', 'https://pubs.opengroup.org/architecture/archimate32-doc.singlepage/'],
    ['Guía de la OTAN: NAFv4.1 en ArchiMate', 'https://www.nato.int/content/dam/nato/webready/documents/publications-and-reports/NATO-Architecture-Framework-ArchiMate-v4-1-en.pdf']],
};
export const AJUSTES_DEFECTO = Object.freeze({ exigirRequisitoEnServicios: false, perfil: PERFILES[0], cambiosPerfil: [], notacion: null, cambiosNotacion: [] });
const MAX_CAMBIOS = 50;

export const rutaAjustes = P => carpetaDatos(P, 'arquitectura') + '/ajustes.json';

const defecto = () => ({ ...AJUSTES_DEFECTO, cambiosPerfil: [], cambiosNotacion: [] }), lista = x => Array.isArray(x) ? x : [];
export async function leerAjustes(io, P) {
  try {
    const f = await io.leer(rutaAjustes(P));
    if (!f) return defecto();
    const { exigirRequisitoEnServicios: exigir, perfil = PERFILES[0], cambiosPerfil, notacion = null, cambiosNotacion } = JSON.parse(f.texto);
    if (!PERFILES.includes(perfil)) throw new Error('Perfil desconocido');
    if (notacion !== null && !Object.hasOwn(NOTACIONES, notacion)) throw new Error('Notación desconocida');
    return { exigirRequisitoEnServicios: exigir === true, perfil, cambiosPerfil: lista(cambiosPerfil), notacion, cambiosNotacion: lista(cambiosNotacion) };
  } catch { return { ...defecto(), ilegible: true }; }
}

/* Relee y aplica solo las claves que traen los cambios: no pisa lo que otro equipo acaba de guardar en las demás. */
export async function guardarAjustes(io, P, cambios, { por }) {
  if ('perfil' in cambios && !PERFILES.includes(cambios.perfil)) throw new Error('Perfil desconocido');
  if ('notacion' in cambios && !cambios.notacion) throw new Error('Elige la notación');
  if ('notacion' in cambios && !Object.hasOwn(NOTACIONES, cambios.notacion)) throw new Error('Notación desconocida');
  const { ilegible, ...antes } = await leerAjustes(io, P), ts = await io.horaServidor(), limpio = { ...antes };
  if ('exigirRequisitoEnServicios' in cambios) limpio.exigirRequisitoEnServicios = !!cambios.exigirRequisitoEnServicios;
  for (const [clave, rastro] of [['perfil', 'cambiosPerfil'], ['notacion', 'cambiosNotacion']]) {
    if (!(clave in cambios) || (cambios[clave] === antes[clave] && !ilegible)) continue;
    limpio[clave] = cambios[clave]; limpio[rastro] = [...antes[rastro], { de: ilegible ? 'ilegible' : antes[clave], a: cambios[clave], por, ts }].slice(-MAX_CAMBIOS);
  }
  await io.escribir(rutaAjustes(P), JSON.stringify({ ...limpio, por, ts }, null, 2));
  return limpio;
}
