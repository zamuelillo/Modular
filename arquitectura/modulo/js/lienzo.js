/* =====================================================================
   Vértice · Arquitectura — lienzo navegable: zoom con rueda y pellizco (panel táctil, dos dedos, gesto de Safari),
   desplazar arrastrando el fondo,
   seleccionar con clic (Esc deselecciona) y «Ajustar». Editable: arrastrar cajas, selección múltiple (Mayús+clic,
   Mayús+arrastre en el fondo) y mover con las flechas. Con una sola caja seleccionada, su punto de conexión se arrastra
   hasta otra caja para relacionarlas; y se pueden soltar tipos de la paleta (arrastrar y soltar HTML).
   ===================================================================== */
import { moverSeleccion, ajustarARejilla } from './edicion.js';

const ZOOM_MIN = 0.2, ZOOM_MAX = 4, UMBRAL_ARRASTRE = 4;
const ESCALA_LEGIBLE = 0.75;   // «Ajustar» no reduce por debajo de esto (píxeles por unidad del dibujo): se desplaza en su lugar

/* montarLienzo(contenedor, svg, { alSeleccionar(id|null), estado, editable, rejilla() → bool, alMover({id: {x, y}}),
     alEnlazar(deId, aId), alSoltarTipo(tipo, {x, y}) })
     → { ajustar, zoom, seleccionar(id|[id]|null), seleccion() → [id], ocupado(), estado, aModelo(cx, cy), centroVisible(), destruir }
   Las coordenadas de aModelo y centroVisible son las de las cajas (sin el desplazamiento de g.mundo).
   alSeleccionar recibe la última caja pulsada (la principal de la selección).
   `estado` (el devuelto por estado()) restaura zoom y desplazamiento; si el dibujo cambió de tamaño, solo cuando el usuario
   había acercado, alejado o desplazado (si no, se vuelve a ajustar). */
export const TIPO_ARRASTRE = 'application/x-arq-tipo';
const SVGNS = 'http://www.w3.org/2000/svg';

