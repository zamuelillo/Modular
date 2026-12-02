/* =====================================================================
   Modelo del gestor de requisitos (JSON oficial, esquema 1)
   Sin dependencias del DOM: se usa en la app y en las pruebas de Node.
   ===================================================================== */

import * as E from './ears.js';

export const FORMATO = 'vertice-requisitos';
export const ESQUEMA = 1;

export const TIPOS_DEF = [
  ['FUN', 'Funcional'], ['PRE', 'Prestaciones'], ['INT', 'Interfaz'], ['AMB', 'Ambiental'],
  ['ILS', 'Soporte / ILS'], ['CAL', 'Calidad'], ['NOR', 'Normativa'], ['DIS', 'Diseño'],
  ['RES', 'Restricciones'], ['SEG', 'Seguridad'], ['INS', 'Instalación'], ['EYM', 'Estados y modos'], ['EMC', 'EMI/EMC']
].map(([codigo, nombre]) => ({ codigo, nombre }));

export const NIVELES = ['L0', 'L1', 'L2'];

/* Estado del requisito. «Pendiente de validar» es el estado inicial de una copia derivada. */
export const ESTADOS = ['Pendiente de validar', 'En progreso', 'Propuesto', 'En revisión', 'Aceptado', 'Aprobado', 'Rechazado', 'Eliminado'];
export const ESTADOS_ACTIVOS = ESTADOS.filter(e => e !== 'Eliminado' && e !== 'Rechazado');
/* Estados en los que una edición de contenido devuelve el requisito a «En progreso». */
const ESTADOS_CON_DECISION = ['Propuesto', 'En revisión', 'Aceptado', 'Aprobado'];

/* Estado de validación de cada plan VV (independiente del estado del requisito). */
export const ESTADOS_VV = ['No probado', 'Preparado', 'Aprobado', 'Fallido', 'Omitido', 'Eliminado'];
export const METODOS = { T: 'Ensayo', A: 'Análisis', I: 'Inspección', D: 'Demostración', S: 'Similaridad' };
export const MOC = [
  'Declaración de cumplimiento', 'Revisión de diseño', 'Cálculo / análisis', 'Análisis de seguridad', 'Ensayos de laboratorio',
  'Ensayos en tierra', 'Ensayos en vuelo', 'Inspección de diseño / auditoría', 'Simulación', 'Cualificación de equipos'
].map((nombre, n) => ({ n, codigo: 'MOC' + n, nombre }));
export const FASES_DEF = ['Desarrollo', 'Integración', 'Cualificación', 'Aceptación'];
export const TIPOS_RELACION = { depende: 'Depende de', refina: 'Refina a', derivado: 'Derivado de', relacionado: 'Relacionado con', conflicto: 'En conflicto con' };

/* Ids internos de Requisitos (los de su JSON y su historial) con los nombres de los roles estándar del motor. */
export const ROLES = { autor: 'Técnico', validador: 'Revisor', autoridad: 'Responsable', admin: 'Administrador' };

/* Transiciones: [desde, hasta, rol que decide, etiqueta]. Aceptado = validación técnica; Aprobado = aprobación formal. */
export const TRANSICIONES = [
  ['Pendiente de validar', 'En progreso', 'validador', 'Validar la derivación'],
  ['Pendiente de validar', 'Rechazado', 'validador', 'Rechazar la derivación'],
  ['Pendiente de validar', 'Eliminado', 'autor', 'Eliminar'],
  ['En progreso', 'Propuesto', 'autor', 'Proponer'],
  ['En progreso', 'Eliminado', 'autor', 'Eliminar'],
  ['Propuesto', 'En progreso', 'autor', 'Retirar la propuesta'],
  ['Propuesto', 'En revisión', 'validador', 'Iniciar revisión'],
  ['En revisión', 'Aceptado', 'validador', 'Aceptar (validación técnica)'],
  ['En revisión', 'Rechazado', 'validador', 'Rechazar'],
  ['En revisión', 'En progreso', 'validador', 'Devolver al autor'],
  ['Aceptado', 'Aprobado', 'autoridad', 'Aprobar (aprobación formal)'],
  ['Aceptado', 'Rechazado', 'autoridad', 'Rechazar'],
  ['Aceptado', 'En progreso', 'autoridad', 'Devolver al autor'],
  ['Aprobado', 'En progreso', 'autoridad', 'Reabrir'],
  ['Aprobado', 'En progreso', 'admin', 'Reabrir'],
  ['Aprobado', 'Eliminado', 'autoridad', 'Eliminar'],
  ['Rechazado', 'En progreso', 'autor', 'Reabrir'],
  ['Eliminado', 'En progreso', 'admin', 'Recuperar']
];
/* Cambiar estos campos sube la revisión del requisito (las decisiones se vinculan a una revisión). */
export const CAMPOS_CONTENIDO = ['titulo', 'texto', 'modo', 'ears', 'criterio', 'swap', 'tipo', 'nivel', 'sistema', 'padre', 'fuenteExterna', 'justificacion'];
/* Campos que no se comparan al fusionar (los gestiona el almacén). */
const CAMPOS_SISTEMA = new Set(['ver', 'rev', 'modificado', 'modificadoPor', 'estado']);

