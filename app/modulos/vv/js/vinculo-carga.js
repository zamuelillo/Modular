/* Carga los módulos del motor para V&V (window.VINCULO y window.MOTOR, que usan los módulos de V&V) y la API pública de Requisitos: registro de usuarios,
   mensajes, enlaces, buzón, colección de sobres (almacén de los datos de V&V) e interfaz común. Avisa con «vinculo-listo».
   De Requisitos solo se usa su API pública (modulos/requisitos/js/publico.js). */
import * as PR from '../../../motor/proyecto.js';
import * as MEN from '../../../motor/mensajes.js';
import * as ENL from '../../../motor/enlaces.js';
import { ref } from '../../../motor/modulos.js';
import * as RQP from '../../requisitos/js/publico.js';
import * as VVP from './publico.js';
import { crearBuzon } from '../../../motor/buzon.js';
import { abrirColeccion } from '../../../motor/almacen/coleccion.js';
import { crearAcciones } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador, cerrarBuscador, buscadorAbierto } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';

const V = { ...MEN, ...ENL, ...RQP, ...VVP, ref, ESCRITORIO: PR.ESCRITORIO, CARPETA_DEMO: PR.CARPETA_DEMO, abrirIo: PR.abrirIo };

/* En el navegador, si la carpeta de ejemplo aún no tiene requisitos o registro de usuarios, se crean. */
const sembrarDemoSiFalta = (io, carpeta) => PR.asegurarDemo(io, carpeta);
/* Interfaz común: acciones de la cabecera (✉, Tutorial, Buscar, Cambiar perfil), buscador y tutorial. */
const acciones = crearAcciones({ tutorial: () => window.vvTutorial(), buscar: () => window.openSearch(), perfil: '../../inicio.html?elegir' });
document.getElementById('cab-acc')?.replaceWith(acciones.el);
window.MOTOR = { acciones, abrirBuscador, cerrarBuscador, buscadorAbierto, crearTutorial };
window.VINCULO = { ...V, PR, crearBuzon, sembrarDemoSiFalta, abrirColeccion };
window.dispatchEvent(new Event('vinculo-listo'));
if (typeof window.vincArranque === 'function') window.vincArranque();
