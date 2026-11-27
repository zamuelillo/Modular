        const isSub = n => n === SUBC;
        const isHire = n => String(n).startsWith(HIRE_PREFIX);
        const hireRole = n => String(n).slice(HIRE_PREFIX.length).replace(/ #\d+$/, '');
        const roleOf = n => isHire(n) ? hireRole(n) : ((team.find(m => m.name === n) || {}).role || 'Perfil de ' + n);
        const wOf = i => Math.max(0.0001, +i.w || 1);
        function clusterize(list) {
            const groups = [], sorted = list.slice().sort((a, b) => a.r.es - b.r.es);
            let g = [], end = -Infinity;
            sorted.forEach(x => { if (g.length && x.r.es >= end) { groups.push(g); g = []; end = -Infinity; } g.push(x); end = Math.max(end, x.r.ef); });
            if (g.length) groups.push(g);
            return groups;
        }
        // Reparte la dedicación de una persona entre sus tareas simultáneas según el peso. Si alguna quedase por debajo del
        // 40 %, la de menor peso se descarta (queda sin cubrir) y se recalcula con las demás.
        function distribute(list) {
            let work = list.slice();
            const rest = [], shares = new Map();
            for (;;) {
                shares.clear();
                let removed = false;
                for (const g of clusterize(work)) {
                    const w = g.map(x => wOf(x.i)), tot = w.reduce((a, b) => a + b, 0), mn = Math.min(...w);
                    if (g.length > 1 && 100 * mn / tot < MIN_ALLOC - 0.01) { const x = g[w.indexOf(mn)]; rest.push(x); work = work.filter(y => y !== x); removed = true; break; }
                    const sh = g.length === 1 ? [100] : w.map(v => Math.round(100 * v / tot));
                    if (g.length > 1) sh[sh.indexOf(Math.max(...sh))] += 100 - sh.reduce((a, b) => a + b, 0);
                    g.forEach((x, k) => shares.set(x, sh[k]));
                }
                if (!removed) return { shares, rest };
            }
        }
        let pendingAlloc = [];
        function proposeAlloc() {
            const plan = gplan(), sch = schedule(plan), ri = resInfo(plan, sch), rows = [], pool = {};
            Object.entries(ri).forEach(([n, o]) => {
                if (isSub(n)) return;
                const d = distribute(o.list.filter(x => (x.i.pr || 0) < 100).map(x => ({ i: x.i, r: x.r, a: x.a, from: n })));
                d.shares.forEach((sh, x) => { if (sh !== x.a) rows.push({ op: 'set', id: x.i.id, name: x.i.name, res: n, from: x.a, to: sh }); });
                d.rest.forEach(x => { const role = roleOf(n); (pool[role] = pool[role] || []).push(x); });
            });
            const nums = {};
            plan.items.forEach(i => (i.res || []).forEach(n => { if (isHire(n)) { const m = n.match(/ #(\d+)$/); nums[hireRole(n)] = Math.max(nums[hireRole(n)] || 0, m ? +m[1] : 0); } }));
            Object.entries(pool).forEach(([role, list]) => {
                let rest = list;
                while (rest.length) {
                    const k = nums[role] = (nums[role] || 0) + 1, name = `${HIRE_PREFIX}${role} #${k}`, d = distribute(rest);
                    d.shares.forEach((sh, x) => rows.push({ op: 'hire', id: x.i.id, name: x.i.name, res: x.from, hire: name, role, from: x.a, to: sh }));
                    rest = d.rest;
                }
            });
            pendingAlloc = rows;
            const hires = [...new Set(rows.filter(r => r.op === 'hire').map(r => r.hire))];
            document.getElementById('list-title').textContent = 'Propuesta de reparto por peso';
            document.getElementById('list-body').innerHTML = rows.length
                ? `<div class="text-xs text-slate-400">La dedicación de cada persona se reparte entre sus tareas simultáneas según el peso, sin bajar del <b class="text-white">${MIN_ALLOC} %</b> en ninguna. Cuando una persona no puede cubrir una tarea con ese mínimo, la tarea pasa a una <b class="text-amber-300">nueva contratación</b> con el mismo perfil.</div>
                   <div class="overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[460px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Recurso</th><th class="text-left font-normal">Tarea</th><th class="text-right font-normal">Dedicación</th><th class="text-left font-normal pl-3">Resultado</th></tr></thead><tbody>
                   ${rows.map(r => `<tr class="border-t border-slate-700"><td class="py-1 pr-2 text-white">${esc(r.res)}</td><td class="pr-2">${esc(r.name)}</td><td class="text-right font-mono whitespace-nowrap">${r.from}% → ${r.to}%</td><td class="pl-3 ${r.op === 'hire' ? 'text-amber-300' : 'text-slate-300'}">${r.op === 'hire' ? '➕ ' + esc(r.hire) : 'Ajuste de dedicación'}</td></tr>`).join('')}
                   </tbody></table></div>
                   <div class="text-xs ${hires.length ? 'text-amber-300' : 'text-slate-400'}">${hires.length ? hires.length + ' contratación(es) propuesta(s) por ' + rows.filter(r => r.op === 'hire').length + ' tarea(s) sin cubrir.' : 'No hace falta contratar a nadie.'}</div>
                   <button onclick="applyAlloc()" class="${ADD_BTN} self-start">APLICAR REPARTO</button>`
                : '<div class="text-slate-400 text-sm">El reparto actual ya cumple el reparto por peso con mínimo del ' + MIN_ALLOC + ' %: no hay cambios que proponer.</div>';
            document.getElementById('list-modal').classList.remove('hidden');
        }
        function applyAlloc() {
            const by = {};
            planItems().forEach(i => { by[i.id] = i; });
            let nHire = 0;
            pendingAlloc.forEach(p => {
                const i = by[p.id];
                if (!i) return;
                i.alloc = i.alloc || {};
                if (p.op === 'hire') {
                    i.res = (i.res || []).filter(n => n !== p.res);
                    if (!i.res.includes(p.hire)) i.res.push(p.hire);
                    delete i.alloc[p.res];
                    i.alloc[p.hire] = p.to; nHire++;
                } else i.alloc[p.res] = p.to;
            });
            pendingAlloc = [];
            dbSave(); refreshPlanView();
            if (nHire) {
                document.getElementById('list-title').textContent = 'Reparto aplicado';
                document.getElementById('list-body').innerHTML = `<div class="text-sm text-slate-300">Se han reasignado ${nHire} tarea(s) a contrataciones propuestas.</div><button onclick="openHires()" class="${ADD_BTN} self-start">VER CONTRATACIONES</button>`;
            } else closeList();
        }
