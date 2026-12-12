/* =====================================================================
   Interfaz común del motor · trazas entre módulos
   ---------------------------------------------------------------------
   Panel para la ficha de un objeto: sus trazas con objetos de otros módulos (en los dos sentidos), con enlace directo
   a cada uno, y para quien puede editar, «Añadir traza…» (con el buscador común) y «Retirar» (con motivo).
   Qué objetos se pueden enlazar lo dice cada módulo con su gancho objetosTrazables(io, P) → [{ ref, tipo, titulo, sub, etiqueta, version, estado }]
   (etiqueta: cómo se nombra el objeto si su id no es legible; version: si cambia después de enlazarlo, la traza queda
   «por revisar»; estado: el del objeto en su módulo, para las sugerencias de cada módulo).
   Las trazas se guardan con los enlaces del motor (enlaces/<uid>.json; la retirada, en <uid>.baja.json).
   ===================================================================== */
import * as MOD from '../modulos.js';
import { leerEnlaces, crearTraza, retirarEnlace, revisarTraza, trazaCambiada, trazasDe } from '../enlaces.js';
import { abrirBuscador } from './buscador.js';
import { fechasModulos, lineaFechas, textoAntiguo } from '../frescura.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CACHE = { P: null, enlaces: null, tEnl: 0, objetos: null, fechas: null, tObj: 0, cargando: null };
const VIGENCIA = 8000;
/* «con»: módulos ('requisitos') o tipos de objeto de un módulo ('calificacion:requisito'). */
const admite = (con, ref, ob) => { const m = MOD.leerRef(ref)?.modulo; return con.some(c => { const [cm, ct] = c.split(':'); return cm === m && (!ct || !ob || ob.tipo === ct); }); };

/* Enlaces, objetos trazables y fecha de los datos de cada módulo (con caché breve: la ficha se repinta a menudo). También la usa Conexiones. */
export async function datosTrazas(io, P, forzar = false) {
  if (CACHE.P !== P) Object.assign(CACHE, { P, enlaces: null, objetos: null, fechas: null, tEnl: 0, tObj: 0 });
  const t = Date.now();
  if (forzar || !CACHE.enlaces || t - CACHE.tEnl > VIGENCIA) { CACHE.enlaces = await leerEnlaces(io, P).catch(() => []); CACHE.tEnl = t; }
  if (forzar || !CACHE.objetos || t - CACHE.tObj > VIGENCIA * 2) {
    const r = await MOD.llamar('objetosTrazables', io, P).catch(() => ({}));
    CACHE.objetos = new Map(); for (const lista of Object.values(r)) for (const o of lista || []) CACHE.objetos.set(o.ref, o);
    CACHE.fechas = await fechasModulos(io, P).catch(() => ({}));
    CACHE.tObj = t;
  }
  return CACHE;
}
export function olvidarCache() { CACHE.P = null; }

/* De cuándo son los datos de cada módulo (lo que publica), en ámbar con más de 3 días. También la usa Conexiones. */
export function fechasHTML(fechas, ids, clase = 'vx-trz-fechas') {
  const l = lineaFechas(fechas, ids); if (!l.length) return '';
  return `<p class="${clase}">${l.map(x => `<span data-mod="${esc(x.modulo)}"${x.antiguo ? ` data-antiguo title="${esc(textoAntiguo(x.fecha))}"` : ''}>${esc(x.nombre)}: ${esc(x.texto)}</span>`).join(' · ')}</p>`;
}

/* Monta el panel en el contenedor (se puede llamar en cada repintado de la ficha).
   o: { io, P, ref, con: ['modulo' | 'modulo:tipo'], puedeEditar, autor: { nombre, cuenta }, perfil, base, titulo, alCambiar,
        alPintar(el, trazas) — el módulo añade lo suyo (p. ej. sugerencias) con las trazas y sus objetos } */
