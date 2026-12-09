/* Lo que V&V usa del motor y de Requisitos, importado directamente (sin puente en window): registro de usuarios,
   mensajes, enlaces, buzón, colección de sobres (almacén de los datos de V&V) e interfaz común (cabecera, buscador
   y tutorial). De Requisitos solo se usa su API pública (modulos/requisitos/js/publico.js). Es el primer módulo que
   reexporta js/vv.js, así que está listo antes de que se evalúe ningún otro. */
import * as PR from '../../../motor/proyecto.js';
import * as MEN from '../../../motor/mensajes.js';
import * as ENL from '../../../motor/enlaces.js';
import { ref, refPedida } from '../../../motor/modulos.js';
import { montarTrazas } from '../../../motor/interfaz/trazas.js';
import * as RQP from '../../requisitos/js/publico.js';
import * as VVP from './publico.js';
import { openSearch, vvTutorial, toast, vvAplicarDeshacer } from './vv.js';
import { crearDeshacer } from '../../../motor/deshacer.js';
import { crearBuzon } from '../../../motor/buzon.js';
import { abrirColeccion } from '../../../motor/almacen/coleccion.js';
import { abrirAlmacen } from '../../../motor/almacen/almacen.js';
import { crearSondeo } from '../../../motor/sondeo.js';
import { textoEstado } from '../../../motor/interfaz/estado.js';
import { crearAcciones } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador, cerrarBuscador, buscadorAbierto } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';

const V = { ...MEN, ...ENL, ...RQP, ...VVP, ref, ESCRITORIO: PR.ESCRITORIO, CARPETA_DEMO: PR.CARPETA_DEMO, abrirIo: PR.abrirIo };

/* En el navegador, si la carpeta de ejemplo aún no tiene requisitos o registro de usuarios, se crean. */
const sembrarDemoSiFalta = (io, carpeta) => PR.asegurarDemo(io, carpeta);
/* Interfaz común: acciones de la cabecera (✉, Tutorial, Buscar, Cambiar perfil), buscador y tutorial. */
/* Deshacer / rehacer (motor/deshacer.js): los pasos los registra syncProject (40-sync.js) con los documentos que cambió. */
export const PILA = crearDeshacer({ avisar: m => toast(m), aplicar: (c, s) => vvAplicarDeshacer(c, s) });
const acciones = crearAcciones({ tutorial: () => vvTutorial(), buscar: () => openSearch(), perfil: '../../inicio.html?elegir', deshacer: PILA });
document.getElementById('cab-acc')?.replaceWith(acciones.el);
export const MOTOR = { acciones, abrirBuscador, cerrarBuscador, buscadorAbierto, crearTutorial, montarTrazas, refPedida };
export const VINCULO = { ...V, PR, crearBuzon, sembrarDemoSiFalta, abrirColeccion, abrirAlmacen, crearSondeo, textoEstado };
