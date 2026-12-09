/* Qualify · F2 — vistas, motor de reglas, baselines y bloqueo multiusuario. */
'use strict';

// ======================= estado =======================
const S = {
  view: 'resumen', catalogo: null, config: null, reglas: null, programas: [],
  progId: null, nodoId: null, nodoTab: 'base', openItem: null,
  filtro: {}, conHijos: false, catSel: null, catQ: '', catF: {}, catMarca: new Set(), blCmp: null,
  readonly: false, lockBy: null,
};
/* Dentro de Vértice el usuario es el del registro de usuarios del proyecto. */
const usuario = () => (Store.nombreUsuario && Store.nombreUsuario()) || LS.get('qualify:usuario') || '';
const soloLecturaRol = () => !!(Store.soloLectura && Store.soloLectura());
const prog = () => S.programas.find(p => p.id === S.progId);
const findNorma = id => S.catalogo.normas.find(n => n.id === id);
const normaPorCodigo = c => S.catalogo.normas.find(n => n.codigo.trim().toLowerCase() === String(c).trim().toLowerCase());
const findReq = (n, id) => n?.requisitos.find(r => r.id === id);

const RAMAS = ['Segmento aire', 'Segmento tierra', 'Enlaces', 'Carga / armamento'];
const ICONO_RAMA = {}; // Vértice: sin iconos de emoji; la jerarquía la da la sangría
const ICONO_TIPO = {};
const APLIC = [['aplica', 'Aplica'], ['tailoring', 'Tailoring'], ['no_aplica', 'No aplica']];
const APLIC_CHIP = { aplica: 'bg-emerald-100 text-emerald-800', tailoring: 'bg-amber-100 text-amber-800', no_aplica: 'bg-slate-200 text-slate-600' };
const ESTADO_COL = ['#97a3a2', '#3a62c8', '#c27300', '#7a4fc2', '#1d8749', '#cc2d27', '#566766']; // colores de estado de Vértice
const estadoColor = e => ESTADO_COL[Math.max(0, S.config.estados.indexOf(e)) % ESTADO_COL.length];
const HEREDABLES = ['ambito', 'mtow', 'configuracion', 'dal', 'entorno'];
const BOOLEANOS = [['sw', 'Software'], ['hw', 'Hardware complejo'], ['energeticos', 'Energéticos'], ['cots', 'COTS / reutilizado']];
const AMBITOS = [['mil', 'Militar'], ['civ', 'Civil'], ['ambos', 'Militar y civil']];

// ======================= carga y guardado =======================
async function loadAll() {
  // Sin rol para editar, los valores iniciales se usan en memoria y no se escriben
  const sembrar = async (f, v) => { if (!soloLecturaRol()) await Store.write(f, v); return v; };
  S.catalogo = await Store.read('catalogo.json');
  if (!S.catalogo) S.catalogo = await sembrar('catalogo.json', seedCatalogo());
  S.config = await Store.read('config.json');
  if (!S.config) S.config = await sembrar('config.json', seedConfig());
  S.reglas = await Store.read('reglas.json');
  if (!S.reglas) S.reglas = await sembrar('reglas.json', seedReglas());
  S.programas = (await Store.list('programas')).sort((a, b) => a.nombre.localeCompare(b.nombre));
  fotoGuardado();
  if (!prog()) { S.progId = S.programas[0]?.id ?? null; S.nodoId = null; }
  await tomarBloqueo();
  render();
  if (window.verticeResumen) window.verticeResumen();
}

/* Deshacer (motor/deshacer.js, pila en vertice.js): cada elemento es un fichero. GUARDADO tiene cada fichero tal como está
   en la carpeta (lo último leído o escrito); un guardado registra { ruta, antes, después }. Los guardados seguidos de una
   misma acción (varios programas a la vez) van en un solo paso. Crear un programa o congelar una baseline son actos de
   registro: no se deshacen y vacían la pila. */
const GUARDADO = {};
function fotoGuardado() {
  GUARDADO['catalogo.json'] = clone(S.catalogo); GUARDADO['config.json'] = clone(S.config); GUARDADO['reglas.json'] = clone(S.reglas);
  for (const k of Object.keys(GUARDADO)) if (k.startsWith('programas/')) delete GUARDADO[k];
  for (const p of S.programas) GUARDADO[`programas/${p.id}.json`] = clone(p);
}
const NOMBRE_FICHERO = { 'catalogo.json': 'catálogo de normas', 'config.json': 'ajustes', 'reglas.json': 'reglas de propuesta' };
let pasoPend = [], pasoT = null;
function anotarPaso(path, antes, despues) {
  const D = window.calDeshacer; if (!D || D.aplicando || window.calDH.iguales(antes, despues)) return;
  if (antes === undefined || JSON.stringify(antes?.baselines || []) !== JSON.stringify(despues?.baselines || [])) { pasoPend = []; clearTimeout(pasoT); D.vaciar(); return; }
  const ya = pasoPend.find(c => c.clave === path); if (ya) ya.despues = despues; else pasoPend.push({ clave: path, antes, despues });
  clearTimeout(pasoT); pasoT = setTimeout(() => {
    const c = pasoPend; pasoPend = [];
    const n = c[0].clave.startsWith('programas/') ? `programa «${c[0].despues?.nombre || ''}»` : NOMBRE_FICHERO[c[0].clave] || c[0].clave;
    D.registrar({ etiqueta: `cambio en ${n}${c.length > 1 ? ` y ${c.length - 1} más` : ''}`, cambios: c });
  }, 300);
}
/* Deshacer o rehacer un paso: cada fichero debe seguir como lo dejó el paso; si no, no se escribe nada. */
window.calAplicarDeshacer = async (cambios, sentido) => {
  if (soloLecturaRol() || S.readonly) throw new Error('solo lectura');
  const DH = window.calDH;
  for (const c of cambios) { const actual = await Store.read(c.clave); if (!DH.iguales(actual ?? undefined, sentido === 'rehacer' ? c.antes : c.despues)) throw new DH.ErrorCambiado(actual?.modificadoPor || ''); }
  for (const c of cambios) { const v = DH.destino(c, sentido); await Store.write(c.clave, v); GUARDADO[c.clave] = clone(v); }
  await loadAll();
};
async function persist(path, obj) {
  if (soloLecturaRol()) { toast('Solo lectura: en Calificación editan el Técnico y el Responsable (los roles los asigna su administrador en la pantalla inicial).', 'warn'); await loadAll(); return false; }
  try { const antes = GUARDADO[path]; await Store.write(path, obj); const despues = clone(obj); GUARDADO[path] = despues; anotarPaso(path, antes, despues); if (window.verticeResumen) window.verticeResumen(); return true; }
  catch (e) {
    if (e.conflict) {
      await modal({ title: 'Otro usuario ha cambiado los datos', body: '<p>Alguien ha guardado cambios en este fichero mientras trabajabas. Se recargará la última versión; tu último cambio no se ha guardado.</p>', ok: 'Recargar', cancel: null });
      await loadAll();
    } else toast('Error al guardar: ' + e.message, 'err');
    return false;
  }
}
const saveCatalogo = () => persist('catalogo.json', S.catalogo);
const saveConfig = () => persist('config.json', S.config);
const saveReglas = () => persist('reglas.json', S.reglas);
async function saveProg(p = prog()) {
  if (S.readonly) {
    toast(`Solo lectura: el programa lo está editando ${S.lockBy?.usuario}`, 'warn');
    await loadAll(); return false;
  }
  p.modificado = new Date().toISOString(); p.modificadoPor = usuario();
  return persist(`programas/${p.id}.json`, p);
}

// --- bloqueo multiusuario (solo con carpeta) ---
async function tomarBloqueo(forzar = false) {
  S.readonly = false; S.lockBy = null;
  if (!Store.hasFolder() || !S.progId || soloLecturaRol()) return;
  const path = `programas/${S.progId}.lock`;
  const l = await Store.read(path);
  const yo = usuario() || 'anónimo';
  const caducado = l && Date.now() - Date.parse(l.desde) > 12 * 3600e3;
  if (l && l.usuario !== yo && !caducado && !forzar) { S.readonly = true; S.lockBy = l; return; }
  await Store.write(path, { usuario: yo, desde: new Date().toISOString() }, { force: true });
}
async function soltarBloqueo() {
  if (!Store.hasFolder() || !S.progId || S.readonly) return;
  try { await Store.remove(`programas/${S.progId}.lock`); } catch { }
}
async function cambiarPrograma(id) {
  await soltarBloqueo();
  S.progId = id; S.nodoId = null; S.openItem = null; S.filtro = {}; S.blCmp = null;
  await tomarBloqueo(); render();
}
window.addEventListener('beforeunload', () => { soltarBloqueo(); });

// ======================= modelo de producto =======================
const nuevoNodo = (parentId, nombre, tipo, attrs = {}) => ({ id: uid(), parentId, nombre, tipo, attrs: { ambito: '', mtow: '', configuracion: '', dal: '', entorno: '', sw: false, hw: false, energeticos: false, cots: false, ...attrs } });
function nuevoPrograma({ nombre, ambito, mtow, configuracion }) {
  const sys = nuevoNodo(null, nombre, 'sistema', { ambito, mtow, configuracion });
  return { id: uid(), nombre, nodos: [sys, ...RAMAS.map(r => nuevoNodo(sys.id, r, 'rama'))], base: [], baselines: [], creado: new Date().toISOString(), creadoPor: usuario() };
}
const hijos = (p, id) => p.nodos.filter(n => n.parentId === id);
const nodo = (p, id) => p.nodos.find(n => n.id === id);
function ancestros(nodos, id) { const out = []; let n = nodos.find(x => x.id === id); while (n) { out.unshift(n); n = nodos.find(x => x.id === n.parentId); } return out; }
const rutaNodo = (nodos, id) => ancestros(nodos, id).map(n => n.nombre).join(' › ') || '(nodo eliminado)';
const descendientes = (p, id) => [id, ...hijos(p, id).flatMap(h => descendientes(p, h.id))];
/* Árbol editable: los subsistemas y equipos se mueven a otra rama (segmento), al sistema o bajo otro subsistema.
   Un equipo no tiene hijos; nada se mueve dentro de sí mismo. Las trazas no cambian (el id del elemento es el mismo). */
const movible = n => n && (n.tipo === 'subsistema' || n.tipo === 'equipo');
const destinoValido = (p, id, destId) => { const n = nodo(p, id), d = nodo(p, destId); return movible(n) && !!d && d.tipo !== 'equipo' && d.id !== n.parentId && !descendientes(p, id).includes(destId); };
const puedeMover = () => !S.readonly && !soloLecturaRol();
/* pos: 'dentro' (hijo, al final) | 'antes' | 'despues' (hermano del nodo destino, en ese sitio). */
const destinoEn = (p, id, destId, pos = 'dentro') => {
  if (pos === 'dentro') return destinoValido(p, id, destId) ? destId : null;
  const n = nodo(p, id), t = nodo(p, destId), par = t && t.parentId;
  if (!movible(n) || !t || t.id === id || !par || descendientes(p, id).includes(destId)) return null;
  return par === n.parentId || destinoValido(p, id, par) ? par : null;
};
async function moverNodo(p, id, destId, pos = 'dentro') {
  const par = puedeMover() && destinoEn(p, id, destId, pos); if (!par) return false;
  const n = nodo(p, id); n.parentId = par;
  const resto = p.nodos.filter(x => x.id !== id), k = pos === 'dentro' ? resto.length : resto.findIndex(x => x.id === destId) + (pos === 'despues' ? 1 : 0);
  resto.splice(k, 0, n); p.nodos = resto;   // el orden de p.nodos es el de los hermanos
  await saveProg(p); S.nodoId = id; render(); toast(pos === 'dentro' ? `«${n.nombre}» movido a ${rutaNodo(p.nodos, par)}` : `«${n.nombre}» colocado ${pos === 'antes' ? 'delante de' : 'detrás de'} «${nodo(p, destId).nombre}»`); return true;
}
const ramaDe = (p, n) => ancestros(p.nodos, n.id).find(a => a.tipo === 'rama')?.nombre ?? '';
const iconoNodo = n => n.tipo === 'rama' ? (ICONO_RAMA[n.nombre] ?? '') : ICONO_TIPO[n.tipo] ?? '';

