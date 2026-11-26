/* Carga los módulos comunes del proyecto para el perfil V&V (scripts clásicos):
   vínculo con Requisitos, registro de usuarios y buzón. */
import * as V from '../../../motor/vinculo.js';
import * as PR from '../../../motor/proyecto.js';
import { crearBuzon } from '../../../motor/buzon.js';

/* En el navegador, si la carpeta de ejemplo aún no tiene requisitos o registro de usuarios, se crean. */
const sembrarDemoSiFalta = (io, carpeta) => PR.asegurarDemo(io, carpeta);
window.VINCULO = { ...V, PR, crearBuzon, sembrarDemoSiFalta };
if (typeof window.vincArranque === 'function') window.vincArranque();
