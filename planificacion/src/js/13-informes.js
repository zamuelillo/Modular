        function openRep(kind) { closeList(); repKind = kind; repMode = true; planMode = false; hireMode = false; subMode = false; currentRoot = null; selectedId = null; ganttOf = null; hideMsBubble(); applyView(); }
        function snapNow() {
            const nodes = {};
            Object.values(globalNodes).forEach(n => {
                const t = {}; n.tasks.forEach(x => { t[x.text] = x.pr; });
                nodes[n.id] = { name: n.name, prod: (prodOf(n) || {}).id || '', s: n.status, p: pctOf(agg(n)) ?? (parseInt(n.progress) || 0), due: n.due || '', t };
            });
            const S = subSummary();
            return { at: new Date().toISOString(), nodes, sub: { n: S.P.length, ref: S.ref, val: S.val, count: S.count } };
        }
        function takeSnap() {
            const a = (cur().snaps = cur().snaps || []);
            a.push(snapNow());
            if (a.length > 12) a.shift();
            repBase = -1; dbSave(); renderRep(); toast('Foto de seguimiento guardada.');
        }
        function setRepBase(v) { repBase = parseInt(v); renderRep(); }
        function repDiff(base) {
            const scope = scopeNodes(), out = { done: [], prog: [], late: [], better: [], riskIn: [], riskOut: [], isNew: [] };
            scope.forEach(n => {
                const b = base.nodes[n.id], p = pctOf(agg(n)) ?? (parseInt(n.progress) || 0);
                if (!b) { out.isNew.push({ n }); return; }
                n.tasks.forEach(t => { if (t.pr === 100 && b.t[t.text] !== undefined && b.t[t.text] < 100) out.done.push({ n, t }); });
                if (p > b.p) out.prog.push({ n, d: p - b.p, from: b.p, to: p });
                const slip = n.due && b.due && n.due > b.due;
                if ((RANK[n.status] ?? 0) > (RANK[b.s] ?? 0) && n.status === 'Delayed' || slip) out.late.push({ n, from: b.s, slip: slip ? `fecha límite ${b.due} → ${n.due}` : '' });
                if ((RANK[n.status] ?? 0) < (RANK[b.s] ?? 0)) out.better.push({ n, from: b.s });
                if (n.status === 'At Risk' && b.s !== 'At Risk') out.riskIn.push({ n, from: b.s });
                if (n.status !== 'At Risk' && b.s === 'At Risk') out.riskOut.push({ n, from: b.s });
            });
            out.prog.sort((a, b) => b.d - a.d);
            return out;
        }
        function renderRep() {
            const el = document.getElementById('rep-container');
            if (!el) return;
            const dir = repKind === 'dir', snaps = cur().snaps || [], bi = snaps.length ? (repBase >= 0 && repBase < snaps.length ? repBase : snaps.length - 1) : -1, base = snaps[bi];
            const dtf = s => new Date(s).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
            const tbn = (on) => `px-3 py-2 rounded border text-xs font-bold ${on ? 'bg-cyan-600 border-cyan-400 text-white' : 'border-slate-600 text-slate-300 hover:bg-slate-700'}`;
            const head = `<div class="flex flex-wrap items-center gap-2 mb-4"><h2 class="text-xl font-bold text-white mr-2">Vista ${dir ? 'de dirección' : 'del equipo'}</h2>
                <button onclick="openRep('dir')" class="${tbn(dir)}">DIRECCIÓN</button><button onclick="openRep('team')" class="${tbn(!dir)}">EQUIPO</button>${helpBtn('informes', 'ml-1')}
                <span class="flex-1"></span>
                ${snaps.length ? `<label class="text-[11px] text-slate-400 flex items-center gap-1">Comparar con <select onchange="setRepBase(this.value)" class="${INP}">${snaps.map((x, k) => `<option value="${k}" ${k === bi ? 'selected' : ''}>${dtf(x.at)}</option>`).join('')}</select></label>` : ''}
                <button onclick="takeSnap()" class="${ADD_BTN}">GUARDAR FOTO ACTUAL</button></div>`;
            const nodeRow = (n, extra, col = 'border-slate-600') => `<div onclick="goNode('${esc(n.id)}')" class="cursor-pointer bg-slate-900 border-l-4 ${col} rounded px-3 py-2 text-xs hover:bg-slate-800"><span class="text-white font-bold">${esc(n.name)}</span> <span class="text-slate-500">· ${esc((prodOf(n) || n).name)}</span>${extra ? `<div class="text-slate-400">${extra}</div>` : ''}</div>`;
            const sec = (title, color, rows, empty) => `<div class="bg-slate-900/50 border border-slate-800 rounded-lg p-3"><div class="text-xs font-bold uppercase tracking-widest ${color} mb-2">${title} (${rows.length})</div><div class="space-y-1">${rows.join('') || `<div class="text-xs italic text-slate-500">${empty}</div>`}</div></div>`;
            const subBlock = dir ? `<div class="bg-slate-900/50 border border-slate-800 rounded-lg p-4 mt-4"><div class="text-xs font-bold uppercase tracking-widest text-violet-300 mb-2">Resumen de la parte subcontratada</div>${subTable(subSummary())}</div>` : '';
            if (!base) {
                el.innerHTML = head + `<div class="border-2 border-dashed border-slate-800 rounded-lg p-8 text-center text-slate-500 text-sm">Todavía no hay ninguna foto de seguimiento. Pulsa «GUARDAR FOTO ACTUAL» para fijar el punto de partida; cuando actualices datos, esta vista mostrará qué se ha hecho, retrasado, mejorado y qué ha entrado o salido de riesgo.</div>${subBlock}`;
                return;
            }
            const D = repDiff(base), scope = scopeNodes();
            const stNow = (n, from) => `${esc(from)} → <b class="${stc(n.status)[0]}">${esc(n.status)}</b>`;
            const secs = `<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                ${sec('✔ Hecho (tareas completadas)', 'text-green-400', D.done.map(x => nodeRow(x.n, '✔ ' + esc(x.t.text), 'border-green-500')), 'Ninguna tarea completada en el periodo.')}
                ${sec('▲ Avance', 'text-cyan-400', D.prog.slice(0, dir ? 8 : 30).map(x => nodeRow(x.n, `${x.from}% → ${x.to}% (+${x.d} pts)`, 'border-cyan-500')), 'Sin avances.')}
                ${sec('⏱ Retrasado', 'text-amber-400', D.late.map(x => nodeRow(x.n, x.slip || stNow(x.n, x.from), 'border-amber-500')), 'Nada se ha retrasado.')}
                ${sec('↗ Mejorado', 'text-green-400', D.better.map(x => nodeRow(x.n, stNow(x.n, x.from), 'border-green-500')), 'Ningún estado ha mejorado.')}
                ${sec('⚠ Entra en riesgo', 'text-red-400', D.riskIn.map(x => nodeRow(x.n, stNow(x.n, x.from), 'border-red-500')), 'Nada ha entrado en riesgo.')}
                ${sec('✓ Sale de riesgo', 'text-green-400', D.riskOut.map(x => nodeRow(x.n, stNow(x.n, x.from), 'border-green-500')), 'Nada ha salido de riesgo.')}
            </div>${D.isNew.length ? `<div class="text-[11px] text-slate-500 mt-2">${D.isNew.length} nodo(s) nuevo(s) desde la foto (no se comparan).</div>` : ''}`;
            let mid = '';
            if (dir) {
                const prods = productsList(), cnt = s => scope.filter(x => x.status === s).length, cb = s => scope.filter(x => x.status === s && (base.nodes[x.id] || {}).s !== s).length - scope.filter(x => x.status !== s && (base.nodes[x.id] || {}).s === s).length;
                const T = combine(prods.filter(x => !x.rdi).map(x => agg(x))), dl = v => (v > 0 ? '+' : '') + v;
                mid = `<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">${kpBox('Productos', prods.length)}${kpBox('Avance global', (pctOf(T) ?? '—') + '%', 'text-cyan-400')}${kpBox('Nodos en riesgo', cnt('At Risk') + ' (' + dl(cb('At Risk')) + ')', cnt('At Risk') ? 'text-red-400' : 'text-green-400')}${kpBox('Nodos retrasados', cnt('Delayed') + ' (' + dl(cb('Delayed')) + ')', cnt('Delayed') ? 'text-amber-400' : 'text-green-400')}</div>
                    <div class="bg-slate-900/50 border border-slate-800 rounded-lg p-3 mb-3 overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[480px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Producto</th><th class="text-left font-normal">Estado</th><th class="text-right font-normal">Avance</th><th class="text-right font-normal">Variación</th></tr></thead><tbody>
                    ${prods.map(p => { const b = base.nodes[p.id], a = pctOf(agg(p)) ?? (parseInt(p.progress) || 0); return `<tr class="border-t border-slate-700"><td class="py-1 pr-2 text-white">${esc(p.name)}</td><td>${b && b.s !== p.status ? esc(b.s) + ' → ' : ''}<b class="${stc(p.status)[0]}">${esc(p.status)}</b></td><td class="text-right font-mono">${a}%</td><td class="text-right font-mono ${b && a > b.p ? 'text-green-400' : ''}">${b ? dl(a - b.p) + ' pts' : 'nuevo'}</td></tr>`; }).join('')}</tbody></table></div>`;
            } else {
                const people = [...new Set([...team.map(m => m.name)])];
                const rows = people.map(nm => {
                    let hechas = D.done.filter(x => x.t.o === nm).length, pend = 0, late = 0;
                    scope.forEach(n => n.tasks.forEach(t => { if (t.o === nm && t.pr < 100) { pend++; if (n.status === 'Delayed') late++; } }));
                    return { nm, hechas, pend, late };
                }).filter(r => r.hechas || r.pend);
                mid = `<div class="bg-slate-900/50 border border-slate-800 rounded-lg p-3 mb-3 overflow-x-auto"><div class="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">Por persona</div><table class="w-full text-xs text-slate-400 min-w-[420px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Persona</th><th class="text-right font-normal">Hechas en el periodo</th><th class="text-right font-normal">Pendientes</th><th class="text-right font-normal">En nodos retrasados</th></tr></thead><tbody>
                    ${rows.map(r => `<tr class="border-t border-slate-700"><td class="py-1 pr-2 text-white">${esc(r.nm)}</td><td class="text-right font-mono text-green-400">${r.hechas}</td><td class="text-right font-mono">${r.pend}</td><td class="text-right font-mono ${r.late ? 'text-amber-400' : ''}">${r.late}</td></tr>`).join('') || '<tr><td class="italic text-slate-500 py-1">Sin datos.</td></tr>'}</tbody></table></div>`;
            }
            el.innerHTML = head + `<div class="text-[11px] text-slate-500 mb-3">Cambios desde la foto del ${dtf(base.at)}.</div>` + mid + secs + subBlock;
        }

