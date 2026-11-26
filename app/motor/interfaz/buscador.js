/* =====================================================================
   Interfaz común del motor · buscador (Ctrl K)
   ---------------------------------------------------------------------
   El módulo aporta buscar(q) → [{ id, titulo, sub?, chip?: {texto, clase}, abrir() }] con sus propios datos;
   el motor pone la ventana, el teclado (↑ ↓ Intro Esc) y los accesos comunes («Ir a»: pantalla inicial,
   usuarios y roles, otros módulos), que aparecen cuando su nombre coincide con lo escrito.
   ===================================================================== */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let actual = null;

export const buscadorAbierto = () => !!actual;
export function cerrarBuscador() { if (actual) actual.cerrar(); }

/* opciones: { placeholder, buscar(q), irA: [{ titulo, sub, href }], vacio, alCerrar() } */
export function abrirBuscador({ placeholder = 'Buscar…', buscar = () => [], irA = [], vacio = 'Sin resultados', alCerrar } = {}) {
  cerrarBuscador();
  const raiz = document.createElement('div'); raiz.className = 'vx-buscador';
  raiz.innerHTML = `<div class="vx-scrim"></div><div class="vx-buscar" role="dialog" aria-modal="true" aria-label="Buscar">
    <input type="search" placeholder="${esc(placeholder)}" aria-label="Buscar" autocomplete="off" spellcheck="false">
    <div class="vx-lista" role="listbox"></div>
    <div class="vx-pie"><span><kbd>↑</kbd> <kbd>↓</kbd> elegir</span><span><kbd>Intro</kbd> abrir</span><span><kbd>Esc</kbd> cerrar</span></div></div>`;
  document.body.appendChild(raiz);
  const inp = raiz.querySelector('input'), lista = raiz.querySelector('.vx-lista');
  let res = [], sel = 0;
  const cerrar = () => { if (actual !== api) return; actual = null; raiz.remove(); document.removeEventListener('keydown', tecla, true); try { alCerrar && alCerrar(); } catch (e) { console.error(e); } };
  const abrir = x => { cerrar(); try { x.abrir ? x.abrir() : x.href && (location.href = x.href); } catch (e) { console.error(e); } };
  const pintar = () => {
    const q = inp.value.trim();
    let propios = []; try { propios = buscar(q) || []; } catch (e) { console.error(e); }
    const nq = norm(q), accesos = nq ? irA.filter(a => norm(a.titulo + ' ' + (a.sub || '')).includes(nq)).map(a => ({ ...a, ir: true, id: 'Ir a', titulo: a.titulo })) : [];
    res = [...propios, ...accesos].slice(0, 60); sel = Math.min(sel, Math.max(0, res.length - 1));
    lista.innerHTML = res.length ? res.map((x, i) => `<div class="vx-fila${x.ir ? ' ir' : ''}${i === sel ? ' on' : ''}" role="option" aria-selected="${i === sel}" data-i="${i}">
        <span class="id">${esc(x.id)}</span><span class="t">${esc(x.titulo)}${x.sub ? `<span class="s">${esc(x.sub)}</span>` : ''}</span>${x.chip ? `<span class="${esc(x.chip.clase || 'chip')}">${esc(x.chip.texto)}</span>` : '<span></span>'}</div>`).join('')
      : `<div class="vx-vacio">${esc(q ? vacio : placeholder)}</div>`;
    lista.querySelectorAll('[data-i]').forEach(e => { e.onclick = () => abrir(res[+e.dataset.i]); e.onmouseenter = () => { sel = +e.dataset.i; lista.querySelectorAll('.vx-fila').forEach((f, i) => f.classList.toggle('on', i === sel)); }; });
    lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  function tecla(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(res.length - 1, sel + 1); pintar(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); pintar(); }
    else if (e.key === 'Enter' && res[sel]) { e.preventDefault(); e.stopPropagation(); abrir(res[sel]); }
  }
  document.addEventListener('keydown', tecla, true);
  raiz.querySelector('.vx-scrim').onclick = cerrar;
  inp.oninput = () => { sel = 0; pintar(); };
  const api = { cerrar, raiz, input: inp, resultados: () => res };
  actual = api; pintar(); inp.focus();
  return api;
}
