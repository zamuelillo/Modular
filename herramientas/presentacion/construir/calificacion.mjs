/* Calificación del proyecto de presentación: catálogo, configuración y reglas del propio módulo (seed.js, el mismo que
   siembra al abrirse), un programa con el árbol de producto de la historia y su base de calificación reducida a lo
   aplicable. Cada requisito normativo, con el medio de cumplimiento y el estado que da su actividad de V&V. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import * as PR from '../../../app/motor/proyecto.js';
import { carpetaDatos } from '../../../app/motor/modulos.js';
import { irA, dia } from '../reloj.mjs';

const SEED = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../app/modulos/calificacion/js/seed.js');
function semilla() {
  const ctx = { Math, Date: globalThis.Date, JSON, console }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SEED, 'utf8') + '\n;globalThis.__s = { catalogo: seedCatalogo(), config: seedConfig(), reglas: seedReglas() };', ctx);
  return ctx.__s;
}
const MOC = { Banco: ['MC4'], SIL: ['MC8'], HIL: ['MC8', 'MC5'], Vuelo: ['MC6'], 'Análisis': ['MC2'], 'Inspección': ['MC7'] };
const ATTRS = { ambito: '', mtow: '', configuracion: '', dal: '', entorno: '', sw: false, hw: false, energeticos: false, cots: false };

export async function construir(io, P, H) {
  const ana = PR.DEMO_USUARIOS[0], dir = carpetaDatos(P, 'calificacion'), d = n => dia(H.fechaRef, n);
  irA(d(-120));
  const s = JSON.parse(JSON.stringify(semilla()));
  const escribir = (f, x) => io.escribir(dir + '/' + f, JSON.stringify(x, null, 2));
  await escribir('catalogo.json', s.catalogo); await escribir('config.json', s.config); await escribir('reglas.json', s.reglas);
  const norma = c => { const n = s.catalogo.normas.find(x => x.codigo === c); if (!n) throw new Error('Norma fuera del catálogo: ' + c); return n; };
  const attrs = { 'el-ata': { ambito: 'civ', mtow: '25', configuracion: 'Ala fija', entorno: 'Exterior, forestal' }, 'el-ap': { dal: 'C', sw: true, hw: true, entorno: 'Bahía de aviónica' }, 'el-bat': { energeticos: true }, 'el-ir': { cots: true }, 'el-c2': { hw: true } };
  const nodos = H.calificacion.elementos.map(e => ({ id: e.id, parentId: e.padre, nombre: e.nombre, tipo: e.tipo, attrs: { ...ATTRS, ...(attrs[e.id] || {}) } }));
  const items = {}, base = H.calificacion.requisitos.map((q, k) => {
    const n = norma(q.norma), r = q.ref ? n.requisitos.find(x => x.ref === q.ref) : null;
    if (q.ref && !r) throw new Error(`${q.norma} no tiene ${q.ref} en el catálogo`);
    const act = H.vv.find(a => a.id === q.actividad), ok = act.ejecuciones.filter(e => e.resultado === 'OK').at(-1);
    const id = 'q' + String(k + 1).padStart(2, '0'); items[k] = id;
    return { id, nodoId: q.elemento, normaId: n.id, reqId: r ? r.id : null, aplicabilidad: 'aplica', justificacion: '', mocs: MOC[act.entorno] || ['MC0'],
      evidencia: ok ? `Informe de ${act.id} · ${act.nombre} (${ok.fecha})` : '', estado: ok ? (act.tipo === 'ensayo' ? 'Cerrado' : 'Evidencia emitida') : act.ejecuciones.length ? 'En curso' : 'Acordado',
      notas: '', origen: 'Selección del programa de calificación', creado: new Date().toISOString() };
  });
  const id = 'prog-atalaya-200', t = new Date().toISOString();
  const prog = { id, nombre: H.calificacion.programa, nodos, base, baselines: [], creado: t, creadoPor: ana.nombre, modificado: t, modificadoPor: ana.nombre };
  irA(d(-30));
  prog.baselines.push({ id: 'bl-cdr', nombre: 'BL-CDR', desc: 'Base de calificación acordada en la CDR', fecha: new Date().toISOString(), autor: ana.nombre,
    nodos: JSON.parse(JSON.stringify(nodos)), base: JSON.parse(JSON.stringify(base.map(b => ({ ...b, estado: b.estado === 'Cerrado' ? 'En curso' : b.estado })))) });
  prog.modificado = new Date().toISOString();
  await escribir('programas/' + id + '.json', prog);
  return { cal: { programa: id, items, elementos: Object.fromEntries(nodos.map(n => [n.id, n.id])) } };
}
