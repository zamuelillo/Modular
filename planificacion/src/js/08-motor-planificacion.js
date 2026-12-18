        const toDay = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return null; const y = +s.slice(0, 4), t = Date.parse(s); return isNaN(t) || y < 1900 || y > 2199 ? null : Math.round(t / DAY); }; // fechas imposibles (2027-13-45) o con el año mal escrito (0207) → null
        const fromDay = d => new Date(d * DAY).toISOString().slice(0, 10);
        const todayDay = () => toDay(new Date().toISOString().slice(0, 10));
        const plans = () => (cur().plans = cur().plans || []);
        const curPlan = () => gplan();
        const snapPr = v => Math.min(100, Math.max(0, Math.round((parseInt(v) || 0) / 25) * 25));
        const allocOf = (i, n) => { const a = i.alloc && i.alloc[n]; return a === undefined || a === null ? 100 : a; };
        function openPlan() { planMode = true; hireMode = subMode = repMode = false; ganttOf = null; currentRoot = null; selectedId = null; hideMsBubble(); applyView(); }

        // Calendario laboral: lunes a viernes, con no laborables y laborables extra importados por CSV (Date,Name,Type)
        let calCache = { csv: null, off: new Set(), on: new Set() };
        function calSets() {
            const csv = (cur().calendar && cur().calendar.csv) || '';
            if (calCache.csv === csv) return calCache;
            const off = new Set(), on = new Set();
            csvRows(csv).forEach(r => {
                const c = r.cells, d = toDay(dateIn(c[0]) || '');
                if (d === null) return;
                (/^(work|laborable|trabajo)/i.test(c[2] || '') ? on : off).add(d);
            });
            calCache = { csv, off, on };
            return calCache;
        }
        const isWork = d => { const k = calSets(); if (k.on.has(d)) return true; if (k.off.has(d)) return false; return ((d + 3) % 7 + 7) % 7 < 5; };
        function countWork(s, e) { let n = 0; for (let d = s; d <= e; d++) if (isWork(d)) n++; return n; }
        const CAL_SAMPLE = 'Date;Name;Type\n2026-12-08;Inmaculada Concepción;Holiday\n2026-12-25;Navidad;Holiday\n2027-01-01;Año Nuevo;Holiday\n2027-01-06;Reyes;Holiday\n2027-03-26;Viernes Santo;Holiday\n2027-10-12;Fiesta Nacional;Holiday\n2027-11-01;Todos los Santos;Holiday\n2027-12-08;Inmaculada Concepción;Holiday';
        function openCal() {
            const k = calSets();
            document.getElementById('cal-text').value = (cur().calendar && cur().calendar.csv) || '';
            document.getElementById('cal-info').textContent = `${k.off.size} día(s) no laborable(s) y ${k.on.size} laborable(s) extra cargados. De lunes a viernes son laborables.`;
            document.getElementById('cal-modal').classList.remove('hidden');
        }
        function closeCal() { document.getElementById('cal-modal').classList.add('hidden'); }
        function applyCal() { cur().calendar = { csv: document.getElementById('cal-text').value }; dbSave(); closeCal(); renderPlan(); }

        // Tipos de relación entre actividades: fin-inicio (FI, lo de siempre), inicio-inicio (II), fin-fin (FF) e inicio-fin (IF).
        // Una dependencia sin tipo es FI. Se aceptan también las siglas inglesas (FS, SS, FF, SF) de MS Project.
        const TIPOS_DEP = ['FI', 'II', 'FF', 'IF'];
        const tipoDep = p => ({ FS: 'FI', SS: 'II', SF: 'IF' })[p && p.tipo] || (TIPOS_DEP.includes(p && p.tipo) ? p.tipo : 'FI');
        const desdeInicio = t => t === 'II' || t === 'IF';   // la predecesora cuenta desde su inicio
        const alFin = t => t === 'FF' || t === 'IF';          // la restricción es sobre el fin de la sucesora
        // Tramos de una tarea (diseño, pruebas de fabricación, retrofits…): [{ id, nombre, dur, hueco }], dur en días hábiles y
        // hueco = días hábiles mínimos antes del tramo. Con menos de dos tramos la tarea es continua.
        const tramosDe = it => it && it.type !== 'ms' && Array.isArray(it.tramos) && it.tramos.length >= 2 ? it.tramos : null;
        // Guarda los tramos saneados (ids únicos, dur ≥ 1, primer hueco 0) y fija dur = Σ(hueco + dur): el intervalo mínimo,
        // que es lo que ve una versión anterior. Con uno o ninguno, la tarea vuelve a ser continua.
        function aplicarTramos(it, tramos) {
            const usados = new Set(), lista = (tramos || []).map((t, k) => {
                let id = String(t.id || '') || 't' + (k + 1); while (usados.has(id)) id += '-' + (k + 1); usados.add(id);
                return { id, nombre: cleanText(t.nombre || '') || 'Tramo ' + (k + 1), dur: Math.max(1, Math.round(+t.dur) || 1), hueco: k ? Math.max(0, Math.round(+t.hueco) || 0) : 0 };
            });
            if (lista.length >= 2) { it.tramos = lista; it.dur = lista.reduce((n, t) => n + t.hueco + t.dur, 0); }
            else { delete it.tramos; if (lista.length) it.dur = lista[0].dur; }
            return it;
        }
        // Planificación hacia delante y hacia atrás en días hábiles (índices sobre la lista de días laborables)
        function schedule(plan, opt = {}) {   // opt.fijas: Set de IDs que se quedan en su fecha (para medir su hueco al importar)
            const items = plan.items, by = {};
            items.forEach(i => { by[i.id] = i; });
            const baseDay = toDay(plan.start) ?? todayDay();
            const cs = items.map(i => toDay(i.start)).filter(x => x !== null);
            const lagOf = p => Math.max(-5000, Math.min(5000, Math.round(+p.lag || 0)));
            const dur = i => i.type === 'ms' ? 0 : Math.min(3650, Math.max(1, Math.round(+i.dur || 1)));
            // Días hábiles que pueden hacer falta: antes de la primera fecha, los desfases negativos; después de la última, todo en serie
            // (las relaciones que fijan el fin, FF e IF, restan además la duración de la sucesora, y en cadena se acumulan)
            let neg = 0, pos = 0; items.forEach(i => (i.pred || []).forEach(p => { const l = lagOf(p); if (l < 0) neg -= l; else pos += l; if (alFin(tipoDep(p))) neg += dur(i); }));
            const lo = Math.min(baseDay, ...cs), hi = Math.max(baseDay, ...cs), tras = items.reduce((n, i) => n + dur(i), 0) + pos + 260, days = [];
            let from = lo - 7; for (let k = 0; k < neg + 5 && lo - from < 400000; ) if (isWork(--from)) k++;
            for (let d = from, k = 0; d <= hi || k < tras; d++) { if (isWork(d)) { days.push(d); if (d > hi) k++; } if (d - from > 400000) break; }
            const wIdx = d => { let lo = 0, hi = days.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (days[m] >= d) hi = m; else lo = m + 1; } return lo; };
            const b0 = wIdx(baseDay), res = {}, state = {};
            let cyc = false;
            // Un hito sin fecha ni predecesoras no se dibuja: tampoco empuja a sus sucesoras (si no, irían a hoy)
            const vacio = q => q.type === 'ms' && toDay(q.start) === null && !(q.pred || []).some(x => by[x.id] && x.id !== q.id);
            function calc(i) {
                if (state[i.id] === 2) return res[i.id];
                if (state[i.id] === 1) { cyc = true; return null; }
                state[i.id] = 1;
                const c = toDay(i.start), ci = c === null ? null : wIdx(c), trs = tramosDe(i), cotas = {}, vs = [];
                let bound = null;
                (i.pred || []).forEach(p => {
                    const q = by[p.id];
                    if (!q || q === i || vacio(q)) return;
                    const r = calc(q);
                    if (!r) return;
                    // Cota sobre el inicio de i (o de uno de sus tramos): desde el inicio o el fin de q (o de su tramo «de»), y si
                    // fija el fin, menos la duración. Sin tramo «a», FI/II actúan sobre el primer tramo y FF/IF sobre el último.
                    const t = tipoDep(p), adj = !desdeInicio(t) && i.type === 'ms' && q.type !== 'ms' ? 1 : 0;
                    const pq = (p.de && r.tramos && r.tramos.find(x => x.id === p.de)) || r;
                    const obj = trs ? (p.a && trs.find(x => x.id === p.a)) || (alFin(t) ? trs[trs.length - 1] : trs[0]) : null;
                    const v = (desdeInicio(t) ? pq.es : pq.ef) + lagOf(p) - adj - (alFin(t) ? (obj ? obj.dur : dur(i)) : 0);
                    if (obj && obj !== trs[0]) cotas[obj.id] = Math.max(cotas[obj.id] ?? -Infinity, v);
                    else { bound = bound === null ? v : Math.max(bound, v); vs.push([p.id, v]); }
                });
                // Como MS Project: una actividad con predecesoras empieza en cuanto ellas lo permiten (su fecha propia no cuenta; un
                // hueco querido es desfase). Un hito conserva su fecha («no antes de») para avisar si le empujan más allá.
                // Una tarea con avance (en curso o terminada) ya empezó: su inicio real queda fijo y sus predecesoras no la mueven
                const fija = i.type !== 'ms' && (+i.pr || 0) > 0 && ci !== null;
                const es = (fija || (opt.fijas && opt.fijas.has(i.id))) && ci !== null ? ci : bound !== null && i.type !== 'ms' ? bound : ci === null ? (bound !== null ? bound : b0) : (bound !== null ? Math.max(ci, bound) : ci);
                let ef = es + dur(i), tramos = null;
                if (trs) {   // cada tramo empieza tras el anterior más su hueco, o más tarde si un enlace lo pide
                    let fin = null;
                    tramos = trs.map((t, k) => { const a = k ? Math.max(fin + t.hueco, cotas[t.id] ?? -Infinity) : es; fin = a + t.dur; return { id: t.id, nombre: t.nombre, es: a, ef: fin, s: days[a], e: days[fin - 1] + 1 }; });
                    ef = fin;
                }
                const ms = i.type === 'ms';
                const r = { es, ef, s: days[es], e: ms ? days[es] : days[ef - 1] + 1, ci, bound, lateDays: ms && ci !== null && es > ci ? es - ci : 0 };
                if (tramos) r.tramos = tramos;
                if (fija) { r.fija = true; r.conflicto = bound !== null && bound > ci ? bound - ci : 0; r.empujan = vs.filter(x => x[1] > ci).map(x => x[0]); }
                if (!ms && (+i.pr || 0) >= 100) r.hecha = true;
                state[i.id] = 2; res[i.id] = r;
                return r;
            }
            items.forEach(calc);
            // Un hito libre (fecha fija, sin predecesoras) no alarga el proyecto ni es crítico si nada depende de él
            const libre = i => i.type === 'ms' && !(i.pred || []).some(p => by[p.id] && p.id !== i.id), fin = i => i.type === 'ms' ? res[i.id].es + 1 : res[i.id].ef;
            const atados = items.filter(i => !libre(i)), end = atados.length ? Math.max(...atados.map(fin)) : items.length ? Math.max(...items.map(fin)) : b0;
            const succ = {};
            items.forEach(i => (i.pred || []).forEach(p => { const q = by[p.id], t = tipoDep(p); if (q && q !== i && !vacio(q) && !res[i.id].fija) (succ[p.id] = succ[p.id] || []).push({ id: i.id, t, lag: lagOf(p), adj: !desdeInicio(t) && i.type === 'ms' && q.type !== 'ms' ? 1 : 0 }); }));
            const memo = {}, durS = i => res[i.id] && res[i.id].tramos ? res[i.id].ef - res[i.id].es : dur(i);   // con tramos, el intervalo calculado
            function ls(i) {
                if (i.id in memo) return memo[i.id];
                memo[i.id] = res[i.id].es;
                let lf = i.type === 'ms' ? end - 1 : end;
                // Las mismas restricciones al revés: cota sobre el fin tardío de i según el tipo
                (succ[i.id] || []).forEach(s => {
                    const j = by[s.id], lsj = ls(j), ref = alFin(s.t) ? lsj + durS(j) : lsj;   // inicio o fin tardío de la sucesora
                    lf = Math.min(lf, ref - s.lag + s.adj + (desdeInicio(s.t) ? durS(i) : 0));
                });
                return (memo[i.id] = lf - durS(i));
            }
            items.forEach(i => { const r = res[i.id]; r.slack = ls(i) - r.es; r.crit = r.slack <= 0 && !(libre(i) && !succ[i.id]) && !r.hecha; r.late = r.lateDays > 0; });
            return { res, end, b0, days, cyc, baseDay };
        }
        // Carga por recurso: esfuerzo = días hábiles × dedicación; sobrecarga cuando la suma de dedicaciones supera el 100 %
        function resInfo(plan, sch) {
            const m = {};
            plan.items.forEach(i => {
                if (i.type !== 'task') return;
                const r = sch.res[i.id];
                (i.res || []).forEach(n => {
                    const a = allocOf(i, n), o = m[n] = m[n] || { n: 0, effort: 0, list: [], load: {}, peak: 0, peakIdx: null, over: 0 };
                    const tramos = r.tramos || [r];   // con tramos, solo cuentan los días de tramo (no los huecos)
                    o.n++; o.effort += tramos.reduce((n, t) => n + t.ef - t.es, 0) * a / 100; o.list.push({ i, r, a });
                    if ((i.pr || 0) < 100) tramos.forEach(t => { for (let d = t.es; d < t.ef; d++) o.load[d] = (o.load[d] || 0) + a; });   // una tarea completada no cuenta para sobrecargas
                });
            });
            Object.values(m).forEach(o => Object.entries(o.load).forEach(([d, v]) => { if (v > o.peak) { o.peak = v; o.peakIdx = +d; } if (v > 100.001) o.over++; }));
            if (m[SUBC]) { m[SUBC].over = 0; m[SUBC].peak = 0; }
            return m;
        }
        const isOver = (o, x) => { if (o === undefined || (x.i.pr || 0) >= 100) return false; for (let d = x.r.es; d < x.r.ef; d++) if (o.load[d] > 100.001) return true; return false; };

        const nodePlans = () => (cur().nodePlans = cur().nodePlans || {});
        const nodeItems = id => (nodePlans()[id] = nodePlans()[id] || []);
        // Todas las actividades del dashboard, en el orden del árbol; cada una pertenece a un nodo
        function planItems() {
            const out = [], walk = n => { (nodePlans()[n.id] || []).forEach(i => { i.nodeId = n.id; out.push(i); }); n.children.forEach(walk); };
            treeRoots.forEach(walk);
            out.forEach(doneNoRes);
            return out;
        }
        // Tarea al 100 %: sin recursos asignados; quien la realizó queda como track record dentro de la tarea de la PBS
        function doneNoRes(i) {
            // Sanea datos dañados (p. ej. por arrastres con versiones anteriores): fecha inválida o duración no numérica
            if (i.type !== 'ms') {
                if (i.start && !/^\d{4}-\d{2}-\d{2}$/.test(i.start)) i.start = '';
                const dn = Math.round(+i.dur); i.dur = isFinite(dn) && dn >= 1 ? Math.min(dn, 3650) : 1;
            }
            if (i.type === 'ms' || (i.pr || 0) < 100 || !((i.res || []).length || Object.keys(i.alloc || {}).length)) return;
            const x = taskOf(i), t = x && x.t;
            const who = (i.res || []).filter(x => !isHire(x) && !isSub(x))[0] || '';
            if (t && !t.o && who) t.o = who;
            else if (!t && who && !i.by) i.by = who;
            i.res = []; i.alloc = {};
        }
        const gplan = () => ({ id: 'g', name: cur().title, start: cur().planStart || '', items: planItems() });
        // ---------- Tarea de la PBS = actividad de la planificación ----------
        // Cada tarea tiene un ID estable (t.id) y una sola actividad con el mismo ID (marca tk). Nombre, fechas, avance, peso y responsable
        // viven en la tarea; la actividad guarda solo lo propio de la planificación (predecesoras, recursos adicionales y dedicación).
        const taskOf = i => { const n = i && globalNodes[i.nodeId], t = n && n.tasks.find(x => x.id === i.id); return t ? { n, t } : null; };
        // Último día hábil de una actividad que empieza en el día s y dura dur días hábiles
        function workEnd(s, dur) { let d = s, k = 0; for (;;) { if (isWork(d) && ++k >= Math.max(1, dur)) return d; d++; if (d - s > 4000) return d; } }
        const nodeSpan = n => { const s = toDay(n.start), e = toDay(n.due); return s !== null && e !== null && e >= s ? Math.max(1, countWork(s, e)) : 10; };
        // Inicio de una tarea sin fecha: el de su nodo; si el nodo no tiene, el del primer nodo superior que lo tenga (no hoy)
        // Dos fechas que caen en el mismo día hábil (un sábado es el lunes siguiente)
        const mismoDiaHabil = (a, b) => { let x = toDay(a), y = toDay(b); if (x === null || y === null) return (a || '') === (b || ''); while (!isWork(x)) x++; while (!isWork(y)) y++; return x === y; };
        function inicioHeredado(n) { for (let x = n, k = 0; x && k < 50; x = globalNodes[x.parentId], k++) if (toDay(x.start) !== null) return x.start; return ''; }
        let tramosCambian = false;   // taskToItem cambió el fin de una tarea con tramos: hay que recalcular las fechas de los nodos
        function taskToItem(n, t, it) {
            Object.assign(it, { nodeId: n.id, type: 'task', tk: true, name: cleanText(t.text), pr: t.pr || 0, w: t.w });
            // fp: fechas que escribió en la tarea el cálculo por predecesoras. Si la tarea sigue con ellas, la actividad conserva su
            // fecha propia («no antes de»), para volver a ella si la predecesora deja de empujar; si se cambiaron en la PBS, mandan esas.
            const propia = it.fp && it.fp.s === t.s && it.fp.e === t.e && it.start ? it.start : null;   // si no, fp se queda: con predecesoras, el cambio pasa a desfase
            const s = toDay(propia || t.s), e = propia ? null : toDay(t.e);
            if (propia) { /* fecha y duración de la actividad, tal cual */ }
            else if (s !== null) { it.start = t.s; it.dur = e !== null && e >= s ? Math.max(1, countWork(s, e)) : Math.max(1, +it.dur || 1); }
            else { const a = inicioHeredado(n); it.start = a || ''; if (!(+it.dur >= 1)) it.dur = nodeSpan(n); }
            if (tramosDe(it)) { aplicarTramos(it, it.tramos); if (s !== null) { const e2 = fromDay(workEnd(s, it.dur)); if (t.e !== e2) { t.e = e2; tramosCambian = true; } } }   // con tramos manda su suma: la tarea abarca los tramos
            it.pred = it.pred || []; it.alloc = it.alloc || {};
            if ((t.pr || 0) >= 100) return;
            const r = it.res || [];
            if (t.o) {
                if (!r.length) { if (!it.sinRec) it.res = [t.o]; }   // sinRec: se le quitaron los recursos a mano; no se vuelve a poner al responsable
                else if (r[0] !== t.o && !isHire(r[0]) && !isSub(r[0])) {
                    const old = r[0]; it.res = [t.o, ...r.slice(1).filter(x => x !== t.o)];
                    if (it.alloc[old] !== undefined) { it.alloc[t.o] = it.alloc[old]; delete it.alloc[old]; }
                }
            } else if (!r.length && !it.sinRec) it.res = n.owner ? [n.owner] : n.team.slice(0, 1);
        }
        // Lo editado en la planificación (Gantt, ficha de la actividad) vuelve a la tarea de la PBS
        function itemToTask(it) {
            const x = taskOf(it); if (!x) return false;
            const { n, t } = x, s = toDay(it.start);
            t.text = cleanText(it.name) || t.text;
            if (s !== null) { t.s = it.start; t.e = fromDay(workEnd(s, +it.dur || 1)); }
            t.pr = snapPr(it.pr); t.done = t.pr === 100;
            const p = (it.res || []).find(r => !isHire(r) && !isSub(r)); if (p) t.o = p;
            if (it.w !== undefined && n.tasks.length > 1 && Math.abs((+it.w || 0) - t.w) > 1e-9) { let v = +it.w || 0; if (v > 1) v /= 100; setWeight(n.tasks, n.tasks.indexOf(t), v); }
            return true;
        }
        // Guarda una edición de la planificación que afecta a tareas: recalcula fechas de nodos, actividades y CSV
        function commitTaskEdits() { rollDates(); syncTaskPlan(false); persist(); }
        // Sincroniza las actividades con las tareas. preds (carga manual de un CSV con columna Predecessors) fija las predecesoras.
        // Los nodos hoja sin tareas tienen una actividad propia (NODO-A) que se crea una sola vez (si se borra, no vuelve).
        function syncTaskPlan(update, preds) {
            const d = cur(); if (!d) return;
            const seeded = d.seeded = d.seeded || {}, nodes = treeRoots.flatMap(allNodes), byTk = new Map();
            // Hasta la 2.0.48 la fecha propia era «no antes de»: la fecha calculada (fp) no se toma como un cambio hecho a mano
            if (!d.asap) { Object.values(nodePlans()).flat().forEach(i => { if (i && i.type !== 'ms' && (i.pred || []).length) delete i.fp; }); d.asap = 1; }
            ensureTaskIds();
            const tasks = new Map(); nodes.forEach(n => n.tasks.forEach(t => tasks.set(t.id, n)));
            // datos anteriores: actividades NODO-T<n> de una tarea pasan a ser su actividad (mismo ID); las de tareas que ya no existen se quitan
            const others = {};
            nodes.forEach(n => { others[n.id] = (nodePlans()[n.id] || []).filter(i => {
                if (i.type !== 'ms' && !i.tk && tasks.get(i.id) === n) i.tk = true;
                if (!i.tk) return true;
                if (tasks.has(i.id)) byTk.set(i.id, i);
                return false;
            }); });
            const sueltas = new Set(Object.values(others).flat().map(i => i.id));   // una NODO-A movida a otro nodo no se vuelve a crear en el suyo
            nodes.forEach(n => {
                const arr = nodePlans()[n.id] = [];
                n.tasks.forEach(t => {
                    const it = byTk.get(t.id) || { id: t.id, pred: [], res: [], alloc: {} };
                    taskToItem(n, t, it); arr.push(it);
                    if (update && preds) it.pred = (preds[t.id] || []).filter(p => p.id !== t.id).map(p => { const o = (it.pred || []).find(x => x.id === p.id && tipoDep(x) === tipoDep(p)), q = { id: p.id, lag: p.lag }; if (p.tipo) q.tipo = p.tipo; if (o && o.de) q.de = o.de; if (o && o.a) q.a = o.a; return q; });   // los enlaces a tramos no van en el CSV: se conservan si la dependencia sigue igual
                });
                arr.push(...others[n.id]);
                if (!n.tasks.length && !n.children.length) {
                    const id = n.id + '-A';
                    if (!sueltas.has(id) && !arr.some(i => i.type === 'task' && !i.tk) && (update || !seeded[id])) arr.push(...planFromNode(n.id, false));   // borrada, solo vuelve con una carga manual de la PBS   // una actividad suelta del nodo ya hace de su actividad automática (p. ej. tras cambiar su código)
                    seeded[id] = 1;
                }
            });
            sincronizarHitos(nodes);
            const live = new Set(planItems().map(i => i.id));
            planItems().forEach(i => {
                const n0 = (i.pred || []).length; i.pred = (i.pred || []).filter(p => live.has(p.id) && p.id !== i.id);
                if (i.type === 'ms') { if (n0 > 1 && i.pred.length === 1 && fechaOk(i.start)) i.libre = true; else if (i.pred.length !== 1) delete i.libre; }   // al borrarse una de sus predecesoras, el hito conserva su fecha propia
                if (i.mk && !i.pred.length && !fechaOk(i.start)) { const x = msOf(i); if (x && fechaOk(x.m.date)) i.start = x.m.date; }   // se borró la actividad de su ancla: conserva su fecha
            });
            if (update && preds) huecosDeFichero(nodes.flatMap(n => n.tasks.map(t => t.id)));
            fechasPorPredecesoras();
            if (tramosCambian) { tramosCambian = false; rollDates(); }
            // Una tarea sin fecha (y sin predecesoras) empieza con su nodo: con el inicio del nodo ya recalculado, en el mismo guardado
            planItems().forEach(i => { if (!i.tk || (i.pred || []).length) return; const x = taskOf(i); if (x && toDay(x.t.s) === null) i.start = inicioHeredado(x.n) || ''; });
        }
        // Actividades recién importadas: mandan las fechas del fichero. Si una empieza más tarde de lo que permiten sus predecesoras,
        // el hueco pasa a desfase, una sola vez (si empieza antes, la empujan); la fecha calculada anterior (fp) no cuenta como un cambio a mano.
        function huecosDeFichero(ids) {
            const set = new Set(ids), items = planItems().filter(i => i.type !== 'ms' && set.has(i.id) && !((+i.pr || 0) > 0));   // con avance, su inicio es el real: no hay hueco que pasar a desfase
            items.forEach(i => { delete i.fp; });
            const sel = items.filter(i => (i.pred || []).length && toDay(i.start) !== null); if (!sel.length) return;
            const sch = schedule(gplan(), { fijas: new Set(sel.map(i => i.id)) });
            sel.forEach(i => { const r = sch.res[i.id], gap = r && r.bound !== null ? r.es - r.bound : 0; if (gap > 0) i.pred.forEach(p => { p.lag = (+p.lag || 0) + gap; }); });   // antes de lo permitido: se empuja, como en Project
        }
        // Las fechas que dan las predecesoras (las del Gantt) pasan a la PBS: a las tareas (y con ellas a sus nodos), a los hitos
        // con predecesoras y a los nodos sin tareas cuya actividad se empuja. Cada actividad guarda su fecha propia (it.start).
        function fechasPorPredecesoras() {
            const items = planItems(), conPred = i => (i.pred || []).length > 0;
            // Nodos hoja sin tareas: sus fechas y las de su actividad van a la par. Con una sola actividad, si las fechas del nodo ya no
            // son las que ella le escribió (fn), se cambiaron en la PBS y la actividad las toma (sin fn, la primera vez, mandan las del
            // nodo salvo que la actividad tenga predecesoras).
            const hojas = Object.values(globalNodes).filter(n => !n.tasks.length && !n.children.length).map(n => ({ n, own: (nodePlans()[n.id] || []).filter(i => i.type !== 'ms') })).filter(x => x.own.length);
            hojas.forEach(({ n, own }) => {
                const it = own[0], s = toDay(n.start), e = toDay(n.due);
                if (own.length !== 1 || s === null || (it.fn ? n.start === it.fn.s && n.due === it.fn.e : conPred(it))) return;
                if (n.start !== it.start || (e !== null && e >= s && countWork(s, e) !== +it.dur && !tramosDe(it))) { it.start = n.start; if (e !== null && e >= s && !tramosDe(it)) it.dur = Math.max(1, countWork(s, e)); }
            });
            const esPred = new Set(items.flatMap(i => (i.pred || []).map(p => p.id)));
            const sinFecha = i => i.tk ? !(taskOf(i) || { t: {} }).t.s : i.type !== 'ms' && toDay(i.start) === null;
            if (!items.some(i => conPred(i) || i.fp) && !hojas.length) return;
            // Una actividad con predecesoras movida a mano (su fecha ya no es la calculada): el hueco pasa a desfase de sus predecesoras
            items.forEach(i => {
                if (i.type === 'ms' || (+i.pr || 0) > 0 || !conPred(i) || !i.fp || !i.start || i.start === i.fp.s) return;   // con avance, su inicio es el real
                let a = toDay(i.fp.s), b = toDay(i.start); if (a === null || b === null) return;
                while (!isWork(b)) b++;   // en sábado o festivo empieza el siguiente día hábil
                const dw = b > a ? countWork(a + 1, b) : -countWork(b + 1, a);
                if (dw) i.pred.forEach(p => { p.lag = (+p.lag || 0) + dw; });
            });
            const sch = schedule(gplan()); let cambio = false;
            // Una predecesora sin fecha (hereda la de su nodo, que sale de sus tareas) toma en la PBS la calculada: si no, cada
            // guardado la volvería a mover detrás de su sucesora
            items.forEach(i => {
                const r = sch.res[i.id]; if (!r || r.s === undefined || !(conPred(i) || i.fp || (esPred.has(i.id) && sinFecha(i)))) return;
                if (i.tk) {
                    const x = taskOf(i); if (!x) return;
                    const s = fromDay(r.s), e = fromDay(r.e - 1);
                    if (x.t.s !== s || x.t.e !== e) { x.t.s = s; x.t.e = e; cambio = true; }
                    if (conPred(i)) { i.fp = { s, e }; i.start = s; } else delete i.fp;
                } else if (i.type !== 'ms') {
                    if (conPred(i)) { i.start = fromDay(r.s); i.fp = { s: i.start, e: fromDay(r.e - 1) }; } else { if (sinFecha(i)) i.start = fromDay(r.s); delete i.fp; }
                } else if (i.mk) {
                    const x = msOf(i); if (!x) return;
                    const d = conPred(i) ? fromDay(r.s) : (fechaOk(i.start) ? i.start : x.m.date);
                    if (x.m.date !== d) x.m.date = d;
                    i.msDate = d; if (conPred(i)) i.fp = d; else delete i.fp;
                }
            });
            // nodo hoja sin tareas: sus fechas son las de sus actividades si alguna tiene predecesoras
            hojas.forEach(({ n, own }) => {
                own = own.filter(i => sch.res[i.id] && sch.res[i.id].s !== undefined);
                if (!own.some(i => conPred(i) || toDay(i.start) !== null)) return;   // sin fecha propia irían a hoy: el nodo no se toca
                const a = fromDay(Math.min(...own.map(i => sch.res[i.id].s))), b = fromDay(Math.max(...own.map(i => sch.res[i.id].e - 1)));
                if (n.start !== a || n.due !== b) { n.start = a; n.due = b; cambio = true; }
                if (own.length === 1) own[0].fn = { s: a, e: b };
            });
            if (cambio) rollDates();
        }
        // ---------- Hito del nodo = hito de la planificación (2.0.19) ----------
        // Cada hito de la PBS (n.milestones) tiene un ID estable (m.id) y un solo hito en la planificación con el mismo ID (marca mk).
        // Nombre y fecha viven en la PBS; el ancla y las predecesoras, en la planificación. Un hito anclado escribe en la PBS su fecha
        // calculada; si esa fecha se cambia en la PBS, se desancla. El CSV de la PBS no lleva el ID: al recargar, el hito se reconoce
        // por su nombre dentro del nodo. Los hitos que solo estaban en la planificación (versiones anteriores) pasan a la PBS.
        const msOf = i => { const n = i && globalNodes[i.nodeId], k = n ? n.milestones.findIndex(m => m.id === i.id) : -1; return k >= 0 ? { n, m: n.milestones[k], k } : null; };
        const fechaOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && toDay(d) !== null;
        function sincronizarHitos(nodes) {
            const plans = nodePlans(), usados = new Set(Object.keys(globalNodes)), suyos = new Set();
            nodes.forEach(n => { n.tasks.forEach(t => usados.add(t.id)); (plans[n.id] || []).forEach(i => usados.add(i.id)); });
            nodes.forEach(n => n.milestones.forEach(m => { if (m.id && (suyos.has(m.id) || n.tasks.some(t => t.id === m.id))) m.id = ''; if (m.id) suyos.add(m.id); }));
            nodes.forEach(n => n.milestones.forEach(m => {   // sin ID (CSV recargado): el hito de la planificación del nodo con ese nombre
                if (m.id) return;
                const it = (plans[n.id] || []).find(i => i.type === 'ms' && !suyos.has(i.id) && cleanText(i.name) === cleanText(m.title));
                if (it) { m.id = it.id; suyos.add(it.id); }
            }));
            nodes.forEach(n => n.milestones.forEach(m => { if (m.id) return; let k = 1; while (usados.has('H' + k) || suyos.has('H' + k)) k++; m.id = 'H' + k; suyos.add(m.id); usados.add(m.id); }));
            nodes.forEach(n => {
                const arr = plans[n.id] = (plans[n.id] || []).filter(i => {
                    if (i.type !== 'ms') return true;
                    if (n.milestones.some(m => m.id === i.id)) return true;
                    if (i.mk) return false;   // se borró en la PBS
                    n.milestones.push({ id: i.id, title: cleanText(i.name) || i.id, date: fechaOk(i.start) ? i.start : '' }); return true;
                });
                n.milestones.forEach(m => {
                    let it = arr.find(i => i.id === m.id);
                    if (!it) { it = { id: m.id, type: 'ms', start: '', dur: 0, pred: [], res: [], pr: 0, w: 1 }; arr.push(it); }
                    it.mk = true; it.nodeId = n.id; it.name = cleanText(m.title) || it.name || m.id;
                    const a = ancla(it);
                    if (a && fechaOk(m.date) && it.msDate && m.date !== it.msDate) { it.pred = it.pred.filter(p => p !== a); it.start = m.date; }   // fecha cambiada en la PBS: se desancla
                    else if (!a && it.fp && m.date === it.fp) { /* fecha calculada por predecesoras: el hito conserva su fecha propia */ }
                    else { it.start = a ? '' : fechaOk(m.date) ? m.date : ''; delete it.fp; }
                    it.msDate = m.date || '';
                });
            });
        }
        // Lo editado en la planificación (Gantt, ficha del hito) vuelve al hito de la PBS
        function itemToMs(it) {
            const x = msOf(it); if (!x) return false;
            x.m.title = cleanText(it.name) || x.m.title;
            if (!ancla(it)) x.m.date = fechaOk(it.start) ? it.start : '';
            it.msDate = x.m.date;
            return true;
        }
        // Un hito sin fecha ni predecesoras no se dibuja (ni cuenta para las fechas del Gantt)
        const conFecha = i => i.type !== 'ms' || fechaOk(i.start) || (i.pred || []).length > 0;
        // Al reimportar lo exportado: un hito sin fecha ni predecesoras no viaja en el fichero, así que sus enlaces se conservan
        const predsOcultas = (antes, nuevas) => { const ya = new Set(nuevas.map(p => p.id)), all = planItems(); const r = nuevas.concat((antes || []).filter(p => { const q = all.find(x => x.id === p.id); return !ya.has(p.id) && q && !conFecha(q); })), k = p => { const j = (antes || []).findIndex(x => x.id === p.id); return j < 0 ? 1e9 : j; }; return r.sort((a, b) => k(a) - k(b)); };   // en el orden que tenían
        const autoPlan = () => { syncTaskPlan(false); dbSave(); };
        function migratePlans() {
            const d = cur(), root = treeRoots[0];
            if (!d.plans || !d.plans.length || !root) return;
            const used = new Set(planItems().map(i => i.id));
            d.plans.forEach(p => {
                if (!d.planStart && p.start) d.planStart = p.start;
                (p.items || []).forEach(i => {
                    let nid = i.nodeId && globalNodes[i.nodeId] ? i.nodeId : null;
                    if (!nid) { const m = String(i.id).match(/^(.+)-H\d+$/); if (m && globalNodes[m[1]]) nid = m[1]; }
                    while (used.has(i.id)) i.id += '_';
                    used.add(i.id);
                    i.nodeId = nid || root.id;
                    nodeItems(i.nodeId).push(i);
                });
            });
            d.plans = []; d.planId = null; dbSave();
        }
        // ----- Arrastrar barras de la planificación: mover y alargar/acortar desde los bordes
        let planDrag = null; window.__pdrag = false;
        const nextWork = d => { while (!isWork(d)) d++; return d; };
        function dragRange(d) {
            let ns = d.s, ne = d.e;
            if (d.mode === 'move') { ns = nextWork(d.s + d.delta); ne = ns + (d.e - d.s); }
            else if (d.mode === 'r') ne = Math.max(d.s + 1, d.e + d.delta);
            else { ns = Math.min(d.e - 1, d.s + d.delta); while (ns < d.e - 1 && !isWork(ns)) ns++; }
            return { ns, ne };
        }
        document.addEventListener('pointerdown', e => {
            const h = e.target.closest && e.target.closest('[data-drag]');
            if (!h || e.button) return;
            const bar = h.closest('[data-id]'), wrap = bar && bar.parentElement, w = wrap ? wrap.getBoundingClientRect().width : 0, tn = wrap ? +wrap.dataset.tn : 0;
            if (!w || !tn) return;
            planDrag = { id: bar.dataset.id, mode: h.dataset.drag, tramo: h.dataset.tramo || h.dataset.trb, el: h, x0: e.clientX, ppd: w / tn, tn, s: +bar.dataset.s, e: +bar.dataset.e, bar, l0: parseFloat(bar.style.left), moved: false, delta: 0 };
            e.preventDefault();
        });
        document.addEventListener('pointermove', e => {
            const d = planDrag; if (!d) return;
            const dx = e.clientX - d.x0;
            if (!d.moved && Math.abs(dx) < 4) return;
            d.moved = true; window.__pdrag = true;
            d.delta = Math.round(dx / d.ppd);
            if (d.mode === 'tramo') { d.el.style.transform = `translateX(${d.delta * d.ppd}px)`; d.el.style.zIndex = 5; return; }
            if (d.mode === 'tl' || d.mode === 'tr') {
                const b = d.el.parentElement, px = d.delta * d.ppd; if (!d.w0) d.w0 = b.getBoundingClientRect().width;
                if (d.mode === 'tl') { const m = Math.min(px, d.w0 - d.ppd); b.style.transform = `translateX(${m}px)`; b.style.width = (d.w0 - m) + 'px'; }
                else b.style.width = Math.max(d.ppd, d.w0 + px) + 'px';
                b.style.zIndex = 5; return;
            }
            const { ns, ne } = dragRange(d);
            d.bar.style.left = (d.l0 + (ns - d.s) / d.tn * 100) + '%'; d.bar.style.width = Math.max((ne - ns) / d.tn * 100, 0.6) + '%';
            let tip = document.getElementById('drag-tip');
            if (!tip) { tip = document.createElement('div'); tip.id = 'drag-tip'; tip.className = 'fixed z-[120] bg-slate-800 border border-cyan-500 text-slate-100 text-[11px] px-2 py-1 rounded pointer-events-none'; document.body.appendChild(tip); }
            tip.textContent = fromDay(ns) + ' → ' + fromDay(ne - 1) + ' · ' + Math.max(1, countWork(ns, ne - 1)) + ' d háb.';
            tip.style.left = Math.min(e.clientX + 12, innerWidth - 190) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
        });
        function endDrag() {
            const d = planDrag; planDrag = null;
            const tip = document.getElementById('drag-tip'); if (tip) tip.remove();
            if (!d || !d.moved) return;
            setTimeout(() => { window.__pdrag = false; }, 80);
            const it = planItems().find(x => x.id === d.id);
            if (!it || !d.delta) { refreshPlanView(); return; }
            if (d.mode === 'tramo') {
                const sch = schedule(gplan()), t = ((sch.res[it.id] || {}).tramos || []).find(x => x.id === d.tramo);
                if (!t || !moverTramo(it.id, t.id, idxDia(sch.days, nextWork(t.s + d.delta)) - t.es)) refreshPlanView();
                return;
            }
            if (d.mode === 'tl' || d.mode === 'tr') {
                const sch = schedule(gplan()), t = ((sch.res[it.id] || {}).tramos || []).find(x => x.id === d.tramo);
                let dw = 0;
                if (t && d.mode === 'tl') dw = idxDia(sch.days, t.s + d.delta) - t.es;
                else if (t) { const u = t.e - 1 + d.delta; let k = idxDia(sch.days, u); if (sch.days[k] > u) k--; dw = k + 1 - t.ef; }
                if (!t || !redimTramo(it.id, t.id, d.mode, dw)) refreshPlanView();
                return;
            }
            const { ns, ne } = dragRange(d);
            if (!isFinite(ns) || !isFinite(ne)) { refreshPlanView(); return; }
            if (d.mode === 'move') it.start = fromDay(ns);
            else if (d.mode === 'r') { it.dur = Math.max(1, countWork(d.s, ne - 1)); if (!it.start) it.start = fromDay(d.s); }
            else { it.start = fromDay(ns); it.dur = Math.max(1, countWork(ns, d.e - 1)); }
            if (it.tk && itemToTask(it)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); }
            refreshPlanView();
        }
        document.addEventListener('pointerup', endDrag);
        // Mover un tramo dw días hábiles: cambian su hueco con el anterior y con el siguiente; los demás tramos no se mueven
        // (mover el primero cambia el inicio de la tarea). Si se solapa o se toca con otro, se fusionan en uno que conserva el
        // nombre del primero; las dependencias del absorbido pasan al fusionado. Si queda uno solo, la tarea vuelve a ser continua.
        // Intervalos de los tramos en días hábiles desde el inicio de la tarea: [{ id, nombre, o, a, b }]
        function intervalosTramos(trs) { let p = 0; return trs.map((t, o) => { p += o ? t.hueco : 0; const x = { id: t.id, nombre: t.nombre, o, a: p, b: p + t.dur }; p = x.b; return x; }); }
        function moverTramo(id, tramoId, dw) {
            const it = planItems().find(x => x.id === id), trs = tramosDe(it); if (!trs || !dw) return false;
            const k = trs.findIndex(t => t.id === tramoId); if (k < 0) return false;
            const iv = intervalosTramos(trs);
            const t = iv[k], len = t.b - t.a, lo = k ? iv[k - 1].a - len + 1 : -Infinity, hi = k < iv.length - 1 ? iv[k + 1].b - 1 : Infinity;
            t.a = Math.min(hi, Math.max(lo, t.a + dw)); t.b = t.a + len;
            return rehacerTramos(it, iv);
        }
        // Alargar o acortar un tramo dw días hábiles tirando de su borde izquierdo ('tl') o derecho ('tr'). Los demás tramos no se
        // mueven: cambia el hueco con el vecino (el borde izquierdo del primero cambia el inicio de la tarea). Mínimo 1 día; si toca
        // a otro tramo, se fusionan como al moverlo.
        function redimTramo(id, tramoId, lado, dw) {
            const it = planItems().find(x => x.id === id), trs = tramosDe(it); if (!trs || !dw) return false;
            const k = trs.findIndex(t => t.id === tramoId); if (k < 0) return false;
            const iv = intervalosTramos(trs), t = iv[k];
            if (lado === 'tl') t.a = Math.min(t.b - 1, t.a + dw); else t.b = Math.max(t.a + 1, t.b + dw);
            return rehacerTramos(it, iv);
        }
        // Rehace los tramos de la tarea a partir de sus intervalos: fusiona los que se tocan o solapan (nombre del primero; las
        // dependencias del absorbido pasan al fusionado) y, si el primero ya no empieza en 0, mueve el inicio de la tarea.
        function rehacerTramos(it, iv) {
            const id = it.id, grupos = [];
            iv.slice().sort((x, y) => x.a - y.a || x.o - y.o).forEach(x => { const g = grupos[grupos.length - 1]; if (g && x.a <= g.b) { g.b = Math.max(g.b, x.b); g.m.push(x); } else grupos.push({ a: x.a, b: x.b, m: [x] }); });
            const fus = {}, nuevos = grupos.map((g, j) => { const r = g.m.reduce((u, x) => x.o < u.o ? x : u); g.m.forEach(x => { if (x !== r) fus[x.id] = r.id; }); return { id: r.id, nombre: r.nombre, dur: g.b - g.a, hueco: j ? g.a - grupos[j - 1].b : 0 }; });
            if (grupos[0].a) { const sch = schedule(gplan()), r = sch.res[id], d = r && sch.days[r.es + grupos[0].a]; if (r && d === undefined) return false; if (d !== undefined) it.start = fromDay(d); }
            const uno = nuevos.length < 2, cambia = v => uno ? '' : fus[v] || v;
            planItems().forEach(x => (x.pred || []).forEach(q => { if (q.id === id && q.de) { q.de = cambia(q.de); if (!q.de) delete q.de; } }));
            (it.pred || []).forEach(q => { if (q.a) { q.a = cambia(q.a); if (!q.a) delete q.a; } });
            aplicarTramos(it, nuevos);
            if (it.tk && itemToTask(it)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); }
            refreshPlanView();
            if (Object.keys(fus).length) toast(uno ? `«${it.name}»: los tramos se han unido; la tarea vuelve a ser continua.` : `«${it.name}»: tramos fusionados en «${nuevos.find(x => Object.values(fus).includes(x.id)).nombre}».`);
            return true;
        }
        document.addEventListener('pointercancel', () => { if (planDrag) { planDrag.moved = true; planDrag.delta = 0; endDrag(); } });
        // ----- Líneas base (2.0.18): fotos de las fechas calculadas, compartidas en la PBS (cur().lineasBase). La que se compara
        // (cur().lineaBaseActiva) es de cada equipo. Guardar y borrar: quien puede publicar la PBS (fuera de Vértice, siempre).
        const puedeLineaBase = () => { try { return !(typeof VX !== 'undefined' && VX.R) || vxCanPublish(); } catch (e) { return true; } };
        const lineaBaseActiva = () => (cur().lineasBase || []).find(l => l.id === cur().lineaBaseActiva) || null;
        function quienSoy() { try { const m = vxMe(); if (m && m.nombre) return m.nombre; if (VX.ident && (VX.ident.nombre || VX.ident.cuenta)) return VX.ident.nombre || VX.ident.cuenta; } catch (e) { } return 'este equipo'; }
        function guardarLineaBase(nombre) {
            if (!puedeLineaBase()) { toast('Solo quien puede publicar la PBS guarda líneas base.'); return null; }
            const p = gplan(), sch = schedule(p), items = {};
            p.items.forEach(i => {
                const r = sch.res[i.id]; if (!r) return;
                const e = { s: fromDay(r.s), e: fromDay(i.type === 'ms' ? r.s : r.e - 1) };
                if (r.tramos) e.tramos = r.tramos.map(t => [fromDay(t.s), fromDay(t.e - 1)]);
                items[i.id] = e;
            });
            const lista = cur().lineasBase = cur().lineasBase || [];
            let id = 'lb-' + Date.now().toString(36); while (lista.some(l => l.id === id)) id += 'x';
            lista.push({ id, nombre: cleanText(nombre || '') || 'Línea base ' + (lista.length + 1), fecha: fromDay(todayDay()), por: quienSoy(), items });
            dbSave(); if (planMode) refreshPlanView();
            return id;
        }
        function elegirLineaBase(id) {
            if (id && (cur().lineasBase || []).some(l => l.id === id)) cur().lineaBaseActiva = id; else delete cur().lineaBaseActiva;
            dbSave(); if (planMode) refreshPlanView();
        }
        function borrarLineaBase(id) {
            if (!puedeLineaBase()) { toast('Solo quien puede publicar la PBS borra líneas base.'); return; }
            cur().lineasBase = (cur().lineasBase || []).filter(l => l.id !== id);
            if (cur().lineaBaseActiva === id) delete cur().lineaBaseActiva;
            dbSave(); if (planMode) refreshPlanView();
        }
        // Retraso del fin respecto a la línea base activa, en días hábiles (negativo = adelanto); 'nueva' si no estaba
        function desvioDe(itemId, sch = schedule(gplan())) {
            const lb = lineaBaseActiva(), e = lb && lb.items[itemId], r = sch.res[itemId], it = planItems().find(x => x.id === itemId);
            if (!lb || !r || !it) return null;
            if (!e || toDay(e.e) === null) return 'nueva';
            const a = it.type === 'ms' ? r.s : r.e - 1, b = toDay(e.e);
            return a >= b ? countWork(b + 1, a) : -countWork(a + 1, b);
        }
        // ----- Crear dependencias arrastrando (modo edición): de un asa (inicio/fin de una barra) al inicio o el fin de otra
        // actividad. El tipo sale de los extremos: fin→inicio FI, inicio→inicio II, fin→fin FF, inicio→fin IF. Si ya hay una
        // dependencia entre las dos, cambia de tipo (conserva el desfase).
        // Con tramos, la dependencia puede salir de un tramo (de) o llegar a uno (a); el inicio del primero y el fin del último son
        // los de la tarea entera.
        const tramoEnlace = (item, tr, ext) => { const trs = tramosDe(item), k = trs && tr ? trs.findIndex(t => t.id === tr) : -1; return k < 0 || (k === 0 && ext === 'inicio') || (k === trs.length - 1 && ext === 'fin') ? '' : tr; };
        function crearDependencia(desdeId, extremoDesde, haciaId, extremoHacia, deTramo, aTramo) {
            const all = planItems(), q = all.find(x => x.id === desdeId), it = all.find(x => x.id === haciaId);
            if (!q || !it || q === it) return { ok: false, error: 'actividad' };
            const tipo = (extremoDesde === 'inicio' ? 'I' : 'F') + (extremoHacia === 'fin' ? 'F' : 'I'), old = (it.pred || []).find(p => p.id === desdeId);
            const de = tramoEnlace(q, deTramo, extremoDesde), a = tramoEnlace(it, aTramo, extremoHacia);
            if (old && tipoDep(old) === tipo && (old.de || '') === de && (old.a || '') === a) return { ok: false, error: 'existe' };
            const p = Object.assign({}, old || { id: desdeId, lag: 0 }); if (tipo === 'FI') delete p.tipo; else p.tipo = tipo;
            if (de) p.de = de; else delete p.de;
            if (a) p.a = a; else delete p.a;
            const nuevo = Object.assign({}, it, { pred: old ? it.pred.map(x => x === old ? p : x) : [...(it.pred || []), p] });
            if (schedule({ start: cur().planStart || '', items: all.map(x => x === it ? nuevo : x) }).cyc) { toast('No se crea: crearía una dependencia circular.'); return { ok: false, error: 'circular' }; }
            it.pred = nuevo.pred;
            if ((it.tk && itemToTask(it)) || (it.mk && itemToMs(it))) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); }   // un hito pasa a la PBS en el acto (y si queda anclado, sigue a su tarea)
            refreshPlanView();
            const nt = (x, id) => id ? ` (${(tramosDe(x).find(t => t.id === id) || {}).nombre})` : '';
            toast(`Dependencia ${tipo}: «${q.name}»${nt(q, de)} → «${it.name}»${nt(it, a)}`);
            return { ok: true };
        }
        // Destino bajo el puntero: un asa, una barra o hito (mitad izquierda = inicio) o la fila de una actividad
        function destinoDep(x, y) {
            const el = document.elementFromPoint(x, y); if (!el) return null;
            const asa = el.closest('[data-asa]'); if (asa) return { id: asa.dataset.id, extremo: asa.dataset.asa, tramo: asa.dataset.tr || '' };
            const fila = el.closest('[data-fila^="a:"]'), bar = el.closest('[data-id]') || (fila && fila.querySelector('[data-drag="move"]'));
            if (!bar || !bar.dataset.id) return null;
            const tr = el.closest('[data-tramo]'), rc = (tr || bar).getBoundingClientRect();
            return { id: bar.dataset.id, extremo: bar.dataset.msdrag || x < rc.left + rc.width / 2 ? 'inicio' : 'fin', tramo: tr ? tr.dataset.tramo : '' };
        }
        let depDrag = null;
        document.addEventListener('pointerdown', e => {
            const h = e.target.closest && e.target.closest('[data-asa]'); if (!h || e.button) return;
            const rc = h.getBoundingClientRect();
            depDrag = { id: h.dataset.id, extremo: h.dataset.asa, tramo: h.dataset.tr || '', x0: rc.left + rc.width / 2, y0: rc.top + rc.height / 2, moved: false };
            e.preventDefault(); e.stopPropagation();
        }, true);
        document.addEventListener('pointermove', e => {
            const d = depDrag; if (!d) return;
            if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
            d.moved = true; window.__pdrag = true;
            let svg = document.getElementById('dep-tmp');
            if (!svg) { document.body.insertAdjacentHTML('beforeend', '<svg id="dep-tmp" class="fixed inset-0 pointer-events-none z-[110]" width="100%" height="100%"><line stroke-width="1.5" stroke-dasharray="4 3" style="stroke:rgb(var(--c-cyan-400))"/></svg>'); svg = document.getElementById('dep-tmp'); }
            const ln = svg.firstChild; ln.setAttribute('x1', d.x0); ln.setAttribute('y1', d.y0); ln.setAttribute('x2', e.clientX); ln.setAttribute('y2', e.clientY);
            const t = destinoDep(e.clientX, e.clientY), a = t && t.id !== d.id && planItems().find(x => x.id === t.id);
            let tip = document.getElementById('drag-tip');
            if (!tip) { tip = document.createElement('div'); tip.id = 'drag-tip'; tip.className = 'fixed z-[120] bg-slate-800 border border-cyan-500 text-slate-100 text-[11px] px-2 py-1 rounded pointer-events-none'; document.body.appendChild(tip); }
            tip.textContent = a ? `${(d.extremo === 'inicio' ? 'I' : 'F') + (t.extremo === 'fin' ? 'F' : 'I')} → ${t.extremo} de «${a.name}»` : 'Suelta sobre el inicio o el fin de otra actividad';
            tip.style.left = Math.min(e.clientX + 12, innerWidth - 260) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
        });
        document.addEventListener('pointerup', e => {
            const d = depDrag; if (!d) return; depDrag = null;
            ['dep-tmp', 'drag-tip'].forEach(id => { const x = document.getElementById(id); if (x) x.remove(); });
            if (!d.moved) return;
            setTimeout(() => { window.__pdrag = false; }, 80);
            const t = destinoDep(e.clientX, e.clientY);
            if (t && t.id !== d.id) crearDependencia(d.id, d.extremo, t.id, t.extremo, d.tramo, t.tramo);
        }, true);
        document.addEventListener('pointercancel', () => { if (depDrag) { depDrag = null; ['dep-tmp', 'drag-tip'].forEach(id => { const x = document.getElementById(id); if (x) x.remove(); }); window.__pdrag = false; } });
        // ----- Arrastrar hitos (modo edición; el rombo está en la fila de su nodo). En horizontal cambian de fecha (día hábil).
        // En vertical se sueltan en otra fila: sobre otro nodo, el hito pasa a ese nodo; sobre una actividad, sigue en su nodo y
        // queda ANCLADO a su fin (predecesora fin-inicio) si se suelta a partir del fin; antes, con fecha fija. Un hito anclado que se mueve en horizontal conserva el ancla con un desfase en días
        // hábiles; si se lleva antes del fin de la actividad, se desancla (con aviso). «Desanclar» en la ficha del hito.
        // Ancla de un hito: una sola predecesora, a la tarea entera, al fin (FI) o al inicio (II), con desfase de cualquier signo
        const ancla = i => { const p = i && i.type === 'ms' && !i.libre && (i.pred || []).length === 1 ? i.pred[0] : null; return p && !p.de && ['FI', 'II'].includes(tipoDep(p)) ? p : null; };
        // Predecesoras en pequeño: «← Fabricación +10, Diseño II» (el tipo si no es FI y el desfase en días hábiles si lo hay)
        function predsTxt(i, by) {
            const ps = (i && i.pred) || []; if (!ps.length) return '';
            if (!by) { by = {}; planItems().forEach(x => { by[x.id] = x; }); }
            return '← ' + ps.map(p => { const q = by[p.id], t = tipoDep(p), l = +p.lag || 0;
                return (q ? cleanText(q.name) || q.id : p.id) + (t !== 'FI' ? ' ' + t : '') + (l ? (l > 0 ? ' +' : ' −') + Math.abs(l) : ''); }).join(', ');
        }
        const predsTitulo = (i, by) => { const t = predsTxt(i, by); return t ? 'Predecesoras: ' + (i.pred || []).map(p => p.id).join(', ') + ' (FI fin-inicio, II inicio-inicio, FF fin-fin, IF inicio-fin; desfase en días hábiles)' : ''; };
        const extremoAncla = a => tipoDep(a) === 'II' ? 'inicio' : 'fin';
        const anclaTxt = i => { const a = ancla(i), q = a && planItems().find(x => x.id === a.id); return q ? `${extremoAncla(a)} de «${q.name}»${+a.lag ? ` ${a.lag > 0 ? '+' : '−'} ${Math.abs(a.lag)} d háb.` : ''}` : ''; };
        const idxDia = (days, d) => { let lo = 0, hi = days.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (days[m] >= d) hi = m; else lo = m + 1; } return lo; };
        // Soltar un hito sobre una actividad: queda donde se suelta. Después del fin (o a ±2 días hábiles, imán) se ancla
        // al fin con el desfase correspondiente; antes del fin solo pasa a esa fila con fecha fija.
        function soltarEnActividad(act, dia) {
            const sch = schedule(gplan()), q = sch.res[act.id]; if (!q) return { pred: [], start: fromDay(dia), lag: null };
            let lag = idxDia(sch.days, dia) - (q.ef - 1); if (Math.abs(lag) <= 2) lag = 0;
            return lag < 0 ? { pred: [], start: fromDay(dia), lag: null } : { pred: [{ id: act.id, lag }], start: '', lag };
        }
        let msDrag = null;
        document.addEventListener('pointerdown', e => {
            const h = e.target.closest && e.target.closest('[data-msdrag]'); if (!h || e.button) return;
            const wrap = h.parentElement, w = wrap.getBoundingClientRect().width, tn = +wrap.dataset.tn; if (!w || !tn) return;
            msDrag = { h, kind: h.dataset.msdrag, id: h.dataset.id, nodo: h.dataset.nodo, k: +h.dataset.k, d: +h.dataset.d, x0: e.clientX, y0: e.clientY, ppd: w / tn, l0: h.style.left, fila0: h.closest('[data-fila]'), destino: null, delta: 0, moved: false };
            e.preventDefault(); e.stopPropagation();
        }, true);
        document.addEventListener('pointermove', e => {
            const d = msDrag; if (!d) return;
            const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
            if (!d.moved && Math.hypot(dx, dy) < 4) return;
            d.moved = true; window.__pdrag = true;
            d.delta = Math.round(dx / d.ppd);
            d.h.style.transform = `translate(${dx}px,${dy}px) rotate(45deg)`; d.h.style.zIndex = 30; d.h.style.pointerEvents = 'none';
            document.querySelectorAll('[data-fila].ring-1').forEach(x => x.classList.remove('ring-1', 'ring-cyan-400'));
            const f = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-fila]');
            d.destino = f && f !== d.fila0 ? f.dataset.fila : null;
            if (d.destino) f.classList.add('ring-1', 'ring-cyan-400');
            const nd = nextWork(d.d + d.delta), dest = d.destino ? (d.destino[0] === 'n' ? 'a ' + (globalNodes[d.destino.slice(2)] || {}).name : (() => { const a = planItems().find(x => x.id === d.destino.slice(2)); if (!a) return ''; const r = soltarEnActividad(a, nd); return r.lag === null ? `${fromDay(nd)} · fecha fija (antes del fin de ${a.name})` : `anclar al fin de ${a.name}${r.lag ? ` +${r.lag} d` : ''}`; })()) : '';
            let tip = document.getElementById('drag-tip');
            if (!tip) { tip = document.createElement('div'); tip.id = 'drag-tip'; tip.className = 'fixed z-[120] bg-slate-800 border border-cyan-500 text-slate-100 text-[11px] px-2 py-1 rounded pointer-events-none'; document.body.appendChild(tip); }
            tip.textContent = dest ? dest : fromDay(nd) + (d.kind === 'plan' && ancla(planItems().find(x => x.id === d.id)) ? ' · anclado' : '');
            tip.style.left = Math.min(e.clientX + 12, innerWidth - 220) + 'px'; tip.style.top = (e.clientY + 14) + 'px';
        });
        document.addEventListener('pointerup', () => {
            const d = msDrag; msDrag = null; if (!d) return;
            document.getElementById('drag-tip')?.remove(); document.querySelectorAll('[data-fila].ring-1').forEach(x => x.classList.remove('ring-1', 'ring-cyan-400'));
            if (!d.moved) return;
            setTimeout(() => { window.__pdrag = false; }, 80);
            moverHito(d);
        });
        function moverHito(d) {
            const dia = nextWork(d.d + d.delta), destino = d.destino, plans = nodePlans();
            const it = planItems().find(x => x.id === d.id); if (!it) return refreshPlanView();
            if (destino && destino[0] === 'n') {   // a otro nodo, con fecha fija (también en la PBS)
                const t = destino.slice(2), n1 = globalNodes[t];
                if (t !== it.nodeId && n1) {
                    const x = msOf(it), l = plans[it.nodeId] || [], k = l.indexOf(it); if (k >= 0) l.splice(k, 1);
                    if (x) { x.n.milestones.splice(x.k, 1); n1.milestones.push(x.m); }
                    (plans[t] = plans[t] || []).push(it); it.nodeId = t; it.pred = []; it.start = fromDay(dia);
                    toast(`Hito «${it.name}» movido a ${n1.name}.`);
                }
            } else if (destino && destino[0] === 'a') {   // sobre una actividad: anclado a su fin a partir del fin; antes, fecha fija. Sigue en su nodo
                const act = planItems().find(x => x.id === destino.slice(2)); if (!act || act === it || act.type === 'ms') return refreshPlanView();
                const r = soltarEnActividad(act, dia);
                if (r.pred.length && schedule({ start: cur().planStart || '', items: planItems().map(x => x === it ? Object.assign({}, it, { pred: r.pred, libre: false }) : x) }).cyc) { toast(`No se ancla: «${act.name}» depende de «${it.name}» (sería una dependencia circular).`); return refreshPlanView(); }
                it.pred = r.pred; it.start = r.start; delete it.libre;
                toast(r.lag === null ? `Hito «${it.name}» con fecha fija el ${fromDay(dia)} (para anclarlo al fin de «${act.name}», suéltalo en el fin de la barra o después).` : `Hito «${it.name}» anclado al fin de «${act.name}»${r.lag ? ` con ${r.lag} día(s) de desfase` : ''}.`);
            } else if (d.delta) {
                const a = ancla(it), sch = schedule(gplan()), q = a && sch.res[a.id];
                if (q) {
                    const ini = extremoAncla(a) === 'inicio', lag = idxDia(sch.days, dia) - (ini ? q.es : q.ef - 1);
                    if (lag < 0) { it.pred = []; it.start = fromDay(dia); toast(`Hito «${it.name}» desanclado: queda antes del ${ini ? 'inicio' : 'fin'} de la actividad.`); }
                    else { a.lag = lag; it.start = ''; }
                } else {
                    it.start = fromDay(dia);
                    const r = (it.pred || []).length && schedule(gplan()).res[it.id];
                    if (r && r.s > dia) toast(`«${it.name}» no puede ir antes del ${fromDay(r.s)}: lo retienen sus predecesoras.`);
                }
            }
            guardarHito(it);
        }
        // Guarda un hito editado en la planificación: su nombre y fecha pasan a la PBS (con sus fechas y el CSV)
        function guardarHito(it) { if (itemToMs(it)) commitTaskEdits(); else dbSave(); refreshPlanView(); }
        // Reordenar actividades arrastrando su asa (⠿) en el Gantt: sobre una actividad se coloca delante o detrás (mitad
        // superior o inferior de la fila); sobre un nodo, al final de sus actividades. Las predecesoras se conservan
        // (valen entre cualquier nodo). Las tareas de la PBS se reordenan con ella.
        // Ordenar nodos con su asa (⠿): solo entre hermanos (mismo padre), delante o detrás según la mitad de la fila.
        // Tab / Mayús+Tab sobre un asa (o los botones ⇥ ⇤ de la fila) sangran o quitan la sangría.
        const botonesSangria = fila => `<span class="ml-auto pl-1 pr-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 text-slate-400"><span data-sangrar="menos" onclick="event.stopPropagation();quitarSangria('${esc(fila)}')" class="cursor-pointer hover:text-cyan-300 px-0.5" title="Quitar sangría (sube un nivel) · Mayús+Tab">⇤</span><span data-sangrar="mas" onclick="event.stopPropagation();sangrar('${esc(fila)}')" class="cursor-pointer hover:text-cyan-300 px-0.5" title="Sangrar (${fila[0] === 'a' ? 'la actividad de encima pasa a ser un nodo y esta cuelga de él' : 'cuelga del nodo de encima'}) · Tab">⇥</span></span>`;
        document.addEventListener('keydown', e => {
            if (e.key !== 'Tab' || !editMode) return;
            const h = e.target.closest && e.target.closest('[data-actdrag],[data-nodedrag]'); if (!h) return;
            const fila = h.closest('[data-fila]').dataset.fila;
            if (fila[0] === 'a' && planItems().find(x => x.id === fila.slice(2))?.type === 'ms') return;
            e.preventDefault();
            if (e.shiftKey ? quitarSangria(fila) : sangrar(fila)) {
                const sel = fila[0] === 'a' ? `[data-actdrag="${CSS.escape(fila.slice(2))}"]` : `[data-nodedrag="${CSS.escape(fila.slice(2))}"]`;
                setTimeout(() => document.querySelector(sel)?.focus(), 0);
            }
        });
        let actDrag = null;
        const limpiarMarca = () => document.querySelectorAll('[data-fila].drop-antes,[data-fila].drop-despues,[data-fila].drop-dentro').forEach(x => x.classList.remove('drop-antes', 'drop-despues', 'drop-dentro'));
        document.addEventListener('pointerdown', e => {
            const h = e.target.closest && e.target.closest('[data-actdrag],[data-nodedrag]'); if (!h || e.button || !editMode) return;
            const nodo = h.dataset.nodedrag;
            actDrag = { id: nodo || h.dataset.actdrag, nodo: !!nodo, y0: e.clientY, fila0: h.closest('[data-fila]'), moved: false, dest: null };
            e.preventDefault(); e.stopPropagation();
        }, true);
        document.addEventListener('pointermove', e => {
            const d = actDrag; if (!d) return;
            if (!d.moved && Math.abs(e.clientY - d.y0) < 4) return;
            d.moved = true; window.__pdrag = true; limpiarMarca(); d.fila0.style.opacity = .4;
            const f = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-fila]');
            if (!f || f === d.fila0) { d.dest = null; return; }
            const r = f.getBoundingClientRect(), mitad = e.clientY < r.top + r.height / 2 ? 'antes' : 'despues';
            if (d.nodo) {   // solo sobre un hermano
                const n = globalNodes[d.id], o = f.dataset.fila[0] === 'n' && globalNodes[f.dataset.fila.slice(2)];
                if (!o || (o.parentId || null) !== (n.parentId || null)) { d.dest = null; return; }
                d.dest = { fila: f.dataset.fila, pos: mitad }; f.classList.add('drop-' + mitad); return;
            }
            const nodo = f.dataset.fila[0] === 'n', pos = nodo ? 'dentro' : mitad;
            d.dest = { fila: f.dataset.fila, pos }; f.classList.add('drop-' + pos);
        });
        document.addEventListener('pointerup', () => {
            const d = actDrag; actDrag = null; if (!d) return;
            limpiarMarca(); d.fila0.style.opacity = '';
            if (!d.moved) return;
            setTimeout(() => { window.__pdrag = false; }, 80);
            if (d.dest) { if (d.nodo) moverNodo(d.id, d.dest.fila.slice(2), d.dest.pos); else moverActividad(d.id, d.dest.fila, d.dest.pos); }
        });
        function moverActividad(id, fila, pos) {
            const it = planItems().find(x => x.id === id); if (!it) return;
            let nodo, ref = null;
            if (fila[0] === 'n') nodo = fila.slice(2);
            else { ref = planItems().find(x => x.id === fila.slice(2)); if (!ref || ref === it) return; nodo = ref.nodeId; }
            const n0 = globalNodes[it.nodeId], n1 = globalNodes[nodo]; if (!n1) return;
            // Nuevo orden de la lista del nodo de destino
            const lista = nodeItems(nodo).filter(x => x !== it), k = ref ? lista.indexOf(ref) + (pos === 'despues' ? 1 : 0) : lista.length;
            lista.splice(k, 0, it);
            const tarea = it.tk ? taskOf(it) : null;
            if (n0 !== n1) { const l0 = nodeItems(n0.id), j = l0.indexOf(it); if (j >= 0) l0.splice(j, 1); }
            if (tarea && n0 !== n1) { n0.tasks.splice(n0.tasks.indexOf(tarea.t), 1); normW(n0.tasks); n1.tasks.push(tarea.t); normW(n1.tasks); }
            // Las actividades de tareas van primero (en el orden de las tareas); después las demás
            const tk = lista.filter(x => x.tk && n1.tasks.some(t => t.id === x.id)), otras = lista.filter(x => !tk.includes(x));
            if (tk.length) n1.tasks = tk.map(x => n1.tasks.find(t => t.id === x.id));
            if (n0 !== n1 && !it.tk) it.fn = { s: n1.start, e: n1.due };   // en un nodo sin tareas, la actividad que llega le da sus fechas (no al revés)
            nodePlans()[nodo] = [...tk, ...otras]; it.nodeId = nodo;
            if (tarea || tk.length || n0 !== n1) commitTaskEdits(); else dbSave();   // al cambiar de nodo, las fechas de los dos nodos se recalculan en la PBS
            refreshPlanView();
            toast(`«${it.name}» ${n0 !== n1 ? 'movida a ' + n1.name : 'reordenada'}.`);   // sus dependencias se conservan (valen entre cualquier nodo)
            return true;
        }
        // ---------- Estructura desde el Gantt (2.0.31): sangrar / quitar sangría y ordenar nodos ----------
        // Quien solo es responsable de un producto no puede sacar nada de su producto.
        function estructuraPermitida(destId) {
            if (!vxLinked() || vxCanWrite()) return true;
            const p = prodOf(globalNodes[destId]);
            if (p && vxOwner(p.id)) return true;
            toast('Solo puedes cambiar la estructura dentro de tu producto.'); return false;
        }
        // El orden de globalNodes es el de las filas del CSV: se rehace recorriendo el árbol
        function guardarEstructura(msg) {
            const orden = treeRoots.flatMap(allNodes);
            Object.keys(globalNodes).forEach(k => { delete globalNodes[k]; });
            orden.forEach(n => { globalNodes[n.id] = n; });
            persist(); processData(false); refreshPlanView();
            if (msg) toast(msg);
            return true;
        }
        const tipoBajo = par => par ? (NEXT_TYPE[String(par.type).toLowerCase()] || par.type) : null;
        function retipar(n, tipo) { n.type = tipo; n.children.forEach(c => retipar(c, NEXT_TYPE[tipo.toLowerCase()] || tipo)); }
        function moverRama(n, par, idx) {
            const de = n.parentId ? globalNodes[n.parentId].children : treeRoots;
            de.splice(de.indexOf(n), 1);
            const a = par ? par.children : treeRoots;
            a.splice(Math.min(idx, a.length), 0, n);
            n.parentId = par ? par.id : null;
        }
        // ⇥ Actividad: la de encima pasa a ser un nodo del nivel siguiente (mismo nombre) y esta cuelga de él.
        // ⇥ Nodo: su hermano de encima pasa a ser su padre.
        function sangrar(fila) {
            if (fila[0] === 'a') {
                const it = planItems().find(x => x.id === fila.slice(2)); if (!it || it.type === 'ms') return false;
                const N = globalNodes[it.nodeId], lista = nodeItems(N.id).filter(x => x.type !== 'ms'), k = lista.indexOf(it);
                if (k < 1 || !estructuraPermitida(N.id)) return false;
                const P = lista[k - 1], tP = P.tk ? taskOf(P) : null, t = tP && tP.t;
                const tipo = tipoBajo(N), id = uniqueId(tipo, P.name);
                const nuevo = {
                    id, parentId: N.id, type: tipo, name: P.name, trl: N.trl || '1', budget: '', status: 'On Track', progress: String((t && t.pr) || P.pr || 0),
                    tasks: [], milestones: [], children: [], inheritedRisk: false, family: '', owner: (t && t.o) || N.owner || '', team: [],
                    start: (t && t.s) || P.start || '', due: (t && t.e) || P.end || '', rdi: false, spent: '', weight: null, desc: ''
                };
                if (nuevo.owner) nuevo.team = [nuevo.owner];
                // P deja de ser actividad: fuera su tarea y las dependencias que la usaban
                let deps = 0;
                planItems().forEach(i => { const n0 = (i.pred || []).length; i.pred = (i.pred || []).filter(p => p.id !== P.id); deps += n0 - i.pred.length; });
                if (t) { N.tasks.splice(N.tasks.indexOf(t), 1); normW(N.tasks); }
                const l0 = nodeItems(N.id); l0.splice(l0.indexOf(P), 1);
                // A pasa al nodo nuevo (con su tarea)
                const tA = it.tk ? taskOf(it) : null;
                l0.splice(l0.indexOf(it), 1);
                if (tA) { N.tasks.splice(N.tasks.indexOf(tA.t), 1); normW(N.tasks); nuevo.tasks.push(tA.t); normW(nuevo.tasks); }
                globalNodes[id] = nuevo; N.children.unshift(nuevo);
                nodePlans()[id] = [it]; it.nodeId = id;
                const sd = cur().seeded = cur().seeded || {}; sd[id + '-A'] = 1;
                return guardarEstructura(`«${P.name}» pasa a ser un nodo y «${it.name}» cuelga de él.` + (deps ? ` Se han quitado ${deps} dependencia(s) de «${P.name}».` : ''));
            }
            const n = globalNodes[fila.slice(2)]; if (!n) return false;
            const her = n.parentId ? globalNodes[n.parentId].children : treeRoots, k = her.indexOf(n);
            if (k < 1) return false;
            const par = her[k - 1];
            if (!estructuraPermitida(par.id)) return false;
            moverRama(n, par, par.children.length); retipar(n, tipoBajo(par));
            return guardarEstructura(`«${n.name}» pasa a colgar de «${par.name}».`);
        }
        // ⇤ Actividad: pasa al nodo padre. ⇤ Nodo: sube un nivel y queda justo detrás de su antiguo padre.
        function quitarSangria(fila) {
            if (fila[0] === 'a') {
                const it = planItems().find(x => x.id === fila.slice(2)); if (!it || it.type === 'ms') return false;
                const par = globalNodes[globalNodes[it.nodeId].parentId];
                if (!par || !estructuraPermitida(par.id)) return false;
                return !!moverActividad(it.id, 'n:' + par.id, 'dentro');
            }
            const n = globalNodes[fila.slice(2)], viejo = n && globalNodes[n.parentId]; if (!viejo) return false;
            const abuelo = globalNodes[viejo.parentId] || null;
            if (!estructuraPermitida(abuelo ? abuelo.id : null)) return false;
            const a = abuelo ? abuelo.children : treeRoots;
            moverRama(n, abuelo, a.indexOf(viejo) + 1); retipar(n, abuelo ? tipoBajo(abuelo) : viejo.type);
            return guardarEstructura(`«${n.name}» sube un nivel.`);
        }
        // Ordenar nodos entre hermanos (mismo padre)
        function moverNodo(id, refId, pos) {
            const n = globalNodes[id], r = globalNodes[refId];
            if (!n || !r || n === r || (n.parentId || null) !== (r.parentId || null)) return false;
            if (!estructuraPermitida(n.parentId || n.id)) return false;
            const her = n.parentId ? globalNodes[n.parentId].children : treeRoots;
            her.splice(her.indexOf(n), 1); her.splice(her.indexOf(r) + (pos === 'despues' ? 1 : 0), 0, n);
            return guardarEstructura(`«${n.name}» reordenado.`);
        }
        function desanclarHito(id) { const it = planItems().find(x => x.id === id); if (!ancla(it)) return; const r = schedule(gplan()).res[id]; it.pred = []; it.start = fromDay(r.s); guardarHito(it); toast(`Hito «${it.name}» desanclado: queda con fecha fija.`); }
        function setPlanStart(v) { cur().planStart = toDay(v) !== null ? v : ''; dbSave(); refreshPlanView(); }
        let ganttOf = null, hireMode = false, subMode = false;
        const planCollapsed = new Set();
        function togglePlan(id) { if (planCollapsed.has(id)) planCollapsed.delete(id); else planCollapsed.add(id); refreshPlanView(); }
        function planCollapseAll(scopeId, on) {
            const roots = scopeId && globalNodes[scopeId] ? [globalNodes[scopeId]] : treeRoots;
            roots.flatMap(allNodes).forEach(n => { if ((nodePlans()[n.id] || []).length || n.children.length) { if (on) planCollapsed.add(n.id); else planCollapsed.delete(n.id); } });
            refreshPlanView();
        }
        function refreshPlanView() {
            if (planMode) renderPlan();
            else if (hireMode) renderHires();
            else if (subMode) renderSub();
            else if (repMode) renderRep();
            else if (ganttOf && currentRoot && globalNodes[ganttOf]) showNodePlan(ganttOf);
        }
        // Confirmación dentro de la página (los diálogos del navegador no funcionan dentro del visor)
        let cfYes = null;
        function cfClose(ok) {
            document.getElementById('confirm-modal').classList.add('hidden');
            const f = cfYes; cfYes = null;
            if (ok && f) f();
        }
        function clearPlan(scopeId) {
            if (!puedeBloque(scopeId || null)) return negarBloque();
            const nodes = scopeId ? allNodes(globalNodes[scopeId]) : treeRoots.flatMap(allNodes);
            uiConfirm(`¿Vaciar la planificación de ${scopeId ? '«' + globalNodes[scopeId].name + '» y sus subniveles' : 'todo el dashboard'}? Se eliminarán sus actividades e hitos de planificación.`, () => {
                nodes.forEach(n => { nodePlans()[n.id] = []; });
                syncTaskPlan(false); persist(); refreshPlanView();
            });
        }

        function bubbleAt(ev, html) {
            const b = document.getElementById('ms-bubble');
            b.innerHTML = html;
            b.style.visibility = 'hidden';
            b.classList.remove('hidden');
            const r = (ev.currentTarget || ev.target).getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight, cx = r.left + r.width / 2;
            const left = Math.min(Math.max(cx - bw / 2, 8), window.innerWidth - bw - 8);
            let top = r.top - bh - 14, below = false;
            if (top < 8) { top = r.bottom + 14; below = true; }
            const tl = Math.min(Math.max(cx - left - 8, 14), bw - 30);
            b.style.left = left + 'px';
            b.style.top = top + 'px';
            b.insertAdjacentHTML('beforeend', `<div style="left:${tl}px;${below ? 'top:-9px' : 'bottom:-9px'}" class="absolute w-4 h-4 bg-slate-100 border-slate-900 rotate-45 ${below ? 'border-l-2 border-t-2' : 'border-r-2 border-b-2'}"></div>`);
            b.style.visibility = 'visible';
        }
        // Al pulsar un recurso en rojo: tareas que se solapan con la suya
        function showOverlap(ev, id, res) {
            ev.stopPropagation();
            const plan = curPlan(), sch = schedule(plan), o = resInfo(plan, sch)[res];
            const me = o && o.list.find(x => x.i.id === id);
            if (!me) return;
            const others = o.list.filter(x => x !== me && x.r.es < me.r.ef && me.r.es < x.r.ef);
            let peak = 0, pk = me.r.es;
            for (let d = me.r.es; d < me.r.ef; d++) if (o.load[d] > peak) { peak = o.load[d]; pk = d; }
            const line = (x, bold) => `<div class="text-[11px] ${bold ? 'font-bold' : ''}">${bold ? '▶ ' : '• '}${esc(x.i.name)} <span class="text-slate-600">· ${fromDay(x.r.s)} → ${fromDay(x.r.e - 1)} · ${x.a}%</span></div>`;
            bubbleAt(ev, `<div class="font-bold text-sm leading-tight">Solape · ${esc(res)}</div>
                <div class="text-[11px] mt-1 mb-1">Dedicación total <b class="${peak > 100.001 ? 'text-red-600' : ''}">${peak}%</b> el ${fromDay(sch.days[pk])}</div>
                ${line(me, true)}${others.map(x => line(x, false)).join('') || '<div class="text-[11px] italic">Sin otras tareas solapadas</div>'}
                <div class="text-[10px] mt-1 text-slate-600">Ajusta la dedicación (%) o usa «Proponer reparto».</div>`);
        }

        // ---------- Reparto del esfuerzo: por peso, con mínimo del 40 % por tarea; lo que no se cubre pasa a contratación ----------
