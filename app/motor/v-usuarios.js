/* Usuarios y roles del proyecto: una sola lista de personas con sus roles en cada módulo (de su manifiesto).
   Superusuario: todo. Cada módulo tiene los mismos cuatro roles (Administrador, Responsable, Técnico, Revisor); su
   Administrador asigna los roles y las funciones de ese módulo (V&V: funciones de ensayo).
   Los demás lo ven en solo lectura. */
import * as PR from './proyecto.js';
import * as MOD from './modulos.js';
import { volverSeguro } from './util.js';

const $ = s => document.querySelector(s);
/* Se monta en un contenedor: la página «Usuarios y roles» (completa) o el bloque del proyecto de la pantalla inicial (compacto). */
let RAIZ = null, COMPACTO = false, AL_CAMBIAR = null;
const PAGINA = !!document.getElementById('volver');
const $m = s => RAIZ.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = ts => { try { return new Date(ts).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }); } catch { return ts || ''; } };
function toast(m, tipo) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.hidden = true; document.body.appendChild(t); } t.textContent = m; t.className = tipo || ''; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4500); }
const X = { io: null, ident: null, P: '', R: null, ver: null, semilla: null, resumenes: {}, q: '', bajas: false, fm: '', fe: '', abierto: null };
const MODS = () => MOD.modulos(), clave = m => m.registro?.clave || m.id, claveF = m => m.registro?.claveFunciones || null, claveT = m => m.registro?.texto?.clave || null;
const leerJSON = async r => { try { const l = await X.io.leer(r); return l ? JSON.parse(l.texto) : null; } catch { return null; } };

const volver = PAGINA ? new URLSearchParams(location.search).get('volver') : null;
if (volverSeguro(volver)) $('#volver').href = volver;

async function cargar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo());
  X.ident = await PR.identidad(X.io);
  X.P = await PR.carpetaProyecto(X.io);
  if (!X.P) { RAIZ.innerHTML = '<div class="note warn">Todavía no hay carpeta de proyecto: ábrela o créala en la pantalla inicial.</div>'; return; }
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  await recargar();
}
async function recargar() {
  const rev0 = X.R?.revision; try { X.ficha = await PR.leerFicha(X.io, X.P); } catch { X.ficha = null; }
  try { X.R = await PR.leerRegistro(X.io, X.P); X.ver = X.R ? X.R.integridad || { ok: true, problemas: [], roto: null } : null; } catch (e) { RAIZ.innerHTML = `<div class="note err">No se puede leer la carpeta del proyecto: ${esc(e.message)}</div>`; return; }
  /* Usuarios que ya tenía un módulo antes del registro común (gancho semillaRegistro) y resúmenes públicos (para adoptar roles). */
  X.semilla = null; for (const [id, x] of Object.entries(await MOD.llamar('semillaRegistro', X.io, X.P).catch(() => ({})))) if (x?.usuarios && !X.semilla) X.semilla = { modulo: id, ...x };
  X.resumenes = {}; for (const m of MODS()) if (m.resumen) X.resumenes[m.id] = await leerJSON(X.P + '/' + m.resumen);
  if (AL_CAMBIAR && X.R?.revision !== rev0) { try { AL_CAMBIAR(X.R); } catch (e) { console.error(e); } }
  render();
}
const yo = () => X.ident.cuenta;
const permisos = () => ({ sup: PR.esSuper(X.R, yo()), alta: PR.puedeGestionar(X.R, yo(), 'alta'), g: Object.fromEntries(MODS().map(m => [m.id, PR.puedeGestionar(X.R, yo(), m.id)])) });
const gestionaAlgo = p => p.sup || Object.values(p.g).some(Boolean);

function sesion() {
  const u = PR.usuarioDe(X.R, yo()), roles = u ? PR.resumenRoles(X.R, u) : [];
  const sel = !PR.ESCRITORIO ? `<select class="inp" id="quien" aria-label="Usuario de demostración">${PR.DEMO_USUARIOS.map(d => `<option value="${esc(d.cuenta)}" ${d.cuenta === yo() ? 'selected' : ''}>${esc(d.nombre)} · ${esc(d.nota)}</option>`).join('')}</select>` : `<b>${esc(u?.nombre || yo())}</b>`;
  $('#sesion').innerHTML = `<span class="quien">${PR.ESCRITORIO ? '' : 'Usuario de demostración '}${sel}<span class="muted small">${esc(roles.join(', ') || 'solo lectura')}</span></span>`;
  const q = $('#quien'); if (q) q.onchange = () => { PR.fijarIdentidadDemo(q.value); location.reload(); };
}

