
        // ---------- TRL ----------
        // Productos desactivados (se activan y desactivan en modo edición): en visualización no aparecen en el inicio, los
        // indicadores, el Gantt global ni los informes; sus datos, tareas y trazas se conservan.
        // En visualización no se ven los productos desactivados ni las ramas (familias, categorías…) cuyos productos están todos desactivados
        const sinActivos = n => { const ps = allNodes(n).filter(x => /^product$/i.test(x.type)); return ps.length > 0 && ps.every(x => x.inactive); };
        const visible = n => { if (editMode) return true; const p = prodOf(n); return p ? !p.inactive : !sinActivos(n); };
        const productsList = () => { const pr = Object.values(globalNodes).filter(x => /^product$/i.test(x.type)); return pr.length ? pr.filter(visible) : treeRoots; };
        const TRL_DESC = ['—', 'Principios básicos observados', 'Concepto tecnológico formulado', 'Prueba de concepto experimental', 'Validación en laboratorio', 'Validación en entorno relevante', 'Prototipo demostrado en entorno relevante', 'Prototipo demostrado en entorno operativo', 'Sistema completo y cualificado', 'Sistema probado en misión real'];
        const trlDesc = v => TRL_DESC[parseInt(v)] || '';
        function openTrl(id) {
            const n = globalNodes[id];
            if (!n) return;
            document.getElementById('trl-body').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => `<button onclick="pickTrl('${esc(id)}',${v})" class="w-full text-left flex gap-3 items-center p-2 rounded border ${String(v) === String(n.trl) ? 'bg-cyan-700/40 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-700'}"><span class="font-mono font-bold text-cyan-400 w-12 shrink-0">TRL ${v}</span><span class="text-xs text-slate-300">${TRL_DESC[v]}</span></button>`).join('');
            document.getElementById('trl-modal').classList.remove('hidden');
        }
        function pickTrl(id, v) { document.getElementById('trl-modal').classList.add('hidden'); setField(id, 'trl', v); }
        // ---------- Listas de nodos en riesgo / retrasados ----------
        function prodOf(n) { let p = n; while (p) { if (/^product$/i.test(p.type)) return p; p = globalNodes[p.parentId]; } return null; }
        function scopeNodes() {
            const prods = Object.values(globalNodes).filter(x => /^product$/i.test(x.type));
            return (prods.length ? prods.filter(visible) : treeRoots).flatMap(allNodes);
        }
        function showList(status) {
            const today = new Date().toISOString().slice(0, 10);
            const items = scopeNodes().filter(x => x.status === status).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
            document.getElementById('list-title').textContent = `${status === 'At Risk' ? 'Nodos en riesgo' : 'Nodos retrasados'} (${items.length})`;
            document.getElementById('list-body').innerHTML = items.length ? items.map(x => {
                const par = globalNodes[x.parentId], pr = prodOf(x), late = x.due && x.due < today;
                return `<div onclick="goNode('${esc(x.id)}')" class="cursor-pointer bg-slate-900 border-l-4 ${stc(x.status)[2]} rounded p-3 hover:bg-slate-700 transition-colors">
                    <div class="flex justify-between gap-2">
                        <div class="min-w-0"><div class="text-[10px] text-cyan-500 uppercase truncate">${esc(x.type)} // ${esc(x.id)}</div><div class="font-bold text-white text-sm truncate">${esc(x.name)}</div></div>
                        <div class="text-right text-xs whitespace-nowrap ${late ? 'text-red-400 font-bold' : 'text-slate-300'}">${x.due ? 'Límite ' + esc(x.due) : 'Sin fecha límite'}</div>
                    </div>
                    <div class="text-xs text-slate-400 mt-1">Depende de: <span class="text-white">${par ? esc(par.name) + ' (' + esc(par.type) + ')' : '—'}</span> · Responsable: <span class="text-white">${esc(x.owner || '—')}</span></div>
                    ${pr && pr !== x ? `<div class="text-[10px] text-slate-500">Producto: ${esc(pr.name)}</div>` : ''}
                </div>`;
            }).join('') : '<div class="text-slate-500 text-xs italic">Ninguno.</div>';
            document.getElementById('list-modal').classList.remove('hidden');
        }
        function closeList() { document.getElementById('list-modal').classList.add('hidden'); }
        function goNode(id) {
            const n = globalNodes[id];
            if (!n) return;
            closeList();
            let a = globalNodes[n.parentId];
            while (a) { collapsed.delete(a.id); a = globalNodes[a.parentId]; }
            openProduct((prodOf(n) || n).id);
            selectedId = id;
            renderDashboard(id);
            refreshTree();
        }

        // ---------- Dashboards (cada uno con su propia configuración) ----------
