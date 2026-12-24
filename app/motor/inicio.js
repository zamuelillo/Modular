/* Pantalla inicial: el proyecto activo (abrir, crear, importar y exportar el proyecto completo), quién eres,
   y una tarjeta por módulo (de su manifiesto) con tus roles y lo que te espera en los mensajes.
   El proyecto vale para todos los módulos. */
import * as ESC from './escritorio.js';
import * as PR from './proyecto.js';
import { VERSION_VERTICE } from './version.js';
import * as V from './mensajes.js';
import { leerEnlaces } from './enlaces.js';
import * as DG from './diagnostico.js';
import * as MOD from './modulos.js';
import { contar } from './buzon.js';
import { icono } from './interfaz/iconos.js';
import { datosSinRecoger } from './pendientes.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const X = { io: null, ident: null, P: '', R: null, inf: null };
const $ = s => document.querySelector(s);

// ---------------------------------------------------------------- módulos (tarjetas)
const K_URL = 'vertice-perfil-url', K_ID = 'vertice-perfil', K_ULT = 'vertice-perfil-ultimo';
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };
function pintarModulos() {
  const caja = $('#perfiles'), ultimo = ls.get(K_ID) || ls.get(K_ULT), rec = $('#recordar');
  if (ls.get(K_ID) && !ls.get(K_URL) && MOD.modulo(ls.get(K_ID))) ls.set(K_URL, MOD.entrada(ls.get(K_ID)));   // preferencia guardada por versiones anteriores
  rec.checked = !!ls.get(K_URL);
  // Un módulo por línea: icono, tecla, nombre, descripción, tu rol y sus mensajes (vale para cualquier número de módulos visibles)
  caja.innerHTML = MOD.modulos().map(m => `<button class="perfil${m.id === ultimo ? ' ultimo' : ''}" data-p="${esc(m.id)}" title="${esc(m.descripcion + (m.tarjeta?.puntos?.length ? ' · ' + m.tarjeta.puntos.join(' · ') : ''))}${m.id === ultimo ? ' (último usado)' : ''}">
      <span class="cab"><span class="ico" aria-hidden="true">${icono(m.icono)}</span>${m.tecla ? `<kbd>${esc(m.tecla)}</kbd>` : ''}</span>
      <h2>${esc(m.nombre)}</h2><span class="desc">${esc(m.descripcion || '')}</span><span class="mis" data-mis="${esc(m.id)}"></span></button>`).join('');
  caja.querySelectorAll('.perfil').forEach(b => b.onclick = () => entrar(b.dataset.p));
  // Manuales (app/manuales, generados con herramientas/manuales.py): el general y el de cada módulo; se abren aquí mismo
  $('#manuales').innerHTML = '📖 Manuales: <a href="manuales/general.html">General</a>' + MOD.modulos().map(m => ` · <a href="manuales/${esc(m.id)}.html" data-man="${esc(m.id)}">${esc(m.nombre)}</a>`).join('') + ' · <a href="manuales/arquitectura-uso.html">Cómo se conectan</a>';
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('.mdl, .lateral')) return;
    const m = MOD.modulos().find(x => x.tecla === e.key.toUpperCase()); if (m) entrar(m.id);
  });
  (caja.querySelector('.perfil.ultimo') || caja.querySelector('.perfil'))?.focus();
  if (!PR.ESCRITORIO) {
    $('#demo').hidden = false; $('#demo-presentacion').hidden = false;
    $('#p-presentacion').onclick = cargarPresentacion;
    $('#reiniciar').onclick = function () {
      if (!this.dataset.armado) { this.dataset.armado = '1'; this.textContent = 'Pulsa otra vez: se borran los datos de todos los módulos'; return; }
      try { localStorage.clear(); } catch { }
      const dbs = ['vertice-requisitos-carpeta', ...MOD.almacenesNavegador()]; let n = 0;
      dbs.forEach(d => { try { const q = indexedDB.deleteDatabase(d); q.onsuccess = q.onerror = q.onblocked = () => { if (++n === dbs.length) location.reload(); }; } catch { if (++n === dbs.length) location.reload(); } });
    };
  }
}
/* Módulos que este usuario no ve (sin rol ni solo lectura en el proyecto activo). */
const OCULTOS = new Set();
function entrar(id) {
  if (OCULTOS.has(id)) return;
  ls.set(K_ULT, id);
  if ($('#recordar').checked) { ls.set(K_ID, id); ls.set(K_URL, MOD.entrada(id)); } else { ls.set(K_ID, null); ls.set(K_URL, null); }
  location.href = MOD.entrada(id);
}