/* Estado de una persona en un módulo: 'su' (superusuario), 'rol', 'lec' (solo lectura) o 'no' (sin acceso). */
const rolesDe = (u, m) => u.super ? [] : (PR.rolesEn(X.R, u.cuenta, m.id).length ? PR.rolesEn(X.R, u.cuenta, m.id) : (u[clave(m)] || []));
const estadoEn = (u, m) => u.super ? 'su' : rolesDe(u, m).length ? 'rol' : u.acceso && m.acceso !== 'rol' && (u.lectura || []).includes(m.id) ? 'lec' : 'no';
const TXT_ESTADO = { su: 'todos los roles (superusuario)', rol: '', lec: 'solo lectura', no: 'sin acceso' };
const resumenEn = (u, m) => { const e = estadoEn(u, m), fs = PR.funcionesDe(X.R, u, m.id);
  return (e === 'rol' ? rolesDe(u, m).map(r => PR.nombreRol(X.R, m.id, r)).join(', ') : TXT_ESTADO[e]) + (fs.length ? ` · ${fs.length} función(es) en ensayos` : ''); };
const indicadores = u => `<span class="mods">${MODS().map(m => { const e = estadoEn(u, m), fs = PR.funcionesDe(X.R, u, m.id).length;
  return `<span class="mi" data-st="${e}" title="${esc(m.nombre)}: ${esc(resumenEn(u, m))}" aria-label="${esc(m.nombre)}: ${esc(resumenEn(u, m))}">${esc(m.tecla || m.nombre[0])}${fs ? `<sup>+${fs}</sup>` : ''}</span>`; }).join('')}</span>`;
const detalle = u => `<div class="det">${MODS().map(m => { const e = estadoEn(u, m), fs = PR.funcionesDe(X.R, u, m.id);
  return `<div class="det-m"><span class="mi" data-st="${e}">${esc(m.tecla || m.nombre[0])}</span><b>${esc(m.nombre)}</b> <span class="${e === 'rol' ? '' : 'muted '}small">${e === 'rol' ? rolesDe(u, m).map(r => `<span class="rol">${esc(PR.nombreRol(X.R, m.id, r))}</span>`).join('') : esc(TXT_ESTADO[e])}${fs.map(f => `<span class="rol fun" title="Función en los ensayos">${esc(PR.nombreFuncion(X.R, m.id, f))}</span>`).join('')}</span></div>`; }).join('')}</div>`;