export function montarLienzo(contenedor, svg, { alSeleccionar = () => {}, estado: previo, editable = false, rejilla = () => true, alMover = () => {}, alEnlazar = () => {}, alSoltarTipo = () => {} } = {}) {
  contenedor.replaceChildren(svg);
  const [, , cw, ch] = svg.getAttribute('viewBox').split(' ').map(Number);
  const contenido = { w: cw, h: ch };
  let vb = { x: 0, y: 0, w: cw, h: ch }, base = { ...vb }, completo = { ...vb }, tocado = false;
  let sel = [];                   // ids seleccionados; el último es el principal
  const mundo = svg.querySelector('g.mundo');
  const [ox, oy] = ((mundo?.getAttribute('transform') || '').match(/translate\(([-\d.e]+),([-\d.e]+)\)/) || [0, 0, 0]).slice(1).map(Number);

  const aplicar = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  const caja = () => contenedor.getBoundingClientRect();

  /* Encaja el contenido en el contenedor conservando la proporción de este (z = 1). Si así quedaría ilegible,
     se queda en ESCALA_LEGIBLE, arriba y centrado, y el resto se ve desplazando o alejando. */
  function ajustar() {
    const r = caja(), a = r.width && r.height ? r.width / r.height : contenido.w / contenido.h;
    let w = contenido.w, h = contenido.h;
    if (w / h < a) w = h * a; else h = w / a;
    completo = { x: (contenido.w - w) / 2, y: (contenido.h - h) / 2, w, h };
    base = { ...completo };
    if (r.width && r.width / w < ESCALA_LEGIBLE) {
      const lw = r.width / ESCALA_LEGIBLE, lh = r.height / ESCALA_LEGIBLE;
      base = { x: (contenido.w - lw) / 2, y: contenido.h > lh ? 0 : (contenido.h - lh) / 2, w: lw, h: lh };
    }
    vb = { ...base }; aplicar(); tocado = false;
  }
  const nivel = () => base.w / vb.w;
  function zoom(f, cx, cy) {
    const zmin = Math.min(ZOOM_MIN, base.w / completo.w * 0.9);   // siempre se puede alejar hasta verlo entero
    const z = Math.min(ZOOM_MAX, Math.max(zmin, nivel() * f)), w = base.w / z, h = base.h / z;
    if (cx === undefined) { cx = vb.x + vb.w / 2; cy = vb.y + vb.h / 2; }
    /* El punto bajo el cursor (cx, cy) no se mueve. */
    vb = { x: cx - (cx - vb.x) * w / vb.w, y: cy - (cy - vb.y) * h / vb.h, w, h }; aplicar(); tocado = true;
  }
  const grupo = id => [...svg.querySelectorAll('g[data-id]')].find(x => x.getAttribute('data-id') === id);
  /* Marca la selección; con edición y una sola caja, le pone el punto de conexión en el borde derecho. */
  function marcar() {
    svg.querySelectorAll('g.sel').forEach(g => g.classList.remove('sel'));
    svg.querySelectorAll('circle.conector').forEach(c => c.remove());
    for (const id of sel) grupo(id)?.classList.add('sel');
    const g = editable && sel.length === 1 && grupo(sel[0]);
    if (g && g.matches('g.caja')) {
      const c = cajaDe(g), k = document.createElementNS(SVGNS, 'circle');
      k.setAttribute('class', 'conector'); k.setAttribute('cx', c.w); k.setAttribute('cy', c.h / 2); k.setAttribute('r', 8);
      const t = document.createElementNS(SVGNS, 'title'); t.textContent = 'Arrastra hasta otra caja para relacionarlas'; k.append(t);
      g.append(k);
    }
  }
  /* Selecciona una caja, varias (la última es la principal) o ninguna. */
  function seleccionar(ids) {
    sel = [...new Set([].concat(ids || []))].filter(id => grupo(id));
    marcar(); alSeleccionar(sel.at(-1) || null);
  }
  function alternar(id) {
    sel = sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id];
    marcar(); alSeleccionar(sel.at(-1) || null);
  }

  /* Cajas en unidades del modelo (las del g.mundo), leídas del dibujo. */
  const cajaDe = g => { const r = g.querySelector('rect.fondo'); return { x: +g.dataset.x, y: +g.dataset.y, w: +(r?.getAttribute('width') || 0), h: +(r?.getAttribute('height') || 0) }; };
  const cajas = () => new Map([...svg.querySelectorAll('g.caja[data-id]')].map(g => [g.dataset.id, cajaDe(g)]));
  /* Coloca en vivo las cajas movidas y redibuja como rectas provisionales sus líneas. */
  function colocar(pos) {
    for (const [id, p] of Object.entries(pos)) { const g = grupo(id); if (g) { g.dataset.x = p.x; g.dataset.y = p.y; g.setAttribute('transform', `translate(${p.x},${p.y})`); } }
    const cs = cajas(), centro = id => { const c = cs.get(id); return c && { x: c.x + c.w / 2, y: c.y + c.h / 2 }; };
    for (const path of svg.querySelectorAll('path.arista')) {
      const { de, a } = path.dataset;
      if (!(de in pos) && !(a in pos)) continue;
      const p = centro(de), q = centro(a);
      if (p && q) path.setAttribute('d', `M${p.x} ${p.y} L${q.x} ${q.y}`);
    }
  }
  const mover = (ids, dx, dy, ajustar) => moverSeleccion(cajas(), ids, dx, dy, ajustar);

  function puntoSvg(ev) {
    const r = caja();
    return { x: vb.x + (ev.clientX - r.left) / r.width * vb.w, y: vb.y + (ev.clientY - r.top) / r.height * vb.h };
  }
  /* Rueda: el zoom es proporcional al giro. Un golpe de rueda (deltaY ±100) es un ±15 %; el pellizco del panel táctil
     llega como rueda con Ctrl y pasos pequeños, y se amplifica para que siga a los dedos sin dispararse. */
  svg.addEventListener('wheel', ev => {
    ev.preventDefault();
    const d = ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1);
    const f = Math.min(2, Math.max(0.5, Math.exp(-d * (ev.ctrlKey ? 0.01 : 0.0014))));
    const p = puntoSvg(ev); zoom(f, p.x, p.y);
  }, { passive: false });
  /* Safari (Mac e iPad) manda el pellizco como gesturestart/gesturechange con la escala acumulada. */
  let escalaGesto = 1;
  svg.addEventListener('gesturestart', ev => { ev.preventDefault(); escalaGesto = 1; });
  svg.addEventListener('gesturechange', ev => {
    ev.preventDefault();
    if (toques.size >= 2) return;           // con eventos de puntero ya lo lleva el pellizco de dos dedos
    const p = puntoSvg(ev); zoom(ev.scale / escalaGesto, p.x, p.y); escalaGesto = ev.scale;
  });
  svg.addEventListener('gestureend', ev => ev.preventDefault());

  /* Pellizco con dos dedos: zoom alrededor del punto medio, que además desplaza si los dedos se mueven juntos.
     Al poner el segundo dedo se anula lo que hacía el primero (las cajas vuelven a su sitio). */
  const toques = new Map();
  let pellizco = null;
  const medio = () => { const [a, b] = [...toques.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
  function empezarPellizco() {
    const a = arrastre;
    if (a?.mov && a.modo === 'cajas' && a.cajas) colocar(moverSeleccion(a.cajas, a.ids, 0, 0, false));
    a?.linea?.remove(); a?.rect?.remove(); contenedor.classList.remove('arrastrando');
    arrastre = { modo: 'cancelado' };
    pellizco = { ...medio(), vb: { ...vb } };
  }
  function seguirPellizco() {
    const m = medio(), r = caja(), v0 = pellizco.vb;
    const zmin = Math.min(ZOOM_MIN, base.w / completo.w * 0.9);
    const z = Math.min(ZOOM_MAX, Math.max(zmin, base.w / v0.w * m.d / pellizco.d)), w = base.w / z, h = w * v0.h / v0.w;
    /* El punto del dibujo que estaba bajo el punto medio inicial queda bajo el punto medio actual. */
    const px = v0.x + (pellizco.x - r.left) / r.width * v0.w, py = v0.y + (pellizco.y - r.top) / r.height * v0.h;
    vb = { x: px - (m.x - r.left) / r.width * w, y: py - (m.y - r.top) / r.height * h, w, h }; aplicar(); tocado = true;
  }
  const quitarToque = ev => { toques.delete(ev.pointerId); if (toques.size < 2) pellizco = null; };

  /* Arrastre: 'fondo' desplaza el lienzo, 'cajas' mueve la selección, 'rect' dibuja el rectángulo de selección. */
  let arrastre = null;
  svg.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'touch') {
      toques.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (toques.size === 2) { ev.preventDefault(); empezarPellizco(); return; }
      if (toques.size > 2) return;
    }
    if (ev.button !== 0) return;
    const g = ev.target.closest('g.caja[data-id]'), conector = editable && ev.target.closest('circle.conector');
    const modo = !editable ? 'fondo' : conector ? 'enlace' : g ? 'cajas' : ev.shiftKey ? 'rect' : 'fondo';
    arrastre = { modo, x: ev.clientX, y: ev.clientY, vb: { ...vb }, mov: false, id: g?.dataset.id, inicio: puntoSvg(ev) };
  });
  svg.addEventListener('pointermove', ev => {
    if (toques.has(ev.pointerId)) {
      toques.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pellizco && toques.size >= 2) { ev.preventDefault(); seguirPellizco(); return; }
    }
    /* Un arrastre terminado (pendiente de limpiar tras el clic) o sin botón pulsado no mueve nada. */
    if (!arrastre || arrastre.fin || arrastre.modo === 'cancelado') return;
    if (!(ev.buttons & 1)) { if (arrastre.mov) soltar(); else arrastre = null; return; }
    const dx = ev.clientX - arrastre.x, dy = ev.clientY - arrastre.y;
    if (!arrastre.mov && Math.hypot(dx, dy) < UMBRAL_ARRASTRE) return;
    if (!arrastre.mov) {
      arrastre.mov = true; try { svg.setPointerCapture(ev.pointerId); } catch { }
      contenedor.classList.add('arrastrando');
      if (arrastre.modo === 'cajas') {
        if (!sel.includes(arrastre.id)) seleccionar(ev.shiftKey ? [...sel, arrastre.id] : arrastre.id);
        arrastre.ids = sel.slice(); arrastre.cajas = cajas();
      } else if (arrastre.modo === 'enlace') {
        const c = cajas().get(arrastre.id);
        arrastre.linea = document.createElementNS(SVGNS, 'line'); arrastre.linea.setAttribute('class', 'enlace-prov');
        arrastre.linea.setAttribute('x1', c.x + c.w + ox); arrastre.linea.setAttribute('y1', c.y + c.h / 2 + oy);
        svg.append(arrastre.linea);
      } else if (arrastre.modo === 'rect') {
        arrastre.rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        arrastre.rect.setAttribute('class', 'rect-sel'); svg.append(arrastre.rect);
      }
    }
    const r = caja(), ux = dx * vb.w / r.width, uy = dy * vb.h / r.height;
    if (arrastre.modo === 'fondo') { vb = { ...vb, x: arrastre.vb.x - ux, y: arrastre.vb.y - uy }; aplicar(); tocado = true; }
    else if (arrastre.modo === 'enlace') { const q = puntoSvg(ev); arrastre.linea.setAttribute('x2', q.x); arrastre.linea.setAttribute('y2', q.y); }
    else if (arrastre.modo === 'cajas') {
      /* Con rejilla se ajusta la caja arrastrada y las demás se mueven lo mismo: la selección conserva su forma. */
      let mx = ux, my = uy;
      const c = arrastre.cajas.get(arrastre.id);
      if (rejilla() && c) { mx = ajustarARejilla(c.x + ux) - c.x; my = ajustarARejilla(c.y + uy) - c.y; }
      arrastre.pos = moverSeleccion(arrastre.cajas, arrastre.ids, mx, my, false); colocar(arrastre.pos);
    }
    else {
      const p = arrastre.inicio, q = puntoSvg(ev);
      arrastre.zona = { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), w: Math.abs(q.x - p.x), h: Math.abs(q.y - p.y) };
      for (const [k, v] of Object.entries(arrastre.zona)) arrastre.rect.setAttribute(k === 'w' ? 'width' : k === 'h' ? 'height' : k, v);
    }
  });
  const soltar = ev => {
    contenedor.classList.remove('arrastrando');
    const a = arrastre;
    if (a?.modo === 'enlace') {
      a.linea?.remove();
      /* Solo sobre otra caja: en el fondo o en la misma no se crea nada. */
      const dest = a.mov && ev?.clientX !== undefined && document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('g.caja[data-id]');
      const id = dest && svg.contains(dest) ? dest.dataset.id : null;
      if (id && id !== a.id) Promise.resolve().then(() => alEnlazar(a.id, id)).catch(() => {});
      a.modo = 'hecho';
    }
    if (a?.mov && a.modo === 'cajas' && a.pos) { a.modo = 'hecho'; guardar(a.pos); }
    if (a?.mov && a.modo === 'rect') {
      a.rect.remove();
      const z = a.zona;
      if (z) {
        const tocadas = [...cajas()].filter(([, c]) => c.x + ox < z.x + z.w && c.x + c.w + ox > z.x && c.y + oy < z.y + z.h && c.y + c.h + oy > z.y).map(([id]) => id);
        seleccionar([...sel, ...tocadas.filter(id => !sel.includes(id))]);
      }
    }
    if (a) a.fin = true;
    setTimeout(() => { if (arrastre === a) arrastre = null; }, 0);
  };
  svg.addEventListener('pointerup', ev => { quitarToque(ev); soltar(ev); });
  svg.addEventListener('pointercancel', ev => { quitarToque(ev); soltar(ev); });
  svg.addEventListener('click', ev => {
    if (arrastre?.mov) return;
    const g = ev.target.closest('g[data-id]'), id = g ? g.getAttribute('data-id') : null;
    if (ev.shiftKey && editable) { if (id) alternar(id); return; }
    seleccionar(id);
  });
  svg.addEventListener('keydown', ev => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('g[data-id]')) { ev.preventDefault(); seleccionar(ev.target.getAttribute('data-id')); }
  });
  /* Ocupado: arrastrando (cajas, fondo o rectángulo), guardando lo que se soltó o con flechas pendientes de guardar.
     Mientras tanto la página no redibuja (se perdería el gesto o la caja volvería un instante a su sitio). */
  let guardando = 0, flechas = null;
  const arrastrando = () => !!(arrastre && arrastre.mov && !arrastre.fin);
  function ocupado() { return arrastrando() || guardando > 0 || !!flechas; }
  function guardar(pos) {
    guardando++;
    Promise.resolve().then(() => alMover(pos)).catch(() => {}).finally(() => { guardando--; });
  }
  /* Las flechas seguidas se guardan juntas al parar (un solo paso de deshacer). */
  const ESPERA_FLECHAS = 400;
  function guardarFlechas() { if (!flechas) return; clearTimeout(flechas.t); const p = flechas.pos; flechas = null; guardar(p); }
  const hayDialogo = () => !!document.querySelector('[role="dialog"], dialog[open]');
  const FLECHAS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const alTeclado = ev => {
    if (hayDialogo()) return;
    if (ev.key === 'Escape' && arrastre?.modo === 'enlace' && arrastre.mov && !arrastre.fin) { arrastre.linea?.remove(); arrastre.modo = 'cancelado'; return; }
    if (ev.key === 'Escape' && sel.length) { seleccionar(null); return; }
    if (!editable || !sel.length || !FLECHAS[ev.key] || arrastrando()) return;
    if (ev.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    ev.preventDefault();
    const d = ev.altKey ? 1 : 8, [fx, fy] = FLECHAS[ev.key], pos = mover(sel, fx * d, fy * d, false);
    colocar(pos);
    if (!flechas) flechas = { pos: {} };
    Object.assign(flechas.pos, pos); clearTimeout(flechas.t); flechas.t = setTimeout(guardarFlechas, ESPERA_FLECHAS);
  };
  document.addEventListener('keydown', alTeclado);

  /* Tipos soltados desde la paleta. */
  const aModelo = (clientX, clientY) => { const p = puntoSvg({ clientX, clientY }); return { x: p.x - ox, y: p.y - oy }; };
  const centroVisible = () => ({ x: vb.x + vb.w / 2 - ox, y: vb.y + vb.h / 2 - oy });
  const conTipo = ev => editable && [...(ev.dataTransfer?.types || [])].includes(TIPO_ARRASTRE);
  svg.addEventListener('dragover', ev => { if (conTipo(ev)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } });
  svg.addEventListener('drop', ev => {
    if (!conTipo(ev)) return;
    ev.preventDefault();
    const tipo = ev.dataTransfer.getData(TIPO_ARRASTRE);
    if (tipo) alSoltarTipo(tipo, aModelo(ev.clientX, ev.clientY));
  });

  const botones = document.createElement('div');
  botones.className = 'lienzo-botones';
  for (const [txt, titulo, f] of [['+', 'Acercar', () => zoom(1.25)], ['−', 'Alejar', () => zoom(1 / 1.25)], ['Ajustar', 'Ajustar la vista al lienzo', ajustar]]) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = txt; b.title = titulo; b.onclick = f; botones.append(b);
  }
  contenedor.append(botones);

  ajustar();
  if (previo && (previo.tocado || (previo.w === cw && previo.h === ch))) { base = { ...previo.base }; vb = { ...previo.vb }; tocado = !!previo.tocado; aplicar(); }
  return {
    ajustar, zoom, seleccionar, seleccion: () => sel.slice(),
    ocupado, aModelo, centroVisible,
    estado: () => ({ w: cw, h: ch, base: { ...base }, vb: { ...vb }, tocado }),
    destruir: () => { guardarFlechas(); document.removeEventListener('keydown', alTeclado); },
  };
}
