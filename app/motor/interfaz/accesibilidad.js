/* =====================================================================
   Interfaz común del motor · accesibilidad
   ---------------------------------------------------------------------
   1. Teclado. Lo que se activa con un clic y no es un control nativo (un <div> con onclick, una tarjeta con la clase
   cursor-pointer, una acción delegada data-accion o un elemento marcado con data-clic) se puede alcanzar con Tab y activar con Intro o Espacio,
   y se anuncia como botón.
   2. Nombre de los campos. Un campo sin etiqueta, aria-label ni title toma el encabezado de su columna (en tablas,
   con la clave de la fila) o, si no, su texto de ejemplo (placeholder).
   Así ningún módulo tiene que repetirlo en cada plantilla.
   Lo instala la cabecera común (crearAcciones); activarAccesibilidad() es idempotente.
   ===================================================================== */

export const CLICABLES = '[onclick],[data-accion],.cursor-pointer,[data-clic]';
const NATIVOS = 'button,a[href],input,select,textarea,summary,label,option,[contenteditable="true"]';

/* Da foco y papel de botón a un elemento clicable que no es un control nativo. */
function preparar(el) {
  if (el.hasAttribute('tabindex') || el.closest(NATIVOS) || el.hasAttribute('data-sin-teclado')) return;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return;
  el.setAttribute('tabindex', '0'); el.setAttribute('data-vx-tecla', '');
  if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
}
const CAMPOS = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]),select,textarea';
const texto = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
/* Nombre accesible de un campo que no lo tiene. */
function nombrar(el) {
  if (el.labels?.length || el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby') || el.title) return;
  let n = '';
  const td = el.closest('td,th'), tr = td?.parentElement, tabla = td?.closest('table');
  if (td && tr && tabla) {
    const col = [...tr.children].indexOf(td), cab = tabla.tHead?.rows[0];
    let i = 0, th = null;
    for (const c of cab ? cab.children : []) { if (i <= col && col < i + (c.colSpan || 1)) { th = c; break; } i += c.colSpan || 1; }
    n = texto(th);
    const clave = tr.children[0] !== td ? texto(tr.children[0]) : '';
    if (n && clave && clave.length <= 40) n += ' · ' + clave;
  }
  if (!n) n = el.placeholder || '';
  if (n) el.setAttribute('aria-label', n);
}
/* Prepara los clicables y nombra los campos dentro de una raíz (incluida). */
export function prepararClicables(raiz = document.body) {
  if (!raiz || raiz.nodeType !== 1) return;
  if (raiz.matches(CLICABLES)) preparar(raiz);
  raiz.querySelectorAll(CLICABLES).forEach(preparar);
  if (raiz.matches(CAMPOS)) nombrar(raiz);
  raiz.querySelectorAll(CAMPOS).forEach(nombrar);
}

let instalado = false;
export function activarAccesibilidad(raiz = document.body) {
  if (instalado || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return; instalado = true;
  const empezar = () => {
    const base = raiz || document.body; prepararClicables(base);
    // Las vistas se repintan a menudo: se preparan en bloque, una vez por fotograma
    let pend = new Set(), prog = false;
    const vaciar = () => { prog = false; const p = pend; pend = new Set(); p.forEach(n => { if (n.isConnected) prepararClicables(n); }); };
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'attributes') { if (m.target.nodeType === 1) pend.add(m.target); continue; }
        m.addedNodes.forEach(n => { if (n.nodeType === 1) pend.add(n); });
      }
      if (pend.size && !prog) { prog = true; requestAnimationFrame(vaciar); }
    }).observe(base, { childList: true, subtree: true, attributes: true, attributeFilter: ['onclick', 'data-accion', 'class', 'data-clic'] });
  };
  if (document.body) empezar(); else document.addEventListener('DOMContentLoaded', empezar, { once: true });
  // Intro o Espacio sobre un clicable no nativo equivale a un clic (Espacio no desplaza la página)
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'Enter' && e.key !== ' ')) return;
    const el = e.target;
    // Solo los que ha preparado el motor: los que ya traían tabindex tienen su propio manejo del teclado
    if (!el || el.nodeType !== 1 || !el.hasAttribute('data-vx-tecla') || el.closest(NATIVOS)) return;
    e.preventDefault(); el.click();
  });
}