function render() {
  if (PAGINA) sesion();
  if (PAGINA) $('#proj').textContent = X.R ? `${X.ficha?.codigo || X.R.proyecto.codigo || ''} · ${X.ficha?.nombre || X.R.proyecto.nombre || ''} · registro r${X.R.revision}` : X.P;
  if (!X.R) return renderSinRegistro();
  const p = permisos(), mios = MODS().filter(m => p.g[m.id]);
  const us = Object.values(X.R.usuarios).filter(u => (X.bajas || u.activo) && (!X.q || (u.nombre + ' ' + (u.cuenta || '')).toLowerCase().includes(X.q)) && (!X.fm || !X.fe || estadoEn(u, MOD.modulo(X.fm)) === X.fe))
    .sort((a, b) => (b.super - a.super) || (b.acceso - a.acceso) || a.nombre.localeCompare(b.nombre, 'es'));
  const quePuedo = p.sup ? 'Eres <b>superusuario</b>: gestionas usuarios, acceso y roles de todos los módulos.'
    : mios.length ? `Gestionas ${mios.map(m => `los roles de ${esc(m.nombre)}`).join(' y ')} y puedes dar de alta personas.`
      : 'Lo ves en solo lectura. Gestionan usuarios y roles el superusuario y, en cada módulo, su Administrador.';
  /* Adoptar solo tiene sentido si el módulo tenía personas propias (proyectos anteriores al registro común). */
  const adop = MODS().filter(m => m.registro?.adoptado && !X.R[m.registro.adoptado] && (X.resumenes[m.id]?.roles || []).some(r => (r.personas || []).length)).map(m => tarjetaAdopcion(p, m)).join('');
  RAIZ.innerHTML = `
    <div class="card"><div class="row"><h2 style="flex:1">Usuarios y roles del proyecto</h2>${COMPACTO ? `<span class="muted small">Los ven y aplican todos los módulos del proyecto</span>` : ''}<button class="btn" id="csv-exp" title="Lista de usuarios con sus roles, en el formato que se carga">Exportar CSV</button>${p.alta ? '<button class="btn" id="csv-imp">Cargar CSV…</button><button class="btn primary" id="nuevo">Añadir persona</button>' : ''}</div>
      <details class="ayuda small muted"><summary title="Cómo funcionan los usuarios y el acceso">? Cómo funciona</summary>Una sola lista para toda la aplicación: cada persona tiene sus roles en cada módulo. Quien no tiene rol en un módulo <b>no lo ve</b>, salvo que se le conceda <b>solo lectura</b> (puede consultar y comentar en el buzón). Las personas «sin acceso» no entran en la aplicación; solo figuran en los roles de los módulos que lo admiten (${esc(MODS().filter(m => m.registro?.sinAcceso).map(m => m.nombre).join(', ') || 'ninguno')}: firmas, briefings, informes). Indicadores: <span class="mi" data-st="rol">n</span> con rol · <span class="mi" data-st="lec">n</span> solo lectura · <span class="mi" data-st="no">n</span> sin acceso · <span class="mi" data-st="su">n</span> superusuario.</details>
      <div class="note${X.ver && !X.ver.ok ? ' err' : ''}">${quePuedo}${X.ver && !X.ver.ok ? (X.ver.roto != null
        ? ` <b>La cadena del registro está rota desde la entrada ${esc(X.ver.roto)}</b> (se modificó fuera de Vértice): ${X.ver.problemas.map(esc).join(' · ')}. Los cambios desde ahí no cuentan y no se pueden hacer cambios hasta repararlo; revisa el historial en <span class="mono">usuarios/historial</span>.${p.sup ? ' <button class="btn sm" id="reparar" title="Aparta las entradas desde la rotura (se conservan para auditoría) y anota la reparación">Reparar el registro</button>' : ' Debe repararlo un superusuario.'}`
        : ` <b>El registro se ha editado fuera de Vértice:</b> ${X.ver.problemas.map(esc).join(' · ')}. Se aplican los permisos registrados, no los editados; el próximo cambio guardado desde aquí deja el fichero como lo registrado.`) : X.ver ? ` <span class="muted">· Registro íntegro (${X.R.registro.length} cambios)</span>` : ''}</div>
      <div class="row"><input class="inp" id="q" aria-label="Buscar usuarios" placeholder="Buscar por nombre o cuenta" value="${esc(X.q)}" style="max-width:320px"><label class="small">Acceso a <select class="inp" id="fm" style="width:auto"><option value="">cualquier módulo</option>${MODS().map(m => `<option value="${esc(m.id)}" ${X.fm === m.id ? 'selected' : ''}>${esc(m.nombre)}</option>`).join('')}</select></label><select class="inp" id="fe" aria-label="Estado en el módulo" style="width:auto" ${X.fm ? '' : 'disabled'}><option value="">todos</option>${[['rol', 'con rol'], ['lec', 'solo lectura'], ['no', 'sin acceso'], ['su', 'superusuario']].map(([v, t]) => `<option value="${v}" ${X.fe === v ? 'selected' : ''}>${t}</option>`).join('')}</select><label class="small"><input type="checkbox" id="bajas" ${X.bajas ? 'checked' : ''}> Mostrar bajas</label><span class="sp"></span><span class="muted small">${us.length} personas</span></div>
      <div class="tablewrap"><table class="t usu"><thead><tr><th>Persona</th><th>Módulos</th><th>Estado</th><th></th></tr></thead><tbody>
      ${us.map(u => `<tr class="${u.activo ? '' : 'baja'} fila-u" data-ab="${esc(u.clave)}" tabindex="0" aria-expanded="${X.abierto === u.clave}" title="Pulsa para ver sus roles por módulo"><td><b>${esc(u.nombre)}</b>${u.cuenta && u.cuenta.toLowerCase() === yo().toLowerCase() ? ' <span class="muted small">(tú)</span>' : ''}${u.super ? ' <span class="rol su">Superusuario</span>' : ''}<div class="mono small muted">${esc(u.cuenta || '—')}</div></td>
        <td>${indicadores(u)}</td><td class="small">${!u.activo ? 'Baja' : u.acceso ? 'Con acceso' : 'Sin acceso'}</td><td><button class="btn sm" data-ed="${esc(u.clave)}">${gestionaAlgo(p) ? 'Editar' : 'Ver'}</button></td></tr>${X.abierto === u.clave ? `<tr class="fila-det"><td colspan="4">${detalle(u)}</td></tr>` : ''}`).join('')}
      </tbody></table></div></div>
    ${adop}${!X.R.rolesEstandar ? `<div class="card" style="border-left:4px solid var(--pend)"><h3>Roles estándar</h3><p class="small" style="margin:0">Este registro es anterior a los roles estándar (Administrador, Responsable, Técnico y Revisor en cada módulo). Mientras tanto, los roles de ${esc(MODS().filter(m => m.registro?.derivarDeFunciones).map(m => m.nombre).join(', ') || 'los módulos')} se deducen de las funciones de cada persona (p. ej. Chief Engineer → Administrador y Responsable). Al normalizar quedan registrados y se pueden ajustar uno a uno.</p>
      ${p.sup ? '<div class="row"><button class="btn primary" id="normalizar">Normalizar roles</button></div>' : '<p class="muted small" style="margin:0">Los normaliza un superusuario.</p>'}</div>` : ''}
    ${COMPACTO ? `<p class="small" style="margin:0"><a href="usuarios.html?volver=inicio.html%3Felegir">Qué hace cada rol e historial de cambios →</a></p>` : `
    <div class="card"><h3>Qué hace cada rol</h3>
      <p class="small muted" style="margin:0">Los mismos cuatro roles en todos los módulos. Quien edita un elemento no lo revisa ni lo aprueba.</p>
      <div class="grid2 small">${Object.entries(MOD.ROLES_ESTANDAR).map(([e, r]) => `<div><b>${esc(r.nombre)}</b><br>${esc(r.desc)}${MODS().filter(m => m.ayudaRoles?.[e]).map(m => `<br><span class="muted">${esc(m.nombre)}: ${esc(m.ayudaRoles[e])}</span>`).join('')}</div>`).join('')}
      <div><b>Superusuario</b><br>Administra todos los módulos: todos los roles, alta y baja de personas, acceso, nombre del proyecto y otros superusuarios. Debe haber siempre al menos uno.</div>
      ${MODS().filter(m => m.funciones).map(m => `<div><b>Funciones en los ensayos (${esc(m.nombre)})</b><br>${esc(m.ayudaFunciones || '')}<br><span class="muted">${esc(MOD.funciones(X.R, m.id).map(f => f.nombre).join(', '))}</span></div>`).join('')}</div></div>
    <div class="card"><h3>Historial de cambios</h3><div class="tablewrap"><table class="t"><thead><tr><th>#</th><th>Fecha</th><th>Quién</th><th>Persona</th><th>Cambio</th></tr></thead><tbody>
      ${[...X.R.registro].reverse().slice(0, 60).map(e => `<tr><td class="small">${e.n}</td><td class="small">${esc(fecha(e.fecha))}</td><td class="small">${esc(PR.nombreDe(X.R, e.cuenta))}</td><td>${esc(e.datos?.nombre || (e.objetivo ? X.R.usuarios[e.objetivo]?.nombre : '') || '—')}</td><td class="small">${esc(e.detalle || e.tipo)}</td></tr>`).join('')}
    </tbody></table></div></div>`}`;
  $m('#q').oninput = e => { X.q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; render(); const i = $m('#q'); i.focus(); i.setSelectionRange(pos, pos); };
  $m('#bajas').onchange = e => { X.bajas = e.target.checked; render(); };
  $m('#fm').onchange = e => { X.fm = e.target.value; if (!X.fm) X.fe = ''; else if (!X.fe) X.fe = 'rol'; render(); };
  $m('#fe').onchange = e => { X.fe = e.target.value; render(); };
  RAIZ.querySelectorAll('[data-ab]').forEach(f => { const t = () => { X.abierto = X.abierto === f.dataset.ab ? null : f.dataset.ab; render(); RAIZ.querySelector(`[data-ab="${CSS.escape(f.dataset.ab)}"]`)?.focus(); };
    f.onclick = e => { if (!e.target.closest('button')) t(); }; f.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === f) { e.preventDefault(); t(); } }; });
  const nv = $m('#nuevo'); if (nv) nv.onclick = () => editor(null);
  $m('#csv-exp').onclick = () => guardarTexto(`usuarios-${(X.ficha?.codigo || X.R.proyecto.codigo || 'proyecto').replace(/[^\w-]+/g, '_')}.csv`, '\uFEFF' + PR.usuariosACsv(X.R));
  const ci = $m('#csv-imp'); if (ci) ci.onclick = () => cargarCsv(p);
  RAIZ.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editor(X.R.usuarios[b.dataset.ed]));
  RAIZ.querySelectorAll('[data-adoptar]').forEach(b => b.onclick = () => adoptar(b.dataset.adoptar));
  const rp = $m('#reparar'); if (rp) rp.onclick = async () => {
    if (!rp.dataset.ok) { rp.dataset.ok = '1'; rp.textContent = 'Confirmar: apartar las entradas desde la ' + X.ver.roto; return; }
    rp.disabled = true; try { await PR.repararRegistro(X.io, X.P, X.ident); toast('Registro reparado'); await recargar(); } catch (e) { rp.disabled = false; toast(e.message, 'err'); } };
  const nz = $m('#normalizar'); if (nz) nz.onclick = async () => { nz.disabled = true; try { await PR.modificarRegistro(X.io, X.P, X.ident, R => PR.normalizarRoles(R, yo())); toast('Roles normalizados'); await recargar(); } catch (e) { nz.disabled = false; toast(e.message, 'err'); } };
}

