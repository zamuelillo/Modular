/* =====================================================================
   Vértice · Arquitectura — importar elementos y relaciones desde Excel. Solo añade: lo que ya existe
   (por código) no se toca. Sin DOM: la biblioteca XLSX y el almacén llegan por parámetro.
   - plantilla(XL) → libro con las hojas «Elementos», «Relaciones» y «Valores».
   - leerLibro(XL, bytes) → { elementos: [fila…], relaciones: [fila…] } (todo como texto recortado).
   - analizar(M, libro) → qué se creará, qué ya existe y qué filas tienen error y por qué.
   - ejecutar(almacen, analisis, { vista, quien, progreso }) → lo creado y los cambios para deshacerlo en un paso.
   ===================================================================== */
import { TIPOS, RELACIONES, CAPAS_C3, VISTAS, ATRIBUTOS } from './catalogo.js';
import { relacionPermitida, cierraCiclo } from './modelo.js';

export const COLUMNAS_ELEMENTOS = ['Tipo', 'Código', 'Nombre', 'Descripción', 'Capa C3', 'Padre'];
export const COLUMNAS_RELACIONES = ['Tipo', 'Origen', 'Destino'];

const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase();
const texto = s => String(s ?? '').trim();
const CLAVE_E = { tipo: 'tipo', codigo: 'codigo', nombre: 'nombre', descripcion: 'descripcion', 'capa c3': 'capa', capa: 'capa', padre: 'padre' };
const CLAVE_R = { tipo: 'tipo', origen: 'origen', destino: 'destino' };
/* Atributos de flujos y conexiones: columnas opcionales con su nombre (o su clave), p. ej. «Criticidad», «Medio». */
const DEF_ATRIBUTOS = [...new Map(Object.values(ATRIBUTOS).flat().map(a => [a.clave, a])).values()];
for (const a of DEF_ATRIBUTOS) CLAVE_E[norm(a.nombre)] = CLAVE_E[norm(a.clave)] = 'at:' + a.clave;
/* Atributos de la fila: {clave: valor} con los valores cerrados en su forma canónica, o el motivo del error. */
function atributosDe(f, tipo) {
  const out = {};
  for (const a of DEF_ATRIBUTOS) {
    const v = texto(f['at:' + a.clave]); if (!v) continue;
    const def = ATRIBUTOS[tipo]?.find(x => x.clave === a.clave);
    if (!def) return { motivo: `«${a.nombre}» no se aplica a ${TIPOS[tipo]?.nombre || tipo}` };
    const val = def.valores ? def.valores.find(x => norm(x) === norm(v)) : v;
    if (val === undefined) return { motivo: `valor de «${def.nombre}» desconocido «${v}»` };
    out[a.clave] = val;
  }
  return { atributos: out };
}

export function plantilla(XL) {
  const wb = XL.utils.book_new();
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([[...COLUMNAS_ELEMENTOS, ...DEF_ATRIBUTOS.map(a => a.nombre)]]), 'Elementos');
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([COLUMNAS_RELACIONES]), 'Relaciones');
  const valores = [
    ['Cómo rellenar', 'Una fila por elemento. «Padre» es el código del elemento que lo descompone (crea la relación «descompone»). En «Relaciones», Origen y Destino son códigos de esta hoja o del modelo. Lo que ya existe (mismo código) no se modifica.'],
    [],
    ['Tipos (columna Tipo de Elementos)', 'Nombre', 'Nombre NAF'],
    ...Object.entries(TIPOS).map(([k, t]) => [k, t.nombre, t.nombreNaf]),
    [],
    ['Relaciones (columna Tipo de Relaciones)', 'Nombre'],
    ...Object.entries(RELACIONES).map(([k, r]) => [k, r.nombre]),
    [],
    ['Capas C3 (columna Capa C3)'],
    ...CAPAS_C3.map(c => [c]),
    [],
    ['Atributos (columnas opcionales; cada uno, solo en los tipos indicados)', 'Se aplica a', 'Valores admitidos'],
    ...DEF_ATRIBUTOS.map(a => [a.nombre, Object.keys(ATRIBUTOS).filter(t => ATRIBUTOS[t].some(x => x.clave === a.clave)).map(t => TIPOS[t].nombre).join(', '), (a.valores || ['texto libre']).join(' · ')]),
  ];
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(valores), 'Valores');
  return wb;
}

