/* =====================================================================
   Migración desde la carpeta compartida, con informe de discrepancias.
   Orígenes reconocidos (se leen, nunca se modifican):
   - Vértice: vertice/proyectos/<p>.json (metadatos) y vertice/proyectos/<p>/{requisitos,ensayos}/<id>.json
     (sobres {k, v, por, ts, d}).
   - Redactor de requisitos: ficheros .md con front-matter (esquema 1 y 2) y su copia JSON.
   Reglas: «Simulación» pasa a Análisis / MOC 8 solo cuando se identifica sin ambigüedad (un entorno o texto
   que dice simulación); la letra S sola es ambigua (Simulación o Similaridad) y no se migra salvo que se
   indique expresamente. S queda reservada para Similaridad.
   ===================================================================== */
import * as M from './modelo.js';
import { unir } from './sync.js';

const nk = s => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const IGNORAR = /^(historial|prueba-concurrencia|conflictos|copias|_copias|node_modules|\.git)$/i;

/* Recorre la carpeta y devuelve los ficheros candidatos {ruta, rel, texto}. */
export async function recolectar(io, carpeta, { profundidad = 7, max = 20000 } = {}) {
  const out = [];
  const walk = async (dir, rel, n) => {
    if (n > profundidad || out.length >= max) return;
    let es; try { es = await io.listar(dir); } catch { return; }
    for (const e of es) {
      if (e.d) { if (!IGNORAR.test(e.n)) await walk(unir(dir, e.n), rel ? rel + '/' + e.n : e.n, n + 1); continue; }
      if (!/\.(json|md)$/i.test(e.n) || e.n === 'requisitos.json' || e.n.endsWith('.lock')) continue;
      const l = await io.leer(unir(dir, e.n)); if (l) out.push({ ruta: unir(dir, e.n), rel: rel ? rel + '/' + e.n : e.n, texto: l.texto });
    }
  };
  await walk(carpeta, '', 0);
  return out;
}