export const COLECCIONES = ['sistemas', 'requisitos', 'relaciones', 'planesVV'];

// ---------------------------------------------------------------- utilidades (del motor)
import { ahora, uid, clone, canon, igual, natural, sha256 } from '../../../motor/util.js';
export { ahora, uid, clone, canon, igual, natural, sha256 };

// ---------------------------------------------------------------- documento
export function documentoNuevo({ nombre, codigo, cuenta, nombreUsuario }) {
  const t = ahora();
  const d = {
    formato: FORMATO, esquema: ESQUEMA, revision: 0, creado: t, actualizado: t, publicadoPor: null,
    proyecto: { nombre: nombre || 'Proyecto', codigo: codigo || 'PRJ', descripcion: '' },
    config: { ver: 1, tipos: clone(TIPOS_DEF), fases: [...FASES_DEF], separacion: true, redaccion: clone(E.REDACCION_DEF) },
    usuarios: {}, sistemas: {}, requisitos: {}, relaciones: {}, planesVV: {}, revisiones: {},
    registro: [], aplicadas: {}
  };
  d.usuarios[cuenta] = { cuenta, nombre: nombreUsuario || cuenta, roles: ['admin', 'autor'], activo: true, ver: 1, alta: t };
  d.registro.push({ n: 1, uid: uid('g'), tipo: 'alta', fecha: t, cuenta, detalle: 'Creación del almacén; administrador inicial', roles: ['admin', 'autor'], objetivo: cuenta });
  return d;
}

/* Migraciones de esquema del JSON oficial (idempotentes). */
export function migrarEsquema(d) {
  if (!d || d.formato !== FORMATO) throw new Error('El fichero no es un almacén de requisitos');
  if ((d.esquema || 0) > ESQUEMA) throw new Error(`El almacén usa el esquema ${d.esquema}; actualiza la aplicación`);
  for (const c of [...COLECCIONES, 'usuarios', 'revisiones', 'aplicadas']) d[c] = d[c] || {};
  d.registro = d.registro || [];
  d.config = Object.assign({ ver: 1, tipos: clone(TIPOS_DEF), fases: [...FASES_DEF], separacion: true }, d.config || {});
  d.config.redaccion = redaccionDe(d);
  for (const r of Object.values(d.requisitos)) E.completar(r);
  d.esquema = ESQUEMA;
  return d;
}

/* Configuración de redacción (tolerancias, crecimiento SWaP, unidades) con valores por defecto. */
export function redaccionDe(d) {
  const c = d.config?.redaccion || {}, D = E.REDACCION_DEF;
  return { tol: { ...D.tol, ...c.tol }, swapTol: { ...D.swapTol, ...c.swapTol }, crecimiento: { ...D.crecimiento, ...c.crecimiento }, unidades: { ...D.unidades, ...c.unidades } };
}
/* Sujeto EARS por defecto: el nombre del sistema sin paréntesis. */
export const sujetoDe = (d, r) => { const s = d.sistemas[r.sistema]; return s ? s.nombre.replace(/\s*\(.*\)\s*/, '').trim() || 'system' : 'system'; };
/* Comprobaciones de redacción, criterio y SWaP de un requisito. */
export const comprobarRedaccion = (d, r) => E.comprobar(r, { hijos: hijosDe(d, r.uid).filter(h => h.estado !== 'Eliminado'), padre: d.requisitos[r.padre] || null, cfg: redaccionDe(d) });

