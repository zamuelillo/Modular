/* =====================================================================
   Interfaz común del motor · acciones delegadas
   ---------------------------------------------------------------------
   En lugar de manejadores en línea (onclick="go('matriz')"), que obligan a publicar las funciones en window,
   el HTML generado lleva la acción en un atributo de datos y un único escuchador por tipo de evento la ejecuta
   con las funciones del módulo (su espacio de nombres), sin eval:

     data-accion="go('matriz')"            clic
     data-cambio="setNombre(this.value)"   change
     data-entrada="filtrar(this.value)"    input
     data-plegar="recordar('k',this.open)" toggle de <details> (solo el propio elemento)
     data-intro="buscar(this.value)"       Intro
     data-tecla="teclaChk(event,this)"     cualquier tecla

   El código de la acción es un lenguaje mínimo: una o varias llamadas separadas por «;», con argumentos literales
   (cadenas, números, true, false, null, objetos y listas de literales), this, this.<propiedad>, event y +expr
   (número). También event.stopPropagation() y event.preventDefault(). Como en los manejadores en línea, la
   acción de un elemento interior se ejecuta antes que la de los exteriores, y stopPropagation corta la cadena.
   Lo que no cabe en este lenguaje se escribe como función del módulo con nombre.
   ===================================================================== */

export const ATRIBUTOS = { click: 'data-accion', change: 'data-cambio', input: 'data-entrada', toggle: 'data-plegar' };

/* ---- Analizador ---- */
function fichas(src) {
  const out = []; let i = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1, s = '';
      while (j < n && src[j] !== c) {
        if (src[j] === '\\') { const e = src[j + 1]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e; j += 2; } else s += src[j++];
      }
      if (j >= n) throw new SyntaxError('cadena sin cerrar');
      out.push({ t: 'str', v: s }); i = j + 1; continue;
    }
    const num = /^-?\d+(?:\.\d+)?/.exec(src.slice(i));
    if (num && (c !== '-' || !out.length || ['(', ',', '[', ':', '+'].includes(out[out.length - 1].v))) { out.push({ t: 'num', v: Number(num[0]) }); i += num[0].length; continue; }
    const id = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
    if (id) { out.push({ t: 'id', v: id[0] }); i += id[0].length; continue; }
    if ('(),;{}[]:.+'.includes(c)) { out.push({ t: 'p', v: c }); i++; continue; }
    throw new SyntaxError(`carácter inesperado «${c}»`);
  }
  return out;
}
const PROPS = new Set(['value', 'checked', 'open', 'id', 'files', 'dataset', 'selectedIndex', 'valueAsNumber']);
function analizar(src) {
  const f = fichas(src); let k = 0;
  const ver = v => f[k] && f[k].v === v && f[k].t !== 'str';
  const tomar = v => { if (!ver(v)) throw new SyntaxError(`se esperaba «${v}» en «${src}»`); k++; };
  const ident = () => { const x = f[k]; if (!x || x.t !== 'id') throw new SyntaxError(`se esperaba un nombre en «${src}»`); k++; return x.v; };
  function expr() {
    const x = f[k];
    if (!x) throw new SyntaxError(`falta un argumento en «${src}»`);
    if (x.t === 'p' && x.v === '+') { k++; return { num: expr() }; }
    if (x.t === 'str' || x.t === 'num') { k++; return { v: x.v }; }
    if (x.t === 'id') {
      k++;
      if (x.v === 'true' || x.v === 'false') return { v: x.v === 'true' };
      if (x.v === 'null') return { v: null };
      if (x.v === 'event') return { ev: 1 };
      if (x.v === 'this') { if (ver('.')) { k++; const p = ident(); if (!PROPS.has(p)) throw new SyntaxError(`this.${p} no está permitido`); return { este: p }; } return { este: '' }; }
      throw new SyntaxError(`«${x.v}» no es un literal (usa una función del módulo)`);
    }
    if (ver('{')) {
      k++; const pares = [];
      while (!ver('}')) { const c = f[k]; if (!c || (c.t !== 'id' && c.t !== 'str')) throw new SyntaxError('clave no válida'); k++; tomar(':'); pares.push([c.v, expr()]); if (!ver('}')) tomar(','); }
      k++; return { obj: pares };
    }
    if (ver('[')) { k++; const l = []; while (!ver(']')) { l.push(expr()); if (!ver(']')) tomar(','); } k++; return { arr: l }; }
    throw new SyntaxError(`expresión no válida en «${src}»`);
  }
  const sentencias = [];
  while (k < f.length) {
    if (ver(';')) { k++; continue; }
    const nombre = ident();
    if (nombre === 'event') { tomar('.'); const m = ident(); if (m !== 'stopPropagation' && m !== 'preventDefault') throw new SyntaxError(`event.${m} no está permitido`); tomar('('); tomar(')'); sentencias.push({ ev: m }); continue; }
    tomar('('); const args = [];
    while (!ver(')')) { args.push(expr()); if (!ver(')')) tomar(','); }
    tomar(')'); sentencias.push({ fn: nombre, args });
    if (k < f.length && !ver(';')) throw new SyntaxError(`se esperaba «;» en «${src}»`);
  }
  return sentencias;
}
const cache = new Map();
export function compilar(src) {
  let r = cache.get(src); if (!r) { r = analizar(src); cache.set(src, r); } return r;
}
/* Nombres de función que usa una acción (lo comprueban las pruebas). */
export const funcionesDe = src => compilar(src).filter(s => s.fn).map(s => s.fn);

