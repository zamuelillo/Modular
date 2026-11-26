/* Usuarios y roles del proyecto: una sola lista de personas con sus roles en Requisitos y en V&V.
   Superusuario: todo. Administrador de Requisitos: roles de Requisitos. Chief Engineer: roles de V&V.
   Los demás lo ven en solo lectura. */
import * as PR from './proyecto.js';
import * as V from './vinculo.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = ts => { try { return new Date(ts).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }); } catch { return ts || ''; } };
function toast(m, tipo) { const t = $('#toast'); t.textContent = m; t.className = tipo || ''; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4500); }
const X = { io: null, ident: null, P: '', R: null, ver: null, almacen: null, resumen: null, q: '', bajas: false };

const volver = new URLSearchParams(location.search).get('volver');
if (volver && /^[\w\-/.]+\.html(\?[\w=&]*)?$/.test(volver)) $('#volver').href = volver;

async function cargar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo());
  X.ident = await PR.identidad(X.io);
  X.P = await PR.carpetaProyecto(X.io);
  if (!X.P) { $('#main').innerHTML = '<div class="note warn">Todavía no hay carpeta de proyecto. Abre el perfil Requisitos y elige la carpeta del proyecto.</div>'; return; }
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  await recargar();
}
async function recargar() {
  try { X.R = await PR.leerRegistro(X.io, X.P); X.ver = X.R ? await PR.verificarRegistro(X.R) : null; } catch (e) { $('#main').innerHTML = `<div class="note err">No se puede leer la carpeta del proyecto: ${esc(e.message)}</div>`; return; }
  try { X.almacen = await V.leerOficial(X.io, X.P); } catch { X.almacen = null; }
  try { X.resumen = await V.leerResumen(X.io, X.P); } catch { X.resumen = null; }
  render();
}
const yo = () => X.ident.cuenta;
const permisos = () => ({ sup: PR.esSuper(X.R, yo()), req: PR.puedeGestionar(X.R, yo(), 'req'), vv: PR.puedeGestionar(X.R, yo(), 'vv'), alta: PR.puedeGestionar(X.R, yo(), 'alta') });

function sesion() {
  const u = PR.usuarioDe(X.R, yo()), roles = u ? PR.resumenRoles(X.R, u) : [];
  const sel = !PR.ESCRITORIO ? `<select class="inp" id="quien" aria-label="Usuario de demostración">${PR.DEMO_USUARIOS.map(d => `<option value="${esc(d.cuenta)}" ${d.cuenta === yo() ? 'selected' : ''}>${esc(d.nombre)} · ${esc(d.nota)}</option>`).join('')}</select>` : `<b>${esc(u?.nombre || yo())}</b>`;
  $('#sesion').innerHTML = `<span class="quien">${PR.ESCRITORIO ? '' : 'Usuario de demostración '}${sel}<span class="muted small">${esc(roles.join(', ') || 'solo lectura')}</span></span>`;
  const q = $('#quien'); if (q) q.onchange = () => { PR.fijarIdentidadDemo(q.value); location.reload(); };
}

