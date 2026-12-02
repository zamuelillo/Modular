import { exponer } from './global.js';
import * as __este from './45-adjuntos.js';
import {
  S, UI, persist, // 02-estado.js
  esc, // 03-utilidades.js
  askConfirm, // 09-gestion.js
  markDirty, // 08-indices.js
  renderAll, // 10-render.js
  curAuthor, toast, // 30-cripto.js
  encId, // 40-sync.js
  DESK, deskProyecto, // 41-escritorio.js
  vincIo, // 42-vinculo.js
} from './vv.js';
exponer(__este);
/* ---------- Adjuntos de actividades y ejecuciones: fotos, vídeos, logs… y enlaces ----------
   Un fichero se copia a la adjCarpeta del proyecto (vv/adjuntos/<actividad o ejecución>/) con su huella SHA-256; un enlace
   (URL o ruta de red) solo se guarda. En el escritorio se abren con su programa (complemento opener de Tauri); en la
   demostración del navegador el fichero se guarda en la adjCarpeta simulada (hasta 5 MB) y se descarga para verlo. */
const ADJ_MAX_DEMO = 5 * 1024 * 1024;
const adjObjDe = (tipo, id) => tipo === 'act' ? S.ensayos.find(t => t.id === id) : S.ejecuciones.find(e => e.id === id);
const adjIcono = a => a.tipo === 'enlace' ? '🔗' : /\.(png|jpe?g|gif|bmp|webp|svg|heic)$/i.test(a.nombre) ? '🖼' : /\.(mp4|mov|avi|mkv|webm)$/i.test(a.nombre) ? '🎬' : /\.(log|txt|csv|json|xml|bin|dat|ulg|tlog)$/i.test(a.nombre) ? '📄' : '📎';
const adjTam = b => b == null ? '' : b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const adjHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const adjB64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const adjUnir = (P, r) => (P.replace(/[\\/]+$/, '') + '/' + r).replace(/\//g, P.includes('\\') ? '\\' : '/');

export function adjuntosHTML(tipo, o, bloqueado) {
  const lista = o.adjuntos || [], id = esc(o.id), k = `${tipo}:${o.id}`;
  return `<div class="sec adjuntos" data-adj="${esc(k)}"><h3>Adjuntos${lista.length ? ` · ${lista.length}` : ''}</h3>
    ${lista.length ? `<ul class="adjl">${lista.map((a, i) => `<li><span aria-hidden="true">${adjIcono(a)}</span> <button class="lnk" data-accion="adjAbrir('${tipo}','${id}',${i})" title="${a.tipo === 'enlace' ? esc(a.url) : 'Abrir con su programa'}">${esc(a.nombre)}</button>
      <span class="muted" style="font-size:12px">${a.tipo === 'enlace' ? 'enlace' : `${adjTam(a.bytes)}${a.sha256 ? ` · SHA-256 ${a.sha256.slice(0, 12)}…` : ''}`} · ${esc(a.autor || '')} ${esc((a.fecha || '').slice(0, 10))}</span>
      ${bloqueado ? '' : `<button class="btn sm" data-accion="adjQuitar('${tipo}','${id}',${i})" aria-label="Quitar ${esc(a.nombre)}">Quitar</button>`}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0;font-size:13px">Sin adjuntos: fotos, vídeos, logs, informes o enlaces a ellos.</p>'}
    ${bloqueado ? '' : UI.adjEnlace === k ? `<div class="toolbar" style="flex-wrap:wrap"><input class="inp" id="adj-url" aria-label="Dirección del enlace" placeholder="https://… o \\\\servidor\\adjCarpeta\\fichero" style="flex:2;min-width:220px"><input class="inp" id="adj-nom" aria-label="Nombre del enlace" placeholder="Nombre (opcional)" style="flex:1;min-width:140px"><button class="btn sm primary" data-accion="adjGuardarEnlace('${tipo}','${id}')">Añadir enlace</button><button class="btn sm" data-accion="uiPon('adjEnlace',null)">Cancelar</button></div>`
      : `<div class="toolbar"><button class="btn sm" data-accion="adjFicheros('${tipo}','${id}')">Adjuntar ficheros…</button><button class="btn sm" data-accion="uiPon('adjEnlace','${esc(k)}')">Añadir enlace</button></div>`}</div>`;
}
async function adjGuardarEn(o, a) { (o.adjuntos = o.adjuntos || []).push(Object.assign({ autor: curAuthor(), fecha: new Date().toISOString() }, a)); persist(); renderAll(); }
const adjCarpeta = (tipo, o) => `vv/adjuntos/${tipo === 'act' ? 'actividades' : 'ejecuciones'}/${encId(o.id)}`;

export async function adjFicheros(tipo, id) {
  const o = adjObjDe(tipo, id); if (!o) return;
  if (DESK.on) {
    try {
      const sel = await window.__TAURI__.dialog.open({ multiple: true, title: 'Adjuntar ficheros' }); if (!sel) return;
      const P = await deskProyecto(); if (!P) return toast('No hay adjCarpeta de proyecto abierta.');
      for (const de of [].concat(sel)) {
        const nombre = String(de).split(/[\\/]/).pop(), rel = `${adjCarpeta(tipo, o)}/${Date.now().toString(36)}-${nombre}`;
        const r = await window.__TAURI__.core.invoke('adjuntar', { de: String(de), destino: adjUnir(P, rel) });
        await adjGuardarEn(o, { tipo: 'fichero', nombre, ruta: rel, sha256: r.sha256, bytes: r.bytes });
      }
      toast('Adjuntos copiados a la adjCarpeta del proyecto.');
    } catch (e) { toast('No se pudo adjuntar: ' + (e.message || e)); }
    return;
  }
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.hidden = true; document.body.appendChild(inp);
  inp.onchange = async () => {
    try {
      const io = await vincIo(), P = await deskProyecto();
      for (const f of inp.files) {
        if (f.size > ADJ_MAX_DEMO) { toast(`«${f.name}» supera 5 MB: en la demostración del navegador añade un enlace en su lugar.`); continue; }
        const buf = await f.arrayBuffer(), rel = `${adjCarpeta(tipo, o)}/${Date.now().toString(36)}-${f.name}.b64`;
        if (io && P) await io.escribir(adjUnir(P, rel), adjB64(buf));
        await adjGuardarEn(o, { tipo: 'fichero', nombre: f.name, ruta: rel, sha256: adjHex(await crypto.subtle.digest('SHA-256', buf)), bytes: f.size, mime: f.type || '' });
      }
    } catch (e) { toast('No se pudo adjuntar: ' + (e.message || e)); }
    inp.remove();
  };
  inp.click();
}
export async function adjGuardarEnlace(tipo, id) {
  const o = adjObjDe(tipo, id), url = (document.getElementById('adj-url')?.value || '').trim(); if (!o || !url) return;
  if (!/^(https?:\/\/|\\\\|[a-zA-Z]:[\\/]|\/)/.test(url)) return toast('Escribe una dirección web (https://…) o una ruta de red o de disco.');
  const nombre = (document.getElementById('adj-nom')?.value || '').trim() || url.split(/[\\/]/).filter(Boolean).pop() || url;
  UI.adjEnlace = null; await adjGuardarEn(o, { tipo: 'enlace', nombre, url });
}
export async function adjAbrir(tipo, id, i) {
  const o = adjObjDe(tipo, id), a = o && (o.adjuntos || [])[i]; if (!a) return;
  const T = window.__TAURI__;
  try {
    if (a.tipo === 'enlace') {
      if (/^https?:\/\//i.test(a.url)) { if (T?.opener) return T.opener.openUrl(a.url); return void window.open(a.url, '_blank', 'noopener'); }
      if (T?.opener) return T.opener.openPath(a.url);
      await navigator.clipboard?.writeText(a.url).catch(() => {}); return toast('Ruta copiada al portapapeles: ábrela desde el explorador de archivos.');
    }
    const P = await deskProyecto();
    if (DESK.on && T?.opener) return T.opener.openPath(adjUnir(P, a.ruta));
    const io = await vincIo(), l = await io.leer(adjUnir(P, a.ruta)); if (!l) return toast('El fichero ya no está en la adjCarpeta del proyecto.');
    const bin = atob(l.texto.trim()), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const url = URL.createObjectURL(new Blob([u], { type: a.mime || 'application/octet-stream' })), el = document.createElement('a');
    el.href = url; el.download = a.nombre; document.body.appendChild(el); el.click(); setTimeout(() => { URL.revokeObjectURL(url); el.remove(); }, 4000);
  } catch (e) { toast('No se pudo abrir: ' + (e.message || e)); }
}
export async function adjQuitar(tipo, id, i) {
  const o = adjObjDe(tipo, id), a = o && (o.adjuntos || [])[i]; if (!a) return;
  if (!await askConfirm({ titulo: 'Quitar el adjunto', texto: a.tipo === 'enlace' ? `Se quita el enlace «${a.nombre}».` : `Se quita «${a.nombre}» de la lista. El fichero se conserva en la adjCarpeta del proyecto.`, accion: 'Quitar' })) return;
  o.adjuntos.splice(i, 1); persist(); renderAll();
}

/* ---------- Resumen de Configuración (Árbitro SWaP): elementos y variaciones aplicadas, para «depende de» y re-verificación ---------- */
let cfgUlt="";
export async function cfgCargar(){
  try{const io=await vincIo(), P=await deskProyecto(); if(!io||!P) return; const CF=await import("../../configuracion/js/publico.js"); const r=await CF.leerResumen(io,P);
    const j=r?JSON.stringify([r.revision,(r.cambios||[]).length,(r.elementos||[]).length]):""; if(j===cfgUlt) return; cfgUlt=j; window.__VV_CFG=r||null; markDirty(); renderAll();}
  catch(e){/* sin módulo de Configuración o sin resumen todavía */}
}
