        // ===== Validación de datos (antes «módulo debug»): comprueba los datos introducidos sin modificarlos =====
        // validateData() revisa el dashboard activo; validateData({ GN, team }) revisa datos aún no cargados (asistente, importación guiada).
        const VAL_LOG = [];
        window.addEventListener('error', e => VAL_LOG.push({ t: new Date().toLocaleTimeString(), m: (e.message || 'error') + (e.lineno ? ' (línea ' + e.lineno + ')' : '') }));
        window.addEventListener('unhandledrejection', e => VAL_LOG.push({ t: new Date().toLocaleTimeString(), m: 'Promesa rechazada: ' + ((e.reason && e.reason.message) || e.reason) }));
        const VAL_ISO = /^\d{4}-\d{2}-\d{2}$/, vDay = s => { if (!VAL_ISO.test(s || '')) return null; const t = Date.parse(s); return isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s || +s.slice(0, 4) < 1900 || +s.slice(0, 4) > 2199 ? null : Math.round(t / 864e5); }, vFmt = d => new Date(d * 864e5).toISOString().slice(0, 10);

        function validateData(src) {
            const live = !src, GN = live ? globalNodes : src.GN, tm = live ? (team || []) : (src.team || []);
            const R = [], add = (sev, area, msg, ref) => R.push({ sev, area, msg, ref: ref || {} });
            if (!GN || !Object.keys(GN).length) { add('error', 'Datos', 'No hay nodos cargados.'); return { R, ctx: null }; }
            const nodes = Object.values(GN), names = {};
            tm.forEach(m => { names[m.name] = (names[m.name] || 0) + 1; });
            // Equipo
            Object.keys(names).forEach(n => { if (names[n] > 1) add('error', 'Equipo', 'Nombre duplicado en el equipo: ' + n, { res: n }); });
            tm.forEach(m => { if (!m.role) add('warn', 'Equipo', 'Sin perfil/rol: ' + m.name, { res: m.name }); });
            // Nodos y tareas PBS
            nodes.forEach(n => {
                const ref = { node: n.id }, p = GN[n.parentId], s = vDay(n.start), e = vDay(n.due);
                if (n.parentId && !p) add('error', 'Nodos', n.id + ': su padre «' + n.parentId + '» no existe', ref);
                if (n.start && s === null) add('error', 'Fechas', n.name + ': fecha de inicio no válida (' + n.start + ')', ref);
                if (n.due && e === null) add('error', 'Fechas', n.name + ': fecha límite no válida (' + n.due + ')', ref);
                if (s !== null && e !== null && e < s) add('error', 'Fechas', n.name + ': la fecha límite es anterior al inicio', ref);
                if (p && s !== null && e !== null) { const ps = vDay(p.start), pe = vDay(p.due); if (ps !== null && pe !== null && (s < ps || e > pe)) add('warn', 'Fechas', n.name + ': sus fechas se salen de las de «' + p.name + '»', ref); }
                if (!n.children.length && !n.tasks.length) add('info', 'Tareas', n.name + ': nodo final sin tareas', ref);
                if ((n.desc || '').length > DESC_MAX) add('error', 'Descripción', n.name + ': la descripción tiene ' + n.desc.length + ' caracteres (máximo ' + DESC_MAX + ')', ref);
                else if (!n.desc && /^product$/i.test(n.type)) add('warn', 'Descripción', n.name + ': producto sin descripción', ref);
                if (n.tasks.length) {
                    const sw = n.tasks.reduce((a, t) => a + (t.w || 0), 0);
                    if (Math.abs(sw - 1) > 0.02) add('warn', 'Tareas', n.name + ': los pesos de las tareas suman ' + sw.toFixed(3) + ' (deberían sumar 1)', ref);
                    n.tasks.forEach(t => {
                        const ts = vDay(t.s), te = vDay(t.e), tr = { node: n.id };
                        if (!(t.pr >= 0 && t.pr <= 100)) add('error', 'Tareas', n.name + ' › «' + t.text + '»: avance fuera de 0-100 (' + t.pr + ')', tr);
                        if (t.w < 0) add('error', 'Tareas', n.name + ' › «' + t.text + '»: peso negativo', tr);
                        if ((t.s && ts === null) || (t.e && te === null)) add('error', 'Fechas', n.name + ' › «' + t.text + '»: fecha no válida (' + (t.s && ts === null ? t.s : t.e) + '); la planificación no la tiene en cuenta', tr);
                        if (ts !== null && te !== null && te < ts) add('error', 'Fechas', n.name + ' › «' + t.text + '»: termina antes de empezar', tr);
                        if ((t.s && !t.e) || (!t.s && t.e)) add('warn', 'Fechas', n.name + ' › «' + t.text + '»: tiene solo una de las dos fechas', tr);
                        if (!t.s && !t.e && (t.pr || 0) < 100) add('info', 'Fechas', n.name + ' › «' + t.text + '»: sin fechas', tr);
                        if (t.o && !isSub(t.o) && !isHire(t.o) && !names[t.o]) add('warn', 'Asignaciones', n.name + ' › «' + t.text + '»: responsable «' + t.o + '» no está en el equipo', tr);
                        if (!t.o && (t.pr || 0) < 100) add('info', 'Asignaciones', n.name + ' › «' + t.text + '»: sin responsable', tr);
                    });
                }
                if (n.owner && !isSub(n.owner) && !isHire(n.owner) && !names[n.owner]) add('warn', 'Asignaciones', n.name + ': responsable «' + n.owner + '» no está en el equipo', ref);
                (n.team || []).forEach(m => { if (!isSub(m) && !names[m]) add('info', 'Asignaciones', n.name + ': miembro «' + m + '» no está en el equipo', ref); });
                const sib = {}; n.children.forEach(c => { sib[c.name] = (sib[c.name] || 0) + 1; });
                Object.keys(sib).forEach(k => { if (sib[k] > 1) add('warn', 'Nodos', n.name + ': tiene ' + sib[k] + ' hijos con el mismo nombre «' + k + '»', ref); });
                (n.milestones || []).forEach(m => { if (m.date && vDay(m.date) === null) add('error', 'Hitos', n.name + ' › «' + m.title + '»: fecha no válida (' + m.date + ')', ref); });
            });
            let items = [], plan = null, sch = null, ri = null;
            if (live) {
                // Planificación
                const np = cur().nodePlans || {}, seen = {};
                Object.keys(np).forEach(k => {
                    if (!GN[k] && np[k].length) add('warn', 'Plan', 'Actividades de un nodo que ya no existe «' + k + '» (' + np[k].length + ')');
                    if (!GN[k]) return;
                    np[k].forEach(i => { items.push(i); if (seen[i.id]) add('error', 'Plan', 'ID de actividad duplicado: ' + i.id, { item: i.id }); seen[i.id] = 1; });
                });
                try { plan = gplan(); sch = schedule(plan); ri = resInfo(plan, sch); } catch (e) { add('error', 'Plan', 'Fallo al calcular la planificación: ' + e.message); }
                if (sch && sch.cyc) add('error', 'Plan', 'La red de precedencias tiene un ciclo');
                items.forEach(i => {
                    const ref = { item: i.id, node: i.nodeId }, n = GN[i.nodeId];
                    if (!n) return;
                    if (i.type !== 'task' && i.type !== 'ms') add('error', 'Plan', '«' + i.name + '»: tipo desconocido (' + i.type + ')', ref);
                    if (i.type === 'task' && !(Math.round(+i.dur) >= 1)) add('error', 'Plan', '«' + i.name + '»: duración no válida (' + i.dur + ')', ref);
                    if (i.start && vDay(i.start) === null) add('error', 'Plan', '«' + i.name + '»: fecha de inicio no válida (' + i.start + ')', ref);
                    (i.pred || []).forEach(p => { if (!seen[p.id]) add('error', 'Plan', '«' + i.name + '»: predecesora inexistente «' + p.id + '»', ref); if (p.id === i.id) add('error', 'Plan', '«' + i.name + '»: es predecesora de sí misma', ref); });
                    const r = sch && sch.res[i.id], ns = vDay(n.start), ne = vDay(n.due);
                    if (r && r.conflicto) add('warn', 'Plan', '«' + i.name + '» empezó antes de que acabara ' + (r.empujan || []).map(id => '«' + ((items.find(x => x.id === id) || {}).name || id) + '»').join(', ') + ' (' + r.conflicto + ' d háb.): su inicio real queda fijo', ref);
                    if (r && ns !== null && ne !== null && i.type === 'task' && (r.s < ns || r.e - 1 > ne)) add('warn', 'Plan', '«' + i.name + '» (' + vFmt(r.s) + ' → ' + vFmt(r.e - 1) + ') se sale de las fechas de su nodo «' + n.name + '»', ref);
                    if (i.limite) { const L = vDay(i.limite), fin = r && (i.type === 'ms' ? r.s : r.e - 1); if (L === null) add('error', 'Plan', '«' + i.name + '»: fecha límite no válida (' + i.limite + ')', ref); else if (r && fin > L) add('warn', 'Plan', '«' + i.name + '» acaba el ' + vFmt(fin) + ', después de su fecha límite (' + vFmt(L) + ')', ref); }
                    const res = i.res || [], al = i.alloc || {}, dup = {};
                    if (i.type === 'task' && !res.length && (i.pr || 0) < 100) add('warn', 'Asignaciones', '«' + i.name + '» (' + n.name + '): sin recurso asignado', ref);
                    res.forEach(x => {
                        if (dup[x]) add('warn', 'Asignaciones', '«' + i.name + '»: recurso repetido «' + x + '»', ref); dup[x] = 1;
                        if (!isHire(x) && !isSub(x) && !names[x]) add('error', 'Recursos', '«' + i.name + '»: el recurso «' + x + '» no existe en el equipo', ref);
                        const a = al[x] == null ? 100 : al[x];
                        if (!(a >= 1 && a <= 100)) add('error', 'Recursos', '«' + i.name + '»: dedicación de «' + x + '» fuera de 1-100 (' + a + ')', ref);
                        else if (i.type === 'task' && !isSub(x) && a < MIN_ALLOC) add('warn', 'Recursos', '«' + i.name + '»: «' + x + '» tiene ' + a + ' % (mínimo ' + MIN_ALLOC + ' %)', ref);
                    });
                    Object.keys(al).forEach(k => { if (!res.includes(k)) add('warn', 'Asignaciones', '«' + i.name + '»: dedicación huérfana de «' + k + '»', ref); });
                });
                if (ri) Object.keys(ri).forEach(k => { const o = ri[k]; if (!isSub(k) && o.over) add('error', isHire(k) ? 'Contrataciones' : 'Recursos', k + ': sobrecarga en ' + o.over + ' día(s) (esfuerzo ' + (+o.effort).toFixed(1) + ' d·p)', { res: k }); });
                tm.forEach(m => {
                    const used = items.some(i => (i.res || []).includes(m.name)) || nodes.some(n => n.owner === m.name || (n.team || []).includes(m.name) || n.tasks.some(t => t.o === m.name));
                    if (!used) add('info', 'Equipo', m.name + ': no tiene ninguna asignación', { res: m.name });
                });
            }
            const ord = { error: 0, warn: 1, info: 2 };
            R.sort((x, y) => ord[x.sev] - ord[y.sev]);
            return { R, ctx: { GN, nodes, items, plan, sch, ri, team: tm } };
        }
        const valCount = R => R.reduce((c, x) => (c[x.sev]++, c), { error: 0, warn: 0, info: 0 });

        // Inspector: ficha completa de un nodo, actividad o recurso
        function valInspect(q, ctx) {
            q = (q || '').trim();
            if (!q || !ctx) return 'Escribe un ID de nodo, de actividad o el nombre de un recurso.';
            const out = {}, n = ctx.GN[q], it = ctx.items.find(i => i.id === q), r = ctx.ri && ctx.ri[q];
            if (n) {
                out.nodo = { id: n.id, tipo: n.type, nombre: n.name, padre: n.parentId, hijos: n.children.map(c => c.id), estado: n.status, inicio: n.start, fin: n.due, responsable: n.owner, equipo: n.team, tareas: n.tasks, hitos: n.milestones };
                try { const a = agg(n); out.agregado = { tareas: a.nt, hechas: a.nd, avance: pctOf(a) }; } catch (e) { }
                out.actividades = ctx.items.filter(i => i.nodeId === n.id).map(i => { const x = ctx.sch && ctx.sch.res[i.id]; return { id: i.id, nombre: i.name, recursos: i.res, avance: i.pr, inicio: x && vFmt(x.s), fin: x && vFmt(x.e - 1), holgura: x && x.slack, critica: x && x.crit }; });
            }
            if (it) { const x = ctx.sch && ctx.sch.res[it.id]; out.actividad = it; if (x) out.calendario = { inicio: vFmt(x.s), fin: vFmt(x.e - 1), holgura: x.slack, critica: x.crit }; }
            if (r) out.recurso = { nombre: q, rol: (ctx.team.find(m => m.name === q) || {}).role, tareas: r.list.map(x => ({ actividad: x.i.name, nodo: x.i.nodeId, dedicacion: x.a, inicio: vFmt(x.r.s), fin: vFmt(x.r.e - 1) })), esfuerzo: r.effort, dias_sobrecarga: r.over };
            if (!n && !it && !r) return 'Sin coincidencias para «' + q + '».';
            return JSON.stringify(out, null, 2);
        }

        // Lista de hallazgos (se reutiliza en el asistente y en la importación guiada)
        const VAL_COL = { error: 'text-red-400', warn: 'text-amber-400', info: 'text-slate-400' }, VAL_LBL = { error: 'Error', warn: 'Aviso', info: 'Info' };
        function valListHTML(R, opts = {}) {
            const list = R.filter(x => (!opts.f || opts.f === 'all' || x.sev === opts.f) && (!opts.q || (x.area + ' ' + x.msg).toLowerCase().includes(opts.q.toLowerCase())));
            if (!list.length) return '<div class="text-green-400 text-xs py-2">✔ Sin hallazgos' + (opts.f && opts.f !== 'all' || opts.q ? ' con este filtro' : '') + '.</div>';
            const by = {}; list.forEach(x => (by[x.area] = by[x.area] || []).push(x));
            return Object.keys(by).map(a => `<div class="mt-3"><div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">${esc(a)} (${by[a].length})</div>`
                + by[a].map(x => `<div class="flex gap-2 items-start text-xs py-1 border-t border-slate-800"><span class="${VAL_COL[x.sev]} font-bold shrink-0 w-12">${VAL_LBL[x.sev]}</span><span class="flex-1 text-slate-300">${esc(x.msg)}</span>${opts.links !== false && x.ref.node && globalNodes[x.ref.node] ? `<button onclick="closeValidation();goNode('${esc(x.ref.node)}')" class="text-cyan-400 hover:underline shrink-0">ir</button>` : ''}${opts.links !== false && (x.ref.item || x.ref.res || x.ref.node) ? `<button onclick="valTab('ins','${esc(x.ref.item || x.ref.res || x.ref.node)}')" class="text-violet-300 hover:underline shrink-0">inspeccionar</button>` : ''}</div>`).join('') + '</div>').join('');
        }

        // ----- Ventana «Validación de datos»
        let valState = { tab: 'res', f: 'all', q: '', ins: '' };
        function ensureValModal() {
            if (document.getElementById('val-modal')) return;
            document.body.insertAdjacentHTML('beforeend', `<div id="val-modal" class="hidden fixed inset-0 bg-slate-950/90 flex items-center justify-center z-50 backdrop-blur-sm p-3" onclick="if(event.target===this)closeValidation()">
                <div class="bg-slate-900 border border-slate-700 rounded-lg w-full max-w-3xl h-[85vh] flex flex-col shadow-2xl">
                    <div class="flex items-center gap-2 p-4 border-b border-slate-800 flex-wrap"><h2 class="font-bold text-cyan-400 tracking-widest text-sm">✓ VALIDACIÓN DE DATOS</h2>${helpBtn('validacion')}<span id="val-counts" class="text-xs ml-2"></span><span class="flex-1"></span><button onclick="closeValidation()" class="text-slate-400 hover:text-white text-lg leading-none" aria-label="Cerrar">×</button></div>
                    <div id="val-tabs" class="flex gap-2 px-4 pt-3 flex-wrap"></div>
                    <div id="val-body" class="flex-1 overflow-auto p-4"></div>
                </div></div>`);
        }
        function openValidation(tab) { ensureValModal(); if (tab) valState.tab = tab; document.getElementById('val-modal').classList.remove('hidden'); drawValidation(); }
        function closeValidation() { const m = document.getElementById('val-modal'); if (m) m.classList.add('hidden'); }
        function valTab(t, ins) { valState.tab = t; if (ins !== undefined) valState.ins = ins; drawValidation(); }
        function valSet(k, v) { valState[k] = v; drawValidation(); if (k === 'q') { const i = document.getElementById('val-q'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } } }
        function drawValidation() {
            const { R, ctx } = validateData(), c = valCount(R), S = valState;
            document.getElementById('val-counts').innerHTML = `<span class="text-red-400">${c.error} errores</span> · <span class="text-amber-400">${c.warn} avisos</span> · <span class="text-slate-400">${c.info} info</span>`;
            const tb = (id, t) => `<button onclick="valTab('${id}')" class="px-3 py-1.5 rounded text-xs font-bold border ${S.tab === id ? 'bg-cyan-600 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-600'}">${t}</button>`;
            document.getElementById('val-tabs').innerHTML = tb('res', 'Comprobaciones') + tb('rec', 'Recursos') + tb('ins', 'Inspector') + tb('dat', 'Datos') + tb('log', 'Errores (' + VAL_LOG.length + ')')
                + `<span class="flex-1"></span><button onclick="drawValidation()" class="px-3 py-1.5 rounded text-xs border border-slate-600 text-slate-300" title="Volver a comprobar">↻</button><button onclick="valCopy()" class="px-3 py-1.5 rounded text-xs border border-slate-600 text-slate-300">Copiar informe</button>`;
            const fb = (f, t) => `<button onclick="valSet('f','${f}')" class="px-2 py-1 rounded text-xs border ${S.f === f ? 'bg-slate-700 text-white border-slate-500' : 'border-slate-700 text-slate-400'}">${t}</button>`;
            let body = '';
            if (S.tab === 'res') body = `<div class="flex gap-2 flex-wrap items-center">${fb('all', 'Todo')}${fb('error', 'Errores')}${fb('warn', 'Avisos')}${fb('info', 'Info')}<input id="val-q" value="${esc(S.q)}" oninput="valSet('q',this.value)" placeholder="Filtrar…" class="flex-1 min-w-[120px] bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"></div>` + valListHTML(R, S);
            else if (S.tab === 'ins') body = `<div class="flex gap-2"><input id="val-ins" value="${esc(S.ins)}" list="val-ids" onkeydown="if(event.key==='Enter')valTab('ins',this.value)" placeholder="ID de nodo / actividad / recurso" class="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"><button onclick="valTab('ins',document.getElementById('val-ins').value)" class="px-3 py-1 rounded text-xs bg-cyan-600 text-white">Ver</button></div><datalist id="val-ids">${ctx ? ctx.nodes.map(n => `<option value="${esc(n.id)}">`).join('') + ctx.items.map(i => `<option value="${esc(i.id)}">`).join('') + ctx.team.map(m => `<option value="${esc(m.name)}">`).join('') : ''}</datalist><pre class="whitespace-pre-wrap break-words text-xs text-slate-300 mt-3">${esc(valInspect(S.ins, ctx))}</pre>`;
            else if (S.tab === 'rec' && ctx) {
                const rows = Object.keys(ctx.ri || {}).sort().map(k => { const o = ctx.ri[k]; return `<tr class="border-t border-slate-800"><td class="py-1 pr-2"><button onclick="valTab('ins','${esc(k)}')" class="hover:underline text-left">${esc(k)}</button></td><td class="text-right">${o.list.length}</td><td class="text-right">${(+o.effort).toFixed(1)}</td><td class="text-right ${o.over ? 'text-red-400' : 'text-green-400'}">${o.over}</td></tr>`; }).join('');
                const idle = ctx.team.filter(m => !ctx.ri || !ctx.ri[m.name]).map(m => esc(m.name)).join(', ');
                body = `<table class="w-full text-xs text-slate-300"><tr class="text-slate-500"><th class="text-left">Recurso</th><th class="text-right">Actividades</th><th class="text-right">d·p</th><th class="text-right">Días de sobrecarga</th></tr>${rows || '<tr><td colspan="4" class="py-2 text-slate-500">No hay recursos asignados en la planificación.</td></tr>'}</table>${idle ? `<div class="mt-3 text-xs text-slate-500">Sin actividades planificadas: ${idle}</div>` : ''}`;
            } else if (S.tab === 'log') body = VAL_LOG.length ? VAL_LOG.map(l => `<div class="text-xs py-1 border-t border-slate-800"><span class="text-slate-500">${l.t}</span> <span class="text-red-400">${esc(l.m)}</span></div>`).join('') : '<div class="text-green-400 text-xs">Sin errores de ejecución desde que se cargó la página.</div>';
            else if (S.tab === 'dat' && ctx) { let sz = 0; try { sz = JSON.stringify(DB).length; } catch (e) { } body = `<div class="text-xs text-slate-300 space-y-1"><div>Versión de la aplicación: <b>${APP_VERSION}</b></div><div>Dashboards: <b>${DB.list.length}</b> · activo: <b>${esc(cur().title)}</b></div><div>Nodos: <b>${ctx.nodes.length}</b> · tareas: <b>${ctx.nodes.reduce((a, n) => a + n.tasks.length, 0)}</b> · actividades: <b>${ctx.items.length}</b> · equipo: <b>${ctx.team.length}</b></div><div>Tamaño de los datos: <b>${(sz / 1024).toFixed(1)} KB</b></div></div>`; }
            document.getElementById('val-body').innerHTML = body;
        }
        function valCopy() { const R = validateData().R; showText('Informe de validación', 'INFORME DE VALIDACIÓN ' + new Date().toISOString() + '\n' + R.map(x => '[' + VAL_LBL[x.sev] + '] ' + x.area + ': ' + x.msg).join('\n'), 'validacion-' + today() + '.txt'); }
        // Contador en el botón de la cabecera (errores en rojo, si no avisos en ámbar)
        let valTimer = null;
        function refreshValBadge() {
            clearTimeout(valTimer);
            valTimer = setTimeout(() => {
                const b = document.getElementById('val-badge'); if (!b) return;
                let c; try { c = valCount(validateData().R); } catch (e) { return; }
                b.textContent = c.error ? c.error : c.warn ? c.warn : '';
                b.className = c.error ? 'ml-1 px-1.5 rounded-full bg-red-600 text-white text-[10px]' : c.warn ? 'ml-1 px-1.5 rounded-full bg-amber-600 text-white text-[10px]' : 'hidden';
                b.parentElement.title = `Validación de datos: ${c.error} errores, ${c.warn} avisos, ${c.info} info`;
            }, 300);
        }
        document.addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); openValidation(); } });