async function iniciar() {
  pintarModulos();
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO && X.P === PR.CARPETA_DEMO) await PR.asegurarDemo(X.io, X.P);
  X.inf = X.P ? await PR.infoProyecto(X.io, X.P) : null; X.R = X.inf?.registro || null;
  // El proyecto activo, el primero de los recientes y con su nombre y código
  if (X.P && X.inf) { const r0 = (await PR.recientes(X.io))[0]; if (!r0 || !PR.mismaCarpeta(r0.carpeta, X.P) || r0.nombre !== (X.inf.nombre || '') || r0.codigo !== (X.inf.codigo || '')) await PR.fijarProyecto(X.io, X.P, { nombre: X.inf.nombre || '', codigo: X.inf.codigo || '' }); }
  await pintarProyecto(); await pintarSesion(); await pintarAjustesMotor(); await pintarSinRecoger();
}
/* Datos de otro módulo que un módulo aún no ha recogido (motor/pendientes.js): solo se avisa. Sin nombrar los módulos a los
   que el usuario no tiene acceso. */
async function pintarSinRecoger() {
  const el = $('#sin-recoger'); if (!X.P || !X.inf?.almacen) { el.hidden = true; return; }
  const ocultos = MOD.modulos().filter(m => PR.accesoModulo(X.R, X.ident.cuenta, m.id) === 'no').map(m => m.id);
  const xs = await datosSinRecoger(X.io, X.P, { ocultos }).catch(() => []);
  const ig = X.R?.integridad;   // registro de usuarios editado fuera de Vértice
  if (ig && !ig.ok) xs.unshift({ texto: ig.roto != null ? 'El registro de usuarios se modificó fuera de Vértice y su cadena está rota: los cambios desde la rotura no cuentan hasta que un superusuario lo repare en Usuarios y roles.' : 'El registro de usuarios se editó fuera de Vértice: se aplican los permisos registrados, no los editados. Revísalo en Usuarios y roles.' });
  el.innerHTML = xs.map(x => `<p>${esc(x.texto)}</p>`).join(''); el.hidden = !xs.length;
}
/* Ajustes del motor (usuarios y roles, proveedores y socios…): un botón pequeño por ajuste con su panel lateral. */
async function pintarAjustesMotor() {
  const caja = $('#ajustes'), inf = X.inf; if (!X.P || !inf || !(inf.almacen || inf.registro)) { caja.hidden = true; return; }
  caja.hidden = false;
  const ctx = { io: X.io, P: X.P, R: X.R, ident: X.ident, alCambiar: async R => { X.R = R; ctx.R = R; await pintarSesion(); } };
  const { pintarAjustes, abrirAjuste } = await import('./ajustes.js');
  await pintarAjustes(caja, ctx);
  const pedido = new URLSearchParams(location.search).get('ajuste'); if (pedido) await abrirAjuste(pedido, ctx, caja);
}