// ------------------------------------------------ lectura de orígenes
function parseFront(texto) {
  const t = texto.replace(/\r\n/g, '\n'), m = t.match(/^---\n([\s\S]*?)\n---\n?/); if (!m) return null;
  const v = {}; for (const l of m[1].split('\n')) { const x = l.match(/^(\w+):\s*(.*)$/); if (x) v[x[1]] = x[2].trim(); }
  const val = s => { if (s == null) return ''; if (/^["{[]/.test(s)) { try { return JSON.parse(s); } catch { } } return s; };
  const lista = s => { s = String(s || '').trim(); if (s.startsWith('[')) s = s.slice(1, s.lastIndexOf(']')); return (s.match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || []).map(x => val(x.trim())).filter(Boolean); };
  const body = t.slice(m[0].length); const sec = {}; let h = null;
  for (const l of body.split('\n')) { const x = l.match(/^##\s+(.*)/); if (x) { h = nk(x[1]); sec[h] = []; continue; } if (h) sec[h].push(l); }
  const just = (sec['justificacion'] || []).join('\n').trim();
  return { id: val(v.id), texto: val(v.texto), nivel: val(v.nivel), ss: val(v.subsistema || v.ss), padre: val(v.source_tipo) === 'ext' ? '' : val(v.source_node || v.padre),
    origenExt: val(v.source_tipo) === 'ext' ? val(v.source_node) : '', metodo: val(v.metodo), estado: val(v.estado), acts: lista(v.actividades), origen: val(v.origen),
    actualizado: val(v.actualizado), justificacion: /^_.*_$/.test(just) ? '' : just, crit: val(v.criticidad),
    ...redaccion(val(v.modo), val(v.ears), val(v.criterio), val(v.swap)) };
}
/* Campos EARS, criterio y SWaP del Redactor (esquema 2), si vienen. */
function redaccion(modo, ears, criterio, swap) {
  const o = {}, obj = x => x && typeof x === 'object' ? x : null;
  if (modo === 'ears' && obj(ears)) { o._ears = ears; o.modo = 'ears'; } else if (modo === 'libre') o.modo = 'libre';
  if (obj(criterio)) o.criterio = criterio;
  if (obj(swap)) o.swap = swap;
  return o;
}

/* Clasifica los ficheros y devuelve un modelo intermedio común. */
export function leerOrigenes(ficheros) {
  const O = { proyectos: {}, requisitos: [], actividades: [], subsistemas: new Map(), niveles: [], fuentes: new Set(), ignorados: [] };
  for (const f of ficheros) {
    const rel = f.rel.replace(/\\/g, '/');
    try {
      let mv = rel.match(/(?:^|\/)vertice\/proyectos\/([^/]+)\/(requisitos|ensayos)\/[^/]+\.json$/);
      if (mv) {
        const env = JSON.parse(f.texto), d = env.d || env; if (!d || !d.id) { O.ignorados.push({ rel, motivo: 'sobre sin datos' }); continue; }
        const x = { ...d, _proyecto: mv[1], _fichero: rel, _por: env.por, _ts: env.ts };
        (mv[2] === 'requisitos' ? O.requisitos : O.actividades).push(x); O.fuentes.add('Vértice'); continue;
      }
      mv = rel.match(/(?:^|\/)vertice\/proyectos\/([^/]+)\.json$/);
      if (mv) {
        const env = JSON.parse(f.texto), d = env.d || env; O.proyectos[mv[1]] = d;
        (d.subsistemas || []).forEach(s => O.subsistemas.set(s.id, { codigo: s.id, nombre: s.nombre || s.id, padre: s.padre || null }));
        if (Array.isArray(d.niveles) && d.niveles.length) O.niveles = d.niveles.map(n => n.req);
        O.fuentes.add('Vértice'); continue;
      }
      if (/\.md$/i.test(rel)) {
        const r = parseFront(f.texto);
        if (r && r.id && r.nivel !== undefined) { O.requisitos.push({ ...r, _fichero: rel, _redactor: true }); O.fuentes.add('Redactor (.md)'); }
        else O.ignorados.push({ rel, motivo: 'Markdown sin front-matter de requisito' });
        continue;
      }
      const j = JSON.parse(f.texto);
      if (j.formato === 'vertice-redactor-copia-1') {
        (j.cfg?.subsistemas || []).forEach(s => O.subsistemas.set(s.id, { codigo: s.id, nombre: s.nombre || s.id, padre: s.padre || null }));
        if (j.cfg?.niveles?.length && !O.niveles.length) O.niveles = j.cfg.niveles.map(n => n.req);
        (j.reqs || []).forEach(r => O.requisitos.push({ id: r.id, texto: r.modo === 'ears' ? null : r.textoLibre, _ears: r.modo === 'ears' ? r.ears : null, nivel: r.nivel, ss: r.ss,
          padre: r.source?.tipo === 'req' ? r.source.id : '', origenExt: r.source?.tipo === 'ext' ? r.source.id : '', metodo: r.metodo, estado: r.estado, acts: r.acts || [],
          origen: r.origen, actualizado: r.actualizado, justificacion: r.justificacion || '', _fichero: rel, _redactor: true,
          ...redaccion(r.modo, r.ears, r.criterio, r.swap) }));
        O.fuentes.add('Redactor (copia JSON)'); continue;
      }
      if (j.formato === 'vertice-config-1') { (j.subsistemas || []).forEach(s => O.subsistemas.set(s.id, { codigo: s.id, nombre: s.nombre || s.id, padre: s.padre || null })); if (j.niveles?.length) O.niveles = j.niveles.map(n => n.req); continue; }
      O.ignorados.push({ rel, motivo: 'JSON no reconocido' });
    } catch (e) { O.ignorados.push({ rel, motivo: 'no se puede leer: ' + e.message }); }
  }
  // De-duplicar requisitos con el mismo id (gana el más reciente)
  const porId = new Map();
  for (const r of O.requisitos) { const p = porId.get(r.id); if (!p || String(r.actualizado || r._ts || '') > String(p.actualizado || p._ts || '')) { if (p) r._duplicado = p._fichero; porId.set(r.id, r); } else p._duplicado = r._fichero; }
  O.requisitos = [...porId.values()];
  if (!O.niveles.length) O.niveles = [...new Set(O.requisitos.map(r => r.nivel).filter(Boolean))];
  return O;
}

/* Opciones por defecto según lo encontrado. */
export function opcionesPorDefecto(O) {
  const L = O.niveles, mapa = {};
  // Con 4 niveles (p. ej. N, S, SS, C): necesidades y sistema a L0, subsistema a L1, componente a L2.
  if (L.length >= 4) { mapa[L[0]] = 'L0'; mapa[L[1]] = 'L0'; mapa[L[2]] = 'L1'; L.slice(3).forEach(x => mapa[x] = 'L2'); }
  else L.forEach((x, i) => mapa[x] = M.NIVELES[Math.min(i, 2)]);
  return { niveles: mapa, estadoActivo: 'En progreso', sSignificaSimulacion: false, entornosSimulacion: 'Simulación, Simulation, SIL', tipoPorDefecto: '', sobrescribir: false };
}

const ENTORNO_MOC = [[/vuelo|flight/, 6], [/tierra|ground/, 5], [/banco|bench|hil|laborator|camara|anecoic|lab\b/, 4]];
const TIPO_METODO = { ensayo: 'T', test: 'T', analisis: 'A', analysis: 'A', inspeccion: 'I', inspection: 'I', demostracion: 'D', demonstration: 'D' };
const MOC_POR_METODO = { A: 2, I: 7 };     // T y D dependen del entorno: sin entorno no se asigna MOC

function earsTexto(e) {
  if (!e) return '';
  const cl = []; if (e.where) cl.push('where ' + e.where); if (e.while) cl.push('while ' + e.while); if (e.when) cl.push('when ' + e.when); if (e.if) cl.push('if ' + e.if);
  const c = [e.conector, e.op, e.valor, e.unidad].filter(Boolean).join(' ');
  let s = (cl.length ? cl.join(', ') + (e.if ? ', then ' : ', ') : '') + `the ${String(e.the || 'system').replace(/^the\s+/i, '')} shall ${e.accion || '…'}${c ? ' ' + c : ''}`;
  s = s[0].toUpperCase() + s.slice(1); return /[.!?]$/.test(s) ? s : s + '.';
}
function resumen(texto) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim().replace(/^(when|while|where|if)\b[^,]*,\s*(then\s+)?/i, '');
  return t.length <= 70 ? t.replace(/\.$/, '') : t.slice(0, 67).replace(/\s+\S*$/, '') + '…';
}

/* Construye la propuesta de migración y el informe. No toca el almacén. */
export function planificar(O, destino, op, cuenta) {
  const inf = { resumen: {}, discrepancias: [], fuentes: [...O.fuentes] };
  const D = (nivel, tipo, id, msg, fichero) => inf.discrepancias.push({ nivel, tipo, id: id || '', msg, fichero: fichero || '' });
  const simRe = new RegExp(op.entornosSimulacion.split(',').map(s => nk(s)).filter(Boolean).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '^$', 'i');
  const out = { sistemas: [], requisitos: [], planesVV: [], relaciones: [] };
  const sisPorCodigo = new Map(Object.values(destino.sistemas).map(s => [s.codigo, s]));
  // sistemas
  const ssUsados = new Set(O.requisitos.map(r => r.ss).filter(Boolean));
  const ss = new Map(O.subsistemas); ssUsados.forEach(c => { if (!ss.has(c)) { ss.set(c, { codigo: c, nombre: c, padre: null }); D('aviso', 'Sistema sin definición', c, 'El sistema aparece en requisitos pero no en la configuración: se crea con su código como nombre'); } });
  const pendientesSis = [...ss.values()];
  for (const s of pendientesSis) if (!sisPorCodigo.has(s.codigo)) { const n = M.sistemaNuevo({ codigo: s.codigo, nombre: s.nombre }); n._padreCodigo = s.padre; sisPorCodigo.set(s.codigo, n); out.sistemas.push(n); }
  out.sistemas.forEach(n => { n.padre = n._padreCodigo ? sisPorCodigo.get(n._padreCodigo)?.uid || null : null; delete n._padreCodigo; });
  // requisitos
  const existentes = new Map(Object.values(destino.requisitos).map(r => [r.id, r]));
  const uidPorId = new Map([...existentes].map(([id, r]) => [id, r.uid]));
  const tipos = new Set(destino.config.tipos.map(t => t.codigo));
  const nuevos = [];
  for (const r of O.requisitos) {
    if (existentes.has(r.id) && !op.sobrescribir) { D('aviso', 'Ya existe en el almacén', r.id, 'No se migra: el identificador ya existe', r._fichero); continue; }
    if (r._duplicado) D('aviso', 'Duplicado en origen', r.id, `Aparece en varios ficheros; se usa el más reciente (${r._fichero}) y se descarta ${r._duplicado}`, r._fichero);
    const nivel = op.niveles[r.nivel];
    if (!nivel) { D('error', 'Nivel sin correspondencia', r.id, `El nivel «${r.nivel}» no tiene correspondencia con L0/L1/L2: no se migra`, r._fichero); continue; }
    const texto = (r.texto ?? earsTexto(r._ears)) || '';
    if (!texto.trim()) D('aviso', 'Sin texto', r.id, 'El requisito no tiene texto', r._fichero);
    const sis = sisPorCodigo.get(r.ss);
    if (!sis) { D('error', 'Sin sistema', r.id, 'El requisito no tiene sistema: no se migra', r._fichero); continue; }
    let estado = op.estadoActivo, rawE = nk(r.estado);
    if (rawE === 'retirado' || rawE === 'eliminado') estado = 'Eliminado';
    else if (rawE === 'revisar') { D('aviso', 'Pendiente de revisar en origen', r.id, 'En Vértice estaba en «Retirado · revisar»: se migra como Eliminado para revisar', r._fichero); estado = 'Eliminado'; }
    else if (rawE === 'borrador') estado = 'En progreso';
    const tipo = op.tipoPorDefecto && tipos.has(op.tipoPorDefecto) ? op.tipoPorDefecto : '';
    if (!tipo) D('aviso', 'Sin tipo', r.id, 'El origen no tiene tipo de requisito: hay que asignarlo', r._fichero);
    D('info', 'Título generado', r.id, 'El origen no tiene título: se genera a partir del texto; revísalo', r._fichero);
    const autor = r._por || (Array.isArray(r.hist) && r.hist[0]?.autor) || cuenta;
    const creado = (Array.isArray(r.hist) && r.hist[0]?.fecha) || r._ts || r.actualizado || M.ahora();
    const n = M.requisitoNuevo(destino, { sistema: sis.uid, nivel, cuenta: autor, id: r.id, titulo: resumen(texto) || r.id, texto, tipo, estado,
      justificacion: r.justificacion || '', notas: [r.origen ? `Origen: ${r.origen}` : '', `Migrado de ${r._fichero}`].filter(Boolean).join('\n'),
      fuenteExterna: r.origenExt || '', ...(r._ears ? { modo: 'ears', ears: r._ears } : r.modo === 'libre' ? { modo: 'libre' } : {}),
      ...(r.criterio ? { criterio: r.criterio } : {}), ...(r.swap ? { swap: r.swap } : {}),
      creado: typeof creado === 'string' ? creado : new Date(creado).toISOString() });
    n._padreId = r.padre || ''; n._src = r; n.autor = autor;
    if (existentes.has(r.id)) n.uid = existentes.get(r.id).uid;
    uidPorId.set(r.id, n.uid); nuevos.push(n);
  }
  // jerarquía
  for (const n of nuevos) {
    if (n._padreId) {
      const pu = uidPorId.get(n._padreId);
      if (!pu) D('aviso', 'Padre no encontrado', n.id, `El padre ${n._padreId} no está en los datos: queda sin padre`, n._src._fichero);
      else {
        const p = nuevos.find(x => x.uid === pu) || destino.requisitos[pu];
        if (M.NIVELES.indexOf(p.nivel) >= M.NIVELES.indexOf(n.nivel)) {
          D('aviso', 'Padre en el mismo nivel', n.id, `El padre ${n._padreId} queda en ${p.nivel} y este en ${n.nivel}: se guarda como relación «Refina a» en lugar de padre`, n._src._fichero);
          out.relaciones.push(M.relacionNueva({ de: n.uid, a: pu, tipo: 'refina', cuenta }));
        } else n.padre = pu;
      }
    } else if (n.nivel !== 'L0' && !n.fuenteExterna) D('aviso', 'Sin padre', n.id, `Requisito ${n.nivel} sin padre`, n._src._fichero);
  }
  // planes VV: actividades de Vértice que lo verifican; si no hay, el método del requisito
  const actsPorReq = new Map();
  for (const a of O.actividades) for (const id of a.verifica || []) { if (!actsPorReq.has(id)) actsPorReq.set(id, []); actsPorReq.get(id).push(a); }
  const metodoDe = (codigo, texto, idR, fichero) => {
    const c = String(codigo || '').trim().toUpperCase(), t = nk(texto);
    if (simRe.test(t) || /simulaci|simulation/.test(nk(codigo))) return { metodo: 'A', moc: 8, sim: true };
    if (c === 'S') {
      if (op.sSignificaSimulacion) return { metodo: 'A', moc: 8, sim: true };
      D('aviso', 'Método S ambiguo', idR, 'La letra S puede ser Simulación o Similaridad: no se migra el método (indícalo en las opciones si en el origen significa Simulación)', fichero);
      return { metodo: '', moc: null };
    }
    if (M.METODOS[c] && c !== 'S') return { metodo: c, moc: null };
    if (c) D('aviso', 'Método desconocido', idR, `Método «${codigo}» no reconocido`, fichero);
    return { metodo: '', moc: null };
  };
  let sim = 0;
  for (const n of nuevos) {
    const src = n._src, acts = actsPorReq.get(src.id) || [];
    if (acts.length) for (const a of acts) {
      const m = metodoDe(TIPO_METODO[nk(a.tipo)] || 'T', `${a.entorno || ''} ${a.tipo || ''}`, n.id, a._fichero);
      let moc = m.moc;
      if (moc == null) { const e = nk(a.entorno); const hit = ENTORNO_MOC.find(([re]) => re.test(e)); moc = hit ? hit[1] : (MOC_POR_METODO[m.metodo] ?? null); }
      if (moc == null) D('aviso', 'MOC por asignar', n.id, `Actividad ${a.id}: no se deduce el MOC del entorno «${a.entorno || '—'}»`, a._fichero);
      if (m.sim) { sim++; D('info', 'Simulación → Análisis / MOC 8', n.id, `Actividad ${a.id} (${a.entorno || a.tipo}) migrada como Análisis con MOC 8`, a._fichero); }
      out.planesVV.push(M.planNuevo({ requisito: n.uid, cuenta, metodo: m.metodo, moc, fase: destino.config.fases[0], estrategia: `${a.id} · ${a.nombre || ''}${a.entorno ? ' (' + a.entorno + ')' : ''}`.trim(), estadoVV: 'No probado', origenVV: { actividad: a.id } }));
    } else if (src.metodo) {
      const m = metodoDe(src.metodo, '', n.id, src._fichero);
      const moc = m.moc ?? MOC_POR_METODO[m.metodo] ?? null;
      if (m.metodo && moc == null) D('aviso', 'MOC por asignar', n.id, `Método ${M.METODOS[m.metodo]} sin entorno: el MOC queda por asignar`, src._fichero);
      if (m.sim) sim++;
      if (m.metodo || m.sim) out.planesVV.push(M.planNuevo({ requisito: n.uid, cuenta, metodo: m.metodo, moc, fase: destino.config.fases[0], estrategia: src.acts?.length ? `Actividades: ${src.acts.join(', ')}` : '', estadoVV: 'No probado' }));
    } else D('aviso', 'Sin plan VV', n.id, 'El origen no indica método de verificación', src._fichero);
  }
  nuevos.forEach(n => { delete n._padreId; delete n._src; });
  out.requisitos = nuevos;
  for (const i of O.ignorados) D('info', 'Fichero ignorado', '', i.motivo, i.rel);
  inf.resumen = { requisitos: nuevos.length, sistemas: out.sistemas.length, planesVV: out.planesVV.length, relaciones: out.relaciones.length, simulacionAMOC8: sim,
    errores: inf.discrepancias.filter(x => x.nivel === 'error').length, avisos: inf.discrepancias.filter(x => x.nivel === 'aviso').length, leidos: O.requisitos.length, actividades: O.actividades.length };
  return { out, informe: inf };
}

/* Inserta la propuesta en una copia del documento (para publicarDocumento). */
export function aplicarMigracion(doc, out) {
  for (const col of ['sistemas', 'requisitos', 'planesVV', 'relaciones']) for (const x of out[col]) { const y = M.clone(x); y.ver = (doc[col][y.uid]?.ver || 0) + 1; doc[col][y.uid] = y; }
  return doc;
}

export function informeCSV(inf) {
  const esc = v => { v = String(v ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '﻿' + [['nivel', 'tipo', 'requisito', 'detalle', 'fichero'], ...inf.discrepancias.map(d => [d.nivel, d.tipo, d.id, d.msg, d.fichero])].map(r => r.map(esc).join(';')).join('\r\n');
}
export function informeAgrupado(inf) {
  const g = new Map(); for (const d of inf.discrepancias) { const k = d.nivel + '|' + d.tipo; if (!g.has(k)) g.set(k, { nivel: d.nivel, tipo: d.tipo, items: [] }); g.get(k).items.push(d); }
  const orden = { error: 0, aviso: 1, info: 2 }; return [...g.values()].sort((a, b) => orden[a.nivel] - orden[b.nivel] || b.items.length - a.items.length);
}