/* Roles desde el registro de usuarios del proyecto (motor/proyecto.js). Sin registro, los del propio almacén. */
let ROLES_EXTERNOS = null;
export function fijarRoles(fn) { ROLES_EXTERNOS = typeof fn === 'function' ? fn : null; }
export const rolesExternos = () => !!ROLES_EXTERNOS;
export function rolesDe(d, cuenta) {
  if (ROLES_EXTERNOS) return ROLES_EXTERNOS(cuenta) || [];
  const u = d.usuarios[cuenta];
  return u && u.activo ? u.roles : [];
}
export const tieneRol = (d, cuenta, rol) => rolesDe(d, cuenta).includes(rol);

/* Decisiones posibles para un usuario sobre un requisito. */
export function transicionesPosibles(d, r, cuenta) {
  const roles = rolesDe(d, cuenta);
  return TRANSICIONES.filter(([de, , rol]) => de === r.estado && roles.includes(rol)).map(([de, a, rol, etiqueta]) => {
    const motivo = bloqueoSeparacion(d, r, cuenta, rol, a);
    return { de, a, rol, etiqueta, motivo };
  }).filter((t, i, xs) => { const o = xs.find(x => x.a === t.a && !x.motivo) || xs.find(x => x.a === t.a); return o === t; });   // una opción por destino (p. ej. quien es autoridad y administrador)
}
/* Separación de funciones: quien modificó la revisión vigente no la acepta ni la aprueba. */
export function bloqueoSeparacion(d, r, cuenta, rol, a) {
  if (!d.config.separacion) return null;
  if ((a === 'Aceptado' || a === 'Aprobado') && r.modificadoPor === cuenta)
    return 'Separación de funciones: no puedes decidir sobre una revisión que has modificado tú';
  return null;
}

// ---------------------------------------------------------------- elementos
export function siguienteId(d, sistemaUid, nivel, reservados = new Set()) {
  const s = d.sistemas[sistemaUid];
  const pre = `${s ? s.codigo : 'REQ'}-${nivel}-`;
  const usados = new Set([...Object.values(d.requisitos).map(r => r.id), ...reservados]);
  let n = Object.values(d.requisitos).filter(r => r.id.startsWith(pre)).reduce((m, r) => Math.max(m, parseInt(r.id.slice(pre.length)) || 0), 0);
  let id;
  do { id = pre + String(++n).padStart(3, '0'); } while (usados.has(id));
  return id;
}
export function requisitoNuevo(d, { sistema, nivel = 'L0', padre = null, cuenta, ...resto }) {
  const t = ahora();
  return E.completar(Object.assign({
    uid: uid('r'), id: siguienteId(d, sistema, nivel), titulo: '', texto: '', tipo: '', nivel, sistema, padre,
    estado: 'En progreso', rev: 1, ver: 0, autor: cuenta, creado: t, modificado: t, modificadoPor: cuenta,
    origen: null, pendienteRevision: false, justificacion: '', notas: '', alias: '',
    modo: 'ears', ears: E.earsVacio(), criterio: E.criterioVacio(), swap: E.swapVacio(), fuenteExterna: ''
  }, modoInicial(resto), resto));
}
/* Si llega un texto sin campos EARS, se intenta leer como EARS; si no encaja, queda como texto libre. */
function modoInicial(x) {
  if (x.modo || x.ears || !String(x.texto || '').trim()) return {};
  const e = E.parseEars(x.texto); return e ? { modo: 'ears', ears: e } : { modo: 'libre' };
}
export function planNuevo({ requisito, cuenta, ...resto }) {
  const t = ahora();
  return Object.assign({ uid: uid('v'), requisito, fase: FASES_DEF[0], metodo: 'T', moc: 4, estrategia: '', estadoVV: 'No probado', resultadoExterno: null, ver: 0, autor: cuenta, creado: t, modificado: t, modificadoPor: cuenta }, resto);
}
export function sistemaNuevo({ codigo, nombre, padre = null }) {
  return { uid: uid('s'), codigo, nombre, padre, descripcion: '', ver: 0 };
}
export function relacionNueva({ de, a, tipo = 'depende', cuenta }) {
  return { uid: uid('l'), de, a, tipo, ver: 0, autor: cuenta, creado: ahora() };
}