async function pintarProyecto() {
  const box = $('#proy'), inf = X.inf, rec = (await PR.recientes(X.io)).filter(r => !PR.mismaCarpeta(r.carpeta, X.P));
  const puedeExp = !!inf && PR.puedeExportar(X.R, X.ident.cuenta);
  box.hidden = false;
  box.innerHTML = `<div class="pt"><span class="lbl">Proyecto</span>${inf && (inf.almacen || inf.registro) ? `<b>${esc(inf.nombre || inf.codigo || 'Sin nombre')}</b><span class="mono">${esc(inf.codigo)}</span>${!X.R || PR.esSuper(X.R, X.ident.cuenta) ? '<button class="pb" id="p-ren" style="padding:2px 9px;font-size:12.5px">Cambiar nombre…</button>' : ''}` : `<b>${X.P ? 'Carpeta sin proyecto' : 'Ningún proyecto abierto'}</b>`}<span class="mono">${esc(X.P || '')}</span></div>
    <div class="acc"><div class="grp"><span class="lbl">Abrir</span><div class="bs"><button class="pb p" id="p-abrir">Abrir proyecto…</button>${rec.length ? '<button class="pb" id="p-rec" aria-expanded="false" aria-controls="p-recs">Recientes ▾</button>' : ''}<button class="pb" id="p-nuevo">Nuevo proyecto…</button></div></div>
      <div class="grp"><span class="lbl">Copia completa <span class="mono" style="text-transform:none;letter-spacing:0">(.vertice)</span></span><div class="bs"><button class="pb" id="p-imp" title="Importar un proyecto completo desde un fichero .vertice">Importar…</button><button class="pb" id="p-exp" ${puedeExp ? 'title="Exportar el proyecto completo a un fichero .vertice"' : `disabled title="Exportan el proyecto completo ${esc(PR.textoExportadores())}"`}>Exportar…</button></div></div>
      ${X.P ? `<div class="grp fin"><span class="lbl">Este proyecto</span><div class="bs"><button class="pb" id="p-conex" title="Impacto de un cambio y elementos sin conectar, a través de las trazas">Conexiones</button>${inf && (inf.almacen || inf.registro) ? '<button class="pb" id="p-diag">Diagnóstico de sincronización</button>' : ''}</div></div>` : ''}</div>
    ${rec.length ? `<div class="recs" id="p-recs" hidden>${rec.map(r => { const tramos = r.carpeta.split(/[\\/]/).filter(Boolean), corto = tramos.slice(-2).join('/');
      return `<div class="rec-i"><button data-rec="${esc(r.carpeta)}" title="${esc(r.carpeta)}"><span><b>${esc(r.nombre || tramos.at(-1) || r.carpeta)}</b>${r.codigo ? ` <span class="mono">${esc(r.codigo)}</span>` : ''}</span><span class="ruta">${esc(corto)}</span></button><button class="quitar" data-quitar="${esc(r.carpeta)}" title="Quitar de recientes" aria-label="Quitar ${esc(r.nombre || r.carpeta)} de recientes">✕</button></div>`; }).join('')}</div>` : ''}`;
  const ren = $('#p-ren'); if (ren) ren.onclick = renombrar;
  $('#p-abrir').onclick = abrir; $('#p-nuevo').onclick = () => nuevo(); $('#p-imp').onclick = importar; $('#p-exp').onclick = exportar; const pd = $('#p-diag'); if (pd) pd.onclick = diagnostico; const pc = $('#p-conex'); if (pc) pc.onclick = () => { location.href = 'conexiones.html'; };
  box.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => activar(b.dataset.rec));
  const pr = $('#p-rec'), recs = $('#p-recs');
  if (pr) pr.onclick = async () => {
    recs.hidden = !recs.hidden; pr.setAttribute('aria-expanded', String(!recs.hidden));
    if (recs.hidden || recs.dataset.comprobado) return;
    recs.dataset.comprobado = '1';
    // Las carpetas que ya no tienen proyecto se atenúan
    for (const b of recs.querySelectorAll('[data-rec]')) { const i = await PR.infoProyecto(X.io, b.dataset.rec).catch(() => null); if (!i || !(i.almacen || i.registro)) b.parentElement.classList.add('falta'); }
  };
  box.querySelectorAll('[data-quitar]').forEach(b => b.onclick = async () => {
    await PR.quitarReciente(X.io, b.dataset.quitar); b.parentElement.remove();
    if (!recs.querySelector('[data-rec]')) { recs.remove(); pr?.remove(); }
  });
}
async function pintarSesion() {
  const box = $('#sesion'), R = X.R, ident = X.ident, u = PR.usuarioDe(R, ident.cuenta); box.hidden = false;
  const sel = !PR.ESCRITORIO ? `<label>Usuario de demostración <select id="quien">${PR.DEMO_USUARIOS.map(d => `<option value="${esc(d.cuenta)}" ${d.cuenta === ident.cuenta ? 'selected' : ''}>${esc(d.nombre)} · ${esc(d.nota)}</option>`).join('')}</select></label>` : `<span><b>${esc(u?.nombre || ident.cuenta)}</b> <span class="mono">${esc(ident.cuenta)}</span></span>`;
  box.innerHTML = `${sel}<span class="sp"></span>`;
  const q = $('#quien'); if (q) q.onchange = () => { PR.fijarIdentidadDemo(q.value); location.reload(); };
  const ms = X.P ? await V.leerMensajes(X.io, X.P).catch(() => []) : [], enl = X.P ? await leerEnlaces(X.io, X.P).catch(() => []) : [];
  const pinta = (perfil, roles, nombres) => {
    const el = document.querySelector(`[data-mis="${perfil}"]`); if (!el) return;
    if (!X.P) { el.innerHTML = '<span class="ro">Sin proyecto</span>'; return; }
    const c = contar(ms, perfil, enl), sup = PR.esSuper(R, ident.cuenta);
    // Tu rol principal en el módulo (Responsable > Técnico > Revisor > Administrador) y, si hay más, cuántos
    const orden = ['resp', 'tec', 'rev', 'admin'].map(e => MOD.idRol(perfil, e)), rs = roles.slice().sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
    const chips = !R ? '<span class="ro">Sin registro</span>' : sup ? '<span class="r su">Superusuario</span>'
      : rs.length ? `<span class="r" title="${esc(rs.map(nombres).join(', '))}">${esc(nombres(rs[0]))}${rs.length > 1 ? ` +${rs.length - 1}` : ''}</span>` : '<span class="ro">' + (PR.accesoModulo(R, ident.cuenta, perfil) === 'no' ? 'Sin acceso' : 'Solo lectura') + '</span>';
    const n = (c.novedades || 0) + (c.pendientes || 0);
    const bz = n ? `<span class="bz${c.novedades ? ' pend' : ''}" title="${esc([c.novedades ? c.novedades + ' mensaje' + (c.novedades > 1 ? 's' : '') + ' nuevo' + (c.novedades > 1 ? 's' : '') : '', c.pendientes ? c.pendientes + ' por responder' : ''].filter(Boolean).join(' · '))}">✉ ${n}</span>` : '';
    el.innerHTML = chips + bz;
  };
  for (const m of MOD.modulos()) pinta(m.id, PR.rolesEn(R, ident.cuenta, m.id), r => PR.nombreRol(R, m.id, r));
  // Cada usuario ve solo los módulos en los que tiene rol o solo lectura (con proyecto abierto)
  OCULTOS.clear();
  if (X.P) for (const m of MOD.modulos()) if (PR.accesoModulo(R, ident.cuenta, m.id) === 'no') OCULTOS.add(m.id);
  document.querySelectorAll('#perfiles .perfil').forEach(b => { b.hidden = OCULTOS.has(b.dataset.p); });
  document.querySelectorAll('#manuales [data-man]').forEach(a => { a.hidden = OCULTOS.has(a.dataset.man); if (a.previousSibling?.nodeType === 3) a.previousSibling.textContent = a.hidden ? '' : ' · '; });
  let av = $('#sin-modulos'); if (!av) { av = document.createElement('p'); av.id = 'sin-modulos'; av.className = 'nota'; $('#perfiles').after(av); }
  const pedido = new URLSearchParams(location.search).get('sinacceso'), mp = pedido && MOD.modulo(pedido);
  av.hidden = !X.P || (OCULTOS.size < MOD.modulos().length && !(mp && OCULTOS.has(pedido)));
  av.textContent = mp && OCULTOS.has(pedido) ? `No tienes acceso a ${mp.nombre} en este proyecto. Pide acceso al superusuario o a ${MOD.textoGestor(pedido)}.`
    : 'No tienes acceso a ningún módulo de este proyecto. Pide acceso al superusuario o al administrador del módulo.';
  const vis = [...document.querySelectorAll('#perfiles .perfil:not([hidden])')]; if (vis.length && !vis.includes(document.activeElement)) (vis.find(b => b.classList.contains('ultimo')) || vis[0]).focus();
}

