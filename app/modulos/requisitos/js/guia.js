/* Lo que Requisitos aporta a la interfaz común del motor: resultados del buscador (Ctrl K) e itinerarios
   del tutorial. El tutorial es una visita guiada: señala cada parte y explica qué hace, sin modificar nada. */
import * as M from './modelo.js';

// ---------------------------------------------------------------- buscador (motor/interfaz/buscador.js)
/* Resultados de Requisitos para el buscador común: requisitos (por id, alias, título o texto) y sistemas. */
export function resultados(C, q) {
  const d = C.d; if (!d) return []; q = q.trim().toLowerCase();
  const rs = Object.values(d.requisitos).filter(r => r.estado !== 'Eliminado' || q).map(r => ({ tipo: 'req', uid: r.uid, id: r.id, titulo: r.titulo, sub: `Requisito · ${r.nivel || ''} · ${r.estado}`, h: `${r.id} ${r.alias || ''} ${r.titulo} ${r.texto} ${r.fuenteExterna || ''}`.toLowerCase() }));
  const ss = Object.values(d.sistemas).map(s => ({ tipo: 'sis', uid: s.uid, id: s.codigo, titulo: s.nombre, sub: 'Sistema', h: `${s.codigo} ${s.nombre}`.toLowerCase() }));
  return [...rs, ...ss].filter(x => !q || x.h.includes(q))
    .sort((a, b) => (b.id.toLowerCase().startsWith(q) - a.id.toLowerCase().startsWith(q)) || ((a.tipo === 'req' ? 0 : 1) - (b.tipo === 'req' ? 0 : 1)) || M.natural(a.id, b.id)).slice(0, 60)
    .map(x => ({ ...x, abrir: () => { if (x.tipo === 'req') C.irA('requisitos', x.uid); else { C.filtros.q = ''; C.irA('diagrama'); } } }));
}