/* Derivar: copia completa a uno o varios destinos, con identidad nueva, enlace al origen y planes VV copiados.
   Devuelve los elementos nuevos (requisitos, relaciones, planes) para guardar como operaciones. */
export function derivar(d, origenUid, destinos, cuenta) {
  const o = d.requisitos[origenUid]; if (!o) throw new Error('Requisito de origen no encontrado');
  const out = { requisitos: [], relaciones: [], planesVV: [] }, reservados = new Set();
  for (const dst of destinos) {
    const id = siguienteId(d, dst.sistema, dst.nivel, reservados); reservados.add(id);
    const r = requisitoNuevo(d, { sistema: dst.sistema, nivel: dst.nivel, padre: dst.padre ?? null, cuenta,
      id, titulo: o.titulo, texto: o.texto, tipo: o.tipo, justificacion: o.justificacion, notas: o.notas,
      modo: o.modo, ears: clone(o.ears), criterio: clone(o.criterio), swap: clone(o.swap), fuenteExterna: dst.padre ? '' : (o.fuenteExterna || ''),
      estado: 'Pendiente de validar', pendienteRevision: true, origen: { uid: o.uid, id: o.id, rev: o.rev } });
    out.requisitos.push(r);
    out.relaciones.push(relacionNueva({ de: r.uid, a: o.uid, tipo: 'derivado', cuenta }));
    Object.values(d.planesVV).filter(p => p.requisito === o.uid && p.estadoVV !== 'Eliminado').forEach(p => {
      const { uid: _u, ver: _v, requisito: _r, ...copia } = p;
      out.planesVV.push(planNuevo({ ...copia, requisito: r.uid, cuenta, estadoVV: 'No probado', autor: cuenta, creado: ahora() }));
    });
  }
  return out;
}

// ---------------------------------------------------------------- operaciones
/* Operaciones de la cola local. Todas llevan id (para no aplicarlas dos veces), cuenta, equipo y fecha.
   guardar  {col, uid, base, datos}   base = elemento tal como estaba en la oficial al empezar (null si es nuevo)
   decision {requisito, rev, de, a, rol, comentario}
   usuario  {cuenta, nombre, roles, activo}
   config   {base, datos}             config del proyecto (tipos, fases, separación) */
export function op(tipo, campos, ident) {
  return Object.assign({ id: uid('o'), tipo, t: ahora(), cuenta: ident.cuenta, equipo: ident.equipo }, campos);
}

const camposDiferentes = (a, b) => {
  const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  return [...ks].filter(k => !CAMPOS_SISTEMA.has(k) && !igual((a || {})[k], (b || {})[k]));
};

/* Aplica operaciones sobre una copia del documento oficial.
   Devuelve {doc, aplicadas, conflictos, avisos}. No calcula hashes (ver sellar). */
export function aplicar(oficial, ops, { publicar = false } = {}) {
  const d = clone(oficial), aplicadas = [], conflictos = [], avisos = [];
  const reg = (e) => d.registro.push(Object.assign({ n: (d.registro.at(-1)?.n || 0) + 1, uid: uid('g') }, e));
  for (const o of ops) {
    if (d.aplicadas[o.id]) { aplicadas.push(o); continue; }              // ya publicada (reintento)
    if (o.conflicto && !o.resuelta) { conflictos.push({ op: o, ...o.conflicto }); continue; }
    const r = aplicarUna(d, o, reg, avisos);
    if (r === true) { aplicadas.push(o); if (publicar) d.aplicadas[o.id] = d.revision + 1; }
    else conflictos.push({ op: o, ...r });
  }
  return { doc: d, aplicadas, conflictos, avisos };
}

