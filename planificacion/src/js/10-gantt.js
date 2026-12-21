
        // ---------- Planificación por nodo (Gantt del nodo) y agregada ----------
        // Responsable en la PBS de la actividad de una tarea o de un nodo (NODO-A)
        function pbsWho(i) {
            const x = taskOf(i); if (x) return x.t.o || x.n.owner || '';
            const m = String(i.id).match(/^(.+)-A$/), n = m && globalNodes[m[1]];
            return n ? n.owner || '' : '';
        }
        // Escala de tiempos del Gantt: píxeles por día (null = todo el plan ajustado al ancho). Se recuerda en el equipo.
        const ESCALAS = { dias: { n: 'Días', ppd: 30 }, semanas: { n: 'Semanas', ppd: 9 }, meses: { n: 'Meses', ppd: 2.6 }, trimestres: { n: 'Trimestres', ppd: 0.95 }, ajustar: { n: 'Ajustar', ppd: null } };
        const planEscala = () => { const v = storeGet('pbs_plan_escala'); return ESCALAS[v] ? v : 'ajustar'; };
        function setPlanEscala(v) { if (!ESCALAS[v]) return; storeSet('pbs_plan_escala', v); refreshPlanView(); if (v !== 'ajustar') setTimeout(planIrHoy, 30); }
        // Qué dependencias se dibujan (2.0.56): Selección (las de la actividad bajo el ratón o pulsada), Ruta crítica, Todas o
        // Ninguna. Se recuerda en el equipo, como la escala; también la columna «Pred.» (predecesoras por número EDT).
        const DEPS = { sel: 'Selección', crit: 'Ruta crítica', todas: 'Todas', ninguna: 'Ninguna' };
        const planDeps = () => { const v = storeGet('pbs_plan_deps'); return DEPS[v] ? v : 'sel'; };
        function setPlanDeps(v) { if (!DEPS[v]) return; storeSet('pbs_plan_deps', v); window.__depFoco = null; window.__depFijo = false; const s = document.getElementById('plan-deps'); if (s) s.value = v; pintarLineas(); }
        const planColPred = () => storeGet('pbs_plan_colpred') === '1';
        function setPlanColPred(on) { storeSet('pbs_plan_colpred', on ? '1' : ''); refreshPlanView(); }
        // Actividad enfocada (modo Selección): la que está bajo el ratón; al pulsarla en modo vista queda fijada hasta pulsar fuera.
        const enfocar = (id, fijo) => { if (id === (window.__depFoco || null) && !!fijo === !!window.__depFijo) return; window.__depFoco = id; window.__depFijo = !!fijo; pintarLineas(); };
        document.addEventListener('mouseover', e => {
            if (window.__depFijo || !e.target.closest) return;
            const t = e.target.closest('#gantt-scroll [data-hito], #gantt-scroll [data-fila^="a:"]');
            enfocar(t ? t.dataset.hito || t.dataset.fila.slice(2) : null, false);
        });
        document.addEventListener('click', e => {
            if (!e.target.closest || e.target.closest('#ms-bubble')) return;
            const t = !editMode && e.target.closest('#gantt-scroll [data-fila^="a:"]'), id = t ? t.dataset.fila.slice(2) : null;
            if (id && !(window.__depFijo && window.__depFoco === id)) enfocar(id, true);
            else if (window.__depFijo) enfocar(id, false);
        });
        // Mini lista de predecesoras (contador «← N» del Gantt); cada una lleva a su barra
        function verPreds(ev, id) {
            const by = {}; planItems().forEach(x => { by[x.id] = x; }); const i = by[id]; if (!i) return;
            bubbleAt(ev, `<div class="font-bold text-sm leading-tight mb-1">Predecesoras de «${esc(i.name)}»</div>` + (i.pred || []).map(p => {
                const q = by[p.id], l = +p.lag || 0;
                return `<button type="button" data-irpred="${esc(p.id)}" onclick="event.stopPropagation();irAPred('${esc(p.id)}')" class="block w-full text-left px-1 py-0.5 rounded hover:bg-slate-300 text-[11px]" title="Ir a su barra">${esc(q ? cleanText(q.name) || q.id : p.id)} · ${tipoDep(p)}${l ? ` ${l > 0 ? '+' : '−'}${Math.abs(l)} d` : ''}</button>`;
            }).join(''));
        }
        function irAPred(id) {
            hideMsBubble();
            const fila = () => document.querySelector(`#gantt-scroll [data-fila="a:${CSS.escape(id)}"] [data-drag="move"]`) || document.querySelector(`#gantt-scroll [data-hito="${CSS.escape(id)}"]`);
            if (!fila()) {   // plegada: se despliega el camino hasta su nodo
                const it = planItems().find(x => x.id === id); if (!it) return;
                Object.values(globalNodes).forEach(n => { if (planCollapsed.has(n.id) && allNodes(n).some(x => x.id === it.nodeId)) planCollapsed.delete(n.id); });
                refreshPlanView();
            }
            const b = fila(); if (b) b.scrollIntoView({ block: 'center', inline: 'center' });
            enfocar(id, true);
        }
        // Ancho de la columna de nombres del Gantt (ch), arrastrando su borde o con ← →; se recuerda en el equipo. Vacío: automático.
        const LW_MIN = 12, LW_MAX = 150;
        const planLw = () => { const v = Math.round(+storeGet('pbs_plan_lw')); return v ? Math.min(LW_MAX, Math.max(LW_MIN, v)) : 0; };
        function setPlanLw(v) { storeSet('pbs_plan_lw', v ? String(Math.min(LW_MAX, Math.max(LW_MIN, Math.round(v)))) : ''); refreshPlanView(); }
        document.addEventListener('pointerdown', e => {
            const h = e.target.closest && e.target.closest('[data-lwdrag]'); if (!h || e.button) return;
            const sc = h.closest('#gantt-scroll'), col = h.parentElement, x0 = e.clientX, w0 = col.getBoundingClientRect().width, ch = w0 / (+sc.dataset.lw || 1);
            let lw = +sc.dataset.lw; e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
            const mover = ev => { lw = Math.min(LW_MAX, Math.max(LW_MIN, Math.round((w0 + ev.clientX - x0) / ch))); sc.style.setProperty('--lw', lw + 'ch'); };
            const soltar = () => { h.removeEventListener('pointermove', mover); h.removeEventListener('pointerup', soltar); h.removeEventListener('pointercancel', soltar); if (lw !== +sc.dataset.lw) setPlanLw(lw); };
            h.addEventListener('pointermove', mover); h.addEventListener('pointerup', soltar); h.addEventListener('pointercancel', soltar);
        }, true);
        document.addEventListener('dblclick', e => { if (e.target.closest && e.target.closest('[data-lwdrag]')) { e.preventDefault(); setPlanLw(0); } }, true);
        document.addEventListener('keydown', e => {
            const h = e.target.closest && e.target.closest('[data-lwdrag]'); if (!h || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
            e.preventDefault(); e.stopPropagation(); setPlanLw(+h.closest('#gantt-scroll').dataset.lw + (e.key === 'ArrowRight' ? 4 : -4));
            setTimeout(() => document.querySelector('#gantt-scroll [data-lwdrag]')?.focus(), 0);
        }, true);
        function planIrHoy() {
            const sc = document.getElementById('gantt-scroll'); if (!sc || sc.dataset.hoy === '') return;
            const area = sc.firstElementChild, lwPx = area.firstElementChild.firstElementChild.getBoundingClientRect().width;
            const x = lwPx + (area.getBoundingClientRect().width - lwPx) * +sc.dataset.hoy;
            sc.scrollLeft = Math.max(0, x - lwPx - sc.clientWidth * 0.3);
        }
        const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
        function escalaTicks(escala, t0, t1) {
            const out = [], f = d => fromDay(d), from = Math.ceil(t0);
            if (escala === 'dias') for (let d = from; d < t1; d++) { const s = f(d); out.push({ t: d, l: s.slice(8) === '01' || d === from ? `${+s.slice(8)} ${MES3[+s.slice(5, 7) - 1]}` : String(+s.slice(8)), fuerte: s.slice(8) === '01' }); }
            else if (escala === 'semanas') for (let d = from; d < t1; d++) { if (((d + 3) % 7 + 7) % 7 === 0) { const s = f(d); out.push({ t: d, l: `${s.slice(8)}/${s.slice(5, 7)}`, fuerte: +s.slice(8) <= 7 }); } }
            else if (escala === 'trimestres') for (let d = from; d < t1; d++) { const s = f(d); if (s.slice(8) === '01' && (+s.slice(5, 7) - 1) % 3 === 0) out.push({ t: d, l: `T${(+s.slice(5, 7) + 2) / 3} ${s.slice(0, 4)}`, fuerte: s.slice(5, 7) === '01' }); }
            else for (let d = from; d < t1; d++) { const s = f(d); if (s.slice(8) === '01') out.push({ t: d, l: escala === 'meses' ? `${MES3[+s.slice(5, 7) - 1]} ${s.slice(2, 4)}` : s.slice(0, 7), fuerte: escala === 'meses' && s.slice(5, 7) === '01' }); }
            return out;
        }
        function planHTML(scopeId) {
            const cal = calSets(), gp = gplan(), items = gp.items, sch = schedule(gp), ri = resInfo(gp, sch), D = sch.days, E = editMode;
            const scope = scopeId && globalNodes[scopeId] ? globalNodes[scopeId] : null, sid = scope ? esc(scope.id) : '';
            const rows = [], allI = [], walk = (n, d, vis) => {
                if (n !== scope && !visible(n)) return;   // productos desactivados: fuera del Gantt en visualización (salvo si se abre el propio producto)
                const its = nodePlans()[n.id] || [], hid = planCollapsed.has(n.id);
                if (vis) rows.push({ n, d, has: !!(its.length || n.children.length) });
                its.forEach(i => { allI.push(i); if (vis && !hid && i.type !== 'ms') rows.push({ i, d: d + 1 }); });   // los hitos van en la fila de su nodo
                n.children.forEach(c => walk(c, d + 1, vis && !hid));
            };
            (scope ? [scope] : treeRoots).forEach(n => walk(n, 0, true));
            const sItems = allI.filter(conFecha);   // un hito sin fecha ni predecesoras no se dibuja
            const byId = {}; planItems().forEach(x => { byId[x.id] = x; });   // para nombrar las predecesoras (pueden ser de otro nodo)
            const CP = planColPred(), edt = {};   // columna «Pred.»: número EDT de cada fila, como al exportar
            if (CP) planExportRows(scopeId).rows.forEach(r => { edt[r.kind === 'node' ? 'n:' + r.n.id : r.i.id] = r.num; });
            const numEdt = k => CP && edt[k] ? `<span data-edt class="font-mono text-[10px] text-slate-500 mr-1.5">${esc(edt[k])}</span>` : '';
            const colPred = i => { const t = (i.pred || []).map(p => { const ty = tipoDep(p), l = +p.lag || 0; return (edt[p.id] || p.id) + (ty !== 'FI' ? ty : '') + (l ? (l > 0 ? '+' : '−') + Math.abs(l) : ''); }).join('; ');
                return `<span data-colpred class="absolute ${LB ? 'right-10' : 'right-2'} top-1/2 -translate-y-1/2 w-[17ch] text-right truncate text-[10px] font-mono text-slate-400 bg-slate-900" title="${esc(predsTitulo(i, byId))}">${esc(t)}</span>`; };
            const LB = lineaBaseActiva();   // con línea base activa: mitad superior la barra actual, inferior la línea base
            const sp = {}, hitosDe = n => (nodePlans()[n.id] || []).filter(i => i.type === 'ms' && conFecha(i));
            const span = n => {
                let a = Infinity, b = -Infinity;
                (nodePlans()[n.id] || []).filter(conFecha).forEach(i => { const r = sch.res[i.id]; a = Math.min(a, r.s); b = Math.max(b, i.type === 'ms' ? r.s + 1 : r.e); });
                n.children.filter(c => c === scope || visible(c)).forEach(c => { const s = span(c); if (s) { a = Math.min(a, s.a); b = Math.max(b, s.b); } });
                return (sp[n.id] = a === Infinity ? null : { a, b });
            };
            (scope ? [scope] : treeRoots).forEach(span);
            const pts = [];
            rows.forEach(x => {
                if (x.i) { const r = sch.res[x.i.id]; pts.push(r.s, r.e); return; }
                const s = sp[x.n.id], a = toDay(x.n.start), b = toDay(x.n.due);
                if (s) pts.push(s.a, s.b);
                if (a !== null && b !== null) pts.push(a, b + 1);
                hitosDe(x.n).forEach(i => { const t = sch.res[i.id].s; pts.push(t, t + 1); });
            });
            const tb = (c) => `px-3 py-2 rounded border ${c || 'border-slate-600 text-slate-200'} hover:bg-slate-700 text-xs font-bold`;
            const sc = sid ? `'${sid}'` : "''";
            const tools = `<div class="flex flex-wrap items-center gap-2 mb-4 text-xs text-slate-400">
                <button onclick="openCal()" class="${tb()}" title="Días hábiles">📆 CALENDARIO LABORAL${cal.off.size || cal.on.size ? ' · ' + (cal.off.size + cal.on.size) : ''}</button>
                <button onclick="proposeAlloc()" class="${tb('border-cyan-600 text-cyan-300')}" title="Reparte el esfuerzo según el peso (mínimo 40 %) y propone contrataciones">PROPONER REPARTO POR PESO</button>
                <button onclick="planCollapseAll(${sc},true)" class="${tb()}" title="Pliega el árbol de la planificación">▸ COLAPSAR</button>
                <button onclick="planCollapseAll(${sc},false)" class="${tb()}" title="Despliega todo el árbol">▾ EXPANDIR</button>
                <label class="flex items-center gap-1">Escala <select id="plan-escala" onchange="setPlanEscala(this.value)" title="Escala de tiempos" class="${INP} text-xs">${Object.entries(ESCALAS).map(([k, x]) => `<option value="${k}" ${planEscala() === k ? 'selected' : ''}>${x.n}</option>`).join('')}</select></label><button onclick="planIrHoy()" class="${tb()}" title="Desplazar hasta hoy">HOY</button>
                <label class="flex items-center gap-1" title="Qué flechas de dependencia se dibujan. Selección: solo las de la actividad bajo el ratón (o la pulsada): cian las que llegan, gris las que salen">Dependencias <select id="plan-deps" onchange="setPlanDeps(this.value)" class="${INP} text-xs">${Object.entries(DEPS).map(([k, x]) => `<option value="${k}" ${planDeps() === k ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
                <label class="flex items-center gap-1 cursor-pointer" title="Columna con las predecesoras por su número EDT, como en Microsoft Project (3FI+10; 5II)"><input type="checkbox" id="plan-colpred" ${CP ? 'checked' : ''} onchange="setPlanColPred(this.checked)"> Columna Pred.</label>
                <span class="flex items-center gap-1" title="${LB ? esc(`«${LB.nombre}» · ${LB.fecha} · ${LB.por}`) : 'Compara la planificación con una foto guardada (la elección es de este equipo)'}">Línea base <select id="plan-lb" onchange="elegirLineaBase(this.value)" class="${INP} text-xs"><option value="">Ninguna</option>${(cur().lineasBase || []).map(l => `<option value="${esc(l.id)}" ${LB && LB.id === l.id ? 'selected' : ''}>${esc(l.nombre)} · ${esc(l.fecha)}</option>`).join('')}</select>${puedeLineaBase() ? `<button onclick="pedirNombreLineaBase()" class="${tb()}" title="Guarda las fechas calculadas ahora como línea base del proyecto">GUARDAR…</button>${LB ? `<button onclick="confirmarBorrarLineaBase('${esc(LB.id)}')" class="${tb()}" title="Borrar la línea base elegida (para todo el proyecto)">🗑</button>` : ''}` : ''}</span>
                <span id="plan-lb-nuevo" class="hidden items-center gap-1"><input id="plan-lb-nombre" placeholder="Nombre (p. ej. Aprobada CDR)" onkeydown="if(event.key==='Enter')guardarLineaBaseUI();if(event.key==='Escape')pedirNombreLineaBase(false)" class="${INP} text-xs w-48"><button onclick="guardarLineaBaseUI()" class="${tb('border-cyan-600 text-cyan-300')}">GUARDAR</button><button onclick="pedirNombreLineaBase(false)" class="${tb()}">✕</button></span>
                <details class="relative" data-exportar><summary class="${tb()} list-none cursor-pointer select-none" title="Exportar la planificación${sid ? ' de este nodo y sus subniveles' : ''}">EXPORTAR ▾</summary>
                    <div class="absolute z-40 mt-1 flex flex-col bg-slate-800 border border-slate-600 rounded shadow-lg min-w-[12rem] py-1">
                        <button onclick="this.closest('details').open=false;exportPlanCsv(${sc})" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200">CSV de la planificación</button>
                        <button onclick="this.closest('details').open=false;exportPlanPdf(${sc})" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200" title="Gantt en PDF (A3 apaisado)">PDF del Gantt</button>
                        <button onclick="this.closest('details').open=false;exportPlanProject(${sc})" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200" title="Fichero XML de Microsoft Project (Archivo › Abrir en Project): EDT, fechas, avance, dependencias, recursos y festivos">Microsoft Project (XML)</button>
                    </div></details>
                ${E ? `<button data-importar-plan onclick="openImport(${sid ? sc : 'null'})" class="${tb('border-cyan-600 text-cyan-300')}" title="CSV de la PBS, CSV de planificación, XML de Microsoft Project o actividades generadas desde las tareas: se revisa antes de aplicar">IMPORTAR…</button>` : ''}
                ${E && actividadesSueltas().length ? `<button data-pasar-sueltas onclick="pedirPasarSueltas()" class="${tb('border-amber-600 text-amber-300')}" title="Actividades que no son tareas de ningún nodo de la PBS (no salen en la ficha del nodo): pasan a tareas de su nodo con el mismo ID">PASAR ${actividadesSueltas().length} SUELTA${actividadesSueltas().length > 1 ? 'S' : ''} A TAREAS</button>` : ''}
                ${E ? `<label class="flex items-center gap-1">Inicio <input type="date" value="${esc(gp.start || fromDay(sch.baseDay))}" onchange="setPlanStart(this.value)" class="${INP}"></label>
                <button onclick="openAct('','task',${sc})" class="${ADD_BTN}">+ ACTIVIDAD</button>
                <button onclick="openAct('','ms',${sc})" class="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-400 text-xs font-bold px-4 py-2 rounded">+ HITO</button>
                <button onclick="applyPlanToPbs(${sc})" class="${tb()}">APLICAR FECHAS A LA PBS</button>
                ${puedeBloque(sid || null) ? `<button onclick="clearPlan(${sc})" class="text-red-400 hover:text-red-300 underline ml-auto">Vaciar planificación</button>` : ''}` : ''}
            </div>`;
            const crit = sItems.filter(i => sch.res[i.id].crit && i.type === 'task').length;
            const sIdx = sItems.length ? Math.min(...sItems.map(i => sch.res[i.id].es)) : null, eIdx = sItems.length ? Math.max(...sItems.map(i => i.type === 'ms' ? sch.res[i.id].es + 1 : sch.res[i.id].ef)) : null;
            const kpis = `<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                ${kpBox('Inicio', sIdx === null ? '—' : fromDay(D[sIdx]))}${kpBox('Fin previsto', eIdx === null ? '—' : fromDay(D[eIdx - 1]))}${kpBox('Duración', sIdx === null ? '—' : (eIdx - sIdx) + ' días hábiles')}
                <div onclick="showCritical(${sc})" class="cursor-pointer bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded p-3"><div class="text-[9px] md:text-[10px] text-slate-500 uppercase tracking-normal whitespace-nowrap">Ruta crítica ▸</div><div class="text-sm ${crit ? 'text-red-400' : 'text-white'}">${crit} tarea(s)</div></div></div>`;
            if (!pts.length) return tools + kpis + '<div class="border-2 border-dashed border-slate-800 rounded-lg p-8 text-center text-slate-500 text-sm">Sin planificación todavía. ' + (E ? 'Añade actividades e hitos, o genéralos a partir de las tareas del nodo.' : 'Pulsa ✎ EDITAR para planificar.') + '</div>';

            let t0 = Math.min(...pts), t1 = Math.max(...pts);
            const esc_ = planEscala(), ppd = ESCALAS[esc_].ppd;   // píxeles por día (null: ajustar al ancho)
            const pad = ppd ? 10 : Math.max((t1 - t0) * 0.3, 14);
            t0 -= 3; t1 += pad;
            const pos = d => ((d - t0) / (t1 - t0)) * 100;
            const ticks = escalaTicks(esc_, t0, t1);
            const k = ppd ? 1 : ticks.length > 14 ? 3 : ticks.length > 7 ? 2 : 1, now = todayDay(), RH = 32;
            const lwAuto = Math.ceil(Math.max(...rows.map(x => (x.n ? x.n.name.length + 3 : x.i.name.length + 2) + x.d * 1.7)) + 4 + (LB ? 6 : 0) + (CP ? 24 : 0));
            const lw = planLw() || lwAuto;   // ancho de la columna de nombres (ch): el que se arrastró o el automático
            let shade = '';
            // No laborables: en Días, Semanas y Meses (en Meses, trama fina); los días del calendario laboral (festivos) en ámbar.
            // En Trimestres y Ajustar no se pintan.
            if (ppd && ppd >= 2) for (let x = Math.floor(t0); x < t1; x++) if (!isWork(x)) { const f = cal.off.has(x);
                shade += `<div data-nolab="${f ? 'festivo' : 'finde'}" class="absolute top-0 bottom-0 ${f ? 'bg-amber-500/25' : ppd < 20 ? 'bg-slate-700/50' : 'bg-slate-800/60'}" style="left:${pos(x)}%;width:${100 / (t1 - t0)}%"${f ? ' title="No laborable (calendario laboral)"' : ''}></div>`; }
            const grid = shade + ticks.map(x => `<div class="absolute top-0 bottom-0 w-px bg-slate-800" style="left:${pos(x.t)}%"></div>`).join('')
                + (now > t0 && now < t1 ? `<div class="absolute top-0 bottom-0 w-px bg-red-500/70" style="left:${pos(now)}%" title="Hoy"></div>` : '');
            const rowOf = {};
            rows.forEach((x, n) => { if (x.i) rowOf[x.i.id] = n; else hitosDe(x.n).forEach(i => { rowOf[i.id] = n; }); });
            // Dependencias: aquí solo los datos (extremos en % del calendario y alturas en px); pintarLineas() las dibuja en píxeles tras
            // pintar el Gantt, para que salgan y lleguen por fuera de los extremos (8 px) en cualquier escala y ancho.
            const deps = [];
            sItems.filter(i => i.id in rowOf).forEach(i => (i.pred || []).forEach(p => {
                const q = sch.res[p.id], qi = sItems.find(x => x.id === p.id);
                if (!q || !qi || !(p.id in rowOf)) return;
                // Sale del extremo de la predecesora (o de su tramo `de`) que marca el tipo y llega al de la sucesora (o de su tramo `a`)
                const r = sch.res[i.id], t = tipoDep(p), sale = desdeInicio(t) ? 'inicio' : 'fin', llega = alFin(t) ? 'fin' : 'inicio';
                const tq = p.de && (q.tramos || []).find(z => z.id === p.de), ti = p.a && (r.tramos || []).find(z => z.id === p.a), src = tq || q, dst = ti || r;
                const yb = it => it.type === 'ms' ? (LB ? 9 : 16) : (LB ? 12 : 16), m = it => it.type === 'ms' ? (LB ? 7 : 8.5) : 0;   // centro de la barra o del rombo; medio rombo
                const lag = +p.lag || 0, nom = (it, tr) => `«${it.name}»${tr ? ` (${tr.nombre})` : ''}`;
                deps.push({ k: p.id + '>' + i.id, t, sale, llega, crit: !!(q.crit && r.crit), x1: pos(sale === 'inicio' ? src.s : src.e), x2: pos(llega === 'inicio' ? dst.s : dst.e), m1: m(qi), m2: m(i),
                    y1: rowOf[p.id] * RH + yb(qi), y2: rowOf[i.id] * RH + yb(i), fy: rowOf[i.id] * RH, txt: `${t} · ${nom(qi, tq)} → ${nom(i, ti)}${lag ? ` · desfase ${lag > 0 ? '+' : '−'}${Math.abs(lag)} d háb.` : ''}` });
            }));
            // % de avance al final de la parte completada de la barra (solo si es mayor que cero)
            const pctLbl = (left, width, pr) => {
                if (!(pr > 0) || width < 3) return '';   // barras muy cortas: el % ya figura en el tooltip
                const end = left + width * Math.min(100, pr) / 100, narrow = width * pr / 100 < 3.5;
                return `<span class="absolute top-2 ${LB ? 'h-2' : 'h-4'} flex items-center text-[9px] font-bold pointer-events-none whitespace-nowrap" style="left:${end}%;${narrow ? 'padding-left:3px;color:rgb(var(--c-slate-300))' : 'transform:translateX(-100%);padding-right:3px;color:#fff;text-shadow:0 0 2px #000'}">${Math.round(pr)}%</span>`;
            };
            // Tramos dentro de la barra: un bloque por tramo (posición relativa a la barra), una raya fina por los huecos y el avance
            // repartido sobre los días de tramo, en orden.
            // Colores de la barra: roja si es crítica; verde si está terminada; si no, cian. Con avance, su inicio real queda fijo (raya
            // al principio de la barra); si su predecesora acaba después de ese inicio, borde ámbar discontinuo y «⚠ N d» al lado.
            const colBar = r => { const [f, b] = r.crit ? ['bg-red-500', 'border-red-400'] : r.hecha ? ['bg-green-500', 'border-green-400'] : ['bg-cyan-500', 'border-slate-600'];
                return { caja: `${f}/30 ${r.conflicto ? 'border-amber-400 border-dashed' : b}`, relleno: f }; };
            const marcaFija = r => r.fija ? '<div data-fijada class="absolute left-0 top-0 bottom-0 w-[3px] bg-slate-100 pointer-events-none z-[1]"></div>' : '';
            const tipFija = r => r.fija ? ` · Inicio real fijado: ${fromDay(r.s)}${r.conflicto ? ` · ⚠ Empezó antes de que acabara ${(r.empujan || []).map(id => '«' + ((byId[id] || {}).name || id) + '»').join(', ')} (${r.conflicto} d háb.)` : ''}` : '';
            const bloquesTramos = (i, r) => {
                const w = Math.max(pos(r.e) - pos(r.s), 0.6), rel = d => (pos(d) - pos(r.s)) / w * 100, total = r.tramos.reduce((n, t) => n + t.ef - t.es, 0);
                let hecho = total * Math.min(100, i.pr || 0) / 100;
                return `<div class="absolute left-0 right-0 top-1/2 border-t border-dashed ${r.crit ? 'border-red-400/70' : 'border-slate-500'} pointer-events-none"></div>` + r.tramos.map(t => {
                    const d = t.ef - t.es, f = Math.max(0, Math.min(d, hecho)); hecho -= f;
                    return `<div data-tramo="${esc(t.id)}"${E ? ' data-drag="tramo"' : ''} class="absolute top-0 bottom-0 rounded border ${colBar(r).caja} overflow-hidden" style="left:${rel(t.s)}%;width:${Math.max(rel(t.e) - rel(t.s), 0.6)}%" title="${esc(t.nombre)} · ${esc(fromDay(t.s))} → ${esc(fromDay(t.e - 1))} · ${d} d háb.${E ? ' · arrastra para mover el tramo (si toca a otro, se fusionan); tira de sus bordes para alargarlo o acortarlo' : ''}"><div class="absolute inset-y-0 left-0 ${colBar(r).relleno} pointer-events-none" style="width:${d ? f / d * 100 : 0}%"></div>${E ? `<div data-drag="tl" data-trb="${esc(t.id)}" class="absolute left-0 top-0 bottom-0 cursor-ew-resize bg-white/25 hover:bg-white/60" style="width:min(6px,33%)"></div><div data-drag="tr" data-trb="${esc(t.id)}" class="absolute right-0 top-0 bottom-0 cursor-ew-resize bg-white/25 hover:bg-white/60" style="width:min(6px,33%)"></div>` : ''}</div>`;
                }).join('');
            };
            // Línea base: barra gris en la mitad inferior (por tramos si los tenía); desvío del fin en la columna del nombre
            const barraLb = i => {
                const e = LB.items[i.id], s = e && toDay(e.s), f = e && toDay(e.e); if (s == null || f == null) return '';
                const tip = `Línea base «${esc(LB.nombre)}»: ${esc(e.s)} → ${esc(e.e)}`;
                if (i.type === 'ms') return `<div data-lb="${esc(LB.id)}" class="absolute top-4 h-2 w-2 rotate-45 bg-slate-400 border border-slate-500 pointer-events-auto" style="left:calc(${pos(s)}% - 4px)" title="${tip}"></div>`;
                const w = Math.max(pos(f + 1) - pos(s), 0.6), T = (e.tramos || []).map(([a, b]) => [toDay(a), toDay(b)]).filter(([a, b]) => a !== null && b !== null);
                return `<div data-lb="${esc(LB.id)}" class="absolute top-4 h-2 ${T.length ? '' : 'rounded-sm bg-slate-400/60 border border-slate-500'}" style="left:${pos(s)}%;width:${w}%" title="${tip}">${T.map(([a, b]) => `<div class="absolute top-0 bottom-0 rounded-sm bg-slate-400/60 border border-slate-500" style="left:${(pos(a) - pos(s)) / w * 100}%;width:${Math.max((pos(b + 1) - pos(a)) / w * 100, 0.6)}%"></div>`).join('')}</div>`;
            };
            const celdaDesvio = i => {
                const v = desvioDe(i.id, sch), cls = v === 'nueva' ? 'text-slate-500 italic' : v > 0 ? 'text-red-400 font-bold' : 'text-green-400';
                return `<span data-desvio="${v}" class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono ${cls}" title="${v === 'nueva' ? 'No estaba en la línea base' : 'Fin respecto a la línea base, en días hábiles'}">${v === 'nueva' ? 'nueva' : v > 0 ? '+' + v : v}</span>`;
            };
            // Asas para crear dependencias arrastrando (modo edición): una a cada extremo de la barra, visibles al pasar por la fila
            // Con tramos, cada tramo tiene las suyas (el inicio del primero y el fin del último son los de la tarea entera)
            const asas = (i, r) => (r.tramos ? r.tramos.flatMap((t, k, L) => [['inicio', t.s, k ? t.id : ''], ['fin', t.e, k < L.length - 1 ? t.id : '']]) : [['inicio', r.s, ''], ['fin', r.e, '']]).map(([x, dia, tr]) => `<div data-asa="${x}" data-id="${esc(i.id)}"${tr ? ` data-tr="${esc(tr)}"` : ''} onclick="event.stopPropagation()" class="absolute top-[11px] w-2.5 h-2.5 rounded-full border border-cyan-300 bg-slate-900 opacity-0 group-hover:opacity-100 hover:bg-cyan-400 cursor-crosshair z-20" style="left:calc(${pos(dia)}% ${x === 'inicio' ? '- 13px' : '+ 3px'});touch-action:none" title="Arrastra hasta el inicio o el fin de otra actividad${tr ? ' (o de uno de sus tramos)' : ''} para crear una dependencia${tr ? ` desde el ${x} de «${esc((r.tramos.find(t => t.id === tr) || {}).nombre)}»` : ''}"></div>`).join('');
            // Fecha límite: triángulo arriba de la fila, apuntando abajo, al final de ese día (media fila; un cuarto con línea base); rojo si se sobrepasa
            const marcaLimite = (i, r) => {
                const L = toDay(i.limite || ''); if (L === null) return '';
                const fin = i.type === 'ms' ? r.s : r.e - 1, pasa = fin > L;
                return `<div data-limite="${esc(i.limite)}" class="absolute top-0 z-10 w-3 ${LB ? 'h-2' : 'h-4'} ${pasa ? 'bg-red-500' : 'bg-slate-400'}" style="left:calc(${pos(L + 1)}% - 6px);clip-path:polygon(0% 0%,100% 0%,50% 100%)" title="Fecha límite ${esc(i.limite)}${pasa ? ` · se sobrepasa: acaba el ${esc(fromDay(fin))}` : ''}"></div>`;
            };
            // Hito del nodo: rombo en la fila del nodo (borde blanco = anclado; ámbar = crítico; rojo = pasa de su fecha); el desvío
            // respecto a la línea base va en el tooltip. En edición se arrastra y al pulsarlo se abre su ficha.
            const rombo = i => {
                const r = sch.res[i.id], x = msOf(i), an = ancla(i), v = LB ? desvioDe(i.id, sch) : null;
                const tip = `◆ ${i.name} · ${fromDay(r.s)}${r.late ? ` · ⚠ +${r.lateDays} d háb. sobre su fecha` : ''}${an ? ` · anclado a ${anclaTxt(i)}` : ''}${v !== null ? ` · Desvío: ${v === 'nueva' ? 'no estaba en la línea base' : (v > 0 ? '+' + v : v) + ' d háb.'}` : ''}`;
                const abrir = E || !x ? `openAct('${esc(i.id)}')` : `showMsBubble(event,'${esc(x.n.id)}',${x.k})`;
                return `<div data-hito="${esc(i.id)}" ${E ? `data-msdrag="plan" data-id="${esc(i.id)}" data-d="${r.s}" ` : ''}onclick="event.stopPropagation();if(!window.__pdrag)${abrir}" class="absolute z-10 ${LB ? 'top-1 w-2.5 h-2.5' : 'top-2.5 w-3 h-3'} rotate-45 ${r.late ? 'bg-red-500' : r.crit ? 'bg-amber-400' : 'bg-cyan-400'} border ${an ? 'border-white ring-1 ring-cyan-300' : 'border-slate-900'} ${E ? 'cursor-grab' : 'cursor-pointer'} hover:scale-125" style="left:calc(${pos(r.s)}% - ${LB ? 5 : 6}px);touch-action:none" title="${esc(tip)}"></div>`;
            };
            const body = rows.map(x => {
                if (x.n) {
                    const n = x.n, s = sp[n.id], pct = pctOf(agg(n)) ?? (parseInt(n.progress) || 0), bc = stc(n.status)[1];
                    let a = null, b = null, planned = !!s;
                    if (s) { a = s.a; b = s.b; } else { const u = toDay(n.start), v = toDay(n.due); if (u !== null && v !== null) { a = u; b = v + 1; } }
                    const bar = a === null ? '' : `<div class="absolute top-2 h-4 rounded border border-slate-600 ${planned ? 'bg-slate-500/40' : 'bg-slate-700/30'} overflow-hidden" style="left:${pos(a)}%;width:${Math.max(pos(b) - pos(a), 0.6)}%" title="${esc(n.name)} · ${esc(fromDay(a))} → ${esc(fromDay(b - 1))}${planned ? ' (planificado)' : ''} · ${pct}%"><div class="h-full ${bc}" style="width:${pct}%"></div></div>${pctLbl(pos(a), Math.max(pos(b) - pos(a), 0.6), pct)}`;
                    const hs = hitosDe(n), ms = (LB ? hs.map(barraLb).join('') : '') + hs.map(i => marcaLimite(i, sch.res[i.id])).join('') + hs.map(rombo).join('');
                    const own = n.owner ? `<span class="absolute top-2.5 text-[9px] whitespace-nowrap ${isSub(n.owner) ? 'text-violet-300' : 'text-slate-400'}" style="${a !== null ? (pos(b) > 76 && pos(a) > 38 ? `right:calc(${100 - pos(a)}% + 5px)` : `left:calc(${pos(b)}% + 5px)`) : 'left:4px'}">👤 ${esc(n.owner)}</span>` : '';
                    return `<div class="group relative flex items-center border-b border-slate-800/60 h-8${(prodOf(n) || {}).inactive ? ' opacity-50' : ''}" data-fila="n:${esc(n.id)}"${(prodOf(n) || {}).inactive ? ' title="Producto desactivado: solo se ve en modo edición"' : ''}>
                        <div class="shrink-0 self-stretch flex items-center whitespace-nowrap text-xs text-white sticky left-0 z-30 overflow-hidden bg-slate-900" title="${esc(n.name)}" style="margin-bottom:-1px;padding-bottom:1px;width:var(--lw);padding-left:${x.d * 10 + 12}px">${E ? `<span data-nodedrag="${esc(n.id)}" tabindex="0" class="cursor-grab select-none text-slate-500 hover:text-cyan-300 mr-1 outline-none focus:text-cyan-300" title="Arrastra arriba o abajo para ordenar entre sus hermanos · Tab / Mayús+Tab: sangrar / quitar sangría">⠿</span>` : ''}${x.has ? `<span onclick="togglePlan('${esc(n.id)}')" class="inline-block w-4 text-slate-400 hover:text-cyan-300 cursor-pointer select-none" title="${planCollapsed.has(n.id) ? 'Desplegar' : 'Plegar'}">${planCollapsed.has(n.id) ? '▸' : '▾'}</span>` : '<span class="inline-block w-4"></span>'}${numEdt('n:' + n.id)}<span onclick="goNode('${esc(n.id)}')" class="cursor-pointer hover:underline font-bold" title="Ir al nodo">${esc(n.name)}</span>${E ? ` <span onclick="openAct('','task','${esc(n.id)}')" class="text-cyan-400 cursor-pointer hover:text-cyan-300" title="Añadir actividad a este nodo">＋</span>${botonesSangria('n:' + n.id)}` : ''}</div>
                        <div class="relative flex-1 h-full" data-t0="${t0}" data-tn="${t1 - t0}">${bar}${ms}${own}</div></div>`;
                }
                const i = x.i, r = sch.res[i.id], ms = i.type === 'ms';
                const who = (i.res || []).map(n => {
                    const o = ri[n], me = o && o.list.find(y => y.i === i), a = allocOf(i, n), over = !isSub(n) && !ms && o && me && isOver(o, me), txt = esc(n) + (a !== 100 ? ' ' + a + '%' : '');
                    return over ? `<span onclick="showOverlap(event,'${esc(i.id)}','${esc(n)}')" title="Sobrecarga: pulsa para ver las tareas solapadas" class="text-red-400 font-bold underline decoration-dotted cursor-pointer">${txt}</span>` : `<span class="${isHire(n) ? 'text-amber-300' : isSub(n) ? 'text-violet-300' : ''}">${txt}</span>`;
                }).join(', ') || ((i.pr || 0) < 100 && !i.sinRec && pbsWho(i) ? `<span class="text-slate-500 italic" title="Responsable en la PBS: la actividad no tiene recursos asignados en la planificación">${esc(pbsWho(i))} (PBS)</span>` : '');
                const dateTxt = ms ? esc(fromDay(r.s)) + (r.late ? ` ⚠ +${r.lateDays} d háb.` : '') : '';
                const pctTxt = !ms && (LB || r.tramos) && (i.pr || 0) > 0 ? `<span data-pct class="font-bold ${r.crit ? 'text-red-400' : r.hecha ? 'text-green-400' : 'text-cyan-300'}">${Math.round(i.pr)}%</span>` : '';   // con media barra o con tramos, el % va fuera
                const confTxt = !ms && r.conflicto ? `<span data-conflicto class="text-amber-300 font-bold" title="Empezó antes de que acabara su predecesora">⚠ ${r.conflicto} d</span>` : '';
                const label = dateTxt || who || pctTxt || confTxt ? `<span class="absolute top-2.5 text-[9px] ${r.late ? 'text-red-400' : 'text-slate-400'} whitespace-nowrap" style="${pos(ms ? r.s + 1 : r.e) > 76 && pos(r.s) > 38 ? `right:calc(${100 - pos(r.s)}% + ${ms ? 12 : E ? 14 : 5}px)` : `left:calc(${pos(ms ? r.s + 1 : r.e)}% + ${ms ? 12 : E ? 14 : 5}px)`}">${confTxt}${confTxt && (pctTxt || dateTxt || who) ? ' · ' : ''}${pctTxt}${pctTxt && (dateTxt || who) ? ' · ' : ''}${dateTxt}${dateTxt && who ? ' · ' : ''}${who ? '👤 ' + who : ''}</span>` : '';
                const bar = ms
                    ? `<div ${E ? `data-msdrag="plan" data-id="${esc(i.id)}" data-d="${r.s}" ` : ''}class="absolute ${LB ? 'top-1 w-2.5 h-2.5' : 'top-2.5 w-3 h-3'} rotate-45 ${r.late ? 'bg-red-500' : r.crit ? 'bg-amber-400' : 'bg-cyan-400'} border ${ancla(i) ? 'border-white ring-1 ring-cyan-300' : 'border-slate-900'} ${E ? 'cursor-grab' : ''}" style="left:calc(${pos(r.s)}% - 6px);touch-action:none" title="${esc(i.name)} · ${esc(fromDay(r.s))}${ancla(i) ? ` · anclado a ${esc(anclaTxt(i))}` : ''}"></div>`
                    : `<div class="absolute top-2 ${LB ? 'h-2' : 'h-4'} ${r.tramos ? '' : `rounded border ${colBar(r).caja} overflow-hidden`} cursor-grab" data-drag="move" data-id="${esc(i.id)}" data-s="${r.s}" data-e="${r.e}" style="left:${pos(r.s)}%;width:${Math.max(pos(r.e) - pos(r.s), 0.6)}%;touch-action:none" title="${esc(i.name)} · ${esc(fromDay(r.s))} → ${esc(fromDay(r.e - 1))} · ${r.ef - r.es} d háb. · peso ${i.w ?? 1} · holgura ${r.slack} d${esc(tipFija(r))} · arrastra para mover${r.tramos ? ' (por la raya entre tramos; un tramo se arrastra solo)' : ''}; ${r.tramos ? 'tira de los bordes de cada tramo para alargarlo o acortarlo' : 'tira de los bordes para alargar o acortar'}">${marcaFija(r)}${r.tramos ? bloquesTramos(i, r) : `<div class="h-full ${colBar(r).relleno} pointer-events-none" style="width:${i.pr || 0}%"></div>`}${r.tramos ? '' : '<div data-drag="l" class="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-white/25 hover:bg-white/60"></div><div data-drag="r" class="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize bg-white/25 hover:bg-white/60"></div>'}</div>${r.tramos || LB ? '' : pctLbl(pos(r.s), Math.max(pos(r.e) - pos(r.s), 0.6), i.pr || 0)}`;
                return `<div ${E ? `onclick="if(!window.__pdrag)openAct('${esc(i.id)}')"` : ''} class="group relative flex items-center border-b border-slate-800/60 h-8 ${E ? 'cursor-pointer hover:bg-slate-800/40' : ''}" data-fila="a:${esc(i.id)}">
                    <div class="shrink-0 self-stretch flex items-center whitespace-nowrap text-xs ${ms ? 'text-cyan-300' : 'text-slate-300'} sticky left-0 z-30 overflow-hidden bg-slate-900" title="${esc(i.name)}" style="margin-bottom:-1px;padding-bottom:1px;width:var(--lw);padding-left:${x.d * 10 + 12}px${CP ? ';padding-right:' + (LB ? 22 : 18) + 'ch' : ''}">${E ? `<span data-actdrag="${esc(i.id)}" tabindex="0" class="cursor-grab select-none text-slate-500 hover:text-cyan-300 mr-1 outline-none focus:text-cyan-300" title="Arrastra arriba o abajo para reordenar, o sobre otro nodo para llevarla allí${ms ? '' : ' · Tab / Mayús+Tab: sangrar / quitar sangría'}">⠿</span>` : ''}${numEdt(i.id)}${ms ? '◆ ' : ''}<span class="inline-flex flex-col min-w-0 leading-tight"><span onclick="event.stopPropagation();goNode('${esc(i.nodeId)}')" class="cursor-pointer hover:underline truncate" title="Ir al nodo: ${esc((globalNodes[i.nodeId] || {}).name || '')}">${esc(i.name)}</span>${(i.pred || []).length ? `<button type="button" data-predchip="${esc(i.id)}" onclick="event.stopPropagation();verPreds(event,'${esc(i.id)}')" class="w-fit text-[9px] text-slate-500 hover:text-cyan-300 leading-tight" title="${esc(predsTitulo(i, byId))} · pulsa para verlas e ir a ellas">← ${i.pred.length}</button>` : ''}</span>${CP ? colPred(i) : ''}${LB ? celdaDesvio(i) : ''}${E && !ms ? botonesSangria('a:' + i.id) : ''}</div>
                    <div class="relative flex-1 h-full" data-t0="${t0}" data-tn="${t1 - t0}">${LB ? barraLb(i) : ''}${bar}${E && !ms ? asas(i, r) : ''}${marcaLimite(i, r)}${label}</div></div>`;
            }).join('');
            const names = new Set(sItems.flatMap(i => i.res || [])), nOver = [...names].reduce((s, n) => s + (ri[n] ? ri[n].over : 0), 0);
            const resRows = Object.entries(ri).filter(([n]) => names.has(n)).sort((a, b) => b[1].effort - a[1].effort).map(([n, o]) => `<tr class="border-t border-slate-700"><td class="py-1 pr-2 ${o.over ? 'text-red-400 font-bold' : isHire(n) ? 'text-amber-300' : isSub(n) ? 'text-violet-300' : 'text-white'}">${esc(n)}</td><td class="text-right font-mono">${o.n}</td><td class="text-right font-mono">${+o.effort.toFixed(1)} d·p</td><td class="text-right font-mono ${o.peak > 100.001 ? 'text-red-400' : ''}">${o.peak}%</td><td class="pl-3 ${o.over ? 'text-red-400' : 'text-green-400'}">${o.over ? o.over + ' día(s) en sobrecarga' : 'sin sobrecarga'}</td></tr>`).join('');
            const nHires = new Set(items.flatMap(i => (i.res || []).filter(isHire))).size;
            return tools + kpis + `
                <div id="gantt-scroll" class="overflow-x-auto bg-slate-900 border border-slate-800 rounded-lg py-3 pr-3" data-hoy="${now > t0 && now < t1 ? (now - t0) / (t1 - t0) : ''}" data-lw="${lw}" style="--lw:${lw}ch">
                    <div style="${ppd ? `width:calc(var(--lw) + ${Math.round((t1 - t0) * ppd)}px)` : `min-width:max(680px, calc(var(--lw) + 480px))`}">
                        <div class="relative flex h-6 text-[10px] text-slate-500"><div class="shrink-0 sticky left-0 z-40 bg-slate-900 text-xs" style="width:var(--lw)"><div data-lwdrag tabindex="0" role="separator" aria-orientation="vertical" aria-label="Ancho de la columna de nombres" title="Arrastra para cambiar el ancho de los nombres (← → con el teclado) · doble clic: ancho automático" class="absolute top-0 -right-1 w-2 cursor-col-resize z-40 hover:bg-cyan-400/40 focus:bg-cyan-400/40 outline-none" style="height:${rows.length * RH + 24}px;touch-action:none"></div>${LB ? '<span class="absolute right-2 bottom-1 text-[10px] text-slate-500" title="Retraso del fin respecto a la línea base, en días hábiles">Desvío</span>' : ''}${CP ? `<span class="absolute ${LB ? 'right-10' : 'right-2'} bottom-1 text-[10px] text-slate-500" title="Predecesoras por número EDT (FI fin-inicio salvo que se diga; desfase en días hábiles)">Pred.</span>` : ''}</div><div class="relative flex-1">${ticks.map((t, n) => n % k ? '' : `<span class="absolute whitespace-nowrap ${t.fuerte ? 'text-slate-300 font-bold' : ''}" style="left:${pos(t.t)}%;padding-left:2px">${t.l}</span>`).join('')}</div></div>
                        <div class="relative">
                            <div data-fondo class="absolute inset-y-0 pointer-events-none" style="left:var(--lw);right:0">${grid}</div>
                            ${body}
                            <svg data-lineas="${esc(JSON.stringify(deps))}" data-rh="${RH}" class="absolute" style="left:var(--lw);top:0;height:${rows.length * RH}px;width:calc(100% - var(--lw));z-index:5;pointer-events:none;overflow:visible"></svg>
                        </div>
                    </div>
                </div>
                <div class="text-[10px] text-slate-500 mt-2">Cada nodo resume la planificación de todo lo que cuelga de él (barra gris, relleno = avance) · ◆ = hito del nodo, en su fila (borde blanco = anclado a una tarea; ámbar = crítico; rojo = pasa de su fecha) · días hábiles (L-V menos el calendario laboral; no laborables sombreados) · barra cian = actividad (rojo = ruta crítica) · flechas según «Dependencias» (en Selección, pasa el ratón por una actividad; ← N = sus predecesoras, púlsalo) · <span class="text-red-400">recurso en rojo</span> = sobrecarga (púlsalo) · <span class="text-amber-300">ámbar</span> = contratación propuesta${E ? ' · pulsa una actividad para editarla, ＋ para añadir a un nodo' : ''}</div>
                <div class="mt-5 bg-slate-900 border border-slate-800 rounded-lg p-4">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div class="text-slate-400 text-xs font-bold tracking-widest uppercase">Recursos${nOver ? ` · <span class="text-red-400">${nOver} día(s) en sobrecarga</span>` : ''}</div>
                        <div class="flex gap-2">${nHires ? `<button onclick="openHires()" class="${tb('border-amber-500 text-amber-300')}">VER CONTRATACIONES (${nHires})</button>` : ''}<button onclick="proposeAlloc()" class="${tb('border-slate-600 text-cyan-400')}">PROPONER REPARTO POR PESO</button></div>
                    </div>
                    ${resRows ? `<div class="overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[420px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Recurso</th><th class="text-right font-normal">Tareas</th><th class="text-right font-normal">Esfuerzo</th><th class="text-right font-normal">Pico</th><th class="text-left font-normal pl-3">Estado</th></tr></thead><tbody>${resRows}</tbody></table></div>` : '<div class="text-slate-500 text-xs italic">Ninguna actividad tiene recursos asignados.</div>'}
                    <div class="text-[10px] text-slate-500 mt-2">Esfuerzo = días hábiles × dedicación (%) de cada tarea. Hay sobrecarga cuando la suma de dedicaciones de una persona supera el 100 % en un día.</div>
                </div>`;
        }
        function renderPlan() {
            const el = document.getElementById('plan-container');
            if (!el) return;
            el.innerHTML = `<div class="flex flex-wrap items-center gap-2 mb-4"><h2 class="text-xl font-bold text-white mr-2">Planificación · todos los nodos</h2>${helpBtn('planificacion')}</div>` + planHTML(null);
            pintarLineas();
        }
        // Gantt del nodo = planificación del nodo y de todo lo que cuelga de él
        function showNodePlan(id) {
            const n = globalNodes[id];
            if (!n) return;
            ganttOf = id;
            hideMsBubble();
            const box = document.getElementById('dashboard-content');
            box.className = 'h-full';
            box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><div><div class="text-cyan-500 text-xs font-bold tracking-widest uppercase">Gantt y planificación</div><h2 class="text-xl font-bold text-white">${esc(n.name)}</h2></div>
                <button onclick="renderDashboard('${esc(id)}')" class="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-400 text-xs font-bold px-3 py-2 rounded">← VOLVER AL DETALLE</button></div>` + planHTML(id);
            pintarLineas();
        }
        function showGantt(id) { showNodePlan(id); }
        // Dibuja las dependencias en píxeles: un tramo corto (8 px) hacia fuera del extremo de salida, codo, y entrada en horizontal
        // con la punta de la flecha en el extremo de llegada (en un hito, en el borde del rombo). Si el destino queda detrás, rodea
        // por el borde entre filas. Al pasar el ratón se resalta y su título dice tipo, actividades y desfase.
        function pintarLineas() {
            document.querySelectorAll('svg[data-lineas]').forEach(svg => {
                let deps; try { deps = JSON.parse(svg.dataset.lineas || '[]'); } catch (e) { return; }
                // Encima exactamente del calendario de las filas (no con unidades ch: dependen del tamaño de letra)
                const caja = svg.parentElement.getBoundingClientRect(), cal = svg.parentElement.querySelector('[data-tn]');
                const fondo = svg.parentElement.querySelector(':scope > [data-fondo]');
                if (cal) { const c = cal.getBoundingClientRect(); svg.style.left = (c.left - caja.left) + 'px'; svg.style.width = c.width + 'px';
                    if (fondo) { fondo.style.left = (c.left - caja.left) + 'px'; fondo.style.width = c.width + 'px'; fondo.style.right = 'auto'; } }
                const W = svg.getBoundingClientRect().width, RH = +svg.dataset.rh || 32, S = 8, f = n => Math.round(n * 10) / 10;
                const modo = planDeps(), foco = modo === 'sel' ? window.__depFoco || null : null;
                const llega = d => d.k.endsWith('>' + foco), suya = d => foco && (llega(d) || d.k.startsWith(foco + '>'));
                const vis = deps.filter(d => modo === 'todas' || (modo === 'crit' && d.crit) || suya(d));
                // Selección: se atenúa el calendario de todas las filas menos la enfocada y las que enlaza
                const sc = svg.closest('#gantt-scroll'), rel = new Set(foco ? [foco, ...vis.flatMap(d => d.k.split('>'))] : []);
                if (sc) { sc.classList.toggle('dep-foco', !!foco); sc.querySelectorAll('[data-rel]').forEach(x => x.removeAttribute('data-rel'));
                    rel.forEach(id => { const x = sc.querySelector(`[data-fila="a:${CSS.escape(id)}"]`) || sc.querySelector(`[data-hito="${CSS.escape(id)}"]`)?.closest('[data-fila]'); if (x) x.dataset.rel = ''; }); }
                svg.innerHTML = vis.map(d => {
                    const d1 = d.sale === 'inicio' ? -1 : 1, e2 = d.llega === 'inicio' ? -1 : 1;   // lado por el que sale; lado por el que llega
                    const x1 = d.x1 / 100 * W + d1 * d.m1, x2 = d.x2 / 100 * W + e2 * d.m2, a = x1 + d1 * S, b = x2 + e2 * S;
                    const directo = e2 < 0 ? a <= b : a >= b, yb = d.y1 < d.y2 ? d.fy : d.fy + RH;
                    const pts = directo ? [[x1, d.y1], [a, d.y1], [a, d.y2], [x2, d.y2]] : [[x1, d.y1], [a, d.y1], [a, yb], [b, yb], [b, d.y2], [x2, d.y2]];
                    const P = l => l.map(([x, y]) => f(x) + ',' + f(y)).join(' '), toque = pts.map(p => p.slice()); toque[0][0] += d1 * 4; toque[toque.length - 1][0] += e2 * 4;
                    const col = foco ? (llega(d) ? 'rgb(var(--c-cyan-400))' : 'rgb(var(--c-slate-400))') : d.crit ? 'rgb(var(--c-red-500))' : 'rgb(var(--c-slate-500))';
                    return `<g data-dep="${esc(d.k)}" data-tipo="${d.t}" data-sale="${d.sale}" data-llega="${d.llega}" class="dep" style="--dep:${col}"><title>${esc(d.txt)}</title>`
                        + `<polyline points="${P(toque)}" fill="none" stroke="transparent" stroke-width="7" style="pointer-events:stroke"/>`
                        + `<polyline class="dep-l" points="${P(pts)}" fill="none" stroke-width="1.2"/>`
                        + `<polygon class="dep-f" points="${P([[x2, d.y2], [x2 + e2 * 6, d.y2 - 3.5], [x2 + e2 * 6, d.y2 + 3.5]])}"/></g>`;
                }).join('');
            });
        }
        window.addEventListener('resize', () => { clearTimeout(window.__lineasT); window.__lineasT = setTimeout(pintarLineas, 120); });
        function showCritical(scopeId) {
            const gp = gplan(), sch = schedule(gp), ids = new Set((scopeId && globalNodes[scopeId] ? allNodes(globalNodes[scopeId]) : treeRoots.flatMap(allNodes)).map(n => n.id));
            const list = gp.items.filter(i => ids.has(i.nodeId) && sch.res[i.id].crit).sort((a, b) => sch.res[a.id].es - sch.res[b.id].es);
            document.getElementById('list-title').textContent = `Ruta crítica (${list.length})`;
            document.getElementById('list-body').innerHTML = list.length ? `<div class="text-xs text-slate-400">Actividades sin holgura: cualquier retraso en ellas retrasa el fin previsto.</div>` + list.map(i => {
                const r = sch.res[i.id], n = globalNodes[i.nodeId];
                return `<div class="bg-slate-900 border-l-4 border-red-500 rounded p-3"><div class="flex justify-between gap-2"><div class="font-bold text-white text-sm">${i.type === 'ms' ? '◆ ' : ''}${esc(i.name)}</div><div class="text-xs text-slate-300 whitespace-nowrap">${i.type === 'ms' ? esc(fromDay(r.s)) : esc(fromDay(r.s)) + ' → ' + esc(fromDay(r.e - 1))}</div></div>
                    <div class="text-[11px] text-slate-400 mt-1">${n ? 'Nodo: ' + esc(n.name) + ' · ' : ''}${i.type === 'ms' ? 'hito' : (r.ef - r.es) + ' d háb.'}${(i.res || []).length ? ' · 👤 ' + esc(i.res.join(', ')) : ''}</div></div>`;
            }).join('') : '<div class="text-slate-500 text-xs italic">No hay actividades en la ruta crítica.</div>';
            document.getElementById('list-modal').classList.remove('hidden');
        }

        // ----- Línea base: guardar con nombre (en la barra del Gantt) y borrar con confirmación
        function pedirNombreLineaBase(abrir = true) {
            const b = document.getElementById('plan-lb-nuevo'); if (!b) return;
            b.classList.toggle('hidden', !abrir); b.classList.toggle('flex', abrir);
            if (abrir) { const x = document.getElementById('plan-lb-nombre'); x.value = ''; x.focus(); }
        }
        function guardarLineaBaseUI() {
            const x = document.getElementById('plan-lb-nombre'), id = guardarLineaBase(x ? x.value : '');
            if (id) { elegirLineaBase(id); toast('Línea base guardada: ' + lineaBaseActiva().nombre); }
        }
        function confirmarBorrarLineaBase(id) {
            const l = (cur().lineasBase || []).find(x => x.id === id); if (!l) return;
            uiConfirm(`¿Borrar la línea base «${l.nombre}» (${l.fecha})? Se borra para todo el proyecto.`, () => borrarLineaBase(id));
        }
