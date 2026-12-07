/* V&V del proyecto de presentación. El proyecto se monta con la lógica del propio V&V (demo para las plantillas,
   migrate para completar el esquema) cargada en un contexto aislado (el mismo que usan sus pruebas), y se guarda
   en la colección de sobres de la carpeta del proyecto con el mismo reparto en documentos que su sincronización
   (projDocs): el documento del proyecto y uno por requisito, actividad y ejecución.
   Ya vinculado con Requisitos: el espejo de requisitos lleva sus ids, y las actividades verifican esos ids. */
import * as PR from '../../../app/motor/proyecto.js';
import { abrirColeccion } from '../../../app/motor/almacen/coleccion.js';
import { loadApp } from '../../../tests/vv/harness.mjs';
import { irA, dia } from '../reloj.mjs';

const NIVEL_VV = { L0: 'S', L1: 'SS', L2: 'C' };
const META = ['id', 'proyecto', 'niveles', 'params', 'plantillas', 'roles', 'aeronaves', 'subsistemas', 'rolesFirma', 'schema', 'archivado', 'campanas', 'tierra', 'vinculo', 'listas'];
const COLLS = ['requisitos', 'ensayos', 'ejecuciones', 'firmantes', 'ncs'];
const OPERADOR = { Banco: 'L. Prieto', SIL: 'A. Vidal', HIL: 'A. Vidal', Vuelo: 'Equipo de vuelo', 'Análisis': 'A. Vidal', 'Inspección': 'D. Molina' };
const PLANTILLA = { Banco: 'Banco', SIL: 'SIL', HIL: 'HIL', Vuelo: 'Vuelo', 'Análisis': 'Análisis', 'Inspección': 'Inspección' };