/* Solo .xlsx (zip) y .xls (OLE): cualquier otra cosa la biblioteca la leería como texto. */
function esExcel(b) {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  return (u[0] === 0x50 && u[1] === 0x4b) || (u[0] === 0xd0 && u[1] === 0xcf && u[2] === 0x11 && u[3] === 0xe0);
}

function filasDe(XL, ws, claves) {
  const filas = XL.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
  if (!filas.length) return [];
  const cab = filas[0].map(c => claves[norm(c)] || null), out = [];
  for (let i = 1; i < filas.length; i++) {
    const f = filas[i] || [];
    if (!f.some(c => texto(c))) continue;
    const o = { fila: i + 1 };
    for (const k of new Set(Object.values(claves))) o[k] = '';
    cab.forEach((k, j) => { if (k) o[k] = texto(f[j]); });
    out.push(o);
  }
  return out;
}

export function leerLibro(XL, datos) {
  let wb;
  try { if (!esExcel(datos)) throw new Error(); wb = XL.read(datos, { type: 'array' }); }
  catch { throw new Error('No se pudo leer el fichero como Excel (.xlsx o .xls)'); }
  const hoja = n => wb.SheetNames.find(s => norm(s) === n);
  let he = hoja('elementos'), hr = hoja('relaciones');
  if (!he && !hr) {
    if (wb.SheetNames.length !== 1) throw new Error('El fichero no tiene una hoja «Elementos» ni «Relaciones»');
    he = wb.SheetNames[0];
  }
  return { elementos: he ? filasDe(XL, wb.Sheets[he], CLAVE_E) : [], relaciones: hr ? filasDe(XL, wb.Sheets[hr], CLAVE_R) : [] };
}

const tipoDe = s => { const n = norm(s); return Object.keys(TIPOS).find(k => norm(k) === n || norm(TIPOS[k].nombre) === n || norm(TIPOS[k].nombreNaf) === n) || null; };
const relDe = s => { const n = norm(s); return Object.keys(RELACIONES).find(k => k === n || norm(RELACIONES[k].nombre) === n) || null; };
const capaDe = s => CAPAS_C3.find(c => norm(c) === norm(s)) ?? null;
const nombreTipo = t => TIPOS[t]?.nombre || t;

