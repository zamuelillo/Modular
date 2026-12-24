/* Arquitectura: página del módulo. Usa del motor el proyecto activo, la identidad y el registro de usuarios,
   y la interfaz común (cabecera, buscador y tutorial). El modelo vive en js/almacen.js. */
import * as PR from '../../../motor/proyecto.js';
import { montarCabecera } from '../../../motor/interfaz/cabecera.js';
import { abrirBuscador } from '../../../motor/interfaz/buscador.js';
import { crearTutorial } from '../../../motor/interfaz/tutorial.js';
import { crearBuzon } from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import { abrirModelo } from './almacen.js';
import { VISTAS } from './catalogo.js';
import { impacto as impactoDe, resumenUsos, cambiaContenidoVista } from './modelo.js';
import { validar } from './validacion.js';
import { informe, bloqueosDeVista, porQueNo } from './rigor.js';
import { pintarListo } from './rigor-ui.js';
import { eximir, retirar as retirarExcepcion, firma as firmaAvisos, idExcepcion } from './excepciones.js';
import { enlacesNormas, formularioExcepcion, formularioElemento, formularioVista, formularioAjustes, dialogoImportar, dialogoAsignar, formularioFlujo, formularioLineaBase, dialogoCerrarLineaBase, dialogoExportar, dialogoAsignarActividad, formularioAcuerdo, dialogoInterfaces, formularioAsr, formularioAdr, pedirMotivo, confirmar, esc, formularioPresupuesto, formularioRiesgo } from './formularios.js';
import { contenidoDocumento } from './documento.js';
import { pintarPdf } from './pdf.js';
import { ficherosPaquete } from './paquete.js';
import { svgAPng } from './exportar.js';
import { rutaLineasBase, listar as listarLineas, proponer as proponerLinea, cerrar as cerrarLinea, verificar as verificarLinea, comparar as compararLinea, modeloDe } from './lineas-base.js';
import { pintarLineasBase, libroLineaBase } from './lineas-base-ui.js';
import { asignarConexiones, crearFlujo, convertirEnlacesDirectos, enlacesDirectos, porCodigo } from './flujos.js';
import { pintarFlujos, libroFlujos } from './flujos-ui.js';
import { asignarActividad, asignarNodo, opcionesCelda, capaPropuesta } from './asignacion.js';
import { pintarAsignacion, libroAsignacion } from './asignacion-ui.js';
import * as AC from './acuerdos.js';
import { pintarAcuerdos } from './acuerdos-ui.js';
import * as DE from './decisiones.js';
import { pintarDecisiones } from './decisiones-ui.js';
import * as PT from './presupuestos.js';
import { pintarPresupuestos } from './presupuestos-ui.js';
import { plantilla as plantillaExcel, leerLibro, analizar as analizarExcel, ejecutar as ejecutarImportacion } from './importar.js';
import { arbolDeDocumento, libroDeArchimate, porVista, ILEGIBLE as ARCHIMATE_ILEGIBLE } from './archimate.js';
import { pintarPanel, pintarAvisos } from './panel.js';
import { dibujarVista, entradaDisposicion } from './dibujo.js';
import { colocarVista, disponerCajas, recolocarSeleccion } from './disposicion.js';
import { alinear as alinearCajas, distribuir as distribuirCajas } from './edicion.js';
import { crearDisposicion, pintarBarra } from './barra.js';
import { montarLienzo } from './lienzo.js';
import { crearSalidas } from './salidas.js';
import { crearModelado } from './modelado.js';
import { pintarPaleta } from './paleta.js';
import { montarTrazas, datosTrazas, olvidarCache } from '../../../motor/interfaz/trazas.js';
import { ids as modulos, refPedida } from '../../../motor/modulos.js';
import { TIPOS, esExterno } from './catalogo.js';
import { requisitosPorElemento, leerCitas, leerRequisitos } from './trazas.js';
import { crearPresencia, CADA_MS } from './presencia.js';
import { leerAjustes, guardarAjustes, AJUSTES_DEFECTO, nombreNotacion } from './ajustes.js';
import { carpetaDatos } from '../../../motor/modulos.js';

const ID = 'arquitectura', NOMBRE = "Arquitectura";
const $ = s => document.querySelector(s);
const toast = (m, err) => { const t = $('#toast'); t.textContent = m; t.className = err ? 'err' : ''; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, err ? 6000 : 3500); };
const X = { disp: null, rejilla: localStorage.getItem('arq-rejilla') !== '0', io: null, ident: null, P: '', R: null, almacen: null, mensajes: [], vista: null, colorPor: 'tipo', lienzo: null, marcas: undefined, seleccion: null, ficha: false, impacto: null, conflictos: [], reqs: new Map(), resaltar: false, matriz: false, sinLista: localStorage.getItem('arq-sin-lista') === '1', sinPanel: localStorage.getItem('arq-sin-panel') === '1', ajustes: { ...AJUSTES_DEFECTO }, presencia: null, presentes: [], enVista: undefined };
const INICIO = '../../inicio.html?elegir';
const IR_A = [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }, { titulo: 'Usuarios y roles', sub: 'Registro de usuarios del proyecto', href: '../../usuarios.html?volver=modulos/' + ID + '/index.html' }];
const FILAS = [['C', 'Capacidades (C)'], ['L', 'Lógica (L)'], ['S', 'Servicios (S)'], ['P', 'Recursos (P)']];

const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const puedeEditar = () => roles().some(r => ['tec', 'resp', 'admin'].includes(r));
/* Cada acción comprueba el rol al ejecutarse, no solo al pintar su botón. Es una ayuda de la interfaz, no una barrera de
   seguridad: los roles son los leídos al cargar, y quien tenga escritura en la carpeta compartida puede cambiar los ficheros. */
const exige = ok => { if (!ok) toast('No tienes permiso para esta acción en este módulo', true); return !!ok; };
const tieneRol = r => roles().includes(r);
const esAdmin = () => tieneRol('admin');
const modelo = () => X.almacen.modelo();
const vistaActual = () => X.vista && modelo().vistas.get(X.vista);
const nombreVista = v => `${v.codigoNaf ? v.codigoNaf + ' · ' : ''}${v.nombre || VISTAS[v.codigoNaf]?.nombre || v.id}`;
const vistasOrdenadas = () => [...modelo().vistas.values()].sort((a, b) => (a.codigoNaf || '') < (b.codigoNaf || '') ? -1 : (a.codigoNaf || '') > (b.codigoNaf || '') ? 1 : a.id < b.id ? -1 : 1);
const buscar = q => [...modelo().elementos.values()].filter(e => !q || `${e.id} ${e.codigo} ${e.nombre}`.toLowerCase().includes(q.toLowerCase()))
  .map(e => ({ id: e.id, titulo: `${e.codigo ? e.codigo + ' · ' : ''}${e.nombre}`, sub: e.id, abrir: () => irAElemento(e.id) }));
/* Abrir = seleccionar en la vista dibujada si está; si no (o en una pantalla de tabla), mostrar su ficha en el panel. */
function irAElemento(id) {
  if (!X.matriz && (vistaActual()?.elementos || []).includes(id)) { X.ficha = false; X.lienzo?.seleccionar(id); }
  else { X.lienzo?.seleccionar(null); X.ficha = true; seleccionado(id); }
}
const falla = e => toast((e && e.message) || String(e), true);
async function intentar(f, ok) { try { const r = await f(); if (ok) toast(ok); return r; } catch (e) { falla(e); } }

const { pintarMatriz, exportarVista, exportarAcuerdo, exportarPresupuesto, exportarAdr, exportarProyecto, exportarArchimate, exportarPlantuml, exportarExcel, cargarXlsx, cargarPdf, cargarZip, descargar, codigoProyecto } = crearSalidas({ $, modelo, vistaActual, reqs: () => X.reqs, requisitosDe: () => requisitosParaValidar(), colorPor: () => X.colorPor, notacion: () => X.ajustes.notacion, io: () => X.io, P: () => X.P, falla });

