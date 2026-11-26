/* Buscador (Ctrl K) y tutorial guiado del perfil Requisitos, con el mismo aspecto que en V&V.
   El tutorial es una visita guiada: señala cada parte y explica qué hace, sin modificar nada. */
import * as M from './modelo.js';
import { esc, $ } from './ui.js';

const CSS = `
.gsscrim{position:fixed;inset:0;background:rgba(8,15,14,.5);z-index:40}
.gsearch{position:fixed;top:12vh;left:0;right:0;margin:0 auto;width:min(640px,calc(100% - 16px));z-index:41;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:0 12px 40px rgba(0,0,0,.25);overflow:hidden}
.gsearch>input{width:100%;border:0;border-bottom:1px solid var(--line);padding:12px 14px;font-size:16px;background:var(--surface);color:var(--ink);outline:none}
.gslist{max-height:55vh;overflow-y:auto}
.gsrow{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:8px 12px;cursor:pointer;border-top:1px solid var(--line)}
.gsrow.on{background:color-mix(in srgb,var(--accent) 10%,transparent)}
.gsrow .k{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);width:72px}
.gsrow .x{min-width:0;overflow-wrap:anywhere}
.gsvacio{padding:14px;color:var(--muted)}
.tutring{position:fixed;z-index:60;border:3px solid var(--accent);border-radius:10px;box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 25%,transparent);pointer-events:none;transition:all .2s}
.tutcard{position:fixed;z-index:61;right:16px;bottom:16px;width:min(380px,calc(100vw - 32px));background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:12px 14px;display:grid;gap:8px}
.tuthd{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted)}
.tutbar{height:4px;border-radius:2px;background:var(--surface2);overflow:hidden}.tutbar i{display:block;height:100%;background:var(--accent);transition:width .3s}
.tutt{font-size:15px}.tutx{margin:0;font-size:13.5px;line-height:1.45}
.tutlist{display:grid;gap:8px}.tutlist .it{display:flex;gap:10px;align-items:center;justify-content:space-between;border:1px solid var(--line);border-radius:8px;padding:10px 12px}
`;
function estilo() { if (!document.getElementById('rq-guia-css')) { const s = document.createElement('style'); s.id = 'rq-guia-css'; s.textContent = CSS; document.head.appendChild(s); } }

// ---------------------------------------------------------------- buscador
export function abrirBuscador(C) {
  estilo(); if (!C.d) return;
  const raiz = document.createElement('div'); raiz.innerHTML = `<div class="gsscrim"></div><div class="gsearch" role="dialog" aria-label="Buscar"><input placeholder="Buscar requisitos por id, título o texto, y sistemas…" aria-label="Buscar"><div class="gslist"></div></div>`;
  document.body.appendChild(raiz);
  const inp = raiz.querySelector('input'), lista = raiz.querySelector('.gslist'); let res = [], sel = 0;
  const cerrar = () => { raiz.remove(); document.removeEventListener('keydown', tecla, true); };
  const abrir = x => { cerrar(); if (x.tipo === 'req') C.irA('requisitos', x.uid); else { C.filtros.q = ''; C.irA('diagrama'); } };
  const pintar = () => {
    const q = inp.value.trim().toLowerCase(), d = C.d;
    const rs = Object.values(d.requisitos).filter(r => r.estado !== 'Eliminado' || q).map(r => ({ tipo: 'req', uid: r.uid, k: 'Requisito', id: r.id, t: r.titulo, s: r.estado, h: `${r.id} ${r.alias || ''} ${r.titulo} ${r.texto} ${r.fuenteExterna || ''}`.toLowerCase() }));
    const ss = Object.values(d.sistemas).map(s => ({ tipo: 'sis', uid: s.uid, k: 'Sistema', id: s.codigo, t: s.nombre, s: '', h: `${s.codigo} ${s.nombre}`.toLowerCase() }));
    res = [...rs, ...ss].filter(x => !q || x.h.includes(q)).sort((a, b) => (b.id.toLowerCase().startsWith(q) - a.id.toLowerCase().startsWith(q)) || ((a.tipo === 'req' ? 0 : 1) - (b.tipo === 'req' ? 0 : 1)) || M.natural(a.id, b.id)).slice(0, 60);
    sel = Math.min(sel, Math.max(0, res.length - 1));
    lista.innerHTML = res.length ? res.map((x, i) => `<div class="gsrow ${i === sel ? 'on' : ''}" data-i="${i}"><span class="k">${esc(x.k)}</span><span class="x"><b class="mono">${esc(x.id)}</b> ${esc(x.t)}</span><span class="muted small">${esc(x.s)}</span></div>`).join('') : '<div class="gsvacio">Nada coincide.</div>';
    lista.querySelectorAll('[data-i]').forEach(e => e.onclick = () => abrir(res[+e.dataset.i]));
    lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  function tecla(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(res.length - 1, sel + 1); pintar(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); pintar(); }
    else if (e.key === 'Enter' && res[sel]) { e.preventDefault(); abrir(res[sel]); }
  }
  document.addEventListener('keydown', tecla, true);
  raiz.querySelector('.gsscrim').onclick = cerrar; inp.oninput = () => { sel = 0; pintar(); }; pintar(); inp.focus();
}

