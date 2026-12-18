
        // ---------- Edición en vivo ----------
        // ---------- Cambiar el código de un nodo (2.0.46) ----------
        // Cambian el nodo, el padre de sus hijos, el nodo de sus actividades y lo que va por su código (plan, subcontrato,
        // semilla, vista). Los IDs de tareas, actividades e hitos se conservan. Queda anotado en cur().renombres; en Vértice las
        // trazas de los otros módulos se pasan al código nuevo (vxTerminarRenombres). Devuelve '' o el motivo por el que no se hizo.
        function renombrarNodo(viejo, nuevo) {
            const n = globalNodes[viejo]; nuevo = String(nuevo || '').trim().toUpperCase();
            if (!n) return 'El nodo ya no está en la PBS.';
            if (nuevo === viejo) return 'Es el mismo código.';
            const e = codigoNodoError(nuevo, viejo); if (e) return e;
            if (typeof vxLinked === 'function' && vxLinked()) {
                if (!vxCanPublish()) return 'Solo quien puede publicar la PBS cambia el código de un nodo.';
            }
            if (!estructuraPermitida(viejo)) return 'Solo puedes cambiar la estructura dentro de tu producto.';
            const d = cur(), mover = o => { if (o && Object.prototype.hasOwnProperty.call(o, viejo)) { o[nuevo] = o[viejo]; delete o[viejo]; } };
            n.id = nuevo;
            Object.values(globalNodes).forEach(m => { if (m.parentId === viejo) m.parentId = nuevo; });
            delete globalNodes[viejo]; globalNodes[nuevo] = n;
            mover(nodePlans()); (nodePlans()[nuevo] || []).forEach(i => { i.nodeId = nuevo; });
            mover(d.seeded); mover(d.subc);
            [collapsed, planCollapsed].forEach(c => { if (c.has(viejo)) { c.delete(viejo); c.add(nuevo); } });
            if (currentRoot === viejo) currentRoot = nuevo;
            if (selectedId === viejo) selectedId = nuevo;
            const yo = (typeof vxMe === 'function' && vxMe() && vxMe().nombre) || '';
            (d.renombres = d.renombres || []).push({ de: viejo, a: nuevo, fecha: new Date().toISOString(), por: yo });
            guardarEstructura();
            if (typeof VX !== 'undefined' && VX.pila) VX.pila.vaciar();   // las trazas de los otros módulos no se deshacen con ↶
            if (typeof vxTerminarRenombres === 'function') vxTerminarRenombres();
            return '';
        }
        function abrirCambioCodigo(id) {
            const n = globalNodes[id]; if (!n) return;
            let m = document.getElementById('codigo-modal');
            if (!m) { m = document.createElement('div'); m.id = 'codigo-modal'; m.className = 'fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-4'; document.body.appendChild(m); }
            const hijos = Object.values(globalNodes).filter(x => x.parentId === id).length, acts = nodeItems(id).length;
            m.innerHTML = `<div class="bg-slate-800 border border-slate-600 rounded-lg p-5 w-full max-w-md flex flex-col gap-3 text-sm text-slate-200">
                <div class="text-base font-bold">Cambiar el código de «${esc(n.name)}»</div>
                <div class="text-xs text-slate-400">Código actual: <b class="font-mono text-slate-200">${esc(id)}</b> · ${hijos} hijo${hijos === 1 ? '' : 's'} · ${acts} actividad${acts === 1 ? '' : 'es'} (conservan su ID)<span id="cod-trazas"></span></div>
                <label class="text-xs text-slate-400 flex flex-col gap-1">Código nuevo<input id="cod-nuevo" maxlength="40" spellcheck="false" oninput="nnCodigo(this);document.getElementById('cod-err').textContent=codigoNodoError(this.value,'${esc(id)}')" value="${esc(id)}" class="font-mono bg-slate-950 border border-slate-700 rounded px-2 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"></label>
                <div id="cod-err" class="text-xs text-red-400 min-h-[1rem]"></div>
                <div class="text-[11px] text-amber-300">No se puede deshacer con ↶: para volver atrás, cambia el código otra vez.</div>
                <div class="text-[11px] text-slate-400">Las trazas de Requisitos, V&amp;V, Calificación y Roadmap pasan al código nuevo; Costes reconoce sus compromisos. Si otra persona tiene cambios sin publicar en este nodo, quedarán en «Conflictos».</div>
                <div class="flex justify-end gap-2"><button onclick="document.getElementById('codigo-modal').remove()" class="px-4 py-2 rounded text-slate-300 hover:bg-slate-700 text-xs font-bold">CANCELAR</button>
                <button id="cod-ok" onclick="confirmarCambioCodigo('${esc(id)}')" class="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold px-4 py-2 rounded">CAMBIAR</button></div></div>`;
            if (typeof vxContarTrazas === 'function') vxContarTrazas(id).then(t => { const e = document.getElementById('cod-trazas'); if (e && t) e.textContent = ' · ' + t; }).catch(() => { });
            const i = document.getElementById('cod-nuevo'); i.focus(); i.select();
        }
        function confirmarCambioCodigo(id) {
            const nuevo = document.getElementById('cod-nuevo').value, e = renombrarNodo(id, nuevo);
            if (e) { document.getElementById('cod-err').textContent = e; return; }
            document.getElementById('codigo-modal').remove();
            goNode(nuevo.trim().toUpperCase()); toast(`El código de «${globalNodes[nuevo.trim().toUpperCase()].name}» es ahora ${nuevo.trim().toUpperCase()}.`);
        }
        function update(id, fn) {
            const n = globalNodes[id];
            if (!n) return;
            fn(n);
            rollDates();
            syncTaskPlan(false);
            persist();
            refreshTree();
            if (currentRoot) renderDashboard(id, true);
        }
        // Estado según fecha límite y avance: vencido sin terminar = Delayed; avance muy por debajo de lo esperado
        // (o plazo inminente con poco avance) = At Risk; en otro caso On Track
        function autoStatus(n) {
            const today = new Date().toISOString().slice(0, 10), p = pctOf(agg(n)) ?? (parseInt(n.progress) || 0);
            if (p >= 100) return 'On Track';
            if (!n.due) return n.status;
            if (n.due < today) return 'Delayed';
            const f = planFrac(n), left = (new Date(n.due) - new Date(today)) / 864e5;
            if ((f !== null && p < f * 100 - 20) || (left <= 14 && p < 75)) return 'At Risk';
            return 'On Track';
        }
        // Tipos permitidos según el nivel de jerarquía (el padre)
        function typesFor(par) {
            const m = { '': ['Portfolio', 'Category', 'Product'], portfolio: ['Category', 'Product'], category: ['Product'], product: ['System'], system: ['System', 'Subsystem', 'Component'], subsystem: ['Subsystem', 'Component'], component: ['Component'] };
            return m[par ? String(par.type).toLowerCase() : ''] || NODE_TYPES;
        }
        function typeSelect(n, cls) {
            const t = typesFor(globalNodes[n.parentId]), all = t.includes(n.type) ? t : [n.type, ...t];
            return `<select onchange="setField('${esc(n.id)}','type',this.value)" title="Tipo (según la jerarquía)" class="${cls}">${all.map(x => `<option ${x === n.type ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
        }
        function setField(id, field, value) {
            update(id, n => {
                if (field === 'progress') n.progress = String(Math.min(100, Math.max(0, parseInt(value) || 0)));
                else if (field === 'trl') n.trl = String(Math.min(9, Math.max(0, parseInt(value) || 0)));
                else if (['start', 'due'].includes(field)) {
                    const v = clean(value), st = field === 'start' ? v : n.start, du = field === 'due' ? v : n.due;
                    if (st && du && du < st) { toast('La fecha límite no puede ser anterior a la fecha de inicio.'); return; }
                    n[field] = v;
                    const ns = autoStatus(n);
                    if (ns !== n.status) { n.status = ns; toast('Estado actualizado a ' + ns + ' según la fecha límite y el avance.'); }
                }
                else if (['family', 'owner'].includes(field)) n[field] = clean(value);
                else if (field === 'desc') n.desc = descClean(value).slice(0, DESC_MAX);
                else if (field === 'inactive') n.inactive = !!value;
                else if (field === 'weight') { const v = parseFloat(String(value).replace(',', '.')); n.weight = String(value).trim() === '' || isNaN(v) || v < 0 ? null : v; }
                else if (field === 'type') { if (!typesFor(globalNodes[n.parentId]).includes(clean(value))) return; n.type = clean(value) || n.type; }
                else n[field] = (field === 'name' ? cleanText(value) : clean(value)) || n[field];
            });
        }
        function setProgress(id, i, v) {
            update(id, n => {
                const t = n.tasks[i];
                t.pr = Math.min(100, Math.max(0, Math.round((parseInt(v) || 0) / 25) * 25));
                t.done = t.pr === 100;
            });
        }
        const descendantsOf = n => new Set(allNodes(n).map(x => x.id));
        function parentSelect(n, cls) {
            const bad = descendantsOf(n);
            const opts = Object.values(globalNodes).filter(x => !bad.has(x.id))
                .map(x => `<option value="${esc(x.id)}" ${n.parentId === x.id ? 'selected' : ''}>${esc(x.type)} · ${esc(x.name)}</option>`).join('');
            return `<select onchange="setParent('${esc(n.id)}',this.value)" class="${cls} max-w-[14rem]" title="Jerarquía: depende de"><option value="" ${n.parentId ? '' : 'selected'}>— sin padre (raíz) —</option>${opts}</select>`;
        }
        function setParent(id, pid) {
            const n = globalNodes[id];
            if (!n || (pid && descendantsOf(n).has(pid))) return;
            n.parentId = pid || null;
            persist();
            processData(false);
        }
        const INP = 'bg-slate-950 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-cyan-500';
        const families = () => [...new Set(Object.values(globalNodes).map(x => x.family).filter(Boolean))];
        const famList = () => `<datalist id="family-list">${families().map(f => `<option value="${esc(f)}">`).join('')}</datalist>`;
        // Descripción breve (cualquier nodo; recomendada en productos)
        const descCounter = (el, cid) => { const c = document.getElementById(cid); if (c) c.textContent = el.value.length + ' / ' + DESC_MAX; };
        function descEdit(n) {
            const id = esc(n.id), cid = 'dc-' + id;
            return `<div class="mt-2"><textarea maxlength="${DESC_MAX}" rows="2" placeholder="Descripción breve${/^product$/i.test(n.type) ? ' del producto (recomendada)' : ''}…" oninput="descCounter(this,'${cid}')" onchange="setField('${id}','desc',this.value)" class="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded px-2 py-1 text-sm focus:outline-none focus:border-cyan-500 resize-y">${esc(n.desc || '')}</textarea><div id="${cid}" class="text-[10px] text-slate-500 text-right">${(n.desc || '').length} / ${DESC_MAX}</div></div>`;
        }
        function metaEdit(n) {
            const id = esc(n.id);
            return `<div class="flex flex-wrap items-end gap-3 mt-2 text-[10px] text-slate-500">
                <label>Familia<br>${familySelect(n)}</label>
                <label>Depende de<br>${parentSelect(n, INP)}</label>
                <label>Responsable<br>${ownerSelect(n.owner, `setField('${id}','owner',this.value)`, INP)}</label>
                <label>Inicio<br><input type="date" value="${esc(n.start || '')}" ${n.due ? `max="${esc(n.due)}"` : ''} ${datesDerived(n) ? 'disabled title="Calculada: la más temprana de sus tareas y nodos inferiores"' : ''} onchange="setField('${id}','start',this.value)" class="${INP}"></label>
                ${n.parentId ? `<label title="Peso de este nodo en el avance de su padre (vacío: 1, todos iguales)">Peso<br><input type="number" min="0" step="any" value="${n.weight ?? ''}" placeholder="1" onchange="setField('${id}','weight',this.value)" class="${INP} w-20"></label>` : ''}
                <label>Fecha límite<br><input type="date" value="${esc(n.due || '')}" ${n.start ? `min="${esc(n.start)}"` : ''} ${datesDerived(n) ? 'disabled title="Calculada: la más tardía de sus tareas y nodos inferiores"' : ''} onchange="setField('${id}','due',this.value)" class="${INP}"></label>
            </div>
            <div class="flex flex-wrap items-center gap-1 mt-2 text-[10px] text-slate-500">Equipo: ${team.length ? team.map((m, i) => `<button onclick="toggleTeam('${id}',${i})" class="px-2 py-0.5 rounded border ${n.team.includes(m.name) ? 'bg-cyan-600 border-cyan-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}">${esc(m.name)}</button>`).join('') : '<span class="italic">añade personas en 👥 EQUIPO</span>'}</div>`;
        }
        function metaView(n) {
            const par = globalNodes[n.parentId];
            const v = (l, x) => x ? `<span>${l}: <span class="text-white">${esc(x)}</span></span>` : '';
            const bits = [v('Familia', n.family), par ? v('Depende de', par.name) : '', v('Responsable', n.owner), v('Inicio', n.start), v('Fecha límite', n.due), n.weight != null ? v('Peso', String(n.weight)) : ''].filter(Boolean);
            return (bits.length ? `<div class="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">${bits.join('')}</div>` : '')
                + (n.team.length ? `<div class="text-xs text-slate-400 mt-1">${v('Equipo', n.team.join(', '))}</div>` : '');
        }
        function delTask(id, i) { update(id, n => { n.tasks.splice(i, 1); normW(n.tasks); }); }
        function addTask(id) {
            const v = clean(document.getElementById('new-task').value);
            if (!v) return;
            const raw = NaN, ns = (document.getElementById('new-s') || {}).value || '', ne = (document.getElementById('new-e') || {}).value || '';
            update(id, n => {
                n.tasks.push({ text: v, done: false, pr: 0, w: 0, o: n.owner || '', s: ns, e: ne && ne >= ns ? ne : ns });
                const ts = n.tasks;
                if (ts.length === 1) ts[0].w = 1;
                else { let x = isNaN(raw) ? 1 / ts.length : raw; if (x > 1) x /= 100; setWeight(ts, ts.length - 1, x); }
            });
            document.getElementById('new-task').focus();
        }
        // Botón para abrir la ficha de la actividad (dependencias, tramos, fecha límite) desde la vista del nodo
        const fichaBtn = aid => aid ? `<button type="button" data-ficha="${esc(aid)}" onclick="event.stopPropagation();openAct('${esc(aid)}')" title="Ficha de la actividad: dependencias, tramos, fecha límite y recursos" class="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 hover:underline">FICHA ›</button>` : '';
        function setTask(id, i, f, v) {
            update(id, n => {
                const t = n.tasks[i];
                if (f === 'text') t.text = cleanText(v) || t.text;
                else if (f === 'w') { let x = parseFloat(v) || 0; if (x > 1) x /= 100; setWeight(n.tasks, i, x); }
                else if (f === 's' || f === 'e') { t[f] = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; if (t.s && t.e && t.e < t.s) t[f === 's' ? 'e' : 's'] = t[f]; }
                else if (f === 'o') t.o = clean(v);
                else t[f] = Math.max(0, parseFloat(v) || 0);
            });
        }
        function setMilestone(id, i, field, value) { update(id, n => n.milestones[i][field] = clean(value)); }
        function delMilestone(id, i) { update(id, n => n.milestones.splice(i, 1)); }
        function addMilestone(id) {
            const t = clean(document.getElementById('new-ms-title').value);
            const d = clean(document.getElementById('new-ms-date').value);
            if (!t) return;
            update(id, n => n.milestones.push({ title: t, date: d }));
        }
        // ---------- Panel ----------
        function renderDashboard(nodeId, silent = false) {
            const n = globalNodes[nodeId];
            if (!n) return;
            hideMsBubble();
            ganttOf = null;
            selectedId = nodeId;
            const id = esc(n.id);
            const a = agg(n), own = aggOwn(n);
            const hasW = a.p !== null;
            const pct = hasW ? pctOf(a) : Math.min(100, Math.max(0, parseInt(n.progress) || 0));
            const sw = n.tasks.reduce((x, t) => x + t.w, 0);
            let statusColor = 'text-slate-400', barColor = 'bg-slate-500';
            if (n.status === 'At Risk') { statusColor = 'text-red-400'; barColor = 'bg-red-500'; }
            if (n.status === 'Delayed') { statusColor = 'text-amber-400'; barColor = 'bg-amber-500'; }
            if (n.status === 'On Track') { statusColor = 'text-green-400'; barColor = 'bg-green-500'; }
            const inp = 'bg-slate-950 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-cyan-500';
            const card = 'bg-slate-900 p-5 rounded-lg border border-slate-800';
            const E = editMode;
            const h3 = 'text-slate-400 text-xs font-bold tracking-widest uppercase';
            const row = (l, v, c = 'text-slate-200') => `<div class="flex justify-between text-xs py-1"><span class="text-slate-400">${l}</span><span class="font-mono ${c}">${v}</span></div>`;

            const STEPS = [0, 25, 50, 75, 100];
            const cols = E ? '4.5rem minmax(0,1fr) 2.5rem 7.5rem 7.5rem 1rem' : '3.5rem minmax(0,1fr) 2.5rem 6.5rem 6.5rem';
            const lab2 = 'text-[10px] text-slate-500 flex items-center gap-1';
            const porId = {}; planItems().forEach(x => { porId[x.id] = x; });
            const schF = n.tasks.some(t => (porId[t.id] || {}).pred && porId[t.id].pred.length && (t.pr || 0) > 0) ? schedule(gplan()) : null;
            // Con avance, si su predecesora acaba después de su inicio real: aviso en ámbar (no en rojo)
            const confDe = t => { const r = schF && schF.res[t.id]; return r && r.conflicto ? ` <span data-conflicto-tarea="${esc(t.id)}" class="text-amber-300 font-bold" title="Empezó antes de que acabara ${esc((r.empujan || []).map(id => '«' + ((porId[id] || {}).name || id) + '»').join(', '))}">⚠ ${r.conflicto} d</span>` : ''; };
            const predsDe = t => { const it = porId[t.id], tx = it ? predsTxt(it, porId) : ''; return tx ? `<span class="text-[10px] text-slate-500" title="${esc(predsTitulo(it, porId))}">${esc(tx)}${confDe(t)}</span>` : ''; };
            const tasksHTML = n.tasks.length ? n.tasks.map((t, i) => E ? `
                <div class="hover:bg-slate-800 p-2 rounded transition-colors">
                    <div class="grid items-center gap-2" style="grid-template-columns:${cols}">
                        <select onchange="setProgress('${id}',${i},this.value)" title="Avance" class="${inp} w-full">${STEPS.map(v => `<option value="${v}" ${t.pr === v ? 'selected' : ''}>${v}%</option>`).join('')}</select>
                        <input value="${esc(t.text)}" onchange="setTask('${id}',${i},'text',this.value)" class="${inp} w-full min-w-0 ${t.pr === 100 ? 'line-through text-slate-500' : ''}">
                        <span class="text-right text-xs font-mono text-slate-400" title="Peso en el avance del nodo (por duración si hay fechas)">${Math.round(t.w * 100)}%</span>
                        <input type="date" value="${esc(t.s || '')}" title="Inicio" onchange="setTask('${id}',${i},'s',this.value)" class="${inp} w-full">
                        <input type="date" value="${esc(t.e || '')}" title="Fin" onchange="setTask('${id}',${i},'e',this.value)" class="${inp} w-full">
                        <button onclick="delTask('${id}',${i})" class="text-slate-600 hover:text-red-400 text-xs" title="Eliminar">✕</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1" style="padding-left:5rem">
                        <label class="${lab2}" title="${t.pr === 100 ? 'Track record: quién realizó la tarea' : 'Responsable'}">${t.pr === 100 ? '✔ Realizada por' : '👤'}${ownerSelect(t.o, `setTask('${id}',${i},'o',this.value)`, inp + ' w-32')}</label>${fichaBtn(t.id)}${predsDe(t)}
                    </div>
                </div>` : `
                <div class="p-2 rounded hover:bg-slate-800/60">
                    <div class="grid items-center gap-2" style="grid-template-columns:${cols}">
                        <span class="text-xs font-mono text-slate-400"><span class="${t.pr === 100 ? 'text-green-400' : t.pr > 0 ? 'text-amber-400' : 'text-slate-600'}">${t.pr === 100 ? '☑' : t.pr > 0 ? '◐' : '☐'}</span> ${t.pr}%</span>
                        <span class="min-w-0 break-words ${t.pr === 100 ? 'line-through text-slate-500' : 'text-slate-300'}">${esc(t.text)}</span>
                        <span class="text-right text-xs font-mono text-slate-400" title="Peso en el avance del nodo">${Math.round(t.w * 100)}%</span>
                        <span class="text-xs font-mono text-slate-400">${esc(t.s || '—')}</span><span class="text-xs font-mono text-slate-400">${esc(t.e || '—')}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 mt-0.5" style="padding-left:3.5rem">${t.o ? `<span class="${t.pr === 100 ? 'text-green-400/80' : ''}">${t.pr === 100 ? '✔ Realizada por ' : '👤 '}${esc(t.o)}</span>` : ''}${fichaBtn(t.id)}${predsDe(t)}</div>
                </div>`).join('') : '<div class="text-slate-500 text-xs italic p-2">Sin tareas asociadas.</div>';

            // Hitos del nodo: con fecha fija o anclados a una tarea (⚓; su fecha la calcula la planificación). Cada uno tiene su ficha.
            const anclaHito = m => { const it = m.id && planItems().find(x => x.id === m.id); return it && ancla(it) ? `<span class="text-[10px] text-slate-400" title="Anclado: la fecha la calcula la planificación">⚓ ${esc(anclaTxt(it))}</span>` : ''; };
            const msHTML = n.milestones.length ? n.milestones.map((m, i) => E ? `
                <div class="flex flex-wrap items-center gap-2 bg-slate-800/50 p-2 rounded border-l-2 border-cyan-500 mb-2">
                    <input class="${inp} flex-1 min-w-[90px] text-cyan-400 font-bold" value="${esc(m.title)}" onchange="setMilestone('${id}',${i},'title',this.value)">
                    <input class="${inp}" type="${/^\d{4}-\d{2}-\d{2}$/.test(m.date) ? 'date' : 'text'}" value="${esc(m.date)}" placeholder="fecha" onchange="setMilestone('${id}',${i},'date',this.value)">
                    ${anclaHito(m)}${fichaBtn(m.id)}
                    <button onclick="delMilestone('${id}',${i})" class="text-slate-600 hover:text-red-400 text-xs" title="Eliminar">✕</button>
                </div>` : `
                <div onclick="showMilestone('${id}',${i})" title="Ver datos del hito" class="cursor-pointer hover:bg-slate-700 flex flex-wrap justify-between items-center gap-3 bg-slate-800/50 p-3 rounded border-l-2 border-cyan-500 mb-2">
                    <span class="text-cyan-400 font-bold text-xs">◆ ${esc(m.title)}</span>
                    <span class="flex items-center gap-3 text-[10px] text-slate-400">${anclaHito(m)}<span class="text-slate-300 text-xs font-mono">${esc(m.date)}</span>${fichaBtn(m.id)}</span>
                </div>`).join('') : '<div class="text-slate-500 text-xs italic mb-2">Sin hitos definidos.</div>';
            const kidsHTML = n.children.length ? `
                <div class="${card}">
                    <h3 class="${h3} mb-3">Desglose por subnivel</h3>
                    ${n.children.map(c => { const k = agg(c); const p = pctOf(k); return `
                    <div class="flex justify-between gap-2 text-xs py-1 border-b border-slate-800 last:border-0">
                        <span class="text-slate-300 truncate">${esc(c.id)}</span>
                        <span class="font-mono text-slate-400 whitespace-nowrap">${p === null ? '—' : p + '%'}${c.weight != null ? ` · peso ${esc(String(c.weight))}` : ''}</span>
                    </div>`; }).join('')}
                </div>` : '';

            const box = document.getElementById('dashboard-content');
            box.className = 'h-full';
            box.innerHTML = `
                <div class="h-full flex flex-col w-full ${silent ? '' : 'animate-fade-in'}">
                    <div class="flex flex-wrap justify-between items-end gap-4 mb-6 border-b border-slate-800 pb-4">
                        <div class="min-w-0 flex-1">
                            ${E ? `
                            <div class="flex items-center gap-2 mb-1">
                                ${typeSelect(n, inp + ' text-cyan-500 font-bold uppercase')}
                                <span class="text-cyan-500 text-xs font-bold">// ${id}</span>
                            </div>
                            <input value="${esc(n.name)}" onchange="setField('${id}','name',this.value)" title="Nombre" class="${inp} w-full text-xl md:text-2xl font-bold text-white">${descEdit(n)}${famList()}${metaEdit(n)}<div class="mt-3"><div class="flex flex-wrap gap-2"><button onclick="openNewNode('${id}')" class="${ADD_BTN}">+ AÑADIR SUBNIVEL</button><button onclick="abrirCambioCodigo('${id}')" title="Cambia el código (ID) del nodo; sus tareas y actividades conservan el suyo" class="px-4 py-2 rounded border border-slate-500 text-slate-200 hover:bg-slate-700 text-xs font-bold">Cambiar código…</button><button onclick="delNode('${id}')" class="px-4 py-2 rounded border border-red-500 text-red-400 hover:bg-slate-800 text-xs font-bold">🗑 ELIMINAR NODO</button></div></div>`
                            : `
                            <div class="text-cyan-500 text-xs font-bold tracking-widest uppercase mb-1">${esc(n.type)} // ${id}</div>
                            <h2 class="text-2xl md:text-3xl font-bold text-white">${esc(n.name)} ${helpBtn('nodo')}</h2>${n.desc ? `<p class="text-sm text-slate-300 mt-1 max-w-3xl">${esc(n.desc)}</p>` : ''}${metaView(n)}`}
                        </div>
                        <div class="text-right flex flex-col items-end gap-2">
                            ${E ? `
                            <select onchange="setField('${id}','status',this.value)" class="${inp} text-base font-bold uppercase ${statusColor}">
                                ${['On Track','Delayed','At Risk'].map(s => `<option value="${s}" ${n.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                                ${['On Track','Delayed','At Risk'].includes(n.status) ? '' : `<option selected>${esc(n.status)}</option>`}
                            </select>
                            <button onclick="openTrl('${id}')" title="${esc(trlDesc(n.trl))}" class="${inp} text-white font-bold">TRL ${esc(n.trl)} ▾</button>`
                            : `
                            <div class="text-2xl font-bold uppercase tracking-wider ${statusColor}">${esc(n.status)}</div>
                            <div class="text-white text-sm font-bold" title="${esc(trlDesc(n.trl))}">TRL ${esc(n.trl)}</div>`}
                        </div>
                    </div>

                    <div class="dash-grid grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 flex-1">
                        <div class="flex flex-col gap-6">
                            <div class="${card}">
                                <div class="flex justify-between items-center mb-2">
                                    <h3 class="${h3}">${hasW ? 'Avance técnico (ponderado)' : 'Avance de Integración'}</h3>
                                    <span id="pct-label" class="text-white font-mono">${pct}%</span>
                                </div>
                                <div class="w-full bg-slate-950 h-3 rounded-full overflow-hidden border border-slate-800">
                                    <div class="h-full ${barColor} transition-all duration-500" style="width:${pct}%"></div>
                                </div>
                                ${hasW
                                    ? `<div class="mt-3">${row('Avance de tareas propias', own.p === null ? '—' : pctOf(own) + '%')}${row('Tareas completadas', `${a.nd}/${a.nt}`)}</div>`
                                    : !E ? '' : `<input type="range" min="0" max="100" value="${pct}" class="w-full accent-cyan-500 mt-3" oninput="document.getElementById('pct-label').textContent=this.value+'%'" onchange="setField('${id}','progress',this.value)">
                                       <div class="text-[10px] text-slate-500 mt-1">Manual: se calculará solo al añadir tareas con peso.</div>`}
                            </div>

                            ${kidsHTML}

                            <div class="${card} flex-1">
                                <div class="flex justify-between items-center mb-4 gap-2"><h3 class="${h3}">Línea de Tiempo (Hitos)</h3>${`<button onclick="showGantt('${id}')" class="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-400 text-[10px] font-bold px-2 py-1 rounded whitespace-nowrap">📊 PLANIFICACIÓN</button>`}</div>
                                ${msHTML}
                                ${E ? `<div class="flex flex-wrap gap-2 mt-3">
                                    <input id="new-ms-title" class="${inp} flex-1 min-w-[90px]" placeholder="Nuevo hito">
                                    <input id="new-ms-date" type="date" class="${inp}">
                                    <button onclick="addMilestone('${id}')" class="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold px-3 rounded">+</button>
                                </div>` : ''}
                            </div>
                        </div>

                        <div class="${card} flex flex-col min-w-0">
                            <div class="flex justify-between items-center mb-2 border-b border-slate-800 pb-2">
                                <h3 class="${h3}">Tareas</h3>
                                <span class="text-xs bg-slate-800 px-2 py-1 rounded text-slate-400">${own.nd}/${own.nt}</span>
                            </div>
                            <div class="overflow-y-auto space-y-1 flex-1">
                            <div class="grid gap-2 px-2 text-[10px] text-slate-500" style="grid-template-columns:${cols}"><span>Avance</span><span>Tarea</span><span class="text-right">Peso</span><span>Inicio</span><span>Fin</span>${E ? '<span></span>' : ''}</div>
                            ${tasksHTML}</div>
                            ${E ? `<div class="flex flex-wrap gap-2 mt-4 pt-3 border-t border-slate-800">
                                <input id="new-task" class="${inp} flex-1 min-w-[120px]" placeholder="Nueva tarea…" onkeydown="if(event.key==='Enter')addTask('${id}')">
                                <input id="new-s" type="date" title="Inicio" class="${inp} w-[7.5rem]"><input id="new-e" type="date" title="Fin" class="${inp} w-[7.5rem]">
                                <button onclick="addTask('${id}')" class="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold px-3 rounded">AÑADIR</button>
                            </div>` : ''}
                        </div>
                    </div>
                </div>`;
        }
