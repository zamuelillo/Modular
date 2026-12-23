// Herramientas de edición del lienzo: rejilla, alinear, distribuir y mover la selección.
// Módulo puro: recibe las cajas {x, y, w, h} y devuelve posiciones nuevas {id: {x, y}}; nunca ids que no estén en `cajas`.

/** Múltiplo de `paso` más cercano (sin -0). */
export function ajustarARejilla(v, paso = 8) {
  return Math.round(v / paso) * paso + 0;
}

const presentes = (cajas, ids) => [...new Set(ids || [])].filter(id => cajas.has(id));

/** Alinea las cajas por un borde o por su centro, tomando como referencia la que más sale en esa dirección (o el centro del conjunto). */
export function alinear(cajas, ids, modo) {
  const sel = presentes(cajas, ids), cs = sel.map(id => cajas.get(id)), out = {};
  if (!sel.length) return out;
  const minX = Math.min(...cs.map(c => c.x)), maxX = Math.max(...cs.map(c => c.x + c.w));
  const minY = Math.min(...cs.map(c => c.y)), maxY = Math.max(...cs.map(c => c.y + c.h));
  for (const id of sel) {
    const c = cajas.get(id);
    let { x, y } = c;
    if (modo === 'izquierda') x = minX;
    else if (modo === 'derecha') x = maxX - c.w;
    else if (modo === 'centro') x = Math.round((minX + maxX) / 2 - c.w / 2);
    else if (modo === 'arriba') y = minY;
    else if (modo === 'abajo') y = maxY - c.h;
    else if (modo === 'medio') y = Math.round((minY + maxY) / 2 - c.h / 2);
    out[id] = { x, y };
  }
  return out;
}

/** Reparte las cajas con huecos iguales entre bordes; las dos extremas (por su centro) no se mueven. */
export function distribuir(cajas, ids, eje) {
  const h = eje === 'horizontal', p = h ? 'x' : 'y', t = h ? 'w' : 'h';
  const sel = presentes(cajas, ids), out = Object.fromEntries(sel.map(id => [id, { x: cajas.get(id).x, y: cajas.get(id).y }]));
  if (sel.length < 3) return out;
  const orden = sel.slice().sort((a, b) => {
    const ca = cajas.get(a), cb = cajas.get(b), d = (ca[p] + ca[t] / 2) - (cb[p] + cb[t] / 2);
    return d || (a < b ? -1 : 1);
  });
  const ini = cajas.get(orden[0]), fin = cajas.get(orden.at(-1)), medias = orden.slice(1, -1);
  const ocupado = medias.reduce((s, id) => s + cajas.get(id)[t], 0);
  const hueco = (fin[p] - (ini[p] + ini[t]) - ocupado) / (orden.length - 1);
  let cursor = ini[p] + ini[t];
  for (const id of medias) {
    cursor += hueco;
    out[id][p] = Math.round(cursor);
    cursor += cajas.get(id)[t];
  }
  return out;
}

/** Desplaza la selección; con rejilla, ajusta la esquina de cada caja. */
export function moverSeleccion(cajas, ids, dx, dy, rejilla) {
  const out = {};
  for (const id of presentes(cajas, ids)) {
    const c = cajas.get(id), x = c.x + dx, y = c.y + dy;
    out[id] = rejilla ? { x: ajustarARejilla(x), y: ajustarARejilla(y) } : { x, y };
  }
  return out;
}