function renderSinRegistro() {
  const sem = X.semilla, nom = sem ? MOD.nombre(sem.modulo) : '', puede = !sem || !(sem.gestores || []).length || (sem.gestores || []).some(c => c.toLowerCase() === yo().toLowerCase());
  RAIZ.innerHTML = `<div class="card"><h2>Este proyecto todavía no tiene registro de usuarios</h2>
    <p>El registro reúne en la carpeta del proyecto (<span class="mono">usuarios/</span>) a todas las personas con sus roles en cada módulo. ${sem ? `Los ${sem.usuarios.length} usuarios del almacén de ${esc(nom)} pasan con sus roles.` : ''} Quien lo crea queda como <b>superusuario</b>.</p>
    ${puede ? '<div class="row"><button class="btn primary" id="crear">Crear el registro de usuarios</button></div>' : `<div class="note warn">Lo crea quien gestiona el almacén de ${esc(nom)}.</div>`}</div>`;
  const c = $m('#crear'); if (c) c.onclick = async () => {
    c.disabled = true;
    try { await PR.crearRegistro(X.io, X.P, X.ident, { proyecto: sem?.proyecto, semilla: sem && { modulo: sem.modulo, usuarios: sem.usuarios }, nombre: sem?.usuarios.find(u => u.cuenta?.toLowerCase() === yo().toLowerCase())?.nombre }); toast('Registro creado: eres superusuario'); await recargar(); }
    catch (e) { c.disabled = false; toast(e.message, 'err'); }
  };
}

