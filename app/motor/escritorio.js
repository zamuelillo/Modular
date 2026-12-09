/* App de escritorio: diálogos de elegir y abrir ficheros con su programa. Son órdenes propias de la app
   (escritorio/src-tauri/src/lib.rs), no del plugin: lo elegido en ellas, y solo eso, queda en el ámbito de las
   órdenes de fichero (carpetas elegidas o confirmadas en un diálogo nativo y ficheros sueltos elegidos en uno). */
const inv = (orden, args) => window.__TAURI__.core.invoke(orden, args);
/* Carpeta elegida (queda autorizada) o null. */
export const elegirCarpeta = titulo => inv('elegir_carpeta', { titulo });
/* Ruta donde guardar (ese fichero queda permitido en la sesión) o null. */
export const elegirGuardar = (nombre, titulo = 'Guardar') => inv('elegir_guardar', { nombre, titulo });
/* Ficheros elegidos para leer (adjuntar) o null. */
export const elegirFicheros = titulo => inv('elegir_ficheros', { titulo });
/* Carpeta escrita a mano o recordada: true si ya estaba autorizada o el usuario la confirma en un diálogo nativo. */
export const autorizarCarpeta = carpeta => inv('autorizar_carpeta', { carpeta });
/* Abrir con su programa un fichero del proyecto (nunca ejecutables). */
export const abrirRuta = ruta => inv('abrir_ruta', { ruta });
/* Abrir un enlace a un fichero fuera del proyecto, con confirmación nativa. true si se abrió. */
export const abrirEnlace = ruta => inv('abrir_enlace', { ruta });
/* Imprimir la página (y desde ahí «Guardar como PDF»): en el escritorio con el diálogo nativo, porque la vista web de
   macOS ignora window.print(); en el navegador, window.print(). */
export const imprimir = () => window.__TAURI__?.core ? inv('imprimir') : window.print();
/* Error de una orden por ruta fuera del ámbito. */
export const sinAcceso = e => /^SIN_ACCESO/.test(String(e?.message || e));
