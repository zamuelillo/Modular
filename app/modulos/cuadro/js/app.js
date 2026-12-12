/* Cuadro de mando: indicadores y alertas de todos los módulos del proyecto, para dirección. Solo lee: usa la API pública
   de cada módulo (resúmenes publicados y documentos oficiales) y lleva cada alerta a su objeto con un enlace directo (?ir=).
   No guarda datos propios salvo el documento vacío del módulo (cuadro/cuadro.json). */
import * as PR from '../../../motor/proyecto.js';
import { montarCabecera, centroComun } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import { imprimir } from '../../../motor/escritorio.js';
import { textoFecha } from '../../../motor/frescura.js';
import { bloques as calcular, agrupar, umbrales, veCostes, UMBRALES, RANGOS, NOMBRES_UMBRAL } from './bloques.js';
import { leer as leerCuadro, guardar as guardarCuadro } from './publico.js';

const ID = 'cuadro', NOMBRE = 'Cuadro de mando', INICIO = '../../inicio.html?elegir';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); };
const X = { io: null, ident: null, P: '', R: null, mensajes: [], d: {} };
const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);

/* Lectura tolerante: un módulo sin datos (o que aún no existe en este proyecto) no rompe el cuadro. */
async function intentar(f) { try { return await f(); } catch (e) { console.warn(e); return null; } }
async function leerTodo() {
  const { io, P } = X, imp = m => import(`../../${m}/js/publico.js`);
  const [req, vv, pbs, cal, road, cos] = await Promise.all([
    intentar(async () => (await imp('requisitos')).leerOficial(io, P)),
    intentar(async () => (await imp('vv')).leerResumen(io, P)),
    intentar(async () => (await imp('planificacion')).leerResumen(io, P)),
    intentar(async () => (await imp('calificacion')).leerResumen(io, P)),
    intentar(async () => (await imp('roadmap')).leer(io, P)),
    intentar(async () => (await imp('costes')).leerResumen(io, P))]);
  return { req, vv, pbs, cal, road, cos };
}

/* Costes es solo para quien tiene rol en Costes: sin acceso, el cuadro enseña las cifras pero no enlaza con el módulo.
   El bloque solo lo ven Dirección y el Administrador del cuadro (y el superusuario), no quien entra en solo lectura. */
const accesoCostes = () => !!X.R && (PR.esSuper(X.R, X.ident.cuenta) || PR.accesoModulo(X.R, X.ident.cuenta, 'costes') !== 'no');
const esAdmin = () => !!X.R && (PR.esSuper(X.R, X.ident.cuenta) || roles().includes('admin'));