// ---------------------------------------------------------------- diálogos
function dialogo(html) {
  const m = document.createElement('div'); m.className = 'mdl'; m.innerHTML = `<div role="dialog">${html}</div>`; document.body.appendChild(m);
  const cerrar = () => { m.remove(); document.removeEventListener('keydown', k); };
  const k = e => { if (e.key === 'Escape') cerrar(); };
  document.addEventListener('keydown', k); m.onclick = e => { if (e.target === m) cerrar(); };
  m.querySelectorAll('[data-x]').forEach(b => b.onclick = cerrar);
  return { m, cerrar, q: s => m.querySelector(s) };
}
/* Diagnóstico de la sincronización del proyecto: resúmenes publicados, peticiones sin atender, conflictos de datos y
   copias de OneDrive. */
async function diagnostico() {
  const d = dialogo('<h2>Diagnóstico de sincronización</h2><p class="mono">Leyendo la carpeta del proyecto…</p>');
  const r = await DG.diagnosticoProyecto(X.io, X.P).catch(e => ({ error: e.message }));
  if (r.error) { d.m.querySelector('[role=dialog]').innerHTML = `<h2>Diagnóstico de sincronización</h2><p class="err">${esc(r.error)}</p><div class="row"><button class="pb" data-x>Cerrar</button></div>`; d.m.querySelector('[data-x]').onclick = d.cerrar; return; }
  const f = t => t ? new Date(t).toLocaleString('es-ES') : 'sin fecha';
  d.m.querySelector('[role=dialog]').innerHTML = `<h2>Diagnóstico de sincronización</h2>
    <h3>Lo que publica cada módulo</h3><ul class="diag-mod">${r.modulos.filter(m => m.resumen).map(m => `<li><b>${esc(m.nombre)}</b>: ${m.publicado ? 'actualizado el ' + esc(f(m.generado)) : '<span class="err">sin publicar</span> (se publica al abrir el módulo con permiso de edición)'}</li>`).join('')}</ul>
    <h3>Peticiones y solicitudes sin atender (${r.pendientes.length})</h3>${r.pendientes.length ? `<ul class="diag-pend">${r.pendientes.map(p => `<li>${esc(p.tipo === 'peticion' ? 'Petición' : p.tipo === 'cambio' ? 'Solicitud de cambio' : p.tipo)} de ${esc(MOD.modulo(p.de)?.nombre || p.de)} para ${esc(MOD.modulo(p.para)?.nombre || p.para)}${p.requisito ? ' · <span class="mono">' + esc(p.requisito) + '</span>' : ''} · ${esc(p.por)} · hace ${p.dias} día${p.dias === 1 ? '' : 's'}</li>`).join('')}</ul>` : '<p>Ninguna.</p>'}
    <h3>Conflictos de datos (últimos 30 días)</h3>${(r.conflictosDatos || []).length ? `<p>Dos personas cambiaron lo mismo a la vez; cada módulo los muestra para resolverlos.</p><ul class="diag-cdat">${r.conflictosDatos.map(c => `<li><b>${esc(MOD.modulo(c.modulo)?.nombre || c.modulo)}</b>: ${c.n} · el último el ${esc(f(c.ultimo))}</li>`).join('')}</ul>` : '<p>Ninguno.</p>'}
    <h3>Copias en conflicto de OneDrive (${r.conflictos.length})</h3>${r.conflictos.length ? `<p>OneDrive las crea al sincronizar cambios simultáneos; Vértice no las usa. Revísalas y bórralas desde el Explorador.</p><ul class="mono diag-conf">${r.conflictos.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : '<p>Ninguna.</p>'}
    <label>Para soporte<textarea id="diag-txt" rows="6" readonly style="width:100%">${esc(DG.texto(r))}</textarea></label>
    <div class="row"><button class="pb" id="diag-cp">Copiar</button><button class="pb p" data-x>Cerrar</button></div>`;
  d.m.querySelector('[data-x]').onclick = d.cerrar;
  d.q('#diag-cp').onclick = async () => { try { await navigator.clipboard.writeText(DG.texto(r)); } catch { d.q('#diag-txt').select(); } };
}
const err = (d, t) => { const e = d.q('.err'); if (e) e.textContent = t; };
async function elegirCarpeta(titulo) { try { return await ESC.elegirCarpeta(titulo); } catch { return null; } }
/* Demo web: el proyecto de presentación (app/demo/ATALAYA-200.vertice, generado con herramientas/proyecto-presentacion*.mjs).
   Se importa en su carpeta solo la primera vez; después solo se activa (lo cambiado en él se conserva). Si la primera
   importación se cortó (hay datos pero falta la ficha o el registro de usuarios), se vacía la carpeta y se rehace. */
const PRESENTACION = 'demo/ATALAYA-200';
async function vaciar(io, d) { for (const f of await io.listar(d)) { const r = d + '/' + f.n; if (f.d) await vaciar(io, r); else await io.borrar(r); } }
async function cargarPresentacion() {
  const b = $('#p-presentacion'), err = $('#p-presentacion-error'); b.disabled = true; err.textContent = '';
  try {
    const inf = await PR.infoProyecto(X.io, PRESENTACION);
    if (!inf.ficha || !inf.registro) {
      if (inf.almacen || inf.registro) await vaciar(X.io, PRESENTACION);
      const r = await fetch('demo/ATALAYA-200.vertice'); if (!r.ok) throw new Error('no se encuentra el fichero del proyecto de presentación');
      await PR.importarPaquete(X.io, PRESENTACION, X.ident, await r.json());
    }
    await activar(PRESENTACION);
  } catch (e) { err.textContent = 'No se ha podido cargar: ' + (e.message || e); b.disabled = false; }
}
async function activar(P) { await PR.fijarProyecto(X.io, P); location.reload(); }
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'proyecto';

async function abrir() {
  if (PR.ESCRITORIO) {
    const P = await elegirCarpeta('Carpeta del proyecto'); if (!P) return;
    const inf = await PR.infoProyecto(X.io, P);
    if (inf.almacen || inf.registro) return activar(P);
    const d = dialogo(`<h2>Esa carpeta no tiene proyecto</h2><p class="mono">${esc(P)}</p><p>Puedes crear en ella un proyecto nuevo o importar uno completo.</p><div class="row"><button class="pb" data-x>Cancelar</button><button class="pb" id="d-imp">Importar aquí…</button><button class="pb p" id="d-nuevo">Crear proyecto aquí</button></div>`);
    d.q('#d-nuevo').onclick = () => { d.cerrar(); nuevo(P); }; d.q('#d-imp').onclick = () => { d.cerrar(); importar(P); };
    return;
  }
  const lista = await PR.listarDemo(X.io), infos = await Promise.all(lista.map(p => PR.infoProyecto(X.io, p)));
  const d = dialogo(`<h2>Abrir proyecto</h2><p class="mono">Demostración: proyectos guardados en este navegador.</p>
    <div class="lista">${infos.map(i => `<button data-p="${esc(i.carpeta)}"><b>${esc(i.nombre || i.codigo || i.carpeta)}</b><span class="mono">${esc(i.carpeta)}${PR.mismaCarpeta(i.carpeta, X.P) ? ' · activo' : ''}</span></button>`).join('') || '<p>No hay proyectos.</p>'}</div>
    <div class="row"><button class="pb" data-x>Cancelar</button></div>`);
  d.m.querySelectorAll('[data-p]').forEach(b => b.onclick = () => activar(b.dataset.p));
}

/* Código y nombre del proyecto: los gobierna el motor (ficha del proyecto) y los leen todos los módulos. */
async function renombrar() {
  const f = await PR.leerFicha(X.io, X.P) || {};
  const d = dialogo(`<h2>Nombre del proyecto</h2><p>El nombre y el código son del proyecto y los usan todos los módulos (cabeceras, informes, exportaciones). Los cambia un superusuario.</p>
    <label>Nombre<input type="text" id="r-n" value="${esc(f.nombre || '')}"></label><label>Código<input type="text" id="r-c" value="${esc(f.codigo || '')}"></label>
    <p class="err"></p><div class="row"><button class="pb" data-x>Cancelar</button><button class="pb p" id="r-ok">Guardar</button></div>`);
  d.q('#r-n').focus();
  d.q('#r-ok').onclick = async () => {
    const nombre = d.q('#r-n').value.trim(), codigo = d.q('#r-c').value.trim().toUpperCase(); if (!nombre || !codigo) return err(d, 'Indica nombre y código.');
    d.q('#r-ok').disabled = true;
    try { await PR.cambiarFicha(X.io, X.P, X.ident, { nombre, codigo }); location.reload(); } catch (ex) { d.q('#r-ok').disabled = false; err(d, ex.message || String(ex)); }
  };
}

async function nuevo(carpeta) {
  const d = dialogo(`<h2>Nuevo proyecto</h2><p>Crea el proyecto completo: la parte de cada módulo (${esc(MOD.modulos().map(m => m.nombre).join(', '))}) y el registro de usuarios, contigo como <b>superusuario</b>. Algunos módulos crean su parte la primera vez que se abren.</p>
    <label>Nombre<input type="text" id="n-n" placeholder="Prototipo de inspección UAV-X2"></label>
    <label>Código<input type="text" id="n-c" placeholder="UAV-X2"></label>
    ${PR.ESCRITORIO ? `<label>Carpeta (vacía, en la biblioteca compartida)<span style="display:flex;gap:6px"><input type="text" id="n-p" value="${esc(carpeta || '')}" style="flex:1"><button class="pb" id="n-e">Elegir…</button></span></label>` : `<label>Carpeta (simulada)<input type="text" id="n-p" placeholder="demo/UAV-X2"></label>`}
    ${MOD.modulos().flatMap(m => (m.opcionesCrear || []).map(o => `<label>${esc(o.nombre)} de ${esc(m.nombre)}<select data-modulo="${esc(m.id)}" data-opcion="${esc(o.clave)}"><option value="">Elige…</option>${o.valores.map(([id, t]) => `<option value="${esc(id)}">${esc(t)}</option>`).join('')}</select>${o.ayuda ? `<span>${esc(o.ayuda)}</span>` : ''}</label>`)).join('')}
    <p class="err"></p><div class="row"><button class="pb" data-x>Cancelar</button><button class="pb p" id="n-ok">Crear proyecto</button></div>`);
  const cod = d.q('#n-c'), car = d.q('#n-p');
  if (!PR.ESCRITORIO) cod.oninput = () => { if (!car.dataset.toc) car.value = 'demo/' + slug(cod.value.trim().toUpperCase()); };
  car.oninput = () => { car.dataset.toc = '1'; };
  const e = d.q('#n-e'); if (e) e.onclick = async () => { const r = await elegirCarpeta('Carpeta del proyecto nuevo'); if (r) car.value = r; };
  d.q('#n-n').focus();
  d.q('#n-ok').onclick = async () => {
    const nombre = d.q('#n-n').value.trim(), codigo = cod.value.trim().toUpperCase(), P = car.value.trim();
    if (!nombre || !codigo || !P) return err(d, 'Indica nombre, código y carpeta.');
    const opciones = {}; d.m.querySelectorAll('[data-opcion]').forEach(s => { (opciones[s.dataset.modulo] ||= {})[s.dataset.opcion] = s.value; });
    try { PR.opcionesDeCrear(opciones); } catch (ex) { return err(d, ex.message); }
    d.q('#n-ok').disabled = true;
    if (PR.ESCRITORIO && !(await ESC.autorizarCarpeta(P).catch(ex => (err(d, ex.message || String(ex)), null)))) { d.q('#n-ok').disabled = false; return; }
    try { const u = PR.DEMO_USUARIOS.find(x => x.cuenta === X.ident.cuenta); await PR.crearProyecto(X.io, P, X.ident, { nombre, codigo, nombreUsuario: u?.nombre || X.ident.usuario, opciones }); await activar(P); }
    catch (ex) { d.q('#n-ok').disabled = false; err(d, ex.message || String(ex)); }
  };
}

async function importar(destino) {
  const d = dialogo(`<h2>Importar proyecto completo</h2><p>Un fichero <span class="mono">.vertice</span> con todos los módulos, usuarios, mensajes y enlaces. Se comprueban los hashes y la integridad antes de escribir nada.</p>
    <label>Fichero<input type="file" id="i-f" accept=".vertice,.json,application/json"></label><div id="i-res"></div><p class="err"></p>
    <div class="row"><button class="pb" data-x>Cancelar</button><button class="pb p" id="i-ok" disabled>Importar</button></div>`);
  let paq = null;
  d.q('#i-f').onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return; err(d, ''); d.q('#i-ok').disabled = true;
    try { paq = JSON.parse(await f.text()); } catch { paq = null; return err(d, 'El fichero no es un paquete de Vértice.'); }
    const c = await PR.comprobarPaquete(paq); const r = c.resumen || {};
    if (!c.ok) { d.q('#i-res').innerHTML = ''; return err(d, c.problemas.join(' · ')); }
    const P0 = destino || (PR.ESCRITORIO ? '' : 'demo/' + slug(paq.proyecto?.codigo || 'proyecto'));
    d.q('#i-res').innerHTML = `<p class="ok">Paquete correcto: <b>${esc(paq.proyecto?.nombre || '')}</b> · exportado el ${esc(String(paq.creado).slice(0, 10))} por ${esc(paq.por?.nombre || '')}</p>
      <p class="mono">${[...(r.textos || []), `${r.usuarios} personas`, `${r.mensajes} mensajes`, `${r.enlaces} enlaces`, `${r.ficheros} ficheros`].map(esc).join(' · ')}</p>
      <label>Carpeta de destino<span style="display:flex;gap:6px"><input type="text" id="i-p" value="${esc(P0)}" style="flex:1">${PR.ESCRITORIO ? '<button class="pb" id="i-e">Elegir…</button>' : ''}</span></label>
      <div id="i-rep"></div>`;
    const ip = d.q('#i-p'), rep = async () => {
      const inf = ip.value.trim() ? await PR.infoProyecto(X.io, ip.value.trim()) : null, hay = inf && (inf.almacen || inf.registro);
      d.q('#i-rep').innerHTML = hay ? (inf.registro && PR.esSuper(inf.registro, X.ident.cuenta) ? `<label class="chk"><input type="checkbox" id="i-r"> Reemplazar el proyecto «${esc(inf.nombre)}» que hay en esa carpeta (antes se copia en <span class="mono">…-copia-fecha</span>)</label>` : '<p class="err">En esa carpeta ya hay un proyecto y no eres su superusuario: elige otra carpeta.</p>') : '';
      d.q('#i-ok').disabled = !ip.value.trim() || (hay && !d.q('#i-r'));
      const cb = d.q('#i-r'); if (cb) { d.q('#i-ok').disabled = true; cb.onchange = () => { d.q('#i-ok').disabled = !cb.checked; }; }
    };
    ip.oninput = rep; const e = d.q('#i-e'); if (e) e.onclick = async () => { const x = await elegirCarpeta('Carpeta de destino del proyecto'); if (x) { ip.value = x; rep(); } };
    rep();
  };
  d.q('#i-ok').onclick = async () => {
    const P = d.q('#i-p').value.trim(), cb = d.q('#i-r'); d.q('#i-ok').disabled = true;
    if (PR.ESCRITORIO && !(await ESC.autorizarCarpeta(P).catch(ex => (err(d, ex.message || String(ex)), null)))) { d.q('#i-ok').disabled = false; return; }
    try { const r = await PR.importarPaquete(X.io, P, X.ident, paq, { reemplazar: !!(cb && cb.checked) }); if (r.copia) alertaCopia(r.copia); await activar(P); }
    catch (ex) { d.q('#i-ok').disabled = false; err(d, ex.message || String(ex)); }
  };
}
function alertaCopia(c) { try { sessionStorage.setItem('vertice-copia', c); } catch { } }

async function exportar() {
  const d = dialogo(`<h2>Exportar proyecto completo</h2><p>Un único fichero <span class="mono">.vertice</span> con todos los módulos (${esc(MOD.modulos().map(m => m.nombre).join(', '))}), usuarios y roles, mensajes y enlaces. Sirve para copias, traslados y archivo.</p>
    <label class="chk"><input type="checkbox" id="e-h"> Incluir el historial (revisiones anteriores de los documentos y del registro de usuarios; ocupa más)</label>
    <p class="err"></p><div class="row"><button class="pb" data-x>Cancelar</button><button class="pb p" id="e-ok">Exportar</button></div>`);
  d.q('#e-ok').onclick = async () => {
    d.q('#e-ok').disabled = true;
    try {
      const paq = await PR.exportarPaquete(X.io, X.P, X.ident, { historial: d.q('#e-h').checked }), txt = JSON.stringify(paq), nombre = `${slug(X.inf?.codigo || 'proyecto')}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.vertice`;
      if (PR.ESCRITORIO) { const ruta = await ESC.elegirGuardar(nombre); if (ruta) await X.io.escribir(ruta, txt); }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = nombre; document.body.append(a); a.click(); a.remove(); }
      d.cerrar();
      if (paq.omitidos?.length) dialogo(`<h2>Proyecto exportado</h2><p>No van en el paquete ${paq.omitidos.length === 1 ? 'este fichero, que no es' : `estos ${paq.omitidos.length} ficheros, que no son`} de texto (el paquete solo lleva texto):</p>
        <ul class="mono">${paq.omitidos.slice(0, 20).map(r => `<li>${esc(r)}</li>`).join('')}${paq.omitidos.length > 20 ? `<li>… y ${paq.omitidos.length - 20} más</li>` : ''}</ul><div class="row"><button class="pb p" data-x>Entendido</button></div>`);
    } catch (ex) { d.q('#e-ok').disabled = false; err(d, ex.message || String(ex)); }
  };
}

iniciar().then(() => { let c = null; try { c = sessionStorage.getItem('vertice-copia'); sessionStorage.removeItem('vertice-copia'); } catch { } if (c) dialogo(`<h2>Proyecto reemplazado</h2><p>Lo que había antes se ha copiado en <span class="mono">${esc(c)}</span>.</p><div class="row"><button class="pb p" data-x>Entendido</button></div>`); }).catch(e => console.error(e));
{ const v = document.getElementById('version'); if (v) v.textContent = VERSION_VERTICE; }