export function analizar(M, libro) {
  /* Códigos del modelo → elemento (sin código no se pueden referenciar). */
  const delModelo = new Map();
  for (const e of M.elementos.values()) if (texto(e.codigo)) delModelo.set(norm(e.codigo), e);

  const vistos = new Set();
  const elementos = (libro.elementos || []).map(f => {
    const tipo = tipoDe(f.tipo), capa = capaDe(f.capa), k = norm(f.codigo);
    const r = { fila: f.fila, ...(f.hoja ? { hoja: f.hoja } : {}), accion: 'nuevo', padre: texto(f.padre), datos: { tipo, codigo: texto(f.codigo), nombre: texto(f.nombre), descripcion: texto(f.descripcion), capaC3: capa ?? '' } };
    const mal = m => Object.assign(r, { accion: 'error', motivo: m });
    if (f.motivo) mal(f.motivo);
    else if (!texto(f.tipo)) mal('falta el tipo');
    else if (!tipo) mal(`tipo desconocido «${texto(f.tipo)}»`);
    else if (!k) mal('falta el código');
    else if (!r.datos.nombre) mal('falta el nombre');
    else if (capa === null && texto(f.capa)) mal(`capa C3 desconocida «${texto(f.capa)}»`);
    else if (vistos.has(k)) mal(`código repetido en la hoja «${r.datos.codigo}»`);
    else { const at = atributosDe(f, tipo); if (at.motivo) mal(at.motivo); else if (Object.keys(at.atributos).length) r.datos.atributos = at.atributos; }
    if (r.accion !== 'error' && delModelo.has(k)) Object.assign(r, { accion: 'existe', id: delModelo.get(k).id, datos: { ...r.datos, tipo: delModelo.get(k).tipo } });
    if (k) vistos.add(k);
    return r;
  });

  /* Un código de la hoja o del modelo → { tipo, codigo, id? } o el motivo por el que no vale. */
  const deHoja = new Map();
  for (const e of elementos) { const k = norm(e.datos.codigo); if (k && !deHoja.has(k)) deHoja.set(k, e); }
  const resolver = (codigo, papel) => {
    const k = norm(codigo);
    if (!k) return { motivo: `falta el ${papel}` };
    const h = deHoja.get(k);
    if (h && h.accion === 'error') return { motivo: `el ${papel} «${texto(codigo)}» tiene errores` };
    if (h && h.accion === 'nuevo') return { tipo: h.datos.tipo, codigo: h.datos.codigo, clave: k };
    const m = delModelo.get(k);
    if (m) return { tipo: m.tipo, codigo: m.codigo, id: m.id, clave: k };
    return { motivo: `el ${papel} «${texto(codigo)}» no existe` };
  };

  /* Padres: se repite hasta que no cambia nada (un padre con error arrastra a sus hijos). */
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const e of elementos) {
      if (e.accion === 'error' || !e.padre) continue;
      const p = resolver(e.padre, 'padre');
      const motivo = p.motivo || (!relacionPermitida('descompone', p.tipo, e.datos.tipo) ? `«descompone» no está permitida de ${nombreTipo(p.tipo)} a ${nombreTipo(e.datos.tipo)}` : null);
      if (motivo) { Object.assign(e, { accion: 'error', motivo }); cambio = true; }
    }
  }

  const existentes = new Set([...M.relaciones.values()].map(r => r.tipo + '|' + r.de + '|' + r.a));
  const enHoja = new Set(), relaciones = [], arcos = new Map([...M.relaciones].filter(([, r]) => r.tipo === 'especializa'));
  const relacion = (base, tipo, de, a) => {
    const r = { ...base, tipo, origen: de.codigo ?? '', destino: a.codigo ?? '', accion: 'nuevo', de, a };
    const firma = tipo + '|' + (de.id || 'h:' + de.clave) + '|' + (a.id || 'h:' + a.clave);
    if (enHoja.has(firma)) return relaciones.push({ ...r, accion: 'error', motivo: 'relación repetida en la hoja' });
    enHoja.add(firma);
    if (de.id && a.id && existentes.has(tipo + '|' + de.id + '|' + a.id)) r.accion = 'existe';
    else if (tipo === 'especializa') {
      const arco = { tipo, de: de.id || 'h:' + de.clave, a: a.id || 'h:' + a.clave };
      if (cierraCiclo({ relaciones: arcos }, arco)) return relaciones.push({ ...r, accion: 'error', motivo: 'cierra un círculo de «especializa»' });
      arcos.set(firma, arco);
    }
    relaciones.push(r);
  };
  for (const e of elementos) {
    if (e.accion === 'error' || !e.padre) continue;
    const de = resolver(e.padre, 'padre'), a = e.accion === 'existe' ? { tipo: e.datos.tipo, codigo: delModelo.get(norm(e.datos.codigo)).codigo, id: e.id, clave: norm(e.datos.codigo) } : resolver(e.datos.codigo, 'hijo');
    relacion({ fila: e.fila, hoja: 'Elementos' }, 'descompone', de, a);
  }
  for (const f of libro.relaciones || []) {
    const base = { fila: f.fila, hoja: f.hoja || 'Relaciones' }, tipo = relDe(f.tipo);
    const mal = m => relaciones.push({ ...base, tipo: tipo || texto(f.tipo), origen: texto(f.origen), destino: texto(f.destino), accion: 'error', motivo: m });
    if (f.motivo) { mal(f.motivo); continue; }
    if (!tipo) { mal(texto(f.tipo) ? `tipo de relación desconocido «${texto(f.tipo)}»` : 'falta el tipo de relación'); continue; }
    const de = resolver(f.origen, 'origen'), a = resolver(f.destino, 'destino');
    if (de.motivo || a.motivo) { mal(de.motivo || a.motivo); continue; }
    if (!relacionPermitida(tipo, de.tipo, a.tipo)) { mal(`«${RELACIONES[tipo].nombre}» no está permitida de ${nombreTipo(de.tipo)} a ${nombreTipo(a.tipo)}`); continue; }
    relacion(base, tipo, de, a);
  }

  const cuenta = (l, a) => l.filter(x => x.accion === a).length;
  return { elementos, relaciones, resumen: {
    nuevos: cuenta(elementos, 'nuevo'), existen: cuenta(elementos, 'existe'), errores: cuenta(elementos, 'error'),
    relNuevas: cuenta(relaciones, 'nuevo'), relExisten: cuenta(relaciones, 'existe'), relErrores: cuenta(relaciones, 'error') } };
}

