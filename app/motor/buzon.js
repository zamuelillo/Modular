/* =====================================================================
   Buzón del proyecto, el mismo en Requisitos y en V&V.
   Hilos: peticiones de verificación (Requisitos → V&V), solicitudes de cambio (V&V → Requisitos) y notas libres,
   con su respuesta y los comentarios de cualquier usuario (también en solo lectura).
   Lo que escribe un módulo es novedad para todos los usuarios del otro hasta que alguien de ese módulo lo marque
   como leído, responda o comente; un comentario nuevo del otro lado vuelve a avisar. El estado es del módulo,
   no de cada persona, y está en la carpeta del proyecto. La pestaña Actividad muestra las asignaciones del otro módulo.
   Se monta con crearBuzon(o) y la app coloca o.boton en su cabecera.
   ===================================================================== */
import * as V from './vinculo.js';

const ESTILO = `
.vbz-btn{position:relative;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line,#d3dcdb);background:var(--surface,#fff);color:var(--ink,#142120);border-radius:7px;padding:4px 8px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}
.vbz-btn:hover{border-color:var(--accent,#0d6870)}
.vbz-btn svg{width:18px;height:18px}
.vbz-btn.btn.sm{padding:3px 8px;font-size:12px;line-height:inherit;border-radius:6px;gap:0}
.vbz-btn.btn.sm svg{width:15px;height:1.45em;display:block}
.vbz-btn .vbz-bl{display:inline-block;width:0;overflow:hidden}
.vbz-btn .vbz-n{position:absolute;top:-7px;right:-8px;min-width:18px;height:18px;border-radius:9px;background:var(--fail,#cc2d27);color:#fff;font-size:11px;font-weight:700;display:inline-grid;place-items:center;padding:0 5px}
.vbz-btn .vbz-n[hidden]{display:none}
.vbz-scrim{position:fixed;inset:0;background:rgba(8,15,14,.32);z-index:88}
.vbz-panel{position:fixed;top:0;right:0;bottom:0;width:min(560px,100%);background:var(--surface,#fff);color:var(--ink,#142120);border-left:1px solid var(--line,#d3dcdb);z-index:89;display:flex;flex-direction:column;box-shadow:-10px 0 30px rgba(0,0,0,.14);font-family:var(--body,system-ui);font-size:14px;line-height:1.45}
.vbz-hd{display:flex;align-items:center;gap:8px;padding:14px 16px 10px;border-bottom:1px solid var(--line,#d3dcdb)}
.vbz-hd h2{margin:0;font-family:var(--display,inherit);font-size:19px;flex:1}
.vbz-x{all:unset;cursor:pointer;font-size:22px;line-height:1;padding:2px 8px;border-radius:6px;color:var(--muted,#566766)}
.vbz-x:hover{background:var(--surface2,#f5f8f8)}
.vbz-tabs{display:flex;gap:2px;padding:0 10px;border-bottom:1px solid var(--line,#d3dcdb);overflow-x:auto}
.vbz-tabs button{all:unset;cursor:pointer;padding:9px 8px 7px;border-bottom:3px solid transparent;color:var(--muted,#566766);font-size:13.5px;white-space:nowrap}
.vbz-tabs button[aria-selected=true]{color:var(--ink,#142120);border-bottom-color:var(--accent,#0d6870);font-weight:600}
.vbz-tabs .c{font-size:11px;margin-left:5px;background:var(--surface2,#eef2f2);border-radius:9px;padding:0 6px}
.vbz-body{flex:1;overflow-y:auto;padding:12px 14px 30px;display:grid;gap:10px;align-content:start}
.vbz-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.vbz-bar .sp{flex:1}
.vbz-b{border:1px solid var(--line,#d3dcdb);background:var(--surface,#fff);color:inherit;border-radius:7px;padding:5px 11px;font:inherit;font-size:13px;cursor:pointer}
.vbz-b:hover{border-color:var(--accent,#0d6870)}
.vbz-b.p{background:var(--accent,#0d6870);border-color:var(--accent,#0d6870);color:#fff;font-weight:600}
.vbz-b:disabled{opacity:.5;cursor:not-allowed}
.vbz-h{border:1px solid var(--line,#d3dcdb);border-radius:10px;background:var(--surface,#fff);overflow:hidden}
.vbz-h.nuevo{border-left:4px solid var(--accent,#0d6870)}
.vbz-hh{all:unset;box-sizing:border-box;display:grid;gap:3px;width:100%;padding:10px 12px;cursor:pointer}
.vbz-hh:hover{background:var(--surface2,#f5f8f8)}
.vbz-hh>span{min-width:0}
.vbz-l1{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--muted,#566766);min-width:0}
.vbz-l1 .dir{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.vbz-l1 .fecha{margin-left:auto;white-space:nowrap;flex:none}
.vbz-est{display:flex;gap:5px;flex-wrap:wrap}
.vbz-est:empty{display:none}
.vbz-l2{font-weight:600}
.vbz-l3{font-size:13px;color:var(--muted,#566766);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vbz-t{white-space:nowrap;flex:none;font-size:11.5px;font-weight:600;border-radius:999px;padding:1px 8px;border:1px solid var(--line,#d3dcdb);color:var(--ink,#142120)}
.vbz-t.pet{border-color:color-mix(in srgb,var(--pend,#3a62c8) 50%,transparent);background:color-mix(in srgb,var(--pend,#3a62c8) 12%,transparent)}
.vbz-t.cam{border-color:color-mix(in srgb,var(--warn,#c27300) 50%,transparent);background:color-mix(in srgb,var(--warn,#c27300) 12%,transparent)}
.vbz-t.not{background:var(--surface2,#f5f8f8)}
.vbz-e{white-space:nowrap;flex:none;font-size:11.5px;border-radius:999px;padding:1px 8px;background:var(--surface2,#eef2f2);color:var(--ink,#142120)}
.vbz-e.pend{background:color-mix(in srgb,var(--fail,#cc2d27) 14%,transparent);color:var(--fail,#cc2d27);font-weight:600}
.vbz-e.ok{background:color-mix(in srgb,var(--ok,#1d8749) 14%,transparent);color:var(--ok,#1d8749)}
.vbz-e.nuevo{background:var(--accent,#0d6870);color:#fff;font-weight:600}
.vbz-e.fuera{background:transparent;border:1px dashed var(--line,#d3dcdb);color:var(--muted,#566766)}
.vbz-it.leido{background:transparent;border-style:dashed;padding:4px 10px}
.vbz-dot{width:8px;height:8px;border-radius:50%;background:var(--accent,#0d6870);display:inline-block}
.vbz-mono{font-family:var(--mono,ui-monospace,monospace);font-size:12px}
.vbz-hilo{border-top:1px solid var(--line,#d3dcdb);padding:10px 12px;display:grid;gap:8px;background:var(--surface2,#f7f9f9)}
.vbz-it{display:grid;gap:2px;padding:8px 10px;border-radius:8px;background:var(--surface,#fff);border:1px solid var(--line,#d3dcdb)}
.vbz-it.resp{border-left:3px solid var(--ok,#1d8749)}
.vbz-it .q{font-size:12px;color:var(--muted,#566766)}
.vbz-it .x{white-space:pre-wrap}
.vbz-acc{display:flex;gap:6px;flex-wrap:wrap}
.vbz-com{display:grid;gap:6px}
.vbz-com textarea,.vbz-f textarea,.vbz-f input,.vbz-f select{width:100%;box-sizing:border-box;border:1px solid var(--line,#d3dcdb);background:var(--surface,#fff);color:inherit;border-radius:7px;padding:6px 9px;font:inherit;font-size:13.5px}
.vbz-f{display:grid;gap:8px;border:1px solid var(--line,#d3dcdb);border-radius:10px;padding:12px;background:var(--surface2,#f7f9f9)}
.vbz-f label{display:grid;gap:3px;font-size:12px;color:var(--muted,#566766)}
.vbz-vacio{color:var(--muted,#566766);padding:20px 4px;text-align:center}
.vbz-act{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;padding:8px 10px;border-bottom:1px solid var(--line,#d3dcdb);font-size:13px}
.vbz-act .q{grid-column:2;font-size:12px;color:var(--muted,#566766)}
.vbz-nota{font-size:12.5px;color:var(--muted,#566766)}
`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bajo = s => String(s || '').toLowerCase();
const fecha = ts => { try { return new Date(ts).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ts || ''; } };
const MOD = { requisitos: 'Requisitos', vv: 'V&V', todos: 'Los dos módulos' };
const TIPO = { peticion: ['Petición de verificación', 'pet'], cambio: ['Solicitud de cambio', 'cam'], nota: ['Nota', 'not'] };
const direccion = m => m.tipo === 'peticion' ? 'Requisitos → V&V' : m.tipo === 'cambio' ? 'V&V → Requisitos' : `${MOD[m.de] || m.de || '—'} → ${MOD[m.para] || 'los dos'}`;
const ESTADO = { atendida: 'Atendida', aceptada: 'Aceptada', rechazada: 'Rechazada', 'no procede': 'No procede' };
const SOBRE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';