// ---------------------------------------------------------------- tutorial
const primerReq = C => Object.values(C.d.requisitos).filter(r => r.estado !== 'Eliminado').sort((a, b) => M.natural(a.id, b.id)).find(r => M.planesDe(C.d, r.uid).length) || null;
const verReq = C => { if (!C.sel || !C.d.requisitos[C.sel]) { const r = primerReq(C); if (r) C.sel = r.uid; } C.irA('requisitos'); };
const ITIN = [
  { id: 'basico', titulo: 'Primeros pasos', desc: 'Árbol, filtros, ficha EARS, criterio y márgenes SWaP, planes VV y verificación.', pasos: [
    { t: 'Bienvenido al perfil Requisitos', x: 'Es una visita guiada: te señala cada parte y no cambia nada. Usa «Siguiente» y «Atrás»; puedes salir cuando quieras.', pre: verReq },
    { t: 'Árbol de requisitos', x: 'A la izquierda, los requisitos por sistema y jerarquía L0 → L1 → L2. Se pliega por sistema o por requisito; el punto de color es el estado en V&V y ✉ marca mensajes abiertos.', sel: '#arbol', pre: verReq },
    { t: 'Filtros', x: 'Busca por id, título o texto y filtra por estado, tipo y nivel (L0, L1, L2). «+ Nuevo» crea un requisito si eres técnico.', sel: '.tools', pre: verReq },
    { t: 'La ficha', x: 'A la derecha, la ficha del requisito seleccionado: estado, revisión, estado VV y las decisiones que puedes tomar según tu rol.', sel: '#main h2', pre: verReq },
    { t: 'Redacción EARS', x: 'El requisito se redacta en EARS (While, When, Where, If … then, The … shall …) con vista previa y aviso si no encaja; o en texto libre, que se puede convertir.', sel: '#main .card', txt: 'Requirement', pre: verReq },
    { t: 'Criterio y márgenes SWaP', x: 'La restricción genera el criterio de Vértice (objetivo, aceptable, límite) con tolerancias automáticas. Los márgenes SWaP se reparten entre los hijos.', sel: '#main .card', txt: 'criterio de Vértice', pre: verReq },
    { t: 'Planes VV', x: 'Cada plan VV indica el método de verificación (MoV), el medio de cumplimiento (MOC), la fase y su estado VV. Pasan tal cual a V&V.', sel: '#main .card', txt: 'Planes', pre: verReq },
    { t: 'Verificación desde V&V', x: 'Lo que hace V&V con este requisito: actividades asignadas, ejecuciones, tendencia frente al criterio y el estado VV que sugiere (lo confirma el revisor). Desde aquí asignas actividades o las pides a V&V.', sel: '#c-verif', pre: verReq },
    { t: 'Historial', x: 'Revisiones anteriores y decisiones con usuario, rol y fecha, encadenadas en el registro.', sel: '#main .card', txt: 'Historial', pre: verReq },
    { t: '¡Listo!', x: 'Sigue con «Decisiones y baselines» o «Proyecto conectado».' }] },
  { id: 'decisiones', titulo: 'Decisiones y baselines', desc: 'Flujo de estados por rol, reabrir un aprobado, registro y baselines.', pasos: [
    { t: 'Decisiones por rol', x: 'Los botones de la ficha son las decisiones que tu rol permite: el técnico propone, el revisor revisa y acepta, el responsable aprueba. Rechazar o reabrir un aprobado exige comentario.', sel: '#main .dec', pre: verReq },
    { t: 'Separación de funciones', x: 'Nadie acepta ni aprueba una revisión que ha modificado él mismo. Editar el contenido de un requisito decidido abre una revisión nueva y lo devuelve a «En progreso».', sel: '#main h2', pre: verReq },
    { t: 'Registro', x: 'Todas las decisiones y cambios de rol, encadenados por hash: si alguien edita el fichero fuera de la aplicación, se detecta.', sel: 'nav [data-tab=registro]', pre: C => C.irA('registro') },
    { t: 'Baselines', x: 'Una propuesta recoge todos los requisitos activos; al cerrarla se congelan solo los aprobados, con hash, y ya no cambia. Cada baseline se compara con la versión actual. Las crean el responsable y el administrador.', sel: 'nav [data-tab=baselines]', pre: C => C.irA('baselines') },
    { t: 'Diagrama', x: 'El diagrama muestra la jerarquía y los nodos externos, coloreados por estado, tipo o estado VV, y se filtra por sistema y por nivel.', sel: 'nav [data-tab=diagrama]', pre: C => C.irA('diagrama') },
    { t: '¡Listo!', x: 'Ya conoces el ciclo de vida de un requisito.' }] },
  { id: 'conectado', titulo: 'Proyecto conectado', desc: 'Mensajes con V&V, usuarios y roles, y búsqueda.', pasos: [
    { t: 'Mensajes', x: 'El sobre ✉ reúne las solicitudes de cambio de V&V, tus peticiones de verificación y las notas, con su respuesta y comentarios. Lo que escribe V&V es novedad para todos los usuarios de Requisitos hasta que alguien con rol lo lee, responde o comenta.', sel: 'header .vbz-btn', pre: verReq },
    { t: 'Usuarios y roles', x: 'Los usuarios y sus roles son los mismos en Requisitos y en V&V. El administrador asigna los roles de Requisitos; un superusuario lo controla todo. Sin rol, ves todo en solo lectura y puedes comentar.', sel: 'nav [data-tab=usuarios]', pre: C => C.irA('usuarios') },
    { t: 'Tu usuario', x: 'En la aplicación de escritorio eres tu cuenta de Windows y no se puede cambiar. El selector de usuario solo existe en la demostración del navegador.', sel: 'header .who', pre: verReq },
    { t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para encontrar un requisito por id, alias, título o texto, o un sistema.', sel: '#vx-buscar', pre: verReq },
    { t: '¡Listo!', x: 'Puedes repetir cualquier itinerario desde el botón «Tutorial».' }] }];

/* Itinerarios del tutorial común (motor/interfaz/tutorial.js): visitas guiadas que no cambian nada. */
export const ITINERARIOS = ITIN;
