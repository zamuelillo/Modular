
        // ---------- Resumen de productos (sin datos económicos) y detalle de hito ----------
        const kpBox = (l, v, c = 'text-white') => `<div class="bg-slate-900 border border-slate-700 rounded p-3"><div class="text-[9px] md:text-[10px] text-slate-500 uppercase tracking-normal whitespace-nowrap">${l}</div><div class="text-sm ${c}">${v}</div></div>`;
        function showProducts() {
            const f = cur().families;
            const list = productsList().slice().sort((a, b) => {
                const ia = f.indexOf(a.family), ib = f.indexOf(b.family);
                return ((ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib)) || a.name.localeCompare(b.name);
            });
            document.getElementById('list-title').textContent = `Resumen de productos (${list.length})`;
            document.getElementById('list-body').innerHTML = list.length ? list.map(r => {
                const a = agg(r), pct = pctOf(a) ?? (parseInt(r.progress) || 0), [tc, bc, brc] = stc(r.status);
                const bits = [r.family, r.owner ? 'Resp.: ' + r.owner : '', 'TRL ' + r.trl, allNodes(r).length + ' nodos', a.nd + '/' + a.nt + ' tareas'].filter(Boolean).map(esc).join(' · ');
                return `<div onclick="closeList();openProduct('${esc(r.id)}')" class="cursor-pointer bg-slate-900 border-l-4 ${brc} rounded p-3 hover:bg-slate-700 transition-colors">
                    <div class="flex justify-between gap-2"><div class="font-bold text-white text-sm truncate">${esc(r.name)}</div><div class="text-xs font-bold uppercase whitespace-nowrap ${tc}">${esc(r.status)}</div></div>
                    <div class="text-[11px] text-slate-400 mt-1">${bits}</div>
                    <div class="flex items-center gap-2 mt-2"><div class="flex-1 bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800"><div class="h-full ${bc}" style="width:${pct}%"></div></div><span class="text-xs font-mono text-white w-10 text-right">${pct}%</span></div>
                    ${r.start || r.due ? `<div class="text-[10px] text-slate-500 mt-1">${esc(r.start || '?')} → ${esc(r.due || '?')}</div>` : ''}
                </div>`;
            }).join('') : '<div class="text-slate-500 text-xs italic">Sin productos.</div>';
            document.getElementById('list-modal').classList.remove('hidden');
        }
        function showMilestone(id, i) {
            const n = globalNodes[id], m = n && n.milestones[i];
            if (!m) return;
            const pr = prodOf(n), pct = pctOf(agg(n)) ?? (parseInt(n.progress) || 0);
            let when = '—', wc = 'text-white';
            if (/^\d{4}-\d{2}-\d{2}$/.test(m.date)) {
                const d = Math.round((Date.parse(m.date) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5);
                when = d > 0 ? `en ${d} día(s)` : d === 0 ? 'hoy' : `hace ${-d} día(s)`;
                if (d < 0) wc = 'text-red-400';
            }
            document.getElementById('list-title').textContent = 'Hito · ' + m.title;
            document.getElementById('list-body').innerHTML = `
                <div class="grid grid-cols-2 gap-2">
                    ${kpBox('Fecha', esc(m.date || '—'))}${kpBox('Plazo', when, wc)}
                    ${kpBox('Nodo', esc(n.name))}${kpBox('Producto', esc(pr ? pr.name : '—'))}
                    ${kpBox('Responsable', esc(n.owner || '—'))}${kpBox('Estado del nodo', esc(n.status), stc(n.status)[0])}
                    ${kpBox('Avance técnico del nodo', pct + '%')}${kpBox('Fecha límite del nodo', esc(n.due || '—'))}
                </div>
                <button onclick="goNode('${esc(id)}')" class="${ADD_BTN} self-start">IR AL NODO</button>`;
            document.getElementById('list-modal').classList.remove('hidden');
        }

        // ---------- Bocadillo de hito en el Gantt ----------
        function hideMsBubble() { const b = document.getElementById('ms-bubble'); if (b) b.classList.add('hidden'); }
        function initBubble() {
            document.addEventListener('click', e => { if (!e.target.closest('#ms-bubble')) hideMsBubble(); });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') hideMsBubble(); });
            document.addEventListener('scroll', hideMsBubble, true);
        }
        function showMsBubble(ev, id, i) {
            ev.stopPropagation();
            const n = globalNodes[id], m = n && n.milestones[i];
            if (!m) return;
            const pr = prodOf(n), pct = pctOf(agg(n)) ?? (parseInt(n.progress) || 0);
            let when = '—', late = false;
            if (/^\d{4}-\d{2}-\d{2}$/.test(m.date)) {
                const d = Math.round((Date.parse(m.date) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5);
                when = d > 0 ? `en ${d} día(s)` : d === 0 ? 'hoy' : `hace ${-d} día(s)`;
                late = d < 0;
            }
            const b = document.getElementById('ms-bubble');
            b.innerHTML = `<div class="font-bold text-sm leading-tight">${esc(m.title)}</div>
                <div class="text-[11px] mt-1">📅 ${esc(m.date || '—')} · <span class="${late ? 'text-red-600 font-bold' : ''}">${when}</span></div>
                <div class="text-[11px]">Nodo: <b>${esc(n.name)}</b></div>
                ${pr && pr !== n ? `<div class="text-[11px]">Producto: ${esc(pr.name)}</div>` : ''}
                <div class="text-[11px]">Resp.: ${esc(n.owner || '—')} · ${esc(n.status)} · ${pct}%</div>
                <div class="flex gap-3"><button onclick="goNode('${esc(id)}')" class="mt-1 text-[11px] font-bold underline">Ir al nodo ▸</button>${m.id && planItems().some(x => x.id === m.id) ? `<button data-ficha="${esc(m.id)}" onclick="hideMsBubble();openAct('${esc(m.id)}')" class="mt-1 text-[11px] font-bold underline">Ficha ▸</button>` : ''}</div>`;
            b.style.visibility = 'hidden';
            b.classList.remove('hidden');
            const r = (ev.currentTarget || ev.target).getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight, cx = r.left + r.width / 2;
            const left = Math.min(Math.max(cx - bw / 2, 8), window.innerWidth - bw - 8);
            let top = r.top - bh - 14, below = false;
            if (top < 8) { top = r.bottom + 14; below = true; }
            const tl = Math.min(Math.max(cx - left - 8, 14), bw - 30);
            b.style.left = left + 'px';
            b.style.top = top + 'px';
            b.insertAdjacentHTML('beforeend', `<div style="left:${tl}px;${below ? 'top:-9px' : 'bottom:-9px'}" class="absolute w-4 h-4 bg-slate-100 border-slate-900 rotate-45 ${below ? 'border-l-2 border-t-2' : 'border-r-2 border-b-2'}"></div>`);
            b.style.visibility = 'visible';
        }

        // ---------- Planificación de proyectos (días hábiles) ----------
        let planMode = false;