function aplicarUna(d, o, reg, avisos) {
  const t = o.t || ahora();
  if (o.tipo === 'guardar') {
    const col = d[o.col]; if (!col) return { motivo: `Colección desconocida: ${o.col}` };
    const puede = o.col === 'planesVV' ? ['autor', 'validador', 'admin'] : ['autor', 'admin'];
    if (!puede.some(x => tieneRol(d, o.cuenta, x))) return { motivo: `${o.cuenta} no tiene rol de técnico en el almacén` };
    if (o.col === 'sistemas' && !tieneRol(d, o.cuenta, 'admin')) return { motivo: 'Solo un administrador gestiona los sistemas' };
    const cur = col[o.uid];
    if (!o.base) {
      if (cur) return { motivo: 'Ya existe un elemento con el mismo identificador interno', base: null, mia: o.datos, red: cur, campos: [] };
      const nuevo = clone(o.datos); nuevo.ver = 1;
      if (o.col === 'requisitos') {
        if (Object.values(d.requisitos).some(x => x.id === nuevo.id)) {
          const libre = siguienteId(d, nuevo.sistema, nuevo.nivel); avisos.push(`${nuevo.id} ya existía: el nuevo requisito pasa a ser ${libre}`); nuevo.id = libre;
        }
        nuevo.rev = 1; nuevo.modificado = t; nuevo.modificadoPor = o.cuenta;
        if (!ESTADOS.includes(nuevo.estado)) nuevo.estado = 'En progreso';
      }
      col[o.uid] = nuevo; return true;
    }
    if (!cur) return { motivo: 'El elemento ya no existe en la versión oficial', base: o.base, mia: o.datos, red: null, campos: [] };
    let datos = o.datos;
    if (cur.ver !== o.base.ver) {
      const mios = camposDiferentes(o.base, o.datos), suyos = camposDiferentes(o.base, cur);
      const choque = mios.filter(k => suyos.includes(k) && !igual(o.datos[k], cur[k]));
      if (choque.length) return { motivo: 'Otro usuario cambió los mismos campos', base: o.base, mia: o.datos, red: cur, campos: choque };
      datos = Object.assign(clone(cur), Object.fromEntries(mios.map(k => [k, o.datos[k]])));
      if (mios.length) avisos.push(`${cur.id || cur.codigo || o.uid}: tus cambios se combinaron con los de otro usuario (campos distintos)`);
    }
    const nuevo = clone(datos); nuevo.ver = cur.ver + 1; nuevo.uid = cur.uid;
    if (o.col === 'requisitos') {
      nuevo.estado = cur.estado; nuevo.id = cur.id; nuevo.autor = cur.autor; nuevo.creado = cur.creado; nuevo.origen = cur.origen;
      const cambioContenido = CAMPOS_CONTENIDO.some(k => !igual(cur[k], nuevo[k]));
      nuevo.rev = cur.rev; nuevo.modificado = cur.modificado; nuevo.modificadoPor = cur.modificadoPor;
      if (cambioContenido) {
        d.revisiones[`${cur.uid}@${cur.rev}`] = { requisito: cur.uid, rev: cur.rev, fecha: cur.modificado, cuenta: cur.modificadoPor, estado: cur.estado,
          datos: Object.fromEntries(CAMPOS_CONTENIDO.map(k => [k, cur[k]])) };
        nuevo.rev = cur.rev + 1; nuevo.modificado = t; nuevo.modificadoPor = o.cuenta;
        if (ESTADOS_CON_DECISION.includes(cur.estado)) {
          nuevo.estado = 'En progreso';
          reg({ tipo: 'edicion', fecha: t, cuenta: o.cuenta, requisito: cur.uid, id: cur.id, rev: nuevo.rev, estadoDe: cur.estado, estadoA: 'En progreso', detalle: 'Edición de contenido: nueva revisión, vuelve a En progreso' });
        }
      } else if (camposDiferentes(cur, nuevo).length) { nuevo.modificado = t; }
      if (nuevo.pendienteRevision && cur.estado !== 'Pendiente de validar' && cambioContenido) nuevo.pendienteRevision = false;
    } else if ('modificado' in cur || 'modificado' in nuevo) { nuevo.modificado = t; nuevo.modificadoPor = o.cuenta; }
    d[o.col][o.uid] = nuevo; return true;
  }
  if (o.tipo === 'decision') {
    const r = d.requisitos[o.requisito]; if (!r) return { motivo: 'El requisito no existe' };
    if (!tieneRol(d, o.cuenta, o.rol)) return { motivo: `${o.cuenta} ya no tiene el rol «${ROLES[o.rol] || o.rol}» en el almacén` };
    if (r.rev !== o.rev) return { motivo: `La decisión era sobre la revisión ${o.rev} y el requisito ya está en la revisión ${r.rev}` };
    if (r.estado !== o.de) return { motivo: `El requisito ya no está en «${o.de}», sino en «${r.estado}»` };
    if (!TRANSICIONES.some(([de, a, rol]) => de === o.de && a === o.a && rol === o.rol)) return { motivo: `Transición no permitida: ${o.de} → ${o.a} como ${o.rol}` };
    const sep = bloqueoSeparacion(d, r, o.cuenta, o.rol, o.a); if (sep) return { motivo: sep };
    if (o.a === 'Rechazado' && !String(o.comentario || '').trim()) return { motivo: 'Un rechazo necesita un comentario' };
    if (o.de === 'Aprobado' && o.a === 'En progreso' && !String(o.comentario || '').trim()) return { motivo: 'Reabrir un requisito aprobado necesita un comentario' };
    r.estado = o.a; r.ver += 1; if (o.de === 'Pendiente de validar' && o.a === 'En progreso') r.pendienteRevision = false;
    reg({ tipo: 'decision', fecha: o.t, publicado: t, cuenta: o.cuenta, rol: o.rol, requisito: r.uid, id: r.id, rev: r.rev, estadoDe: o.de, estadoA: o.a, comentario: o.comentario || '', equipo: o.equipo });
    return true;
  }
  if (o.tipo === 'usuario') {
    if (ROLES_EXTERNOS) return { motivo: 'Los usuarios y roles se gestionan en el registro del proyecto (Usuarios y roles)' };
    const admins = Object.values(d.usuarios).filter(u => u.activo && u.roles.includes('admin'));
    if (admins.length && !tieneRol(d, o.cuenta, 'admin')) return { motivo: 'Solo un administrador gestiona usuarios y roles' };
    const cur = d.usuarios[o.objetivo];
    const roles = [...new Set(o.roles)].filter(x => ROLES[x]);
    const quitaUltimoAdmin = cur && cur.roles.includes('admin') && (!roles.includes('admin') || o.activo === false) && admins.length <= 1;
    if (quitaUltimoAdmin) return { motivo: 'Debe quedar al menos un administrador activo' };
    d.usuarios[o.objetivo] = { cuenta: o.objetivo, nombre: o.nombre || cur?.nombre || o.objetivo, roles, activo: o.activo !== false, ver: (cur?.ver || 0) + 1, alta: cur?.alta || t };
    reg({ tipo: 'rol', fecha: t, cuenta: o.cuenta, objetivo: o.objetivo, roles, activo: o.activo !== false, detalle: cur ? 'Cambio de roles' : 'Alta de usuario' });
    return true;
  }
  if (o.tipo === 'config') {
    if (!tieneRol(d, o.cuenta, 'admin')) return { motivo: 'Solo un administrador cambia la configuración' };
    if (o.base && o.base.ver !== d.config.ver) {
      const mios = camposDiferentes(o.base, o.datos), suyos = camposDiferentes(o.base, d.config);
      const choque = mios.filter(k => suyos.includes(k)); if (choque.length) return { motivo: 'Otro administrador cambió la misma configuración', base: o.base, mia: o.datos, red: d.config, campos: choque };
    }
    const mios = camposDiferentes(d.config, o.datos);
    for (const k of mios) d.config[k] = clone(o.datos[k]);
    d.config.ver += 1;
    if (o.proyecto) d.proyecto = Object.assign(d.proyecto, o.proyecto);
    return true;
  }
  /* Requisitos SWaP gestionados por Configuración (Árbitro SWaP). La autoridad es el Árbitro (foro L1 o CCB): aquí quedan
     como requisitos Aprobados con su origen, sin volver a revisión. o = { clave, nivel, padreClave, titulo, texto, valor,
     unidad, dir, decision: { id, nivel, texto, fecha, por } }. Un valor igual al vigente no crea revisión. */
  if (o.tipo === 'gestionado') {
    if (!rolesDe(d, o.cuenta).length) return { motivo: `${o.cuenta} no tiene rol en el almacén de requisitos` };
    const lista = Object.values(d.requisitos), cur = lista.find(r => r.gestion?.clave === o.clave && r.estado !== 'Eliminado');
    const raiz = Object.values(d.sistemas || {}).find(x => !x.padre); if (!raiz) return { motivo: 'El almacén no tiene sistemas' };
    const padre = o.padreClave ? lista.find(r => r.gestion?.clave === o.padreClave && r.estado !== 'Eliminado') : null;
    const gestion = { modulo: 'configuracion', clave: o.clave, autoridad: o.decision?.nivel || 'CCB', decision: o.decision || null };
    const crit = { nombre: o.titulo, dir: o.dir || '<=', obj: String(o.valor), unidad: o.unidad || '', acc: '', lim: '' };
    if (!cur) {
      const r = requisitoNuevo(d, { sistema: raiz.uid, nivel: o.nivel || 'L1', padre: padre?.uid || null, cuenta: o.cuenta, titulo: o.titulo, texto: o.texto, tipo: 'RES', modo: 'libre' });
      r.criterio = { ...r.criterio, ...crit }; r.estado = 'Aprobado'; r.gestion = gestion; r.ver = 1; r.modificado = t; d.requisitos[r.uid] = r;
      reg({ tipo: 'gestionado', fecha: t, cuenta: o.cuenta, requisito: r.uid, id: r.id, rev: 1, estadoA: 'Aprobado', detalle: `Alta por Configuración (${gestion.autoridad}): ${o.titulo} = ${o.valor} ${o.unidad || ''}`.trim() });
      return true;
    }
    if (String(cur.criterio?.obj) === String(o.valor) && cur.texto === o.texto) { if (!igual(cur.gestion, gestion) && !cur.gestion?.decision) { cur.gestion = gestion; cur.ver++; } return true; }
    d.revisiones[`${cur.uid}@${cur.rev}`] = { requisito: cur.uid, rev: cur.rev, fecha: cur.modificado, cuenta: cur.modificadoPor, estado: cur.estado, datos: Object.fromEntries(CAMPOS_CONTENIDO.map(k => [k, cur[k]])) };
    const antes = cur.criterio?.obj;
    Object.assign(cur, { titulo: o.titulo, texto: o.texto, criterio: { ...cur.criterio, ...crit }, rev: cur.rev + 1, ver: cur.ver + 1, modificado: t, modificadoPor: o.cuenta, estado: 'Aprobado', pendienteRevision: false, gestion });
    reg({ tipo: 'gestionado', fecha: t, cuenta: o.cuenta, requisito: cur.uid, id: cur.id, rev: cur.rev, estadoA: 'Aprobado',
      detalle: `Cambio por Configuración (${gestion.autoridad}${o.decision?.id ? ' · ' + o.decision.id : ''}): ${o.titulo} ${antes} → ${o.valor} ${o.unidad || ''}`.trim() });
    return true;
  }
  if (o.tipo === 'registro') {               // eventos sin cambio de datos (migración, restauración)
    reg(Object.assign({ fecha: t, cuenta: o.cuenta }, o.evento)); return true;
  }
  return { motivo: `Operación desconocida: ${o.tipo}` };
}