/* Atributos efectivos: los campos vacíos se heredan del ancestro más cercano. */
function efectivo(p, n, k) {
  for (const a of ancestros(p.nodos, n.id).reverse()) {
    const v = a.attrs[k];
    if (v !== '' && v != null) return { v, de: a };
  }
  return { v: '', de: null };
}
function contexto(p, n) {
  const c = { tipo: n.tipo, rama: ramaDe(p, n) };
  HEREDABLES.forEach(k => c[k] = efectivo(p, n, k).v);
  BOOLEANOS.forEach(([k]) => c[k] = !!n.attrs[k]);
  return c;
}

// ======================= motor de reglas =======================
const CAMPOS = [
  ['tipo', 'Tipo de nodo', ['sistema', 'rama', 'subsistema', 'equipo']],
  ['rama', 'Rama', RAMAS], ['ambito', 'Ámbito', AMBITOS.map(a => a[0])],
  ['mtow', 'MTOW (kg)'], ['configuracion', 'Configuración'], ['dal', 'DAL / criticidad'], ['entorno', 'Entorno'],
  ...BOOLEANOS.map(([k, l]) => [k, l, 'bool']),
];
const OPS_TEXTO = ['es', 'no es', 'contiene'], OPS_NUM = ['<=', '<', '>=', '>', 'es'], OPS_BOOL = ['sí', 'no'];
const opsDe = campo => { const c = CAMPOS.find(x => x[0] === campo); return c?.[2] === 'bool' ? OPS_BOOL : campo === 'mtow' ? OPS_NUM : OPS_TEXTO; };

function evalCond(ctx, { campo, op, valor }) {
  const v = ctx[campo], s = String(v ?? '').toLowerCase(), t = String(valor ?? '').toLowerCase();
  const a = parseFloat(v), b = parseFloat(valor);
  switch (op) {
    case 'es': return s === t;
    case 'no es': return s !== t;
    case 'contiene': return s.includes(t);
    case '<': return a < b; case '<=': return a <= b; case '>': return a > b; case '>=': return a >= b;
    case 'sí': return !!v; case 'no': return !v;
  }
  return false;
}

/* Devuelve propuestas [{nodo, norma, reqs, completa, motivos}] sin duplicar lo ya asignado. */
function proponer(p, nodos) {
  const out = [];
  for (const n of nodos) {
    const ctx = contexto(p, n);
    const ya = new Set(p.base.filter(b => b.nodoId === n.id).map(b => b.normaId + '|' + (b.reqId ?? '')));
    const porNorma = new Map();
    for (const r of S.reglas.reglas) {
      if (!r.activa || !r.condiciones.every(c => evalCond(ctx, c))) continue;
      for (const cod of r.normas) {
        const nm = normaPorCodigo(cod);
        if (!nm) continue;
        if (!porNorma.has(nm.id)) porNorma.set(nm.id, { nodo: n, norma: nm, motivos: [] });
        porNorma.get(nm.id).motivos.push(r);
      }
    }
    for (const prop of porNorma.values()) {
      if (ya.has(prop.norma.id + '|')) continue;
      prop.reqs = prop.norma.requisitos.filter(r => !ya.has(prop.norma.id + '|' + r.id));
      prop.completa = !prop.norma.requisitos.length;
      if (prop.completa || prop.reqs.length) out.push(prop);
    }
  }
  return out;
}

async function dialogoPropuesta(p, nodos) {
  const props = proponer(p, nodos);
  if (!props.length) {
    await modal({ title: 'Nada nuevo que proponer', cancel: null, ok: 'Entendido', body: '<p>Las reglas activas no sugieren requisitos adicionales para lo seleccionado. Revisa los atributos del nodo (ámbito, MTOW, software…) o las reglas.</p>' });
    return;
  }
  const porNodo = new Map();
  props.forEach(pr => { if (!porNodo.has(pr.nodo.id)) porNodo.set(pr.nodo.id, []); porNodo.get(pr.nodo.id).push(pr); });
  const body = `<p class="text-slate-500">Marca lo que quieras incorporar. Cada propuesta indica la regla que la origina.</p>` +
    [...porNodo.entries()].map(([nid, list]) => `
    <div><div class="font-semibold text-slate-700 mt-2">${iconoNodo(nodo(p, nid))} ${esc(rutaNodo(p.nodos, nid))}</div>
    ${list.map(pr => `<div class="border rounded-lg p-2 mt-1">
      <label class="flex gap-2 font-medium"><input type="checkbox" data-grupo="${nid}_${pr.norma.id}" ${pr.completa ? `name="pick" value="${nid}|${pr.norma.id}|"` : ''} checked> ${esc(pr.norma.codigo)} <span class="font-normal text-slate-500">${esc(pr.norma.titulo)}</span></label>
      <div class="text-xs text-indigo-700 ml-6">Regla: ${pr.motivos.map(m => esc(m.nombre)).join(' · ')}</div>
      ${pr.motivos.filter(m => m.nota).map(m => `<div class="text-xs text-amber-700 ml-6">⚠ ${esc(m.nota)}</div>`).join('')}
      ${pr.completa ? '<div class="text-xs text-slate-400 ml-6">Norma completa (sin requisitos detallados en el catálogo)</div>' :
        `<details class="ml-6 mt-1"><summary class="text-xs text-slate-500 cursor-pointer">${pr.reqs.length} requisitos</summary>
        ${pr.reqs.map(r => `<label class="flex gap-2 text-xs py-0.5"><input type="checkbox" name="pick" data-de="${nid}_${pr.norma.id}" value="${nid}|${pr.norma.id}|${r.id}" checked> ${esc(r.ref)} · ${esc(r.titulo)}</label>`).join('')}</details>`}
    </div>`).join('')}</div>`).join('');
  const fd = await modal({
    title: 'Propuesta de base de calificación', body, ok: 'Incorporar seleccionados', wide: true,
    onMount: f => f.addEventListener('change', e => {
      const g = e.target.dataset.grupo;
      if (g) f.querySelectorAll(`[data-de="${g}"]`).forEach(c => c.checked = e.target.checked);
    }),
  });
  if (!fd) return;
  const motivoDe = new Map(props.map(pr => [pr.nodo.id + '|' + pr.norma.id, pr.motivos]));
  let n = 0;
  for (const v of fd.getAll('pick')) {
    const [nodoId, normaId, reqId] = v.split('|');
    const mot = motivoDe.get(nodoId + '|' + normaId) ?? [];
    p.base.push(nuevoItem(nodoId, normaId, reqId, 'Regla: ' + mot.map(m => m.nombre).join(', '), mot.map(m => m.nota).filter(Boolean).join(' ')));
    n++;
  }
  S.nodoTab = 'base';
  if (await saveProg()) toast(`${n} requisitos incorporados`);
  render();
}
const nuevoItem = (nodoId, normaId, reqId, origen = 'Manual', notas = '') => ({
  id: uid(), nodoId, normaId, reqId: reqId || null, aplicabilidad: 'aplica', justificacion: '', mocs: [], evidencia: '',
  estado: S.config.estados[0], notas, origen, creado: new Date().toISOString(),
});

// ======================= métricas y alertas =======================
function alertasDe(p) {
  const out = [];
  for (const b of p.base) {
    const n = findNorma(b.normaId), r = findReq(n, b.reqId);
    const nombre = `${n?.codigo ?? '¿?'}${r ? ' ' + r.ref : ''}`;
    if (b.aplicabilidad !== 'aplica' && !b.justificacion.trim()) out.push({ b, txt: `${nombre}: ${b.aplicabilidad === 'tailoring' ? 'tailoring' : 'no aplica'} sin justificación` });
    else if (b.aplicabilidad !== 'no_aplica' && !b.mocs.length) out.push({ b, txt: `${nombre}: sin método de cumplimiento` });
  }
  return out;
}
function barraEstados(items) {
  if (!items.length) return '<div class="h-2 rounded bg-slate-100"></div>';
  const tot = items.length;
  return `<div class="flex h-2 rounded overflow-hidden bg-slate-100">${S.config.estados.map(e => {
    const c = items.filter(b => b.estado === e).length;
    return c ? `<div title="${esc(e)}: ${c}" style="width:${c / tot * 100}%;background:${estadoColor(e)}"></div>` : '';
  }).join('')}</div>`;
}
const leyendaEstados = () => `<div class="flex flex-wrap gap-3 text-xs text-slate-500">${S.config.estados.map(e => `<span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full inline-block" style="background:${estadoColor(e)}"></span>${esc(e)}</span>`).join('')}</div>`;

// ======================= render =======================
const VISTAS = [['resumen', 'Resumen'], ['producto', 'Producto y base'], ['matriz', 'Matriz'], ['baselines', 'Baselines'], ['catalogo', 'Catálogo'], ['reglas', 'Reglas'], ['ajustes', 'Ajustes']];
const VISTAS_PROG = ['resumen', 'producto', 'matriz', 'baselines'];