/* Módulos que tenían sus roles en sus propios datos (manifiesto: registro.adoptado) y aún no los han pasado al registro. */
function tarjetaAdopcion(p, m) {
  const roles = X.resumenes[m.id]?.roles || [], N = esc(m.nombre);
  return `<div class="card" style="border-left:4px solid var(--pend)"><h3>Funciones de ${N}</h3>
    <p class="small" style="margin:0">Hasta ahora las personas de cada función de ${N} se escribían en los datos del propio módulo. Al adoptarlos, pasan a este registro (las personas que no estén se dan de alta «sin acceso», para que les pongas cuenta si deben entrar) y ${N} los toma de aquí.</p>
    ${roles.length ? `<div class="small">${roles.map(r => `<div><b>${esc(r.nombre)}</b>: ${esc((r.personas || []).join(', ') || '—')}</div>`).join('')}</div>` : `<div class="note warn">${N} todavía no ha publicado sus roles: abre el módulo con este proyecto activo.</div>`}
    ${roles.length && p.g[m.id] ? `<div class="row"><button class="btn primary" data-adoptar="${esc(m.id)}">Adoptar las funciones de ${N}</button></div>` : roles.length ? `<p class="muted small" style="margin:0">Las adopta un superusuario o ${esc(MOD.textoGestor(m.id))}.</p>` : ''}</div>`;
}
async function adoptar(id) {
  const b = RAIZ.querySelector(`[data-adoptar="${id}"]`); b.disabled = true;
  try { await PR.modificarRegistro(X.io, X.P, X.ident, R => PR.adoptarRoles(R, yo(), id, X.resumenes[id].roles)); toast(`Funciones de ${MOD.nombre(id)} adoptadas: el módulo las tomará en su próxima sincronización`); await recargar(); }
  catch (e) { b.disabled = false; toast(e.message, 'err'); }
}

