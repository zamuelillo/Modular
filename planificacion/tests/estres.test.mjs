// Estrés de la planificación: PBS grande, operaciones aleatorias como las de la interfaz e invariantes tras cada una.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, loadCsv, closeBrowser } from './helpers.mjs';
let app, page;
after(async () => { if (E.DBG) console.log('DBG', await page.evaluate(() => JSON.stringify(window.__dbg || null))); await app.close(); await closeBrowser(); });

function pbs(seed, nSis, nComp) {
  let x = seed; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
  const L = ['ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight'];
  L.push('P1;;Product;Producto;5;0;On Track;0;;Entrega:2028-06-30;F;Ana;Ana|Luis|Eva;;;;;');
  let d0 = Date.UTC(2027, 0, 4);
  const f = d => new Date(d).toISOString().slice(0, 10);
  const lab = (d, fin) => { const w = new Date(d).getUTCDay(); return w === 6 ? d + (fin ? -1 : 2) * 864e5 : w === 0 ? d + (fin ? -2 : 1) * 864e5 : d; };   // sin fines de semana
  for (let s = 1; s <= nSis; s++) {
    L.push(`S${s};P1;System;Sistema ${s};5;0;On Track;0;;;F;Ana;Ana|Luis;;;;;`);
    for (let c = 1; c <= nComp; c++) {
      const id = `S${s}C${c}`, nt = Math.floor(rnd() * 6);
      L.push(`${id};S${s};Component;Comp ${s}.${c};5;0;On Track;0;;${rnd() < .3 ? 'Revisión ' + c + ':' + f(d0 + 60 * 864e5) : ''};F;Luis;Luis|Eva;${nt ? '' : f(d0) + ';' + f(d0 + 30 * 864e5)}${nt ? ';' : ''};;;`);
      for (let t = 1; t <= nt; t++) {
        const st = d0 + Math.floor(rnd() * 300) * 864e5, len = (3 + Math.floor(rnd() * 40)) * 864e5, pr = [0, 0, 0, 25, 50, 100][Math.floor(rnd() * 6)];
        const sinFecha = rnd() < .1;
        L.push(`${id}-T${t};${id};Task;Tarea ${s}.${c}.${t};;100;;${pr};;;;Eva;;${sinFecha ? '' : f(lab(st))};${sinFecha ? '' : f(lab(st + len, 1))};;0;1`);
      }
    }
  }
  return L.join('\n');
}