export async function construir(io, P, H, ctx) {
  const ana = PR.DEMO_USUARIOS[0], d = n => dia(H.fechaRef, n);
  irA(d(-88));
  const A = loadApp(), base = A.demo();
  const rev = (id, fecha) => id === H.cambio.requisito && fecha >= H.cambio.fecha ? 2 : 1;
  const porReq = Object.fromEntries(H.requisitos.map(r => [r.id, r]));
  const requisitos = H.requisitos.map(r => ({ id: r.id, nivel: NIVEL_VV[r.nivel], texto: r.id === H.cambio.requisito ? H.cambio.texto : r.texto, ss: r.sistema, crit: r.nivel === 'L0' ? 'Alta' : 'Media',
    metodo: r.metodo, padre: r.padre, titulo: r.titulo, uidReq: ctx.requisitos?.[r.id]?.uid || '', alias: '', estadoReq: 'Aprobado',
    criterios: r.criterio ? [{ id: 'c1', ...(r.id === H.cambio.requisito ? { ...r.criterio, ...H.cambio.criterio } : r.criterio), fuente: 'EARS' }] : [] }));
  const ensayos = H.vv.map((a, i) => {
    const c = a.criterio && (a.requisitos[0] === H.cambio.requisito ? { ...a.criterio, ...H.cambio.criterio } : a.criterio);
    return { id: a.id, nivel: a.nivel, nombre: a.nombre, entorno: a.entorno, ...(a.tipo !== 'ensayo' ? { tipo: a.tipo } : { tipo: 'ensayo' }), verifica: [...a.requisitos],
      subsistemas: [...new Set(a.requisitos.map(id => porReq[id].sistema))], criterios: c ? [{ id: 'c1', nombre: c.nombre, unidad: c.unidad, dir: c.dir, obj: c.obj, acc: c.acc, lim: c.lim }] : [],
      rev: 1, hist: [], adjuntos: [] };
  });
  let n = 0; const ejecuciones = [];
  for (const a of H.vv) for (const e of a.ejecuciones) {
    const pl = (base.plantillas[PLANTILLA[a.entorno]] || []).map(x => ({ ...x, estado: 'ok', nota: '' }));
    const sinMedida = e.valor == null;
    ejecuciones.push({ id: 'E' + (++n), ensayo: a.id, fecha: e.fecha, hw: a.entorno === 'Vuelo' ? 'ATA-P1' : '—', sw: a.entorno === 'SIL' || a.entorno === 'HIL' || a.entorno === 'Vuelo' ? 'AP 2.1.0' : '—',
      operador: OPERADOR[a.entorno] || 'L. Prieto', valores: sinMedida ? {} : { c1: e.valor }, checklist: pl,
      bloqueado: false, motivo: '', ...(sinMedida ? { veredicto: 'cumple', conclusion: e.nota || 'Cumple' } : {}), campana: a.entorno === 'Vuelo' ? 'CAM-VUELO' : '',
      firmantes: { resp: OPERADOR[a.entorno] || 'L. Prieto' }, asistentes: [], aceptaciones: [], aeronave: a.entorno === 'Vuelo' ? 'ATA-P1' : '', configSnap: null,
      preCerradaEn: e.fecha + 'T08:00', medidoEn: e.fecha + 'T10:00', importado: false, revs: { test: 1, reqs: Object.fromEntries(a.requisitos.map(id => [id, rev(id, e.fecha)])) },
      adjuntos: [], ...(e.nota && !sinMedida ? { notas: e.nota } : {}) });
  }
  const vuelo = H.vv.filter(a => a.entorno === 'Vuelo').flatMap(a => a.ejecuciones.map(e => e.fecha)).sort();
  const raw = { proyecto: { nombre: H.proyecto.nombre, fase: 'Prototipo P1', codigo: H.proyecto.codigo },
    subsistemas: H.sistemas.map(s => ({ id: s.codigo, nombre: s.nombre, padre: s.padre })), requisitos, ensayos, plantillas: base.plantillas, ejecuciones,
    campanas: [{ id: 'CAM-VUELO', nombre: 'Campaña de vuelo de cualificación', objetivo: 'Autonomía, retorno automático y detección de focos con el prototipo ATA-P1.', desde: vuelo[0] || d(-30), hasta: d(50), aeronaves: ['ATA-P1'], entornos: ['Vuelo'], estado: 'abierta', creada: d(-40) + 'T09:00:00Z' }] };
  A.useProject(raw);
  // No conformidad del primer vuelo de autonomía, abierta desde su ejecución como lo hace V&V
  const fallo = ejecuciones.find(e => e.ensayo === 'SYS-01' && e.valores.c1 < (ensayos.find(t => t.id === 'SYS-01').criterios[0]?.acc ?? 0));
  if (fallo) {
    irA(dia(fallo.fecha, 1));
    const t = ensayos.find(x => x.id === 'SYS-01'), c = t.criterios[0];
    const nc = A.ncNew({ titulo: `SYS-01: fallo en ${c.nombre.toLowerCase()}`, descripcion: `${c.nombre}: medido ${fallo.valores.c1} ${c.unidad} (aceptable ≥ ${c.acc}, límite ≥ ${c.lim}) → fallo`,
      nivel: 'bloqueante', origen: { ensayo: 'SYS-01', ejecucion: fallo.id, criterios: ['c1'] }, requisitos: [...t.verifica], subsistemas: [...t.subsistemas], aeronave: fallo.aeronave });
    if (nc) Object.assign(nc, { responsable: 'Luis Gómez', causa: 'Energía útil del pack insuficiente para el perfil de misión real (consumo de la carga útil mayor del previsto).',
      accion: 'Subir la energía útil del pack a 1,6 kWh (cambio de ENE-L1-001) y repetir el vuelo de autonomía.', fechaObjetivo: d(-5) });
    // La lógica de V&V corre en su propio contexto (con su Date real): la fecha de alta, la del reloj de la historia
    if (nc) { const t = new Date().toISOString(); nc.creada = t; (nc.hist || []).forEach(h => { h.fecha = t; }); }
  }
  const S = A.S;
  S.id = 'p-atalaya-200';
  S.aeronaves = [{ sn: 'ATA-P1', modelo: 'ATALAYA-200 · Prototipo P1', estado: 'En ensayos en vuelo', config: [] }];
  S.vinculo = { carpeta: P, rev: 0, proyecto: { ...H.proyecto }, desde: new Date().toISOString(), por: ana.nombre, conocidos: H.vv.flatMap(a => a.requisitos.map(id => `${a.id}|${id}`)) };
  const col = abrirColeccion(io, P + '/vv', { quien: () => ana.cuenta, sondeoMs: 1e9 }), raiz = 'proyectos/' + S.id;
  await col.doc(raiz).set(Object.fromEntries(META.map(k => [k, S[k] ?? (k === 'schema' ? 0 : k === 'campanas' ? [] : null)])));
  for (const k of COLLS) for (const [i, x] of (S[k] || []).entries()) await col.doc(`${raiz}/${k}/${x.id}`).set({ ...x, orden: i });
  col.parar?.();
  return { vv: { proyecto: S.id, ejecuciones: n } };
}
