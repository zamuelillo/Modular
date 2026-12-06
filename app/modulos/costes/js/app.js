/* Costes: página del módulo. Usa del motor el proyecto activo, la identidad y el registro de usuarios,
   el almacén (documento único con bloqueo) y la interfaz común (cabecera, buscador y tutorial). */
import * as PR from '../../../motor/proyecto.js';
import { montarCabecera } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import { leer, guardar } from './publico.js';

const ID = 'costes', NOMBRE = "Costes";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); };
const X = { io: null, ident: null, P: '', R: null, doc: null, mensajes: [] };
const INICIO = '../../inicio.html?elegir';
const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }, { titulo: 'Usuarios y roles', sub: 'Registro de usuarios del proyecto', href: '../../usuarios.html?volver=modulos/' + ID + '/index.html' }];

const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const puedeEditar = () => roles().length > 0;
const buscar = q => (X.doc?.elementos || []).filter(e => !q || (e.id + ' ' + e.titulo).toLowerCase().includes(q.toLowerCase())).map(e => ({ id: e.id, titulo: e.titulo, sub: 'Elemento', abrir: () => document.getElementById('e-' + e.id)?.scrollIntoView({ block: 'center' }) }));
let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'La cabecera común, tus roles y los elementos del módulo.', pasos: [
  { t: 'Bienvenido a ' + NOMBRE, x: 'Este módulo usa la cabecera, el buscador y el tutorial comunes de Vértice.' },
  { t: 'Tus roles', x: 'Aquí ves tus roles en este módulo (Administrador, Responsable, Técnico o Revisor). Los asigna su administrador en la pantalla inicial.', sel: '#mis-roles' },
  { t: 'Elementos', x: 'Los elementos se guardan en la carpeta del proyecto con bloqueo y revisión.', sel: '#lista' },
  { t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para encontrar un elemento.', sel: '#vx-buscar' }] }];

async function iniciar() {
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  const cab = montarCabecera($('#cab'), { modulo: NOMBRE, perfil: INICIO,
    buscar: () => abrirBuscador({ placeholder: 'Buscar elementos de ' + NOMBRE + '…', buscar, irA: IR_A }),
    tutorial: () => (tutorial ||= crearTutorial({ modulo: NOMBRE, intro: 'Visitas guiadas por el módulo.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID })).abrirLista() });
  const buzon = crearBuzon({ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => roles().length > 0, recargar: cargar, toast, claseBoton: 'btn sm' });
  cab.ponerBuzon(buzon.boton);
  await cargar(); buzon.actualizar();
}
async function cargar() {
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  X.doc = await leer(X.io, X.P);
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  pintar();
}
function pintar() {
  const rs = roles();
  $('#main').innerHTML = `<div class="card"><h2>${esc(NOMBRE)}</h2>
      <p class="muted small" style="margin:0">Proyecto <span class="mono">${esc(X.P)}</span> · datos en <span class="mono">${esc(X.P)}/costes/costes.json</span>${X.doc ? ` · revisión ${X.doc.revision}` : ''}</p>
      <div id="mis-roles">${rs.length ? rs.map(r => `<span class="rol">${esc(PR.nombreRol(X.R, ID, r))}</span>`).join('') : '<span class="muted small">Sin rol en este módulo: solo lectura (puedes comentar en el buzón).</span>'}</div></div>
    <div class="card" id="lista"><h3>Elementos</h3>
      ${(X.doc?.elementos || []).map(e => `<div class="row" id="e-${esc(e.id)}"><b class="mono">${esc(e.id)}</b><span>${esc(e.titulo)}</span><span class="muted small">${esc(e.por || '')}</span></div>`).join('') || '<p class="muted">Todavía no hay elementos.</p>'}
      ${puedeEditar() ? '<div class="row"><input class="inp" id="nuevo" placeholder="Título del elemento" style="max-width:360px"><button class="btn primary" id="anadir">Añadir</button></div>' : ''}</div>`;
  const b = $('#anadir'); if (b) b.onclick = async () => {
    const t = $('#nuevo').value.trim(); if (!t) return;
    b.disabled = true;
    try { await guardar(X.io, X.P, X.ident, d => { const n = (d.elementos || []).length + 1; d.elementos = [...(d.elementos || []), { id: 'E-' + n, titulo: t, por: X.ident.cuenta, ts: new Date().toISOString() }]; }); toast('Elemento añadido'); await cargar(); }
    catch (e) { b.disabled = false; toast(e.message); }
  };
}
iniciar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${esc(e.message)}</div>`; });
setInterval(() => { if (!document.hidden && X.io) leer(X.io, X.P).then(d => { if ((d?.revision || 0) !== (X.doc?.revision || 0)) cargar(); }).catch(() => { }); }, 5000);