// Sin variables de entorno se pasan unas semillas fijas (unos segundos cada una). Para buscar fallos nuevos:
//   SEED=123 SIS=3 COMP=4 OPS=1500 node --test tests/estres.test.mjs   (DBG=n vuelca el estado antes y después de la operación n)
const E = process.env, casos = E.SEED ? [[+E.SEED, +(E.SIS || 6), +(E.COMP || 6), +(E.OPS || 400)]] : [[7, 6, 6, 250], [79, 3, 4, 600], [13, 3, 4, 600], [3, 3, 4, 600]];
for (const [SEED, N_SIS, N_COMP, OPS] of casos) test(`estrés: semilla ${SEED}, ${N_SIS}×${N_COMP} nodos, ${OPS} operaciones aleatorias con invariantes`, { timeout: 900000 }, async () => {
  if (app) await app.close();
  app = await openApp(); page = app.page;
  assert.equal(await loadCsv(page, pbs(SEED, N_SIS, N_COMP)), true);
  const res = await page.evaluate(([OPS, SEED, DBG]) => {
    let x = SEED; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)];
    const fallos = [], cuenta = {}, tiempos = {}, vistos = new Set();
    const dif = (a, b) => { const A = JSON.parse(a), B = JSON.parse(b), out = []; [0, 1].forEach(k => A[k].forEach((x, j) => { const y = B[k].find(z => z[0] === x[0]); if (JSON.stringify(x) !== JSON.stringify(y)) out.push(JSON.stringify(x) + ' → ' + JSON.stringify(y)); })); B[1].forEach(y => { if (!A[1].some(x => x[0] === y[0])) out.push('nuevo ' + JSON.stringify(y)); }); return out.slice(0, 3).join(' | '); };
    // Normalizaciones esperadas al reimportar lo exportado: un fin en fin de semana pasa al último día hábil, y un hito vuelve de Project con su fecha calculada
    const norm = (j, sinHito) => { const A = JSON.parse(j); A[0].forEach(n => n[3].forEach(t => { let c = toDay(t[1]); if (c !== null) { while (!isWork(c)) c++; t[1] = fromDay(c); } let d = toDay(t[2]); if (d !== null) { while (!isWork(d)) d--; t[2] = fromDay(d); } })); A[1].forEach(i => { let c = toDay(i[2]); if (c !== null) { while (!isWork(c)) c++; i[2] = fromDay(c); } }); if (sinHito) A[1].forEach(i => { if (planItems().find(x => x.id === i[0] && x.type === 'ms')) i[2] = ''; }); A[0].forEach(n => { n[1] = n[2] = ''; }); return JSON.stringify(A); };
    const una = (k, m) => { if (!vistos.has(k) && fallos.length < 60) { vistos.add(k); fallos.push(m); } };
    const nw = d => { while (!isWork(d)) d++; return d; };
    const snap = () => JSON.stringify([Object.values(globalNodes).map(n => [n.id, n.start, n.due, n.tasks.map(t => [t.id, t.s, t.e, t.pr]), n.milestones.map(m => [m.id, m.date])]),
      planItems().map(i => [i.id, i.nodeId, i.start, i.dur, (i.pred || []).map(p => [p.id, p.lag, p.tipo || ''])])]);
    function inv(op) {
      const err = m => { const k = op.replace(/^\d+ /, '') + ': ' + m.replace(/[\w-]+ \d{4}-.*$/, ''); if (!vistos.has(k) && fallos.length < 60) { vistos.add(k); fallos.push(op + ': ' + m); } };
      let sch; try { sch = schedule(gplan()); } catch (e) { return err('schedule lanza ' + e.message); }
      const items = planItems(), ids = new Set();
      items.forEach(i => {
        if (ids.has(i.id)) err('ID duplicado ' + i.id); ids.add(i.id);
        const r = sch.res[i.id]; if (!r || !isFinite(r.s) || !isFinite(r.e)) return err('sin resultado ' + i.id + ' ' + JSON.stringify({ i: { start: i.start, dur: i.dur, pred: i.pred, pr: i.pr, tramos: i.tramos }, r: r && { es: r.es, ef: r.ef, ci: r.ci, bound: r.bound }, n: sch.days.length, d0: sch.days[0], dN: sch.days[sch.days.length - 1] }));
        (i.pred || []).forEach(p => { if (p.id === i.id) err('predecesora de sí misma ' + i.id); });
        if (i.tk) {
          const o = taskOf(i); if (!o) return err('tarea perdida ' + i.id);
          const t = o.t;
          if ((t.pr || 0) > 0 && toDay(t.s) !== null && r.s !== nw(toDay(t.s))) err(`con avance se movió ${i.id}: PBS ${t.s} Gantt ${fromDay(r.s)}`);
          if ((t.pr || 0) === 0 && (i.pred || []).length && (t.s !== fromDay(r.s) || t.e !== fromDay(r.e - 1))) err(`PBS≠Gantt ${i.id}: ${t.s}..${t.e} vs ${fromDay(r.s)}..${fromDay(r.e - 1)}`);
        }
        if (i.mk) { const h = msOf(i); if (!h) err('hito sin PBS ' + i.id); else if ((i.pred || []).length && h.m.date !== fromDay(r.s)) err(`hito PBS≠Gantt ${i.id}: ${h.m.date} vs ${fromDay(r.s)}`); }
      });
      items.forEach(i => (i.pred || []).forEach(p => { if (!ids.has(p.id)) err('predecesora inexistente ' + p.id + ' en ' + i.id); }));
      if (sch.cyc) err('ciclo');
      Object.values(globalNodes).forEach(n => {
        const ss = n.tasks.map(t => t.s).filter(d => toDay(d) !== null).sort();
        if (!n.children.length && ss.length && n.start !== ss[0]) err(`inicio de nodo ${n.id} ${n.start} ≠ ${ss[0]}`);
        Object.values(nodePlans()).flat().forEach(() => {});
      });
      Object.values(globalNodes).forEach(n => { if (!n.tasks.length && !n.children.length) { const own = (nodePlans()[n.id] || []).filter(i => i.type !== 'ms'); if (own.length === 1 && toDay(own[0].start) !== null) { const r = sch.res[own[0].id]; if (n.start !== fromDay(r.s)) err(`nodo sin tareas ${n.id} ${n.start} ≠ actividad ${fromDay(r.s)}`); } } });
      const a = snap(); commitTaskEdits(); const b = snap(); if (a !== b) { err('no es estable al volver a guardar: ' + dif(a, b)); }
    }
    const tareas = () => planItems().filter(i => i.type !== 'ms');
    const OPS_ = {
      dependencia() { const a = pick(planItems()), b = pick(tareas().concat(planItems())); if (!a || !b || a === b) return; crearDependencia(a.id, pick(['inicio', 'fin']), b.id, pick(['inicio', 'fin']), '', ''); },
      desfase() { const i = pick(planItems().filter(i => (i.pred || []).length)); if (!i) return; pick(i.pred).lag = Math.floor(rnd() * 30) - 10; if (i.tk && itemToTask(i)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); } },
      quitarPred() { const i = pick(planItems().filter(i => (i.pred || []).length)); if (!i) return; i.pred.splice(Math.floor(rnd() * i.pred.length), 1); commitTaskEdits(); },
      fechaPbs() { const n = pick(Object.values(globalNodes).filter(n => n.tasks.length)); if (!n) return; const k = Math.floor(rnd() * n.tasks.length), t = n.tasks[k], s = toDay(t.s); if (s === null) return; const d = Math.floor(rnd() * 21) - 10; setTask(n.id, k, 's', fromDay(s + d)); if (toDay(t.e) !== null) setTask(n.id, k, 'e', fromDay(toDay(t.e) + d)); },
      arrastrar() { const i = pick(tareas()); if (!i) return; const r = schedule(gplan()).res[i.id]; i.start = fromDay(nw(r.s + Math.floor(rnd() * 21) - 10)); if (i.tk && itemToTask(i)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); } },
      estirar() { const i = pick(tareas()); if (!i || tramosDe(i)) return; i.dur = Math.max(1, (+i.dur || 1) + Math.floor(rnd() * 11) - 5); if (i.tk && itemToTask(i)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); } },
      avance() { const n = pick(Object.values(globalNodes).filter(n => n.tasks.length)); if (!n) return; const k = Math.floor(rnd() * n.tasks.length); setTask(n.id, k, 'pr', pick([0, 25, 50, 75, 100])); },
      nuevaTarea() { const n = pick(Object.values(globalNodes).filter(n => !n.children.length)); if (!n) return; const s = rnd() < .2 ? '' : fromDay(nw(toDay('2027-01-04') + Math.floor(rnd() * 200))); update(n.id, n => { n.tasks.push({ text: 'Nueva ' + rnd().toString(36).slice(2, 6), done: false, pr: 0, w: 0, o: '', s, e: s ? fromDay(toDay(s) + 10) : '' }); normW(n.tasks); }); },
      borrarTarea() { const n = pick(Object.values(globalNodes).filter(n => n.tasks.length > 1)); if (!n) return; delTask(n.id, Math.floor(rnd() * n.tasks.length)); },
      hito() { const n = pick(Object.values(globalNodes)); update(n.id, n => n.milestones.push({ title: 'H ' + rnd().toString(36).slice(2, 5), date: rnd() < .3 ? '' : fromDay(nw(toDay('2027-02-01') + Math.floor(rnd() * 200))) })); },
      anclarHito() { const h = pick(planItems().filter(i => i.type === 'ms')), a = pick(tareas()); if (!h || !a) return; const r = schedule(gplan()).res[a.id]; moverHito({ kind: 'plan', id: h.id, d: r.e - 1 + Math.floor(rnd() * 5), delta: 0, destino: 'a:' + a.id }); },   // como al soltarlo sobre la barra
      moverHito() { const h = pick(planItems().filter(i => i.type === 'ms')); if (!h) return; const r = schedule(gplan()).res[h.id]; moverHito({ kind: 'plan', id: h.id, d: r.s, delta: Math.floor(rnd() * 11) - 5, destino: null }); },
      convertir() { const i = pick(tareas().filter(i => !i.tk || (taskOf(i) && taskOf(i).n.tasks.length > 1))); if (!i) return; convertirEnHito(i.id); },
      moverAct() { const i = pick(tareas()), n = pick(Object.values(globalNodes).filter(n => !n.children.length)); if (!i || !n) return; moverActividad(i.id, 'n:' + n.id, 'dentro'); },
      tramos() { const i = pick(tareas()); if (!i || (+i.dur || 1) < 4) return; aplicarTramos(i, [{ id: 't1', nombre: 'A', dur: Math.ceil(i.dur / 2), hueco: 0 }, { id: 't2', nombre: 'B', dur: Math.floor(i.dur / 2), hueco: Math.floor(rnd() * 5) }]); if (i.tk && itemToTask(i)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); } },
      sangrar() { const i = pick(tareas().filter(i => i.tk)); if (!i) return; if (rnd() < .5) sangrar('a:' + i.id); else { const n = pick(Object.values(globalNodes).filter(n => n.parentId && globalNodes[n.parentId].parentId)); if (n) quitarSangria('n:' + n.id); } },
      renombrar() { const n = pick(Object.values(globalNodes).filter(n => n.parentId)); if (!n) return; renombrarNodo(n.id, n.id + 'R'); },
      recargarPbs() { const csv = cur().csv, a = snap(), antes = new Set(planItems().map(i => i.id)); document.getElementById('csv-input').value = csv; processData(true);
        // la carga manual recupera la actividad propia (NODO-A) de un nodo sin tareas que se había borrado: es lo esperado
        Object.keys(nodePlans()).forEach(k => { nodePlans()[k] = nodePlans()[k].filter(i => antes.has(i.id) || !/-A$/.test(i.id)); }); const b = snap(); if (a !== b) una('recargar', 'recargarPbs: la PBS recargada cambia el plan: ' + dif(a, b)); },
      planCsv() { exportPlanCsv(); const t = document.getElementById('txt-out').value; document.getElementById('list-modal').classList.add('hidden'); const a = snap(); openImport(''); asiCargar(t, 'plan.csv'); asiIr(2); const r = asi.rev; if ((r.duplican || []).length || r.nuevos.length) una('plannuevos', `planCsv: ${r.nuevos.length} nuevos, ${(r.duplican || []).length} duplican al reimportar lo exportado`); asiAplicar(); closeImport(); const b = snap(); if (norm(a) !== norm(b)) { const A = JSON.parse(a)[0].flatMap(n => n[3]), B = JSON.parse(b)[0].flatMap(n => n[3]), cambios = A.map(t => [t, B.find(u => u[0] === t[0])]).filter(([t, u]) => JSON.stringify(t) !== JSON.stringify(u)).map(([t, u]) => t[0] + ' ' + t.slice(1).join(',') + ' → ' + (u ? u.slice(1).join(',') : 'X') + ' preds ' + JSON.stringify((planItems().find(i => i.id === t[0]) || {}).pred)); una('plancsv', 'planCsv: ' + cambios.slice(0, 12).join(' || ')); } },
      project() { const a = snap(), an = analizarProject(leerMspdi(planToMspdi()), { modo: 'nodos', nodo: treeRoots[0].id }); if (an.crear) una('projcrear', `project: ${an.crear} tareas nuevas al reimportar lo exportado`); aplicarProject(an); const b = snap(); if (norm(a, 1) !== norm(b, 1)) una('project', 'project: reimportar el XML exportado cambia el plan: ' + dif(norm(a, 1), norm(b, 1))); },
    };
    const pesos = { dependencia: 14, desfase: 8, quitarPred: 4, fechaPbs: 10, arrastrar: 10, estirar: 6, avance: 6, nuevaTarea: 4, borrarTarea: 3, hito: 3, anclarHito: 4, moverHito: 4, convertir: 2, moverAct: 3, tramos: 3, sangrar: 2, renombrar: 2, recargarPbs: 2, planCsv: 2, project: 2 };
    const bolsa = Object.entries(pesos).flatMap(([k, w]) => Array(w).fill(k));
    window.uiConfirm = (m, ok) => ok && ok(); window.toast = () => {};
    for (let k = 0; k < OPS; k++) {
      const op = pick(bolsa); cuenta[op] = (cuenta[op] || 0) + 1;
      const t0 = performance.now();
      if (k === DBG) { window.__dbg = []; const st = () => JSON.stringify({ n: Object.values(globalNodes).filter(n => !n.children.length && !n.tasks.length).map(n => [n.id, n.start, n.due, (nodePlans()[n.id] || []).map(i => [i.id, i.type, i.start, i.dur, i.fn, i.pred])]), ms: planItems().filter(i => i.type === 'ms').map(i => [i.id, i.nodeId, i.start, i.pred, (msOf(i) || { m: {} }).m.date]), tk: Object.values(globalNodes).map(n => [n.id, n.tasks.map(t => t.id + ':' + t.s)]) }); __dbg.push(op, st()); const f0 = OPS_[op]; OPS_[op] = () => { f0(); __dbg.push(st()); }; }
      try { OPS_[op](); } catch (e) { una('lanza' + op + e.message, `${k} ${op} lanza: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`); }
      tiempos[op] = Math.max(tiempos[op] || 0, Math.round(performance.now() - t0));
      try { inv(k + ' ' + op); } catch (e) { const sch = schedule(gplan()), malos = planItems().filter(i => !sch.res[i.id] || !isFinite(sch.res[i.id].s)).map(i => ({ id: i.id, type: i.type, start: i.start, dur: i.dur, pred: i.pred, pr: i.pr, mk: i.mk, r: sch.res[i.id] && { es: sch.res[i.id].es, ci: sch.res[i.id].ci, bound: sch.res[i.id].bound } })); una('inv' + e.message, k + ' ' + op + ' invariantes lanzan ' + e.message + ' ' + JSON.stringify({ malos: malos.slice(0, 3), n: sch.days.length })); break; }
    }
    { const sch = schedule(gplan()), malos = planItems().filter(i => !sch.res[i.id] || !isFinite(sch.res[i.id].s) || !isFinite(sch.res[i.id].e)).map(i => ({ id: i.id, type: i.type, start: i.start, dur: i.dur, pred: i.pred, pr: i.pr, tramos: i.tramos, r: sch.res[i.id] && { es: sch.res[i.id].es, ef: sch.res[i.id].ef, ci: sch.res[i.id].ci, bound: sch.res[i.id].bound, s: sch.res[i.id].s, e: sch.res[i.id].e } })); if (malos.length) una('malos', 'MALOS ' + JSON.stringify({ malos: malos.slice(0, 3), n: sch.days.length, b0: sch.b0 })); }
    const t0 = performance.now(); schedule(gplan()); const tSch = Math.round(performance.now() - t0);
    let tRender0 = 0; const t1 = performance.now(); try { openPlan(); } catch (e) { una('render', 'render lanza ' + e.message); } const tRender = Math.round(performance.now() - t1);
    return { fallos, cuenta, tiempos, tSch, tRender, items: planItems().length, preds: planItems().reduce((n, i) => n + (i.pred || []).length, 0) };
  }, [OPS, SEED, +(E.DBG || -1)]);
  if (E.SEED) console.log('RESULTADO ' + JSON.stringify(res, null, 1));
  assert.deepEqual(res.fallos, []);
  assert.deepEqual(page.errors, [], 'errores de JavaScript');
});
