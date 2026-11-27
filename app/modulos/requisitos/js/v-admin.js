/* Registro, copias, usuarios y roles, configuración (proyecto, tipos, fases, sistemas). */
import * as M from './modelo.js';
import { esc, toast, modal, confirmar, fecha, opciones, descargar } from './ui.js';
import * as PR from '../../../motor/proyecto.js';

export function vistaRegistro(main, C) {
  const d = C.d, v = C.sync._integridad;
  const filas = [...d.registro].reverse();
  main.innerHTML = `<div class="view"><h2>Registro de decisiones y cambios de rol</h2>
    <p class="muted">Cada entrada lleva usuario, rol, fecha y revisión del requisito, y el hash de la anterior: si el JSON se edita fuera de la aplicación, la cadena deja de cuadrar. Esto <b>detecta</b> las modificaciones externas, pero no las impide: quien puede escribir en la carpeta puede alterar el fichero. Tampoco equivale a una firma digital personal.</p>
    ${v ? (v.ok ? `<div class="note ok">Cadena íntegra: ${d.registro.length} entradas verificadas. Los usuarios y roles coinciden con los cambios registrados.</div>` : `<div class="note err"><b>Se han detectado modificaciones fuera de la aplicación:</b><ul>${v.problemas.map(p => `<li>${esc(p)}</li>`).join('')}</ul>Restaura una copia anterior desde «Copias» o revisa el fichero con el administrador.</div>`) : ''}
    <div class="row" style="margin:8px 0"><button class="btn sm" id="expReg">Exportar CSV</button></div>
    <table class="t"><thead><tr><th>#</th><th>Fecha</th><th>Tipo</th><th>Usuario</th><th>Rol</th><th>Requisito</th><th>Rev</th><th>Cambio</th><th>Comentario / detalle</th><th>Hash</th></tr></thead><tbody>
    ${filas.map(e => `<tr><td class="num">${e.n}</td><td class="small">${fecha(e.fecha)}</td><td>${esc(e.tipo)}</td><td class="mono small">${esc(e.cuenta)}</td><td>${esc(M.ROLES[e.rol] || e.rol || '')}</td>
      <td>${e.requisito && d.requisitos[e.requisito] ? `<a href="#" data-r="${e.requisito}" class="mono">${esc(d.requisitos[e.requisito].id)}</a>` : esc(e.id || e.objetivo || '')}</td><td>${e.rev ?? ''}</td>
      <td>${e.estadoDe ? `${esc(e.estadoDe)} → <b>${esc(e.estadoA)}</b>` : e.roles ? esc(e.roles.join(', ')) + (e.activo === false ? ' (baja)' : '') : ''}</td><td class="small">${esc(e.comentario || e.detalle || '')}</td><td class="mono small muted" title="${esc(e.hash)}">${esc((e.hash || '').slice(0, 10))}</td></tr>`).join('')}
    </tbody></table></div>`;
  main.querySelectorAll('[data-r]').forEach(a => a.onclick = ev => { ev.preventDefault(); C.irA('requisitos', a.dataset.r); });
  main.querySelector('#expReg').onclick = () => {
    const q = x => { x = String(x ?? ''); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const csv = '﻿' + [['n', 'fecha', 'tipo', 'cuenta', 'rol', 'requisito', 'rev', 'de', 'a', 'comentario', 'hash'], ...d.registro.map(e => [e.n, e.fecha, e.tipo, e.cuenta, e.rol, d.requisitos[e.requisito]?.id || e.objetivo || '', e.rev, e.estadoDe, e.estadoA, e.comentario || e.detalle, e.hash])].map(r => r.map(q).join(';')).join('\r\n');
    descargar(C.io, `registro-${C.codigoProyecto()}.csv`, csv, 'text/csv');
  };
}

export async function vistaCopias(main, C) {
  const d = C.d, admin = C.puede('admin');
  main.innerHTML = `<div class="view"><h2>Copias de seguridad</h2>
    <p class="muted">Cada publicación guarda la versión anterior en <span class="mono">historial/</span> (las últimas ${C.sync.copias}) y una copia por día en <span class="mono">historial/diario/</span>. Restaurar publica el contenido de la copia como una revisión <b>nueva</b>: la numeración no retrocede y el registro se conserva con una entrada de restauración. Para probar la recuperación en el piloto, restaura una copia y comprueba el resultado.</p>
    <div class="row" style="margin:8px 0"><button class="btn sm" id="bajar">Descargar la versión oficial actual (r${d.revision})</button></div>
    <div id="lista" class="empty">Leyendo copias…</div></div>`;
  main.querySelector('#bajar').onclick = () => descargar(C.io, `requisitos-r${C.sync.oficial.revision}.json`, JSON.stringify(C.sync.oficial, null, 1), 'application/json');
  let cs; try { cs = await C.sync.listarCopias(); } catch (e) { main.querySelector('#lista').innerHTML = `<div class="note err">${esc(e.message)}</div>`; return; }
  main.querySelector('#lista').outerHTML = cs.length ? `<table class="t"><thead><tr><th>Copia</th><th>Tipo</th><th>Fecha (servidor)</th><th>Tamaño</th><th></th></tr></thead><tbody>${cs.map(c => `<tr><td class="mono small">${esc(c.n)}</td><td>${c.tipo === 'diaria' ? 'Diaria' : 'Por revisión'}</td><td>${fecha(new Date(c.m).toISOString())}</td><td class="num">${(c.t / 1024).toFixed(1)} KB</td>
    <td class="row"><button class="btn sm" data-ver="${esc(c.ruta)}">Ver</button>${admin ? `<button class="btn sm danger" data-rest="${esc(c.ruta)}">Restaurar</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Todavía no hay copias: se crean con la primera publicación después de crear el almacén.</p>';
  main.querySelectorAll('[data-ver]').forEach(b => b.onclick = async () => {
    const l = await C.io.leer(b.dataset.ver), x = JSON.parse(l.texto);
    const n = c => Object.keys(x[c] || {}).length;
    modal(`<h2>${esc(b.dataset.ver.split(/[\\/]/).pop())}</h2><table class="t"><tr><td>Revisión</td><td>r${x.revision}</td></tr><tr><td>Publicada por</td><td>${esc(x.publicadoPor?.cuenta || '—')} · ${fecha(x.publicadoPor?.fecha || x.actualizado)}</td></tr>
      <tr><td>Contenido</td><td>${n('requisitos')} requisitos · ${n('planesVV')} planes VV · ${n('relaciones')} relaciones · ${n('sistemas')} sistemas · ${n('usuarios')} usuarios · ${(x.registro || []).length} entradas de registro</td></tr></table>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cerrar</button></div>`);
  });
  main.querySelectorAll('[data-rest]').forEach(b => b.onclick = async () => {
    const ok = await confirmar('Restaurar copia', `Se publicará el contenido de <span class="mono">${esc(b.dataset.rest.split(/[\\/]/).pop())}</span> como revisión r${C.sync.oficial.revision + 1}. Los cambios posteriores a esa copia dejarán de estar vigentes (siguen en el historial).`, { boton: 'Restaurar', peligro: true });
    if (!ok) return;
    try { await C.sync.restaurar(b.dataset.rest); toast('Copia restaurada'); C.render(); } catch (e) { toast(e.message, 'err'); }
  });
}

export function vistaUsuarios(main, C) {
  if (C.registro) return vistaRegistroProyecto(main, C);
  const d = C.d, admin = C.puede('admin'), us = Object.values(d.usuarios).sort((a, b) => a.cuenta.localeCompare(b.cuenta));
  main.innerHTML = `<div class="view"><h2>Usuarios y roles</h2>
    <div class="note">Tu sesión: <b class="mono">${esc(C.ident.cuenta)}</b> en <span class="mono">${esc(C.ident.equipo)}</span>, obtenida de ${C.ident.fuente === 'windows-sesion' ? 'la sesión de Windows del dominio (sin Entra ID)' : esc(C.ident.fuente)}.
      Los roles los administra quien tenga el rol de administrador; cada cambio queda en el registro encadenado.</div>
    <p class="muted small">Autor: crea y edita requisitos y los propone. Validador: revisa, acepta (validación técnica) o rechaza, y valida las derivaciones. Autoridad competente: aprueba formalmente. Administrador: gestiona usuarios, roles, sistemas y configuración, y restaura copias. Con la separación de funciones activa, nadie acepta ni aprueba una revisión que ha modificado él mismo.</p>
    <table class="t"><thead><tr><th>Cuenta</th><th>Nombre</th>${Object.values(M.ROLES).map(r => `<th>${esc(r)}</th>`).join('')}<th>Activo</th><th></th></tr></thead><tbody>
    ${us.map(u => `<tr data-u="${esc(u.cuenta)}"><td class="mono">${esc(u.cuenta)}</td><td><input class="inp" data-k="nombre" value="${esc(u.nombre)}" ${admin ? '' : 'disabled'}></td>
      ${Object.keys(M.ROLES).map(r => `<td><input type="checkbox" data-rol="${r}" ${u.roles.includes(r) ? 'checked' : ''} ${admin ? '' : 'disabled'}></td>`).join('')}
      <td><input type="checkbox" data-k="activo" ${u.activo ? 'checked' : ''} ${admin ? '' : 'disabled'}></td><td>${admin ? '<button class="btn sm" data-g disabled>Guardar</button>' : ''}</td></tr>`).join('')}
    </tbody></table>
    ${admin ? `<div class="card" style="margin-top:14px;border-left:4px solid var(--accent)"><h3>Registro de usuarios común a Requisitos y V&amp;V</h3>
      <p class="small">Crea en la carpeta del proyecto (<span class="mono">usuarios/</span>) un registro único de usuarios con sus roles en Requisitos y en V&amp;V. Estos usuarios pasan con sus roles y tú quedas como <b>superusuario</b>. Desde entonces los roles se gestionan en «Usuarios y roles» del proyecto.</p>
      <div class="row" style="justify-content:flex-end"><button class="btn primary" id="crearReg">Crear el registro del proyecto</button></div></div>` : ''}
    ${admin ? `<div class="card" style="margin-top:14px"><h3>Añadir usuario</h3><div class="grid3"><label class="f"><span>Cuenta del dominio</span><input class="inp mono" id="nc" placeholder="DOMINIO\\usuario"></label><label class="f"><span>Nombre</span><input class="inp" id="nn"></label>
      <div class="row" style="align-items:end">${Object.entries(M.ROLES).map(([k, v]) => `<label class="tog"><input type="checkbox" data-nrol="${k}" ${k === 'autor' ? 'checked' : ''}> ${esc(v)}</label>`).join('')}</div></div>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="add">Añadir</button></div></div>` : ''}</div>`;
  main.querySelectorAll('[data-u]').forEach(tr => {
    const b = tr.querySelector('[data-g]'); tr.querySelectorAll('input').forEach(i => i.addEventListener('input', () => { if (b) b.disabled = false; }));
    if (b) b.onclick = async () => {
      const roles = [...tr.querySelectorAll('[data-rol]:checked')].map(x => x.dataset.rol);
      await C.sync.usuario(tr.dataset.u, { nombre: tr.querySelector('[data-k=nombre]').value, roles, activo: tr.querySelector('[data-k=activo]').checked }); toast('Cambio de roles guardado; se publicará');
    };
  });
  const cr = main.querySelector('#crearReg'); if (cr) cr.onclick = async () => {
    cr.disabled = true;
    try { const { semillaRegistro } = await import('./motor.js'), sem = await semillaRegistro(C.io, C.proyecto); await PR.crearRegistro(C.io, C.proyecto, C.ident, { proyecto: d.proyecto, semilla: sem && { modulo: 'requisitos', usuarios: sem.usuarios }, nombre: d.usuarios[C.ident.cuenta]?.nombre }); const { cargarRegistro } = await import('./app.js'); await cargarRegistro(); toast('Registro de usuarios creado: eres superusuario'); C.render(); }
    catch (e) { cr.disabled = false; toast(e.message, 'err'); }
  };
  const add = main.querySelector('#add'); if (add) add.onclick = async () => {
    const cuenta = main.querySelector('#nc').value.trim(); if (!/^[^\\\s]+\\[^\\\s]+$|^[^@\s]+@[^@\s]+$/.test(cuenta)) return toast('Escribe la cuenta como DOMINIO\\usuario', 'err');
    if (d.usuarios[cuenta]) return toast('Ese usuario ya existe', 'err');
    await C.sync.usuario(cuenta, { nombre: main.querySelector('#nn').value.trim() || cuenta, roles: [...main.querySelectorAll('[data-nrol]:checked')].map(x => x.dataset.nrol), activo: true }); toast('Usuario añadido');
  };
}

/* Con registro de proyecto: los usuarios y sus roles de los dos módulos, y el enlace para gestionarlos. */
function vistaRegistroProyecto(main, C) {
  const R = C.registro, us = Object.values(R.usuarios).filter(u => u.acceso || u.req.length).sort((a, b) => (b.super - a.super) || a.nombre.localeCompare(b.nombre, 'es'));
  const gestiona = PR.puedeGestionar(R, C.ident.cuenta, 'req');
  main.innerHTML = `<div class="view"><h2>Usuarios y roles</h2>
    <div class="note">Los usuarios y sus roles son los mismos en Requisitos y en V&amp;V: están en el registro del proyecto (<span class="mono">usuarios/usuarios.json</span>, revisión ${R.revision}). Tu sesión: <b>${esc(C.nombre())}</b> · <span class="mono">${esc(C.ident.cuenta)}</span>${C.esSuper() ? ' · <b>superusuario</b>' : ''}.</div>
    <p class="muted small">Autor: crea y edita requisitos y los propone. Validador: revisa, acepta o rechaza, valida derivaciones y confirma el estado VV. Autoridad competente: aprueba formalmente. Administrador: sistemas, configuración, copias y roles de Requisitos. El superusuario lo controla todo. Quien no tiene rol en Requisitos lo ve en solo lectura y puede comentar en el buzón.</p>
    <div class="row" style="margin:6px 0 10px"><a class="btn ${gestiona ? 'primary' : ''}" href="../../usuarios.html?volver=modulos/requisitos/index.html">${gestiona ? 'Gestionar usuarios y roles' : 'Ver usuarios y roles del proyecto'}</a></div>
    <table class="t"><thead><tr><th>Nombre</th><th>Cuenta</th><th>Requisitos</th><th>V&amp;V</th><th>Estado</th></tr></thead><tbody>
    ${us.map(u => `<tr><td><b>${esc(u.nombre)}</b></td><td class="mono small">${esc(u.cuenta || '—')}</td>
      <td>${u.super ? '<span class="chiprol su">Superusuario</span>' : ''}${u.req.map(r => `<span class="chiprol">${esc(M.ROLES[r] || r)}</span>`).join('') || (u.super ? '' : '<span class="muted small">solo lectura</span>')}</td>
      <td class="small">${u.vv.map(r => esc(PR.nombreRolVV(R, r))).join(', ') || '<span class="muted">—</span>'}</td><td class="small">${u.activo ? (u.acceso ? 'Activo' : 'Sin acceso') : 'Baja'}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function tarjetaRedaccion(d, ro) {
  const R = M.redaccionDe(d), i = (k, v, w = '70px') => `<input class="inp num" style="width:${w}" data-rd="${k}" value="${esc(v)}" ${ro}>`;
  return `<div class="card"><h3>Criterios y márgenes SWaP</h3><div class="grid3">
    <div><h4>Tolerancias automáticas</h4><table class="t"><thead><tr><th></th><th>Aceptable</th><th>Límite</th></tr></thead><tbody>
      <tr><td>Restricción EARS</td><td>± ${i('tol.acc', R.tol.acc)} %</td><td>± ${i('tol.lim', R.tol.lim)} %</td></tr>
      <tr><td>SWaP</td><td>+ ${i('swapTol.acc', R.swapTol.acc)} %</td><td>+ ${i('swapTol.lim', R.swapTol.lim)} %</td></tr></tbody></table>
      <p class="muted small">Se aplican cuando el requisito no indica aceptable o límite.</p></div>
    <div><h4>Crecimiento por madurez</h4><table class="t"><tbody>${['Estimado', 'Calculado', 'Medido'].map(m => `<tr><td>${m}</td><td>+ ${i('crecimiento.' + m, R.crecimiento[m])} %</td></tr>`).join('')}</tbody></table>
      <p class="muted small">Previsto = actual × (1 + crecimiento); margen = asignado − previsto.</p></div>
    <div><h4>Unidades SWaP</h4><table class="t"><tbody><tr><td>Size · volumen</td><td>${i('unidades.size', R.unidades.size)}</td></tr><tr><td>Weight · masa</td><td>${i('unidades.weight', R.unidades.weight)}</td></tr><tr><td>Power · potencia</td><td>${i('unidades.power', R.unidades.power)}</td></tr></tbody></table></div>
  </div></div>`;
}

export function vistaConfig(main, C) {
  const d = C.d, admin = C.puede('admin'), ro = admin ? '' : 'disabled', cfg = d.config;
  main.innerHTML = `<div class="view"><h2>Configuración del proyecto</h2>${admin ? '' : '<div class="note">Solo un administrador puede cambiar la configuración.</div>'}
    <div class="card"><h3>Proyecto</h3><div class="grid3"><label class="f"><span>Nombre</span><input class="inp" value="${esc(C.nombreProyecto())}" disabled></label><label class="f"><span>Código</span><input class="inp mono" value="${esc(C.codigoProyecto())}" disabled></label>
      <label class="tog" style="align-self:end"><input type="checkbox" id="sep" ${cfg.separacion ? 'checked' : ''} ${ro}> Separación de funciones</label></div>
      <p class="muted small">El nombre y el código son del proyecto: los cambia un superusuario en la <a href="../../inicio.html?elegir">pantalla inicial</a> y valen para todos los módulos.</p>
      <p class="muted small">Carpeta: <span class="mono">${esc(C.sync.carpeta)}</span> · almacén creado ${fecha(d.creado)} · esquema ${d.esquema}</p></div>
    <div class="grid2"><div class="card"><h3>Tipos de requisito (${cfg.tipos.length})</h3><table class="t"><thead><tr><th>Código</th><th>Nombre</th></tr></thead><tbody id="tipos">${cfg.tipos.map(t => `<tr><td><input class="inp mono" value="${esc(t.codigo)}" data-t="codigo" ${ro}></td><td><input class="inp" value="${esc(t.nombre)}" data-t="nombre" ${ro}></td></tr>`).join('')}</tbody></table>
      ${admin ? '<button class="btn sm" id="masTipo" style="margin-top:6px">+ Tipo</button>' : ''}</div>
      <div class="card"><h3>Fases VV</h3><textarea class="inp" id="fases" rows="6" ${ro}>${esc(cfg.fases.join('\n'))}</textarea><p class="muted small">Una por línea.</p>
        <h3 style="margin-top:12px">Métodos y MOC</h3><p class="muted small" style="margin:0">Métodos: ${Object.entries(M.METODOS).map(([k, v]) => `<b>${k}</b> ${esc(v)}`).join(' · ')}. MOC: ${M.MOC.map(m => `${m.codigo} ${esc(m.nombre)}`).join(' · ')}.</p></div></div>
    ${tarjetaRedaccion(d, ro)}
    ${admin ? '<div class="row" style="justify-content:flex-end"><button class="btn primary" id="gcfg">Guardar configuración</button></div>' : ''}
    <div class="card" style="margin-top:14px"><h3>Sistemas<span class="sp"></span>${admin ? '<button class="btn sm" id="nsis">+ Sistema</button>' : ''}</h3>
      <table class="t"><thead><tr><th>Código</th><th>Nombre</th><th>Padre</th><th>Requisitos</th><th></th></tr></thead><tbody>
      ${M.arbolSistemas(d).map(({ s, nivel }) => `<tr data-s="${s.uid}"><td style="padding-left:${8 + nivel * 16}px"><input class="inp mono" data-k="codigo" value="${esc(s.codigo)}" ${ro}></td><td><input class="inp" data-k="nombre" value="${esc(s.nombre)}" ${ro}></td>
        <td><select class="inp" data-k="padre" ${ro}>${opciones(Object.values(d.sistemas).filter(x => x.uid !== s.uid).map(x => [x.uid, x.codigo]), s.padre || '', '— raíz —')}</select></td>
        <td class="num">${Object.values(d.requisitos).filter(r => r.sistema === s.uid).length}</td><td>${admin ? '<button class="btn sm" data-g disabled>Guardar</button>' : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
  if (!admin) return;
  main.querySelector('#masTipo').onclick = () => main.querySelector('#tipos').insertAdjacentHTML('beforeend', '<tr><td><input class="inp mono" data-t="codigo"></td><td><input class="inp" data-t="nombre"></td></tr>');
  main.querySelector('#gcfg').onclick = async () => {
    const tipos = [...main.querySelectorAll('#tipos tr')].map(tr => ({ codigo: tr.querySelector('[data-t=codigo]').value.trim().toUpperCase(), nombre: tr.querySelector('[data-t=nombre]').value.trim() })).filter(t => t.codigo && t.nombre);
    if (new Set(tipos.map(t => t.codigo)).size !== tipos.length) return toast('Hay códigos de tipo repetidos', 'err');
    const fases = main.querySelector('#fases').value.split('\n').map(x => x.trim()).filter(Boolean); if (!fases.length) return toast('Indica al menos una fase', 'err');
    const n = k => { const v = Number(String(main.querySelector(`[data-rd="${k}"]`).value).replace(',', '.')); return isFinite(v) ? v : 0; }, u = k => main.querySelector(`[data-rd="${k}"]`).value.trim();
    const redaccion = { tol: { acc: n('tol.acc'), lim: n('tol.lim') }, swapTol: { acc: n('swapTol.acc'), lim: n('swapTol.lim') },
      crecimiento: { Estimado: n('crecimiento.Estimado'), Calculado: n('crecimiento.Calculado'), Medido: n('crecimiento.Medido') }, unidades: { size: u('unidades.size') || 'L', weight: u('unidades.weight') || 'kg', power: u('unidades.power') || 'W' } };
    await C.sync.config({ ...cfg, tipos, fases, separacion: main.querySelector('#sep').checked, redaccion }, undefined);
    toast('Configuración guardada; se publicará');
  };
  main.querySelectorAll('[data-s]').forEach(tr => {
    const b = tr.querySelector('[data-g]'); tr.querySelectorAll('input,select').forEach(i => i.addEventListener('input', () => b.disabled = false));
    b.onclick = async () => { const s = { ...d.sistemas[tr.dataset.s] }; tr.querySelectorAll('[data-k]').forEach(i => s[i.dataset.k] = i.value || (i.dataset.k === 'padre' ? null : ''));
      if (Object.values(d.sistemas).some(x => x.uid !== s.uid && x.codigo === s.codigo)) return toast('Código de sistema repetido', 'err');
      await C.sync.guardar('sistemas', s); toast('Sistema guardado'); };
  });
  main.querySelector('#nsis').onclick = () => modal(`<h2>Nuevo sistema</h2><div class="grid3"><label class="f"><span>Código</span><input class="inp mono" id="c"></label><label class="f"><span>Nombre</span><input class="inp" id="n"></label>
    <label class="f"><span>Padre</span><select class="inp" id="p">${opciones(Object.values(d.sistemas).map(x => [x.uid, x.codigo]), '', '— raíz —')}</select></label></div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-cerrar>Cancelar</button><button class="btn primary" id="ok">Crear</button></div>`,
    (box, cerrar) => box.querySelector('#ok').onclick = async () => {
      const codigo = box.querySelector('#c').value.trim().toUpperCase(), nombre = box.querySelector('#n').value.trim();
      if (!codigo || !nombre) return toast('Código y nombre son obligatorios', 'err');
      if (Object.values(d.sistemas).some(x => x.codigo === codigo)) return toast('Ese código ya existe', 'err');
      cerrar(); await C.sync.guardar('sistemas', M.sistemaNuevo({ codigo, nombre, padre: box.querySelector('#p').value || null }));
    });
}