/* Cuántos hilos esperan respuesta de este módulo y cuántos son novedad para él (para la pantalla inicial). */
export function contar(mensajes, perfil) {
  return { pendientes: mensajes.filter(m => V.pendienteDe(m, perfil)).length, novedades: mensajes.filter(m => V.novedadPara(m, perfil)).length };
}

export function crearBuzon(o) {
  if (!document.getElementById('vbz-css')) { const st = document.createElement('style'); st.id = 'vbz-css'; st.textContent = ESTILO; document.head.appendChild(st); }
  const S = { abierto: false, filtro: null, exp: null, nuevo: false, visto: null, pendRender: false };
  const conRol = () => (o.conRol ? !!o.conRol() : true);
  const NOM = MOD[o.perfil], NOM_OTRO = MOD[o.perfil === 'vv' ? 'requisitos' : 'vv'];
  const boton = document.createElement('button');
  boton.className = 'vbz-btn btn sm' + (o.claseBoton ? ' ' + o.claseBoton : ''); boton.type = 'button'; boton.title = 'Mensajes del proyecto entre Requisitos y V&V';
  boton.innerHTML = `<span class="vbz-bl">&#8203;</span>${SOBRE}<b class="vbz-n" hidden></b>`;
  boton.onclick = () => abrir();
  let raiz = null;
  const me = () => o.ident()?.cuenta || '';
  const ms = () => (o.mensajes() || []);
  const hilos = () => {
    const M = ms();
    const pend = M.filter(m => V.pendienteDe(m, o.perfil)), nuevos = M.filter(m => V.novedadPara(m, o.perfil)), mios = M.filter(m => bajo(m.cuenta) === bajo(me()));
    return { M, pend, nuevos, mios };
  };
  function pintarBoton() {
    const h = hilos(), n = h.nuevos.length, b = boton.querySelector('.vbz-n');
    b.hidden = !n; b.textContent = n; boton.setAttribute('aria-label', `Mensajes: ${n} novedades para ${NOM}, ${h.pend.length} pendientes de respuesta`);
    boton.title = n ? `${n} mensaje${n > 1 ? 's' : ''} nuevo${n > 1 ? 's' : ''} para ${NOM}` : 'Mensajes del proyecto entre Requisitos y V&V';
  }
  function avisarNuevos() {
    const M = ms(); if (!M.length && S.visto == null) { S.visto = ''; return; }
    const max = M.reduce((a, m) => { const t = String(V.actividad(m).ts); return t > a ? t : a; }, '');
    if (S.visto != null && S.visto !== '') {
      const nuevos = M.filter(m => { const a = V.actividad(m); return String(a.ts) > S.visto && bajo(a.cuenta) !== bajo(me()); });
      if (nuevos.length && o.toast) { const a = V.actividad(nuevos[0]); o.toast(nuevos.length === 1 ? `Mensaje nuevo de ${a.por || 'alguien'}: ${(a.texto || nuevos[0].texto || '').slice(0, 70)}` : `${nuevos.length} mensajes nuevos`); }
    }
    S.visto = max || S.visto || '';
  }
  async function marcarLeido(lista) {
    if (!conRol()) return o.toast && o.toast(`Lo marca como leído alguien con rol en ${NOM}; tú puedes comentar.`);
    for (const m of lista) await V.marcarLeido(o.io(), o.P(), m.uid, { perfil: o.perfil, por: o.nombre(), cuenta: me() });
    await o.recargar(); render();
  }

  function abrir(filtro) {
    S.filtro = filtro || (hilos().nuevos.length ? 'nuevos' : S.filtro || 'pend');
    if (!raiz) { raiz = document.createElement('div'); document.body.appendChild(raiz); }
    S.abierto = true; render();
    document.addEventListener('keydown', esc_);
  }
  function cerrar() { S.abierto = false; if (raiz) raiz.innerHTML = ''; document.removeEventListener('keydown', esc_); pintarBoton(); }
  function esc_(e) { if (e.key === 'Escape' && S.abierto) { e.stopPropagation(); cerrar(); } }
  const escribiendo = () => { const a = document.activeElement; return raiz && a && raiz.contains(a) && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName) && (a.value || '').trim(); };

  function hiloHTML(m, h) {
    const [t, c] = TIPO[m.tipo] || [m.tipo, 'not'], abierto = S.exp === m.uid, nuevo = h.nuevos.includes(m), fuera = V.novedadPara(m, o.perfil === 'vv' ? 'requisitos' : 'vv'), pend = V.pendienteDe(m, o.perfil), a = V.actividad(m);
    const est = m.respuesta ? `<span class="vbz-e ${m.respuesta.estado === 'rechazada' || m.respuesta.estado === 'no procede' ? '' : 'ok'}">${esc(ESTADO[m.respuesta.estado] || m.respuesta.estado)}</span>` : m.tipo !== 'nota' ? `<span class="vbz-e${pend ? ' pend' : ''}">${pend ? 'Por responder' : 'Esperando respuesta'}</span>` : '';
    const req = o.etiquetaReq ? o.etiquetaReq(m) : (m.requisitoId || '');
    const titulo = m.tipo === 'nota' ? (m.asunto || 'Nota') : m.tipo === 'peticion' ? `${m.metodo === 'A' ? 'Análisis' : m.metodo === 'I' ? 'Inspección' : m.metodo === 'D' ? 'Demostración' : 'Ensayo'} para ${req}` : `Cambio en ${req}`;
    let html = `<div class="vbz-h${nuevo ? ' nuevo' : ''}" data-h="${esc(m.uid)}"><button class="vbz-hh" data-tog="${esc(m.uid)}" aria-expanded="${abierto}">
      <span class="vbz-l1"><span class="vbz-t ${c}">${esc(t)}</span><span class="dir">${esc(direccion(m))}</span><span class="fecha">${esc(fecha(a.ts))}</span></span>
      <span class="vbz-est">${nuevo ? `<span class="vbz-e nuevo">Nuevo para ${esc(NOM)}</span>` : ''}${est}${fuera ? `<span class="vbz-e fuera" title="Nadie de ${esc(NOM_OTRO)} lo ha leído ni respondido todavía">Sin leer en ${esc(NOM_OTRO)}</span>` : ''}</span>
      <span class="vbz-l2">${esc(titulo)}${m.tipo === 'nota' && req ? ` <span class="vbz-mono">${esc(req)}</span>` : ''}</span>
      ${abierto ? '' : `<span class="vbz-l3">${esc(a.por || m.por || '')}: ${esc(a.texto || m.texto || (m.respuesta && a === m.respuesta ? ESTADO[m.respuesta.estado] : '') || '')}${(m.comentarios || []).length ? ` · ${(m.comentarios || []).length} comentario${m.comentarios.length > 1 ? 's' : ''}` : ''}</span>`}</button>`;
    if (abierto) {
      const it = [`<div class="vbz-it"><span class="q">${esc(m.por || m.cuenta || '')} · ${esc(fecha(m.ts))}${m.rev != null ? ` · sobre la rev ${esc(m.rev)}` : ''}</span><span class="x">${esc(m.texto || '')}</span></div>`];
      const todos = [...(m.respuesta ? [{ ...m.respuesta, _k: 'r' }] : []), ...(m.comentarios || []), ...(m.leidos || []).map(l => ({ ...l, _k: 'l' }))].sort((x, y) => String(x.ts).localeCompare(String(y.ts)));
      const mod = x => MOD[x.perfil] ? ` (${MOD[x.perfil]})` : '';
      for (const x of todos) it.push(x._k === 'r'
        ? `<div class="vbz-it resp"><span class="q">Respuesta · ${esc(x.por || '')}${esc(mod(x))} · ${esc(fecha(x.ts))}</span><span><b>${esc(ESTADO[x.estado] || x.estado)}</b>${x.ensayo ? ` · <span class="vbz-mono">${esc(x.ensayo)}</span>` : ''}</span>${x.texto ? `<span class="x">${esc(x.texto)}</span>` : ''}</div>`
        : x._k === 'l' ? `<div class="vbz-it leido"><span class="q">Leído en ${esc(MOD[x.perfil] || x.perfil)} por ${esc(x.por || '')} · ${esc(fecha(x.ts))}</span></div>`
          : `<div class="vbz-it"><span class="q">${esc(x.por || '')}${esc(mod(x))}${x.rol === false ? ' · sin rol' : ''} · ${esc(fecha(x.ts))}</span><span class="x">${esc(x.texto)}</span></div>`);
      const acc = [...(nuevo ? [{ etiqueta: 'Marcar como leído', leido: true, deshabilitada: conRol() ? null : `Lo marca alguien con rol en ${NOM}` }] : []), ...((o.acciones ? o.acciones(m) : []) || [])];
      html += `<div class="vbz-hilo">${it.join('')}
        ${acc.length ? `<div class="vbz-acc">${acc.map((x, i) => `<button class="vbz-b${x.primaria ? ' p' : ''}" data-acc="${i}" ${x.deshabilitada ? `disabled title="${esc(x.deshabilitada)}"` : ''}>${esc(x.etiqueta)}</button>`).join('')}</div>` : ''}
        <div class="vbz-com"><textarea rows="2" data-com="${esc(m.uid)}" placeholder="Comentario: avisa a todos los usuarios de ${esc(NOM_OTRO)}"></textarea><div class="vbz-bar"><span class="vbz-nota">Comentas como ${esc(o.nombre())}${conRol() ? '' : ` (sin rol en ${esc(NOM)})`}</span><span class="sp"></span><button class="vbz-b" data-enviar="${esc(m.uid)}">Comentar</button></div></div></div>`;
    }
    return html + '</div>';
  }
  function actividadHTML() {
    const otro = o.perfil === 'vv' ? 'requisitos' : 'vv', E = (o.enlaces() || []).filter(e => e.perfil === otro || (e.baja && e.baja.perfil === otro));
    const ev = [];
    for (const e of E) {
      if (e.perfil === otro) ev.push({ ts: e.ts, txt: `${MOD[otro]} asignó <span class="vbz-mono">${esc(e.ensayo)}</span> a <span class="vbz-mono">${esc(e.requisitoId || '')}</span>`, q: `${e.por || ''}${e.motivo ? ' · ' + e.motivo : ''}` });
      if (e.baja && e.baja.perfil === otro) ev.push({ ts: e.baja.ts, txt: `${MOD[otro]} retiró <span class="vbz-mono">${esc(e.ensayo)}</span> de <span class="vbz-mono">${esc(e.requisitoId || '')}</span>`, q: `${e.baja.por || ''}${e.baja.motivo ? ' · ' + e.baja.motivo : ''}` });
    }
    ev.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
    return ev.length ? `<div>${ev.slice(0, 40).map(x => `<div class="vbz-act"><span class="vbz-mono" style="color:var(--muted)">${esc(fecha(x.ts))}</span><span>${x.txt}</span><span class="q">${esc(x.q)}</span></div>`).join('')}</div>` : `<p class="vbz-vacio">${MOD[otro]} no ha asignado ni retirado actividades todavía.</p>`;
  }
  function nuevoHTML() {
    const rs = (o.requisitos ? o.requisitos() : []) || [];
    return `<div class="vbz-f"><b>Nuevo mensaje</b>
      <label>Asunto<input id="vbz-as" maxlength="140"></label>
      <div><label>Sobre el requisito (opcional)<select id="vbz-rq"><option value="">—</option>${rs.map(r => `<option value="${esc(r.uid)}">${esc(r.id)} · ${esc((r.titulo || '').slice(0, 50))}</option>`).join('')}</select></label></div>
      <label>Mensaje<textarea id="vbz-tx" rows="4"></textarea></label>
      <div class="vbz-bar"><span class="vbz-nota">Para ${esc(NOM_OTRO)}: será novedad para todos sus usuarios hasta que alguien lo lea o responda.</span><span class="sp"></span><button class="vbz-b" id="vbz-can">Cancelar</button><button class="vbz-b p" id="vbz-env">Enviar</button></div></div>`;
  }
  function render() {
    pintarBoton(); if (!S.abierto) return;
    if (escribiendo()) { S.pendRender = true; return; }
    S.pendRender = false;
    const h = hilos(), lista = S.filtro === 'pend' ? h.pend : S.filtro === 'nuevos' ? h.nuevos : S.filtro === 'mios' ? h.mios : h.M;
    const tab = (k, l, n) => `<button role="tab" data-f="${k}" aria-selected="${S.filtro === k}">${l}${n != null ? `<span class="c">${n}</span>` : ''}</button>`;
    raiz.innerHTML = `<div class="vbz-scrim" data-cerrar></div><aside class="vbz-panel" role="dialog" aria-label="Buzón del proyecto">
      <div class="vbz-hd"><h2>Mensajes · ${esc(NOM)}</h2><button class="vbz-x" data-cerrar aria-label="Cerrar">×</button></div>
      <div class="vbz-tabs" role="tablist">${tab('nuevos', 'Novedades', h.nuevos.length)}${tab('pend', 'Pendientes', h.pend.length)}${tab('todos', 'Todos', h.M.length)}${tab('mios', 'Enviados', h.mios.length)}${tab('act', 'Actividad')}</div>
      <div class="vbz-body">
        <div class="vbz-bar"><span class="vbz-nota">${S.filtro === 'nuevos' ? `Lo nuevo de ${esc(NOM_OTRO)} que nadie de ${esc(NOM)} ha leído ni respondido.` : S.filtro === 'pend' ? (o.perfil === 'vv' ? 'Peticiones de Requisitos sin atender.' : 'Solicitudes de cambio de V&amp;V sin responder.') : S.filtro === 'act' ? 'Asignaciones que hace o retira el otro módulo.' : 'Mensajes del proyecto entre los dos módulos.'}</span><span class="sp"></span>${S.filtro !== 'act' && !S.nuevo ? '<button class="vbz-b" id="vbz-nuevo">Nuevo mensaje</button>' : ''}${h.nuevos.length && S.filtro === 'nuevos' ? `<button class="vbz-b" id="vbz-todo" ${conRol() ? '' : `disabled title="Lo marca alguien con rol en ${esc(NOM)}"`}>Marcar todo como leído</button>` : ''}</div>
        ${S.nuevo ? nuevoHTML() : ''}
        ${S.filtro === 'act' ? actividadHTML() : lista.length ? lista.map(m => hiloHTML(m, h)).join('') : `<p class="vbz-vacio">${S.filtro === 'pend' ? 'Nada pendiente.' : S.filtro === 'nuevos' ? 'No hay novedades.' : 'Todavía no hay mensajes.'}</p>`}
      </div></aside>`;
    raiz.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = cerrar);
    raiz.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.filtro = b.dataset.f; render(); });
    raiz.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { const m = h.M.find(x => x.uid === b.dataset.tog); S.exp = S.exp === m.uid ? null : m.uid; render(); });
    const nv = raiz.querySelector('#vbz-nuevo'); if (nv) nv.onclick = () => { S.nuevo = true; render(); raiz.querySelector('#vbz-as')?.focus(); };
    const td = raiz.querySelector('#vbz-todo'); if (td) td.onclick = () => { td.disabled = true; marcarLeido(h.nuevos); };
    const can = raiz.querySelector('#vbz-can'); if (can) can.onclick = () => { S.nuevo = false; raiz.querySelector('#vbz-tx').value = ''; render(); };
    const env = raiz.querySelector('#vbz-env'); if (env) env.onclick = async () => {
      const asunto = raiz.querySelector('#vbz-as').value.trim(), texto = raiz.querySelector('#vbz-tx').value.trim(), para = o.perfil === 'vv' ? 'requisitos' : 'vv', ru = raiz.querySelector('#vbz-rq').value;
      if (!texto) return o.toast && o.toast('Escribe el mensaje');
      const r = ru ? (o.requisitos() || []).find(x => x.uid === ru) : null; env.disabled = true;
      try {
        const m = await V.enviarMensaje(o.io(), o.P(), { tipo: 'nota', de: o.perfil, para, asunto: asunto || (r ? `Sobre ${r.id}` : 'Nota'), requisito: r?.uid || null, requisitoId: r?.id || '', texto, por: o.nombre(), cuenta: me(), rol: conRol() });
        S.nuevo = false; raiz.querySelector('#vbz-tx').value = ''; S.filtro = 'todos'; S.exp = m.uid; await o.recargar(); render(); o.toast && o.toast(`Mensaje enviado a ${NOM_OTRO}`);
      } catch (e) { env.disabled = false; o.toast && o.toast('No se pudo enviar: ' + (e.message || e)); }
    };
    raiz.querySelectorAll('[data-enviar]').forEach(b => b.onclick = async () => {
      const uid = b.dataset.enviar, ta = raiz.querySelector(`[data-com="${uid}"]`), texto = (ta?.value || '').trim();
      if (!texto) return o.toast && o.toast('Escribe el comentario');
      b.disabled = true;
      try { await V.comentar(o.io(), o.P(), uid, { texto, por: o.nombre(), cuenta: me(), perfil: o.perfil, rol: conRol() }); ta.value = ''; await o.recargar(); render(); }
      catch (e) { b.disabled = false; o.toast && o.toast('No se pudo comentar: ' + (e.message || e)); }
    });
    raiz.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { const m = h.M.find(x => x.uid === S.exp); const acc = [...(h.nuevos.includes(m) ? [{ leido: true }] : []), ...((o.acciones ? o.acciones(m) : []) || [])], a = acc[+b.dataset.acc]; if (!a) return; if (a.leido) { b.disabled = true; return marcarLeido([m]); } if (a.cierra !== false) cerrar(); a.fn(m); });
  }
  return {
    boton,
    abrir, cerrar,
    abrirHilo(uid) { S.exp = uid; abrir('todos'); setTimeout(() => raiz?.querySelector(`[data-h="${uid}"]`)?.scrollIntoView({ block: 'center' }), 50); },
    /* Llamar cuando cambian los mensajes o los enlaces (sondeo de la app). */
    actualizar() { avisarNuevos(); render(); },
    pendientes: () => hilos().pend.length,
    novedades: () => hilos().nuevos.length
  };
}
