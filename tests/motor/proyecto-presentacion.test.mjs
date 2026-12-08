// El proyecto de presentación ATALAYA-200 asentado (app/demo/ATALAYA-200.vertice): el que se publica.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as PR from '../../app/motor/proyecto.js';
import * as MOD from '../../app/motor/modulos.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { leerEnlaces } from '../../app/motor/enlaces.js';
import { grafo, impacto, sinConectar } from '../../app/motor/conexiones.js';
import { datosSinRecoger } from '../../app/motor/pendientes.js';
import { leerResumen as resumenPlan, actividades, hitos as hitosPlan } from '../../app/modulos/planificacion/js/publico.js';
import { leer as leerCostes } from '../../app/modulos/costes/js/publico.js';
import { SUELTOS_PREVISTOS } from '../../herramientas/presentacion/excepciones.mjs';
import { ESTRELLA, historia } from '../../herramientas/presentacion/historia.mjs';

globalThis.location = globalThis.location || { search: '' };
const FICHERO = new URL('../../app/demo/ATALAYA-200.vertice', import.meta.url), P = 'demo/ATALAYA-200', ana = PR.DEMO_USUARIOS[0];
let cache = null;
async function cargar() {
  if (cache) return cache;
  const paq = JSON.parse(fs.readFileSync(FICHERO, 'utf8')), io = new IoSimulado(new KvMemoria(), { ident: ana });
  await PR.importarPaquete(io, P, ana, paq);
  const r = await MOD.llamar('objetosTrazables', io, P), obs = new Map();
  for (const l of Object.values(r)) for (const o of l || []) obs.set(o.ref, o);
  return (cache = { paq, io, G: grafo(await leerEnlaces(io, P), obs) });
}
const modulo = ref => MOD.leerRef(ref)?.modulo;

test('el paquete asentado es válido', async () => {
  const { paq } = await cargar(), c = await PR.comprobarPaquete(paq);
  assert.ok(c.ok, c.problemas.join('; '));
});
test('«Sin conectar» deja sueltos exactamente los previstos, y no omite ninguna regla', async () => {
  const { G } = await cargar(), s = sinConectar(G);
  const clave = x => x.ref + '|' + x.regla;
  assert.deepEqual(s.sueltos.map(clave).sort(), SUELTOS_PREVISTOS.map(clave).sort());
  assert.deepEqual(s.omitidas, []);
});
test('el impacto del requisito estrella llega a V&V, Planificación, Calificación, Costes y Roadmap', async () => {
  const { G } = await cargar(), mods = new Set(impacto(G, 'req:' + ESTRELLA).map(x => modulo(x.ref)));
  for (const m of ['vv', 'planificacion', 'calificacion', 'costes', 'roadmap']) assert.ok(mods.has(m), m);
});
test('tras el cambio, la traza del nodo de la PBS al requisito estrella queda por revisar', async () => {
  const { G } = await cargar(), x = impacto(G, 'plan:ATA-ENE').find(y => y.ref === 'req:' + ESTRELLA);
  assert.ok(x && x.porRevisar);
});
test('Planificación publica sus actividades y las partidas de Costes apuntan a ellas', async () => {
  const { io } = await cargar(), ids = new Set(actividades(await resumenPlan(io, P)).map(a => a.id)), d = await leerCostes(io, P);
  assert.ok(ids.size > 0);
  for (const id of Object.keys(d.partidas)) assert.ok(ids.has(id), id);
});

import { construirEdt } from '../../app/modulos/costes/js/edt.js';
import { bac } from '../../app/modulos/costes/js/presupuesto.js';
import { coherencia } from '../../app/modulos/costes/js/lineabase.js';
import { compromisosA } from '../../app/modulos/costes/js/compromisos.js';
test('la línea base de coste cuadra con la de Planificación publicada y los subcontratos están comprometidos', async () => {
  const { io } = await cargar(), res = await resumenPlan(io, P), d = await leerCostes(io, P);
  const edt = construirEdt(res), totales = bac(edt, d.partidas, d.tarifas, res.calendario), lb = d.lineasBase.find(l => l.id === d.lineaBase);
  assert.ok(res.lineasBase.some(l => l.id === lb.id), 'Planificación publica la línea base');
  const c = coherencia(lb, edt, totales, res, d.partidas);
  assert.deepEqual({ n: c.nuevas, e: c.eliminadas, c: c.cambiadas }, { n: [], e: [], c: [] });
  assert.equal(res.subcontratos.length, 2);
  const k = compromisosA(res.subcontratos, d.compromisos, d.reales, d.tarifas, '2999-12-31');
  assert.deepEqual(Object.fromEntries(Object.entries(k.avisos).map(([n, l]) => [n, l.length])), { sinComprometer: 0, poDesconocido: 0, fueraDePaquete: 0, huerfanos: 0, facturadoSinFinalizar: 0, finalizadoSinFacturado: 0 });
});

test('Planificación publica las revisiones del proyecto (SRR, PDR, CDR, TRR) con sus fechas, que Roadmap muestra', async () => {
  const { io, paq } = await cargar(), F = JSON.parse(paq.ficheros.find(f => f.ruta === 'proyecto.json').texto).presentacion.fechaRef;
  const r = await resumenPlan(io, P), raiz = r.nodos.find(n => !n.padre).id;
  assert.deepEqual(hitosPlan(r).filter(h => h.nodo === raiz).map(h => [h.nombre, h.fecha]), historia(F).roadmap.hitos.map(h => [h.nombre, h.fecha]));
});

test('el paquete asentado está al día: ningún módulo tiene datos de otro sin recoger', async () => {
  const { io } = await cargar();
  assert.deepEqual(await datosSinRecoger(io, P), []);
});