let tutorial = null;
const ITINERARIOS = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Vistas, lienzo, panel, trazas a requisitos, avisos y exportar.', pasos: [
  { t: 'Bienvenido a ' + NOMBRE, x: 'Este módulo dibuja las vistas NAFv4.1 del modelo de arquitectura guardado en la carpeta compartida del proyecto.' },
  { t: 'Tus roles', x: 'Aquí ves tus roles en este módulo. Los asigna su administrador en la pantalla inicial.', sel: '#mis-roles' },
  { t: 'Las vistas', x: 'A la izquierda, las vistas agrupadas por fila NAF: capacidades (C), lógica (L), servicios (S) y recursos (P). Elige una para dibujarla; la Matriz muestra la trazabilidad completa. Si alguien más tiene la misma vista abierta, la cabecera dice «También aquí: …»; «Importar Excel…» e «Importar ArchiMate…» añaden elementos y relaciones desde una hoja (hay plantilla) o desde un modelo ArchiMate, y el administrador tiene aquí también los Ajustes del módulo.', sel: '#lista-vistas' },
  { t: 'El lienzo', x: 'Rueda del ratón o pellizco (panel táctil o dos dedos) para acercar y alejar; arrastra el fondo para desplazar. Haz clic en una caja para seleccionarla; si puedes editar, arrástrala para moverla. Mayús+clic o Mayús+arrastre en el fondo seleccionan varias, y las flechas las mueven. Para dibujar con más sitio, «Lista de vistas» y «Ficha» (arriba a la derecha) ocultan esas columnas.', sel: '#lienzo' },
  { t: 'La notación', x: 'El proyecto se dibuja en UML o en ArchiMate, igual para todo el equipo. Se elige al crearlo y el administrador puede cambiarla en «Ajustes». Aquí tienes los enlaces a las normas. Si una relación no tiene símbolo en esa notación, se dibuja como la genérica y sale en Avisos.', sel: '#notacion' },
  { t: 'Disposición', x: 'Recoloca la vista o la selección, alinea y distribuye las cajas, activa la rejilla y deshaz o rehaz (Ctrl+Z, Ctrl+Y). Mover cajas no cambia la aprobación de la vista.', sel: '#barra-disp' },
  { t: 'Modelar en el lienzo', x: 'Arrastra un tipo de la paleta al lienzo para crear un elemento (o púlsalo). Con una caja seleccionada, arrastra el punto de su borde derecho hasta otra para relacionarlas. Ctrl+Z deshace lo creado.', sel: '#paleta' },
  { t: 'El panel del elemento', x: 'Al seleccionar una caja, el panel muestra su ficha, sus relaciones y qué se vería afectado si cambia.', sel: '#panel' },
  { t: 'Trazas a requisitos', x: 'En una capacidad, servicio, nodo, actividad, recurso, flujo de información o conexión física, el bloque «Requisitos» del panel enlaza con los requisitos del módulo Requisitos. «Resaltar sin requisito» marca los que aún no tienen ninguno.', sel: '#chk-resaltar' },
  { t: 'Flujos de información', x: '«Flujos» reúne los flujos de información de las L3 (origen, destino, información, criticidad, clasificación, escenario…), qué conexión física de las P3 lleva cada uno (o «SIN ASIGNAR»), qué enlaces sobran («HUÉRFANO») o qué se pierde si cae uno, y los bloqueantes. Todo se exporta a Excel. Una L3 o P3 con bloqueantes no se puede enviar a revisión ni aprobar.', sel: '#btn-flujos' },
  { t: 'Asignación', x: '«Asignación» cruza actividades y recursos (con función de recurso, directa o a través de un servicio) y nodos y recursos. Si puedes editar, pulsa una celda para cambiarla; Ctrl+Z lo deshace. «Huecos» lista lo que falta por asignar. La vista L4-P4 lo dibuja.', sel: '#btn-asignacion' },
  { t: 'ICD y contratos', x: 'El ICD describe las interfaces de un componente; el contrato, lo que acuerdan dos componentes conectados. «ICD» los lista con su estado, los lleva a revisión y aprobación, guarda cada versión aprobada y dice qué ha cambiado desde entonces.', sel: '#btn-icd' },
  { t: 'Decisiones', x: '«Decisiones» reúne los ASR (requisitos que condicionan la arquitectura: los propone Arquitectura y los confirma Requisitos) y los ADR (qué se decidió, qué se descartó y por qué). Un ADR aceptado no se edita: se sustituye. Si cambia un requisito o una decisión, dice qué hay que revisar.', sel: '#btn-decisiones' },
  { t: 'Presupuestos', x: '«Presupuestos» reparte el límite de un ASR (latencia, disponibilidad, capacidad…) entre equipos y conexiones, suma lo previsto con el crecimiento de su madurez y dice el margen. Si se excede, el responsable puede aceptar el riesgo. La masa, el volumen y la potencia no se reparten aquí, sino en Configuración.', sel: '#btn-presupuestos' },
  { t: '¿Listo?', x: 'El administrador elige en «Ajustes» el perfil de rigor del proyecto: Exploración, Estándar o Estricto. «¿Listo?» dice qué falta con ese perfil para aprobar las vistas y cerrar la línea base, y lleva a cada cosa. El responsable puede eximir un bloqueo con motivo y fecha.', sel: '#btn-listo' },
  { t: 'Líneas base', x: '«Líneas base» congela las vistas aprobadas con un hash (las crea y cierra el responsable) y compara cada una con el estado actual: qué vistas, elementos, relaciones y trazas han cambiado. «Ver» enseña la vista tal como quedó, en solo lectura, y «Excel» la exporta.', sel: '#btn-lineas' },
  { t: 'Documento de arquitectura', x: 'En «Exportar…», «Documento PDF» genera el documento técnico: portada, índice, una sección por vista aprobada con su diagrama y tablas, y anexos con la matriz, los flujos y los bloqueantes. Puede salir del estado actual o de una línea base cerrada.', sel: '#btn-exportar' },
  { t: 'Avisos', x: 'Aquí se listan los problemas del modelo (relaciones o campos que faltan, elementos huérfanos) y los conflictos con otros usuarios.', sel: '#avisos' },
  { t: 'Exportar', x: '«Exportar…» reúne todas las salidas: la vista actual como SVG, PNG, Markdown o PlantUML; el proyecto completo como Markdown, ArchiMate (.xml, para Archi o Sparx EA), PlantUML, documento PDF o matriz en Excel.', sel: '#btn-exportar' },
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
  X.almacen = await abrirModelo(X.io, X.P, { quien: () => X.ident.cuenta, cliente: X.ident.equipo || '', alCambio: () => programar(), alConflicto });
  X.disp = crearDisposicion({ almacen: X.almacen, colocacion: v => colocarVista({ ...entradaDisposicion(modelo(), v), rutas: false }), avisar: m => toast(m, true), alCambiar: pintarBarraActual, quien: () => X.ident.cuenta });
  document.addEventListener('keydown', tecladoDisposicion);
  X.ajustes = await leerAjustes(X.io, X.P);
  /* ?presenciaMs= solo en el navegador de demostración (las pruebas lo acortan). */
  const ms = !PR.ESCRITORIO && +new URLSearchParams(location.search).get('presenciaMs') || CADA_MS;
  X.presencia = crearPresencia({ io: X.io, dir: carpetaDatos(X.P, ID) + '/presencia', cuenta: X.ident.cuenta, cadaMs: ms,
    sesion: (X.ident.equipo || 'equipo') + '-' + Math.random().toString(36).slice(2, 10), alCambiar: c => { X.presentes = c; pintarPresencia(); } });
  addEventListener('pagehide', () => X.presencia?.parar());
  setInterval(releerAjustes, ms);
  if (!PR.ESCRITORIO) window.__arq = { almacen: X.almacen, redibujar, seleccionar: id => accionesPanel.seleccionar(id), recargarMarcas, conflicto: alConflicto, lienzo: () => X.lienzo, io: X.io, rutaLineasBase: rutaLineasBase(X.P), dirDecisiones: carpetaDatos(X.P, ID) + '/vertice/decisiones', sinTrazas: () => { X.trazasLeidas = false; } };      // solo para las pruebas
  X.vista = new URLSearchParams(location.search).get('vista');
  await recargarMarcas(false);
  const ir = refPedida(ID);
  if (ir) { const id = ir.objeto, vs = vistasOrdenadas().find(v => (v.elementos || []).includes(id)); if (vs) X.vista = vs.id; X.irA = id; }
  await cargar(); buzon.actualizar();
  if (X.irA) { const id = X.irA; X.irA = null; if (modelo().elementos.has(id)) irAElemento(id); else toast(`El elemento ${id} no existe en este proyecto`, true); }
}
async function cargar() {
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  pintar();
}

/* Marcas de requisitos de cada caja: se recalculan desde las trazas del motor (forzar = releer sin caché). */
/* Sin ninguna lectura de trazas que haya salido bien, no se sabe qué está trazado: ni marcas ni avisos «sin requisito». */
const sinTrazas = () => !X.trazasLeidas;
const requisitosParaValidar = () => sinTrazas() ? () => [null] : id => X.reqs.get(id)?.refs || [];
const marcasDe = () => sinTrazas() ? new Map() : new Map([...modelo().elementos.values()].filter(e => TIPOS[e.tipo]?.trazable)
  .map(e => [e.id, { requisitos: X.reqs.get(e.id)?.refs.length || 0, cambiado: !!X.reqs.get(e.id)?.cambiado }]));
/* Si no se pueden leer las trazas se conservan las últimas leídas y no se avisa de «sin requisito» (no se sabe). */
async function recargarMarcas(forzar = true, repintar = true) {
  const T = datosTrazas(X.io, X.P, forzar);
  [X.requisitos, X.citas] = await Promise.all([leerRequisitos(X.io, X.P, T.then(C => C.enlaces || [], () => [])), leerCitas(X.io, X.P)]);
  try {
    const C = await T;
    X.reqs = requisitosPorElemento(C.enlaces || [], C.objetos); X.trazasOk = true; X.trazasLeidas = true;
  } catch (e) {
    console.error(e);
    if (X.trazasOk !== false) toast(X.trazasLeidas ? 'No se pudieron leer las trazas a requisitos; se muestran las últimas leídas' : 'No se pudieron leer las trazas a requisitos', true);
    X.trazasOk = false;
  }
  X.marcas = marcasDe();
  if (repintar) redibujar();
}

/* El almacén avisa de cada cambio; se agrupan en un solo redibujado. */
let pendiente = 0;
/* Mientras se arrastran cajas no se redibuja (se perdería el arrastre): se espera a soltar. */
function programar() {
  if (pendiente || !$('#lienzo')) return;
  pendiente = requestAnimationFrame(function paso() {
    if (X.lienzo?.ocupado()) { pendiente = requestAnimationFrame(paso); return; }
    pendiente = 0; redibujar();
  });
}

function pintar() {
  const rs = roles(), ed = puedeEditar();
  $('#main').innerHTML = `<div class="barra-vista">
      <div id="cab-vista" class="row"></div>
      <label class="f"><input type="checkbox" id="chk-resaltar"> Resaltar sin requisito</label>
      <label class="f">Color por<select class="inp" id="sel-color"><option value="tipo">Tipo</option><option value="capa">Capa C3</option></select></label>
      <span class="small" id="notacion"></span>
      <div class="row" id="ver-cols" role="group" aria-label="Mostrar u ocultar columnas"><button type="button" class="btn sm" id="btn-ver-lista" title="Mostrar u ocultar la lista de vistas">Lista de vistas</button><button type="button" class="btn sm" id="btn-ver-panel" title="Mostrar u ocultar la ficha del elemento">Ficha</button></div>
      <div class="row" id="acc-vista"></div>
      <div class="row paleta" id="paleta" role="toolbar" aria-label="Paleta de elementos" hidden></div>
      <div class="row barra-disp" id="barra-disp" role="toolbar" aria-label="Disposición de la vista" hidden></div>
    </div>
    <div id="disposicion">
      <nav id="lista-vistas" aria-label="Vistas">${ed ? '<button type="button" class="btn sm primary" id="btn-nueva-vista">Nueva vista</button>' : ''}<button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'matriz' ? ' on' : ''}" id="btn-matriz" title="Matriz de trazabilidad">Matriz</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'flujos' ? ' on' : ''}" id="btn-flujos" title="Flujos de información L3 y su cobertura en P3">Flujos</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'asignacion' ? ' on' : ''}" id="btn-asignacion" title="Qué recurso realiza cada actividad y dónde está cada nodo">Asignación</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'icd' ? ' on' : ''}" id="btn-icd" title="ICD de cada componente y contratos entre los que se conectan">ICD</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'decisiones' ? ' on' : ''}" id="btn-decisiones" title="Requisitos que condicionan la arquitectura (ASR) y decisiones (ADR)">Decisiones</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'presupuestos' ? ' on' : ''}" id="btn-presupuestos" title="Reparto del límite de un ASR entre equipos y conexiones, y su margen">Presupuestos</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'listo' ? ' on' : ''}" id="btn-listo" title="Qué falta para aprobar y cerrar la línea base">¿Listo?</button><button type="button" class="btn sm vista-item${X.matriz && X.pantalla === 'lineas' ? ' on' : ''}" id="btn-lineas" title="Congelar las vistas aprobadas y compararlas con el estado actual">Líneas base</button><button type="button" class="btn sm vista-item" id="btn-exportar" title="Exportar la vista o el proyecto: imágenes, Markdown, ArchiMate, PlantUML, PDF o Excel">Exportar…</button>${ed ? '<button type="button" class="btn sm vista-item" id="btn-importar" title="Añadir elementos y relaciones desde una hoja de Excel">Importar Excel…</button><button type="button" class="btn sm vista-item" id="btn-importar-archimate" title="Añadir elementos y relaciones desde un modelo ArchiMate (.xml)">Importar ArchiMate…</button>' : ''}${esAdmin() ? '<button type="button" class="btn sm vista-item" id="btn-ajustes" title="Ajustes del módulo para todo el equipo">Ajustes</button>' : ''}<div id="vistas-grupos"></div><div id="mis-roles">${rs.length ? rs.map(r => `<span class="rol">${esc(PR.nombreRol(X.R, ID, r))}</span>`).join('') : '<span class="muted small">Sin rol en este módulo: solo lectura.</span>'}</div></nav>
      <div id="lienzo" aria-label="Lienzo de la vista"></div>
      <aside id="panel" aria-label="Elemento seleccionado"></aside>
    </div>
    <details id="avisos"><summary>Avisos (0)</summary><div class="cuerpo-avisos"></div></details>`;
  if ($('#btn-nueva-vista')) $('#btn-nueva-vista').onclick = nuevaVista;
  $('#btn-exportar').onclick = () => abrirExportar('proyecto');
  if ($('#btn-ajustes')) $('#btn-ajustes').onclick = editarAjustes;
  if ($('#btn-importar')) $('#btn-importar').onclick = () => importarExcel();
  if ($('#btn-importar-archimate')) $('#btn-importar-archimate').onclick = importarArchimate;
  $('#btn-matriz').onclick = () => { X.matriz = true; X.pantalla = 'matriz'; X.seleccion = null; X.ficha = false; X.impacto = null; redibujar(); };
  $('#btn-flujos').onclick = () => { X.matriz = true; X.pantalla = 'flujos'; X.seleccion = null; X.ficha = false; X.impacto = null; redibujar(); };
  $('#btn-asignacion').onclick = () => { X.matriz = true; X.pantalla = 'asignacion'; X.seleccion = null; X.ficha = false; X.impacto = null; redibujar(); };
  $('#btn-icd').onclick = () => abrirAcuerdos();
  $('#btn-decisiones').onclick = () => abrirDecisiones();
  $('#btn-presupuestos').onclick = () => abrirPresupuestos();
  $('#btn-listo').onclick = () => abrirListo();
  $('#btn-lineas').onclick = () => { X.matriz = true; X.pantalla = 'lineas'; X.lineasUI.ver = null; X.seleccion = null; X.ficha = false; X.impacto = null; cargarLineas(); };
  $('#chk-resaltar').checked = X.resaltar; $('#chk-resaltar').onchange = e => { X.resaltar = e.target.checked; marcarResaltado(); };
  $('#sel-color').value = X.colorPor;
  $('#sel-color').onchange = e => { X.colorPor = e.target.value; redibujar(); };
  pintarNotacion();
  $('#btn-ver-lista').onclick = () => verColumna('lista'); $('#btn-ver-panel').onclick = () => verColumna('panel');
  pintarColumnas();
  X.lienzo?.destruir(); X.lienzo = null; redibujar();
  ajustarAltura();
}

