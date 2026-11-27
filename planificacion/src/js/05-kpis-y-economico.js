
        // ---------- Valor ganado / análisis económico / TRL ----------
        const productsList = () => { const pr = Object.values(globalNodes).filter(x => /^product$/i.test(x.type)); return pr.length ? pr : treeRoots; };
        const TRL_DESC = ['—', 'Principios básicos observados', 'Concepto tecnológico formulado', 'Prueba de concepto experimental', 'Validación en laboratorio', 'Validación en entorno relevante', 'Prototipo demostrado en entorno relevante', 'Prototipo demostrado en entorno operativo', 'Sistema completo y cualificado', 'Sistema probado en misión real'];
        const trlDesc = v => TRL_DESC[parseInt(v)] || '';
        const ratio = (a, b) => b > 0 ? a / b : null;
        const f2 = v => v === null ? '—' : v.toFixed(2);
        const idxCls = v => v === null ? 'text-slate-400' : v < 0.9 ? 'text-red-400' : v < 1 ? 'text-amber-400' : 'text-green-400';
        function openTrl(id) {
            const n = globalNodes[id];
            if (!n) return;
            document.getElementById('trl-body').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => `<button onclick="pickTrl('${esc(id)}',${v})" class="w-full text-left flex gap-3 items-center p-2 rounded border ${String(v) === String(n.trl) ? 'bg-cyan-700/40 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-700'}"><span class="font-mono font-bold text-cyan-400 w-12 shrink-0">TRL ${v}</span><span class="text-xs text-slate-300">${TRL_DESC[v]}</span></button>`).join('');
            document.getElementById('trl-modal').classList.remove('hidden');
        }
        function pickTrl(id, v) { document.getElementById('trl-modal').classList.add('hidden'); setField(id, 'trl', v); }
        function showEco() {
            const rows = productsList().map(p => ({ p, a: agg(p) }));
            const std = rows.filter(x => !x.p.rdi), rd = rows.filter(x => x.p.rdi);
            const T = combine(std.map(x => x.a));
            const cpi = ratio(T.bd, T.ac), spi = ratio(T.evs, T.pv), eac = cpi ? T.b / cpi : null;
            const kp = (l, v, c = 'text-white') => `<div class="bg-slate-900 border border-slate-700 rounded p-3"><div class="text-[9px] md:text-[10px] text-slate-500 uppercase tracking-normal whitespace-nowrap">${l}</div><div class="font-mono text-lg ${c}">${v}</div></div>`;
            const td = 'text-right font-mono';
            const tr = x => { const a = x.a; return `<tr class="border-t border-slate-700"><td class="py-1 pr-2 text-white">${esc(x.p.name)}</td><td class="${td}">${eur(a.b)}</td><td class="${td} text-green-400">${eur(a.bd)}</td><td class="${td}">${eur(a.ac)}</td><td class="${td} ${idxCls(ratio(a.bd, a.ac))}">${f2(ratio(a.bd, a.ac))}</td><td class="${td} ${idxCls(ratio(a.evs, a.pv))}">${f2(ratio(a.evs, a.pv))}</td><td class="${td}">${pctOf(a) ?? '—'}%</td><td class="${td}">${a.b > 0 ? Math.round(100 * a.bd / a.b) + '%' : '—'}</td></tr>`; };
            const ce = rd.reduce((s, x) => s + x.a.ce, 0), cs = rd.reduce((s, x) => s + x.a.cs, 0);
            const th = h => `<th class="text-right font-normal">${h}</th>`;
            document.getElementById('list-title').textContent = 'Análisis económico · valor ganado';
            document.getElementById('list-body').innerHTML = `
                <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                    ${kp('Asignado (BAC)', eur(T.b))}${kp('Valor ganado (VG)', eur(T.bd), 'text-green-400')}${kp('Coste real (CR)', eur(T.ac))}${kp('Valor planificado (VP)', eur(T.pv))}
                    ${kp('CPI = VG/CR', f2(cpi), idxCls(cpi))}${kp('SPI = VG/VP', f2(spi), idxCls(spi))}${kp('EAC = BAC/CPI', eac === null ? '—' : eur(eac))}${kp('VAC = BAC − EAC', eac === null ? '—' : eur(T.b - eac), eac !== null && T.b < eac ? 'text-red-400' : 'text-white')}
                </div>
                <div class="grid grid-cols-2 gap-2">${kp('Avance técnico', (pctOf(T) ?? '—') + '%', 'text-cyan-400')}${kp('Avance económico (VG/BAC)', (T.b > 0 ? Math.round(100 * T.bd / T.b) : '—') + '%', 'text-green-400')}</div>
                <div class="overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[560px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Producto</th>${['BAC', 'VG', 'CR', 'CPI', 'SPI', 'Téc.', 'Econ.'].map(th).join('')}</tr></thead><tbody>${std.map(tr).join('')}</tbody></table></div>
                ${rd.length ? `<div class="border-t border-slate-600 pt-3">
                    <div class="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-2">Asignado a productos I+D+I (techo de gasto, no agregado)</div>
                    <div class="overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[420px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Producto</th>${['Techo', 'Gastado', 'Consumido', 'Téc.'].map(th).join('')}</tr></thead><tbody>
                        ${rd.map(x => `<tr class="border-t border-slate-700"><td class="py-1 pr-2 text-white">${esc(x.p.name)}</td><td class="${td}">${eur(x.a.ce)}</td><td class="${td}">${eur(x.a.cs)}</td><td class="${td} ${x.a.cs > x.a.ce ? 'text-red-400' : ''}">${x.a.ce > 0 ? Math.round(100 * x.a.cs / x.a.ce) + '%' : '—'}</td><td class="${td}">${pctOf(x.a) ?? '—'}%</td></tr>`).join('')}
                        ${rd.length > 1 ? `<tr class="border-t border-slate-600 font-bold text-white"><td class="py-1 pr-2">Total I+D+I</td><td class="${td}">${eur(ce)}</td><td class="${td}">${eur(cs)}</td><td class="${td}">${ce > 0 ? Math.round(100 * cs / ce) + '%' : '—'}</td><td></td></tr>` : ''}
                    </tbody></table></div>
                </div>` : ''}
                <div class="border-t border-slate-600 pt-3"><div class="text-xs font-bold text-violet-300 uppercase tracking-widest mb-2">Subcontratación</div>${subTable(subSummary())}</div>
                <div class="text-[10px] text-slate-500">VG = presupuesto × % de avance de cada tarea · CR = coste real registrado · VP = presupuesto × tiempo transcurrido entre inicio y fecha límite del nodo (solo nodos con ambas fechas; el SPI se calcula sobre ese subconjunto).</div>`;
            document.getElementById('list-modal').classList.remove('hidden');
        }

        // ---------- Listas de nodos en riesgo / retrasados ----------
        function prodOf(n) { let p = n; while (p) { if (/^product$/i.test(p.type)) return p; p = globalNodes[p.parentId]; } return null; }
        function scopeNodes() {
            const prods = Object.values(globalNodes).filter(x => /^product$/i.test(x.type));
            return (prods.length ? prods : treeRoots).flatMap(allNodes);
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