function render() {
  sesion();
  $('#proj').textContent = X.R ? `${X.R.proyecto.codigo || ''} · ${X.R.proyecto.nombre || ''} · registro r${X.R.revision}` : X.P;
  if (!X.R) return renderSinRegistro();
  const p = permisos(), cat = PR.catalogoVV(X.R);
  const us = Object.values(X.R.usuarios).filter(u => (X.bajas || u.activo) && (!X.q || (u.nombre + ' ' + (u.cuenta || '')).toLowerCase().includes(X.q)))
    .sort((a, b) => (b.super - a.super) || (b.acceso - a.acceso) || a.nombre.localeCompare(b.nombre, 'es'));
  const quePuedo = p.sup ? 'Eres <b>superusuario</b>: gestionas usuarios, acceso y roles de los dos módulos.'
    : p.req || p.vv ? `Gestionas ${[p.req ? 'los roles de Requisitos (administrador)' : '', p.vv ? 'los roles de V&amp;V (Chief Engineer)' : ''].filter(Boolean).join(' y ')} y puedes dar de alta personas.`
      : 'Lo ves en solo lectura. Gestionan usuarios y roles el superusuario, el administrador de Requisitos (roles de Requisitos) y el Chief Engineer (roles de V&amp;V).';
  const adop = !X.R.vvAdoptado ? tarjetaAdopcion(p) : '';
  $('#main').innerHTML = `
    <div class="card"><div class="row"><h2 style="flex:1">Usuarios y roles del proyecto</h2>${p.alta ? '<button class="btn primary" id="nuevo">Añadir persona</button>' : ''}</div>
      <p class="small muted" style="margin:0">Una sola lista para toda la aplicación: cada persona tiene sus roles en Requisitos y en V&amp;V. Quien no tiene rol en un módulo lo ve en <b>solo lectura</b> y puede comentar en el buzón. Las personas «sin acceso» no entran en la aplicación; solo figuran en los roles de V&amp;V (firmas, briefings, informes).</p>
      <div class="note">${quePuedo}</div>
      ${X.ver && !X.ver.ok ? `<div class="note err"><b>El registro no cuadra:</b> ${X.ver.problemas.map(esc).join(' · ')}. Puede haberse editado fuera de la aplicación; revisa el historial en <span class="mono">usuarios/historial</span>.</div>` : X.ver ? `<div class="note ok">Registro íntegro: ${X.R.registro.length} cambios encadenados.</div>` : ''}
      <div class="row"><input class="inp" id="q" placeholder="Buscar por nombre o cuenta" value="${esc(X.q)}" style="max-width:320px"><label class="small"><input type="checkbox" id="bajas" ${X.bajas ? 'checked' : ''}> Mostrar bajas</label><span class="sp"></span><span class="muted small">${us.length} personas</span></div>
      <div class="tablewrap"><table class="t"><thead><tr><th>Nombre</th><th>Cuenta</th><th>Requisitos</th><th>V&amp;V</th><th>Estado</th><th></th></tr></thead><tbody>
      ${us.map(u => `<tr class="${u.activo ? '' : 'baja'}"><td><b>${esc(u.nombre)}</b>${u.cuenta && u.cuenta.toLowerCase() === yo().toLowerCase() ? ' <span class="muted small">(tú)</span>' : ''}</td><td class="mono small">${esc(u.cuenta || '—')}</td>
        <td>${u.super ? '<span class="rol su">Superusuario</span>' : ''}${u.req.map(r => `<span class="rol">${esc(PR.ROLES_REQ[r] || r)}</span>`).join('') || (u.super ? '' : u.acceso ? '<span class="muted small">solo lectura</span>' : '<span class="muted small">—</span>')}</td>
        <td>${u.vv.map(r => `<span class="rol vv">${esc(PR.nombreRolVV(X.R, r))}</span>`).join('') || (u.super ? '<span class="muted small">todos (superusuario)</span>' : u.acceso ? '<span class="muted small">solo lectura</span>' : '—')}</td>
        <td class="small">${!u.activo ? 'Baja' : u.acceso ? 'Con acceso' : 'Sin acceso'}</td><td><button class="btn sm" data-ed="${esc(u.clave)}">${p.sup || p.req || p.vv ? 'Editar' : 'Ver'}</button></td></tr>`).join('')}
      </tbody></table></div></div>
    ${adop}
    <div class="card"><h3>Qué hace cada rol</h3><div class="grid2 small">
      <div><b>Requisitos</b><br>Autor: crea, edita y propone requisitos; responde a V&amp;V.<br>Validador: revisa, acepta o rechaza; confirma el estado VV.<br>Autoridad competente: aprueba formalmente.<br>Administrador: sistemas, configuración, copias y roles de Requisitos.</div>
      <div><b>V&amp;V</b><br>Cualquier rol de V&amp;V edita el proyecto de V&amp;V y pide cambios a Requisitos.<br>Chief Engineer, Responsable del ensayo, Ingeniería de ensayos y Jefatura de V&amp;V atienden las peticiones de verificación.<br>El Chief Engineer asigna los roles de V&amp;V. Las firmas siguen siendo personales.</div>
      <div><b>Superusuario</b><br>Todos los roles de los dos módulos, alta y baja de personas, acceso y otros superusuarios. Debe haber siempre al menos uno.</div></div></div>
    <div class="card"><h3>Historial de cambios</h3><div class="tablewrap"><table class="t"><thead><tr><th>#</th><th>Fecha</th><th>Quién</th><th>Persona</th><th>Cambio</th></tr></thead><tbody>
      ${[...X.R.registro].reverse().slice(0, 60).map(e => `<tr><td class="small">${e.n}</td><td class="small">${esc(fecha(e.fecha))}</td><td class="small">${esc(PR.nombreDe(X.R, e.cuenta))}</td><td>${esc(e.datos?.nombre || (e.objetivo ? X.R.usuarios[e.objetivo]?.nombre : '') || '—')}</td><td class="small">${esc(e.detalle || e.tipo)}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  $('#q').oninput = e => { X.q = e.target.value.toLowerCase(); const pos = e.target.selectionStart; render(); const i = $('#q'); i.focus(); i.setSelectionRange(pos, pos); };
  $('#bajas').onchange = e => { X.bajas = e.target.checked; render(); };
  const nv = $('#nuevo'); if (nv) nv.onclick = () => editor(null);
  document.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => editor(X.R.usuarios[b.dataset.ed]));
  const ad = $('#adoptar'); if (ad) ad.onclick = adoptar;
}

