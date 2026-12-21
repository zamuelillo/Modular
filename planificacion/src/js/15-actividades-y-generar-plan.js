        function nextItemId(type) {
            const pre = type === 'ms' ? 'H' : 'A', used = new Set(planItems().map(x => x.id));
            let k = used.size + 1;
            while (used.has(pre + k)) k++;
            return pre + k;
        }
        // Predecesoras: cualquier actividad de la PBS (en el orden del árbol); las circulares se rechazan al guardar
        const TITULO_TIPO = { FI: 'Fin → inicio', II: 'Inicio → inicio', FF: 'Fin → fin', IF: 'Inicio → fin' };
        // Predecesoras de toda la PBS agrupadas por nodo (en el orden del árbol); por cada una: tipo, desfase y, con tramos,
        // el tramo de la predecesora del que sale (#ad-k) y el tramo propio al que llega (#aa2-k).
        function predList(nodeId, it, sinAncla = null) {
            const orden = {}; treeRoots.flatMap(allNodes).forEach((n, k) => { orden[n.id] = k; });
            const cands = planItems().filter(x => x !== it).sort((a, b) => (orden[a.nodeId] ?? 1e9) - (orden[b.nodeId] ?? 1e9));
            actCtx.others = cands.map(x => x.id);
            let grupo = null; const act = [];
            const cand = cands.map((o, k) => {
                const p = o.id === sinAncla ? null : ((it && it.pred) || []).find(x => x.id === o.id), nn = globalNodes[o.nodeId], tq = tramosDe(o), t = tipoDep(p);
                const nodo = `<span data-nodo class="text-[10px] text-slate-500 truncate max-w-[8rem] ${p ? '' : 'hidden'}">${esc(nn ? nn.name : o.nodeId)}</span>`;
                const cab = o.nodeId !== grupo ? `<div data-grupo="${esc(o.nodeId)}" class="text-[10px] uppercase tracking-wide text-slate-500 pt-1">${esc(nn ? nn.name : o.nodeId)}${o.nodeId === nodeId ? ' · este nodo' : ''}</div>` : '';
                grupo = o.nodeId;
                const fila = `<div data-pred="${k}" data-grupo-de="${esc(o.nodeId)}" data-q="${esc((o.name + ' ' + (nn ? nn.name : '') + ' ' + o.id).toLowerCase())}" class="flex flex-wrap items-center gap-2 text-xs"><input type="checkbox" id="ap-${k}" ${p ? 'checked' : ''} onchange="moverPred(this)" class="accent-cyan-500"><span class="flex-1 min-w-[8rem] truncate text-slate-300" title="${esc(o.name)}">${o.type === 'ms' ? '◆ ' : ''}${esc(o.name)}</span>${nodo}`
                    + `<select id="at-${k}" title="Tipo de relación" class="${INP} w-16">${TIPOS_DEP.map(x => `<option value="${x}" title="${TITULO_TIPO[x]}" ${x === t ? 'selected' : ''}>${x}</option>`).join('')}</select>`
                    + `<input id="al-${k}" type="number" value="${p ? p.lag : 0}" title="Desfase (días hábiles)" class="${INP} w-14">`
                    + (tq ? `<select id="ad-${k}" title="Desde el tramo de la predecesora" class="${INP} w-28"><option value="">tarea entera</option>${tq.map(x => `<option value="${esc(x.id)}" ${p && p.de === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>` : '')
                    + `<select id="aa2-${k}" data-a="${esc((p && p.a) || '')}" title="Aplica al tramo de esta actividad" class="${INP} w-28 ${actCtx.tramos ? '' : 'hidden'}">${opcionesA((p && p.a) || '')}</select></div>`;
                if (p) { act.push(fila); return cab; }   // la activa va arriba; aquí queda la cabecera de su nodo para cuando se quite
                return cab + fila;
            }).join('');
            if (!cands.length) return '<div class="text-xs italic text-slate-500">No hay otras actividades.</div>';
            return `<div id="ac-pact" class="space-y-1">${act.join('')}<div data-pvacio class="text-xs italic text-slate-500 ${act.length ? 'hidden' : ''}">Sin predecesoras.</div></div>`
                + `<details id="ac-padd" class="mt-2 border-t border-slate-700 pt-1"><summary class="cursor-pointer text-[11px] font-bold text-cyan-300">＋ AÑADIR O QUITAR PREDECESORAS</summary>`
                + `<input id="ac-pbus" oninput="filtrarPreds()" placeholder="Buscar actividad o nodo…" class="${INP} w-full text-xs my-1"><div id="ac-pcand" class="max-h-48 overflow-y-auto space-y-1">${cand}</div></details>`;
        }
        // Marcar o desmarcar una predecesora la lleva a la lista de activas (arriba, con su nodo) o la devuelve a su nodo
        function moverPred(c) {
            const f = c.closest('[data-pred]'), act = document.getElementById('ac-pact');
            if (c.checked) act.insertBefore(f, act.querySelector('[data-pvacio]'));
            else { const h = document.querySelector(`#ac-pcand [data-grupo="${CSS.escape(f.dataset.grupoDe)}"]`); if (h) h.after(f); }
            f.querySelector('[data-nodo]').classList.toggle('hidden', !c.checked);
            act.querySelector('[data-pvacio]').classList.toggle('hidden', !!act.querySelector('[data-pred]'));
            filtrarPreds();
        }
        function filtrarPreds() {
            const b = document.getElementById('ac-pbus'); if (!b) return;   // también oculta las cabeceras de nodo que se quedan sin actividades
            const q = (b.value || '').trim().toLowerCase(), vis = {};
            document.querySelectorAll('#ac-pcand [data-pred]').forEach(r => { const v = !q || r.dataset.q.includes(q); r.classList.toggle('hidden', !v); if (v) vis[r.dataset.grupoDe] = true; });
            document.querySelectorAll('#ac-pcand [data-grupo]').forEach(h => h.classList.toggle('hidden', !vis[h.dataset.grupo]));
        }
        // ----- Tramos en la ficha (actCtx.tramos mientras se edita; null = tarea continua)
        const opcionesA = sel => '<option value="">tarea entera</option>' + (actCtx.tramos || []).map(t => `<option value="${esc(t.id)}" ${t.id === sel ? 'selected' : ''}>${esc(t.nombre || t.id)}</option>`).join('');
        function htmlTramos() {
            const T = actCtx.tramos, btn = 'px-2 py-1 rounded border border-cyan-600 text-cyan-300 hover:bg-slate-700 text-[11px] font-bold', inp = INP + ' text-sm';
            if (!T) return `<div class="flex items-center justify-between gap-2 text-xs text-slate-400"><span>Tramos · diseño, pruebas, retrofits… con huecos entre medias</span><button onclick="dividirTramos()" class="${btn}">DIVIDIR EN TRAMOS</button></div>`;
            return `<div class="text-xs text-slate-400">Tramos · nombre · duración · hueco mínimo antes (días hábiles)</div>`
                + T.map((t, k) => `<div class="flex items-center gap-2"><input id="tr-n-${k}" value="${esc(t.nombre)}" oninput="tramosEditados()" class="${inp} flex-1"><input id="tr-d-${k}" type="number" min="1" value="${t.dur}" oninput="tramosEditados()" title="Duración (días hábiles)" class="${inp} w-16"><input id="tr-h-${k}" type="number" min="0" value="${k ? t.hueco : 0}" ${k ? '' : 'disabled'} oninput="tramosEditados()" title="Hueco mínimo antes del tramo (días hábiles)" class="${inp} w-16"><button onclick="quitarTramo(${k})" title="Quitar el tramo" class="text-slate-400 hover:text-red-400 px-1">✕</button></div>`).join('')
                + `<div class="flex items-center justify-between gap-2"><span id="tr-total" class="text-[11px] text-slate-500"></span><button onclick="anadirTramo()" class="${btn}">AÑADIR TRAMO</button></div>`;
        }
        function leerTramos() {
            (actCtx.tramos || []).forEach((t, k) => {
                const v = id => { const e = document.getElementById(id); return e ? e.value : null; };
                if (v('tr-n-' + k) !== null) t.nombre = v('tr-n-' + k);
                if (v('tr-d-' + k) !== null) t.dur = Math.max(1, Math.round(+v('tr-d-' + k)) || 1);
                if (k && v('tr-h-' + k) !== null) t.hueco = Math.max(0, Math.round(+v('tr-h-' + k)) || 0);
            });
        }
        function tramosEditados() {
            leerTramos();
            const T = actCtx.tramos, d = document.getElementById('ac-dur'), tot = document.getElementById('tr-total');
            if (d) { d.readOnly = !!T; d.classList.toggle('opacity-60', !!T); if (T) d.value = T.reduce((n, t, k) => n + (k ? t.hueco : 0) + t.dur, 0); }
            if (tot && T) tot.textContent = `Intervalo mínimo: ${d ? d.value : ''} d háb.`;
            document.querySelectorAll('#ac-preds select[id^="aa2-"]').forEach(sel => {
                const v = sel.value || sel.dataset.a; sel.innerHTML = opcionesA(v); sel.classList.toggle('hidden', !T);
            });
        }
        function pintarTramos() { const c = document.getElementById('ac-tramos'); if (c) c.innerHTML = htmlTramos(); tramosEditados(); }
        function dividirTramos() {
            const d = Math.max(2, Math.round(+document.getElementById('ac-dur').value) || 2), a = Math.ceil(d / 2);
            actCtx.tramos = [{ id: 't1', nombre: 'Tramo 1', dur: a, hueco: 0 }, { id: 't2', nombre: 'Tramo 2', dur: d - a, hueco: 0 }];
            pintarTramos();
        }
        function anadirTramo() {
            leerTramos(); const T = actCtx.tramos; if (!T) return;
            let n = T.length + 1; while (T.some(t => t.id === 't' + n)) n++;
            T.push({ id: 't' + n, nombre: 'Tramo ' + (T.length + 1), dur: 1, hueco: 0 }); pintarTramos();
        }
        function quitarTramo(k) {
            leerTramos(); const T = actCtx.tramos; if (!T) return;
            T.splice(k, 1);
            if (T.length < 2) { const d = document.getElementById('ac-dur'); if (d && T[0]) d.value = T[0].dur; actCtx.tramos = null; }
            pintarTramos();
            const d = document.getElementById('ac-dur'); if (d && !actCtx.tramos) { d.readOnly = false; d.classList.remove('opacity-60'); }
        }
        function actNodeChanged() { document.getElementById('ac-preds').innerHTML = predList(document.getElementById('ac-node').value, null); filtrarPreds(); }
        function openAct(id, newType, nodeId) {
            const it = id ? planItems().find(x => x.id === id) : null;
            if (id && !it) return;
            const type = it ? it.type : newType, allNodesList = treeRoots.flatMap(allNodes);
            if (!it && !allNodesList.length) return;
            const nid = it ? it.nodeId : (globalNodes[nodeId] ? nodeId : allNodesList[0].id);
            actCtx = { id: it ? it.id : null, type, nodeId: nid, others: [], tramos: tramosDe(it) ? tramosDe(it).map(t => Object.assign({}, t)) : null };
            const sch = schedule(gplan()), r = it && sch.res[it.id];
            const lab = 'text-xs text-slate-400 flex flex-col gap-1', inp = INP + ' w-full text-sm';
            document.getElementById('act-title').textContent = it ? 'Editar · ' + it.name : type === 'ms' ? 'Nuevo hito' : 'Nueva actividad';
            document.getElementById('act-del').classList.toggle('hidden', !it);
            document.getElementById('act-ms').classList.toggle('hidden', !it || type === 'ms');
            document.getElementById('act-err').textContent = '';
            document.getElementById('act-body').innerHTML = `
                <label class="${lab}">Nombre<input id="ac-name" value="${esc(it ? it.name : '')}" class="${inp}"></label>
                ${it ? `<div class="text-[10px] text-slate-500">Nodo: ${esc((globalNodes[nid] || {}).name || '')} · ID ${esc(it.id)}${r ? ` · programado ${fromDay(r.s)} → ${fromDay(type === 'ms' ? r.s : r.e - 1)} · holgura ${r.slack} d háb.${r.crit ? ' · RUTA CRÍTICA' : ''}` : ''}</div>`
                    : `<label class="${lab}">Nodo<select id="ac-node" onchange="actNodeChanged()" class="${inp}">${allNodesList.map(n => `<option value="${esc(n.id)}" ${n.id === nid ? 'selected' : ''}>${esc(n.type)} · ${esc(n.name)}</option>`).join('')}</select></label>`}
                <div class="grid ${type === 'ms' ? 'grid-cols-2' : 'grid-cols-3'} gap-2">
                    <label class="${lab}">${type === 'ms' ? 'Fecha objetivo (opcional)' : 'Inicio (no antes de)'}<input id="ac-start" type="date" value="${esc(it ? it.start || '' : '')}" class="${inp}"></label>
                    ${type === 'ms' ? '' : `<label class="${lab}">Duración (días hábiles)<input id="ac-dur" type="number" min="1" value="${it ? it.dur : 5}" class="${inp}"></label>`}
                    <label class="${lab}" title="Aviso en el Gantt y en la validación si el fin calculado la sobrepasa">Fecha límite<input id="ac-lim" type="date" value="${esc(it ? it.limite || '' : '')}" class="${inp}"></label>
                </div>
                ${type === 'ms' ? '' : `<div id="ac-tramos" class="space-y-1">${htmlTramos()}</div>`}
                ${type === 'ms' ? (() => { const an = ancla(it); return `<div class="grid gap-2" style="grid-template-columns:minmax(0,1fr) 6rem 6rem">
                    <label class="${lab}">Anclado a la tarea<select id="ah-t" class="${inp}"><option value="">— sin ancla —</option>${planItems().filter(x => x !== it && x.type === 'task').map(x => `<option value="${esc(x.id)}" ${an && an.id === x.id ? 'selected' : ''}>${esc(x.name)} (${esc((globalNodes[x.nodeId] || {}).name || x.nodeId)})</option>`).join('')}</select></label>
                    <label class="${lab}">Extremo<select id="ah-x" class="${inp}"><option value="fin" ${an && extremoAncla(an) === 'inicio' ? '' : 'selected'}>fin</option><option value="inicio" ${an && extremoAncla(an) === 'inicio' ? 'selected' : ''}>inicio</option></select></label>
                    <label class="${lab}" title="Días hábiles; negativo = antes (p. ej. fin − 10)">Desfase<input id="ah-l" type="number" value="${an ? +an.lag || 0 : 0}" class="${inp}"></label></div>`; })() : ''}
                ${type === 'ms' ? '' : `<div class="grid grid-cols-2 gap-2">
                    <label class="${lab}">Avance<select id="ac-pr" class="${inp}">${[0, 25, 50, 75, 100].map(v => `<option value="${v}" ${it && it.pr === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></label>
                    <label class="${lab}">Peso (reparte el esfuerzo)<input id="ac-w" type="number" min="0" step="0.05" value="${it && it.w !== undefined ? it.w : 1}" class="${inp}"></label></div>`}
                <div class="text-xs text-slate-400" title="FI fin-inicio · II inicio-inicio · FF fin-fin · IF inicio-fin">${type === 'ms' ? 'Actividades de las que depende el hito' : 'Predecesoras'} · de cualquier nodo de la PBS · tipo y desfase en días hábiles</div>
                <div id="ac-preds" class="bg-slate-900 border border-slate-700 rounded p-2">${predList(nid, it, type === 'ms' && ancla(it) ? ancla(it).id : null)}</div>
                ${it && ancla(it) ? `<div class="flex items-center gap-2 text-xs text-cyan-300">⚓ Anclado al ${esc(anclaTxt(it))}<button onclick="closeAct();desanclarHito('${esc(it.id)}')" class="px-2 py-1 rounded border border-cyan-600 text-cyan-300 hover:bg-cyan-900/30">DESANCLAR</button></div>` : ''}
                <details id="ac-recursos" class="bg-slate-900 border border-slate-700 rounded p-2"><summary class="cursor-pointer text-xs text-slate-400">Recursos${type === 'ms' ? '' : ' y % de dedicación diaria'} · <span class="text-slate-200">${esc(((it && it.res) || []).map(x => type === 'ms' || isSub(x) ? x : `${x} ${allocOf(it, x)} %`).join(', ') || 'sin asignar')}</span></summary>
                ${type === 'ms' ? '' : `<div class="flex justify-end my-1"><button onclick="closeAct();proposeAlloc()" class="px-3 py-1 rounded border border-cyan-600 text-cyan-300 hover:bg-slate-700 text-[11px] font-bold">PROPONER REPARTO</button></div>`}
                <div class="space-y-1 max-h-64 overflow-y-auto">${team.map((m, k) => `<div class="flex items-center gap-2 text-xs text-slate-300"><label class="flex items-center gap-2 flex-1"><input type="checkbox" id="ar-${k}" ${it && (it.res || []).includes(m.name) ? 'checked' : ''} class="accent-cyan-500">${esc(m.name)}</label>${type === 'ms' ? '' : `<input id="aa-${k}" type="number" min="1" max="100" value="${it ? allocOf(it, m.name) : 100}" title="% de dedicación" class="${INP} w-16"><span class="text-slate-500">%</span>`}</div>`).join('') || '<span class="italic text-[10px] text-slate-500">Añade personas en ⚙ CONFIGURACIÓN → EQUIPO</span>'}
                ${((it && it.res) || []).filter(x => !team.some(m => m.name === x) && !isSub(x)).map((x, k) => `<label class="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" id="ak-${k}" data-n="${esc(x)}" checked class="accent-cyan-500">${esc(x)} <span class="text-slate-500">(${isHire(x) ? 'contratación' : 'fuera del equipo del área'})</span></label>`).join('')}
                <label class="flex items-center gap-2 text-xs text-violet-300"><input type="checkbox" id="ar-sub" ${it && (it.res || []).includes(SUBC) ? 'checked' : ''} class="accent-violet-500">🤝 ${SUBC} (capacidad externa, sin límite)</label>
                ${it && (it.res || []).filter(isHire).length ? `<div class="text-[11px] text-amber-300">Contratación propuesta: ${esc((it.res || []).filter(isHire).join(', '))}</div>` : ''}</div></details>`;
            if (type !== 'ms') tramosEditados();
            filtrarPreds();
            // sin modo edición la ficha se ve pero no se cambia (se abre desde la vista del nodo)
            const ro = !editMode;
            document.querySelectorAll('#act-body input, #act-body select, #act-body button').forEach(e => { e.disabled = ro; });
            document.getElementById('act-save').classList.toggle('hidden', ro);
            if (ro) { document.getElementById('act-del').classList.add('hidden'); document.getElementById('act-ms').classList.add('hidden'); document.getElementById('act-title').textContent = 'Ficha · ' + (it ? it.name : ''); }
            document.getElementById('act-modal').classList.remove('hidden');
        }
        function closeAct() { document.getElementById('act-modal').classList.add('hidden'); }
        function saveAct() {
            const g = id => { const e = document.getElementById(id); return e ? e.value : ''; }, ch = id => { const e = document.getElementById(id); return !!(e && e.checked); };
            const name = cleanText(g('ac-name'));
            if (!name) { document.getElementById('act-err').textContent = 'Indica un nombre.'; return; }
            const all = planItems(), type = actCtx.type, old = actCtx.id ? all.find(x => x.id === actCtx.id) : null;
            const nodeId = old ? old.nodeId : (g('ac-node') || actCtx.nodeId), id = old ? old.id : nextItemId(type);
            if (type !== 'ms' && actCtx.tramos) leerTramos();
            const tram = type !== 'ms' ? actCtx.tramos : null, propios = new Set((tram || []).map(t => t.id)), pred = [];
            actCtx.others.forEach((oid, k) => {
                if (!ch('ap-' + k)) return;
                const p = { id: oid, lag: parseInt(g('al-' + k)) || 0 }, t = tipoDep({ tipo: g('at-' + k) }), de = g('ad-' + k), a = tram ? g('aa2-' + k) : '';
                if (t !== 'FI') p.tipo = t;
                if (de) p.de = de;
                if (a && propios.has(a)) p.a = a;
                pred.push(p);
            });
            if (type === 'ms' && g('ah-t')) {   // el ancla del hito va primera y sustituye a la misma tarea marcada en la lista
                const a = { id: g('ah-t'), lag: parseInt(g('ah-l')) || 0 }; if (g('ah-x') === 'inicio') a.tipo = 'II';
                const k = pred.findIndex(p => p.id === a.id); if (k >= 0) pred.splice(k, 1);
                pred.unshift(a);
            }
            ((old && old.pred) || []).filter(p => !actCtx.others.includes(p.id)).forEach(p => pred.push(p));
            const keep = [...document.querySelectorAll('#act-body input[id^="ak-"]')].filter(c => c.checked).map(c => c.dataset.n), alloc = {};   // asignados fuera del equipo: se quitan desmarcándolos
            keep.forEach(x => { alloc[x] = allocOf(old, x); });
            team.forEach((m, k) => { if (ch('ar-' + k)) alloc[m.name] = Math.min(100, Math.max(1, parseInt(g('aa-' + k)) || 100)); });
            if (ch('ar-sub')) alloc[SUBC] = 100;
            const res = team.filter((m, k) => ch('ar-' + k)).map(m => m.name).concat(keep, ch('ar-sub') ? [SUBC] : []), w = parseFloat(g('ac-w'));
            const item = Object.assign({}, old || {}, { id, nodeId, name, type, start: toDay(g('ac-start')) !== null ? g('ac-start') : '', dur: type === 'ms' ? 0 : Math.max(1, Math.round(parseFloat(g('ac-dur'))) || 1), pred, res, alloc, w: type === 'ms' ? 1 : (isNaN(w) ? 1 : Math.max(0, w)), pr: type === 'ms' ? 0 : snapPr(g('ac-pr')) });
            if (tram) aplicarTramos(item, tram); else delete item.tramos;
            if (type === 'ms') { if (!g('ah-t') && pred.length === 1 && fechaOk(item.start)) item.libre = true; else delete item.libre; }   // solo se ancla con «Ancla»; con fecha propia y una predecesora es «no antes de»
            if (/^\d{4}-\d{2}-\d{2}$/.test(g('ac-lim'))) item.limite = g('ac-lim'); else delete item.limite;
            const items = old ? all.map(x => x === old ? item : x) : [...all, item];
            if (schedule({ start: cur().planStart || '', items }).cyc) { document.getElementById('act-err').textContent = 'Esas predecesoras crean una dependencia circular.'; return; }
            if (!old && type === 'task' && globalNodes[nodeId]) { item.id = nuevaTareaDesdeAct(nodeId, item); item.tk = true; item.w = globalNodes[nodeId].tasks.find(t => t.id === item.id).w; }   // el peso lo reparte la PBS: no se pisa el de las demás   // la actividad nueva es una tarea del nodo en la PBS
            if (item.tk) { if (!res.some(r => !isHire(r) && !isSub(r))) item.sinRec = true; else delete item.sinRec; }
            const arr = nodeItems(nodeId);
            if (old) arr[arr.indexOf(old)] = item; else arr.push(item);
            if (type === 'ms' && !old && globalNodes[nodeId]) globalNodes[nodeId].milestones.push({ id, title: name, date: '' });   // el hito nuevo es un hito del nodo
            if (item.tk && itemToTask(item)) commitTaskEdits(); else if (type === 'ms' && itemToMs(item)) commitTaskEdits(); else { fechasPorPredecesoras(); dbSave(); }
            closeAct(); refreshPlanView();
        }
        // Crea en la PBS del nodo la tarea de una actividad (nombre, fechas, avance, responsable y peso) y devuelve su ID:
        // el que ya tenga la actividad si está libre (las sueltas lo conservan) o NODO-T<n>.
        function nuevaTareaDesdeAct(nodeId, item, conservarId) {
            const n = globalNodes[nodeId], s = toDay(item.start), pr = snapPr(item.pr);
            const t = { text: cleanText(item.name), done: pr === 100, pr, w: 0, o: (item.res || []).find(r => !isHire(r) && !isSub(r)) || '', s: s !== null ? item.start : '', e: s !== null ? fromDay(workEnd(s, +item.dur || 1)) : '' };
            if (conservarId) t.id = item.id;
            else {   // NODO-T<n> libre entre nodos, tareas y actividades (también las sueltas)
                const usados = new Set([...Object.keys(globalNodes), ...planItems().map(i => i.id)]); Object.values(globalNodes).forEach(m => m.tasks.forEach(x => x.id && usados.add(x.id)));
                let k = 1; while (usados.has(n.id + '-T' + k)) k++; t.id = n.id + '-T' + k;
            }
            n.tasks.push(t);
            if (n.tasks.length === 1) t.w = 1; else setWeight(n.tasks, n.tasks.length - 1, 1 / n.tasks.length);
            ensureTaskIds();
            return t.id;
        }
        // Actividades sueltas: las que no son ni tarea de la PBS ni hito (creadas antes de 2.0.44 desde el Gantt, importadas
        // de un CSV de planificación o de Project, no la automática NODO-A de un nodo sin tareas, que es el propio nodo). Solo las de nodos que se pueden cambiar.
        const actividadesSueltas = () => planItems().filter(i => i.type === 'task' && !i.tk && globalNodes[i.nodeId] && !(!globalNodes[i.nodeId].tasks.length && /-A$/.test(i.id)) && (!vxLinked() || vxCanWrite() || vxOwner((prodOf(globalNodes[i.nodeId]) || {}).id)));
        // Pasan a tareas de su nodo conservando su ID (no se rompen dependencias, líneas base, costes ni trazas). Devuelve cuántas.
        function pasarSueltasATareas() {
            const l = actividadesSueltas();
            l.forEach(i => { const nid = nuevaTareaDesdeAct(i.nodeId, i, true); if (nid !== i.id) { planItems().forEach(x => (x.pred || []).forEach(p => { if (p.id === i.id) p.id = nid; })); i.id = nid; } i.tk = true; if (!(i.res || []).some(r => !isHire(r) && !isSub(r))) i.sinRec = true; });
            if (l.length) commitTaskEdits();
            return l.length;
        }
        function pedirPasarSueltas() {
            const l = actividadesSueltas();
            if (!l.length) { toast('No hay actividades sueltas: todas son ya tareas de su nodo.'); return; }
            const nodos = [...new Set(l.map(i => globalNodes[i.nodeId].name))];
            uiConfirm(`Pasan a tareas de su nodo ${l.length} actividad${l.length > 1 ? 'es sueltas' : ' suelta'} (${nodos.join(', ')}). Conservan su ID, fechas, dependencias y recursos.`,
                () => { const n = pasarSueltasATareas(); refreshPlanView(); toast(`${n} actividad${n > 1 ? 'es pasan' : ' pasa'} a tarea${n > 1 ? 's' : ''} de su nodo.`); });
        }
        // ---------- Convertir una tarea en hito de su nodo (2.0.43) ----------
        // El hito conserva el ID (las sucesoras siguen enlazadas), el nombre y las predecesoras, y queda en la fecha en que
        // acababa la tarea. Se pierden duración, recursos, avance y tramos. No se ofrece si Costes la tiene con costes.
        function convertirEnHito(id) {
            const it = planItems().find(x => x.id === id); if (!it || it.type === 'ms') return false;
            const N = globalNodes[it.nodeId]; if (!N) return false;
            const sch = schedule(gplan()), r = sch.res[id], fin = r ? fromDay(r.e - 1) : (fechaOk(it.start) ? it.start : '');
            const x = it.tk ? taskOf(it) : null;
            if (x) { x.n.tasks.splice(x.n.tasks.indexOf(x.t), 1); normW(x.n.tasks); if (!x.n.tasks.length) { const d = cur(); (d.seeded = d.seeded || {})[x.n.id + '-A'] = 1; } }
            const l = nodeItems(N.id), k = l.indexOf(it);
            // los enlaces a tramos de esta tarea dejan de tener sentido: un hito no tiene tramos
            const hito = { id, type: 'ms', name: it.name, start: fin, dur: 0, pred: (it.pred || []).map(p => { const q = Object.assign({}, p); delete q.a; return q; }), res: [], pr: 0, w: 1, mk: true, nodeId: N.id, msDate: fin };
            if (it.limite) hito.limite = it.limite;
            l.splice(k, 1, hito);
            if (r) {
                const h = r.ef - 1;   // índice (días hábiles) del hito: el último día de la tarea
                // Las sucesoras siguen donde estaban: el desfase compensa que ahora cuenten desde el hito y no desde el inicio,
                // el fin o un tramo de la tarea (y que a un hito sucesor ya no se le resta el día de ajuste).
                planItems().forEach(i => (i.pred || []).forEach(p => {
                    if (p.id !== id || i === hito) return;
                    const t = tipoDep(p), pq = (p.de && r.tramos && r.tramos.find(z => z.id === p.de)) || r;
                    const adj = !desdeInicio(t) && i.type === 'ms' ? 1 : 0;
                    p.lag = (+p.lag || 0) + (desdeInicio(t) ? pq.es : pq.ef) - adj - h; delete p.de;
                }));
                // Con una sola predecesora (fin→inicio o inicio→inicio) el hito queda anclado a ella: el desfase hace que caiga
                // donde acababa la tarea y que se mueva con la predecesora si esta se retrasa.
                const a = ancla(hito), rq = a && sch.res[a.id], q = a && planItems().find(z => z.id === a.id);
                if (rq && q) {
                    const t = tipoDep(a), pq = (a.de && rq.tramos && rq.tramos.find(z => z.id === a.de)) || rq;
                    a.lag = h - (desdeInicio(t) ? pq.es : pq.ef) + (!desdeInicio(t) && q.type !== 'ms' ? 1 : 0); hito.start = '';
                }
            }
            N.milestones.push({ id, title: it.name, date: fin });
            commitTaskEdits();
            return true;
        }
        async function actToMs() {
            const id = actCtx && actCtx.id, it = id && planItems().find(x => x.id === id); if (!it || it.type === 'ms' || !editMode) return;
            const err = document.getElementById('act-err'); err.textContent = '';
            let c = { hay: false, lista: null }; try { if (typeof vxConCoste === 'function') c = await vxConCoste(); } catch (e) { console.warn('Costes:', e); }
            if (c.lista && c.lista.includes(id)) { err.textContent = `«${id}» tiene costes en Costes (presupuesto, horas, gastos o un subcontrato comprometido): quítalos o pásalos a otra actividad antes de convertirla en hito.`; return; }
            const N = globalNodes[it.nodeId];
            uiConfirm(`La tarea pasa a ser un hito de «${N ? N.name : ''}». Se pierden su duración, recursos, avance y tramos.` + (c.hay && !c.lista ? ' No se ha podido comprobar Costes: ábrelo una vez para que publique la lista.' : ''),
                () => { if (convertirEnHito(id)) { closeAct(); refreshPlanView(); toast(`«${it.name}» es ahora un hito de «${N ? N.name : ''}».`); } });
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
            const h = it && it.type === 'ms' && msOf(it); if (h) h.n.milestones.splice(h.k, 1);   // el hito es del nodo: se borra también en la PBS
            Object.keys(nodePlans()).forEach(nid => { nodePlans()[nid] = nodePlans()[nid].filter(x => x.id !== id); });
            planItems().forEach(i => { i.pred = (i.pred || []).filter(p => p.id !== id); });
            if (h) commitTaskEdits(); else dbSave();
            closeAct(); refreshPlanView();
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
                    pred: listIn(c[5]).map(predIn),
                    res, alloc, pr: ms ? 0 : snapPr(c[7]), w: w === null || isNaN(w) ? 1 : Math.max(0, w) });
            });
            return items;
        }
        function exportPlanCsv(scopeId) {
            const nodes = scopeId && globalNodes[scopeId] ? allNodes(globalNodes[scopeId]) : treeRoots.flatMap(allNodes), ids = new Set(nodes.map(n => n.id));
            const list = planItems().filter(i => ids.has(i.nodeId));
            const csv = 'ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\n' + list.map(i => [i.id, i.name, i.type === 'ms' ? 'Milestone' : 'Task', i.start || '', i.type === 'ms' ? 0 : i.dur,
                predOut(i.pred), (i.res || []).map(n => n + (allocOf(i, n) < 100 ? ':' + allocOf(i, n) : '')).join('|'), i.pr || 0, i.w ?? 1, i.nodeId].map(cellOut).join(';')).join('\n');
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
        // ---------- Exportar la planificación: PDF (Gantt) y Microsoft Project (XML) ----------
        // Filas en orden de la PBS: cada nodo es una fila resumen (con las fechas de sus actividades y subniveles) y debajo
        // sus actividades. Solo lo visible (productos activos) y, si se pide, solo un nodo y sus subniveles.
        function planExportRows(scopeId, { todos = false } = {}) {
            const gp = gplan(), sch = schedule(gp), rows = [], scope = scopeId && globalNodes[scopeId] ? globalNodes[scopeId] : null;
            const walk = (n, lvl, num) => {
                if (!todos && n !== scope && !visible(n)) return null;
                const its = nodePlans()[n.id] || [], row = { kind: 'node', n, lvl, num, s: null, e: null, pr: pctOf(agg(n)) ?? (parseInt(n.progress) || 0) };
                rows.push(row);
                let k = 0;
                its.forEach(i => {
                    const r = sch.res[i.id]; if (!r || !conFecha(i)) return;   // un hito sin fecha ni predecesoras no se exporta (iría con la fecha de hoy)
                    const ms = i.type === 'ms', s = r.s, e = ms ? r.s : r.e - 1;
                    rows.push({ kind: 'act', i, lvl: lvl + 1, num: `${num}.${++k}`, s, e, ms, dur: ms ? 0 : Math.max(1, Math.round(+i.dur || 1)), pr: i.pr || 0, crit: !!r.crit, res: (i.res || []).map(x => x + (allocOf(i, x) < 100 ? ` (${allocOf(i, x)} %)` : '')) });
                    row.s = row.s === null ? s : Math.min(row.s, s); row.e = row.e === null ? e : Math.max(row.e, e);
                });
                n.children.forEach(c => { const cr = walk(c, lvl + 1, `${num}.${++k}`); if (cr && cr.s !== null) { row.s = row.s === null ? cr.s : Math.min(row.s, cr.s); row.e = row.e === null ? cr.e : Math.max(row.e, cr.e); } });
                return row;
            };
            (scope ? [scope] : treeRoots).forEach((n, ix) => walk(n, 1, String(ix + 1)));
            return { rows: rows.filter(r => r.kind === 'act' || r.s !== null), sch };
        }
        // Para el resumen público (lo lee Costes): toda la PBS, sin el filtro de vista. Número EDT de cada nodo y
        // actividades sin hitos (los hitos van aparte, con su fecha: Roadmap enseña los de los nodos raíz como revisiones);
        // dias = días hábiles de trabajo (con tramos, solo los de tramo).
        // También los tramos de cada actividad (fechas de cada tramo), el calendario laboral y las líneas base (sin hitos), para
        // que Costes reparta en el tiempo con los mismos días y fije su línea base de coste sobre la misma foto de fechas.
        // Cada actividad dice si es de la ruta crítica y su holgura, para que Costes calcule el cronograma ganado de la ruta crítica.
        function resumenActividades() {
            const { rows, sch } = planExportRows(null, { todos: true }), edtNodos = {}, actividades = [], hitos = [];
            const trsDe = id => { const r = sch.res[id]; return r && r.tramos ? r.tramos.map(t => [fromDay(t.s), fromDay(t.e - 1)]) : null; };
            let nodo = null;   // las actividades van justo detrás de la fila de su nodo
            rows.forEach(r => {
                if (r.kind === 'node') { edtNodos[r.n.id] = r.num; nodo = r.n.id; return; }
                if (r.ms) { if (r.s != null) hitos.push({ id: r.i.id, nodo: r.i.nodeId || nodo, nombre: r.i.name, fecha: fromDay(r.s) }); return; }
                const trs = tramosDe(r.i), a = { id: r.i.id, nodo, nombre: r.i.name, edt: r.num, inicio: fromDay(r.s), fin: fromDay(r.e), dias: trs ? trs.reduce((n, t) => n + t.dur, 0) : r.dur, avance: r.pr,
                    critica: !!r.crit, holgura: sch.res[r.i.id]?.slack ?? 0 };   // ruta crítica y holgura (días hábiles), como en el Gantt
                const ft = trs && trsDe(r.i.id); if (ft) a.tramos = ft;
                actividades.push(a);
            });
            const k = calSets(), dias = xs => [...xs].sort((a, b) => a - b).map(fromDay);
            const ms = new Set(planItems().filter(i => i.type === 'ms').map(i => i.id));
            const lineasBase = (cur().lineasBase || []).map(l => {
                const acts = {};
                Object.entries(l.items || {}).forEach(([id, e]) => { if (ms.has(id) || !e || !e.s) return; acts[id] = { inicio: e.s, fin: e.e }; if (e.tramos) acts[id].tramos = e.tramos.map(t => [t[0], t[1]]); });
                return { id: l.id, nombre: l.nombre, fecha: l.fecha, por: l.por, actividades: acts };
            });
            // Subcontratos para Costes (sin importes): su PO es la traza. Si el paquete es el nodo entero o solo tareas de la PBS,
            // sus actividades son todas las del nodo y sus descendientes.
            const subcontratos = subPackages().map(p => ({ id: p.n.id, po: p.d.po || '', nombre: p.n.name, nodo: p.n.id,
                actividades: p.acts.length ? p.acts.map(a => a.id) : allNodes(p.n).flatMap(m => (nodePlans()[m.id] || []).filter(i => i.type === 'task').map(i => i.id)),
                proveedor: p.d.award || '', estado: SUB_ST.includes(p.d.st) ? p.d.st : SUB_ST[0] }));
            return { edtNodos, actividades, hitos, calendario: { noLaborables: dias(k.off), laborables: dias(k.on) }, lineasBase, subcontratos };
        }
        const planFileBase = scopeId => 'planificacion-' + (scopeId && globalNodes[scopeId] ? slugFile(globalNodes[scopeId].id) + '-' : '') + today();
        const slugFile = s => String(s || '').replace(/[^\w-]+/g, '_');
        const xmlEsc = s => String(s ?? '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

        // Microsoft Project (MSPDI): Archivo › Abrir › XML en Project. Jerarquía PBS (EDT), fechas, duración en días hábiles,
        // avance, dependencias de los cuatro tipos con desfase, recursos con su dedicación y festivos del calendario laboral.
        const MSP_TIPOS = ['FF', 'FI', 'IF', 'II'], MSP_TIPO = { FF: 0, FI: 1, IF: 2, II: 3 };   // <Type> de los enlaces de MS Project
        function planToMspdi(scopeId) {
            const { rows } = planExportRows(scopeId), dt = (d, h) => `${fromDay(d)}T${h}:00:00`, H = n => `PT${n * 8}H0M0S`;
            const uid = new Map(); let u = 0; rows.forEach(r => uid.set(r, ++u));
            const byAct = new Map(rows.filter(r => r.kind === 'act').map(r => [r.i.id, uid.get(r)]));
            const resNames = [...new Set(rows.flatMap(r => r.kind === 'act' ? (r.i.res || []) : []))], resUid = new Map(resNames.map((n, k) => [n, k + 1]));
            const start = Math.min(...rows.map(r => r.s)), cal = calSets();
            const tasks = rows.map(r => {
                const id = uid.get(r), sum = r.kind === 'node', dur = sum ? countWork(r.s, r.e) : r.dur;
                const preds = sum ? '' : (r.i.pred || []).filter(p => byAct.has(p.id)).map(p => `<PredecessorLink><PredecessorUID>${byAct.get(p.id)}</PredecessorUID><Type>${MSP_TIPO[tipoDep(p)]}</Type><LinkLag>${(+p.lag || 0) * 4800}</LinkLag><LagFormat>7</LagFormat></PredecessorLink>`).join('');   // fin-inicio; desfase en décimas de minuto
                return `<Task><UID>${id}</UID><ID>${id}</ID><Name>${xmlEsc(sum ? r.n.name : r.i.name)}</Name><WBS>${r.num}</WBS><OutlineNumber>${r.num}</OutlineNumber><OutlineLevel>${r.lvl}</OutlineLevel>`
                    + `<Start>${dt(r.s, '08')}</Start><Finish>${dt(r.e, '17')}</Finish><Duration>${H(r.ms ? 0 : dur)}</Duration><DurationFormat>7</DurationFormat>`
                    + `<Milestone>${r.ms ? 1 : 0}</Milestone><Summary>${sum ? 1 : 0}</Summary><PercentComplete>${Math.round(r.pr)}</PercentComplete>`
                    + `${sum || (preds && toDay(r.i.start) === null) ? '' : `<ConstraintType>4</ConstraintType><ConstraintDate>${dt(r.s, '08')}</ConstraintDate>`}${preds}<Notes>${xmlEsc(sum ? `PBS ${r.n.id} · ${r.n.type}` : `Actividad ${r.i.id} · nodo ${r.i.nodeId}${tramosDe(r.i) ? ' · Tramos: ' + tramosDe(r.i).map((t, k) => (k && t.hueco ? `hueco ${t.hueco} d · ` : '') + `${t.nombre} ${t.dur} d`).join(' · ') : ''}`)}</Notes></Task>`;
            }).join('\n  ');
            const dias = [1, 2, 3, 4, 5, 6, 7].map(d => `<WeekDay><DayType>${d}</DayType><DayWorking>${d === 1 || d === 7 ? 0 : 1}</DayWorking>${d === 1 || d === 7 ? '' : '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime><WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes>'}</WeekDay>`).join('');
            const exc = [...cal.off].sort((a, b) => a - b).map(d => `<Exception><TimePeriod><FromDate>${dt(d, '00')}</FromDate><ToDate>${fromDay(d)}T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>No laborable</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>`).join('');
            const res = resNames.map(n => `<Resource><UID>${resUid.get(n)}</UID><ID>${resUid.get(n)}</ID><Name>${xmlEsc(n)}</Name><Type>1</Type></Resource>`).join('');
            let a = 0;
            const asg = rows.filter(r => r.kind === 'act').flatMap(r => (r.i.res || []).map(n => `<Assignment><UID>${++a}</UID><TaskUID>${uid.get(r)}</TaskUID><ResourceUID>${resUid.get(n)}</ResourceUID><Units>${(allocOf(r.i, n) / 100).toFixed(2)}</Units></Assignment>`)).join('');
            const titulo = (cur().title || 'Planificación') + (scopeId && globalNodes[scopeId] ? ' · ' + globalNodes[scopeId].name : '');
            return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project xmlns="http://schemas.microsoft.com/project">
 <Name>${xmlEsc(titulo)}</Name><Title>${xmlEsc(titulo)}</Title><ScheduleFromStart>1</ScheduleFromStart><StartDate>${dt(start, '08')}</StartDate>
 <CalendarUID>1</CalendarUID><DefaultStartTime>08:00:00</DefaultStartTime><DefaultFinishTime>17:00:00</DefaultFinishTime><MinutesPerDay>480</MinutesPerDay><MinutesPerWeek>2400</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth>
 <Calendars><Calendar><UID>1</UID><Name>Calendario laboral</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>${dias}</WeekDays>${exc ? `<Exceptions>${exc}</Exceptions>` : ''}</Calendar></Calendars>
 <Tasks>
  ${tasks}
 </Tasks>
 <Resources>${res}</Resources>
 <Assignments>${asg}</Assignments>
</Project>
`;
        }
        function exportPlanProject(scopeId) {
            if (!planExportRows(scopeId).rows.length) return toast('No hay actividades planificadas que exportar.');
            saveFile(planFileBase(scopeId) + '.xml', planToMspdi(scopeId));
        }

        // PDF: Gantt apaisado (A3) con la tabla EDT · nombre · inicio · fin · días · % · recursos y las barras en el tiempo.
        async function cargarJsPdf() {
            if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
            await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = '../../vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => ko(new Error('jsPDF no disponible')); document.head.appendChild(s); });
            return window.jspdf.jsPDF;
        }
        async function guardarBinario(nombre, bytes, mime) {
            const b64 = () => { let s = ''; for (let k = 0; k < bytes.length; k += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(k, k + 0x8000)); return btoa(s); };
            if (window.__TAURI__ && window.__TAURI__.core) {
                const p = await window.__TAURI__.core.invoke('elegir_guardar', { nombre, titulo: 'Guardar' }); if (!p) return false;
                await window.__TAURI__.core.invoke('write_b64', { path: String(p), data: b64() }); toast('Archivo guardado: ' + String(p).split(/[\\/]/).pop()); return true;
            }
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = nombre; document.body.append(a); a.click(); a.remove();
            toast('Archivo guardado: ' + nombre); return true;
        }
        async function planToPdf(scopeId) {
            const { rows } = planExportRows(scopeId), jsPDF = await cargarJsPdf();
            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' }), W = 420, Hh = 297, M = 10;
            const cols = [['EDT', 16], ['Nombre', 78], ['Inicio', 19], ['Fin', 19], ['Días', 10], ['%', 9], ['Recursos', 38]], tw = cols.reduce((s, c) => s + c[1], 0);
            const gx = M + tw + 3, gw = W - M - gx, rh = 5.2, top = 30, filas = Math.floor((Hh - top - 12) / rh);
            const d0 = Math.min(...rows.map(r => r.s)), d1 = Math.max(...rows.map(r => r.e)) + 1, X = d => gx + (d - d0) / (d1 - d0) * gw;
            const titulo = (cur().title || 'Planificación') + (scopeId && globalNodes[scopeId] ? ' · ' + globalNodes[scopeId].name : '');
            const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
            const fd = d => { const s = fromDay(d); return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}`; };
            const paginas = Math.max(1, Math.ceil(rows.length / filas));
            for (let pg = 0; pg < paginas; pg++) {
                if (pg) doc.addPage();
                doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text(titulo, M, 12);
                doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90);
                doc.text(`Planificación del ${fd(d0)} al ${fd(d1 - 1)} · ${rows.filter(r => r.kind === 'act').length} actividades · generado el ${fd(todayDay())} · página ${pg + 1} de ${paginas}`, M, 17);
                // Cabecera de la tabla y escala de meses
                let x = M; doc.setFont('helvetica', 'bold'); doc.setTextColor(40);
                cols.forEach(([t, w]) => { doc.text(t, x + 1, top - 2); x += w; });
                doc.setDrawColor(200); doc.line(M, top - 0.8, W - M, top - 0.8);
                // Escala: una línea por mes; la etiqueta, solo si cabe (no se solapa con la anterior ni se sale por la derecha)
                let ult = -99; const dm = Array.from({ length: 40 }, (_, k) => d0 + 1 + k).find(d => fromDay(d).slice(8) === '01');
                if (dm !== undefined && X(dm) - X(d0) < 12) ult = 1e9;   // el inicio está pegado al primer mes: sin etiqueta en el inicio
                for (let d = d0; d < d1; d++) { const s = fromDay(d); if (s.slice(8) === '01' || d === d0) { const xx = X(d); doc.setDrawColor(225); doc.line(xx, top - 6, xx, top + filas * rh); if ((ult === 1e9 ? d !== d0 : xx - ult >= 12) && xx + 11 <= W - M) { doc.setTextColor(90); doc.text(`${MES[+s.slice(5, 7) - 1]} ${s.slice(2, 4)}`, xx + 0.8, top - 2); ult = xx; } } }
                const hoy = todayDay(); if (hoy >= d0 && hoy < d1) { doc.setDrawColor(220, 60, 60); doc.line(X(hoy), top - 1, X(hoy), top + filas * rh); }
                rows.slice(pg * filas, (pg + 1) * filas).forEach((r, k) => {
                    const y = top + k * rh, yc = y + rh / 2, nodo = r.kind === 'node';
                    if (k % 2) { doc.setFillColor(246, 248, 248); doc.rect(M, y, W - 2 * M, rh, 'F'); }
                    doc.setFont('helvetica', nodo ? 'bold' : 'normal'); doc.setFontSize(7.5); doc.setTextColor(nodo ? 20 : 50);
                    const nom = (nodo ? r.n.name : r.i.name) || '', ind = Math.min(6, r.lvl - 1) * 2.2;
                    const celdas = [r.num, doc.splitTextToSize(nom, cols[1][1] - 2 - ind)[0], fd(r.s), fd(r.e), r.ms ? 'hito' : String(nodo ? countWork(r.s, r.e) : r.dur), Math.round(r.pr) + '%', nodo ? '' : doc.splitTextToSize(r.res.join(', '), cols[6][1] - 2)[0] || ''];
                    let cx = M; celdas.forEach((t, c) => { doc.text(String(t), cx + 1 + (c === 1 ? ind : 0), yc + 1.2); cx += cols[c][1]; });
                    const x1 = X(r.s), x2 = X(r.e + 1);
                    if (r.ms) { doc.setFillColor(30, 30, 30); doc.lines([[1.6, 1.6], [-1.6, 1.6], [-1.6, -1.6], [1.6, -1.6]], x1, yc - 1.6, [1, 1], 'F', true); }
                    else if (nodo) { doc.setFillColor(40, 40, 40); doc.rect(x1, yc - 0.9, Math.max(0.6, x2 - x1), 1.8, 'F'); }
                    else {
                        const [rr, gg, bb] = r.crit ? [210, 70, 60] : [13, 104, 112];
                        doc.setFillColor(rr, gg, bb); doc.setDrawColor(rr, gg, bb); doc.rect(x1, yc - 1.5, Math.max(0.6, x2 - x1), 3, 'S');
                        doc.rect(x1, yc - 1.5, Math.max(0.3, (x2 - x1) * Math.min(100, r.pr) / 100), 3, 'F');
                    }
                });
                doc.setFontSize(7); doc.setTextColor(110); doc.text('Barra: actividad (relleno = avance; en rojo, ruta crítica) · negra: nodo de la PBS · rombo: hito · línea roja: hoy', M, Hh - 6);
            }
            return new Uint8Array(doc.output('arraybuffer'));
        }
        async function exportPlanPdf(scopeId) {
            if (!planExportRows(scopeId).rows.length) return toast('No hay actividades planificadas que exportar.');
            try { await guardarBinario(planFileBase(scopeId) + '.pdf', await planToPdf(scopeId), 'application/pdf'); }
            catch (e) { toast('No se pudo generar el PDF (' + e.message + '). Usa Imprimir › Guardar como PDF.'); window.__TAURI__?.core ? window.__TAURI__.core.invoke('imprimir') : window.print(); }
        }

        // Importación desde Microsoft Project (XML MSPDI: en Project, Archivo › Guardar como › XML). Sin bibliotecas externas.
        // Las tareas exportadas desde aquí llevan su ID en Notas («Actividad A3 · nodo X», «PBS X · tipo»): al volver se
        // actualizan (fechas, duración, avance, predecesoras y recursos). Las demás se crean: en los nodos de la PBS que
        // corresponden a sus tareas de resumen (creándolos si faltan) o todas en un nodo elegido.
        function leerMspdi(texto) {
            const doc = new DOMParser().parseFromString(texto, 'application/xml');
            if (doc.getElementsByTagName('parsererror').length || doc.documentElement.localName !== 'Project') throw new Error('No es un XML de Microsoft Project (MSPDI).');
            const hijos = (el, n) => [...el.children].filter(c => c.localName === n), uno = (el, n) => hijos(el, n)[0], txt = (el, n) => { const c = el && uno(el, n); return c ? c.textContent.trim() : ''; };
            const dia = s => toDay(String(s || '').slice(0, 10)), raiz = doc.documentElement, lista = (n, m) => { const c = uno(raiz, n); return c ? hijos(c, m) : []; };
            const horas = s => { const m = /PT(\d+(?:\.\d+)?)H(\d+(?:\.\d+)?)M/.exec(s || ''); return m ? +m[1] + m[2] / 60 : 0; };
            const tareas = lista('Tasks', 'Task').filter(t => txt(t, 'UID') !== '0' && txt(t, 'IsNull') !== '1' && txt(t, 'Name')).map(t => ({
                uid: txt(t, 'UID'), name: txt(t, 'Name'), lvl: +txt(t, 'OutlineLevel') || 1, s: dia(txt(t, 'Start')), f: dia(txt(t, 'Finish')),
                dur: Math.round(horas(txt(t, 'Duration')) / 8), ms: txt(t, 'Milestone') === '1', sum: txt(t, 'Summary') === '1', pr: +txt(t, 'PercentComplete') || 0,
                notas: txt(t, 'Notes'), ct: +txt(t, 'ConstraintType') || 0, cd: dia(txt(t, 'ConstraintDate')),
                preds: hijos(t, 'PredecessorLink').map(p => ({ uid: txt(p, 'PredecessorUID'), tipo: txt(p, 'Type') === '' ? 1 : +txt(p, 'Type'), lag: Math.round((+txt(p, 'LinkLag') || 0) / 4800) }))
            }));
            const recursos = new Map(lista('Resources', 'Resource').filter(r => txt(r, 'Name')).map(r => [txt(r, 'UID'), txt(r, 'Name')]));
            const asign = lista('Assignments', 'Assignment').map(a => ({ t: txt(a, 'TaskUID'), r: recursos.get(txt(a, 'ResourceUID')), u: txt(a, 'Units') === '' ? 1 : +txt(a, 'Units') })).filter(a => a.r);
            const calUid = txt(raiz, 'CalendarUID'), cals = lista('Calendars', 'Calendar'), cal = cals.find(c => txt(c, 'UID') === calUid) || cals.find(c => txt(c, 'IsBaseCalendar') === '1') || cals[0];
            const exc = []; let recurrentes = 0;
            if (cal && uno(cal, 'Exceptions')) hijos(uno(cal, 'Exceptions'), 'Exception').forEach(e => {
                const tp = uno(e, 'TimePeriod'), a = dia(txt(tp, 'FromDate')), b = dia(txt(tp, 'ToDate'));
                if ((txt(e, 'Type') && txt(e, 'Type') !== '1') || (+txt(e, 'Occurrences') || 1) > 1 || a === null || b === null || b - a > 366) { recurrentes++; return; }
                for (let d = a; d <= b; d++) exc.push({ d, lab: txt(e, 'DayWorking') === '1', name: txt(e, 'Name') || (txt(e, 'DayWorking') === '1' ? 'Laborable' : 'No laborable') });
            });
            // Festivos antiguos (Project 2003): días de la semana con DayType 0 y fecha
            if (cal && uno(cal, 'WeekDays')) hijos(uno(cal, 'WeekDays'), 'WeekDay').filter(w => txt(w, 'DayType') === '0').forEach(w => {
                const tp = uno(w, 'TimePeriod'), a = dia(txt(tp, 'FromDate')), b = dia(txt(tp, 'ToDate')); if (a === null || b === null || b - a > 366) return;
                for (let d = a; d <= b; d++) exc.push({ d, lab: txt(w, 'DayWorking') === '1', name: txt(w, 'DayWorking') === '1' ? 'Laborable' : 'No laborable' });
            });
            return { titulo: txt(raiz, 'Title') || txt(raiz, 'Name'), tareas, asign, exc, recurrentes };
        }
        const tipoHijo = par => { if (!par) return 'Product'; const ok = typesFor(par), sig = NODE_TYPES[NODE_TYPES.indexOf(par.type) + 1]; return ok.includes(sig) ? sig : ok[0]; };
        // Propuesta de cambios (sin tocar nada): opciones { modo: 'nodos' | 'nodo', nodo }
        function analizarProject(px, op) {
            const items = planItems(), porId = new Map(items.map(i => [i.id, i])), avisos = [], nodosNuevos = [], ops = [], refs = new Map();
            const nodoDe = k => globalNodes[k] || nodosNuevos.find(n => n.key === k);
            const destino = globalNodes[op.nodo] ? op.nodo : (treeRoots[0] && treeRoots[0].id);
            const pila = [];   // nodo de cada nivel de resumen
            const usados = new Set();   // actividades ya emparejadas con una tarea del fichero
            px.tareas.forEach(t => {
                pila.length = Math.min(pila.length, t.lvl - 1);
                const padre = [...pila].reverse().find(Boolean) || null;
                if (t.sum) {
                    let k = (/^PBS\s+(\S+)/.exec(t.notas) || [])[1];
                    if (!globalNodes[k]) {
                        const efp = padre || (globalNodes[op.nodo] ? op.nodo : null), par = efp ? nodoDe(efp) : null, mismo = x => x.name.trim().toLowerCase() === t.name.trim().toLowerCase();
                        const igual = (par && !padre && mismo(par) ? par : null) || Object.values(globalNodes).filter(n => (n.parentId || null) === efp).concat(nodosNuevos.filter(n => n.parentId === efp)).find(mismo);
                        k = igual ? (igual.key || igual.id) : null;
                        if (!k && op.modo === 'nodos') { k = '#n' + (nodosNuevos.length + 1); nodosNuevos.push({ key: k, name: t.name, parentId: efp, type: tipoHijo(par), s: t.s, f: t.f }); }
                    }
                    pila[t.lvl - 1] = op.modo === 'nodos' ? k : null;
                    return;
                }
                const id = (/^Actividad\s+(\S+)/.exec(t.notas) || [])[1], ms = t.ms || (!t.sum && t.dur === 0);
                let it = porId.get(id);
                const nodo = it ? it.nodeId : (op.modo === 'nodos' && padre) || destino;
                if (!nodo) return avisos.push(`«${t.name}»: no hay ningún nodo donde ponerla.`);
                // sin la nota de Vértice (un fichero hecho en MS Project): la actividad de su nodo con el mismo nombre y tipo
                if (!it) it = (nodePlans()[nodo] || []).find(x => !usados.has(x.id) && (x.type === 'ms') === ms && cleanText(x.name).toLowerCase() === cleanText(t.name).toLowerCase());
                if (it) usados.add(it.id);
                const o = { t, it, nodo, ms, res: px.asign.filter(a => a.t === t.uid).map(a => ({ n: a.r, u: Math.round(a.u * 100) })) };
                ops.push(o); refs.set(t.uid, o);
            });
            // Predecesoras de los cuatro tipos (<Type> de MS Project: 0 FF, 1 FS, 2 SF, 3 SS), entre cualquier actividad importada
            ops.forEach(o => {
                o.pred = [];
                o.t.preds.forEach(p => {
                    const q = refs.get(p.uid); if (!q) return avisos.push(`«${o.t.name}»: su predecesora no es una actividad importada; se omite.`);
                    o.pred.push({ q, lag: p.lag, tipo: MSP_TIPOS[p.tipo] || 'FI' });
                });
                const fija = [2, 4].includes(o.t.ct) && o.t.cd !== null ? o.t.cd : o.t.s;
                o.start = o.pred.length && ![2, 4].includes(o.t.ct) ? '' : (fija === null ? '' : fromDay(fija));
                const pr = snapPr(o.t.pr); if (!o.ms && pr !== Math.round(o.t.pr)) avisos.push(`«${o.t.name}»: avance ${Math.round(o.t.pr)} % redondeado a ${pr} %.`);
                o.pr = o.ms ? 0 : pr;
            });
            const k = calSets(), fest = px.exc.filter(e => e.lab ? !k.on.has(e.d) : !k.off.has(e.d));
            if (px.recurrentes) avisos.push(`${px.recurrentes} excepción(es) periódica(s) del calendario no se importan: añádelas en el calendario laboral.`);
            return { ops, nodosNuevos, fest, avisos, actualizar: ops.filter(o => o.it).length, crear: ops.filter(o => !o.it).length };
        }
        function aplicarProject(an) {
            const d = cur(), seeded = d.seeded = d.seeded || {}, clave = {};
            if (an.nodosNuevos.length) {
                an.nodosNuevos.forEach(x => {
                    const parentId = x.parentId ? (clave[x.parentId] || x.parentId) : null, id = uniqueId(x.type, x.name); clave[x.key] = id; seeded[id + '-A'] = 1;
                    globalNodes[id] = { id, parentId, type: x.type, name: x.name, trl: '1', budget: '', status: 'On Track', progress: '0', tasks: [], milestones: [], children: [], inheritedRisk: false,
                        family: '', owner: '', team: [], start: x.s === null ? '' : fromDay(x.s), due: x.f === null ? '' : fromDay(x.f), rdi: false, spent: '', weight: null, desc: 'Importado de Microsoft Project' };
                });
                persist(); processData(false);
            }
            const ids = new Map(); let tareas = false;
            an.ops.forEach(o => {
                const nodo = clave[o.nodo] || o.nodo, res = o.res.map(r => r.n), alloc = {}; o.res.forEach(r => { if (r.u !== 100) alloc[r.n] = Math.min(100, Math.max(1, r.u)); });
                const cambios = { name: o.t.name, start: o.start, dur: o.ms ? 0 : Math.max(1, o.t.dur || 1), pr: o.pr };
                if (o.it && o.it.tk && !(taskOf(o.it) || { t: { s: 'x' } }).t.s && mismoDiaHabil(cambios.start, o.it.start)) cambios.start = '';   // sin fecha y con la que ya mostraba: sigue sin fecha
                if (o.it) { Object.assign(o.it, cambios); if (res.length) { o.it.res = res; o.it.alloc = alloc; } ids.set(o, o.it); }
                else { const it = { id: nextItemId(o.ms ? 'ms' : 'task'), type: o.ms ? 'ms' : 'task', ...cambios, pred: [], res, alloc, w: 1 }; nodeItems(nodo).push(it); planItems(); ids.set(o, it); }
            });
            an.ops.forEach(o => { const it = ids.get(o); it.pred = predsOcultas(it.pred, o.pred.map(p => { const x = { id: ids.get(p.q).id, lag: p.lag }; if (p.tipo !== 'FI') x.tipo = p.tipo; return x; })); if (it.tk && itemToTask(it)) tareas = true; else if (it.type === 'ms') { itemToMs(it); tareas = true; } });
            if (an.fest.length) {
                const csv = ((d.calendar && d.calendar.csv) || '').trim();
                d.calendar = { csv: (csv || 'Date;Name;Type') + '\n' + an.fest.map(e => `${fromDay(e.d)};${String(e.name).replace(/[;\n]/g, ' ')};${e.lab ? 'Workday' : 'Holiday'}`).join('\n') };
            }
            if (tareas) commitTaskEdits(); else dbSave();
            refreshPlanView();
            const cyc = schedule(gplan()).cyc;
            toast(`Importado de Project: ${an.actualizar} actualizada(s), ${an.crear} nueva(s)${an.nodosNuevos.length ? `, ${an.nodosNuevos.length} nodo(s) nuevo(s)` : ''}${an.fest.length ? `, ${an.fest.length} día(s) de calendario` : ''}.${cyc ? ' Atención: hay dependencias circulares.' : ''}`);
        }
