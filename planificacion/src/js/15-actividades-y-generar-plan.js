        function nextItemId(type) {
            const pre = type === 'ms' ? 'H' : 'A', used = new Set(planItems().map(x => x.id));
            let k = used.size + 1;
            while (used.has(pre + k)) k++;
            return pre + k;
        }
        // Predecesoras: solo las del mismo nodo y las del nodo inmediatamente superior
        function predList(nodeId, it) {
            const n = globalNodes[nodeId], allowed = new Set([nodeId, n && n.parentId].filter(Boolean));
            const cands = planItems().filter(x => x !== it && allowed.has(x.nodeId));
            actCtx.others = cands.map(x => x.id);
            return cands.map((o, k) => {
                const p = ((it && it.pred) || []).find(x => x.id === o.id), nn = globalNodes[o.nodeId];
                return `<div class="flex items-center gap-2 text-xs"><input type="checkbox" id="ap-${k}" ${p ? 'checked' : ''} class="accent-cyan-500"><span class="flex-1 truncate text-slate-300">${o.type === 'ms' ? '◆ ' : ''}${esc(o.name)}${nn && o.nodeId !== nodeId ? ` <span class="text-slate-500">(${esc(nn.name)})</span>` : ''}</span><input id="al-${k}" type="number" value="${p ? p.lag : 0}" title="Retardo (días hábiles)" class="${INP} w-16"></div>`;
            }).join('') || '<div class="text-xs italic text-slate-500">No hay actividades en este nodo ni en el nodo superior.</div>';
        }
        function actNodeChanged() { document.getElementById('ac-preds').innerHTML = predList(document.getElementById('ac-node').value, null); }
        function openAct(id, newType, nodeId) {
            const it = id ? planItems().find(x => x.id === id) : null;
            if (id && !it) return;
            const type = it ? it.type : newType, allNodesList = treeRoots.flatMap(allNodes);
            if (!it && !allNodesList.length) return;
            const nid = it ? it.nodeId : (globalNodes[nodeId] ? nodeId : allNodesList[0].id);
            actCtx = { id: it ? it.id : null, type, nodeId: nid, others: [] };
            const sch = schedule(gplan()), r = it && sch.res[it.id];
            const lab = 'text-xs text-slate-400 flex flex-col gap-1', inp = INP + ' w-full text-sm';
            document.getElementById('act-title').textContent = it ? 'Editar · ' + it.name : type === 'ms' ? 'Nuevo hito' : 'Nueva actividad';
            document.getElementById('act-del').classList.toggle('hidden', !it);
            document.getElementById('act-err').textContent = '';
            document.getElementById('act-body').innerHTML = `
                <label class="${lab}">Nombre<input id="ac-name" value="${esc(it ? it.name : '')}" class="${inp}"></label>
                ${it ? `<div class="text-[10px] text-slate-500">Nodo: ${esc((globalNodes[nid] || {}).name || '')} · ID ${esc(it.id)}${r ? ` · programado ${fromDay(r.s)} → ${fromDay(type === 'ms' ? r.s : r.e - 1)} · holgura ${r.slack} d háb.${r.crit ? ' · RUTA CRÍTICA' : ''}` : ''}</div>`
                    : `<label class="${lab}">Nodo<select id="ac-node" onchange="actNodeChanged()" class="${inp}">${allNodesList.map(n => `<option value="${esc(n.id)}" ${n.id === nid ? 'selected' : ''}>${esc(n.type)} · ${esc(n.name)}</option>`).join('')}</select></label>`}
                <div class="grid grid-cols-2 gap-2">
                    <label class="${lab}">${type === 'ms' ? 'Fecha objetivo (opcional)' : 'Inicio (no antes de)'}<input id="ac-start" type="date" value="${esc(it ? it.start || '' : '')}" class="${inp}"></label>
                    ${type === 'ms' ? '' : `<label class="${lab}">Duración (días hábiles)<input id="ac-dur" type="number" min="1" value="${it ? it.dur : 5}" class="${inp}"></label>`}
                </div>
                ${type === 'ms' ? '' : `<div class="grid grid-cols-2 gap-2">
                    <label class="${lab}">Avance<select id="ac-pr" class="${inp}">${[0, 25, 50, 75, 100].map(v => `<option value="${v}" ${it && it.pr === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></label>
                    <label class="${lab}">Peso (reparte el esfuerzo)<input id="ac-w" type="number" min="0" step="0.05" value="${it && it.w !== undefined ? it.w : 1}" class="${inp}"></label></div>`}
                <div class="text-xs text-slate-400">${type === 'ms' ? 'Actividades de las que depende el hito' : 'Predecesoras (fin → inicio)'} · solo las de este nodo y del nodo superior · retardo en días hábiles</div>
                <div id="ac-preds" class="max-h-40 overflow-y-auto space-y-1 bg-slate-900 border border-slate-700 rounded p-2">${predList(nid, it)}</div>
                <div class="flex flex-wrap items-center justify-between gap-2"><div class="text-xs text-slate-400">Recursos${type === 'ms' ? '' : ' y % de dedicación diaria'}</div>${type === 'ms' ? '' : `<button onclick="closeAct();proposeAlloc()" class="px-3 py-1 rounded border border-cyan-600 text-cyan-300 hover:bg-slate-700 text-[11px] font-bold">PROPONER REPARTO</button>`}</div>
                <div class="space-y-1">${team.map((m, k) => `<div class="flex items-center gap-2 text-xs text-slate-300"><label class="flex items-center gap-2 flex-1"><input type="checkbox" id="ar-${k}" ${it && (it.res || []).includes(m.name) ? 'checked' : ''} class="accent-cyan-500">${esc(m.name)}</label>${type === 'ms' ? '' : `<input id="aa-${k}" type="number" min="1" max="100" value="${it ? allocOf(it, m.name) : 100}" title="% de dedicación" class="${INP} w-16"><span class="text-slate-500">%</span>`}</div>`).join('') || '<span class="italic text-[10px] text-slate-500">Añade personas en ⚙ CONFIGURACIÓN → EQUIPO</span>'}
                <label class="flex items-center gap-2 text-xs text-violet-300"><input type="checkbox" id="ar-sub" ${it && (it.res || []).includes(SUBC) ? 'checked' : ''} class="accent-violet-500">🤝 ${SUBC} (capacidad externa, sin límite)</label>
                ${it && (it.res || []).filter(isHire).length ? `<div class="text-[11px] text-amber-300">Contratación propuesta: ${esc((it.res || []).filter(isHire).join(', '))}</div>` : ''}</div>`;
            document.getElementById('act-modal').classList.remove('hidden');
        }
        function closeAct() { document.getElementById('act-modal').classList.add('hidden'); }
        function saveAct() {
            const g = id => { const e = document.getElementById(id); return e ? e.value : ''; }, ch = id => { const e = document.getElementById(id); return !!(e && e.checked); };
            const name = cleanText(g('ac-name'));
            if (!name) { document.getElementById('act-err').textContent = 'Indica un nombre.'; return; }
            const all = planItems(), type = actCtx.type, old = actCtx.id ? all.find(x => x.id === actCtx.id) : null;
            const nodeId = old ? old.nodeId : (g('ac-node') || actCtx.nodeId), id = old ? old.id : nextItemId(type);
            const pred = [];
            actCtx.others.forEach((oid, k) => { if (ch('ap-' + k)) pred.push({ id: oid, lag: parseInt(g('al-' + k)) || 0 }); });
            ((old && old.pred) || []).filter(p => !actCtx.others.includes(p.id)).forEach(p => pred.push(p));
            const keep = ((old && old.res) || []).filter(x => !team.some(m => m.name === x) && !isSub(x)), alloc = {};
            keep.forEach(x => { alloc[x] = allocOf(old, x); });
            team.forEach((m, k) => { if (ch('ar-' + k)) alloc[m.name] = Math.min(100, Math.max(1, parseInt(g('aa-' + k)) || 100)); });
            if (ch('ar-sub')) alloc[SUBC] = 100;
            const res = team.filter((m, k) => ch('ar-' + k)).map(m => m.name).concat(keep, ch('ar-sub') ? [SUBC] : []), w = parseFloat(g('ac-w'));
            const item = Object.assign({}, old || {}, { id, nodeId, name, type, start: toDay(g('ac-start')) !== null ? g('ac-start') : '', dur: type === 'ms' ? 0 : Math.max(1, Math.round(parseFloat(g('ac-dur'))) || 1), pred, res, alloc, w: type === 'ms' ? 1 : (isNaN(w) ? 1 : Math.max(0, w)), pr: type === 'ms' ? 0 : snapPr(g('ac-pr')) });
            const items = old ? all.map(x => x === old ? item : x) : [...all, item];
            if (schedule({ start: cur().planStart || '', items }).cyc) { document.getElementById('act-err').textContent = 'Esas predecesoras crean una dependencia circular.'; return; }
            const arr = nodeItems(nodeId);
            if (old) arr[arr.indexOf(old)] = item; else arr.push(item);
            if (item.tk && itemToTask(item)) commitTaskEdits(); else dbSave();
            closeAct(); refreshPlanView();
        }
        function delAct() {
            const id = actCtx && actCtx.id;
            if (!id) return;
            const it = planItems().find(x => x.id === id), x = it && it.tk && taskOf(it);
            if (x) { // la actividad de una tarea es la tarea: se borra en la PBS
                uiConfirm(`«${x.t.text}» es una tarea de «${x.n.name}» en la PBS. ¿Eliminar la tarea? También desaparece de la planificación.`, () => {
                    closeAct(); update(x.n.id, n => { n.tasks.splice(n.tasks.indexOf(x.t), 1); normW(n.tasks); }); refreshPlanView();
                });
                return;
            }
            Object.keys(nodePlans()).forEach(nid => { nodePlans()[nid] = nodePlans()[nid].filter(x => x.id !== id); });
            planItems().forEach(i => { i.pred = (i.pred || []).filter(p => p.id !== id); });
            dbSave(); closeAct(); refreshPlanView();
        }

        // ----- Generar actividades desde las tareas de la PBS o importar un CSV, para un nodo
        function planFromNode(nodeId, sub) {
            const root = globalNodes[nodeId], items = [];
            if (!root) return items;
            (sub ? allNodes(root) : [root]).forEach(n => {
                const s = toDay(n.start), e = toDay(n.due), span = s !== null && e !== null && e >= s ? Math.max(1, countWork(s, e)) : 10, start = s !== null ? n.start : '';
                const who = n.owner ? [n.owner] : n.team.slice(0, 1);
                if (n.tasks.length) n.tasks.forEach(t => items.push({ id: t.id, tk: true, nodeId: n.id, name: cleanText(t.text), type: 'task', start: t.s || start, dur: t.s && t.e && toDay(t.s) !== null && toDay(t.e) !== null && toDay(t.e) >= toDay(t.s) ? Math.max(1, countWork(toDay(t.s), toDay(t.e))) : span, pred: [], res: (t.pr || 0) >= 100 ? [] : t.o ? [t.o] : who, pr: t.pr || 0, w: t.w }));
                else items.push({ id: n.id + '-A', nodeId: n.id, name: cleanText(n.name), type: 'task', start, dur: span, pred: [], res: who, pr: snapPr(pctOf(agg(n)) ?? n.progress), w: 1 });
            });
            return items;
        }
        function parsePlanCsv(txt, defNode) {
            const items = [];
            csvRows(txt).forEach((r, k) => {
                const c = r.cells;
                if (k === 0 && /^id$/i.test(c[0])) return;
                const ms = /^(m|ms|milestone|hito)/i.test(c[2] || '');
                let id = c[0] || 'A' + (items.length + 1);
                while (items.some(x => x.id === id)) id += '_';
                const res = [], alloc = {};
                listIn(c[6]).forEach(x => { const m = x.match(/^(.+?)(?::(\d+))?$/); res.push(m[1]); if (m[2]) alloc[m[1]] = Math.min(100, Math.max(1, parseInt(m[2]))); });
                const w = numIn(c[8], false), sd = dateIn(c[3]);
                items.push({ id, nodeId: globalNodes[c[9]] ? c[9] : defNode, name: clean(c[1] || id), type: ms ? 'ms' : 'task', start: sd || '', dur: ms ? 0 : Math.max(1, Math.round(numIn(c[4], false)) || 1),
                    pred: listIn(c[5]).map(x => { const m = x.match(/^(.+?)(?::(-?\d+))?$/); return { id: m[1], lag: m[2] ? parseInt(m[2]) : 0 }; }),
                    res, alloc, pr: ms ? 0 : snapPr(c[7]), w: w === null || isNaN(w) ? 1 : Math.max(0, w) });
            });
            return items;
        }
        function exportPlanCsv(scopeId) {
            const nodes = scopeId && globalNodes[scopeId] ? allNodes(globalNodes[scopeId]) : treeRoots.flatMap(allNodes), ids = new Set(nodes.map(n => n.id));
            const list = planItems().filter(i => ids.has(i.nodeId));
            const csv = 'ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\n' + list.map(i => [i.id, i.name, i.type === 'ms' ? 'Milestone' : 'Task', i.start || '', i.type === 'ms' ? 0 : i.dur,
                (i.pred || []).map(x => x.id + (x.lag ? ':' + x.lag : '')).join('|'), (i.res || []).map(n => n + (allocOf(i, n) < 100 ? ':' + allocOf(i, n) : '')).join('|'), i.pr || 0, i.w ?? 1, i.nodeId].map(cellOut).join(';')).join('\n');
            document.getElementById('list-title').textContent = 'Planificación en CSV' + (scopeId && globalNodes[scopeId] ? ' · ' + globalNodes[scopeId].name : '');
            txtName = 'planificacion-' + today() + '.csv';
            document.getElementById('list-body').innerHTML = `<div class="text-xs text-slate-400">Copia este texto o pégalo en «Generar / importar». Duraciones en días hábiles.</div><textarea id="txt-out" readonly onclick="this.select()" class="w-full h-72 bg-slate-950 border border-slate-700 p-3 text-slate-300 text-xs rounded font-mono resize-none">${esc(csv)}</textarea>
                <div class="flex items-center gap-2 mt-2"><button onclick="copyTxt()" class="${ADD_BTN}">COPIAR</button><button onclick="saveFile(txtName, document.getElementById('txt-out').value)" class="${ADD_BTN}">DESCARGAR .CSV</button><span id="txt-ok" class="text-xs text-green-400"></span></div>`;
            document.getElementById('list-modal').classList.remove('hidden');
        }
        function applyPlanToPbs(scopeId) {
            const nodes = scopeId && globalNodes[scopeId] ? allNodes(globalNodes[scopeId]) : treeRoots.flatMap(allNodes);
            uiConfirm('Se escribirán en los nodos las fechas de inicio y fin planificadas (primer y último día hábil de sus actividades). ¿Continuar?', () => {
                const gp = gplan(), sch = schedule(gp);
                nodes.forEach(n => {
                    const own = (nodePlans()[n.id] || []).map(i => sch.res[i.id]);
                    if (!own.length) return;
                    n.start = fromDay(Math.min(...own.map(r => r.s)));
                    n.due = fromDay(Math.max(...own.map(r => r.e - 1)));
                });
                persist(); refreshPlanView();
            });
        }
        function openGen(nodeId) {
            const nodes = treeRoots.flatMap(allNodes);
            if (!nodes.length) return;
            document.getElementById('gn-node').innerHTML = nodes.map(x => `<option value="${esc(x.id)}" ${x.id === nodeId ? 'selected' : ''}>${esc(x.type)} · ${esc(x.name)}</option>`).join('');
            document.getElementById('gn-src').value = 'tasks';
            document.getElementById('gn-mode').value = 'add';
            document.getElementById('gn-csv').value = '';
            document.getElementById('gn-err').textContent = '';
            genSrcChange();
            document.getElementById('gen-modal').classList.remove('hidden');
        }
        function closeGen() { document.getElementById('gen-modal').classList.add('hidden'); }
        function genSrcChange() {
            const v = document.getElementById('gn-src').value;
            document.getElementById('gn-tasks').classList.toggle('hidden', v !== 'tasks');
            document.getElementById('gn-csvbox').classList.toggle('hidden', v !== 'csv');
        }
        function runGen() {
            const g = id => document.getElementById(id), nodeId = g('gn-node').value, csv = g('gn-src').value === 'csv', replace = g('gn-mode').value === 'replace';
            const items = (csv ? parsePlanCsv(g('gn-csv').value, nodeId) : planFromNode(nodeId, g('gn-sub').checked)).filter(i => csv || !i.tk);
            if (!csv && replace) { // rehacer desde la PBS: fuera lo añadido a mano; las actividades de tareas se rehacen desde sus tareas
                (g('gn-sub').checked ? allNodes(globalNodes[nodeId]) : [globalNodes[nodeId]]).forEach(n => { nodePlans()[n.id] = []; delete (cur().seeded || {})[n.id + '-A']; });
                syncTaskPlan(false); persist(); closeGen(); refreshPlanView(); return;
            }
            if (!items.length) { g('gn-err').textContent = csv ? 'El CSV no contiene actividades.' : 'El nodo no tiene tareas ni subniveles de los que generar actividades.'; return; }
            if (replace) new Set(items.map(i => i.nodeId)).forEach(id => { nodePlans()[id] = []; });
            const used = new Set(planItems().map(i => i.id)), map = {};
            items.forEach(i => { const o = i.id; while (used.has(i.id)) i.id += '_'; used.add(i.id); map[o] = i.id; });
            items.forEach(i => { i.pred = (i.pred || []).map(p => ({ id: map[p.id] || p.id, lag: p.lag })).filter(p => used.has(p.id) && p.id !== i.id); nodeItems(i.nodeId).push(i); });
            dbSave(); closeGen(); refreshPlanView();
        }
