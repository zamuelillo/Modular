/* =====================================================================
   Interfaz común del motor · trazas entre módulos
   ---------------------------------------------------------------------
   Panel para la ficha de un objeto: sus trazas con objetos de otros módulos (en los dos sentidos), con enlace directo
   a cada uno, y para quien puede editar, «Añadir traza…» (con el buscador común) y «Retirar» (con motivo).
   Qué objetos se pueden enlazar lo dice cada módulo con su gancho objetosTrazables(io, P) → [{ ref, titulo, sub, etiqueta }]
   (etiqueta: cómo se nombra el objeto si su id no es legible; si falta, el id de la referencia).
   Las trazas se guardan con los enlaces del motor (enlaces/<uid>.json; la retirada, en <uid>.baja.json).
   ===================================================================== */
import * as MOD from '../modulos.js';
import { leerEnlaces, crearTraza, retirarEnlace, trazasDe } from '../enlaces.js';
import { abrirBuscador } from './buscador.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = { P: null, enlaces: null, tEnl: 0, objetos: null, tObj: 0, cargando: null };
const VIGENCIA = 8000;

/* Enlaces y objetos trazables del proyecto (con caché breve: la ficha se repinta a menudo). */
async function datos(io, P, forzar = false) {
  if (CACHE.P !== P) Object.assign(CACHE, { P, enlaces: null, objetos: null, tEnl: 0, tObj: 0 });
  const t = Date.now();
  if (forzar || !CACHE.enlaces || t - CACHE.tEnl > VIGENCIA) { CACHE.enlaces = await leerEnlaces(io, P).catch(() => []); CACHE.tEnl = t; }
  if (forzar || !CACHE.objetos || t - CACHE.tObj > VIGENCIA * 2) {
    const r = await MOD.llamar('objetosTrazables', io, P).catch(() => ({}));
    CACHE.objetos = new Map(); for (const lista of Object.values(r)) for (const o of lista || []) CACHE.objetos.set(o.ref, o);
    CACHE.tObj = t;
  }
  return CACHE;
}
export function olvidarCache() { CACHE.P = null; }

/* Monta el panel en el contenedor (se puede llamar en cada repintado de la ficha).
   o: { io, P, ref, con: [ids de módulo], puedeEditar, autor: { nombre, cuenta }, perfil, base, titulo, alCambiar } */
export function montarTrazas(el, o) {
  if (!el) return;
  el.classList.add('vx-trz'); el.dataset.ref = o.ref;
  const pintar = C => {
    if (el.dataset.ref !== o.ref) return;
    const lista = C.enlaces ? trazasDe(C.enlaces, o.ref, o.con) : null, nombres = o.con.map(MOD.nombre).join(' ni ');
    const fila = t => { const ob = C.objetos?.get(t.otro), url = MOD.urlRef(t.otro, o.base);
      return `<li><span class="vx-trz-mod">${esc(MOD.nombre(t.modulo))}</span>
        <span class="vx-trz-txt"><a class="vx-trz-ref" href="${esc(url)}" title="Abrir en ${esc(MOD.nombre(t.modulo))}">${esc(ob?.etiqueta || MOD.leerRef(t.otro).objeto)}</a>
        ${ob ? `${esc(ob.titulo)}${ob.sub ? `<span class="vx-trz-sub">${esc(ob.sub)}</span>` : ''}` : '<span class="vx-trz-sub">No existe en su módulo (borrado o aún sin datos)</span>'}</span>
        ${o.puedeEditar ? `<button type="button" class="vx-trz-btn" data-trz-quitar="${esc(t.uid)}">Retirar</button>` : ''}</li>`; };
    el.innerHTML = `<div class="vx-trz-cab"><h3>${esc(o.titulo || 'Trazas con otros módulos')}</h3>${o.puedeEditar ? `<button type="button" class="vx-trz-btn" data-trz-anadir>Añadir traza…</button>` : ''}</div>`
      + (lista === null ? '<p class="vx-trz-vacio">Cargando…</p>' : lista.length ? `<ul class="vx-trz-lista">${lista.map(fila).join('')}</ul>` : `<p class="vx-trz-vacio">Sin trazas con ${esc(nombres)}.</p>`)
      + `<div class="vx-trz-retirar" hidden><input class="vx-trz-motivo" placeholder="Motivo de la retirada (queda registrado)"><button type="button" class="vx-trz-btn" data-trz-ok>Retirar traza</button><button type="button" class="vx-trz-btn" data-trz-no>Cancelar</button></div>`;
    const anadir = el.querySelector('[data-trz-anadir]');
    if (anadir) anadir.onclick = () => abrirBuscador({ placeholder: `Buscar en ${o.con.map(MOD.nombre).join(' y ')}…`, vacio: 'Nada que enlazar con esa búsqueda',
      buscar: q => { q = String(q || '').trim().toLowerCase(); const ya = new Set((lista || []).map(t => t.otro));
        return [...(C.objetos?.values() || [])].filter(x => o.con.includes(MOD.leerRef(x.ref)?.modulo) && !ya.has(x.ref) && (!q || `${x.ref} ${x.titulo} ${x.sub || ''}`.toLowerCase().includes(q))).slice(0, 60)
          .map(x => ({ id: x.etiqueta || MOD.leerRef(x.ref).objeto, titulo: x.titulo, sub: `${MOD.nombre(MOD.leerRef(x.ref).modulo)}${x.sub ? ' · ' + x.sub : ''}`, abrir: () => crear(x.ref) })); } });
    let quitar = null; const caja = el.querySelector('.vx-trz-retirar');
    el.querySelectorAll('[data-trz-quitar]').forEach(b => b.onclick = () => { quitar = b.dataset.trzQuitar; caja.hidden = false; caja.querySelector('input').focus(); });
    el.querySelector('[data-trz-no]').onclick = () => { quitar = null; caja.hidden = true; };
    el.querySelector('[data-trz-ok]').onclick = async () => {
      const motivo = caja.querySelector('input').value.trim(); if (!motivo) { caja.querySelector('input').focus(); return; }
      await retirarEnlace(o.io, o.P, quitar, { por: o.autor.nombre, cuenta: o.autor.cuenta, perfil: o.perfil, motivo }); await recargar();
    };
  };
  const crear = async otro => { await crearTraza(o.io, o.P, { de: o.ref, a: otro, por: o.autor.nombre, cuenta: o.autor.cuenta, perfil: o.perfil }); await recargar(); };
  const recargar = async () => { pintar(await datos(o.io, o.P, true)); o.alCambiar?.(); };
  pintar(CACHE.P === o.P ? CACHE : {});
  datos(o.io, o.P).then(pintar).catch(e => { el.innerHTML = `<p class="vx-trz-vacio">No se pudieron leer las trazas: ${esc(e.message)}</p>`; });
}
