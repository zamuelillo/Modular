/* V&V como módulos ES: el HTML que generan las vistas usa acciones delegadas (data-accion="go('matriz')", motor/interfaz/acciones.js)
   y no necesita window; solo las pruebas leen
   el estado por su nombre (S, UI…). Cada módulo publica en window solo esas exportaciones (lista generada en globales.js),
   como accesos vivos: leen siempre el valor actual y, si el módulo ofrece set_<nombre>, admiten asignación. */
import { GLOBALES } from './globales.js';
export function exponer(ns) {
  // Reflect.ownKeys no lee los valores (Object.keys sí, y fallaría con las constantes aún sin inicializar)
  for (const k of Reflect.ownKeys(ns)) {
    if (typeof k !== 'string') continue;
    if (k.startsWith('set_') || !GLOBALES.has(k)) continue;
    try {
      Object.defineProperty(window, k, { configurable: true, enumerable: false, get: () => ns[k],
        set: v => { const s = ns['set_' + k]; if (s) s(v); else throw new TypeError(`${k} solo se reasigna en su módulo`); } });
    } catch (e) { /* propiedad del navegador que no se puede redefinir */ }
  }
}