/* Crea lo «nuevo» del análisis: primero los elementos (como Propuesto) y luego las relaciones. Con vista, mete en
   ella, de una sola escritura, los elementos creados cuyo tipo admite. Devuelve los cambios con forma de alta para
   deshacerlo todo en un paso. Si algo falla a mitad, lo creado se queda y se devuelve con el error. */
export async function ejecutar(almacen, analisis, { vista = null, quien = () => '', progreso = () => {} } = {}) {
  const els = analisis.elementos.filter(e => e.accion === 'nuevo'), rels = analisis.relaciones.filter(r => r.accion === 'nuevo');
  const total = els.length + rels.length, creadosE = [], creadosR = [], ids = new Map();
  let hechos = 0, error;
  const id = ref => ref.id || ids.get(ref.clave);
  try {
    for (const e of els) {
      const d = e.datos;
      const nuevo = await almacen.crearElemento({ tipo: d.tipo, codigo: d.codigo, nombre: d.nombre, descripcion: d.descripcion, capaC3: d.capaC3, estado: 'Propuesto', atributos: d.atributos || {} });
      ids.set(norm(d.codigo), nuevo.id); creadosE.push(nuevo); progreso(++hechos, total);
    }
  } catch (e) { error = e.message || String(e); }
  let enVista = new Set();
  if (vista && creadosE.length) {
    try {
      await almacen.pollNow();
      const v = almacen.modelo().vistas.get(vista), admite = new Set(VISTAS[v?.codigoNaf]?.tipos || []);
      if (v) {
        const nuevos = creadosE.filter(e => admite.has(e.tipo) && !(v.elementos || []).includes(e.id)).map(e => e.id);
        if (nuevos.length) { await almacen.guardarVista({ ...v, elementos: [...(v.elementos || []), ...nuevos], porUltimo: quien() }); enVista = new Set(nuevos); }
      }
    } catch (e) { error = error || e.message || String(e); }
  }
  if (!error) {
    try {
      for (const r of rels) {
        const de = id(r.de), a = id(r.a);
        if (!de || !a) throw new Error(`la relación de la fila ${r.fila} se quedó sin extremo`);
        creadosR.push(await almacen.crearRelacion({ tipo: r.tipo, de, a, descripcion: '' })); progreso(++hechos, total);
      }
    } catch (e) { error = e.message || String(e); }
  }
  const M = almacen.modelo(), actual = (mapa, o) => M[mapa].get(o.id) || o;
  const cambios = [
    ...creadosE.map(e => ({ clave: 'elem:' + e.id, doc: 'elemento', antes: undefined, despues: actual('elementos', e), ...(enVista.has(e.id) ? { vista } : {}) })),
    ...creadosR.map(r => ({ clave: 'rel:' + r.id, doc: 'relacion', antes: undefined, despues: actual('relaciones', r) })),
  ];
  return { cambios, creados: { elementos: creadosE.length, relaciones: creadosR.length }, faltan: total - hechos, ...(error ? { error } : {}) };
}