async function guardarTexto(nombre, txt) {
  if (PR.ESCRITORIO) { const ruta = await (await import('./escritorio.js')).elegirGuardar(nombre); if (ruta) await X.io.escribir(ruta, txt); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = nombre; document.body.append(a); a.click(); a.remove();
}
/* Cargar usuarios desde un CSV: vista previa por línea (alta, cambio, sin cambios o error) y, sin errores, aplicar. */
function cargarCsv(p) {
  const cols = PR.columnasCsvUsuarios().join(';');
  const raiz = document.createElement('div'); raiz.className = 'scrim';
  raiz.innerHTML = `<div class="modal" role="dialog" aria-label="Cargar usuarios desde CSV" style="max-width:760px"><h2>Cargar usuarios desde CSV</h2>
    <p class="small" style="margin:0">Columnas: <span class="mono">${esc(cols)}</span>. En cada módulo, sus roles (Administrador, Responsable, Técnico, Revisor) y/o <span class="mono">lectura</span>, separados por <span class="mono">|</span>; vacío = sin acceso. Sin cuenta: persona sin acceso (solo funciones). ${p.sup ? '' : 'Solo se cargan los roles de los módulos que administras.'}</p>
    <div class="row"><input type="file" id="c-f" accept=".csv,text/csv,text/plain" aria-label="Fichero CSV"><button class="btn sm" id="c-tpl">Plantilla con los usuarios actuales</button></div>
    <textarea class="inp mono" id="c-t" rows="7" aria-label="Contenido del CSV" placeholder="${esc(cols)}"></textarea>
    <div class="row"><label class="small">Modo <select class="inp" id="c-m"><option value="añadir">Añadir y actualizar</option>${p.sup ? '<option value="sustituir">Sustituir (da de baja a quien no está)</option>' : ''}</select></label><span class="sp"></span><button class="btn" id="c-rev">Revisar</button></div>
    <div id="c-res"></div>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="c-x">Cancelar</button><button class="btn primary" id="c-ok" disabled>Aplicar</button></div></div>`;
  document.body.appendChild(raiz);
  const q = s => raiz.querySelector(s), cerrar = () => raiz.remove();
  q('#c-x').onclick = cerrar; raiz.onclick = e => { if (e.target === raiz) cerrar(); };
  q('#c-tpl').onclick = () => { q('#c-t').value = PR.usuariosACsv(X.R); q('#c-ok').disabled = true; };
  q('#c-f').onchange = async e => { const f = e.target.files[0]; if (f) { q('#c-t').value = await f.text(); revisar(); } };
  q('#c-t').oninput = () => { q('#c-ok').disabled = true; };
  q('#c-m').onchange = () => { q('#c-ok').disabled = true; };
  const ETQ = { alta: 'Alta', cambio: 'Cambio', igual: 'Sin cambios', error: 'Error' };
  function revisar() {
    const a = PR.analizarCsvUsuarios(X.R, yo(), q('#c-t').value, { modo: q('#c-m').value }), malas = a.filas.filter(f => f.accion === 'error');
    const n = k => a.filas.filter(f => f.accion === k).length;
    q('#c-res').innerHTML = a.errores.length ? `<div class="note err">${a.errores.map(esc).join('<br>')}</div>`
      : `<div class="note ${malas.length ? 'err' : 'ok'}">${n('alta')} altas · ${n('cambio')} cambios · ${n('igual')} sin cambios${a.bajas.length ? ` · ${a.bajas.length} bajas` : ''}${malas.length ? ` · <b>${malas.length} con errores</b>: corrígelos para aplicar` : ''}</div>
        <div class="tablewrap" style="max-height:260px"><table class="t"><thead><tr><th>Línea</th><th>Nombre</th><th>Cuenta</th><th>Qué hará</th></tr></thead><tbody>
        ${a.filas.map(f => `<tr><td class="small">${f.linea}</td><td>${esc(f.nombre)}</td><td class="mono small">${esc(f.cuenta || '—')}</td><td class="small">${ETQ[f.accion]}${f.errores.length ? ': ' + f.errores.map(esc).join('; ') : ''}</td></tr>`).join('')}
        ${a.bajas.map(k => `<tr><td></td><td>${esc(X.R.usuarios[k].nombre)}</td><td class="mono small">${esc(X.R.usuarios[k].cuenta || '—')}</td><td class="small">Baja</td></tr>`).join('')}</tbody></table></div>`;
    q('#c-ok').disabled = !!(a.errores.length || malas.length || !a.filas.length);
  }
  q('#c-rev').onclick = revisar;
  q('#c-ok').onclick = async () => {
    q('#c-ok').disabled = true;
    try { await PR.modificarRegistro(X.io, X.P, X.ident, R => PR.aplicarCsvUsuarios(R, yo(), q('#c-t').value, { modo: q('#c-m').value })); cerrar(); toast('Usuarios cargados'); await recargar(); }
    catch (e) { toast(e.message, 'err'); revisar(); }
  };
  q('#c-t').focus();
}
function editor(u) {
  const p = permisos(), nuevo = !u, g = nuevo ? p.alta : p.sup, sup = p.sup, puedeAlgo = g || Object.values(p.g).some(Boolean);
  const x = u || { nombre: '', cuenta: '', acceso: true, activo: true, super: false };
  const dis = c => c ? '' : 'disabled';
  const raiz = document.createElement('div'); raiz.className = 'scrim';
  raiz.innerHTML = `<div class="modal" role="dialog" aria-label="Usuario"><h2>${nuevo ? 'Añadir persona' : esc(x.nombre)}</h2>
    <div class="grid2"><label class="f">Nombre (como figura en firmas e informes)<input class="inp" id="e-n" value="${esc(x.nombre)}" ${dis(g)}></label>
      <label class="f">Cuenta de Windows<input class="inp mono" id="e-c" value="${esc(x.cuenta || '')}" placeholder="DOMINIO\\usuario" ${dis(g)}></label></div>
    <div class="checks"><label><input type="checkbox" id="e-a" ${x.acceso ? 'checked' : ''} ${dis(g)}><span>Tiene acceso a la aplicación</span></label>
      <label><input type="checkbox" id="e-s" ${x.super ? 'checked' : ''} ${dis(sup)}><span>Superusuario</span></label>
      ${nuevo ? '' : `<label><input type="checkbox" id="e-v" ${x.activo ? 'checked' : ''} ${dis(sup)}><span>Activo (sin marcar: baja)</span></label>`}</div>
    ${MODS().map(m => `<details class="mod-ed"${estadoEn(x, m) === 'rol' || (claveT(m) && x[claveT(m)]) || (PR.funcionesDe(X.R, x, m.id) || []).length ? ' open' : ''}><summary><span class="mi" data-st="${nuevo ? 'no' : estadoEn(x, m)}">${esc(m.tecla || m.nombre[0])}</span><b>${esc(m.nombre)}</b> <span class="muted small">${nuevo ? '' : esc(resumenEn(x, m))}</span></summary><div class="checks">${MOD.catalogo(X.R, m.id).map(r => `<label title="${esc(r.desc)}"><input type="checkbox" data-m="${esc(m.id)}" data-rol="${esc(r.id)}" ${(x[clave(m)] || []).includes(r.id) ? 'checked' : ''} ${dis(p.g[m.id])}><span>${esc(r.nombre)}</span></label>`).join('')}</div>
      ${m.funciones ? `<div class="small muted" style="margin-top:6px">Funciones en los ensayos (no dan permisos; también para personas sin acceso)</div><div class="checks">${MOD.funciones(X.R, m.id).map(f => `<label><input type="checkbox" data-mf="${esc(m.id)}" data-fun="${esc(f.id)}" ${(x[claveF(m)] || []).includes(f.id) ? 'checked' : ''} ${dis(p.g[m.id])}><span>${esc(f.nombre)}</span></label>`).join('')}</div>` : ''}
      ${claveT(m) ? `<label class="f" style="margin-top:6px" title="${esc(m.registro.texto.ayuda || '')}">${esc(m.registro.texto.etiqueta)} en ${esc(m.nombre)}<input class="inp" data-mt="${esc(m.id)}" value="${esc(x[claveT(m)] || '')}" placeholder="${esc(m.registro.texto.ayuda || '')}" ${dis(p.g[m.id])}></label>` : ''}
      ${m.acceso === 'rol' ? `<p class="small muted" style="margin:6px 0 0">Solo lo ven el superusuario y quien tiene rol en ${esc(m.nombre)}: no admite solo lectura.</p>` : `<div class="checks" style="margin-top:6px"><label title="Sin rol en ${esc(m.nombre)}: puede consultarlo y comentar en el buzón. Sin esta casilla ni roles, no lo ve."><input type="checkbox" data-lec="${esc(m.id)}" ${(x.lectura || []).includes(m.id) ? 'checked' : ''} ${dis(p.g[m.id])}><span>Solo lectura (sin rol)</span></label></div>`}
      ${p.g[m.id] ? '' : `<span class="muted small">Los asigna ${esc(MOD.textoGestor(m.id))} o un superusuario.</span>`}</details>`).join('')}
    <p class="muted small" style="margin:0">Sin acceso: no entra en la aplicación (no necesita cuenta), no tiene roles y solo puede figurar en las funciones de ${esc(MODS().filter(m => m.registro?.sinAcceso).map(m => m.nombre).join(', ') || 'ningún módulo')}. El superusuario tiene todos los roles de todos los módulos aunque no estén marcados.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="e-x">${puedeAlgo ? 'Cancelar' : 'Cerrar'}</button>${puedeAlgo ? '<button class="btn primary" id="e-ok">Guardar</button>' : ''}</div></div>`;
  document.body.appendChild(raiz);
  const cerrar = () => raiz.remove();
  raiz.querySelector('#e-x').onclick = cerrar; raiz.onclick = e => { if (e.target === raiz) cerrar(); };
  const ac = raiz.querySelector('#e-a'), cu = raiz.querySelector('#e-c');
  const sincr = () => { if (g) cu.disabled = !ac.checked; for (const m of MODS()) if (p.g[m.id]) { raiz.querySelectorAll(`[data-m="${m.id}"], [data-lec="${m.id}"]`).forEach(i => { i.disabled = !ac.checked; }); if (!m.registro?.sinAcceso) raiz.querySelectorAll(`[data-mf="${m.id}"]`).forEach(i => { i.disabled = !ac.checked; }); } };
  ac.onchange = sincr; sincr();
  raiz.querySelector('#e-n').focus();
  const ok = raiz.querySelector('#e-ok'); if (ok) ok.onclick = async () => {
    const datos = { clave: u?.clave };
    if (g) { datos.nombre = raiz.querySelector('#e-n').value.trim(); datos.acceso = ac.checked; datos.cuenta = ac.checked ? cu.value.trim() : (u?.cuenta || null); }
    if (sup) { datos.super = raiz.querySelector('#e-s').checked; const v = raiz.querySelector('#e-v'); if (v) datos.activo = v.checked; }
    if (MODS().some(m => p.g[m.id])) datos.lectura = MODS().filter(m => p.g[m.id] ? ac.checked && raiz.querySelector(`[data-lec="${m.id}"]`)?.checked : (x.lectura || []).includes(m.id)).map(m => m.id);
    for (const m of MODS()) if (p.g[m.id]) {
      datos[clave(m)] = ac.checked ? [...raiz.querySelectorAll(`[data-m="${m.id}"]:checked`)].map(i => i.dataset.rol) : [];
      if (claveT(m)) datos[claveT(m)] = raiz.querySelector(`[data-mt="${m.id}"]`)?.value.trim() || '';
      if (claveF(m)) datos[claveF(m)] = ac.checked || m.registro?.sinAcceso ? [...raiz.querySelectorAll(`[data-mf="${m.id}"]:checked`)].map(i => i.dataset.fun) : [];
    }
    ok.disabled = true;
    try { await PR.modificarRegistro(X.io, X.P, X.ident, R => PR.guardarUsuario(R, yo(), datos)); cerrar(); toast(nuevo ? 'Persona añadida' : 'Cambios guardados'); await recargar(); }
    catch (e) { ok.disabled = false; toast(e.message, 'err'); }
  };
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { cerrar(); document.removeEventListener('keydown', k); } });
}

export async function montarUsuarios(contenedor, { compacto = false, alCambiar = null } = {}) {
  RAIZ = contenedor; COMPACTO = compacto; AL_CAMBIAR = alCambiar;
  try { await cargar(); } catch (e) { console.error(e); RAIZ.innerHTML = `<div class="note err">No se pudo cargar: ${esc(e.message)}</div>`; }
  setInterval(() => { if (!document.hidden && X.R && !document.querySelector('.scrim') && !RAIZ.contains(document.activeElement)) PR.leerRegistro(X.io, X.P).then(R => { if (R && R.revision !== X.R.revision) recargar(); }).catch(() => { }); }, 6000);
}
if (PAGINA) montarUsuarios($('#main'));
