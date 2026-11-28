import { exponer } from './global.js';
import * as __este from './99-arranque.js';
import {
  vincArranque, // 42-vinculo.js
  TABS, // 00-config.js
  UI, persist, // 02-estado.js
  SCHEMA_VERSION, migrate, // 05-esquema.js
  closeModal, // 09-gestion.js
  closeDrawer, renderAll, // 10-render.js
  wizClose, // 20-asistente.js
  closeDoc, // 21-documentos.js
  persInit, // 38-persistencia.js
  connectDB, // 40-sync.js
} from './vv.js';
import * as V from './vv.js';
import { delegarAcciones } from '../../../motor/interfaz/acciones.js';
exponer(__este);
/* ---------- Arranque ---------- */
// Acciones del HTML (data-accion, data-cambio…): las ejecuta el motor con las funciones de V&V, sin manejadores en línea
delegarAcciones(V);
document.addEventListener("keydown",e=>{if(e.key!=="Escape") return; if(UI.modal) closeModal(); else if(UI.wiz) wizClose(); else if(UI.doc) closeDoc(); else if(UI.sel) closeDrawer();});
export function fromHash(){const h=(location.hash||"").slice(1); if(TABS.some(t=>t[0]===h)) UI.tab=h;}
window.addEventListener("hashchange",()=>{fromHash(); renderAll();});
if(migrate()<SCHEMA_VERSION) persist(); fromHash(); renderAll(); connectDB(); persInit();
vincArranque(); // enlace con el motor: registro, buzón, carpeta del proyecto