/* Encadena por hash las entradas nuevas del registro. Cada entrada guarda el hash de la anterior:
   si alguien edita el JSON fuera de la aplicación, la cadena deja de cuadrar. */
export async function sellar(d) {
  let prev = '';
  for (const e of d.registro) {
    if (!e.hash) { e.prev = prev; const { hash: _h, ...sin } = e; e.hash = await sha256(prev + canon(sin)); }
    prev = e.hash;
  }
  d.huellaUsuarios = await sha256(canon(Object.fromEntries(Object.entries(d.usuarios).map(([k, u]) => [k, { roles: [...u.roles].sort(), activo: u.activo }]))));
  return d;
}
/* Verifica la cadena y que usuarios/roles coinciden con los cambios registrados. */
export async function verificarRegistro(d) {
  const problemas = []; let prev = '';
  for (const e of d.registro) {
    const { hash, ...sin } = e;
    if (e.prev !== prev) { problemas.push(`Entrada ${e.n}: el enlace con la anterior no coincide`); }
    if (hash !== await sha256((e.prev ?? '') + canon(sin))) problemas.push(`Entrada ${e.n} (${e.tipo}${e.id ? ' ' + e.id : ''}): su contenido se ha modificado`);
    prev = hash;
  }
  // Roles esperados según el registro
  const esperado = {};
  for (const e of d.registro) if ((e.tipo === 'rol' || e.tipo === 'alta') && e.objetivo) esperado[e.objetivo] = { roles: [...e.roles].sort(), activo: e.activo !== false };
  for (const [k, u] of Object.entries(d.usuarios)) {
    const x = esperado[k];
    if (!x) problemas.push(`El usuario ${k} no tiene alta registrada`);
    else if (!igual(x, { roles: [...u.roles].sort(), activo: u.activo })) problemas.push(`Los roles de ${k} no coinciden con los registrados`);
  }
  for (const k of Object.keys(esperado)) if (!d.usuarios[k]) problemas.push(`Falta el usuario ${k}, que tiene alta registrada`);
  return { ok: !problemas.length, problemas };
}