function renderSinRegistro() {
  const d = X.almacen, esAdmin = d && (d.usuarios[yo()]?.roles || []).includes('admin') && d.usuarios[yo()]?.activo !== false, puede = !d || esAdmin;
  $('#main').innerHTML = `<div class="card"><h2>Este proyecto todavía no tiene registro de usuarios</h2>
    <p>El registro reúne en la carpeta del proyecto (<span class="mono">usuarios/</span>) a todas las personas con sus roles en Requisitos y en V&amp;V. ${d ? `Los ${Object.keys(d.usuarios).length} usuarios del almacén de Requisitos pasan con sus roles.` : ''} Quien lo crea queda como <b>superusuario</b>.</p>
    ${puede ? '<div class="row"><button class="btn primary" id="crear">Crear el registro de usuarios</button></div>' : '<div class="note warn">Lo crea un administrador del almacén de Requisitos.</div>'}</div>`;
  const c = $('#crear'); if (c) c.onclick = async () => {
    c.disabled = true;
    try { await PR.crearRegistro(X.io, X.P, X.ident, { proyecto: d?.proyecto, almacen: d, nombre: d?.usuarios[yo()]?.nombre }); toast('Registro creado: eres superusuario'); await recargar(); }
    catch (e) { c.disabled = false; toast(e.message, 'err'); }
  };
}

function tarjetaAdopcion(p) {
  const roles = X.resumen?.roles || [];
  return `<div class="card" style="border-left:4px solid var(--pend)"><h3>Roles de V&amp;V</h3>
    <p class="small" style="margin:0">Hasta ahora las personas de cada rol de V&amp;V se escribían en el propio proyecto de V&amp;V. Al adoptarlos, pasan a este registro (las personas que no estén se dan de alta «sin acceso», para que les pongas cuenta si deben entrar) y V&amp;V los toma de aquí.</p>
    ${roles.length ? `<div class="small">${roles.map(r => `<div><b>${esc(r.nombre)}</b>: ${esc((r.personas || []).join(', ') || '—')}</div>`).join('')}</div>` : '<div class="note warn">V&amp;V todavía no ha publicado sus roles: vincula el proyecto desde el perfil V&amp;V («Vincular con Requisitos»).</div>'}
    ${roles.length && p.vv ? '<div class="row"><button class="btn primary" id="adoptar">Adoptar los roles de V&amp;V</button></div>' : roles.length ? '<p class="muted small" style="margin:0">Los adopta un superusuario o el Chief Engineer.</p>' : ''}</div>`;
}
async function adoptar() {
  const b = $('#adoptar'); b.disabled = true;
  try { await PR.modificarRegistro(X.io, X.P, X.ident, R => PR.adoptarRolesVV(R, yo(), X.resumen.roles)); toast('Roles de V&V adoptados: V&V los tomará en su próxima sincronización'); await recargar(); }
  catch (e) { b.disabled = false; toast(e.message, 'err'); }
}