function valor(n, el, e) {
  if ('v' in n) return n.v;
  if (n.ev) return e;
  if ('este' in n) return n.este ? el[n.este] : el;
  if (n.num) return +valor(n.num, el, e);
  if (n.obj) return Object.fromEntries(n.obj.map(([k, x]) => [k, valor(x, el, e)]));
  if (n.arr) return n.arr.map(x => valor(x, el, e));
}
/* Ejecuta la acción de un elemento. Devuelve true si cortó la propagación. */
export function ejecutar(src, el, e, espacio) {
  let parar = false;
  for (const s of compilar(src)) {
    if (s.ev === 'stopPropagation') { parar = true; e.stopPropagation(); continue; }
    if (s.ev === 'preventDefault') { e.preventDefault(); continue; }
    const fn = espacio[s.fn];
    if (typeof fn !== 'function') { console.error(`Acción «${src}»: ${s.fn} no es una función del módulo`); return parar; }
    const r = fn(...s.args.map(a => valor(a, el, e)));
    if (r && typeof r.catch === 'function') r.catch(err => console.error(err));
  }
  return parar;
}

/* Instala los escuchadores en el documento. espacio: objeto con las funciones del módulo (p. ej. import * as V). */
let espacioActual = null;
export function delegarAcciones(espacio, raiz = document) {
  if (espacioActual) { espacioActual = espacio; return; }
  espacioActual = espacio;
  const correr = (e, attr, soloPropio) => {
    let el = e.target && e.target.nodeType === 1 ? e.target : e.target?.parentElement;
    for (; el && el.nodeType === 1; el = soloPropio ? null : el.parentElement) {
      const src = el.getAttribute(attr); if (src == null || src === '') continue;
      try { if (ejecutar(src, el, e, espacioActual)) break; } catch (err) { console.error(err); break; }
    }
  };
  raiz.addEventListener('click', e => correr(e, ATRIBUTOS.click, false));
  raiz.addEventListener('change', e => correr(e, ATRIBUTOS.change, false));
  raiz.addEventListener('input', e => correr(e, ATRIBUTOS.input, false));
  raiz.addEventListener('toggle', e => correr(e, ATRIBUTOS.toggle, true), true); // toggle no se propaga: fase de captura
  raiz.addEventListener('keydown', e => { correr(e, 'data-tecla', false); if (e.key === 'Enter' && !e.isComposing) correr(e, 'data-intro', false); });
}