/* La notación es del proyecto. Sin elegir, el administrador llega a Ajustes desde aquí. */
function pintarNotacion() {
  const el = $('#notacion'); if (!el) return;
  const n = X.ajustes.notacion; el.dataset.notacion = n || '';
  el.innerHTML = n ? `Notación: ${esc(nombreNotacion(n))} <span class="muted">(${enlacesNormas(n)})</span>` : esAdmin() ? '<button type="button" class="btn sm" id="btn-notacion">Falta elegir la notación</button>' : 'Falta elegir la notación';
  if ($('#btn-notacion')) $('#btn-notacion').onclick = editarAjustes;
  $('#sel-color').disabled = n === 'archimate';
}
/* Columnas a los lados del lienzo: se pueden ocultar para dibujar con más sitio; se recuerda en este equipo. */
function pintarColumnas() {
  $('#disposicion')?.classList.toggle('sin-lista', X.sinLista); $('#disposicion')?.classList.toggle('sin-panel', X.sinPanel);
  $('#btn-ver-lista')?.setAttribute('aria-pressed', String(!X.sinLista)); $('#btn-ver-panel')?.setAttribute('aria-pressed', String(!X.sinPanel));
}
function verColumna(c) {
  const k = c === 'lista' ? 'sinLista' : 'sinPanel';
  X[k] = !X[k]; localStorage.setItem(c === 'lista' ? 'arq-sin-lista' : 'arq-sin-panel', X[k] ? '1' : '0');
  pintarColumnas(); X.lienzo?.ajustar();
}
/* Alto del lienzo: hasta el final de la ventana, dejando a la vista la cabecera de Avisos. */
const RESERVA_AVISOS = 80;   // cabecera de Avisos, su margen y el margen inferior de la página
function ajustarAltura() {
  const d = $('#disposicion'), l = $('#lienzo'); if (!d || !l) return;
  const alto = Math.max(360, Math.floor(innerHeight - (l.getBoundingClientRect().top + scrollY) - RESERVA_AVISOS));
  if (d.style.getPropertyValue('--alto-lienzo') !== alto + 'px') d.style.setProperty('--alto-lienzo', alto + 'px');
}
addEventListener('resize', ajustarAltura);
/* La barra de la vista cambia de alto al cambiar de vista o de ancho (sus botones se reparten en filas). */
new ResizeObserver(() => ajustarAltura()).observe(document.body);

function pintarLista() {
  const vs = vistasOrdenadas(), g = $('#vistas-grupos'); if (!g) return;
  $('#btn-matriz')?.classList.toggle('on', X.matriz && X.pantalla === 'matriz');
  $('#btn-lineas')?.classList.toggle('on', X.matriz && X.pantalla === 'lineas');
  $('#btn-flujos')?.classList.toggle('on', X.matriz && X.pantalla === 'flujos');
  $('#btn-icd')?.classList.toggle('on', X.matriz && X.pantalla === 'icd');
  $('#btn-decisiones')?.classList.toggle('on', X.matriz && X.pantalla === 'decisiones');
  $('#btn-listo')?.classList.toggle('on', X.matriz && X.pantalla === 'listo');
  $('#btn-presupuestos')?.classList.toggle('on', X.matriz && X.pantalla === 'presupuestos');
  $('#btn-asignacion')?.classList.toggle('on', X.matriz && X.pantalla === 'asignacion');
  g.innerHTML = FILAS.map(([f, t]) => { const l = vs.filter(v => (v.codigoNaf || '?')[0] === f); return l.length ? `<h4>${esc(t)}</h4>${l.map(v => `<button type="button" class="btn sm vista-item${v.id === X.vista && !X.matriz ? ' on' : ''}" data-vista="${esc(v.id)}" title="${esc(VISTAS[v.codigoNaf] ? VISTAS[v.codigoNaf].nombreNaf : '')}">${esc(nombreVista(v))}</button>`).join('')}` : ''; }).join('') || '<p class="muted small">Todavía no hay vistas.</p>';
  g.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { X.matriz = false; X.seleccion = null; X.ficha = false; X.impacto = null; redibujar(b.dataset.vista); });
}

/* Presencia: se anuncia la vista abierta (ninguna en la matriz) y se pinta quién más la tiene abierta. */
function anunciarPresencia() {
  const v = X.matriz ? null : X.vista;
  if (!X.presencia || v === X.enVista) return;
  X.enVista = v; X.presentes = []; pintarPresencia();
  X.presencia.estar(v);
}
function pintarPresencia() {
  const el = $('#v-presencia'); if (!el) return;
  const nombres = X.presentes.map(c => PR.nombreDe(X.R, c));
  el.hidden = !nombres.length;
  el.textContent = nombres.length ? 'También aquí: ' + nombres.join(', ') : '';
  el.title = nombres.length ? 'Tienen esta vista abierta ahora. No se bloquea nada: si editáis a la vez, los cambios se fusionan o aparecen en Avisos.' : '';
}

