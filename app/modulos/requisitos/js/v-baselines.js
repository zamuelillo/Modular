/* Pestaña Baselines: propuestas (todos los activos) y baselines cerradas (solo aprobados, con hash). */
import * as B from './baselines.js';
import { esc, toast, confirmar, fecha, chipEstado, descargar } from './ui.js';

let cache = { k: '', lista: [], abierta: null };
const puede = C => C.puede('autoridad') || C.puede('admin');

export async function vistaBaselines(main, C) {
  const d = C.d, alm = C.sync.carpeta;
  main.innerHTML = `<div class="view"><h2>Baselines</h2>
    <p class="muted">Una <b>propuesta</b> recoge todos los requisitos activos con su estado y se puede regenerar. Al <b>cerrarla</b> se congelan solo los requisitos aprobados en ese momento, sellados con hash: la baseline cerrada ya no cambia y V&amp;V la ve como vigente. Las crean y cierran la autoridad competente y el administrador.</p>
    ${puede(C) ? `<div class="card"><h3>Nueva propuesta</h3><div class="grid3"><label class="f"><span>Nombre</span><input class="inp" id="bn" placeholder="PDR, CDR, Cualificación…"></label><label class="f" style="grid-column:span 2"><span>Descripción</span><input class="inp" id="bd"></label></div>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="bnew">Crear propuesta con los ${Object.values(d.requisitos).filter(r => r.estado !== 'Eliminado' && r.estado !== 'Rechazado').length} requisitos activos</button></div></div>` : ''}
    <div id="bl" class="empty">Leyendo baselines…</div></div>`;
  const nb = main.querySelector('#bnew'); if (nb) nb.onclick = async () => {
    const nombre = main.querySelector('#bn').value.trim(); if (!nombre) return toast('Pon un nombre a la baseline', 'err');
    try { const b = await B.proponer(C.io, alm, d, { proyecto: { codigo: C.codigoProyecto(), nombre: C.nombreProyecto() }, nombre, descripcion: main.querySelector('#bd').value.trim(), por: C.nombre(), cuenta: C.ident.cuenta }); await C.sync.evento({ tipo: 'baseline', detalle: `Propuesta de baseline «${nombre}» (${b.requisitos.length} requisitos)` }); toast('Propuesta creada'); cache.abierta = b.id; vistaBaselines(main, C); }
    catch (e) { toast(e.message, 'err'); }
  };
  cache.lista = await B.listar(C.io, alm);
  const vig = B.vigente(cache.lista), el = main.querySelector('#bl');
  if (!el) return;
  if (!cache.lista.length) { el.outerHTML = '<p class="muted">Todavía no hay baselines.</p>'; return; }
  const ok = await Promise.all(cache.lista.map(B.verificar));
  el.outerHTML = cache.lista.map((b, i) => {
    const c = B.comparar(b, d), abierta = cache.abierta === b.id, cerrada = b.estado === 'cerrada';
    const res = c.iguales ? '<span class="muted small">Igual que la versión actual</span>' : `<span class="small">Desde entonces: ${[c.nuevos.length && `${c.nuevos.length} nuevos`, c.cambiados.length && `${c.cambiados.length} cambiados`, c.eliminados.length && `${c.eliminados.length} fuera`, c.estado.length && `${c.estado.length} cambios de estado`].filter(Boolean).join(' · ')}</span>`;
    return `<div class="card" style="margin-top:10px;${cerrada ? 'border-left:4px solid var(--ok)' : ''}"><div class="row"><h3 style="flex:1">${esc(b.nombre)} ${cerrada ? `<span class="est" style="--c:var(--ok)">Cerrada${b === vig ? ' · vigente' : ''}</span>` : '<span class="est" style="--c:var(--pend)">Propuesta</span>'}</h3>
        <button class="btn sm" data-ver="${esc(b.id)}">${abierta ? 'Ocultar' : 'Ver'}</button>
        ${!cerrada && puede(C) ? `<button class="btn sm" data-reg="${esc(b.id)}">Regenerar</button><button class="btn sm primary" data-cerrar="${esc(b.id)}">Cerrar baseline</button>` : ''}
        <button class="btn sm ghost" data-csv="${i}">CSV</button><button class="btn sm ghost" data-json="${i}">JSON</button></div>
      <p class="muted small" style="margin:2px 0">${esc(b.descripcion || '')} ${cerrada ? `Cerrada ${fecha(b.cerrada)} por ${esc(b.cerradaPor)}` : `Propuesta ${fecha(b.actualizada)} por ${esc(b.por)}`} · almacén r${b.revisionAlmacen} · ${b.requisitos.length} requisitos${cerrada ? ` · ${(b.excluidos || []).length} activos no aprobados quedaron fuera` : ''}${b.hash ? ` · hash <span class="mono">${esc(b.hash.slice(0, 12))}</span>${ok[i] ? '' : ' <b style="color:var(--fail)">no coincide: el fichero se ha modificado</b>'}` : ''}</p>
      ${res}
      ${abierta ? detalle(b, c) : ''}</div>`;
  }).join('');
  main.querySelectorAll('[data-ver]').forEach(x => x.onclick = () => { cache.abierta = cache.abierta === x.dataset.ver ? null : x.dataset.ver; vistaBaselines(main, C); });
  main.querySelectorAll('[data-reg]').forEach(x => x.onclick = async () => { const b = cache.lista.find(y => y.id === x.dataset.reg); try { await B.proponer(C.io, alm, d, { id: b.id, nombre: b.nombre, descripcion: b.descripcion, por: C.nombre(), cuenta: C.ident.cuenta }); toast('Propuesta regenerada con la versión actual'); vistaBaselines(main, C); } catch (e) { toast(e.message, 'err'); } });
  main.querySelectorAll('[data-cerrar]').forEach(x => x.onclick = async () => {
    const b = cache.lista.find(y => y.id === x.dataset.cerrar), act = Object.values(d.requisitos).filter(r => r.estado !== 'Eliminado' && r.estado !== 'Rechazado'), apr = act.filter(r => r.estado === 'Aprobado');
    const res = await confirmar(`Cerrar «${b.nombre}»`, `Se congelan los <b>${apr.length}</b> requisitos aprobados de la versión actual (r${d.revision}); ${act.length - apr.length} activos sin aprobar quedan fuera. Una baseline cerrada no se puede modificar.`, { boton: 'Cerrar baseline', comentario: true });
    if (!res) return;
    try { const c = await B.cerrar(C.io, alm, d, b.id, { por: C.nombre(), cuenta: C.ident.cuenta, comentario: res.comentario }); await C.sync.evento({ tipo: 'baseline', detalle: `Baseline cerrada «${b.nombre}»: ${c.requisitos.length} requisitos aprobados · hash ${c.hash.slice(0, 12)}`, comentario: res.comentario }); toast('Baseline cerrada'); vistaBaselines(main, C); }
    catch (e) { toast(e.message, 'err'); }
  });
  main.querySelectorAll('[data-csv]').forEach(x => x.onclick = () => { const b = cache.lista[+x.dataset.csv]; descargar(C.io, `baseline-${b.id}.csv`, B.csv(b), 'text/csv'); });
  main.querySelectorAll('[data-json]').forEach(x => x.onclick = () => { const b = cache.lista[+x.dataset.json]; descargar(C.io, `baseline-${b.id}.json`, JSON.stringify(b, null, 1), 'application/json'); });
  main.querySelectorAll('[data-r]').forEach(a => a.onclick = ev => { ev.preventDefault(); const r = Object.values(d.requisitos).find(y => y.id === a.dataset.r); if (r) C.irA('requisitos', r.uid); });
}
function detalle(b, c) {
  const lnk = id => `<a href="#" class="mono" data-r="${esc(id)}">${esc(id)}</a>`;
  const bloque = (t, xs, f) => xs.length ? `<h4 style="margin-top:10px">${t} (${xs.length})</h4><div class="small">${xs.map(f).join('<br>')}</div>` : '';
  return `${bloque('Cambiados desde la baseline', c.cambiados, x => `${lnk(x.id)} rev ${x.de} → ${x.a} · ${esc(x.campos.join(', '))}`)}
    ${bloque('Nuevos', c.nuevos, x => `${lnk(x.id)} ${esc(x.titulo)} · ${esc(x.estado)}`)}
    ${bloque('Fuera de la versión actual', c.eliminados, x => `<span class="mono">${esc(x.id)}</span> ${esc(x.titulo)} · ${esc(x.estado)}`)}
    ${bloque('Cambios de estado', c.estado, x => `${lnk(x.id)} ${esc(x.de)} → ${esc(x.a)}${x.fuera ? ' <span class="muted">(quedó fuera al cerrar)</span>' : ''}`)}
    <h4 style="margin-top:10px">Contenido (${b.requisitos.length})</h4><table class="t"><thead><tr><th>Id</th><th>Rev</th><th>Estado</th><th>Nivel</th><th>Título</th><th>Planes VV</th></tr></thead><tbody>
    ${b.requisitos.map(r => `<tr><td>${lnk(r.id)}</td><td>${r.rev}</td><td>${chipEstado(r.estado)}</td><td>${esc(r.nivel)}</td><td>${esc(r.titulo)}</td><td class="small">${r.planes.map(p => `${esc(p.metodo)} · MOC ${esc(p.moc ?? '—')}`).join('<br>')}</td></tr>`).join('')}</tbody></table>`;
}