// ---------------------------------------------------------------- consultas
export const sistemaDe = (d, uid_) => d.sistemas[uid_];
export function arbolSistemas(d) {
  const ss = Object.values(d.sistemas).sort((a, b) => natural(a.codigo, b.codigo));
  const hijos = p => ss.filter(s => (s.padre || null) === p);
  const out = []; const walk = (p, n) => hijos(p).forEach(s => { out.push({ s, nivel: n }); walk(s.uid, n + 1); });
  walk(null, 0); ss.filter(s => s.padre && !d.sistemas[s.padre]).forEach(s => out.push({ s, nivel: 0 }));
  return out;
}
export function hijosDe(d, uidR) { return Object.values(d.requisitos).filter(r => r.padre === uidR).sort((a, b) => natural(a.id, b.id)); }
export function planesDe(d, uidR) { return Object.values(d.planesVV).filter(p => p.requisito === uidR); }
export function relacionesDe(d, uidR) { return Object.values(d.relaciones).filter(l => l.de === uidR || l.a === uidR); }
/* Estado VV agregado de un requisito. */
export function estadoVVDe(d, uidR) {
  const ps = planesDe(d, uidR).filter(p => p.estadoVV !== 'Eliminado');
  if (!ps.length) return 'Sin plan';
  const vivos = ps.filter(p => p.estadoVV !== 'Omitido');
  if (!vivos.length) return 'Omitido';
  if (vivos.some(p => p.estadoVV === 'Fallido')) return 'Fallido';
  if (vivos.every(p => p.estadoVV === 'Aprobado')) return 'Aprobado';
  if (vivos.some(p => p.estadoVV === 'Aprobado' || p.estadoVV === 'Preparado')) return 'En curso';
  return 'No probado';
}
/* Comprobaciones de coherencia (para avisos en la interfaz e informe). */
export function validar(d) {
  const out = [], tipos = new Set(d.config.tipos.map(t => t.codigo));
  for (const r of Object.values(d.requisitos)) {
    if (r.estado === 'Eliminado') continue;
    const e = m => out.push({ uid: r.uid, id: r.id, msg: m });
    if (!r.titulo.trim()) e('Falta el título (summary)');
    if (!r.tipo) e('Falta el tipo'); else if (!tipos.has(r.tipo)) e(`Tipo desconocido: ${r.tipo}`);
    if (!d.sistemas[r.sistema]) e('Sistema inexistente');
    if (!NIVELES.includes(r.nivel)) e(`Nivel no válido: ${r.nivel}`);
    if (r.padre) {
      const p = d.requisitos[r.padre];
      if (!p) e('El requisito padre no existe');
      else if (NIVELES.indexOf(p.nivel) >= NIVELES.indexOf(r.nivel)) e(`El padre ${p.id} no está en un nivel superior`);
      let x = r.padre, n = 0; while (x && n++ < 1000) { if (x === r.uid) { e('Ciclo en la jerarquía'); break; } x = d.requisitos[x]?.padre; }
    } else if (r.nivel !== 'L0' && !r.fuenteExterna) e(`Requisito ${r.nivel} sin padre ni origen externo`);
    comprobarRedaccion(d, r).errs.forEach(e);
    if (!planesDe(d, r.uid).some(p => p.estadoVV !== 'Eliminado')) e('Sin plan VV');
  }
  return out;
}