/* Ajustes del módulo: comunes a todo el equipo; solo el administrador los cambia. */
async function releerAjustes() {
  let a = await leerAjustes(X.io, X.P);
  if (a.ilegible && X.ajustes) a = { ...X.ajustes, ilegible: true };
  if (JSON.stringify(a) === JSON.stringify(X.ajustes)) return;
  const otra = a.notacion !== X.ajustes.notacion; X.ajustes = a; pintarNotacion();
  if (otra) programar(); else X.matriz && X.pantalla === 'listo' ? redibujar() : pintarAvisosActual();
}
/* Importar desde Excel: solo añade. Deja un único paso de deshacer «importar Excel» en la vista elegida. */
/* Importar ArchiMate: mismo diálogo y reglas que el Excel; el .xml se convierte al libro del Excel. */
function importarArchimate() {
  const leerFichero = async f => {
    const doc = new DOMParser().parseFromString(await f.text(), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error(ARCHIMATE_ILEGIBLE);
    await X.almacen.pollNow();
    return analizarExcel(modelo(), libroDeArchimate(arbolDeDocumento(doc), modelo()));
  };
  return importarExcel({ leerFichero, plantilla: null, titulo: 'Importar desde ArchiMate', etiqueta: 'Modelo ArchiMate (.xml, Open Exchange)', accept: '.xml,application/xml,text/xml', falta: 'Elige primero un fichero ArchiMate.', paso: 'importar ArchiMate' });
}
async function importarExcel(opciones = {}) {
  if (!exige(puedeEditar())) return;
  const vistas = vistasOrdenadas().map(v => [v.id, nombreVista(v)]);
  const leerFichero = async f => { const XL = await cargarXlsx(); await X.almacen.pollNow(); return analizarExcel(modelo(), leerLibro(XL, new Uint8Array(await f.arrayBuffer()))); };
  const plantilla = async () => { try { const XL = await cargarXlsx(); descargar(new Blob([XL.write(plantillaExcel(XL), { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'plantilla-arquitectura.xlsx'); } catch (e) { falla(e); } };
  const { paso = 'importar Excel', ...dialogo } = opciones;
  const r = await dialogoImportar({ vistas, vista: X.matriz ? '' : (X.vista || ''), leerFichero, plantilla, ...dialogo });
  if (!r || !exige(puedeEditar())) return;
  toast('Importando…');
  const hecho = await ejecutarImportacion(X.almacen, r.analisis, { vista: r.vista, quien: () => X.ident.cuenta, progreso: (h, t) => { if (h % 25 === 0) toast(`Importando… ${h} de ${t}`); } });
  if (r.vista) await redibujar(r.vista); else redibujar();
  if (hecho.cambios.length) await X.disp.anotar(paso, hecho.cambios);
  const { elementos: e, relaciones: n } = hecho.creados;
  if (hecho.error) toast(`Importación incompleta: se crearon ${e} elementos y ${n} relaciones; faltan ${hecho.faltan}. ${hecho.error}`, true);
  else toast(`Importados ${e} elementos y ${n} relaciones (Ctrl+Z lo deshace)`);
}
async function editarAjustes() {
  if (!exige(esAdmin())) return;
  const abiertos = X.ajustes, nuevos = await formularioAjustes(abiertos, { nombre: c => PR.nombreDe(X.R, c),
    sinSimbolo: n => validar(modelo(), { notacion: n }).filter(x => x.regla === 'relacion-sin-simbolo').map(x => x.texto) });
  if (!nuevos || !exige(esAdmin())) return;
  /* Solo lo que se ha tocado: el resto lo manda el fichero, que otro puede haber cambiado entretanto. */
  const cambios = abiertos.ilegible ? nuevos : Object.fromEntries(Object.entries(nuevos).filter(([k, v]) => v !== abiertos[k]));
  try { X.ajustes = await guardarAjustes(X.io, X.P, cambios, { por: X.ident.cuenta }); toast('Ajustes guardados para todo el equipo'); pintarNotacion(); redibujar(); }
  catch (e) { toast('No se pudieron guardar los ajustes: ' + (e.message || e), true); }
}

/* Cabecera de la vista: estado, flujo de aprobación y altas de elementos. */
function pintarCabecera() {
  const v = vistaActual(), cab = $('#cab-vista'), acc = $('#acc-vista'); if (!cab) return;
  if (!v) { cab.innerHTML = ''; acc.innerHTML = ''; return; }
  const rs = roles(), ed = puedeEditar(), mio = X.ident.cuenta, propia = v.porUltimo === mio;
  const def = VISTAS[v.codigoNaf];
  cab.innerHTML = `<strong>${esc(nombreVista(v))}</strong>${def ? `<span class="muted small">${esc(def.nombreNaf)}</span>` : ''}
    <span class="chip-estado" id="v-estado">${esc(v.estado || 'Propuesto')}${v.vistoBueno ? ' · Visto bueno de ' + esc(v.vistoBueno.por) : ''}</span>
    <span class="chip-presencia" id="v-presencia" hidden></span>`;
  pintarPresencia();
  const b = (id, t, extra = '') => `<button type="button" class="btn sm" id="${id}"${extra}>${t}</button>`;
  acc.innerHTML = [
    ed && b('btn-nuevo-elem', 'Añadir elemento nuevo'), ed && b('btn-existente', 'Añadir existente…'),
    ed && v.estado !== 'En revisión' && v.estado !== 'Aprobado' && b('v-revision', 'Enviar a revisión'),
    rs.includes('rev') && v.estado === 'En revisión' && b('v-visto', 'Visto bueno'),
    rs.includes('resp') && v.estado !== 'Aprobado' && b('v-aprobar', 'Aprobar', v.estado !== 'En revisión' || propia ? ` disabled title="${propia ? 'No puedes aprobar una vista que editaste por último' : 'Primero debe estar en revisión'}"` : ''),
    ed && v.codigoNaf === 'P3' && enlacesDirectos(modelo()).length && b('btn-convertir', 'Convertir enlaces directos', ' title="Pasa cada «se conecta con» directo entre recursos a una conexión física"'),
    ed && b('btn-borrar-vista', 'Borrar vista'),
    b('btn-exportar-vista', 'Exportar…', ' title="Exportar la vista: SVG, PNG, Markdown o PlantUML"')].filter(Boolean).join('');
  const on = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
  on('btn-exportar-vista', () => abrirExportar('vista'));
  on('btn-convertir', convertirEnlaces);
  on('btn-nuevo-elem', elementoNuevo); on('btn-existente', elementoExistente); on('btn-borrar-vista', borrarVista);
  on('v-revision', async () => exige(puedeEditar()) && await sinBloqueos('enviar a revisión') && cambiarEstado(v => ({ ...v, estado: 'En revisión', vistoBueno: null })));
  on('v-visto', () => exige(tieneRol('rev')) && cambiarEstado(v => ({ ...v, vistoBueno: { por: X.ident.cuenta, ts: new Date().toISOString() } })));
  on('v-aprobar', async () => {
    const v = vistaActual(); if (!v || !exige(tieneRol('resp'))) return;
    if (v.estado !== 'En revisión') return toast('Primero debe estar en revisión', true);
    if (v.porUltimo === X.ident.cuenta) return toast('No puedes aprobar una vista que editaste por último', true);
    if (!await sinBloqueos('aprobar')) return;
    cambiarEstado(x => ({ ...x, estado: 'Aprobado' }));
  });
}
/* Pantalla «Flujos» (sustituye al lienzo, como la Matriz). Cada alta, asignación o conversión es un paso de deshacer. */
X.flujosUI = { pestana: 'catalogo', escenario: '', texto: '' };
function pintarPantallaFlujos() {
  $('#cab-vista').innerHTML = '<strong>Flujos de información</strong> <span class="muted small">L3 Logical Interactions · P3 Resource Interactions</span>'; $('#acc-vista').innerHTML = '';
  pintarFlujos($('#lienzo'), { M: modelo(), estado: X.flujosUI, puede: puedeEditar(), acciones: accionesFlujos });
}
const accionesFlujos = {
  pestana: p => { X.flujosUI.pestana = p; pintarPantallaFlujos(); },
  filtro: (escenario, texto) => { Object.assign(X.flujosUI, { escenario, texto }); pintarPantallaFlujos(); const t = $('#fl-texto'); if (t && document.activeElement !== t && texto) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } },
  async nuevo() {
    if (!exige(puedeEditar())) return;
    const d = await formularioFlujo({ M: modelo() }); if (!d || !exige(puedeEditar())) return;
    const r = await intentar(() => crearFlujo(X.almacen, d), 'Flujo creado');
    if (r) await X.disp.anotar('nuevo flujo', r.cambios);
    redibujar();
  },
  editar: id => { const e = modelo().elementos.get(id); if (e) accionesPanel.editar(e); },
  asignar: id => { const e = modelo().elementos.get(id); if (e) accionesPanel.asignar(e); },
  borrar: id => { const e = modelo().elementos.get(id); if (e) accionesPanel.borrar(e); },
  ir: id => accionesPanel.seleccionar(id),
  async excel() {
    try { const XL = await cargarXlsx(); descargar(new Blob([XL.write(libroFlujos(XL, modelo()), { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `flujos-${await codigoProyecto()}.xlsx`); }
    catch (e) { falla(e); }
  },
};
/* Pantalla «Asignación» (L4-P4): matrices de actividades y nodos por recurso, y lo que falta. Cada celda es un paso de deshacer. */
X.asignacionUI = { pestana: 'actividades' };
function pintarPantallaAsignacion() {
  $('#cab-vista').innerHTML = '<strong>Asignación</strong> <span class="muted small">L4-P4 Activity to Function Mapping</span>'; $('#acc-vista').innerHTML = '';
  pintarAsignacion($('#lienzo'), { M: modelo(), estado: X.asignacionUI, puede: puedeEditar(), acciones: accionesAsignacion });
}
const enfocarCelda = (fila, rec) => document.querySelector(`#tabla-asignacion [data-fila="${CSS.escape(fila)}"][data-rec="${CSS.escape(rec)}"]`)?.focus({ preventScroll: true });
async function guardarCelda(fila, rec, f) {
  const r = await intentar(f); if (r?.cambios.length) await X.disp.anotar('asignar', r.cambios);
  redibujar(); enfocarCelda(fila, rec);
}
let guardandoNodo = false;      // un doble clic no crea la relación dos veces
const accionesAsignacion = {
  pestana: p => { X.asignacionUI.pestana = p; pintarPantallaAsignacion(); $('#as-' + p)?.focus(); },
  async celda(actividadId, recursoId) {
    if (!exige(puedeEditar())) return;
    const M = modelo(), actividad = M.elementos.get(actividadId), recurso = M.elementos.get(recursoId); if (!actividad || !recurso) return;
    const d = await dialogoAsignarActividad({ actividad, recurso, opciones: opcionesCelda(M, actividadId, recursoId), capa: capaPropuesta(recurso) });
    if (!d || !exige(puedeEditar())) return enfocarCelda(actividadId, recursoId);
    await guardarCelda(actividadId, recursoId, () => asignarActividad(X.almacen, { actividad: actividadId, recurso: recursoId, ...d }));
  },
  async nodo(nodo, recurso, poner) {
    if (guardandoNodo || !exige(puedeEditar())) return;
    guardandoNodo = true;
    try { await guardarCelda(nodo, recurso, () => asignarNodo(X.almacen, { nodo, recurso, poner })); } finally { guardandoNodo = false; }
  },
  ir: id => accionesPanel.seleccionar(id),
  async excel() {
    try { const XL = await cargarXlsx(); descargar(new Blob([XL.write(libroAsignacion(XL, modelo()), { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `asignacion-${await codigoProyecto()}.xlsx`); }
    catch (e) { falla(e); }
  },
};
/* Pantalla «ICD y contratos». Lo que se aprueba es el contenido que estaba en pantalla al pulsar «Aprobar». */
X.icdUI = { pestana: 'icd', sel: null };
function abrirAcuerdos(sel) {
  X.matriz = true; X.pantalla = 'icd'; X.seleccion = null; X.ficha = false; X.impacto = null;
  if (sel) X.icdUI = { pestana: sel.startsWith('ICD.') ? 'icd' : 'contratos', sel };
  redibujar(); if (sel) verFichaAcuerdo();
}
const verFichaAcuerdo = () => document.querySelector('#ic-estado')?.scrollIntoView({ block: 'nearest' });
function pintarPantallaAcuerdos() {
  $('#cab-vista').innerHTML = '<strong>ICD y contratos</strong> <span class="muted small">interfaces de cada componente y acuerdos entre los que se conectan</span>'; $('#acc-vista').innerHTML = '';
  pintarAcuerdos($('#lienzo'), { M: modelo(), estado: X.icdUI, cuenta: X.ident.cuenta, requisitosDe: requisitosParaValidar(), requisitos: X.requisitos, acciones: accionesAcuerdos,
    permisos: { editar: puedeEditar(), revisar: tieneRol('rev'), aprobar: tieneRol('resp') } });
}
const extremosDe = f => f.id.startsWith('ICD.') ? [f.componente.id] : f.extremos.map(e => e.id);
/* Aplica `f` al documento guardado y repinta; los motivos por los que no se puede salen como aviso. */
async function cambiarAcuerdo(id, f, ok) { await intentar(async () => X.almacen.guardarAcuerdo(await f(modelo().acuerdos.get(id))), ok); redibujar(); }
const accionesAcuerdos = {
  pestana: p => { X.icdUI = { pestana: p, sel: null }; pintarPantallaAcuerdos(); $('#ic-' + p)?.focus(); },
  elegir: id => { X.icdUI.sel = id; pintarPantallaAcuerdos(); verFichaAcuerdo(); },
  ir: id => accionesPanel.seleccionar(id),
  decision: id => abrirDecisiones(id),
  presupuesto: id => abrirPresupuestos(id),
  async editar(f) {
    if (!exige(puedeEditar())) return;
    const ex = extremosDe(f), ac = modelo().acuerdos.get(f.id) || AC.acuerdoNuevo(modelo(), ex, X.ident.cuenta), es = ex.map(id => modelo().elementos.get(id));
    const d = await formularioAcuerdo(ac, es.map(e => e.codigo || e.id), esExterno(es[0])); if (!d || !exige(puedeEditar())) return;
    /* Se guarda sobre lo que había al abrir el formulario: si otro lo cambió entretanto, sale como conflicto. */
    await cambiarAcuerdo(f.id, () => AC.editar(ac, d, X.ident.cuenta), 'Guardado');
  },
  async interfaz(f) {
    if (!exige(puedeEditar())) return;
    const datos = await formularioElemento(null, { tiposPermitidos: ['interfazRecurso'], M: modelo() }); if (!datos || !exige(puedeEditar())) return;
    const r = await intentar(() => AC.crearInterfaz(X.almacen, { componente: f.componente.id, datos }), 'Interfaz creada');
    if (r) await X.disp.anotar('nueva interfaz', r.cambios);
    redibujar();
  },
  async interfaces(f) {
    if (!exige(puedeEditar())) return;
    const M = modelo(), rel = (tipo, de) => [...M.relaciones.values()].filter(r => r.tipo === tipo && r.de === de).map(r => M.elementos.get(r.a)).filter(e => e && e.estado !== 'Retirado');
    const cs = await dialogoInterfaces(f.conexiones.flatMap(conexion => f.extremos.map(componente => {
      const opciones = rel('ofrece', componente.id).filter(e => e.tipo === 'interfazRecurso'), usa = new Set(rel('usa', conexion.id).map(e => e.id));
      return { conexion, componente, opciones, actual: opciones.find(t => usa.has(t.id))?.id || null };
    })));
    if (!cs?.length || !exige(puedeEditar())) return;
    const hechos = [];
    await intentar(async () => { for (const c of cs) hechos.push(...(await AC.usarInterfaz(X.almacen, c)).cambios); }, 'Interfaces guardadas');
    if (hechos.length) await X.disp.anotar('interfaces', hechos);
    redibujar();
  },
  revision: f => exige(puedeEditar()) && cambiarAcuerdo(f.id, ac => AC.aRevision(modelo(), ac, { cuenta: X.ident.cuenta, requisitosDe: requisitosParaValidar() }), 'Enviado a revisión'),
  visto: f => exige(tieneRol('rev')) && cambiarAcuerdo(f.id, ac => AC.vistoBueno(ac, X.ident.cuenta), 'Visto bueno anotado'),
  md: f => exportarAcuerdo(f.id),
  retirar: f => exige(puedeEditar()) && cambiarAcuerdo(f.id, ac => AC.retirar(ac, X.ident.cuenta), 'Retirado'),
  async aprobar(f) {
    if (!exige(tieneRol('resp'))) return;
    const visto = AC.firma(AC.contenido(modelo(), extremosDe(f), requisitosParaValidar())), rev = f.acuerdo.rev;
    if (!await confirmar('Aprobar', `Se guardará una versión nueva de «${f.acuerdo.referencia}» con el contenido que tienes en pantalla. Las versiones no se modifican ni se borran. ¿Aprobar?`, { boton: 'Aprobar' }) || !exige(tieneRol('resp')) || !await conTrazas()) return;
    await cambiarAcuerdo(f.id, async () => {
      await X.almacen.pollNow(); const ac = modelo().acuerdos.get(f.id);
      if (ac?.rev !== rev) throw new Error('El documento ha cambiado mientras lo leías: revísalo y vuelve a aprobar');
      return AC.aprobar(modelo(), ac, { cuenta: X.ident.cuenta, visto, requisitosDe: requisitosParaValidar() });
    }, 'Aprobado');
  },
};
/* Pantalla «Decisiones» (ASR y ADR). Antes de decidir se releen los requisitos y la carpeta; se confirma o acepta lo que había en pantalla. */
X.decisionesUI = { pestana: 'asr', sel: null };
function abrirDecisiones(sel) {
  X.matriz = true; X.pantalla = 'decisiones'; X.seleccion = null; X.ficha = false; X.impacto = null;
  if (sel) X.decisionesUI = { pestana: sel.startsWith('ASR.') ? 'asr' : 'adr', sel };
  redibujar(); if (sel) verFichaDecision(); recargarMarcas(true);
}
const verFichaDecision = () => document.querySelector('#de-estado')?.scrollIntoView({ block: 'nearest' });
const puedeConfirmar = () => PR.rolesEn(X.R, X.ident.cuenta, 'requisitos').some(r => ['validador', 'autoridad'].includes(r));
function pintarPantallaDecisiones() {
  $('#cab-vista').innerHTML = '<strong>Decisiones</strong> <span class="muted small">requisitos que condicionan la arquitectura (ASR) y decisiones tomadas (ADR)</span>'; $('#acc-vista').innerHTML = '';
  pintarDecisiones($('#lienzo'), { M: modelo(), estado: X.decisionesUI, requisitos: X.requisitos, citas: X.citas, trazados: new Set([...X.reqs.values()].flatMap(r => r.refs)), cuenta: X.ident.cuenta, acciones: accionesDecisiones,
    permisos: { editar: puedeEditar(), confirmar: puedeConfirmar(), revisar: tieneRol('rev'), aprobar: tieneRol('resp') } });
}
/* Aplica `f` al documento recién leído (null si aún no existe) y repinta; devuelve lo guardado. */
async function decidir(id, f, ok) {
  const r = await intentar(async () => { await recargarMarcas(true, false); await X.almacen.pollNow(); return X.almacen.guardarDecision(await f(modelo().decisiones.get(id) || null)); }, ok);
  redibujar(); return r;
}
const requisitoLeido = ref => { if (!X.requisitos) throw new Error(DE.NO_LEIDOS); return X.requisitos.get(ref); };
const yo = () => X.ident.cuenta;
async function formularioDecision(d) {
  const M = modelo(), con = (ids, xs) => [...xs, ...ids.filter(id => !xs.some(x => x.id === id)).map(id => ({ id, texto: id.replace(/^req:/, '') + ' (ya no está disponible)' }))];
  const asrs = DE.listaAsr(M, X.requisitos).filter(a => a.estado !== 'No es ASR').map(a => ({ id: a.ref, texto: `${DE.codReq(a.ref)}${a.requisito ? ' · ' + a.requisito.titulo : ''} (${a.estado})` }));
  const elementos = [...M.elementos.values()].filter(e => e.estado !== 'Retirado').sort(porCodigo).map(e => ({ id: e.id, texto: `${e.codigo || e.id} · ${e.nombre}` }));
  return formularioAdr(d, { asrs: con(d.asrs, asrs), elementos: con(d.elementos, elementos) });
}
async function guardarAdrNuevo(d) {
  const datos = await formularioDecision(d); if (!datos || !exige(puedeEditar())) return;
  const r = await intentar(() => X.almacen.guardarDecision(DE.editarAdr(d, datos, yo())), 'ADR guardado'); if (r) X.decisionesUI = { pestana: 'adr', sel: r.id };
  redibujar(); verFichaDecision();
}
async function proponerAsr(requisito) {
  const previo = modelo().decisiones.get(DE.idAsr(requisito.ref)) || null;
  const d = await formularioAsr(previo, requisito); if (!d || !exige(puedeEditar())) return;
  /* Sobre lo que había al abrir el formulario: si otro lo cambió entretanto, sale como conflicto. */
  if (await decidir(null, () => DE.proponer(previo, { requisito: requisitoLeido(requisito.ref), ...d }, yo()), 'ASR propuesto')) { X.decisionesUI = { pestana: 'asr', sel: DE.idAsr(requisito.ref) }; redibujar(); verFichaDecision(); }
}
const accionesDecisiones = {
  pestana: p => { X.decisionesUI = { pestana: p, sel: null }; pintarPantallaDecisiones(); $('#de-' + p)?.focus(); },
  elegir: id => { X.decisionesUI = { pestana: id.startsWith('ASR.') ? 'asr' : 'adr', sel: id }; pintarPantallaDecisiones(); verFichaDecision(); },
  ir: id => accionesPanel.seleccionar(id),
  presupuesto: id => abrirPresupuestos(id),
  proponer: f => exige(puedeEditar()) && proponerAsr(f.requisito),
  otro() {
    if (!exige(puedeEditar())) return;
    abrirBuscador({ placeholder: 'Buscar un requisito…', vacio: 'Ningún requisito sin proponer con esa búsqueda', buscar: q => [...(X.requisitos?.values() || [])]
      .filter(r => r.estado !== 'Rechazado' && !['Propuesto', 'Confirmado'].includes(modelo().decisiones.get(DE.idAsr(r.ref))?.estado) && `${r.ref} ${r.titulo}`.toLowerCase().includes(q.toLowerCase()))
      .map(r => ({ id: DE.codReq(r.ref), titulo: r.titulo, sub: [r.tipoReq, r.estado].filter(Boolean).join(' · '), abrir: () => proponerAsr(r) })) });
  },
  confirmar: f => { const visto = DE.firmaAsr(f.asr, f.requisito); return exige(puedeConfirmar()) && decidir(f.id, a => DE.confirmar(a, { requisito: requisitoLeido(f.ref), visto, cuenta: yo() }), 'ASR confirmado'); },
  async descartar(f) {
    const puede = () => puedeConfirmar() || (!!f.candidato && puedeEditar()); if (!exige(puede())) return;
    const motivo = await pedirMotivo('No es ASR', `${DE.codReq(f.ref)} no condiciona la arquitectura. Si el requisito cambia, volverá a la lista de candidatos.`, 'No es ASR'); if (!motivo || !exige(puede())) return;
    await decidir(f.id, a => {
      if ((a?.rev || 0) !== (f.asr?.rev || 0)) throw new Error('Otra persona ha cambiado este ASR: revísalo');
      return DE.descartar(a, { requisito: requisitoLeido(f.ref), motivo, cuenta: yo() });
    }, 'Anotado: no es ASR');
  },
  retirar: f => exige(puedeEditar()) && decidir(f.id, a => DE.retirarAsr(a, yo()), 'Propuesta retirada'),
  nuevo: () => exige(puedeEditar()) && guardarAdrNuevo(DE.adrNuevo({}, yo())),
  async sustituir(f) { if (!exige(puedeEditar())) return; const d = await intentar(() => DE.sustituir(modelo(), f.adr, yo())); if (d) await guardarAdrNuevo(d); },
  async editar(f) {
    if (!exige(puedeEditar())) return;
    const d = f.adr, datos = await formularioDecision(d); if (!datos || !exige(puedeEditar())) return;
    await intentar(() => X.almacen.guardarDecision(DE.editarAdr(d, datos, yo())), 'ADR guardado'); redibujar();
  },
  revision: f => exige(puedeEditar()) && decidir(f.id, d => DE.aRevisionAdr(d, yo()), 'Enviado a revisión'),
  visto: f => exige(tieneRol('rev')) && decidir(f.id, d => DE.vistoBuenoAdr(d, yo()), 'Visto bueno anotado'),
  async aceptar(f) {
    if (!exige(tieneRol('resp'))) return;
    const visto = DE.firmaAdr(f.adr);
    if (!await confirmar('Aceptar', `${f.id} «${f.adr.titulo}» quedará aceptado y ya no se podrá editar, solo sustituir.${f.adr.sustituye ? ` ${f.adr.sustituye} quedará sustituido y habrá que revisar los elementos de los dos.` : ''} ¿Aceptar?`, { boton: 'Aceptar ADR' }) || !exige(tieneRol('resp'))) return;
    await decidir(f.id, d => DE.aceptar(modelo(), d, { cuenta: yo(), visto, requisitos: X.requisitos }), 'ADR aceptado');
  },
  async rechazar(f) {
    if (!exige(tieneRol('resp'))) return;
    const motivo = await pedirMotivo('Rechazar', `${f.id} quedará rechazado y ya no se podrá editar.`, 'Rechazar'); if (!motivo || !exige(tieneRol('resp'))) return;
    await decidir(f.id, d => DE.rechazar(d, { motivo, cuenta: yo() }), 'ADR rechazado');
  },
  async sigue(f) {
    if (!exige(tieneRol('resp'))) return;
    const motivo = await pedirMotivo('Sigue valiendo', `Los ASR de ${f.id} han cambiado. Di por qué la decisión sigue siendo válida.`, 'Sigue valiendo'); if (!motivo || !exige(tieneRol('resp'))) return;
    await decidir(f.id, d => DE.sigueValiendo(modelo(), d, { motivo, cuenta: yo(), requisitos: X.requisitos }), 'Anotado: sigue valiendo');
  },
  md: f => exportarAdr(f.id, X.requisitos),
  revisado: (id, elemento) => exige(puedeEditar()) && decidir(id, d => DE.elementoRevisado(modelo(), d, elemento, yo()), 'Marcado como revisado'),
};
/* Pantalla «Presupuestos». Antes de repasar o aceptar un riesgo se releen los requisitos y la carpeta. */
X.presupuestosUI = { sel: null };
function abrirPresupuestos(sel) {
  X.matriz = true; X.pantalla = 'presupuestos'; X.seleccion = null; X.ficha = false; X.impacto = null;
  if (sel) X.presupuestosUI = { sel };
  redibujar(); if (sel) verFichaPresupuesto(); recargarMarcas(true);
}
const verFichaPresupuesto = () => document.querySelector('#pt-estado')?.scrollIntoView({ block: 'nearest' });
function pintarPantallaPresupuestos() {
  $('#cab-vista').innerHTML = '<strong>Presupuestos</strong> <span class="muted small">reparto del límite de un ASR entre equipos y conexiones</span>'; $('#acc-vista').innerHTML = '';
  pintarPresupuestos($('#lienzo'), { M: modelo(), estado: X.presupuestosUI, requisitos: X.requisitos, cuenta: yo(), acciones: accionesPresupuestos, permisos: { editar: puedeEditar(), aprobar: tieneRol('resp') } });
}
async function cambiarPresupuesto(id, f, ok) {
  await intentar(async () => { await recargarMarcas(true, false); await X.almacen.pollNow(); return X.almacen.guardarPresupuesto(await f(modelo().presupuestos.get(id))); }, ok); redibujar();
}
/* Se guarda sobre lo que había al abrir el formulario: si otro lo cambió entretanto, sale como conflicto. */
async function editarPresupuesto(p) {
  const M = modelo(), els = [...M.elementos.values()].filter(e => PT.TIPOS_PARTIDA.includes(e.tipo) && e.estado !== 'Retirado').sort(porCodigo).map(e => ({ id: e.id, texto: `${e.codigo || e.id} · ${e.nombre}` }));
  for (const { elemento: id } of p.partidas) if (!els.some(e => e.id === id)) { const e = M.elementos.get(id); els.push({ id, texto: e ? `${e.codigo || id} · ${e.nombre} (${e.estado})` : `${id} (ya no está en el modelo)` }); }
  const d = await formularioPresupuesto(p, { elementos: els, error: d => { try { PT.editar(M, p, d, yo()); return ''; } catch (e) { return e.message + '.'; } } }); if (!d || !exige(puedeEditar())) return;
  const nuevo = PT.editar(modelo(), p, d, yo()); if (nuevo === p) return;
  const r = await intentar(() => X.almacen.guardarPresupuesto(nuevo), 'Presupuesto guardado'); if (r) X.presupuestosUI = { sel: r.id };
  redibujar(); verFichaPresupuesto();
}
const accionesPresupuestos = {
  elegir: id => { X.presupuestosUI = { sel: id }; pintarPantallaPresupuestos(); verFichaPresupuesto(); },
  ir: id => accionesPanel.seleccionar(id),
  decision: id => abrirDecisiones(id),
  nuevo() {
    if (!exige(puedeEditar())) return;
    abrirBuscador({ placeholder: 'Buscar un ASR con límite…', vacio: 'Ningún ASR con un límite que se reparta aquí. Los ASR se proponen en «Decisiones»; la masa, el volumen y la potencia se reparten en Configuración', buscar: q => DE.listaAsr(modelo(), X.requisitos)
      .filter(a => ['Propuesto', 'Confirmado'].includes(a.estado) && a.requisito?.limite && `${a.ref} ${a.requisito.titulo}`.toLowerCase().includes(q.toLowerCase()))
      .map(a => ({ id: DE.codReq(a.ref), titulo: a.requisito.titulo, sub: PT.textoLimite(a.requisito.limite), abrir: async () => { const p = await intentar(() => PT.nuevo(modelo(), a.requisito, X.requisitos, yo())); if (p) editarPresupuesto(p); } })) });
  },
  editar: f => exige(puedeEditar()) && editarPresupuesto(f.p),
  repasado: f => exige(puedeEditar()) && cambiarPresupuesto(f.id, p => PT.repasado(modelo(), p, { requisitos: X.requisitos, cuenta: yo() }), 'Repasado'),
  async riesgo(f) {
    if (!exige(tieneRol('resp'))) return;
    const visto = PT.firma(f.p, X.requisitos), d = await formularioRiesgo(`${f.id} «${f.p.nombre}» prevé ${PT.cifra(f.calculo.total)} ${f.limite.unidad} frente a ${PT.textoLimite(f.limite)}. Si empeora o cambia el límite, habrá que aceptarlo otra vez.`); if (!d || !exige(tieneRol('resp'))) return;
    await cambiarPresupuesto(f.id, p => PT.aceptarRiesgo(modelo(), p, { requisitos: X.requisitos, visto, cuenta: yo(), ...d }), 'Riesgo aceptado');
  },
  async retirar(f) {
    if (!exige(puedeEditar()) || !await confirmar('Retirar', `${f.id} «${f.p.nombre}» dejará de salir en la lista y en los avisos. ¿Retirar?`, { boton: 'Retirar', peligro: true }) || !exige(puedeEditar())) return;
    await cambiarPresupuesto(f.id, p => PT.retirar(p, yo()), 'Retirado');
  },
  md: f => exportarPresupuesto(f.id, X.requisitos),
};
/* Una línea base cerrada sale con la notación que congeló (las de antes, con las cajas propias); lo demás, con la del proyecto. */
const notacionDe = lb => lb?.estado === 'cerrada' ? lb.notacion || null : X.ajustes.notacion;
/* Pantalla «Líneas base»: los ficheros se leen al entrar y tras cada acción; la comparación se calcula al pintar
   (sigue al modelo en vivo). «Ver» dibuja la vista congelada en solo lectura en el mismo lienzo. */
X.lineasUI = { lineas: [], integridad: new Map(), sel: null, ver: null };
async function cargarLineas(sel = X.lineasUI.sel) {
  try {
    const ls = await listarLineas(X.io, X.P);
    X.lineasUI = { ...X.lineasUI, lineas: ls, integridad: new Map(await Promise.all(ls.map(async l => [l.id, await verificarLinea(l)]))), sel: ls.some(l => l.id === sel) ? sel : null };
  } catch (e) { falla(e); }
  redibujar();
}
function pintarPantallaLineas() {
  const U = X.lineasUI, lb = U.lineas.find(l => l.id === U.sel), cont = $('#lienzo');
  if (U.ver && lb && lb.vistas.some(v => v.id === U.ver)) {
    const v = lb.vistas.find(x => x.id === U.ver);
    $('#cab-vista').innerHTML = `<strong>Línea base ${esc(lb.nombre)} · ${esc(nombreVista(v))}</strong> <span class="muted small">(solo lectura, ${esc(lb.estado)})</span>`;
    $('#acc-vista').innerHTML = '<button type="button" class="btn sm" id="btn-volver-lb">Volver</button>';
    $('#btn-volver-lb').onclick = () => { X.lineasUI.ver = null; redibujar(); };
    const clave = lb.id + '|' + v.id, estado = X.lineasUI.estadoVisor?.clave === clave ? X.lineasUI.estadoVisor.estado : undefined;
    X.lienzo = montarLienzo(cont, dibujarVista(modeloDe(lb), v.id, { colorPor: X.colorPor, notacion: notacionDe(lb) }), { editable: false, estado });
    X.lineasUI.estadoVisor = { clave };
    cont.classList.remove('editable');
    return;
  }
  U.ver = null;
  $('#cab-vista').innerHTML = '<strong>Líneas base</strong> <span class="muted small">vistas aprobadas congeladas y sus cambios</span>'; $('#acc-vista').innerHTML = '';
  pintarLineasBase(cont, { lineas: U.lineas, integridad: U.integridad, sel: U.sel, diff: lb ? compararLinea(lb, modelo(), X.trazasLeidas ? X.reqs : null, X.requisitos) : null,
    puede: { proponer: tieneRol('resp') || esAdmin(), cerrar: tieneRol('resp') }, acciones: accionesLineas });
}
/* Antes de proponer o cerrar se releen las trazas: una línea base sin ellas parecería decir que no había ninguna. */
async function conTrazas() {
  await recargarMarcas(true, false);
  if (X.trazasOk !== true) toast('No se han podido leer las trazas a requisitos; vuelve a intentarlo', true);
  return X.trazasOk === true;
}
const accionesLineas = {
  async nueva(id) {
    if (!exige(tieneRol('resp') || esAdmin())) return;
    const l = id && X.lineasUI.lineas.find(x => x.id === id), d = l ? { id, nombre: l.nombre, descripcion: l.descripcion || '' } : await formularioLineaBase();
    if (!d || !exige(tieneRol('resp') || esAdmin()) || !await conTrazas()) return;
    try { const lb = await proponerLinea(X.io, X.P, modelo(), { ...d, por: X.ident.cuenta, reqs: X.reqs, requisitos: X.requisitos }); toast(`Propuesta «${lb.nombre}» guardada`); await cargarLineas(lb.id); }
    catch (e) { falla(e); }
  },
  regenerar: id => accionesLineas.nueva(id),
  async cerrar(id) {
    const l = X.lineasUI.lineas.find(x => x.id === id); if (!l || !exige(tieneRol('resp'))) return;
    const antes = informeActual(); if (antes.sinLeer.length || antes.bloqueos.length) return explicarBloqueos('cerrar la línea base', antes);
    const d = await dialogoCerrarLineaBase(l.nombre); if (!d || !exige(tieneRol('resp')) || !await conTrazas()) return;
    try { const inf = await informeFresco(); await cerrarLinea(X.io, X.P, modelo(), id, { por: X.ident.cuenta, comentario: d.comentario, reqs: X.reqs, requisitos: X.requisitos, informe: inf, notacion: X.ajustes.notacion }); toast(`Línea base «${l.nombre}» cerrada y sellada`); await cargarLineas(id); }
    catch (e) { falla(e); await cargarLineas(id); }
  },
  comparar: id => { X.lineasUI.sel = id; redibujar(); },
  ver: vista => { X.lineasUI.ver = vista; redibujar(); },
  async excel(id) {
    const lb = X.lineasUI.lineas.find(x => x.id === id); if (!lb) return;
    try { const XL = await cargarXlsx(); descargar(new Blob([XL.write(libroLineaBase(XL, lb, compararLinea(lb, modelo(), X.trazasLeidas ? X.reqs : null, X.requisitos)), { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `linea-base-${lb.id}.xlsx`); }
    catch (e) { falla(e); }
  },
};
/* Ventana «Exportar»: todas las salidas del módulo, de la vista actual o del proyecto. */
async function abrirExportar(alcance) {
  let lineas = [];
  try { const ls = (await listarLineas(X.io, X.P)).filter(l => l.estado === 'cerrada'); lineas = (await Promise.all(ls.map(async l => await verificarLinea(l) ? l : null))).filter(Boolean); }
  catch (e) { console.error(e); }
  const v = X.matriz ? null : vistaActual();
  const paraElegir = vs => [...vs].sort(porVista).map(x => ({ id: x.id, codigoNaf: x.codigoNaf, nombre: x.nombre || VISTAS[x.codigoNaf]?.nombre, estado: x.estado }));
  const d = await dialogoExportar({ vista: v && { codigoNaf: v.codigoNaf, nombre: nombreVista(v) }, alcance, notacion: X.ajustes.notacion,
    lineas: lineas.map(l => ({ id: l.id, nombre: l.nombre, vistas: paraElegir(l.vistas) })), vistas: paraElegir(modelo().vistas.values()) }); if (!d) return;
  const avisar = avisos => { if (avisos.length) toast(avisos[0] + (avisos.length > 1 ? ` (y ${avisos.length - 1} aviso(s) más)` : ''), true); };
  if (d.alcance === 'vista') return d.formato === 'puml' ? avisar(await exportarPlantuml()) : exportarVista(d.formato);
  if (d.formato === 'md') return exportarProyecto();
  if (d.formato === 'archimate') return avisar(await exportarArchimate());
  if (d.formato === 'paquete') return avisar(await exportarPaquete(lineas.find(l => l.id === d.origen) || null, d.vistas));
  if (d.formato === 'excel') return exportarExcel();
  if (d.formato === 'pdf') return generarDocumento(lineas.find(l => l.id === d.origen) || null);
}
const tituloProyecto = async () => { const ficha = await PR.leerFicha(X.io, X.P).catch(() => null); return [ficha?.codigo, ficha?.nombre].filter(Boolean).join(' · ') || await codigoProyecto(); };
const hoy = () => new Date().toISOString().slice(0, 10);
/* Documento de arquitectura en PDF: del estado actual o de una línea base cerrada e íntegra (lb; null = estado actual), con las vistas elegidas
   (ids; null = las aprobadas). Con línea base, texto y diagramas salen de su modelo congelado. Sin vistas, avisa y devuelve null. */
async function crearPdf(lb, vistas = null) {
  if (!lb) await recargarMarcas(true, false);
  const c = contenidoDocumento(modelo(), { reqs: X.trazasLeidas ? X.reqs : null, origen: lb ? { tipo: 'linea', lb } : { tipo: 'actual' }, autor: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario) || X.ident.cuenta,
    proyecto: await tituloProyecto(), fecha: hoy(), vistas, requisitos: X.requisitos, informe: lb ? null : informeActual() });
  if (!c.vistas.length) { toast(vistas ? 'Las vistas elegidas ya no existen' : 'No hay vistas aprobadas que poner en el documento', true); return null; }
  toast('Generando el documento…');
  const Mdoc = lb ? modeloDe(lb) : modelo(), imagenes = new Map();
  for (const v of c.vistas) {
    const svg = dibujarVista(Mdoc, v.id, { colorPor: X.colorPor, notacion: notacionDe(lb) }), [, , ancho, alto] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    imagenes.set(v.id, { png: new Uint8Array(await (await svgAPng(svg, 2)).arrayBuffer()), ancho, alto });
  }
  return pintarPdf(await cargarPdf(), c, imagenes).output('blob');
}
async function generarDocumento(lb) {
  try {
    const pdf = await crearPdf(lb); if (!pdf) return;
    descargar(pdf, `arquitectura-${await codigoProyecto()}${lb ? '-' + lb.id : ''}.pdf`);
    toast('Documento generado');
  } catch (e) { falla(e); }
}
/* Paquete de diseño (.zip): índice, PDF con las vistas elegidas y una carpeta por vista (.puml y .md); devuelve los avisos. */
async function exportarPaquete(lb, vistas) {
  try {
    const pdf = await crearPdf(lb, vistas); if (!pdf) return [];
    const { ficheros, avisos } = ficherosPaquete(lb ? modeloDe(lb) : modelo(), { vistas, notacion: notacionDe(lb), proyecto: await tituloProyecto(), fecha: hoy(),
      origen: lb ? `Línea base ${lb.nombre}, cerrada el ${String(lb.cerrada || '').slice(0, 10)}` : 'Estado actual', requisitosDe: lb ? id => lb.trazas?.[id] || [] : requisitosParaValidar(), requisitos: X.requisitos });
    const zip = new (await cargarZip())();
    for (const f of ficheros) zip.file(f.ruta, f.texto);
    zip.file('documento.pdf', pdf);
    descargar(await zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE' }), `arquitectura-${await codigoProyecto()}${lb ? '-' + lb.id : ''}-${hoy()}.zip`);
    if (!avisos.length) toast('Paquete generado');
    return avisos;
  } catch (e) { falla(e); return []; }
}
async function convertirEnlaces() {
  if (!exige(puedeEditar())) return;
  const r = await intentar(() => convertirEnlacesDirectos(X.almacen, { quien: () => X.ident.cuenta }));
  if (!r) return;
  if (r.cambios.length) await X.disp.anotar('convertir enlaces directos', r.cambios);
  toast(`${r.creados.length} enlace${r.creados.length === 1 ? '' : 's'} convertido${r.creados.length === 1 ? '' : 's'} en conexión física (Ctrl+Z lo deshace)`);
  redibujar();
}
/* Avisos del modelo (los mismos que se pintan) y lo que bloquea con el perfil del proyecto. */
const avisosModelo = () => validar(modelo(), { requisitosDe: requisitosParaValidar(), requisitos: X.requisitos, exigirRequisitoEnServicios: X.ajustes.exigirRequisitoEnServicios, notacion: X.ajustes.notacion });
const informeActual = (avisos = avisosModelo()) => informe(modelo(), { avisos, perfil: X.ajustes.perfil, reqs: X.reqs, hoy: hoy(),
  sinLeer: [X.ajustes.ilegible && 'ajustes', !X.requisitos && 'requisitos', X.trazasOk !== true && 'trazas'].filter(Boolean) });
/* Antes de aprobar o cerrar se relee todo: el perfil, un requisito o el modelo pueden haber cambiado en otro equipo. */
async function informeFresco() {
  await releerAjustes(); await recargarMarcas(true, false); await X.almacen.pollNow();
  return informeActual();
}
async function explicarBloqueos(accion, inf, filas, vista = null) {
  if (await confirmar(`No se puede ${accion}`, porQueNo(inf, filas), { boton: 'Ver qué falta' })) abrirListo(vista);
}
/* true si la vista abierta puede seguir. Si mientras se comprobaba cambió lo que se revisa, no: no es lo que se estaba viendo. */
async function sinBloqueos(accion) {
  const previa = vistaActual(), inf = await intentar(informeFresco); if (!previa || !inf) return false;
  const actual = modelo().vistas.get(previa.id);
  if (X.vista !== previa.id || !actual || actual.estado !== previa.estado || cambiaContenidoVista(previa, actual)) { toast('La vista ha cambiado mientras se comprobaba: revísala y vuelve a intentarlo', true); redibujar(); return false; }
  const b = bloqueosDeVista(inf, previa.id);
  if (!b.length && !inf.sinLeer.length) return true;
  await explicarBloqueos(accion, inf, b, previa.id);
  return false;
}
/* Pantalla «¿Listo?». Con `vista`, encabeza lo que impide aprobar esa. */
X.listoUI = { vista: null };
function abrirListo(vista = null) {
  X.matriz = true; X.pantalla = 'listo'; X.listoUI = { vista }; X.seleccion = null; X.ficha = false; X.impacto = null;
  redibujar(); recargarMarcas(true);
}
const nombreVistaId = id => { const v = modelo().vistas.get(id); return v ? nombreVista(v) : id; };
function pintarPantallaListo() {
  const id = modelo().vistas.has(X.listoUI.vista) ? X.listoUI.vista : null;
  $('#cab-vista').innerHTML = '<strong>¿Listo?</strong> <span class="muted small">qué falta para aprobar y para cerrar la línea base</span>'; $('#acc-vista').innerHTML = '';
  pintarListo($('#lienzo'), { informe: informeActual(), vista: id && { id, nombre: nombreVistaId(id) }, ajustes: X.ajustes, nombreVista: nombreVistaId, nombre: c => PR.nombreDe(X.R, c) || c, permisos: { eximir: tieneRol('resp') }, acciones: accionesListo });
}
const accionesListo = {
  ir(f) {
    const M = modelo(), id = f.elemento;
    if (M.decisiones.has(id)) return abrirDecisiones(id);
    if (M.presupuestos.has(id)) return abrirPresupuestos(id);
    if (f.bloque === 'Contratos') return abrirAcuerdos(AC.documentosDe(M, id)[0]?.id);
    const vista = f.vistas.find(v => M.vistas.get(v).elementos?.includes(id)) || f.vistas[0], e = M.elementos.has(id) ? id : M.relaciones.get(id)?.de;
    if (vista) redibujar(vista);
    if (e) irAElemento(e);
  },
  async eximir(f) {
    if (!exige(tieneRol('resp'))) return;
    const suyos = () => avisosModelo().filter(a => a.regla === f.regla && a.elemento === f.elemento), visto = firmaAvisos(suyos());
    const d = await formularioExcepcion(suyos().map(a => a.texto).join(' ')); if (!d || !exige(tieneRol('resp'))) return;
    await intentar(async () => {
      await informeFresco(); const avisos = suyos(), previo = avisos.length ? modelo().excepciones.get(idExcepcion(f.regla, f.elemento)) : null;
      return X.almacen.guardarExcepcion(eximir(previo, avisos, { ...d, cuenta: X.ident.cuenta, visto }));
    }, 'Bloqueo eximido');
    redibujar();
  },
  async retirar(f) {
    if (!exige(tieneRol('resp')) || !await confirmar('Retirar la excepción', `${f.texto} Volverá a bloquear. ¿Retirar?`, { boton: 'Retirar', peligro: true }) || !exige(tieneRol('resp'))) return;
    await intentar(async () => { await X.almacen.pollNow(); return X.almacen.guardarExcepcion(retirarExcepcion(modelo().excepciones.get(f.excepcion.id), X.ident.cuenta)); }, 'Excepción retirada');
    redibujar();
  },
};
/* Toda escritura de la vista anota quién fue el último. */
const guardarVista = v => X.almacen.guardarVista({ ...v, porUltimo: X.ident.cuenta });
/* Revisión, visto bueno y aprobación: si choca con un cambio ajeno que no toca el contenido revisable (p. ej. otro movió
   cajas), se relee y se aplica sobre la versión nueva; si el otro cambió el contenido, el conflicto queda para revisarlo. */
const cambiarEstado = f => intentar(async () => {
  const id = X.vista, previa = vistaActual();
  try { return await guardarVista(f(previa)); } catch (e) {
    if (!e?.conflicto) throw e;
    await new Promise(r => setTimeout(r, 300)); await X.almacen.pollNow();
    const actual = modelo().vistas.get(id);
    if (!actual || cambiaContenidoVista(previa, actual)) throw e;
    const r = await guardarVista(f(actual));
    olvidarConflictos(e.conflictos);
    return r;
  }
});
/* Quita de la lista y de la carpeta los conflictos (por id) que dejó un primer intento ya resuelto. */
function olvidarConflictos(lista) {
  const ids = new Set(lista || []), resueltos = X.conflictos.filter(c => ids.has(c.id));
  if (resueltos.length) { X.conflictos = X.conflictos.filter(c => !ids.has(c.id)); resueltos.forEach(c => X.almacen.olvidarConflicto(c)); pintarAvisosActual(); }
}
/* Añadir o quitar cajas es un cambio sobre la lista de elementos: si otro cambió la vista a la vez (conflicto), se relee
   la carpeta y se aplica una vez más sobre la versión nueva, sin pisar lo que añadió el otro. Los conflictos que dejó
   ese primer intento (el error trae sus ids) ya están resueltos: se quitan de la lista y de la carpeta. Otros errores no se reintentan. */
async function cambiarElementosVista(f) {
  const id = X.vista;
  const una = () => { const v = modelo().vistas.get(id); if (!v) throw new Error('La vista ya no existe'); return guardarVista({ ...v, elementos: f(v.elementos || []) }); };
  try { return await una(); } catch (e) {
    if (!e?.conflicto) throw e;
    await new Promise(r => setTimeout(r, 300)); await X.almacen.pollNow();
    const r = await una();
    olvidarConflictos(e.conflictos);
    return r;
  }
}

const MOD = crearModelado({ modelo, vistaActual, puedeEditar, exige, toast, intentar, almacen: () => X.almacen, disp: () => X.disp,
  cambiarElementosVista, cajasVista: () => cajasVista(), rejilla: () => X.rejilla });

async function nuevaVista() {
  if (!exige(puedeEditar())) return;
  const d = await formularioVista(); if (!d) return;
  const v = await intentar(async () => { const n = await X.almacen.crearVista(d); await guardarVista(n); return n; }, 'Vista creada');
  if (v) { X.seleccion = null; redibujar(v.id); }
}
async function borrarVista() {
  const v = vistaActual(); if (!v || !exige(puedeEditar()) || !await confirmar('Borrar vista', `Se borrará la vista «${nombreVista(v)}». Los elementos no se borran del modelo. ¿Borrar?`, { boton: 'Borrar', peligro: true })) return;
  if (await intentar(() => X.almacen.borrarVista(v.id), 'Vista borrada') !== undefined) X.vista = null;
}
const elementoNuevo = () => MOD.nuevoElemento();
function elementoExistente() {
  const v = vistaActual(), def = v && VISTAS[v.codigoNaf]; if (!def || !exige(puedeEditar())) return;
  const libres = q => buscar(q).filter(r => { const e = modelo().elementos.get(r.id); return def.tipos.includes(e.tipo) && !(v.elementos || []).includes(e.id); })
    .map(r => ({ ...r, abrir: () => intentar(() => cambiarElementosVista(l => l.includes(r.id) ? l : [...l, r.id]), 'Añadido a la vista') }));
  abrirBuscador({ placeholder: 'Añadir un elemento existente…', buscar: libres, vacio: 'No hay más elementos de los tipos de esta vista' });
}

const accionesPanel = {
  acuerdo: id => abrirAcuerdos(id),
  decision: id => abrirDecisiones(id),
  presupuesto: id => abrirPresupuestos(id),
  revisado: (id, elemento) => accionesDecisiones.revisado(id, elemento),
  seleccionar: irAElemento,
  async asignar(e) {
    if (!exige(puedeEditar())) return;
    const actuales = [...modelo().relaciones.values()].filter(r => r.tipo === 'transporta' && r.a === e.id).map(r => r.de);
    const ids = await dialogoAsignar({ M: modelo(), flujo: e, actuales }); if (!ids || !exige(puedeEditar())) return;
    const r = await intentar(() => asignarConexiones(X.almacen, e.id, ids), 'Conexiones asignadas');
    if (r?.cambios.length) await X.disp.anotar('asignar conexiones', r.cambios);
    redibujar();
  },
  async editar(e) { if (!exige(puedeEditar())) return; const d = await formularioElemento(e, { tiposPermitidos: [e.tipo], M: modelo() }); if (d) await intentar(() => X.almacen.guardarElemento(d), 'Elemento guardado'); },
  relacion: e => MOD.relacionPanel(e),
  async borrarRelacion(id) { if (exige(puedeEditar()) && await confirmar('Borrar relación', 'Se borrará la relación ' + id + '. ¿Borrar?', { boton: 'Borrar', peligro: true })) await intentar(() => X.almacen.borrarRelacion(id), 'Relación borrada'); },
  impacto: e => { X.impacto = X.impacto ? null : impactoDe(modelo(), e.id); redibujar(); },
  async quitar(e) { if (exige(puedeEditar())) await intentar(() => cambiarElementosVista(l => l.filter(x => x !== e.id)), 'Quitado de la vista'); },
  async borrar(e) {
    if (!exige(puedeEditar())) return;
    if (!await confirmar('Borrar elemento', resumenUsos(modelo(), e.id) + ' Se borrará del modelo con sus relaciones. ¿Borrar?', { boton: 'Borrar', peligro: true })) return;
    if (await intentar(() => X.almacen.borrarElemento(e.id), 'Elemento borrado') !== undefined) { X.seleccion = null; X.ficha = false; X.impacto = null; }
  },
};
function marcarResaltado() {
  document.querySelectorAll('#lienzo g[data-id]').forEach(g => g.classList.toggle('atenuada', X.resaltar && (X.marcas?.get(g.getAttribute('data-id'))?.requisitos || 0) > 0));
}
function seleccionado(id) { if (id !== X.seleccion) X.impacto = null; X.seleccion = id; pintarPanelActual(); marcarImpacto(); }
function pintarPanelActual() {
  const p = $('#panel'); if (!p) return;
  if (X.seleccion && !modelo().elementos.has(X.seleccion)) { X.seleccion = null; X.ficha = false; X.impacto = null; }
  pintarPanel(p, { M: modelo(), id: X.seleccion, vista: vistaActual(), puede: puedeEditar(), impacto: X.impacto, requisitos: X.requisitos, acciones: accionesPanel });
  const e = X.seleccion && modelo().elementos.get(X.seleccion);
  const enCfg = TIPOS[e?.tipo]?.trazable === 'recurso' ? modulos().filter(m => m === 'configuracion') : [];
  if (e && TIPOS[e.tipo]?.trazable) montarTrazas($('#vx-trazas'), { io: X.io, P: X.P, ref: 'arq:' + e.id, con: ['requisitos', ...enCfg], puedeEditar: puedeEditar(), perfil: ID, base: '../../', titulo: enCfg.length ? 'Requisitos y elementos de Configuración' : 'Requisitos',
    autor: { nombre: PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), cuenta: X.ident.cuenta }, alCambiar: () => { olvidarCache(); recargarMarcas(true); } });
}
function marcarImpacto() {
  const ids = new Set((X.impacto || []).map(e => e.id));
  document.querySelectorAll('#lienzo g[data-id]').forEach(g => g.classList.toggle('impacto', ids.has(g.getAttribute('data-id'))));
}

/* Conflictos: aviso, lista en el panel de avisos y reaplicar la versión propia. Los resuelve quien puede editar o quien
   lo causó (p. ej. un revisor cuyo visto bueno chocó con otro cambio). */
const puedeConflicto = c => puedeEditar() || (!!c?.por && c.por === X.ident.cuenta);
function alConflicto(r) { X.conflictos.push(r); toast('Conflicto en ' + r.k + ': revisa Avisos', true); pintarAvisosActual(); }
function pintarAvisosActual() {
  const a = $('#avisos'); if (!a || !X.almacen) return;
  const avisos = avisosModelo(), inf = informeActual(avisos), bloquean = new Set([...inf.bloqueos, ...inf.fuera].map(f => f.regla + ' ' + f.elemento));
  pintarAvisos(a, { M: modelo(), avisos, bloquea: x => bloquean.has(x.regla + ' ' + x.elemento), conflictos: X.conflictos, copias: X.almacen.estado?.copias || [], puede: puedeConflicto, acciones: {
    seleccionar: id => modelo().decisiones.has(id) ? abrirDecisiones(id) : modelo().presupuestos.has(id) ? abrirPresupuestos(id) : accionesPanel.seleccionar(id),
    async descartar(id) {
      const c = X.conflictos.find(x => x.id === id); if (!c || !exige(puedeConflicto(c))) return;
      if (!await confirmar('Descartar conflicto', 'Se borrará la copia de tu versión guardada en la carpeta compartida y no podrás aplicarla después. ¿Descartar?', { boton: 'Descartar', peligro: true })) return;
      X.conflictos = X.conflictos.filter(x => x !== c); X.almacen.olvidarConflicto(c); pintarAvisosActual();
    },
    async aplicar(id) {
      const c = X.conflictos.find(x => x.id === id); if (!c || !exige(puedeConflicto(c) && (puedeEditar() || !/^(decisiones|presupuestos)\//.test(c.k)) && (tieneRol('resp') || !/^excepciones\//.test(c.k)))) return;
      /* Elemento: la mía sobre la actual. Vista: se une con la actual (no se quita lo que añadió otro). ICD o contrato: mis datos, otra vez en borrador. ASR o ADR: mis datos, propuestos otra vez. Presupuesto: mis datos, sin riesgo aceptado. */
      const mia = c.mia && /^(vistas|acuerdos)\//.test(c.k) ? { ...c.mia, porUltimo: X.ident.cuenta } : c.mia;
      if (await intentar(() => X.almacen.aplicarMiVersion({ ...c, mia }), 'Tu versión se ha vuelto a guardar') !== undefined) { X.conflictos = X.conflictos.filter(x => x !== c); X.almacen.olvidarConflicto(c); pintarAvisosActual(); }
    } } });
}

async function moverCajas(pos, etiqueta = 'mover cajas', vista = X.vista) {
  if (!exige(puedeEditar()) || !vista) return;
  try { await X.disp.guardar(vista, pos, etiqueta); }
  catch (e) { toast(e.message, true); }
  programar();
}
/* Barra de disposición: recolocar, alinear, distribuir, rejilla, deshacer y rehacer. */
const entrada = () => entradaDisposicion(modelo(), X.vista);
const cajasVista = () => colocarVista({ ...entrada(), rutas: false }).nodos;
const seleccionLienzo = () => X.lienzo ? X.lienzo.seleccion() : [];
const accionesBarra = {
  recolocarVista: () => moverCajas(Object.fromEntries([...disponerCajas(entrada())].map(([id, c]) => [id, { x: c.x, y: c.y }])), 'recolocar vista'),
  recolocarSeleccion: () => { const e = entrada(); moverCajas(recolocarSeleccion({ ...e, cajas: cajasVista(), seleccion: seleccionLienzo() }), 'recolocar selección'); },
  alinear: m => moverCajas(alinearCajas(cajasVista(), seleccionLienzo(), m), 'alinear'),
  distribuir: m => moverCajas(distribuirCajas(cajasVista(), seleccionLienzo(), m), 'distribuir'),
  rejilla: on => { X.rejilla = on; try { localStorage.setItem('arq-rejilla', on ? '1' : '0'); } catch { } },
  deshacer: () => exige(puedeEditar()) && X.disp.deshacer().then(programar),
  rehacer: () => exige(puedeEditar()) && X.disp.rehacer().then(programar),
};
function pintarBarraActual() {
  pintarPaleta($('#paleta'), { puede: puedeEditar() && !!X.vista && !X.matriz && !!X.lienzo, tipos: VISTAS[vistaActual()?.codigoNaf]?.tipos || [],
    acciones: { elegir: t => MOD.soltarTipo(t, X.lienzo?.centroVisible() || null) } });
  pintarBarra($('#barra-disp'), { puede: puedeEditar() && !!X.vista && !X.matriz && !!X.lienzo, nSel: seleccionLienzo().length, rejilla: X.rejilla, estado: X.disp ? X.disp.estado() : {}, acciones: accionesBarra });
}
/* Ctrl+Z / Ctrl+Y (y Ctrl+Mayús+Z) deshacen y rehacen la disposición, fuera de los campos de texto y de los diálogos.
   En las pantallas Flujos, Asignación e ICD deshacen sus altas, asignaciones y conversiones (la pila es la de la vista abierta). */
function tecladoDisposicion(ev) {
  const enTabla = X.matriz && ['flujos', 'asignacion', 'icd'].includes(X.pantalla) && !!X.disp;
  if (!(ev.ctrlKey || ev.metaKey) || ev.altKey || !((X.lienzo && !X.matriz) || enTabla) || !puedeEditar()) return;
  if (ev.target?.closest?.('input, textarea, select, [contenteditable], dialog') || document.querySelector('[role="dialog"], dialog[open]')) return;
  const k = ev.key.toLowerCase();
  if (k === 'z' && !ev.shiftKey) { ev.preventDefault(); accionesBarra.deshacer(); }
  else if (k === 'y' || (k === 'z' && ev.shiftKey)) { ev.preventDefault(); accionesBarra.rehacer(); }
}

/* Dibuja la vista pedida (o la actual, o la primera). Si es la misma, conserva el zoom y la selección. */
function redibujar(vistaId) {
  if (!X.almacen || !$('#lienzo')) return;
  /* Durante un arrastre de cajas no se reemplaza el dibujo: se redibuja al soltar. */
  if (X.lienzo?.ocupado() && (!vistaId || vistaId === X.vista)) { programar(); return; }
  X.marcas = marcasDe();
  const vs = vistasOrdenadas(), mismo = !vistaId || vistaId === X.vista;
  if (vistaId && vistaId !== X.vista) X.disp?.vaciar();      // la pila de deshacer es de la vista abierta
  if (vistaId) { X.vista = vistaId; X.matriz = false; }
  if (!modelo().vistas.has(X.vista)) X.vista = vs[0]?.id || null;
  pintarLista(); pintarCabecera(); anunciarPresencia();
  /* El visor de una línea base conserva zoom y desplazamiento al redibujarse por cambios de otros usuarios. */
  if (X.matriz && X.pantalla === 'lineas' && X.lineasUI.ver && X.lienzo && X.lineasUI.estadoVisor) X.lineasUI.estadoVisor.estado = X.lienzo.estado();
  if (X.matriz) { X.lienzo?.destruir(); X.lienzo = null; if (!['flujos', 'asignacion', 'icd', 'decisiones', 'presupuestos'].includes(X.pantalla)) X.seleccion = null; X.pantalla === 'flujos' ? pintarPantallaFlujos() : X.pantalla === 'asignacion' ? pintarPantallaAsignacion() : X.pantalla === 'icd' ? pintarPantallaAcuerdos() : X.pantalla === 'decisiones' ? pintarPantallaDecisiones() : X.pantalla === 'presupuestos' ? pintarPantallaPresupuestos() : X.pantalla === 'listo' ? pintarPantallaListo() : X.pantalla === 'lineas' ? pintarPantallaLineas() : pintarMatriz(); pintarPanelActual(); pintarAvisosActual(); pintarBarraActual(); return; }
  const cont = $('#lienzo'), estado = mismo && X.lienzo ? X.lienzo.estado() : undefined, previa = mismo ? X.seleccion : null, ficha = X.ficha, imp = X.impacto;
  /* La selección múltiple se conserva al redibujar la misma vista; la principal (la última) es la del panel. */
  const previas = mismo && X.lienzo ? X.lienzo.seleccion() : [];
  X.lienzo?.destruir();
  if (!X.vista) { cont.innerHTML = '<p class="muted" style="padding:16px">Todavía no hay vistas en este proyecto.</p>'; X.lienzo = null; X.seleccion = null; pintarPanelActual(); pintarAvisosActual(); pintarBarraActual(); return; }
  X.lienzo = montarLienzo(cont, dibujarVista(modelo(), X.vista, { colorPor: X.colorPor, marcas: X.marcas, notacion: X.ajustes.notacion }), {
    estado, alSeleccionar: id => { if (id || !X.ficha) seleccionado(id); pintarBarraActual(); },
    /* La vista va fijada: unas flechas pendientes se guardan en su vista aunque se cambie de vista antes. */
    editable: puedeEditar(), rejilla: () => X.rejilla, alMover: (vista => pos => moverCajas(pos, undefined, vista))(X.vista),
    alEnlazar: (de, a) => MOD.enlazar(de, a), alSoltarTipo: (t, p) => MOD.soltarTipo(t, p),
  });
  cont.classList.toggle('editable', puedeEditar());
  X.seleccion = null;
  if (previa) { X.ficha = false; X.lienzo.seleccionar(previas.includes(previa) ? [...previas.filter(x => x !== previa), previa] : previa); if (!X.seleccion && ficha && modelo().elementos.has(previa)) { X.ficha = true; X.seleccion = previa; } }
  X.impacto = imp && X.seleccion && modelo().elementos.has(X.seleccion) ? impactoDe(modelo(), X.seleccion) : null;
  pintarPanelActual(); marcarImpacto(); marcarResaltado(); pintarAvisosActual(); pintarBarraActual();
}
iniciar().catch(e => { console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${esc(e.message)}</div>`; });