// ---------------------------------------------------------------- tutorial
const primerReq = C => Object.values(C.d.requisitos).filter(r => r.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id)).find(r => M.planesDe(C.d, r.uid).length) || null;
const verReq = C => { if (!C.sel || !C.d.requisitos[C.sel]) { const r = primerReq(C); if (r) C.sel = r.uid; } C.irA('requisitos'); };
const ITIN = [
  { id: 'basico', titulo: 'Primeros pasos', desc: 'Árbol, filtros, ficha EARS, criterio y márgenes SWaP, planes VV y verificación.', pasos: [
    { t: 'Bienvenido al perfil Requisitos', x: 'Es una visita guiada: te señala cada parte y no cambia nada. Usa «Siguiente» y «Atrás»; puedes salir cuando quieras.', pre: verReq },
    { t: 'Árbol de requisitos', x: 'A la izquierda, los requisitos por sistema y jerarquía L0 → L1 → L2. Se pliega por sistema o por requisito; el punto de color es el estado en V&V y ✉ marca mensajes abiertos.', sel: '#arbol', pre: verReq },
    { t: 'Filtros', x: 'Busca por id, título o texto y filtra por estado, tipo y nivel (L0, L1, L2). «+ Nuevo» crea un requisito si eres autor.', sel: '.tools', pre: verReq },
    { t: 'La ficha', x: 'A la derecha, la ficha del requisito seleccionado: estado, revisión, estado VV y las decisiones que puedes tomar según tu rol.', sel: '#main h2', pre: verReq },
    { t: 'Redacción EARS', x: 'El requisito se redacta en EARS (While, When, Where, If … then, The … shall …) con vista previa y aviso si no encaja; o en texto libre, que se puede convertir.', sel: '#main .card', txt: 'Requirement', pre: verReq },
    { t: 'Criterio y márgenes SWaP', x: 'La restricción genera el criterio de Vértice (objetivo, aceptable, límite) con tolerancias automáticas. Los márgenes SWaP se reparten entre los hijos.', sel: '#main .card', txt: 'criterio de Vértice', pre: verReq },
    { t: 'Planes VV', x: 'Cada plan VV indica el método de verificación (MoV), el medio de cumplimiento (MOC), la fase y su estado VV. Pasan tal cual a V&V.', sel: '#main .card', txt: 'Planes', pre: verReq },
    { t: 'Verificación desde V&V', x: 'Lo que hace V&V con este requisito: actividades asignadas, ejecuciones, tendencia frente al criterio y el estado VV que sugiere (lo confirma el validador). Desde aquí asignas actividades o las pides a V&V.', sel: '#c-verif', pre: verReq },
    { t: 'Historial', x: 'Revisiones anteriores y decisiones con usuario, rol y fecha, encadenadas en el registro.', sel: '#main .card', txt: 'Historial', pre: verReq },
    { t: '¡Listo!', x: 'Sigue con «Decisiones y baselines» o «Proyecto conectado».' }] },
  { id: 'decisiones', titulo: 'Decisiones y baselines', desc: 'Flujo de estados por rol, reabrir un aprobado, registro y baselines.', pasos: [
    { t: 'Decisiones por rol', x: 'Los botones de la ficha son las decisiones que tu rol permite: el autor propone, el validador revisa y acepta, la autoridad aprueba. Rechazar o reabrir un aprobado exige comentario.', sel: '#main .dec', pre: verReq },
    { t: 'Separación de funciones', x: 'Nadie acepta ni aprueba una revisión que ha modificado él mismo. Editar el contenido de un requisito decidido abre una revisión nueva y lo devuelve a «En progreso».', sel: '#main h2', pre: verReq },
    { t: 'Registro', x: 'Todas las decisiones y cambios de rol, encadenados por hash: si alguien edita el fichero fuera de la aplicación, se detecta.', sel: 'nav [data-tab=registro]', pre: C => C.irA('registro') },
    { t: 'Baselines', x: 'Una propuesta recoge todos los requisitos activos; al cerrarla se congelan solo los aprobados, con hash, y ya no cambia. Cada baseline se compara con la versión actual. Las crean la autoridad y el administrador.', sel: 'nav [data-tab=baselines]', pre: C => C.irA('baselines') },
    { t: 'Diagrama', x: 'El diagrama muestra la jerarquía y los nodos externos, coloreados por estado, tipo o estado VV, y se filtra por sistema y por nivel.', sel: 'nav [data-tab=diagrama]', pre: C => C.irA('diagrama') },
    { t: '¡Listo!', x: 'Ya conoces el ciclo de vida de un requisito.' }] },
  { id: 'conectado', titulo: 'Proyecto conectado', desc: 'Mensajes con V&V, usuarios y roles, y búsqueda.', pasos: [
    { t: 'Mensajes', x: 'El sobre ✉ reúne las solicitudes de cambio de V&V, tus peticiones de verificación y las notas, con su respuesta y comentarios. Lo que escribe V&V es novedad para todos los usuarios de Requisitos hasta que alguien con rol lo lee, responde o comenta.', sel: 'header .vbz-btn', pre: verReq },
    { t: 'Usuarios y roles', x: 'Los usuarios y sus roles son los mismos en Requisitos y en V&V. El administrador asigna los roles de Requisitos; un superusuario lo controla todo. Sin rol, ves todo en solo lectura y puedes comentar.', sel: 'nav [data-tab=usuarios]', pre: C => C.irA('usuarios') },
    { t: 'Tu usuario', x: 'En la aplicación de escritorio eres tu cuenta de Windows y no se puede cambiar. El selector de usuario solo existe en la demostración del navegador.', sel: 'header .who', pre: verReq },
    { t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para encontrar un requisito por id, alias, título o texto, o un sistema.', sel: '#btnBuscar', pre: verReq },
    { t: '¡Listo!', x: 'Puedes repetir cualquier itinerario desde el botón «Tutorial».' }] }];

const TUT = { on: false, it: null, i: 0, C: null, t: null };
const prog = () => { try { return JSON.parse(localStorage.getItem('rq-tutorial') || '{}'); } catch { return {}; } };
export function abrirTutorial(C, modal) {
  estilo(); const p = prog();
  const { el, cerrar } = modal(`<h2>Tutorial</h2><p class="muted small">Visitas guiadas por el perfil Requisitos: te señalan cada parte y no cambian nada.</p>
    <div class="tutlist">${ITIN.map(x => `<div class="it"><span><b>${esc(x.titulo)}</b>${p[x.id] ? ' <span class="muted small">✓ hecho</span>' : ''}<br><span class="muted small">${esc(x.desc)} · ${x.pasos.length} pasos</span></span><button class="btn sm primary" data-it="${x.id}">${p[x.id] ? 'Repetir' : 'Empezar'}</button></div>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" data-cerrar>Cerrar</button></div>`);
  el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { cerrar(); empezar(C, b.dataset.it); });
}
function empezar(C, id) { Object.assign(TUT, { on: true, it: ITIN.find(x => x.id === id), i: 0, C }); entrar(); clearInterval(TUT.t); TUT.t = setInterval(pintar, 400); }
function entrar() { const st = TUT.it.pasos[TUT.i]; if (st.pre) { try { st.pre(TUT.C); } catch { } } setTimeout(() => { const e = objetivo(st); if (e) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); pintar(true); }, 120); }
function objetivo(st) {
  if (!st?.sel) return null; const els = [...document.querySelectorAll(st.sel)].filter(e => e.getClientRects().length);
  return st.txt ? els.find(e => (e.textContent || '').toLowerCase().includes(st.txt.toLowerCase())) || null : els[0] || null;
}
function salir(fin) {
  clearInterval(TUT.t); if (fin) { const p = prog(); p[TUT.it.id] = true; try { localStorage.setItem('rq-tutorial', JSON.stringify(p)); } catch { } }
  TUT.on = false; const r = $('#rqTut'); if (r) r.remove();
}
function pintar(forzar) {
  if (!TUT.on) return; let raiz = $('#rqTut'); if (!raiz) { raiz = document.createElement('div'); raiz.id = 'rqTut'; document.body.appendChild(raiz); }
  const st = TUT.it.pasos[TUT.i], el = objetivo(st), ult = TUT.i === TUT.it.pasos.length - 1;
  let ring = ''; if (el) { const r = el.getBoundingClientRect(); if (r.width && r.height) ring = `<div class="tutring" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${Math.min(r.height, innerHeight) + 12}px"></div>`; }
  const k = [TUT.it.id, TUT.i, ring].join('|'); if (!forzar && raiz.dataset.k === k) return; raiz.dataset.k = k;
  raiz.innerHTML = `${ring}<div class="tutcard" role="dialog" aria-label="Tutorial"><div class="tuthd"><span class="mono">${esc(TUT.it.titulo)} · ${TUT.i + 1}/${TUT.it.pasos.length}</span><button class="btn sm" id="tx" aria-label="Salir del tutorial">Salir</button></div>
    <div class="tutbar"><i style="width:${Math.round((TUT.i + 1) / TUT.it.pasos.length * 100)}%"></i></div><b class="tutt">${esc(st.t)}</b><p class="tutx">${esc(st.x)}</p>
    <div class="row" style="justify-content:space-between"><button class="btn sm" id="ta" ${TUT.i ? '' : 'disabled'}>Atrás</button><button class="btn sm primary" id="ts">${ult ? 'Terminar' : 'Siguiente'}</button></div></div>`;
  raiz.querySelector('#tx').onclick = () => salir(false);
  raiz.querySelector('#ta').onclick = () => { TUT.i--; entrar(); };
  raiz.querySelector('#ts').onclick = () => { if (ult) return salir(true); TUT.i++; entrar(); };
}
addEventListener('resize', () => TUT.on && pintar(true)); addEventListener('scroll', () => TUT.on && pintar(true), true);
