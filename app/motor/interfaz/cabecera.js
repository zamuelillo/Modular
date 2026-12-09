/* =====================================================================
   Interfaz común del motor · cabecera
   ---------------------------------------------------------------------
   Todas las páginas de módulo tienen la misma cabecera:
     Vértice <módulo> · [zona del módulo: proyecto, estado…] · [✉] [Tutorial] [Buscar Ctrl K] [Cambiar perfil]
   El módulo aporta su zona central y las funciones de tutorial y búsqueda; el motor pone las acciones
   comunes con los mismos ids en todos los módulos (#vx-tut, #vx-buscar, #vx-perfil) y el atajo Ctrl K.
   ===================================================================== */

import { activarAccesibilidad } from './accesibilidad.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Acciones comunes. tutorial() y buscar() las aporta el módulo; perfil es el enlace a la pantalla inicial.
   antesDeSalir(): opcional; si devuelve false no se sale (p. ej. hay cambios sin guardar).
   deshacer: opcional, la pila de motor/deshacer.js; pone ↶ Deshacer y ↷ Rehacer (#vx-deshacer, #vx-rehacer) y los atajos
   Ctrl/⌘+Z, Ctrl/⌘+Y y Ctrl/⌘+Mayús+Z fuera de los campos de texto.
   Devuelve { el, ponerBuzon(boton) }: el buzón (✉) se coloca cuando el módulo lo tiene. */
export function crearAcciones({ tutorial, buscar, perfil = 'inicio.html?elegir', textoPerfil = 'Cambiar perfil', antesDeSalir, deshacer } = {}) {
  activarAccesibilidad();
  const el = document.createElement('span'); el.className = 'vx-acc';
  el.innerHTML = (deshacer ? `<span class="vx-deshacer"><button class="btn sm" id="vx-deshacer" type="button" disabled aria-label="Deshacer (Ctrl+Z)">↶ Deshacer</button><button class="btn sm" id="vx-rehacer" type="button" disabled aria-label="Rehacer (Ctrl+Y)">↷ Rehacer</button></span>` : '')
    + `<span class="vx-buzon"></span>`
    + (tutorial ? `<button class="btn sm" id="vx-tut" type="button">Tutorial</button>` : '')
    + (buscar ? `<button class="btn sm" id="vx-buscar" type="button" aria-label="Buscar (Ctrl+K)">Buscar <kbd>Ctrl K</kbd></button>` : '')
    + (perfil ? `<a class="btn sm" id="vx-perfil" href="${esc(perfil)}" title="Volver a la pantalla inicial de Vértice">${esc(textoPerfil)}</a>` : '');
  if (tutorial) el.querySelector('#vx-tut').onclick = () => tutorial();
  if (buscar) el.querySelector('#vx-buscar').onclick = () => buscar();
  if (perfil && antesDeSalir) el.querySelector('#vx-perfil').onclick = async e => { e.preventDefault(); if (await antesDeSalir() !== false) location.href = perfil; };
  if (deshacer) botonesDeshacer(el, deshacer);
  const hueco = el.querySelector('.vx-buzon');
  return { el, ponerBuzon(boton) { if (boton) { if (boton.parentNode !== hueco) hueco.replaceChildren(boton); } else hueco.replaceChildren(); } };
}

/* Cabecera completa en un contenedor (el módulo puede repintar solo la zona central con .centro).
   centro: HTML (texto) o un nodo. */
export function montarCabecera(contenedor, { modulo, centro = '', ...acciones }) {
  contenedor.classList.add('vx-cab');
  contenedor.innerHTML = `<h1>Vértice <span class="vx-sub">${esc(modulo)}</span></h1><div class="vx-centro"></div>`;
  const zona = contenedor.querySelector('.vx-centro'), acc = crearAcciones(acciones);
  contenedor.appendChild(acc.el);
  const ponerCentro = c => { if (typeof c === 'string') zona.innerHTML = c; else zona.replaceChildren(...[].concat(c || [])); };
  ponerCentro(centro);
  if (acciones.buscar) atajoBuscar(acciones.buscar);
  return { centro: zona, ponerCentro, ponerBuzon: acc.ponerBuzon, acciones: acc.el };
}

/* ↶ ↷: se repintan con cada cambio de la pila. Los atajos se instalan una vez y usan la última pila montada. */
let pilaAtajo = null, atajoDeshacer = false;
function botonesDeshacer(el, d) {
  const bd = el.querySelector('#vx-deshacer'), br = el.querySelector('#vx-rehacer');
  const pintar = () => {
    const e = d.estado(), ocupado = d.aplicando;
    bd.disabled = !e.deshacer || ocupado; br.disabled = !e.rehacer || ocupado;
    bd.title = e.deshacer ? `Deshacer: ${e.deshacer} (Ctrl+Z)` : 'Nada que deshacer';
    br.title = e.rehacer ? `Rehacer: ${e.rehacer} (Ctrl+Y)` : 'Nada que rehacer';
  };
  bd.onclick = () => d.deshacer(); br.onclick = () => d.rehacer();
  d.escuchar(pintar); pintar();
  pilaAtajo = d;
  if (atajoDeshacer) return; atajoDeshacer = true;
  document.addEventListener('keydown', e => {
    if (!pilaAtajo || !(e.ctrlKey || e.metaKey) || e.altKey || editando() || document.querySelector('[aria-modal="true"]')) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); pilaAtajo.deshacer(); }
    else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); pilaAtajo.rehacer(); }
  });
}

/* Atajo de teclado común: Ctrl K (o ⌘K) en cualquier momento y «/» fuera de un campo de texto. */
let atajo = null, instalado = false;
const editando = () => { const a = document.activeElement; return !!a && (['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) || a.isContentEditable) && a.type !== 'checkbox' && a.type !== 'radio'; };
export function atajoBuscar(fn) {
  atajo = fn; if (instalado) return; instalado = true;
  document.addEventListener('keydown', e => {
    if (!atajo || document.querySelector('.vx-buscar')) return;
    if (((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !e.ctrlKey && !e.metaKey && !editando())) { e.preventDefault(); atajo(); }
  });
}

/* Zona central común: proyecto · estado de la carpeta · usuario y roles · Proyecto…
   estado: 'ok' | 'solo-lectura' | 'error'. inicio: ruta a la pantalla inicial. */
export function centroComun({ ficha, P = '', dir = '', estado = 'ok', texto = '', usuario = '', roles = [], modulo = '', inicio = '../../inicio.html' }) {
  const proj = ficha ? [ficha.codigo, ficha.nombre].filter(Boolean).join(' · ') : P;
  const quien = `${usuario || 'sin nombre'} · ${roles.length ? roles.join(', ') : 'sin rol en ' + modulo}`;
  return `<span class="proj" title="${esc(P)}">${esc(proj)}</span>`
    + `<span class="chip" data-st="${esc(estado)}" title="Datos en ${esc(String(dir || P).split('/').slice(-2).join('/'))}"><i></i>${esc(texto)}</span>`
    + `<span class="chip who" data-st="user" title="Mismo usuario en todos los módulos. Los roles se asignan en la pantalla inicial."><i></i>${esc(quien)}</span>`
    + `<a class="btn-sec sm" href="${esc(inicio)}" title="Proyecto activo: ${esc(P)}. Se cambia en la pantalla inicial.">Proyecto…</a>`;
}