function editor(u) {
  const p = permisos(), nuevo = !u, cat = PR.catalogoVV(X.R);
  const g = nuevo ? p.alta : p.sup, eReq = p.req, eVV = p.vv, sup = p.sup;
  const x = u || { nombre: '', cuenta: '', acceso: true, activo: true, super: false, req: [], vv: [] };
  const dis = c => c ? '' : 'disabled';
  const raiz = document.createElement('div'); raiz.className = 'scrim';
  raiz.innerHTML = `<div class="modal" role="dialog" aria-label="Usuario"><h2>${nuevo ? 'Añadir persona' : esc(x.nombre)}</h2>
    <div class="grid2"><label class="f">Nombre (como figura en firmas e informes)<input class="inp" id="e-n" value="${esc(x.nombre)}" ${dis(g)}></label>
      <label class="f">Cuenta de Windows<input class="inp mono" id="e-c" value="${esc(x.cuenta || '')}" placeholder="DOMINIO\\usuario" ${dis(g)}></label></div>
    <div class="checks"><label><input type="checkbox" id="e-a" ${x.acceso ? 'checked' : ''} ${dis(g)}><span>Tiene acceso a la aplicación</span></label>
      <label><input type="checkbox" id="e-s" ${x.super ? 'checked' : ''} ${dis(sup)}><span>Superusuario</span></label>
      ${nuevo ? '' : `<label><input type="checkbox" id="e-v" ${x.activo ? 'checked' : ''} ${dis(sup)}><span>Activo (sin marcar: baja)</span></label>`}</div>
    <fieldset><legend>Requisitos</legend><div class="checks">${Object.entries(PR.ROLES_REQ).map(([k, v]) => `<label><input type="checkbox" data-req="${k}" ${x.req.includes(k) ? 'checked' : ''} ${dis(eReq)}><span>${esc(v)}</span></label>`).join('')}</div>
      ${eReq ? '' : '<span class="muted small">Los asigna el administrador de Requisitos o un superusuario.</span>'}</fieldset>
    <fieldset><legend>V&amp;V</legend><div class="checks">${cat.map(r => `<label><input type="checkbox" data-vv="${esc(r.id)}" ${x.vv.includes(r.id) ? 'checked' : ''} ${dis(eVV)}><span>${esc(r.nombre)}</span></label>`).join('')}</div>
      ${eVV ? '' : '<span class="muted small">Los asigna el Chief Engineer o un superusuario.</span>'}</fieldset>
    <p class="muted small" style="margin:0">Sin acceso: no entra en la aplicación (no necesita cuenta) y no tiene roles de Requisitos; puede figurar en roles de V&amp;V. El superusuario tiene todos los roles de los dos módulos aunque no estén marcados.</p>
    <div class="row" style="justify-content:flex-end"><button class="btn" id="e-x">${g || eReq || eVV ? 'Cancelar' : 'Cerrar'}</button>${g || eReq || eVV ? '<button class="btn primary" id="e-ok">Guardar</button>' : ''}</div></div>`;
  document.body.appendChild(raiz);
  const cerrar = () => raiz.remove();
  raiz.querySelector('#e-x').onclick = cerrar; raiz.onclick = e => { if (e.target === raiz) cerrar(); };
  const ac = raiz.querySelector('#e-a'), cu = raiz.querySelector('#e-c'), sincr = () => { if (g) cu.disabled = !ac.checked; raiz.querySelectorAll('[data-req]').forEach(i => { if (eReq) i.disabled = !ac.checked; }); };
  ac.onchange = sincr; sincr();
  raiz.querySelector('#e-n').focus();
  const ok = raiz.querySelector('#e-ok'); if (ok) ok.onclick = async () => {
    const datos = { clave: u?.clave };
    if (g) { datos.nombre = raiz.querySelector('#e-n').value.trim(); datos.acceso = ac.checked; datos.cuenta = ac.checked ? cu.value.trim() : (u?.cuenta || null); }
    if (sup) { datos.super = raiz.querySelector('#e-s').checked; const v = raiz.querySelector('#e-v'); if (v) datos.activo = v.checked; }
    if (eReq) datos.req = ac.checked ? [...raiz.querySelectorAll('[data-req]:checked')].map(i => i.dataset.req) : [];
    if (eVV) datos.vv = [...raiz.querySelectorAll('[data-vv]:checked')].map(i => i.dataset.vv);
    ok.disabled = true;
    try { await PR.modificarRegistro(X.io, X.P, X.ident, R => PR.guardarUsuario(R, yo(), datos)); cerrar(); toast(nuevo ? 'Persona añadida' : 'Cambios guardados'); await recargar(); }
    catch (e) { ok.disabled = false; toast(e.message, 'err'); }
  };
  document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { cerrar(); document.removeEventListener('keydown', k); } });
}

cargar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${esc(e.message)}</div>`; });
setInterval(() => { if (!document.hidden && X.R && !document.querySelector('.scrim')) PR.leerRegistro(X.io, X.P).then(R => { if (R && R.revision !== X.R.revision) recargar(); }).catch(() => { }); }, 6000);
