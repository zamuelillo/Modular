/* Ajustes del motor en la pantalla inicial: un botón pequeño por ajuste (icono, nombre y contador) que abre su panel
   lateral. Cada ajuste que pase al motor es una entrada más de AJUSTES. */
import { leerProveedores } from './proveedores.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const AJUSTES = [
  { id: 'usuarios', icono: '👥', nombre: 'Usuarios y roles',
    contar: async ctx => ctx.R ? Object.values(ctx.R.usuarios).filter(u => u.activo).length : 0,
    montar: async (el, ctx) => { const { montarUsuarios } = await import('./v-usuarios.js'); await montarUsuarios(el, { compacto: true, alCambiar: ctx.alCambiar }); } },
  { id: 'proveedores', icono: '🏢', nombre: 'Proveedores y socios',
    contar: async ctx => (await leerProveedores(ctx.io, ctx.P)).lista.filter(p => p.activo !== false).length,
    montar: async (el, ctx) => { const { montarProveedores } = await import('./v-proveedores.js'); await montarProveedores(el, ctx); } }
];

export async function pintarAjustes(caja, ctx) {
  const n = await Promise.all(AJUSTES.map(a => a.contar(ctx).catch(() => 0)));
  caja.innerHTML = `<span class="lbl">Ajustes</span>${AJUSTES.map((a, i) => `<button class="ajb" data-ajuste="${a.id}" title="${esc(a.nombre)}"><span aria-hidden="true">${a.icono}</span> ${esc(a.nombre)} · ${n[i]}</button>`).join('')}`;
  caja.querySelectorAll('.ajb').forEach(b => b.onclick = () => abrirAjuste(b.dataset.ajuste, ctx, caja));
}

export async function abrirAjuste(id, ctx, caja) {
  const a = AJUSTES.find(x => x.id === id); if (!a) return;
  document.querySelector('.lateral')?.remove();
  const p = document.createElement('div'); p.className = 'lateral'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', a.nombre);
  p.innerHTML = `<div class="lateral-cab"><h2><span aria-hidden="true">${a.icono}</span> ${esc(a.nombre)}</h2><button class="lateral-cerrar" aria-label="Cerrar">✕</button></div><div class="lateral-c"></div>`;
  document.body.append(p);
  const cerrar = async () => { p.remove(); document.removeEventListener('keydown', tecla); if (caja) await pintarAjustes(caja, ctx); };
  const tecla = e => { if (e.key === 'Escape' && !document.querySelector('.mdl')) cerrar(); };
  p.querySelector('.lateral-cerrar').onclick = cerrar; document.addEventListener('keydown', tecla);
  await a.montar(p.querySelector('.lateral-c'), ctx);
  p.querySelector('.lateral-cerrar').focus();
}