function render() {
  const p = prog();
  // Pestañas de Vértice (como Requisitos y V&V) y, a la derecha, el programa activo
  $('#tabs').innerHTML = VISTAS.map(([v, l]) => `<button role="tab" type="button" data-view="${v}" aria-selected="${S.view === v}"${!p && VISTAS_PROG.includes(v) ? ' class="off" title="Crea o elige antes un programa"' : ''}>${l}</button>`).join('')
    + `<span class="sp"></span><span class="prog">${S.programas.length ? `<label for="selProg">Programa</label><select id="selProg" class="inp-s">${S.programas.map(x => `<option value="${x.id}" ${x.id === S.progId ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>` : ''}`
    + `<button type="button" class="btn-sec sm" data-act="nuevoProg"${Store.puedeEscribir && !Store.puedeEscribir() ? ' disabled title="Solo lectura"' : ''}>Nuevo programa</button></span>`;
  if (window.verticeCentro) window.verticeCentro();
  $('#banner').innerHTML = Store.motor && !Store.hasFolder() ? `<div class="ro-banner">No hay ningún proyecto abierto: ábrelo o créalo en la <a href="../../inicio.html?elegir" class="underline">pantalla inicial</a>.</div>`
    : soloLecturaRol() ? `<div class="ro-banner">Solo lectura: ${(Store.roles || []).length ? `como ${esc(Store.roles.map(r => Store.PR.nombreRol(Store.R, 'calificacion', r)).join(', '))} revisas, pero editan el Técnico y el Responsable` : 'no tienes rol en Calificación'}. Los roles los asigna su administrador en la pantalla inicial.</div>` : S.readonly ? `<div class="ro-banner flex items-center gap-3">Solo lectura: <b>${esc(S.lockBy.usuario)}</b> está editando este programa desde ${fmtFecha(S.lockBy.desde)}.<button data-act="forzarBloqueo" class="btn-link ml-auto">Tomar el control</button></div>` : '';
  if (!p && VISTAS_PROG.includes(S.view)) return viewInicio();
  ({ resumen: viewResumen, producto: viewProducto, matriz: viewMatriz, baselines: viewBaselines, catalogo: viewCatalogo, reglas: viewReglas, ajustes: viewAjustes })[S.view]();
  if (window.verticeTrazas) window.verticeTrazas();
}

// ---------- inicio ----------
function viewInicio() {
  const paso = (n, titulo, txt, accion, hecho) => `<div class="card p-5 flex gap-4 items-start">
    <div class="w-9 h-9 rounded-full ${hecho ? 'bg-emerald-500' : 'bg-indigo-600'} text-white flex items-center justify-center font-bold shrink-0">${hecho ? '✓' : n}</div>
    <div class="flex-1"><div class="font-semibold">${titulo}</div><div class="text-sm text-slate-500 mt-0.5">${txt}</div><div class="mt-3">${accion}</div></div></div>`;
  $('#view').innerHTML = `<div class="max-w-2xl mx-auto mt-6 space-y-4">
    <h1 class="text-2xl font-bold">Bienvenido a ${Store.motor ? 'Calificación' : 'Qualify'}</h1>
    <p class="text-slate-500">Tres pasos para tener tu primera base de calificación propuesta.</p>
    ${paso(1, Store.motor ? 'Proyecto' : 'Elige dónde guardar', Store.motor ? 'Los datos van en la carpeta del proyecto activo (calificacion/), un fichero por programa, para que varias personas puedan trabajar en paralelo.' : 'Una carpeta local o compartida. Cada programa se guarda como un fichero, para que varias personas puedan trabajar en paralelo.',
      Store.hasFolder() ? `<span class="text-sm text-emerald-700">Usando ${esc(Store.label())}</span>` : `<button class="btn" data-act="abrirCarpeta">Abrir carpeta</button> <span class="text-xs text-slate-400 ml-2">o sigue en modo prueba</span>`, Store.hasFolder())}
    ${paso(2, 'Crea tu primer programa', 'Indica ámbito, MTOW y configuración. Se crea el árbol con las ramas aire, tierra, enlaces y carga/armamento.', '<button class="btn" data-act="nuevoProg">Crear programa</button> <button class="btn-sec ml-2" data-act="cargarEjemplo">Cargar un ejemplo</button>', false)}
    ${paso(3, 'Deja que proponga la base', 'Las reglas sugieren normas y requisitos según los atributos de cada nodo. Tú aceptas, ajustas y justificas.', '<span class="text-sm text-slate-400">Disponible tras crear el programa</span>', false)}
  </div>`;
}

// ---------- resumen ----------
function viewResumen() {
  const p = prog();
  const alertas = alertasDe(p);
  const cerrados = p.base.filter(b => b.estado === S.config.estados.at(-1)).length;
  const kpi = (v, l, c = '') => `<div class="card p-4"><div class="text-2xl font-bold ${c}">${v}</div><div class="text-xs text-slate-500">${l}</div></div>`;
  const ramas = p.nodos.filter(n => n.tipo === 'rama');
  const sys = p.nodos.find(n => n.tipo === 'sistema');
  $('#view').innerHTML = `
  <div class="flex flex-wrap items-start gap-4 mb-5">
    <div><h1 class="text-2xl font-bold">${esc(p.nombre)}</h1>
    <div class="text-sm text-slate-500">${AMBITOS.find(a => a[0] === sys.attrs.ambito)?.[1] ?? '—'} · MTOW ${esc(sys.attrs.mtow || '—')} kg · ${esc(sys.attrs.configuracion || '—')} · modificado ${fmtFecha(p.modificado)} ${p.modificadoPor ? 'por ' + esc(p.modificadoPor) : ''}</div></div>
    <div class="ml-auto flex flex-wrap gap-2"><button class="btn-sec" data-act="documento">Documento</button><button class="btn-sec" data-act="congelarBl">Congelar baseline</button><button class="btn" data-act="proponerTodo">Proponer base completa</button></div>
  </div>
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-5">
    ${kpi(p.base.length, 'Requisitos en la base')}
    ${kpi(p.base.length ? Math.round(cerrados / p.base.length * 100) + '%' : '—', `Cerrados (${esc(S.config.estados.at(-1))})`, 'text-emerald-600')}
    ${kpi(alertas.length, 'Puntos pendientes', alertas.length ? 'text-amber-600' : '')}
    ${kpi(p.baselines?.length ?? 0, 'Baselines congeladas')}
  </div>
  <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
    <div class="card p-4 lg:col-span-3">
      <div class="flex flex-wrap gap-2 items-center mb-3"><h2 class="font-semibold">Avance por rama</h2><div class="ml-auto">${leyendaEstados()}</div></div>
      ${ramas.map(r => { const ids = new Set(descendientes(p, r.id)); const it = p.base.filter(b => ids.has(b.nodoId));
        return `<div class="py-2 cursor-pointer hover:bg-slate-50 rounded px-1" data-goto="${r.id}">
          <div class="flex text-sm mb-1"><span>${iconoNodo(r)} ${esc(r.nombre)}</span><span class="ml-auto text-slate-500">${it.length} req.</span></div>${barraEstados(it)}</div>`; }).join('')}
      ${(() => { const it = p.base.filter(b => b.nodoId === sys.id); return `<div class="py-2 cursor-pointer hover:bg-slate-50 rounded px-1" data-goto="${sys.id}"><div class="flex text-sm mb-1"><span>Nivel sistema</span><span class="ml-auto text-slate-500">${it.length} req.</span></div>${barraEstados(it)}</div>`; })()}
    </div>
    <div class="card p-4 lg:col-span-2">
      <h2 class="font-semibold mb-2">Pendiente de completar</h2>
      ${alertas.length ? `<div class="space-y-1 max-h-80 overflow-y-auto">${alertas.slice(0, 50).map(a => `<div class="text-sm p-2 rounded hover:bg-amber-50 cursor-pointer" data-goto="${a.b.nodoId}" data-item="${a.b.id}">⚠ ${esc(a.txt)}<div class="text-xs text-slate-400">${esc(rutaNodo(p.nodos, a.b.nodoId))}</div></div>`).join('')}</div>`
        : `<p class="text-sm text-slate-500">${p.base.length ? 'Todo justificado y con método de cumplimiento.' : 'Aún no hay requisitos. Pulsa «Proponer base completa» para empezar.'}</p>`}
    </div>
  </div>`;
}

// ---------- producto y base ----------
function viewProducto() {
  const p = prog();
  if (!S.nodoId || !nodo(p, S.nodoId)) S.nodoId = p.nodos[0].id;
  const n = nodo(p, S.nodoId);
  $('#view').innerHTML = `<div class="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 lg:h-full">
    <div class="lg:col-span-4 card p-3 overflow-y-auto max-h-64 lg:max-h-none">
      <div class="text-xs uppercase text-slate-400 mb-2 px-1">Árbol de producto</div>${arbol(p, null, 0)}
    </div>
    <div class="lg:col-span-8 card p-4 md:p-5 overflow-y-auto">${panelNodo(p, n)}</div>
  </div>`;
}
function arbol(p, parentId, depth) {
  return hijos(p, parentId).map(n => {
    const ids = new Set(descendientes(p, n.id));
    const total = p.base.filter(b => ids.has(b.nodoId)).length, propios = p.base.filter(b => b.nodoId === n.id).length;
    return `<div class="tree-row flex items-center gap-1.5 py-1 pr-2 text-sm ${n.id === S.nodoId ? 'sel' : ''}" style="padding-left:${depth * 16 + 6}px" data-nodo="${n.id}"${movible(n) && puedeMover() ? ' draggable="true" title="Arrastra a otro segmento o elemento para moverlo"' : ''}>
      <span>${iconoNodo(n)}</span><span class="${n.tipo === 'rama' || n.tipo === 'sistema' ? 'font-semibold' : ''} truncate">${esc(n.nombre)}</span>
      ${total ? `<span class="ml-auto text-xs text-slate-400 whitespace-nowrap" title="Requisitos propios · con los de los elementos de debajo">${total === propios ? total : `${propios} · ${total}`}</span>` : ''}</div>` + arbol(p, n.id, depth + 1);
  }).join('');
}
function panelNodo(p, n) {
  const items = p.base.filter(b => b.nodoId === n.id);
  const tipoTxt = { sistema: 'Sistema', rama: 'Rama', subsistema: 'Subsistema', equipo: 'Equipo' }[n.tipo];
  const editable = n.tipo === 'subsistema' || n.tipo === 'equipo';
  return `
  <div class="flex flex-wrap items-start gap-3">
    <div class="text-3xl">${iconoNodo(n)}</div>
    <div class="flex-1 min-w-0"><div class="text-xs text-slate-400">${esc(rutaNodo(p.nodos, n.id))}</div>
      <h2 class="text-xl font-bold truncate">${esc(n.nombre)} <span class="chip bg-slate-100 text-slate-600 align-middle">${tipoTxt}</span></h2></div>
    <div class="flex flex-wrap gap-2">
      ${n.tipo !== 'equipo' ? `<button class="btn-sec" data-act="addHijo" data-tipo="subsistema">+ Subsistema</button><button class="btn-sec" data-act="addHijo" data-tipo="equipo">+ Equipo</button>` : ''}
      ${editable || n.tipo === 'sistema' ? `<button class="btn-sec" data-act="renNodo" title="Renombrar el elemento">Renombrar</button>` : ''}
      ${editable && puedeMover() ? `<button class="btn-sec" data-act="moverNodo" title="Llevarlo a otro segmento o bajo otro elemento (también se puede arrastrar en el árbol)">Mover a…</button>` : ''}
      ${editable ? `<button class="btn-sec" data-act="delNodo" title="Eliminar el elemento">Eliminar</button>` : ''}
      ${Store.motor && n.tipo !== 'equipo' && Store.puedeEscribir() ? `<button class="btn-sec" data-act="desdePBS" title="Añade debajo un elemento de la PBS del proyecto (con sus hijos), enlazado con él">Añadir desde la PBS…</button>` : ''}
    </div>
  </div>
  <div class="flex gap-5 border-b mt-4 mb-4 text-sm">
    ${[['base', `Base de calificación (${items.length}${totalNodo(p, n) > items.length ? ` · ${totalNodo(p, n)} con los de debajo` : ''})`], ['attrs', 'Atributos'], ...(Store.motor && n.tipo !== 'rama' ? [['trazas', 'Trazas']] : [])].map(([t, l]) => `<button data-act="nodoTab" data-t="${t}" class="pb-2 ${S.nodoTab === t ? 'border-b-2 border-indigo-600 text-indigo-700 font-semibold' : 'text-slate-500'}">${l}</button>`).join('')}
  </div>
  ${S.nodoTab === 'attrs' ? panelAtributos(p, n) : S.nodoTab === 'trazas' ? `<div class="card p-4" data-trz="cal:${esc(p.id)}/el/${esc(n.id)}" data-trz-tipo="elemento"></div>` : panelBase(p, n, items)}`;
}
function panelAtributos(p, n) {
  const campo = (k, l, ph) => {
    const own = n.attrs[k] ?? '', ef = efectivo(p, n, k);
    const hint = !own && ef.v ? `Heredado: ${ef.v} (de ${ef.de.nombre})` : ph;
    return `<label class="lbl">${l}<input class="inp" data-attr="${k}" value="${esc(own)}" placeholder="${esc(hint)}"></label>`;
  };
  const amb = efectivo(p, n, 'ambito');
  return `<p class="text-sm text-slate-500 mb-3">Los campos vacíos heredan el valor del nivel superior. Las reglas de propuesta usan estos atributos.</p>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <label class="lbl">Ámbito<select class="inp" data-attr="ambito"><option value="">${n.tipo === 'sistema' ? '—' : `Heredar${amb.v ? ' (' + (AMBITOS.find(a => a[0] === amb.v)?.[1] ?? amb.v) + ')' : ''}`}</option>${AMBITOS.map(([v, l]) => `<option value="${v}" ${n.attrs.ambito === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${campo('mtow', 'MTOW (kg)', 'p. ej. 180')}
    ${campo('configuracion', 'Configuración', 'ala fija, ala rotatoria, VTOL…')}
    ${campo('dal', 'DAL / criticidad', 'A–E')}
    <div class="sm:col-span-2">${campo('entorno', 'Entorno de instalación / operación', 'p. ej. zona no presurizada, shelter, intemperie')}</div>
  </div>
  <div class="mt-5"><div class="lbl mb-2">Características de este nodo</div><div class="flex flex-wrap gap-2">
    ${BOOLEANOS.map(([k, l]) => `<label class="flex items-center gap-2 border rounded-lg px-3 py-2 text-sm cursor-pointer ${n.attrs[k] ? 'border-indigo-500 bg-indigo-50' : ''}"><input type="checkbox" data-attr="${k}" ${n.attrs[k] ? 'checked' : ''}>${l}</label>`).join('')}
  </div></div>
  <div class="mt-6"><button class="btn" data-act="proponerNodo">Proponer requisitos con estos atributos</button></div>`;
}
const totalNodo = (p, n) => { const ids = new Set(descendientes(p, n.id)); return p.base.filter(b => ids.has(b.nodoId)).length; };
function panelBase(p, n, items) {
  const bar = `<div class="flex flex-wrap gap-2 mb-3"><button class="btn" data-act="proponerNodo">Proponer</button><button class="btn-sec" data-act="addManual">+ Añadir del catálogo</button>
    ${n.tipo !== 'equipo' ? `<button class="btn-sec" data-act="proponerRama" title="Incluye todos los nodos por debajo">Proponer para todo lo que cuelga</button>` : ''}
    ${items.length ? `<button class="btn-sec ml-auto" data-act="copRevisar" title="El copiloto busca huecos e incoherencias">Revisar con el copiloto</button>` : ''}</div>`;
  const tot = totalNodo(p, n), conmuta = tot > items.length ? `<label class="flex items-center gap-2 text-sm mb-3"><input type="checkbox" data-act="conHijos" ${S.conHijos ? 'checked' : ''}> Incluir los ${tot - items.length} requisito(s) de los elementos de debajo</label>` : '';
  const debajo = S.conHijos && tot > items.length ? descendientes(p, n.id).filter(id => id !== n.id).map(id => { const its = p.base.filter(b => b.nodoId === id); return its.length ? `<div class="text-xs uppercase text-slate-400 mt-4 mb-1"><button class="underline" data-nodo="${id}">${esc(rutaNodo(p.nodos, id))}</button> · ${its.length}</div><div class="divide-y border rounded-lg">${its.map(b => filaItem(b)).join('')}</div>` : ''; }).join('') : '';
  if (!items.length) return bar + conmuta + `<div class="text-center py-10 text-slate-500 text-sm border-2 border-dashed rounded-xl">
    Este nodo aún no tiene requisitos propios.<br>Usa <b>Proponer</b> para que las reglas sugieran normas según sus atributos.</div>` + debajo;
  return bar + conmuta + `<div class="divide-y border rounded-lg">${items.map(b => filaItem(b)).join('')}</div>` + debajo;
}
function filaItem(b) {
  const n = findNorma(b.normaId), r = findReq(n, b.reqId);
  const abierto = S.openItem === b.id;
  const falta = (b.aplicabilidad !== 'aplica' && !b.justificacion.trim()) || (b.aplicabilidad !== 'no_aplica' && !b.mocs.length);
  return `<div data-itemid="${b.id}">
    <div class="item-row flex items-center gap-3 px-3 py-2" data-act="toggleItem">
      <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${estadoColor(b.estado)}" title="${esc(b.estado)}"></span>
      <div class="flex-1 min-w-0"><div class="text-sm"><b>${esc(n?.codigo ?? '¿?')}</b> ${r ? esc(r.ref) : ''}</div>
        <div class="text-xs text-slate-500 truncate">${esc(r ? r.titulo : 'Norma completa')}</div></div>
      ${b.mocs.length ? `<span class="text-xs text-slate-500">${esc(b.mocs.join(' '))}</span>` : ''}
      <span class="chip ${APLIC_CHIP[b.aplicabilidad]}">${APLIC.find(a => a[0] === b.aplicabilidad)[1]}</span>
      ${falta ? '<span title="Falta justificación o método de cumplimiento" style="color:var(--warn)">⚠</span>' : ''}
      <span class="text-slate-400 text-xs">${abierto ? '▲' : '▼'}</span>
    </div>
    ${abierto ? `<div class="bg-slate-50 px-4 py-3 space-y-3 text-sm">
      <div class="flex flex-wrap gap-6">
        <div><div class="lbl mb-1">Aplicabilidad</div><div class="seg">${APLIC.map(([v, l]) => `<button data-act="setAplic" data-v="${v}" class="${b.aplicabilidad === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <div><div class="lbl mb-1">Estado</div><select class="inp-s" data-if="estado">${S.config.estados.map(e => `<option ${b.estado === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></div>
      </div>
      <div><div class="lbl mb-1">Métodos de cumplimiento</div><div class="flex flex-wrap gap-1">${S.config.mocs.map(m => `<button class="moc ${b.mocs.includes(m.codigo) ? 'on' : ''}" data-act="toggleMoc" data-moc="${esc(m.codigo)}" title="${esc(m.nombre)}${m.nota ? ' — ' + esc(m.nota) : ''}">${esc(m.codigo)}</button>`).join('')}</div></div>
      <div class="flex items-end"><span class="lbl">Justificación ${b.aplicabilidad !== 'aplica' ? '<span class="text-amber-600">(obligatoria)</span>' : ''}</span><button class="btn-link ml-auto" data-act="copJust">Redactar con el copiloto</button></div>
      <label class="lbl -mt-2"><textarea class="inp" rows="3" data-if="justificacion" placeholder="Por qué aplica, qué se recorta y por qué…">${esc(b.justificacion)}</textarea></label>
      <div class="grid grid-cols-2 gap-3">
        <label class="lbl">Evidencia<input class="inp" data-if="evidencia" value="${esc(b.evidencia)}" placeholder="Código de informe, plan de ensayo…"></label>
        <label class="lbl">Notas<input class="inp" data-if="notas" value="${esc(b.notas)}"></label>
      </div>
      ${Store.motor ? `<div class="vx-trz-caja" data-trz="cal:${esc(S.progId)}/${esc(b.id)}"></div>` : ''}
      <div class="flex items-center text-xs text-slate-400"><span>Origen: ${esc(b.origen || 'Manual')}</span>${n?.url ? `<a class="btn-link ml-3" href="${esc(n.url)}" target="_blank">Abrir norma</a>` : ''}<button class="btn-del ml-auto" data-act="delItem">Quitar de la base</button></div>
    </div>` : ''}
  </div>`;
}
async function dialogoManual(p, n) {
  const ya = new Set(p.base.filter(b => b.nodoId === n.id).map(b => b.normaId + '|' + (b.reqId ?? '')));
  const body = `<input class="inp" placeholder="Buscar norma o requisito…" data-buscar>
  <div class="space-y-1" data-lista>${S.catalogo.normas.map(nm => `<details class="border rounded-lg p-2" data-txt="${esc((nm.codigo + ' ' + nm.titulo + ' ' + nm.requisitos.map(r => r.ref + ' ' + r.titulo).join(' ')).toLowerCase())}">
    <summary class="cursor-pointer"><label><input type="checkbox" name="pick" value="${nm.id}|" ${ya.has(nm.id + '|') ? 'disabled checked' : ''}> <b>${esc(nm.codigo)}</b> <span class="text-slate-500">${esc(nm.titulo)}</span> <span class="text-xs text-slate-400">· norma completa</span></label></summary>
    <div class="pl-6 mt-1">${nm.requisitos.map(r => `<label class="flex gap-2 text-xs py-0.5"><input type="checkbox" name="pick" value="${nm.id}|${r.id}" ${ya.has(nm.id + '|' + r.id) ? 'disabled checked' : ''}> ${esc(r.ref)} · ${esc(r.titulo)}</label>`).join('') || '<span class="text-xs text-slate-400">Sin requisitos detallados</span>'}</div></details>`).join('')}</div>`;
  const fd = await modal({
    title: 'Añadir del catálogo', body, ok: 'Añadir', wide: true,
    onMount: f => f.querySelector('[data-buscar]').addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      f.querySelectorAll('[data-txt]').forEach(d => d.style.display = d.dataset.txt.includes(q) ? '' : 'none');
    }),
  });
  if (!fd) return;
  const picks = fd.getAll('pick');
  picks.forEach(v => { const [normaId, reqId] = v.split('|'); p.base.push(nuevoItem(n.id, normaId, reqId)); });
  if (picks.length && await saveProg()) toast(`${picks.length} añadidos`);
  render();
}

// ---------- matriz ----------
function itemsFiltrados(p) {
  const f = S.filtro; let it = p.base;
  if (f.rama) { const ids = new Set(descendientes(p, f.rama)); it = it.filter(b => ids.has(b.nodoId)); }
  if (f.norma) it = it.filter(b => b.normaId === f.norma);
  if (f.dominio) it = it.filter(b => (findNorma(b.normaId)?.dominio || 'Sin dominio') === f.dominio);
  if (f.estado) it = it.filter(b => b.estado === f.estado);
  if (f.aplic) it = it.filter(b => b.aplicabilidad === f.aplic);
  if (f.q) { const q = f.q.toLowerCase(); it = it.filter(b => { const n = findNorma(b.normaId), r = findReq(n, b.reqId); return [n?.codigo, r?.ref, r?.titulo, b.justificacion, b.evidencia, rutaNodo(p.nodos, b.nodoId)].join(' ').toLowerCase().includes(q); }); }
  return it;
}
function filasMatriz(nodos, items) {
  return items.map(b => { const n = findNorma(b.normaId), r = findReq(n, b.reqId);
    return [rutaNodo(nodos, b.nodoId), n?.codigo ?? '', n?.edicion ?? '', r?.ref ?? '', r?.titulo ?? 'Norma completa', APLIC.find(a => a[0] === b.aplicabilidad)?.[1], b.justificacion, b.mocs.join(' '), b.evidencia, b.estado]; });
}
const CAB_MATRIZ = ['Nodo', 'Norma', 'Edición', 'Ref.', 'Requisito', 'Aplicabilidad', 'Justificación', 'MoC', 'Evidencia', 'Estado'];
function viewMatriz() {
  const p = prog(), f = S.filtro, it = itemsFiltrados(p);
  const sel = (k, l, opts) => `<label class="lbl">${l}<select class="inp" data-filtro="${k}"><option value="">Todos</option>${opts.map(([v, t]) => `<option value="${esc(v)}" ${f[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  $('#view').innerHTML = `
  <div class="flex flex-wrap gap-2 items-center mb-4"><h1 class="text-2xl font-bold">Matriz de cumplimiento</h1><button class="btn ml-auto" data-act="exportMatriz">Exportar a Excel (CSV)</button></div>
  <div class="card p-4 mb-4 grid grid-cols-2 lg:grid-cols-6 gap-3">
    <label class="lbl">Buscar<input class="inp" data-filtro="q" value="${esc(f.q ?? '')}" placeholder="Texto, evidencia…"></label>
    ${sel('rama', 'Elemento', (function orden(pid, d) { return hijos(p, pid).flatMap(n => [[n.id, '\u00a0\u00a0'.repeat(d) + n.nombre], ...orden(n.id, d + 1)]); })(null, 0))}
    ${sel('dominio', 'Dominio de la norma', [...new Set(p.base.map(b => findNorma(b.normaId)?.dominio || 'Sin dominio'))].sort().map(d => [d, d]))}
    ${sel('norma', 'Norma', [...new Set(p.base.map(b => b.normaId))].map(id => [id, findNorma(id)?.codigo ?? '¿?']))}
    ${sel('estado', 'Estado', S.config.estados.map(e => [e, e]))}
    ${sel('aplic', 'Aplicabilidad', APLIC)}
  </div>
  <div class="card overflow-x-auto"><table class="w-full text-sm">
    <thead class="bg-slate-50 text-left text-xs text-slate-500"><tr>${['Nodo', 'Norma / requisito', 'Aplicabilidad', 'MoC', 'Evidencia', 'Estado'].map(h => `<th class="px-3 py-2">${h}</th>`).join('')}</tr></thead>
    <tbody>${it.map(b => { const n = findNorma(b.normaId), r = findReq(n, b.reqId);
      return `<tr class="border-t hover:bg-indigo-50 cursor-pointer" data-goto="${b.nodoId}" data-item="${b.id}">
        <td class="px-3 py-2 text-xs text-slate-500">${esc(rutaNodo(p.nodos, b.nodoId))}</td>
        <td class="px-3 py-2"><b>${esc(n?.codigo ?? '¿?')}</b> ${esc(r?.ref ?? '')}<div class="text-xs text-slate-500">${esc(r?.titulo ?? 'Norma completa')}</div></td>
        <td class="px-3 py-2"><span class="chip ${APLIC_CHIP[b.aplicabilidad]}">${APLIC.find(a => a[0] === b.aplicabilidad)[1]}</span></td>
        <td class="px-3 py-2 text-xs">${esc(b.mocs.join(' ')) || '<span class="text-amber-600">—</span>'}</td>
        <td class="px-3 py-2 text-xs">${esc(b.evidencia)}</td>
        <td class="px-3 py-2"><span class="chip" style="background:${estadoColor(b.estado)}33">${esc(b.estado)}</span></td></tr>`; }).join('')
      || `<tr><td colspan="6" class="px-3 py-8 text-center text-slate-400">Sin resultados</td></tr>`}</tbody></table></div>
  <div class="text-xs text-slate-400 mt-2">${it.length} de ${p.base.length} requisitos · pulsa una fila para editarla</div>`;
}

// ---------- baselines ----------
const CAMPOS_CMP = [['aplicabilidad', 'Aplicabilidad'], ['justificacion', 'Justificación'], ['mocs', 'MoC'], ['evidencia', 'Evidencia'], ['estado', 'Estado']];
const fmtCampo = (k, v) => Array.isArray(v) ? v.join(' ') || '—' : k === 'aplicabilidad' ? APLIC.find(a => a[0] === v)?.[1] ?? v : v || '—';
function comparar(bl, p) {
  const antes = new Map(bl.base.map(b => [b.id, b])), ahora = new Map(p.base.map(b => [b.id, b]));
  const out = [];
  for (const [id, b] of ahora) {
    if (!antes.has(id)) { out.push({ tipo: 'Añadido', b, nodos: p.nodos }); continue; }
    const a = antes.get(id);
    const cambios = CAMPOS_CMP.filter(([k]) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
      .map(([k, l]) => `${l}: ${fmtCampo(k, a[k])} → ${fmtCampo(k, b[k])}`);
    if (cambios.length) out.push({ tipo: 'Modificado', b, nodos: p.nodos, cambios });
  }
  for (const [id, a] of antes) if (!ahora.has(id)) out.push({ tipo: 'Eliminado', b: a, nodos: bl.nodos });
  return out;
}
function viewBaselines() {
  const p = prog(); p.baselines ??= [];
  const bl = p.baselines.find(x => x.id === S.blCmp);
  let cmp = '';
  if (bl) {
    const d = comparar(bl, p);
    const color = { 'Añadido': 'bg-emerald-100 text-emerald-800', 'Modificado': 'bg-amber-100 text-amber-800', 'Eliminado': 'bg-red-100 text-red-800' };
    cmp = `<div class="card p-4 mt-5"><div class="flex items-center mb-3"><h2 class="font-semibold">Cambios desde «${esc(bl.nombre)}» hasta hoy</h2>
      <div class="ml-auto text-sm text-slate-500">${['Añadido', 'Modificado', 'Eliminado'].map(t => `${d.filter(x => x.tipo === t).length} ${t.toLowerCase()}s`).join(' · ')}</div></div>
      ${d.length ? `<table class="w-full text-sm"><tbody>${d.map(x => { const n = findNorma(x.b.normaId), r = findReq(n, x.b.reqId);
        return `<tr class="border-t"><td class="py-2 pr-3"><span class="chip ${color[x.tipo]}">${x.tipo}</span></td>
        <td class="py-2 pr-3"><b>${esc(n?.codigo ?? '¿?')}</b> ${esc(r?.ref ?? '')}<div class="text-xs text-slate-500">${esc(rutaNodo(x.nodos, x.b.nodoId))}</div></td>
        <td class="py-2 text-xs text-slate-600">${(x.cambios ?? []).map(esc).join('<br>')}</td></tr>`; }).join('')}</tbody></table>` : '<p class="text-sm text-slate-500">Sin cambios.</p>'}</div>`;
  }
  $('#view').innerHTML = `
  <div class="flex items-center mb-2"><h1 class="text-2xl font-bold">Baselines</h1><button class="btn ml-auto" data-act="congelarBl">Congelar baseline</button></div>
  <p class="text-sm text-slate-500 mb-4">Una baseline es una foto fija de la base de calificación (p. ej. la versión enviada a la autoridad). Luego puedes ver qué ha cambiado desde entonces.</p>
  ${p.baselines.length ? `<div class="grid grid-cols-1 md:grid-cols-3 gap-4">${p.baselines.slice().reverse().map(b => `<div class="card p-4 ${b.id === S.blCmp ? 'ring-2 ring-indigo-500' : ''}">
    <div class="font-semibold">${esc(b.nombre)}</div><div class="text-xs text-slate-500">${fmtFecha(b.fecha)} · ${esc(b.autor || '—')} · ${b.base.length} req.</div>
    ${b.desc ? `<div class="text-sm mt-2">${esc(b.desc)}</div>` : ''}
    <div class="flex gap-3 mt-3"><button class="btn-link" data-act="cmpBl" data-id="${b.id}">Comparar con hoy</button><button class="btn-link" data-act="expBl" data-id="${b.id}">CSV</button><button class="btn-link" data-act="documento" data-id="${b.id}">Documento</button><button class="btn-del ml-auto" data-act="delBl" data-id="${b.id}">Eliminar</button></div></div>`).join('')}</div>`
    : '<div class="card p-8 text-center text-slate-500 text-sm">Aún no hay baselines.</div>'}
  ${cmp}`;
}

// ---------- catálogo ----------
function viewCatalogo() {
  if (!findNorma(S.catSel)) S.catSel = S.catalogo.normas[0]?.id ?? null;
  $('#view').innerHTML = `
  <div class="flex flex-wrap items-center mb-4 gap-2"><h1 class="text-2xl font-bold">Catálogo normativo</h1>
    <div class="ml-auto flex gap-2"><label class="btn-sec cursor-pointer">Importar CSV<input type="file" accept=".csv,.txt" id="csvIn" class="hidden"></label><button class="btn" data-act="addNorma">+ Norma</button></div></div>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
    <div class="lg:col-span-4 card p-3 max-h-72 lg:max-h-none overflow-y-auto"><input class="inp mb-2" id="catQ" placeholder="Buscar…" value="${esc(S.catQ)}"><div class="grid grid-cols-2 gap-1 mb-2"><select class="inp-s" data-catf="dominio" aria-label="Dominio" title="Dominio"><option value="">Dominio: todos</option>${[...new Set(S.catalogo.normas.map(n => n.dominio || 'Sin dominio'))].sort().map(d => [d, d]).map(([v, t]) => `<option value="${esc(v)}" ${S.catF.dominio === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select class="inp-s" data-catf="ambito" aria-label="Ámbito" title="Ámbito"><option value="">Ámbito: todos</option>${AMBITOS.map(([v, t]) => `<option value="${esc(v)}" ${S.catF.ambito === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select class="inp-s" data-catf="verif" aria-label="Edición" title="Edición"><option value="">Edición: todos</option>${[['si', 'Por verificar'], ['no', 'Verificada']].map(([v, t]) => `<option value="${esc(v)}" ${S.catF.verif === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select class="inp-s" data-catf="uso" aria-label="Uso" title="Uso"><option value="">Uso: todos</option>${[['en', 'En uso'], ['sin', 'Sin usar']].map(([v, t]) => `<option value="${esc(v)}" ${S.catF.uso === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div><div id="catBarra"></div><div id="catLista"></div></div>
    <div class="lg:col-span-8 card p-4 md:p-5 overflow-x-auto">${detalleNorma(findNorma(S.catSel))}</div>
  </div>
  <p class="text-xs text-slate-400 mt-3">CSV: norma_codigo;norma_titulo;ref;titulo;resumen — crea la norma si no existe. El catálogo guarda referencias y resúmenes propios, no el texto de las normas.</p>`;
  listaCatalogo();
}
const usosNorma = id => S.programas.reduce((a, x) => a + x.base.filter(b => b.normaId === id).length, 0);
function normasCatalogo() {
  const q = S.catQ.toLowerCase(), f = S.catF;
  return S.catalogo.normas.filter(n => (!q || (n.codigo + ' ' + n.titulo + ' ' + n.dominio).toLowerCase().includes(q))
    && (!f.dominio || (n.dominio || 'Sin dominio') === f.dominio) && (!f.ambito || n.ambito === f.ambito)
    && (!f.verif || !!n.verificar === (f.verif === 'si')) && (!f.uso || (usosNorma(n.id) > 0) === (f.uso === 'en')));
}
function listaCatalogo() {
  const normas = normasCatalogo(), vis = new Set(normas.map(n => n.id));
  [...S.catMarca].forEach(id => { if (!findNorma(id)) S.catMarca.delete(id); });
  const marcadas = [...S.catMarca].filter(id => vis.has(id)).length, todas = normas.length && normas.every(n => S.catMarca.has(n.id));
  $('#catBarra').innerHTML = `<div class="flex items-center gap-2 text-xs text-slate-500 mb-1 px-1"><label class="flex items-center gap-1"><input type="checkbox" data-catmarcatodas ${todas ? 'checked' : ''} aria-label="Marcar todas las visibles"> ${normas.length} norma(s)</label>
    ${S.catMarca.size ? `<span class="ml-auto">${S.catMarca.size} marcada(s)${marcadas < S.catMarca.size ? ` (${S.catMarca.size - marcadas} ocultas por el filtro)` : ''}</span><button class="btn-del" data-act="delMarcadas">Eliminar</button><button class="btn-sec" data-act="desmarcar">Desmarcar</button>` : ''}</div>`;
  const dominios = [...new Set(normas.map(n => n.dominio || 'Sin dominio'))].sort();
  $('#catLista').innerHTML = dominios.map(d => `<div class="text-[11px] uppercase text-slate-400 mt-3 mb-1 px-1">${esc(d)}</div>
    ${normas.filter(n => (n.dominio || 'Sin dominio') === d).map(n => `<div class="tree-row flex items-start gap-2 px-2 py-1.5 text-sm ${n.id === S.catSel ? 'sel' : ''}" data-catsel="${n.id}">
      <input type="checkbox" class="mt-1" data-catmark="${n.id}" ${S.catMarca.has(n.id) ? 'checked' : ''} aria-label="Marcar ${esc(n.codigo)}">
      <div class="min-w-0"><div class="font-medium">${esc(n.codigo)} ${n.verificar ? '<span title="Edición por verificar" style="color:var(--warn)">●</span>' : ''}${usosNorma(n.id) ? '' : ' <span class="text-[10px] text-slate-400">sin usar</span>'}</div><div class="text-xs text-slate-500 truncate">${esc(n.titulo)}</div></div></div>`).join('')}`).join('')
    || '<p class="text-sm text-slate-400 p-2">Sin resultados</p>';
}
function detalleNorma(n) {
  if (!n) return '<p class="text-slate-500">Selecciona una norma.</p>';
  return `<div data-norma="${n.id}">
    <div class="grid grid-cols-6 gap-3">
      <label class="lbl col-span-2">Código<input class="inp" data-nf="codigo" value="${esc(n.codigo)}"></label>
      <label class="lbl col-span-3">Título<input class="inp" data-nf="titulo" value="${esc(n.titulo)}"></label>
      <label class="lbl">Edición<input class="inp" data-nf="edicion" value="${esc(n.edicion)}"></label>
      <label class="lbl col-span-2">Dominio<input class="inp" data-nf="dominio" value="${esc(n.dominio)}" list="dominios"></label>
      <datalist id="dominios">${[...new Set(S.catalogo.normas.map(x => x.dominio).filter(Boolean))].map(d => `<option value="${esc(d)}">`).join('')}</datalist>
      <label class="lbl col-span-2">Ámbito<select class="inp" data-nf="ambito">${AMBITOS.map(([v, l]) => `<option value="${v}" ${n.ambito === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="flex items-center gap-2 text-sm col-span-2 pt-4"><input type="checkbox" data-nf="verificar" ${n.verificar ? 'checked' : ''}> Edición por verificar</label>
      <label class="lbl col-span-6">Enlace a tu copia de la norma<input class="inp" data-nf="url" value="${esc(n.url)}" placeholder="Ruta de red o URL"></label>
    </div>
    <div class="flex items-center mt-5 mb-2"><h3 class="font-semibold">Requisitos (${n.requisitos.length})</h3><button class="btn-sec ml-auto" data-act="addReq">+ Requisito</button></div>
    <table class="w-full text-sm"><thead class="text-xs text-slate-500 text-left"><tr><th class="pb-1 w-28">Ref.</th><th class="pb-1">Título</th><th class="pb-1">Resumen propio</th><th></th></tr></thead><tbody>
    ${n.requisitos.map(r => `<tr data-req="${r.id}"><td class="pr-2 py-0.5"><input class="inp-s w-full" data-rf="ref" value="${esc(r.ref)}"></td><td class="pr-2"><input class="inp-s w-full" data-rf="titulo" value="${esc(r.titulo)}"></td><td class="pr-2"><input class="inp-s w-full" data-rf="resumen" value="${esc(r.resumen)}"></td><td><button class="btn-del" data-act="delReq">✕</button></td></tr>`).join('')}
    </tbody></table>
    <div class="mt-6 text-right"><button class="btn-del" data-act="delNorma">Eliminar norma</button></div></div>`;
}

// ---------- reglas ----------
function viewReglas() {
  const campoSel = (c, i) => `<select class="inp-s" data-cf="campo" data-ci="${i}">${CAMPOS.map(([k, l]) => `<option value="${k}" ${c.campo === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const opSel = (c, i) => `<select class="inp-s" data-cf="op" data-ci="${i}">${opsDe(c.campo).map(o => `<option ${c.op === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  const valIn = (c, i) => {
    const def = CAMPOS.find(x => x[0] === c.campo);
    if (def?.[2] === 'bool') return '';
    if (Array.isArray(def?.[2])) return `<select class="inp-s" data-cf="valor" data-ci="${i}">${def[2].map(v => `<option value="${esc(v)}" ${c.valor === v ? 'selected' : ''}>${esc(AMBITOS.find(a => a[0] === v)?.[1] ?? v)}</option>`).join('')}</select>`;
    return `<input class="inp-s w-36" data-cf="valor" data-ci="${i}" value="${esc(c.valor)}">`;
  };
  $('#view').innerHTML = `
  <div class="flex items-center mb-2"><h1 class="text-2xl font-bold">Reglas de propuesta</h1><button class="btn ml-auto" data-act="addRegla">+ Nueva regla</button></div>
  <p class="text-sm text-slate-500 mb-4">Cada regla se evalúa sobre los atributos de cada nodo. Si se cumplen todas sus condiciones, propone las normas indicadas. Ninguna propuesta entra en la base sin tu aprobación.</p>
  <div class="space-y-3">${S.reglas.reglas.map(r => `<div class="card p-4 ${r.activa ? '' : 'opacity-60'}" data-regla="${r.id}">
    <div class="flex items-center gap-3"><input class="font-semibold flex-1 border-0 border-b border-transparent hover:border-slate-300 focus:border-indigo-500 outline-none" data-rgf="nombre" value="${esc(r.nombre)}">
      <label class="text-sm flex items-center gap-1"><input type="checkbox" data-rgf="activa" ${r.activa ? 'checked' : ''}> Activa</label><button class="btn-del" data-act="delRegla">Eliminar</button></div>
    <div class="mt-3 text-sm flex flex-wrap items-center gap-2"><span class="font-semibold text-indigo-700 w-24">SI</span>
      ${r.condiciones.map((c, i) => `<span class="inline-flex items-center gap-1 bg-slate-50 border rounded-lg px-2 py-1">${campoSel(c, i)}${opSel(c, i)}${valIn(c, i)}<button class="btn-del" data-act="delCond" data-ci="${i}">✕</button></span>${i < r.condiciones.length - 1 ? '<span class="text-slate-400 text-xs">y</span>' : ''}`).join('')}
      <button class="btn-link" data-act="addCond">+ condición</button></div>
    <div class="mt-2 text-sm flex flex-wrap items-center gap-2"><span class="font-semibold text-indigo-700 w-24">PROPONER</span>
      ${r.normas.map((c, i) => `<span class="chip ${normaPorCodigo(c) ? 'bg-indigo-100 text-indigo-800' : 'bg-red-100 text-red-700'}" title="${normaPorCodigo(c) ? '' : 'No existe en el catálogo'}">${esc(c)}<button data-act="delNormaRegla" data-i="${i}">✕</button></span>`).join('')}
      <select class="inp-s" data-act-change="addNormaRegla"><option value="">+ norma…</option>${S.catalogo.normas.filter(n => !r.normas.includes(n.codigo)).map(n => `<option>${esc(n.codigo)}</option>`).join('')}</select></div>
    <div class="mt-2 text-sm flex items-center gap-2"><span class="font-semibold text-indigo-700 w-24">AVISO</span><input class="inp-s flex-1" data-rgf="nota" value="${esc(r.nota)}" placeholder="Opcional: advertencia que acompaña a la propuesta"></div>
  </div>`).join('')}</div>`;
}

// ---------- ajustes ----------
function viewAjustes() {
  const p = prog();
  $('#view').innerHTML = `<h1 class="text-2xl font-bold mb-4">Ajustes</h1>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
    <div class="space-y-5">
      ${Store.motor ? `<div class="card p-5"><h2 class="font-semibold mb-2">Tu usuario</h2><p class="text-sm">${esc(usuario())}</p><p class="text-xs text-slate-500 mt-1">Es tu usuario del proyecto (pantalla inicial › Usuarios y roles). Se usa en bloqueos, baselines y en «modificado por».</p></div>` : ''}<div class="card p-5 ${Store.motor ? 'hidden' : ''}"><h2 class="font-semibold mb-2">Tu nombre</h2><p class="text-xs text-slate-500 mb-2">Se usa en bloqueos, baselines y en «modificado por».</p><input class="inp" id="usuarioIn" value="${esc(usuario())}" placeholder="Nombre y apellido"></div>
      ${panelCopiloto()}
      <div class="card p-5"><h2 class="font-semibold mb-2">Estados del requisito</h2><p class="text-xs text-slate-500 mb-2">Uno por línea, en orden de avance. El último se considera «cerrado».</p>
        <textarea class="inp" rows="6" id="estadosTxt">${esc(S.config.estados.join('\n'))}</textarea><button class="btn mt-2" data-act="saveEstados">Guardar estados</button></div>
      <div class="card p-5"><h2 class="font-semibold mb-2">Copias de seguridad</h2>
        <div class="flex gap-2"><button class="btn-sec" data-act="exportAll">Exportar todo (JSON)</button><label class="btn-sec cursor-pointer">Restaurar copia<input type="file" accept=".json" id="restoreIn" class="hidden"></label></div>
        ${p ? `<div class="border-t mt-4 pt-4"><button class="btn-danger" data-act="delProg">Eliminar programa «${esc(p.nombre)}»</button></div>` : ''}</div>
    </div>
    <div class="card p-5"><h2 class="font-semibold mb-2">Métodos de cumplimiento</h2><p class="text-xs text-slate-500 mb-3">Numeración EASA editable; usa «Matiz» para vuestro uso interno.</p>
      <table class="w-full text-sm"><thead class="text-xs text-slate-500 text-left"><tr><th class="pb-1 w-20">Código</th><th class="pb-1">Nombre</th><th class="pb-1">Matiz</th><th></th></tr></thead><tbody>
      ${S.config.mocs.map((m, i) => `<tr data-moci="${i}"><td class="pr-2 py-0.5"><input class="inp-s w-full" data-mf="codigo" value="${esc(m.codigo)}"></td><td class="pr-2"><input class="inp-s w-full" data-mf="nombre" value="${esc(m.nombre)}"></td><td class="pr-2"><input class="inp-s w-full" data-mf="nota" value="${esc(m.nota)}"></td><td><button class="btn-del" data-act="delMoc">✕</button></td></tr>`).join('')}
      </tbody></table><button class="btn-sec mt-2" data-act="addMoc">+ Método</button></div>
  </div>`;
}

function panelCopiloto() {
  const c = copilotoCfg(), local = !!urlLocal(c.url), modelos = [...new Set([...(S.modelosIA || []), ...MODELOS_IA, c.modelo].filter(Boolean))];
  return `<div class="card p-5"><div class="flex items-center mb-2"><h2 class="font-semibold">Copiloto IA local</h2>
    <label class="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" data-cop="activo" ${c.activo ? 'checked' : ''}> Activado</label></div>
    <p class="text-xs text-slate-500 mb-3">Redacta borradores de justificación y revisa bases con un <b>modelo de IA que se ejecuta en este equipo</b> (p. ej. Qwen 3 o Gemma 3 con Ollama o LM Studio). Los datos del requisito y del nodo no salen del equipo: Vértice no permite conectar con servidores de fuera.</p>
    <div class="grid grid-cols-2 gap-3 ${c.activo ? '' : 'opacity-50'}">
      <label class="lbl">Servidor<select class="inp" data-cop="servidor">${SERVIDORES_IA.map(([v, l]) => `<option value="${v}" ${c.servidor === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="lbl">Dirección<input class="inp" data-cop="url" value="${esc(c.url)}" placeholder="http://localhost:11434"></label>
      <label class="lbl col-span-2">Modelo<span class="flex gap-2 mt-0.5"><select class="inp" data-cop="modelo" style="margin-top:0">${modelos.map(m => `<option ${m === c.modelo ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
        <button class="btn-sec" data-act="detectarModelos" title="Pregunta al servidor qué modelos tiene instalados">Detectar modelos</button></span></label>
    </div>
    ${local ? '' : `<p class="text-xs mt-2" style="color:var(--fail)">${esc(ERROR_LOCAL)}</p>`}
    <div class="flex gap-2 mt-3"><button class="btn-sec" data-act="probarCopiloto">Probar conexión</button></div>
    <details class="text-xs text-slate-500 mt-3"><summary class="cursor-pointer">Cómo instalar un modelo local</summary>
      <ol class="list-decimal ml-5 mt-2 space-y-1">
        <li>Instala <b>Ollama</b> (ollama.com) y descarga un modelo: <span class="font-mono">ollama pull qwen3:8b</span> o <span class="font-mono">ollama pull gemma3:12b</span>.</li>
        <li>En la app de escritorio, permite peticiones de Vértice: variable de entorno <span class="font-mono">OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost</span> y reinicia Ollama.</li>
        <li>Con LM Studio: activa el servidor local (puerto 1234) y la opción CORS.</li>
        <li>Pulsa «Detectar modelos», elige uno y «Probar conexión».</li></ol></details></div>`;
}

// ======================= acciones =======================
function irA(nodoId, itemId) { S.view = 'producto'; S.nodoId = nodoId; S.nodoTab = 'base'; S.openItem = itemId ?? null; render(); }

async function asegurarUsuario() {
  if (usuario()) return true;
  const n = await pedirTexto('¿Cómo te llamas?', 'Tu nombre aparecerá en bloqueos y baselines');
  if (n) LS.set('qualify:usuario', n);
  return !!n;
}

const ACCIONES = {
  async cargarEjemplo() {
    if (!usuario()) LS.set('qualify:usuario', 'Usuario de prueba');
    const p = nuevoPrograma({ nombre: 'UAS táctico (ejemplo)', ambito: 'mil', mtow: '180', configuracion: 'Ala fija' });
    const rama = nom => p.nodos.find(n => n.tipo === 'rama' && n.nombre === nom).id;
    const add = (parent, nombre, tipo, attrs) => { const n = nuevoNodo(parent, nombre, tipo, attrs); p.nodos.push(n); return n.id; };
    const avio = add(rama('Segmento aire'), 'Aviónica', 'subsistema');
    add(avio, 'Autopiloto', 'equipo', { sw: true, hw: true, dal: 'C', entorno: 'Bahía de aviónica no presurizada' });
    add(avio, 'Unidad de navegación INS/GNSS', 'equipo', { sw: true, dal: 'C' });
    const prop = add(rama('Segmento aire'), 'Propulsión', 'subsistema');
    add(prop, 'Motor y ECU', 'equipo', { sw: true, dal: 'D' });
    add(rama('Segmento tierra'), 'Estación de control (GCS)', 'equipo', { sw: true, entorno: 'Shelter climatizado' });
    add(rama('Enlaces'), 'Datalink C2 en línea de vista', 'equipo', { hw: true });
    for (const pr of proponer(p, p.nodos)) {
      const motivo = 'Regla: ' + pr.motivos.map(m => m.nombre).join(', '), nota = pr.motivos.map(m => m.nota).filter(Boolean).join(' ');
      if (pr.completa) p.base.push(nuevoItem(pr.nodo.id, pr.norma.id, null, motivo, nota));
      else pr.reqs.forEach(r => p.base.push(nuevoItem(pr.nodo.id, pr.norma.id, r.id, motivo, nota)));
    }
    const moc = { 'Entorno y EMC': ['MC4', 'MC9'], 'Software': ['MC1', 'MC7'], 'Hardware': ['MC1', 'MC4'], 'Plataforma': ['MC2', 'MC6'], 'Desarrollo y seguridad': ['MC1', 'MC3'], 'Ciberseguridad': ['MC3', 'MC7'], 'Enlaces': ['MC4', 'MC6'] };
    const est = S.config.estados;
    p.base.forEach((b, i) => {
      const n = findNorma(b.normaId), r = findReq(n, b.reqId);
      if (i % 7 !== 6) b.mocs = moc[n.dominio] ?? ['MC2'];
      b.estado = est[Math.min(est.length - 1, Math.floor((i * 37 % 100) / (100 / est.length)))];
      if (n.codigo === 'STANAG 4671') { b.aplicabilidad = 'tailoring'; b.justificacion = 'Sistema de 180 kg: se aplican los subpartes de estructura, sistemas y enlace C2; los requisitos dimensionados para plataformas de mayor peso se sustituyen por criterios acordados con la autoridad (ver anexo de tailoring).'; }
      if (r && /Engelamiento|Inmersión|Efectos directos del rayo/.test(r.titulo)) { b.aplicabilidad = 'no_aplica'; b.estado = est[1]; if (!/Rayo/.test(r.titulo)) b.justificacion = 'El perfil operativo excluye esta condición ambiental.'; }
    });
    p.baselines.push({ id: uid(), nombre: 'BL-01', desc: 'Primera propuesta enviada para acuerdo (ejemplo)', fecha: new Date(Date.now() - 864e5 * 14).toISOString(), autor: usuario(), nodos: clone(p.nodos), base: clone(p.base.slice(0, -6)) });
    S.programas.push(p); S.progId = p.id; S.view = 'resumen';
    await tomarBloqueo(); await saveProg(p); render(); toast('Programa de ejemplo cargado');
  },
  copJust(t) { if (!copilotoCfg().activo) return irAjustesCopiloto(); return copilotoJustificar(prog(), itemDe(t)); },
  copRevisar() { if (!copilotoCfg().activo) return irAjustesCopiloto(); const p = prog(); return copilotoRevisar(p, nodo(p, S.nodoId)); },
  documento(t) { return dialogoDocumento(prog(), t.dataset.id ?? ''); },
  async detectarModelos() {
    try { const ms = await conEspera('Preguntando al servidor de IA…', () => modelosIA()); S.modelosIA = ms;
      if (ms.length) { const c = copilotoCfg(); if (!ms.includes(c.modelo)) { c.modelo = ms[0]; guardarCopilotoCfg(c); } toast(`${ms.length} modelo${ms.length > 1 ? 's' : ''} en el servidor`); } else toast('El servidor no tiene modelos instalados', 'warn');
      render(); } catch (e) { toast(e.message, 'err'); }
  },
  async probarCopiloto() {
    try { const r = await conEspera('Probando conexión…', () => llamarCopiloto('Responde solo: OK', { maxTokens: 60 })); toast(`Copiloto conectado (${copilotoCfg().modelo}): ${r.trim().slice(0, 40) || 'sin texto'}`); }
    catch (e) { toast(e.message, 'err'); }
  },
  async abrirCarpeta() {
    if (!await asegurarUsuario()) return;
    try { await soltarBloqueo(); await Store.pickFolder(); S.progId = null; await loadAll(); toast('Carpeta abierta'); }
    catch (e) { if (e.name !== 'AbortError') toast(e.message, 'err'); }
  },
  async nuevoProg() {
    if (!await asegurarUsuario()) return;
    const fd = await modal({
      title: 'Nuevo programa', ok: 'Crear',
      body: `<label class="lbl">Nombre<input class="inp" name="nombre" required placeholder="p. ej. UAS táctico X"></label>
      <label class="lbl">Ámbito<select class="inp" name="ambito">${AMBITOS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
      <div class="grid grid-cols-2 gap-3"><label class="lbl">MTOW (kg)<input class="inp" name="mtow" type="number" min="0" placeholder="p. ej. 180"></label>
      <label class="lbl">Configuración<select class="inp" name="configuracion"><option>Ala fija</option><option>Ala rotatoria</option><option>VTOL / híbrido</option><option>Otra</option></select></label></div>
      <label class="flex items-center gap-2"><input type="checkbox" name="proponer" checked> Proponer ya la base de nivel sistema</label>`,
    });
    if (!fd) return;
    await soltarBloqueo();
    const np = nuevoPrograma(Object.fromEntries(fd));
    S.programas.push(np); S.progId = np.id; S.nodoId = np.nodos[0].id; S.view = 'producto'; S.nodoTab = 'base';
    await tomarBloqueo(); await saveProg(np); render();
    if (fd.get('proponer')) await dialogoPropuesta(np, [np.nodos[0]]);
  },
  async forzarBloqueo() { if (await confirmar('Tomar el control', `${esc(S.lockBy.usuario)} podría perder cambios no guardados. ¿Continuar?`, 'Tomar el control')) { await tomarBloqueo(true); render(); } },
  async addHijo(t) {
    const tipo = t.dataset.tipo, p = prog();
    const nombre = await pedirTexto(`Nuevo ${tipo}`, 'Nombre'); if (!nombre) return;
    const n = nuevoNodo(S.nodoId, nombre, tipo); p.nodos.push(n);
    S.nodoId = n.id; S.nodoTab = 'attrs'; await saveProg(); render();
  },
  async renNodo() { const p = prog(), n = nodo(p, S.nodoId); const v = await pedirTexto('Renombrar', 'Nombre', n.nombre); if (!v) return; n.nombre = v; if (n.tipo === 'sistema') p.nombre = v; await saveProg(); render(); },
  async moverNodo() {
    const p = prog(), n = nodo(p, S.nodoId), ops = p.nodos.filter(d => destinoValido(p, n.id, d.id));
    if (!ops.length) return toast('No hay otro sitio al que moverlo', 'warn');
    const r = await modal({ title: `Mover «${n.nombre}»`, ok: 'Mover', body: `<label class="lbl">Nuevo sitio<select name="d" class="inp">${ops.map(d => `<option value="${d.id}">${esc(rutaNodo(p.nodos, d.id))}</option>`).join('')}</select></label><p class="text-xs text-slate-500">Se mueve con sus elementos y sus requisitos; las trazas con otros módulos se conservan.</p>` });
    if (r) await moverNodo(p, n.id, r.get('d'));
  },
  async delNodo() {
    const p = prog(), ids = new Set(descendientes(p, S.nodoId)), nb = p.base.filter(b => ids.has(b.nodoId)).length;
    if (!await confirmar('Eliminar nodo', `Se eliminarán el nodo, ${ids.size - 1} nodos hijos y ${nb} requisitos asignados.`)) return;
    const padre = nodo(p, S.nodoId).parentId;
    const fuera = [...[...ids].map(id => `cal:${p.id}/el/${id}`), ...p.base.filter(b => ids.has(b.nodoId)).map(b => `cal:${p.id}/${b.id}`)];
    p.nodos = p.nodos.filter(n => !ids.has(n.id)); p.base = p.base.filter(b => !ids.has(b.nodoId)); S.nodoId = padre;
    await saveProg(); if (window.verticeRetirarTrazas) await window.verticeRetirarTrazas(fuera, 'Elemento eliminado en Calificación'); render();
  },
  nodoTab(t) { S.nodoTab = t.dataset.t; render(); },
  desdePBS() { if (window.verticeDesdePBS) window.verticeDesdePBS(); },
  proponerNodo() { const p = prog(); return dialogoPropuesta(p, [nodo(p, S.nodoId)]); },
  proponerRama() { const p = prog(); return dialogoPropuesta(p, descendientes(p, S.nodoId).map(id => nodo(p, id))); },
  proponerTodo() { const p = prog(); return dialogoPropuesta(p, p.nodos); },
  addManual() { const p = prog(); return dialogoManual(p, nodo(p, S.nodoId)); },
  toggleItem(t) { const id = t.closest('[data-itemid]').dataset.itemid; S.openItem = S.openItem === id ? null : id; render(); },
  async setAplic(t) { const b = itemDe(t); b.aplicabilidad = t.dataset.v; await saveProg(); render(); },
  async toggleMoc(t) { const b = itemDe(t), m = t.dataset.moc; b.mocs = b.mocs.includes(m) ? b.mocs.filter(x => x !== m) : [...b.mocs, m]; await saveProg(); render(); },
  async delItem(t) { const p = prog(), b = itemDe(t); if (!await confirmar('Quitar requisito', 'Se quitará de la base de este nodo.', 'Quitar')) return; p.base = p.base.filter(x => x.id !== b.id); await saveProg(); if (window.verticeRetirarTrazas) await window.verticeRetirarTrazas([`cal:${p.id}/${b.id}`], 'Requisito quitado de la base'); render(); },
  exportMatriz() { const p = prog(); download(`matriz_${p.nombre}.csv`, toCsv(CAB_MATRIZ, filasMatriz(p.nodos, itemsFiltrados(p))), 'text/csv;charset=utf-8'); },
  async congelarBl() {
    const p = prog();
    const fd = await modal({ title: 'Congelar baseline', ok: 'Congelar', body: `<label class="lbl">Nombre<input class="inp" name="nombre" required value="BL-${String((p.baselines?.length ?? 0) + 1).padStart(2, '0')}"></label><label class="lbl">Descripción<textarea class="inp" name="desc" rows="2" placeholder="p. ej. Enviada a la autoridad para acuerdo"></textarea></label>` });
    if (!fd) return;
    (p.baselines ??= []).push({ id: uid(), nombre: fd.get('nombre'), desc: fd.get('desc'), fecha: new Date().toISOString(), autor: usuario(), nodos: clone(p.nodos), base: clone(p.base) });
    if (await saveProg()) toast('Baseline congelada'); S.view = 'baselines'; render();
  },
  cmpBl(t) { S.blCmp = S.blCmp === t.dataset.id ? null : t.dataset.id; render(); },
  expBl(t) { const bl = prog().baselines.find(b => b.id === t.dataset.id); download(`${prog().nombre}_${bl.nombre}.csv`, toCsv(CAB_MATRIZ, filasMatriz(bl.nodos, bl.base)), 'text/csv;charset=utf-8'); },
  async delBl(t) { const p = prog(); if (!await confirmar('Eliminar baseline', 'La foto congelada se perderá.')) return; p.baselines = p.baselines.filter(b => b.id !== t.dataset.id); if (S.blCmp === t.dataset.id) S.blCmp = null; await saveProg(); render(); },
  async addNorma() { const c = await pedirTexto('Nueva norma', 'Código (p. ej. MIL-STD-704F)'); if (!c) return; const n = norma(c, '', '', 'ambos', ''); S.catalogo.normas.push(n); S.catSel = n.id; await saveCatalogo(); render(); },
  async delNorma() {
    const id = S.catSel, usos = S.programas.reduce((a, x) => a + x.base.filter(b => b.normaId === id).length, 0);
    if (usos) return toast(`No se puede eliminar: se usa en ${usos} requisitos de bases`, 'warn');
    if (!await confirmar('Eliminar norma', 'Se eliminará del catálogo.')) return;
    S.catalogo.normas = S.catalogo.normas.filter(n => n.id !== id); S.catSel = null; await saveCatalogo(); render();
  },
  desmarcar() { S.catMarca.clear(); listaCatalogo(); },
  conHijos() { S.conHijos = !S.conHijos; render(); },
  /* Eliminar varias normas: las que están en uso en alguna base se eliminan también de esos programas (con sus trazas) solo si se confirma. */
  async delMarcadas() {
    const ids = [...S.catMarca].filter(id => findNorma(id)); if (!ids.length) return;
    const usadas = ids.filter(id => usosNorma(id)), nUsos = usadas.reduce((a, id) => a + usosNorma(id), 0);
    let quitarDeBases = false;
    if (usadas.length) {
      const libres = ids.length - usadas.length;
      const r = await modal({ title: `Eliminar ${ids.length} norma(s)`, ok: 'Eliminar', danger: true,
        body: `<p>${usadas.length} de ellas se usan en ${nUsos} requisito(s) de las bases de calificación: ${esc(usadas.map(id => findNorma(id).codigo).join(', '))}.</p>
          ${libres ? `<label class="flex gap-2 mt-2"><input type="radio" name="modo" value="libres" checked> Eliminar solo las ${libres} que no se usan</label>` : ''}
          <label class="flex gap-2 mt-1"><input type="radio" name="modo" value="todas" ${libres ? '' : 'checked'}> Eliminar las ${ids.length} y quitar esos requisitos de las bases (con sus trazas)</label>` });
      if (!r) return; quitarDeBases = r.get('modo') === 'todas';
    } else if (!await confirmar(`Eliminar ${ids.length} norma(s)`, esc(ids.map(id => findNorma(id).codigo).join(', ')))) return;
    const fuera = quitarDeBases ? ids : ids.filter(id => !usosNorma(id)), set = new Set(fuera), refs = [];
    if (quitarDeBases) for (const p of S.programas) { const q = p.base.filter(b => set.has(b.normaId)); if (!q.length) continue; q.forEach(b => refs.push(`cal:${p.id}/${b.id}`)); p.base = p.base.filter(b => !set.has(b.normaId)); await saveProg(p); }
    S.catalogo.normas = S.catalogo.normas.filter(n => !set.has(n.id)); fuera.forEach(id => S.catMarca.delete(id)); if (set.has(S.catSel)) S.catSel = null;
    await saveCatalogo(); if (refs.length && window.verticeRetirarTrazas) await window.verticeRetirarTrazas(refs, 'Norma eliminada del catálogo');
    toast(`${fuera.length} norma(s) eliminada(s)${refs.length ? ` y ${refs.length} requisito(s) quitados de las bases` : ''}`); render();
  },
  async addReq() { findNorma(S.catSel).requisitos.push(req('', '')); await saveCatalogo(); render(); },
  async delReq(t) {
    const n = findNorma(S.catSel), rid = t.closest('[data-req]').dataset.req;
    const usos = S.programas.reduce((a, x) => a + x.base.filter(b => b.reqId === rid).length, 0);
    if (usos) return toast(`No se puede eliminar: se usa en ${usos} bases`, 'warn');
    n.requisitos = n.requisitos.filter(r => r.id !== rid); await saveCatalogo(); render();
  },
  async addRegla() { S.reglas.reglas.unshift(regla('Nueva regla', [['tipo', 'es', 'equipo']], [])); await saveReglas(); render(); },
  async delRegla(t) { if (!await confirmar('Eliminar regla', 'La regla dejará de proponer normas.')) return; S.reglas.reglas = S.reglas.reglas.filter(r => r.id !== reglaDe(t).id); await saveReglas(); render(); },
  async addCond(t) { reglaDe(t).condiciones.push({ campo: 'tipo', op: 'es', valor: 'equipo' }); await saveReglas(); render(); },
  async delCond(t) { reglaDe(t).condiciones.splice(+t.dataset.ci, 1); await saveReglas(); render(); },
  async delNormaRegla(t) { reglaDe(t).normas.splice(+t.dataset.i, 1); await saveReglas(); render(); },
  async saveEstados() { const l = $('#estadosTxt').value.split('\n').map(s => s.trim()).filter(Boolean); if (!l.length) return; S.config.estados = l; if (await saveConfig()) toast('Estados guardados'); },
  async addMoc() { S.config.mocs.push({ codigo: 'MC' + S.config.mocs.length, nombre: '', nota: '' }); await saveConfig(); render(); },
  async delMoc(t) { S.config.mocs.splice(+t.closest('[data-moci]').dataset.moci, 1); await saveConfig(); render(); },
  exportAll() { download('qualify_copia.json', JSON.stringify({ catalogo: S.catalogo, config: S.config, reglas: S.reglas, programas: S.programas }, null, 2), 'application/json'); },
  async delProg() {
    const p = prog();
    if (!await confirmar('Eliminar programa', `Se borrará «${esc(p.nombre)}» con su base y baselines, y se retirarán sus trazas con los demás módulos. No se puede deshacer.`)) return;
    await soltarBloqueo();
    try { await Store.remove(`programas/${p.id}.json`); } catch (e) { return toast('No se pudo borrar: ' + e.message, 'err'); }
    delete GUARDADO[`programas/${p.id}.json`]; window.calDeshacer?.vaciar();
    const n = window.verticeRetirarTrazas ? await window.verticeRetirarTrazas([`cal:${p.id}/`], `Programa «${p.nombre}» eliminado`) : 0;
    if (n) toast(`Se han retirado ${n} traza${n > 1 ? 's' : ''} del programa`);
    S.programas = S.programas.filter(x => x.id !== p.id); S.progId = S.programas[0]?.id ?? null; await tomarBloqueo(); S.view = 'resumen'; render();
  },
};
async function irAjustesCopiloto() {
  if (await modal({ title: 'Copiloto desactivado', body: '<p>Para usar el copiloto, actívalo y configura el proveedor en Ajustes.</p>', ok: 'Ir a Ajustes' })) { S.view = 'ajustes'; render(); }
}
const itemDe = t => prog().base.find(b => b.id === t.closest('[data-itemid]').dataset.itemid);
const reglaDe = t => S.reglas.reglas.find(r => r.id === t.closest('[data-regla]').dataset.regla);

// ======================= eventos =======================
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-act],[data-view],[data-nodo],[data-goto],[data-catsel]');
  if (!t || t.closest('form')) return;   // los modales gestionan sus propios clics
  if (t.dataset.view) { S.view = t.dataset.view; return render(); }
  if (t.dataset.nodo) { S.nodoId = t.dataset.nodo; S.openItem = null; return render(); }
  if (t.dataset.goto) return irA(t.dataset.goto, t.dataset.item);
  if (t.dataset.catsel) { if (e.target.matches('[data-catmark]')) return; S.catSel = t.dataset.catsel; return render(); }
  const fn = ACCIONES[t.dataset.act];
  if (fn) { e.preventDefault(); await fn(t); }
});

// Arrastrar y soltar en el árbol de producto
let arrastrando = null;
document.addEventListener('dragstart', e => { const r = e.target.closest?.('.tree-row[draggable="true"]'); if (!r) return; arrastrando = r.dataset.nodo; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', arrastrando); });
const posDrop = (e, r) => { const b = r.getBoundingClientRect(), y = (e.clientY - b.top) / b.height; return y < .3 ? 'antes' : y > .7 ? 'despues' : 'dentro'; };
const quitarDrop = () => document.querySelectorAll('.tree-row.drop,.tree-row.drop-antes,.tree-row.drop-despues').forEach(x => x.classList.remove('drop', 'drop-antes', 'drop-despues'));
document.addEventListener('dragover', e => { const r = e.target.closest?.('.tree-row'); if (!r || !arrastrando) return; const pos = posDrop(e, r); quitarDrop(); if (!destinoEn(prog(), arrastrando, r.dataset.nodo, pos)) return; e.preventDefault(); r.classList.add(pos === 'dentro' ? 'drop' : 'drop-' + pos); });
document.addEventListener('dragleave', e => { e.target.closest?.('.tree-row')?.classList.remove('drop', 'drop-antes', 'drop-despues'); });
document.addEventListener('drop', async e => { const r = e.target.closest?.('.tree-row'); if (!r || !arrastrando) return; e.preventDefault(); const pos = posDrop(e, r); quitarDrop(); const id = arrastrando; arrastrando = null; await moverNodo(prog(), id, r.dataset.nodo, pos); });
document.addEventListener('dragend', () => { arrastrando = null; quitarDrop(); });

document.addEventListener('input', e => {
  if (e.target.id === 'catQ') { S.catQ = e.target.value; listaCatalogo(); }
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.closest('form')) return;
  const p = prog();
  if (t.id === 'selProg') return cambiarPrograma(t.value);
  if (t.id === 'usuarioIn') { LS.set('qualify:usuario', t.value.trim()); toast('Nombre guardado'); return render(); }
  if (t.dataset.filtro !== undefined) { S.filtro[t.dataset.filtro] = t.value; return render(); }
  if (t.dataset.catf !== undefined) { S.catF[t.dataset.catf] = t.value; return listaCatalogo(); }
  if (t.dataset.catmark) { if (t.checked) S.catMarca.add(t.dataset.catmark); else S.catMarca.delete(t.dataset.catmark); return listaCatalogo(); }
  if (t.dataset.catmarcatodas !== undefined) { normasCatalogo().forEach(n => t.checked ? S.catMarca.add(n.id) : S.catMarca.delete(n.id)); return listaCatalogo(); }
  if (t.id === 'csvIn' && t.files[0]) return importarCsv(t.files[0]);
  if (t.id === 'restoreIn' && t.files[0]) return restaurar(t.files[0]);
  if (t.dataset.cop) {
    const c = copilotoCfg(), k = t.dataset.cop;
    c[k] = t.type === 'checkbox' ? t.checked : t.value.trim();
    if (k === 'servidor') { c.url = (SERVIDORES_IA.find(x => x[0] === c.servidor) || SERVIDORES_IA[0])[2]; S.modelosIA = null; }
    if (k === 'url') S.modelosIA = null;
    guardarCopilotoCfg(c); return render();
  }
  if (t.dataset.attr) {
    const n = nodo(p, S.nodoId);
    n.attrs[t.dataset.attr] = t.type === 'checkbox' ? t.checked : t.value.trim();
    await saveProg(); return render();
  }
  if (t.dataset.if) { itemDe(t)[t.dataset.if] = t.value; await saveProg(); return render(); }
  if (t.dataset.nf || t.dataset.rf) {
    const n = findNorma(t.closest('[data-norma]').dataset.norma);
    if (t.dataset.nf) {
      const viejo = n.codigo;
      n[t.dataset.nf] = t.type === 'checkbox' ? t.checked : t.value;
      if (t.dataset.nf === 'codigo' && viejo !== n.codigo) {   // mantener las reglas apuntando a la norma renombrada
        S.reglas.reglas.forEach(r => r.normas = r.normas.map(c => c === viejo ? n.codigo : c)); await saveReglas();
      }
    } else findReq(n, t.closest('[data-req]').dataset.req)[t.dataset.rf] = t.value;
    await saveCatalogo(); if (t.dataset.nf) listaCatalogo(); return;
  }
  if (t.dataset.rgf) { const r = reglaDe(t); r[t.dataset.rgf] = t.type === 'checkbox' ? t.checked : t.value; await saveReglas(); return render(); }
  if (t.dataset.cf) {
    const c = reglaDe(t).condiciones[+t.dataset.ci];
    c[t.dataset.cf] = t.value;
    if (t.dataset.cf === 'campo') { c.op = opsDe(c.campo)[0]; const def = CAMPOS.find(x => x[0] === c.campo); c.valor = Array.isArray(def?.[2]) ? def[2][0] : ''; }
    await saveReglas(); return render();
  }
  if (t.dataset.actChange === 'addNormaRegla' && t.value) { reglaDe(t).normas.push(t.value); await saveReglas(); return render(); }
  if (t.dataset.mf) {
    const m = S.config.mocs[+t.closest('[data-moci]').dataset.moci];
    if (t.dataset.mf === 'codigo' && m.codigo !== t.value) {   // propagar el cambio de código a todas las bases
      const viejo = m.codigo; m.codigo = t.value;
      for (const x of S.programas) {
        let cambia = false;
        x.base.forEach(b => { if (b.mocs.includes(viejo)) { b.mocs = b.mocs.map(c => c === viejo ? m.codigo : c); cambia = true; } });
        if (cambia && !(S.readonly && x.id === S.progId)) await persist(`programas/${x.id}.json`, x);
      }
    } else m[t.dataset.mf] = t.value;
    await saveConfig();
  }
});

async function importarCsv(file) {
  const rows = parseCsv(await file.text());
  if (rows[0] && /norma/i.test(rows[0][0])) rows.shift();
  let n = 0;
  for (const [codigo, ntit, ref, tit, res] of rows) {
    if (!codigo?.trim()) continue;
    let nm = normaPorCodigo(codigo);
    if (!nm) { nm = norma(codigo.trim(), ntit ?? '', '', 'ambos', ''); S.catalogo.normas.push(nm); }
    if (ref?.trim() || tit?.trim()) { nm.requisitos.push({ id: uid(), ref: ref ?? '', titulo: tit ?? '', resumen: res ?? '' }); n++; }
  }
  if (await saveCatalogo()) toast(`Importados ${n} requisitos`);
  render();
}
async function restaurar(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { return toast('El fichero no es una copia válida', 'err'); }
  if (!d.catalogo || !d.programas) return toast('El fichero no es una copia de Qualify', 'err');
  if (!await confirmar('Restaurar copia', 'Se sobrescribirán catálogo, reglas, ajustes y los programas incluidos en la copia.', 'Restaurar')) return;
  await Store.write('catalogo.json', d.catalogo, { force: true });
  await Store.write('config.json', d.config ?? seedConfig(), { force: true });
  await Store.write('reglas.json', d.reglas ?? seedReglas(), { force: true });
  for (const p of d.programas) await Store.write(`programas/${p.id}.json`, p, { force: true });
  toast('Copia restaurada'); await loadAll();
}

// ======================= arranque =======================
Store.init().then(loadAll).then(async () => { if (window.verticeDemo) await window.verticeDemo(); if (window.verticeIr) window.verticeIr(); });
