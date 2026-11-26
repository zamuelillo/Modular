/* Carga los módulos del motor para el perfil V&V (scripts clásicos): vínculo con Requisitos,
   registro de usuarios, buzón y colección de sobres (almacén de los datos de V&V). Avisa con «vinculo-listo». */
import * as V from '../../../motor/vinculo.js';
import * as PR from '../../../motor/proyecto.js';
import { crearBuzon } from '../../../motor/buzon.js';
import { abrirColeccion } from '../../../motor/almacen/coleccion.js';

/* En el navegador, si la carpeta de ejemplo aún no tiene requisitos o registro de usuarios, se crean. */
const sembrarDemoSiFalta = (io, carpeta) => PR.asegurarDemo(io, carpeta);
window.VINCULO = { ...V, PR, crearBuzon, sembrarDemoSiFalta, abrirColeccion };
window.dispatchEvent(new Event('vinculo-listo'));
if (typeof window.vincArranque === 'function') window.vincArranque();