function pintar() {
  const su = !!X.R && PR.esSuper(X.R, X.ident.cuenta), u = umbrales(X.doc);
  const bloques = calcular(X.d, { u, verCostes: veCostes({ super: su, roles: roles() }), hrefCostes: accesoCostes() ? '../costes/index.html' : null });
  const alertas = bloques.flatMap(b => b.alertas.map(a => ({ ...a, mod: b.titulo })));
  const fil = X.filtro || '', grupos = agrupar(alertas.filter(a => !fil || a.mod === fil), u.porGrupo), enlace = b => b.href === undefined ? `../${b.mod}/index.html` : b.href;
  const porTitulo = Object.fromEntries(bloques.map(b => [b.titulo, b]));
  const item = a => `<li class="cm-al" data-n="${a.nivel}"><i aria-hidden="true"></i>${a.href ? `<a href="${esc(a.href)}">${esc(a.texto)}</a>` : `<span>${esc(a.texto)}</span>`}</li>`;
  const grupo = g => { const h = enlace(porTitulo[g.mod] || {});
    return `<li class="cm-grupo" data-n="${g.nivel}"><div class="cm-gcab"><i aria-hidden="true"></i><b>${esc(g.mod)} · ${esc(g.tipo)}</b><span class="muted small">${g.total}</span></div>
      <ul class="cm-items">${g.items.map(item).join('')}</ul>${g.resto ? `<p class="small cm-resto">${h ? `<a href="${esc(h)}">… y ${g.resto} más en ${esc(g.mod)} →</a>` : `… y ${g.resto} más`}</p>` : ''}</li>`; };
  $('#main').innerHTML = `<div class="card cm-cab"><div class="row"><h2 style="flex:1">Cuadro de mando</h2><span class="muted small">Actualizado ${new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</span>
      <button class="btn" id="cm-act" type="button">Actualizar</button><button class="btn" id="cm-pdf" type="button" title="Imprimir o guardar como PDF">Imprimir / PDF</button></div>
      <p class="muted small" style="margin:0">Solo lectura: lo que cada módulo publica en la carpeta del proyecto. Un módulo sin datos en este proyecto no aparece.</p></div>
    <div class="cm-rejilla">${bloques.map(b => `<section class="card cm-bloque" aria-label="${esc(b.titulo)}"><div class="row"><h3 style="flex:1;margin:0">${esc(b.titulo)}</h3><span class="cm-fecha small" ${b.antiguo ? `data-antiguo title="Más de ${u.diasDatos} días sin publicar cambios"` : ''}>${esc(textoFecha(b.fecha))}</span>${b.href === null ? '<span class="muted small">Sin acceso al módulo</span>' : `<a class="small" href="${esc(enlace(b))}">Abrir ${esc(b.titulo)} →</a>`}</div>
      <div class="cm-kpis">${b.kpis.map(([l, v, det, n]) => `<div class="cm-kpi" data-n="${n}"><span class="lbl">${esc(l)}</span><span class="v">${esc(v)}</span><span class="det" title="${esc(det)}">${esc(det)}</span></div>`).join('')}</div></section>`).join('')}</div>
    <section class="card" aria-label="Alertas"><div class="row"><h3 style="flex:1;margin:0">Alertas · ${alertas.length}</h3>
      <select class="inp" id="cm-fil" aria-label="Filtrar alertas por módulo" style="width:auto"><option value="">Todos los módulos</option>${bloques.map(b => `<option ${fil === b.titulo ? 'selected' : ''}>${esc(b.titulo)}</option>`).join('')}</select></div>
      ${grupos.length ? `<ul class="cm-alertas">${grupos.map(grupo).join('')}</ul>` : '<p class="muted">Sin alertas.</p>'}</section>
    ${esAdmin() ? `<details class="card cm-umbrales" id="cm-umb"${X.umbAbierto ? ' open' : ''}><summary><b>Umbrales del cuadro</b> <span class="muted small">(Administrador)</span></summary>
      <div class="cm-umb-campos">${Object.keys(UMBRALES).map(k => `<label>${esc(NOMBRES_UMBRAL[k])}<input class="inp" type="number" data-umb="${k}" min="${RANGOS[k][0]}" max="${RANGOS[k][1]}" step="1" value="${u[k]}"></label>`).join('')}</div>
      <div class="row"><button class="btn primary" id="cm-umb-ok" type="button">Guardar umbrales</button><button class="btn" id="cm-umb-def" type="button">Valores de partida</button></div></details>` : ''}`;
  $('#cm-act').onclick = () => cargar(true); $('#cm-pdf').onclick = () => imprimir().catch(e => toast(e.message || String(e)));
  $('#cm-fil').onchange = e => { X.filtro = e.target.value; pintar(); };
  const umb = $('#cm-umb');
  if (umb) { umb.ontoggle = () => { X.umbAbierto = umb.open; };
    const guardar = async vals => { try { X.doc = await guardarCuadro(X.io, X.P, X.ident, d => { d.umbrales = vals; }); toast('Umbrales guardados'); pintar(); } catch (e) { toast(e.message || String(e)); } };
    $('#cm-umb-ok').onclick = () => { const vals = {}; for (const i of umb.querySelectorAll('[data-umb]')) { const k = i.dataset.umb, v = Number(i.value), [a, b] = RANGOS[k];
        if (!Number.isInteger(v) || v < a || v > b) { toast(`${NOMBRES_UMBRAL[k]}: entre ${a} y ${b}`); i.focus(); return; } vals[k] = v; } guardar(vals); };
    $('#cm-umb-def').onclick = () => guardar({ ...UMBRALES }); }
}
async function cargar(aviso) {
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  X.doc = await leerCuadro(X.io, X.P).catch(() => null);
  X.d = await leerTodo(); pintar(); if (aviso) toast('Cuadro actualizado');
}
let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Indicadores, alertas y enlaces a cada módulo.', pasos: [
  { t: 'Cuadro de mando', x: 'Reúne lo principal de cada módulo del proyecto. Solo lee: no cambia nada en los módulos.' },
  { t: 'Indicadores', x: 'Un bloque por módulo con sus cifras clave. El color indica si requiere atención.', sel: '.cm-rejilla' },
  { t: 'Alertas', x: 'Lo que necesita atención, de lo más grave a lo menos. Cada alerta abre el objeto en su módulo.', sel: '.cm-alertas, [aria-label=Alertas]' },
  { t: 'Imprimir', x: '«Imprimir / PDF» saca el cuadro para una reunión.', sel: '#cm-pdf' }] }];
async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  if (!PR.exigirAcceso(X.R, X.ident.cuenta, ID)) return;
  const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }];
  const cab = montarCabecera($('#cab'), { modulo: NOMBRE, perfil: INICIO,
    buscar: () => abrirBuscador({ placeholder: 'Buscar en las alertas…', buscar: q => [...document.querySelectorAll('.cm-alertas a')].filter(a => a.textContent.toLowerCase().includes(String(q).toLowerCase())).map((a, i) => ({ id: 'a' + i, titulo: a.textContent, sub: 'Alerta', abrir: () => { location.href = a.href; } })), irA: IR_A }),
    tutorial: () => (tutorial ||= crearTutorial({ modulo: NOMBRE, intro: 'Visitas guiadas por el cuadro de mando.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID })).abrirLista() });
  const ficha = await PR.leerFicha(X.io, X.P).catch(() => null), su = X.R && PR.esSuper(X.R, X.ident.cuenta);
  cab.ponerCentro(centroComun({ ficha, P: X.P, estado: X.P ? 'ok' : 'error', texto: X.P ? 'Carpeta del proyecto · solo lectura' : 'Sin proyecto abierto', usuario: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), roles: su ? ['Superusuario'] : roles().map(r => PR.nombreRol(X.R, ID, r)), modulo: NOMBRE }));
  const buzon = crearBuzon({ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => roles().length > 0, recargar: () => cargar(), toast, claseBoton: 'btn sm' });
  cab.ponerBuzon(buzon.boton);
  await cargar(); buzon.actualizar();
}
iniciar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${esc(e.message)}</div>`; });
// Cada 30 s, salvo mientras se editan los umbrales (el repintado borraría lo escrito)
setInterval(() => { if (!document.hidden && X.io && !document.activeElement?.closest?.('#cm-umb')) cargar().catch(() => { }); }, 30000);
