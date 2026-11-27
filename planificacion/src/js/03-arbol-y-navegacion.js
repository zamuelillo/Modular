
        function refreshTree() {
            treeRoots.forEach(propagateRisk);
            const c = document.getElementById('tree-container');
            const top = c.scrollTop;
            c.innerHTML = '';
            buildTreeDOM(currentRoot && globalNodes[currentRoot] ? [globalNodes[currentRoot]] : [], c, 0);
            renderHome();
            c.scrollTop = top;
        }

        function buildTreeDOM(nodes, parentElement, level) {
            nodes.forEach(node => {
                const wrapper = document.createElement('div');
                wrapper.className = "flex flex-col mt-1";

                let borderClass = 'border-slate-700';
                if (node.status === 'At Risk') borderClass = 'status-risk';
                else if (node.status === 'Delayed') borderClass = 'status-delayed';
                else if (node.status === 'On Track') borderClass = 'status-track';

                let riskIndicator = '';
                if (node.inheritedRisk && node.status !== 'At Risk') {
                    riskIndicator = `<span class="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" title="Riesgo en subsistema inferior"></span>`;
                }

                const hasChildren = node.children.length > 0;
                const isCollapsed = collapsed.has(node.id);
                const toggleIcon = hasChildren ? `<span class="w-4 inline-block text-slate-500 mr-1 text-xs">${isCollapsed ? '▶' : '▼'}</span>` : `<span class="w-4 inline-block mr-1"></span>`;
                const sel = node.id === selectedId ? 'ring-1 ring-cyan-500' : '';

                const header = document.createElement('div');
                header.style.paddingLeft = `${(level * 12) + 8}px`;
                header.className = `relative py-2 pr-2 rounded cursor-pointer border-l-4 ${borderClass} ${sel} bg-slate-800 hover:bg-slate-700 transition-colors flex flex-col`;
                header.innerHTML = `
                    ${riskIndicator}
                    <div class="flex items-center">${toggleIcon}<span class="font-bold text-slate-200 text-xs truncate">${esc(node.id)}</span></div>
                    <div class="text-[10px] text-slate-400 ml-5 mt-0.5 flex justify-between gap-1"><span class="truncate">${esc(node.name)}</span><span class="text-slate-500 whitespace-nowrap">${pctOf(agg(node)) ?? (parseInt(node.progress) || 0)}%</span></div>
                    ${node.owner ? `<div class="text-[10px] text-slate-500 ml-5 truncate">👤 ${esc(node.owner)}</div>` : ''}`;

                header.onclick = (e) => {
                    e.stopPropagation();
                    if (hasChildren) { collapsed.has(node.id) ? collapsed.delete(node.id) : collapsed.add(node.id); }
                    renderDashboard(node.id);
                    refreshTree();
                };
                wrapper.appendChild(header);

                if (hasChildren) {
                    const childrenContainer = document.createElement('div');
                    childrenContainer.className = "flex flex-col w-full" + (isCollapsed ? ' hidden' : '');
                    buildTreeDOM(node.children, childrenContainer, level + 1);
                    wrapper.appendChild(childrenContainer);
                }
                parentElement.appendChild(wrapper);
            });
        }

        // ---------- Navegación: Dashboard <-> Producto ----------
        const allNodes = n => [n, ...n.children.flatMap(allNodes)];
        const STC = { 'At Risk': ['text-red-400', 'bg-red-500', 'border-red-500'], 'Delayed': ['text-amber-400', 'bg-amber-500', 'border-amber-500'], 'On Track': ['text-green-400', 'bg-green-500', 'border-green-500'] };
        const stc = s => STC[s] || ['text-slate-400', 'bg-slate-500', 'border-slate-600'];

        function applyView() {
            const home = !currentRoot && !planMode && !hireMode && !subMode && !repMode;
            document.getElementById('home-container').classList.toggle('hidden', !home);
            document.getElementById('main-layout').classList.toggle('hidden', !currentRoot);
            document.getElementById('plan-container').classList.toggle('hidden', !planMode);
            document.getElementById('hire-container').classList.toggle('hidden', !hireMode);
            document.getElementById('sub-container').classList.toggle('hidden', !subMode);
            document.getElementById('rep-container').classList.toggle('hidden', !repMode);
            document.getElementById('back-btn').classList.toggle('hidden', home);
            syncMode();
            document.getElementById('mode-btn').classList.toggle('hidden', hireMode || subMode || repMode);
            if (home) renderHome();
            if (planMode) renderPlan();
            if (hireMode) renderHires();
            if (subMode) renderSub();
            if (repMode) renderRep();
        }
        function openProduct(id) {
            if (!globalNodes[id]) return;
            planMode = hireMode = subMode = repMode = false; ganttOf = null;
            currentRoot = id;
            selectedId = id;
            applyView();
            refreshTree();
            renderDashboard(id);
        }
        function syncMode() {
            const b = document.getElementById('mode-btn');
            b.textContent = editMode ? '👁 VISUALIZAR' : '✎ EDITAR';
            b.className = (b.className.includes('hidden') ? 'hidden ' : '') + 'px-3 py-2 rounded text-xs font-bold whitespace-nowrap border transition-colors ' +
                (editMode ? 'bg-cyan-600 border-cyan-400 text-white hover:bg-cyan-500' : 'bg-slate-800 border-slate-600 text-cyan-400 hover:bg-slate-700');
        }
        function toggleMode() {
            editMode = !editMode;
            syncMode();
            if (planMode) renderPlan();
            else if (ganttOf && currentRoot) showNodePlan(ganttOf);
            else if (currentRoot && selectedId) renderDashboard(selectedId, true);
            else renderHome();
        }
        function goHome() {
            planMode = hireMode = subMode = repMode = false; ganttOf = null;
            currentRoot = null;
            selectedId = null;
            applyView();
        }

        // Cabeceras (familias) colapsadas en el dashboard: tarjetas reducidas al mínimo
        const famCollapsed = () => { try { return new Set(JSON.parse(storeGet('pbs_fam_col') || '[]')); } catch (e) { return new Set(); } };
        function toggleFam(name) { const s = famCollapsed(), k = name || '__'; if (s.has(k)) s.delete(k); else s.add(k); storeSet('pbs_fam_col', JSON.stringify([...s])); renderHome(); }
        function setAllFam(close) {
            const names = [...new Set(Object.values(globalNodes).filter(x => /^product$/i.test(x.type)).map(r => r.family).filter(Boolean))];
            storeSet('pbs_fam_col', JSON.stringify(close ? names : [])); renderHome();
        }
        function renderHome() {
            const el = document.getElementById('home-container');
            if (!el || currentRoot) return;
            if (!treeRoots.length) {
                el.innerHTML = `<div class="h-full flex flex-col gap-4 items-center justify-center text-slate-500 border-2 border-dashed border-slate-800 rounded-lg p-4 text-center"><div>Sin productos. Importa datos desde ⚙ CONFIGURACIÓN${editMode ? ' o crea el primero.' : ' o pulsa ✎ EDITAR para crear nodos.'}</div>${editMode ? `<button onclick="openNewNode('')" class="${ADD_BTN}">+ AÑADIR PRODUCTO</button>` : ''}</div>`;
                return;
            }
            const today = new Date().toISOString().slice(0, 10);
            const E = editMode;
            const comps = [];
            let base = 0, risk = 0, delayed = 0;
            const prods = Object.values(globalNodes).filter(x => /^product$/i.test(x.type)), subIds = subNodeIds();
            const list = prods.length ? prods : treeRoots;
            const catOf = x => { let p = globalNodes[x.parentId]; while (p) { if (/^categor/i.test(p.type)) return p.name; p = globalNodes[p.parentId]; } return ''; };
            const items = list.map(r => {
                const a = agg(r);
                comps.push(a);
                base += parseFloat(r.budget) || 0;
                const nodes = allNodes(r);
                const nRisk = nodes.filter(x => x.status === 'At Risk').length, nSub = nodes.filter(x => subIds.has(x.id)).length;
                risk += nRisk;
                delayed += nodes.filter(x => x.status === 'Delayed').length;
                const pct = pctOf(a) ?? (parseInt(r.progress) || 0);
                const over = (parseFloat(r.budget) || 0) > 0 && a.b > parseFloat(r.budget);
                const [tc, bc, brc] = stc(r.status);
                const next = nodes.flatMap(x => x.milestones.map((m, i) => ({ ...m, src: x.id, i })))
                    .filter(m => /^\d{4}-\d{2}-\d{2}$/.test(m.date) && m.date >= today)
                    .sort((p, q) => p.date.localeCompare(q.date))[0];
                const mini = `<div onclick="openProduct('${esc(r.id)}')" title="${esc(r.name)}" class="cursor-pointer bg-slate-900 border border-slate-800 border-l-4 ${brc} rounded-lg px-3 py-2 hover:bg-slate-800 transition-colors">
                    <div class="flex items-center justify-between gap-2"><div class="min-w-0 truncate text-sm font-bold text-white">${esc(r.name)}</div><div class="text-[10px] font-bold uppercase shrink-0 ${tc}">${esc(r.status)}</div></div>
                    <div class="flex items-center gap-2 mt-1"><div class="flex-1 bg-slate-950 h-1 rounded-full overflow-hidden"><div class="h-full ${bc}" style="width:${pct}%"></div></div><span class="text-[10px] font-mono text-slate-300">${pct}%</span>${nSub ? '<span class="text-[10px]" title="Parte subcontratada">🤝</span>' : ''}</div></div>`;
                return { cat: r.family || catOf(r), mini, html: `
                <div onclick="openProduct('${esc(r.id)}')" class="cursor-pointer bg-slate-900 border border-slate-800 border-l-4 ${brc} rounded-lg p-5 ${nSub ? 'pb-9' : ''} relative hover:bg-slate-800 transition-colors flex flex-col gap-3">
                    <div class="flex justify-between items-start gap-2">
                        <div class="min-w-0">
                            <div class="text-cyan-500 text-[10px] font-bold tracking-widest uppercase truncate">${esc(r.type)} // ${esc(r.id)}</div>
                            <div class="text-lg font-bold text-white truncate">${esc(r.name)}</div>
                            ${r.desc ? `<div class="text-xs text-slate-400 mt-1 line-clamp-2" title="${esc(r.desc)}">${esc(r.desc)}</div>` : ''}
                        </div>
                        <div class="text-right shrink-0">
                            <div class="text-xs font-bold uppercase ${tc}">${esc(r.status)}</div>
                            <div class="text-[10px] text-slate-400">TRL ${esc(r.trl)}</div>
                        </div>
                    </div>
                    <div>
                        <div class="flex justify-between text-xs mb-1"><span class="text-slate-400">${a.p !== null ? 'Avance técnico' : 'Avance'}</span><span class="text-white font-mono">${pct}%</span></div>
                        <div class="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800"><div class="h-full ${bc}" style="width:${pct}%"></div></div>
                        <div class="flex justify-between text-[10px] mt-1 text-slate-500"><span>Económico (valor ganado)</span><span class="font-mono text-slate-300">${r.rdi || !(a.b > 0) ? '—' : Math.round(100 * a.bd / a.b) + '%'}</span></div>
                    </div>
                    <div class="grid grid-cols-2 gap-2 text-xs">
                        <div><div class="text-slate-500 text-[10px]">${r.rdi ? 'Techo de gasto' : 'Línea base'}</div><div class="font-mono text-slate-200">${eur(r.rdi ? a.ce : a.b)}</div></div>
                        <div><div class="text-slate-500 text-[10px]">${r.rdi ? 'Gastado' : 'Ejecutado (VG)'}</div><div class="font-mono text-green-400">${eur(r.rdi ? a.cs : a.bd)}</div></div>
                    </div>
                    <div class="flex flex-wrap justify-between gap-1 text-[10px] text-slate-400 border-t border-slate-800 pt-2">
                        <span>${nodes.length} nodos · ${a.nd}/${a.nt} tareas</span>
                        ${nRisk ? `<span class="text-red-400">⚠ ${nRisk} en riesgo</span>` : ''}
                    </div>
                    ${E ? `<div onclick="event.stopPropagation()" class="grid grid-cols-2 gap-2 border-t border-slate-800 pt-3">
                        <input value="${esc(r.name)}" onchange="setField('${esc(r.id)}','name',this.value)" title="Nombre" class="${INP} col-span-2">
                        <select onchange="setField('${esc(r.id)}','status',this.value)" class="${INP} col-span-2">${['On Track','Delayed','At Risk'].map(s => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
                        <div class="col-span-2">${metaEdit(r)}</div>
                    </div>` : `<div class="text-[10px] text-slate-400">${[r.owner ? 'Resp.: <span class="text-white">' + esc(r.owner) + '</span>' : '', r.start || r.due ? esc((r.start || '?') + ' → ' + (r.due || '?')) : '', r.rdi ? '<span class="text-cyan-400">I+D+I</span>' : ''].filter(Boolean).join(' · ')}</div>`}
                    ${next ? `<div onclick="event.stopPropagation();showMilestone('${esc(next.src)}',${next.i})" class="text-[10px] text-slate-400 cursor-pointer hover:text-white" title="Ver datos del hito">Próximo hito: <span class="text-cyan-400">${esc(next.title)}</span> · ${esc(next.date)} <span class="text-slate-600">(${esc(next.src)})</span></div>` : ''}
                    ${nSub ? `<div class="absolute bottom-2 right-3 text-[10px] font-bold text-violet-300 border border-violet-500 rounded px-2 py-0.5 bg-slate-950" title="${nSub} nodo(s) con parte subcontratada">🤝 SUBCONTRATADO${nSub > 1 ? ' · ' + nSub : ''}</div>` : ''}
                </div>` };
            });
            const tot = combine(comps);
            const groups = {};
            items.forEach(it => (groups[it.cat] = groups[it.cat] || []).push(it));
            const col = famCollapsed();
            const cards = Object.entries(groups).sort((a, b) => { const f = cur().families, ia = f.indexOf(a[0]), ib = f.indexOf(b[0]); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); }).map(([c, hs]) => {
                const k = c || '__', closed = col.has(k);
                return `${c ? `<div onclick="toggleFam('${esc(c).replace(/'/g, "\\'")}')" class="cursor-pointer select-none text-slate-400 hover:text-white text-xs font-bold tracking-widest uppercase mb-3 mt-2 flex items-center gap-2" title="${closed ? 'Expandir' : 'Colapsar'}"><span>${closed ? '▸' : '▾'}</span>${esc(c)}<span class="text-slate-600 normal-case font-normal">(${hs.length})</span></div>` : ''}<div class="grid ${closed ? 'grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-3' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'} mb-6">${hs.map(x => closed ? x.mini : x.html).join('')}</div>`;
            }).join('');
            const kpi = (l, v, c = 'text-white', act = '') => `<div ${act ? `onclick="${act}"` : ''} class="bg-slate-900 border border-slate-800 rounded-lg p-4 ${act ? 'cursor-pointer hover:bg-slate-800' : ''}"><div class="text-slate-500 text-[10px] uppercase tracking-widest">${l}${act ? ' ▸' : ''}</div><div class="text-2xl font-mono ${c}">${v}</div></div>`;
            const top = treeRoots.length === 1 ? `<div class="mb-4"><div class="text-cyan-500 text-xs font-bold tracking-widest uppercase">${esc(treeRoots[0].type)} // ${esc(treeRoots[0].id)}</div><h2 class="text-2xl font-bold text-white">${esc(treeRoots[0].name)}</h2></div>` : '';
            el.innerHTML = `${dataBanner()}<div class="flex flex-wrap gap-2 mb-4"><button onclick="openRep('dir')" class="px-3 py-2 rounded border border-cyan-600 text-cyan-300 hover:bg-slate-800 text-xs font-bold">📈 VISTA DIRECCIÓN</button><button onclick="openRep('team')" class="px-3 py-2 rounded border border-cyan-600 text-cyan-300 hover:bg-slate-800 text-xs font-bold">👥 VISTA EQUIPO</button><span class="flex-1"></span><button onclick="setAllFam(true)" class="px-3 py-2 rounded border border-slate-600 text-slate-300 hover:bg-slate-800 text-xs font-bold">▸ COLAPSAR TODO</button><button onclick="setAllFam(false)" class="px-3 py-2 rounded border border-slate-600 text-slate-300 hover:bg-slate-800 text-xs font-bold">▾ EXPANDIR TODO</button></div>
                ${E ? famList() + `<div class="mb-4"><button onclick="openNewNode('')" class="${ADD_BTN}">+ AÑADIR PRODUCTO</button></div>` : ''}
                <div class="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
                    ${kpi('Productos', list.length, 'text-white', 'showProducts()')}
                    <div class="bg-slate-900 border border-slate-800 rounded-lg p-4"><div class="text-slate-500 text-[10px] uppercase tracking-widest">Avance global</div><div class="font-mono text-cyan-400 text-lg leading-tight">${pctOf(tot) ?? '—'}% <span class="text-[10px] text-slate-500">técnico</span></div><div class="font-mono text-green-400 text-lg leading-tight">${tot.b > 0 ? Math.round(100 * tot.bd / tot.b) : '—'}% <span class="text-[10px] text-slate-500">económico</span></div></div>
                    ${kpi('Línea base total', eur(tot.b), 'text-white', 'showEco()')}
                    ${kpi('Nodos en riesgo', risk, risk ? 'text-red-400' : 'text-green-400', "showList('At Risk')")}
                    ${kpi('Nodos retrasados', delayed, delayed ? 'text-amber-400' : 'text-green-400', "showList('Delayed')")}
                </div>
                ${cards}`;
        }

        // ---------- Equipo del área ----------
        let team = [];
