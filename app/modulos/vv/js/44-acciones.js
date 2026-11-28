import { exponer } from './global.js';
import * as __este from './44-acciones.js';
import {
  DB, S, UI, persist, // 02-estado.js
  backupProject, refreshBackups, // 06-copias.js
  closeConfirm, closeModal, projDownload, renderModal, // 09-gestion.js
  closeDrawer, go, renderAll, // 10-render.js
  wadd, wizOpen, leafConfig, wset, // 20-asistente.js
  fset, fver, // 23-editores.js
  campById, // 25-campanas.js
  toast, // 30-cripto.js
  setZip, // 36-informes.js
  drain, listenProject, syncProject, SYNC, // 40-sync.js
  DESK, // 41-escritorio.js
  VINC, vincSync, vincV, // 42-vinculo.js
} from './vv.js';
exponer(__este);
/* ---------- Acciones de la interfaz ----------
   El HTML de V&V no lleva manejadores en línea: las acciones van en data-accion, data-cambio, data-plegar,
   data-intro y data-tecla, y las ejecuta el delegador del motor (motor/interfaz/acciones.js) con las funciones
   de V&V. Aquí están los ayudantes y las acciones que necesitan algo más que llamar a una función. */

const PINTAR = { todo: () => renderAll(), modal: () => renderModal(), '': () => {} };
/* Valor en una ruta de un objeto (la ruta es un nombre o una lista de claves; crea los objetos intermedios). */
function ponerEn(raiz, ruta, v) {
  const r = [].concat(ruta); let o = raiz;
  for (const k of r.slice(0, -1)) o = (o[k] && typeof o[k] === 'object') ? o[k] : (o[k] = {});
  o[r[r.length - 1]] = v;
}
function leerDe(raiz, ruta) { let o = raiz; for (const k of [].concat(ruta)) { if (o == null) return undefined; o = o[k]; } return o; }
/* Estado de la interfaz: uiPon('fit', true) · uiPon(['execSel', id], valor) · pintar: 'todo' (por omisión), 'modal' o ''. */
export function uiPon(ruta, v, pintar = 'todo') { ponerEn(UI, ruta, v); (PINTAR[pintar] || PINTAR.todo)(); }
/* Alterna: sin valor, entre true y false; con valor, entre ese valor y vacio (null por omisión). */
export function uiAlternar(ruta, valor, vacio = null, pintar = 'todo') {
  const act = leerDe(UI, ruta);
  ponerEn(UI, ruta, valor === undefined ? !act : (act === valor ? vacio : valor)); (PINTAR[pintar] || PINTAR.todo)();
}
/* Dato del proyecto (se guarda): proyPon(['proyecto', 'nombre'], valor). */
export function proyPon(ruta, v) { ponerEn(S, ruta, v); persist(); renderAll(); }

/* ---- Acciones con nombre ---- */
export function copiaManual() { backupProject(S, 'Copia manual'); toast('Copia creada.'); setTimeout(refreshBackups, 1500); }
export function syncReintentar() { SYNC.err = ''; syncProject(S); drain(); renderModal(); }
export function syncRecargar() { listenProject(S); renderModal(); }
export function duplicarProyecto(pid) {
  closeModal(); wizOpen('dup'); UI.wiz.src = DB.proyectos.findIndex(x => x.id === pid);
  UI.wiz.nombre = DB.proyectos[UI.wiz.src].proyecto.nombre + ' (copia)'; renderAll();
}
/* Clic en el fondo del diálogo de confirmación (no en su caja): cancelar. */
export function confirmFondo(e, el) { if (e.target === el) closeConfirm(false); }
export function kpiAlternar(k) { uiAlternar('kpi', k); }
export function kpiIr(tab) { UI.kpi = null; go(tab); }
export function vistaVFocoFuera() { UI.focus = false; closeDrawer(); }
export function irPlantillaChecklist() {
  go('parametros');
  setTimeout(() => { const e = document.getElementById('chk-in'); if (e) { e.scrollIntoView({ block: 'center' }); e.focus(); } }, 60);
}
export function nuevaEjec(tid) { UI.newExec = tid; UI.flash = ''; renderAll(); }
/* Teclas 1-4 en el selector de estado de un punto de la lista de comprobación. */
export function chkTecla(e, el) {
  const k = { 1: 'pend', 2: 'ok', 3: 'ko', 4: 'na' }[e.key];
  if (k) { e.preventDefault(); el.value = k; el.dispatchEvent(new Event('change', { bubbles: true })); }
}
export function acAbrirTodas() { (S.aeronaves || []).forEach(a => { UI.acOpen[a.sn] = true; }); renderAll(); }
/* Asistente de proyecto */
export function wsetPadre(i, v) { wset('subsistemas', i, 'padre', v || null); }
export function waddSubsistema() { wadd('subsistemas', { id: '', nombre: '', padre: (UI.wiz.P.subsistemas.find(x => !x.padre) || {}).id || null }); }
export function waddRol() { wadd('roles', { id: 'r' + Date.now().toString(36), nombre: '', personas: [] }); }
export function waddAeronave() { wadd('aeronaves', { sn: '', modelo: UI.wiz.P.proyecto.nombre, estado: 'En integración', config: leafConfig(UI.wiz.P) }); }
/* Editores */
export function fsetId(v) { fset('id', String(v).trim()); }
export function fverSi(rid) { if (rid) fver(rid, true); }
/* Vista de requisitos: alterna el filtro de versión y vuelve a la primera página. */
export function reqVerAlternar(v) { UI.reqVer = UI.reqVer === v ? '' : v; UI.listLimit = {}; renderAll(); }
export function zipCampana(id) { setZip('camp', id); const c = campById(id); if (c && !UI.zip.nombre) { UI.zip.nombre = c.nombre; renderModal(); } }
export function projDownloadActivo() { return projDownload(S.id); }
export function deskSondearAhora() { if (DESK.db) DESK.db.pollNow().then(() => renderModal()); }
export function vincSincronizar() { return vincSync({ forzar: true, pintar: true }).then(renderModal); }
export function vincAbrirHilo(uid) { if (VINC.buzon) VINC.buzon.abrirHilo(uid); }
export function fijarDemo(cuenta) { vincV().PR.fijarIdentidadDemo(cuenta); location.reload(); }
export function tTipoAbierto(id, abierto) { if (abierto) UI.tTipo = id; }
