/* Ganchos de Cuadro de mando para el motor. El cuadro solo lee lo que publican los demás módulos: no crea datos propios. */
export async function crear() { return null; }
export async function info() { return { hay: false }; }
export async function sembrarDemo() { return false; }
export function comprobarPaquete() { return { problemas: [], texto: '' }; }