export function montarTrazas(el, o) {
  if (!el) return;
  el.classList.add('vx-trz'); el.dataset.ref = o.ref;
  const pintar = C => {
    if (el.dataset.ref !== o.ref) return;
    const mods = [...new Set(o.con.map(c => c.split(':')[0]))];
    const lista = C.enlaces ? trazasDe(C.enlaces, o.ref, mods).filter(t => admite(o.con, t.otro, C.objetos?.get(t.otro))) : null, nombres = mods.map(MOD.nombre).join(' ni ');
    const verDe = r => C.objetos?.get(r)?.version ?? null;
    const fila = t => { const ob = C.objetos?.get(t.otro), url = MOD.urlRef(t.otro, o.base);
      return `<li><span class="vx-trz-mod">${esc(MOD.nombre(t.modulo))}</span>
        <span class="vx-trz-txt"><a class="vx-trz-ref" href="${esc(url)}" title="Abrir en ${esc(MOD.nombre(t.modulo))}">${esc(ob?.etiqueta || MOD.leerRef(t.otro).objeto)}</a>
        ${ob ? `${esc(ob.titulo)}${ob.sub ? `<span class="vx-trz-sub">${esc(ob.sub)}</span>` : ''}` : '<span class="vx-trz-sub">No existe en su módulo (borrado o aún sin datos)</span>'}
        ${trazaCambiada(t, ob?.version) ? `<span class="vx-trz-aviso">Ha cambiado desde que se enlazó (${esc(t.versiones[t.otro])} → ${esc(ob.version)}): revisa si la traza sigue valiendo.${o.puedeEditar ? ` <button type="button" class="vx-trz-btn" data-trz-revisar="${esc(t.uid)}">Marcar revisada</button>` : ''}</span>` : ''}</span>
        ${o.puedeEditar ? `<button type="button" class="vx-trz-btn" data-trz-quitar="${esc(t.uid)}">Retirar</button>` : ''}</li>`; };
    el.innerHTML = `<div class="vx-trz-cab"><h3>${esc(o.titulo || 'Trazas con otros módulos')}</h3>${o.puedeEditar ? `<button type="button" class="vx-trz-btn" data-trz-anadir>Añadir traza…</button>` : ''}</div>`
      + (lista === null ? '<p class="vx-trz-vacio">Cargando…</p>' : lista.length ? `<ul class="vx-trz-lista">${lista.map(fila).join('')}</ul>` : `<p class="vx-trz-vacio">Sin trazas con ${esc(nombres)}.</p>`)
      + (C.fechas ? fechasHTML(C.fechas, mods) : '')
      + `<div class="vx-trz-retirar" hidden><input class="vx-trz-motivo" placeholder="Motivo de la retirada (queda registrado)"><button type="button" class="vx-trz-btn" data-trz-ok>Retirar traza</button><button type="button" class="vx-trz-btn" data-trz-no>Cancelar</button></div>`;
    const anadir = el.querySelector('[data-trz-anadir]');
    if (anadir) anadir.onclick = () => abrirBuscador({ placeholder: `Buscar en ${mods.map(MOD.nombre).join(' y ')}…`, vacio: 'Nada que enlazar con esa búsqueda',
      buscar: q => { q = String(q || '').trim().toLowerCase(); const ya = new Set((lista || []).map(t => t.otro));
        return [...(C.objetos?.values() || [])].filter(x => admite(o.con, x.ref, x) && !ya.has(x.ref) && (!q || `${x.ref} ${x.titulo} ${x.sub || ''}`.toLowerCase().includes(q))).slice(0, 60)
          .map(x => ({ id: x.etiqueta || MOD.leerRef(x.ref).objeto, titulo: x.titulo, sub: `${MOD.nombre(MOD.leerRef(x.ref).modulo)}${x.sub ? ' · ' + x.sub : ''}`, abrir: () => crear(x.ref) })); } });
    el.querySelectorAll('[data-trz-revisar]').forEach(b => b.onclick = async () => { const t = lista.find(x => x.uid === b.dataset.trzRevisar);
      await revisarTraza(o.io, o.P, t.uid, { de: t.de, a: t.a, versiones: { [t.de]: verDe(t.de), [t.a]: verDe(t.a) }, por: o.autor.nombre, cuenta: o.autor.cuenta, perfil: o.perfil,
        motivo: `Revisada tras el cambio a ${verDe(t.otro)}` }); await recargar(); });
    if (o.alPintar && lista) o.alPintar(el, lista.map(t => ({ ...t, objeto: C.objetos?.get(t.otro) || null })));
    let quitar = null; const caja = el.querySelector('.vx-trz-retirar');
    el.querySelectorAll('[data-trz-quitar]').forEach(b => b.onclick = () => { quitar = b.dataset.trzQuitar; caja.hidden = false; caja.querySelector('input').focus(); });
    el.querySelector('[data-trz-no]').onclick = () => { quitar = null; caja.hidden = true; };
    el.querySelector('[data-trz-ok]').onclick = async () => {
      const motivo = caja.querySelector('input').value.trim(); if (!motivo) { caja.querySelector('input').focus(); return; }
      await retirarEnlace(o.io, o.P, quitar, { por: o.autor.nombre, cuenta: o.autor.cuenta, perfil: o.perfil, motivo }); await recargar();
    };
  };
  const crear = async otro => { const v = r => CACHE.objetos?.get(r)?.version, versiones = Object.fromEntries([[o.ref, v(o.ref)], [otro, v(otro)]].filter(x => x[1] != null));
    await crearTraza(o.io, o.P, { de: o.ref, a: otro, por: o.autor.nombre, cuenta: o.autor.cuenta, perfil: o.perfil, versiones: Object.keys(versiones).length ? versiones : null }); await recargar(); };
  const recargar = async () => { pintar(await datosTrazas(o.io, o.P, true)); o.alCambiar?.(); };
  pintar(CACHE.P === o.P ? CACHE : {});
  datosTrazas(o.io, o.P).then(pintar).catch(e => { el.innerHTML = `<p class="vx-trz-vacio">No se pudieron leer las trazas: ${esc(e.message)}</p>`; });
}

/* Trazas por revisar de los objetos de un módulo (el otro extremo cambió después de enlazarlo): Set de referencias propias. */
export async function porRevisar(io, P, prefijo) {
  const C = await datosTrazas(io, P), out = new Set();
  for (const e of C.enlaces || []) { if (!e.activo || !e.versiones) continue;
    for (const [mio, otro] of [[e.de, e.a], [e.a, e.de]]) if (String(mio).startsWith(prefijo + ':') && trazaCambiada({ otro, versiones: e.versiones }, C.objetos?.get(otro)?.version)) out.add(mio); }
  return out;
}
/* Objeto trazable por referencia (de la caché del panel; null si aún no se ha cargado). */
export async function objeto(io, P, ref) { return (await datosTrazas(io, P)).objetos?.get(ref) || null; }
