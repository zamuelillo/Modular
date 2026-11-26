/* =====================================================================
   Interfaz común del motor · tutorial
   ---------------------------------------------------------------------
   El módulo aporta sus itinerarios como datos:
     { id, titulo, desc, min?, pasos: [{ t, x, sel?, txt?, pre?(ctx), ok?(ctx), act?: [etiqueta, fn] }] }
   - sel / txt: elemento que se resalta (selector CSS y, opcionalmente, texto que debe contener).
   - pre: prepara la pantalla al entrar en el paso.  ok: el paso está hecho (si falta, basta «Siguiente»).
   - act: botón de ayuda dentro de la tarjeta.
   Con `practica` el tutorial se hace sobre datos de ejemplo: el módulo los pone en entrar() y los
   retira en salir(); el motor muestra el aviso «Modo práctica».
   El motor pone la lista de itinerarios (con progreso), el anillo, la tarjeta y la navegación.
   ===================================================================== */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* opciones: { modulo, intro, itinerarios, clave (progreso en localStorage), contexto, practica: { entrar(it), salir(fin, it), aviso },
   alEntrarPaso(paso), listaAlTerminar } */
export function crearTutorial({ modulo = '', intro = '', itinerarios = [], clave, contexto = null, practica = null, alEntrarPaso = null, listaAlTerminar = !!practica } = {}) {
  const T = { on: false, it: null, i: 0, min: false, timer: null, clave: '' };
  const prog = () => { try { return JSON.parse(localStorage.getItem(clave) || '{}'); } catch { return {}; } };
  const guardarProg = p => { try { localStorage.setItem(clave, JSON.stringify(p)); } catch { } };
  const ctx = () => typeof contexto === 'function' ? contexto() : contexto;

  function abrirLista() {
    cerrarLista();
    const p = prog(), n = itinerarios.filter(x => p[x.id]).length;
    const velo = document.createElement('div'); velo.className = 'vx-velo'; velo.id = 'vx-tutlista';
    velo.innerHTML = `<div class="vx-ventana" role="dialog" aria-modal="true" aria-label="Tutorial"><h2>Tutorial${modulo ? ' · ' + esc(modulo) : ''}</h2>
      <p class="muted" style="margin:0;font-size:13px">${esc(intro)}${n ? ` Completados: ${n} de ${itinerarios.length}.` : ''}</p>
      <div class="vx-its">${itinerarios.map(x => `<div class="vx-it"><span><b>${esc(x.titulo)}</b>${p[x.id] ? '<span class="hecho">✓ hecho</span>' : ''}<span class="d">${esc(x.desc || '')}</span><span class="d">${x.pasos.length} pasos${x.min ? ` · unos ${x.min} min` : ''}</span></span>
        <button class="btn sm ${p[x.id] ? '' : 'primary'}" type="button" data-it="${esc(x.id)}">${p[x.id] ? 'Repetir' : 'Empezar'}</button></div>`).join('')}</div>
      <div class="vx-acc" style="justify-content:space-between;width:100%">${n ? '<button class="btn sm" type="button" data-reset>Reiniciar progreso</button>' : '<span></span>'}<button class="btn sm" type="button" data-cerrar>Cerrar</button></div></div>`;
    document.body.appendChild(velo);
    velo.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { cerrarLista(); empezar(b.dataset.it); });
    velo.querySelector('[data-cerrar]').onclick = cerrarLista;
    const r = velo.querySelector('[data-reset]'); if (r) r.onclick = () => { guardarProg({}); abrirLista(); };
    velo.onclick = e => { if (e.target === velo) cerrarLista(); };
    document.addEventListener('keydown', escLista, true);
    velo.querySelector('[data-it]')?.focus();
  }
  function escLista(e) { if (e.key === 'Escape' && document.getElementById('vx-tutlista')) { e.preventDefault(); e.stopPropagation(); cerrarLista(); } }
  function cerrarLista() { document.getElementById('vx-tutlista')?.remove(); document.removeEventListener('keydown', escLista, true); }

  function empezar(id) {
    const it = itinerarios.find(x => x.id === id); if (!it) return;
    if (!T.on && practica) practica.entrar(it);
    Object.assign(T, { on: true, it, i: 0, min: false });
    entrarPaso(); clearInterval(T.timer); T.timer = setInterval(() => pintar(), 400);
  }
  function entrarPaso() {
    const st = T.it.pasos[T.i];
    if (st.pre) { try { st.pre(ctx()); } catch (e) { console.error(e); } }
    if (alEntrarPaso) { try { alEntrarPaso(st); } catch (e) { console.error(e); } }
    setTimeout(() => { const el = objetivo(st); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); pintar(true); }, 80);
  }
  function objetivo(st) {
    if (!st || !st.sel) return null;
    const els = [...document.querySelectorAll(st.sel)].filter(e => e.getClientRects().length > 0);
    return st.txt ? (els.find(e => (e.textContent || '').toLowerCase().includes(st.txt.toLowerCase())) || null) : (els[0] || null);
  }
  const hecho = st => !st.ok || (() => { try { return !!st.ok(ctx()); } catch { return false; } })();
  function avanzar(d) {
    const n = T.i + d; if (n < 0) return;
    if (n >= T.it.pasos.length) { const p = prog(); p[T.it.id] = true; guardarProg(p); salir(true); return; }
    T.i = n; entrarPaso();
  }
  function salir(fin) {
    if (!T.on) return;
    clearInterval(T.timer); const it = T.it; T.on = false; document.getElementById('vx-tutorial')?.remove();
    if (practica) { try { practica.salir(fin, it); } catch (e) { console.error(e); } }
    if (fin && listaAlTerminar) setTimeout(abrirLista, 0);
  }
  function pintar(forzar) {
    let raiz = document.getElementById('vx-tutorial');
    if (!T.on) { if (raiz) raiz.remove(); return; }
    if (!raiz) { raiz = document.createElement('div'); raiz.id = 'vx-tutorial'; document.body.appendChild(raiz); }
    const st = T.it.pasos[T.i], el = objetivo(st), ok = hecho(st), ult = T.i === T.it.pasos.length - 1;
    let ring = '';
    if (el && !(st.ok && ok)) { const r = el.getBoundingClientRect(); if (r.width && r.height) ring = `<div class="vx-ring" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${Math.min(r.height, innerHeight) + 12}px"></div>`; }
    const k = [T.it.id, T.i, ok, T.min, ring].join('|'); if (!forzar && raiz.dataset.k === k) return; raiz.dataset.k = k;
    raiz.innerHTML = `${ring}<div class="vx-card${T.min ? ' min' : ''}" role="dialog" aria-label="Tutorial">
      <div class="hd"><span class="mono">${esc(T.it.titulo)} · ${T.i + 1}/${T.it.pasos.length}</span><span class="fila">
        <button class="btn sm" type="button" data-a="min" aria-label="${T.min ? 'Desplegar' : 'Plegar'}">${T.min ? '▴' : '▾'}</button><button class="btn sm" type="button" data-a="salir">Salir</button></span></div>
      ${T.min ? '' : `<div class="bar"><i style="width:${Math.round((T.i + (ok ? 1 : 0)) / T.it.pasos.length * 100)}%"></i></div>
      <b class="tt">${esc(st.t)}</b><p class="tx">${esc(st.x)}</p>
      ${st.act ? `<div class="fila"><button class="btn sm" type="button" data-a="act">${esc(st.act[0])}</button></div>` : ''}
      ${st.ok ? `<div class="st${ok ? ' ok' : ''}">${ok ? '✓ Hecho' : 'Pendiente: haz lo que indica el paso'}</div>` : ''}
      <div class="fila"><button class="btn sm" type="button" data-a="atras" ${T.i ? '' : 'disabled'}>Atrás</button><button class="btn sm ${ok ? 'primary' : ''}" type="button" data-a="sig" ${ok ? '' : 'disabled'}>${ult ? 'Terminar' : 'Siguiente'}</button></div>`}
    </div>${practica ? `<div class="vx-flag">${esc(practica.aviso || 'Modo práctica · los cambios no se guardan')}</div>` : ''}`;
    raiz.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'min') { T.min = !T.min; pintar(true); } else if (a === 'salir') salir(false);
      else if (a === 'atras') avanzar(-1); else if (a === 'sig') avanzar(1);
      else if (a === 'act') { try { st.act[1](ctx()); } catch (e) { console.error(e); } pintar(true); }
    });
  }
  addEventListener('resize', () => T.on && pintar(true));
  addEventListener('scroll', () => T.on && pintar(true), true);

  return {
    abrirLista, cerrarLista, empezar, salir, repintar: () => pintar(true),
    get activo() { return T.on; }, get itinerario() { return T.it; }, get paso() { return T.i; },
    progreso: prog, reiniciarProgreso: () => guardarProg({}),
  };
}
