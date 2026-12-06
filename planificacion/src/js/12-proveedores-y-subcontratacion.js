        // ---------- Proveedores (configuración): lista cargada por CSV ----------
        // Dentro de Vértice la lista es del proyecto (motor): la carga 22-vertice.js en window.VX_PROVS (solo lectura aquí).
        const provs = () => window.VX_PROVS || (cur().providers = cur().providers || []);
        function parseProvCsv(txt) {
            const out = [];
            csvRows(txt).forEach((r, i) => {
                const c = r.cells, name = clean(c[0] || '');
                if (!name || (i === 0 && /^(name|nombre|proveedor)$/i.test(name))) return;
                if (!out.some(m => m.name === name)) out.push({ name, area: clean(c[1] || ''), contact: clean(c.slice(2).join(' ')) });
            });
            return out;
        }
        const provCsvText = () => 'Name;Area;Contact\n' + provs().map(m => [m.name, m.area, m.contact].map(cellOut).join(';')).join('\n');
        function renderProv() {
            if (window.PBS_VERTICE) {
                const pn = document.getElementById('panel-prov');
                if (pn && !document.getElementById('prov-vx')) pn.innerHTML = `<div id="prov-vx" class="text-sm text-slate-300 bg-slate-900 border border-slate-700 rounded p-3">La lista de proveedores y socios es del proyecto: se gestiona en la pantalla inicial (<b>Ajustes › Proveedores y socios</b>). <a class="text-cyan-400 underline" href="../../inicio.html?elegir&ajuste=proveedores">Abrir la lista del proyecto</a></div><div id="prov-body" class="space-y-2"></div><textarea id="prov-csv" hidden></textarea>`;
                document.getElementById('prov-body').innerHTML = provs().map(m => `<div class="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded p-2 text-xs"><span class="flex-1 min-w-0 truncate text-white font-bold">${esc(m.name)}</span><span class="text-slate-400">${m.tipo === 'socio' ? 'Socio' : 'Proveedor'}</span><span class="text-slate-400 truncate">${esc(m.area)}</span><span class="text-slate-500 truncate hidden md:inline">${esc(m.contact)}</span></div>`).join('') || '<div class="text-slate-500 text-xs italic">El proyecto aún no tiene proveedores.</div>';
                return;
            }
            document.getElementById('prov-csv').value = provCsvText();
            document.getElementById('prov-body').innerHTML = provs().length ? provs().map((m, i) => `
                <div class="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded p-2 text-xs">
                    <span class="flex-1 min-w-0 truncate text-white font-bold">${esc(m.name)}</span>
                    <span class="text-slate-400 truncate">${esc(m.area)}</span><span class="text-slate-500 truncate hidden md:inline">${esc(m.contact)}</span>
                    <button onclick="delProv(${i})" class="text-slate-500 hover:text-red-400" title="Quitar">✕</button>
                </div>`).join('') : '<div class="text-slate-500 text-xs italic">Aún no hay proveedores. Carga un CSV o añádelos a mano.</div>';
        }
        function addProv() {
            const g = id => clean(document.getElementById(id).value);
            const name = g('pv-name');
            if (!name || provs().some(m => m.name === name)) return;
            provs().push({ name, area: g('pv-area'), contact: g('pv-contact') });
            ['pv-name', 'pv-area', 'pv-contact'].forEach(id => { document.getElementById(id).value = ''; });
            dbSave(); renderProv();
        }
        function delProv(i) { provs().splice(i, 1); dbSave(); renderProv(); }
        function applyProvCsv(mode) {
            const inc = parseProvCsv(document.getElementById('prov-csv').value);
            if (!inc.length) return;
            if (mode === 'add') inc.forEach(m => { const ex = provs().find(x => x.name === m.name); if (ex) Object.assign(ex, { area: m.area || ex.area, contact: m.contact || ex.contact }); else provs().push(m); });
            else cur().providers = inc;
            dbSave(); renderProv();
        }

        // ---------- Módulo de Subcontratación ----------
        // Cada paquete admite varias solicitudes de oferta (a varios proveedores) y se adjudica a uno de ellos.
        // Facturado: ya no queda nada por facturar; Costes solo deja finalizar el subcontrato (y poner su comprometido a cero) en este estado
        const SUB_ST = ['Propuesto', 'Solicitud de oferta', 'Adjudicado', 'En curso', 'Entregado', 'Facturado'];
        const SUB_COL = ['border-slate-500 text-slate-300', 'border-sky-500 text-sky-300', 'border-violet-500 text-violet-300', 'border-amber-500 text-amber-300', 'border-green-500 text-green-400', 'border-cyan-500 text-cyan-300'];
        const OFF_ST = ['Solicitada', 'Recibida', 'Descartada'];
        const subData = () => (cur().subc = cur().subc || {});
        function openSub() { closeList(); subMode = true; planMode = hireMode = repMode = false; currentRoot = null; selectedId = null; ganttOf = null; hideMsBubble(); applyView(); }
        // Paquetes: un paquete por nodo con nodo, tareas PBS o actividades de planificación asignadas a Subcontratación
        function subPackages() {
            const sch = schedule(gplan()), out = [];
            treeRoots.flatMap(allNodes).forEach(n => {
                const own = n.owner === SUBC;
                const tasks = n.tasks.filter(t => t.o === SUBC || (own && !t.o));
                const acts = (nodePlans()[n.id] || []).filter(i => i.type === 'task' && (i.res || []).includes(SUBC));
                if (!own && !tasks.length && !acts.length) return;
                const rs = acts.map(a => sch.res[a.id]).filter(Boolean);
                const from = rs.length ? fromDay(Math.min(...rs.map(r => r.s))) : (n.start || ''), to = rs.length ? fromDay(Math.max(...rs.map(r => r.e - 1))) : (n.due || '');
                const effort = rs.reduce((a, r) => a + (r.ef - r.es), 0);
                const tw = tasks.reduce((a, t) => a + (t.w || 0), 0);
                const prog = tasks.length ? Math.round(tw ? tasks.reduce((a, t) => a + (t.w || 0) * t.pr, 0) / tw : tasks.reduce((a, t) => a + t.pr, 0) / tasks.length) : acts.length ? Math.round(acts.reduce((a, i) => a + (i.pr || 0), 0) / acts.length) : (parseInt(n.progress) || 0);
                const d = subData()[n.id] = subData()[n.id] || {};
                d.offers = d.offers || [];
                out.push({ n, own, tasks, acts, from, to, effort, prog, d });
            });
            return out;
        }
        const subD = id => { const d = subData()[id] = subData()[id] || {}; d.offers = d.offers || []; return d; };
        /* Nº de pedido (PO) del paquete: la traza con Costes. Único en el proyecto; false si otro paquete ya lo tiene. */
        function subPo(id, v) {
            const po = clean(v || '').trim(), otro = po && Object.entries(subData()).find(([k, d]) => k !== id && d && d.po === po);
            if (otro) { toast(`El pedido ${po} ya es de «${globalNodes[otro[0]]?.name || otro[0]}»: no se guarda.`); renderSub(); return false; }
            subD(id).po = po; dbSave(); renderSub(); return true;
        }
        function subSet(id, f, v) {
            const d = subD(id);
            d[f] = v;
            dbSave(); renderSub();
        }
        function subRequest(id, pk) {
            const d = subD(id), names = [];
            provs().forEach((m, j) => { const e = document.getElementById(`sp-${pk}-${j}`); if (e && e.checked) names.push(m.name); });
            const free = clean((document.getElementById('sf-' + pk) || { value: '' }).value);
            if (free) names.push(free);
            const add = names.filter(nm => !d.offers.some(o => o.prov === nm));
            if (!add.length) { toast('Elige al menos un proveedor nuevo (de la lista o escrito a mano).'); return; }
            add.forEach(nm => d.offers.push({ prov: nm, st: 'Solicitada' }));
            if (!SUB_ST.includes(d.st) || SUB_ST.indexOf(d.st) < 1) d.st = SUB_ST[1];
            dbSave(); renderSub(); subRfq(id, add);
        }
        function subOffer(id, k, f, v) { const o = subD(id).offers[k]; if (!o) return; o.st = v; dbSave(); renderSub(); }
        function subAward(id, k) {
            const d = subD(id), o = d.offers[k];
            if (!o) return;
            d.offers.forEach((x, j) => { x.st = j === k ? 'Adjudicada' : (x.st === 'Descartada' ? x.st : 'No adjudicada'); });
            d.award = o.prov;
            if (SUB_ST.indexOf(d.st) < 2) d.st = SUB_ST[2];
            dbSave(); renderSub();
        }
        function subUnaward(id) {
            const d = subD(id);
            d.offers.forEach(x => { if (x.st === 'Adjudicada' || x.st === 'No adjudicada') x.st = 'Recibida'; });
            d.award = ''; d.st = SUB_ST[1];
            if (d.po) toast(`El pedido ${d.po} se conserva: cámbialo o bórralo si ya no vale.`);
            dbSave(); renderSub();
        }
        function subDelOffer(id, k) { const d = subD(id), o = d.offers[k]; if (!o) return; if (o.st === 'Adjudicada') { subUnaward(id); } d.offers.splice(k, 1); if (!d.offers.length && SUB_ST.indexOf(d.st) === 1) d.st = SUB_ST[0]; dbSave(); renderSub(); }
        function subRfq(id, recipients) {
            const p = subPackages().find(x => x.n.id === id);
            if (!p) return;
            const n = p.n, pr = prodOf(n), L = [], rec = recipients || p.d.offers.filter(o => o.st === 'Solicitada').map(o => o.prov);
            L.push(`SOLICITUD DE OFERTA · ${n.name}`, `Programa: ${cur().title}${pr && pr !== n ? ' · Producto: ' + pr.name : ''}`, `Referencia interna: ${n.id}`);
            if (rec.length) L.push(`Dirigida a: ${rec.join(', ')}`);
            L.push('', '1. ALCANCE');
            if (p.own) L.push(`- Nodo completo: ${n.type} «${n.name}».`);
            p.tasks.forEach(t => L.push(`- ${t.text}${t.w ? ' (peso ' + t.w + ')' : ''}`));
            p.acts.forEach(a => L.push(`- Actividad: ${a.name} (${a.dur} d háb.)`));
            L.push('', '2. PLAZOS', `- Inicio previsto: ${p.from || '[a completar]'}`, `- Fin previsto: ${p.to || '[a completar]'}`, `- Esfuerzo estimado de referencia: ${p.effort ? p.effort + ' días-persona' : '[a completar]'}`);
            if (n.milestones.length) { L.push('', '3. HITOS DE ENTREGA'); n.milestones.forEach(m => L.push(`- ${m.title}${m.date ? ' · ' + m.date : ''}`)); }
            L.push('', 'DOCUMENTACIÓN A PRESENTAR', '- Propuesta técnica y plan de trabajo', '- Referencias de proyectos similares', '- Condiciones de calidad, confidencialidad y propiedad intelectual', '', 'Fecha límite de ofertas: [a completar]', 'Contacto: ' + (n.owner && n.owner !== SUBC ? n.owner : '[a completar]'));
            showText('Solicitud de oferta · ' + n.name, L.join('\n'), 'solicitud-oferta.txt');
        }
        function subRelease(id) {
            const n = globalNodes[id];
            if (!n) return;
            uiConfirm(`¿Devolver «${n.name}» al equipo interno? Se quitará la asignación a Subcontratación de su nodo, tareas y actividades.`, () => {
                (nodePlans()[id] || []).forEach(i => { i.res = (i.res || []).filter(x => x !== SUBC); if (i.alloc) delete i.alloc[SUBC]; });
                delete subData()[id];
                update(id, x => { if (x.owner === SUBC) x.owner = ''; x.tasks.forEach(t => { if (t.o === SUBC) t.o = x.owner || ''; }); });
                dbSave(); renderSub();
            });
        }
        function renderSub() {
            const el = document.getElementById('sub-container');
            if (!el) return;
            const P = subPackages(), st = p => SUB_ST.includes(p.d.st) ? p.d.st : SUB_ST[0], inp = INP + ' w-full';
            const head = `<div class="flex flex-wrap items-center gap-2 mb-4"><h2 class="text-xl font-bold text-violet-300 mr-2">Subcontratación</h2>${helpBtn('subcontratacion')}<span class="text-[11px] text-slate-500">Todo lo asignado a «${SUBC}» (nodos, tareas de la PBS y actividades de planificación). No cuenta como sobrecarga ni genera contrataciones.</span><button onclick="openConfig('prov')" class="ml-auto px-3 py-1 rounded border border-slate-600 text-slate-300 hover:bg-slate-700 text-[11px] font-bold">⚙ PROVEEDORES (${provs().length})</button></div>`;
            if (!P.length) { el.innerHTML = head + `<div class="border-2 border-dashed border-slate-800 rounded-lg p-8 text-center text-slate-500 text-sm">Todavía no hay nada subcontratado. Asigna «${SUBC}» como responsable de un nodo o tarea (modo edición), como recurso de una actividad, o pulsa «SUBCONTRATAR» en una contratación propuesta.</div>`; return; }
            const cnt = s => P.filter(p => st(p) === s).length;
            const pend = P.reduce((a, p) => a + p.d.offers.filter(o => o.st === 'Solicitada').length, 0);
            const cards = P.map((p, pk) => {
                const s = st(p), k = SUB_ST.indexOf(s), pr = prodOf(p.n), id = esc(p.n.id), d = p.d, awarded = !!d.award;
                const names = d.offers.map(o => o.prov);
                const provLine = k >= 2 ? `<span class="text-slate-500">Empresa adjudicada:</span> <b class="${awarded ? 'text-violet-300' : 'text-red-400'}">${awarded ? esc(d.award) : '— sin adjudicar —'}</b>` : `<span class="text-slate-500">Empresas solicitadas:</span> <b class="text-sky-300">${names.length ? esc(names.join(', ')) : '—'}</b>`;
                const offers = d.offers.length ? `<div class="mt-2 space-y-1">${d.offers.map((o, j) => {
                    const won = o.st === 'Adjudicada', lock = won || o.st === 'No adjudicada';
                    return `<div class="flex flex-wrap items-center gap-2 text-xs bg-slate-950 border ${won ? 'border-violet-500' : 'border-slate-800'} rounded p-2">
                        <span class="flex-1 min-w-[8rem] truncate ${won ? 'text-violet-300 font-bold' : 'text-slate-200'}">${esc(o.prov)}</span>
                        ${lock ? `<span class="text-[10px] ${won ? 'text-violet-300' : 'text-slate-500'}">${o.st}</span>` : `<select onchange="subOffer('${id}',${j},'st',this.value)" class="${INP}">${OFF_ST.map(x => `<option ${x === o.st ? 'selected' : ''}>${x}</option>`).join('')}</select>`}
                        ${!awarded && o.st !== 'Descartada' ? `<button onclick="subAward('${id}',${j})" class="px-2 py-0.5 rounded border border-violet-500 text-violet-300 hover:bg-slate-700 text-[10px] font-bold">ADJUDICAR</button>` : ''}
                        <button onclick="subDelOffer('${id}',${j})" class="text-slate-500 hover:text-red-400" title="Quitar">✕</button></div>`;
                }).join('')}</div>` : '';
                const req = awarded ? `<button onclick="subUnaward('${id}')" class="mt-2 px-3 py-1 rounded border border-slate-600 text-slate-300 hover:bg-slate-700 text-[11px] font-bold">QUITAR ADJUDICACIÓN</button>` : `<details class="mt-2"><summary class="cursor-pointer text-[11px] text-violet-300 font-bold">+ SOLICITAR OFERTA A PROVEEDORES</summary>
                    <div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-300">${provs().filter(m => !names.includes(m.name)).map(m => `<label class="flex items-center gap-2"><input type="checkbox" id="sp-${pk}-${provs().indexOf(m)}" class="accent-violet-500"><span class="truncate">${esc(m.name)}${m.area ? ` <span class="text-slate-500">· ${esc(m.area)}</span>` : ''}</span></label>`).join('') || '<span class="italic text-slate-500">Sin proveedores en la lista (⚙ Proveedores).</span>'}</div>
                    <div class="flex gap-2 mt-2"><input id="sf-${pk}" placeholder="Otra empresa (opcional)" class="${inp}"><button onclick="subRequest('${id}',${pk})" class="${ADD_BTN} whitespace-nowrap">SOLICITAR</button></div></details>`;
                return `<div class="bg-slate-900 border border-slate-700 border-l-4 ${SUB_COL[k].split(' ')[0]} rounded-lg p-4">
                    <div class="flex flex-wrap justify-between gap-2"><div class="min-w-0"><div class="text-[10px] text-cyan-500 uppercase">${esc(p.n.type)} // ${id}${pr && pr !== p.n ? ' · ' + esc(pr.name) : ''}</div><div class="font-bold text-white text-sm">${esc(p.n.name)}</div></div>
                        <div class="text-xs text-slate-400 text-right">${p.from || '—'} → ${p.to || '—'}<br>${p.effort ? p.effort + ' d·p · ' : ''}avance ${p.prog}%</div></div>
                    <div class="mt-2 text-xs text-slate-300 space-y-0.5">${p.own ? '<div class="text-violet-300">◆ Nodo completo subcontratado</div>' : ''}${p.tasks.map(t => `<div>· ${esc(t.text)}</div>`).join('')}${p.acts.map(a => `<div>· <span class="text-slate-500">Plan:</span> ${esc(a.name)}</div>`).join('')}</div>
                    ${p.n.milestones.length ? `<div class="mt-1 text-[10px] text-slate-500">Hitos: ${p.n.milestones.map(m => esc(m.title) + (m.date ? ' (' + esc(m.date) + ')' : '')).join(' · ')}</div>` : ''}
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                        <label class="text-[10px] text-slate-500 flex flex-col gap-1">Estado<select onchange="subSet('${id}','st',this.value)" class="${INP} w-full">${SUB_ST.map(x => `<option ${x === s ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
                        ${k >= 2 || d.po ? `<label class="text-[10px] text-slate-500 flex flex-col gap-1" title="Número de pedido (PO): lo usa Costes para comprometer el coste y ligar las facturas">Nº de pedido (PO)<input value="${esc(d.po || '')}" onchange="subPo('${id}',this.value)" class="${INP} w-full font-mono" placeholder="p. ej. PO-2026-014"></label>` : ''}</div>
                    <div class="mt-2 text-xs">${provLine}</div>${offers}${req}
                    <div class="flex flex-wrap gap-2 mt-3"><button onclick="subRfq('${id}')" class="px-3 py-1 rounded border border-violet-500 text-violet-300 hover:bg-slate-700 text-[11px] font-bold">TEXTO DE LA SOLICITUD</button><button onclick="goNode('${id}')" class="px-3 py-1 rounded border border-slate-600 text-slate-300 hover:bg-slate-700 text-[11px] font-bold">VER NODO</button><button onclick="subRelease('${id}')" class="px-3 py-1 rounded border border-slate-600 text-slate-400 hover:bg-slate-700 text-[11px] font-bold">DEVOLVER A EQUIPO INTERNO</button></div>
                </div>`;
            }).join('');
            const flow = SUB_ST.map((x, k) => `<div class="flex-1 min-w-[90px] border ${SUB_COL[k].split(' ')[0]} rounded p-2 text-center"><div class="text-[10px] text-slate-500 uppercase leading-tight">${x}</div><div class="font-mono text-lg ${SUB_COL[k].split(' ')[1]}">${cnt(x)}</div></div>`).join('');
            el.innerHTML = head + `
                <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">${kpBox('Paquetes', P.length)}${kpBox('Adjudicados', P.filter(p => p.d.award).length, 'text-violet-300')}${kpBox('Ofertas pendientes', pend, pend ? 'text-sky-300' : 'text-white')}${kpBox('Proveedores', provs().length)}</div>
                <div class="flex flex-wrap gap-2 mb-4">${flow}</div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">${cards}</div>
                <div class="text-[10px] text-slate-500 mt-3">Se puede pedir oferta a varios proveedores por paquete y adjudicar a uno.</div>`;
        }

        // ---------- Subcontratación: marcas en el dashboard y resumen ----------
        function subNodeIds() {
            const s = new Set();
            Object.values(globalNodes).forEach(n => { if (n.owner === SUBC || n.tasks.some(t => t.o === SUBC)) s.add(n.id); });
            Object.entries(nodePlans()).forEach(([id, arr]) => { if (globalNodes[id] && arr.some(i => (i.res || []).includes(SUBC))) s.add(id); });
            return s;
        }
        function subSummary() {
            const P = subPackages(), count = {};
            SUB_ST.forEach(x => { count[x] = 0; });
            P.forEach(p => { count[SUB_ST.includes(p.d.st) ? p.d.st : SUB_ST[0]]++; });
            return { P, count, pend: P.reduce((a, p) => a + p.d.offers.filter(o => o.st === 'Solicitada').length, 0) };
        }
        // Tabla de subcontratación (vista de dirección)
        function subTable(S) {
            const td = 'text-right font-mono', th = h => `<th class="text-right font-normal">${h}</th>`;
            if (!S.P.length) return '<div class="text-xs italic text-slate-500">No hay nada subcontratado.</div>';
            return `<div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">${kpBox('Paquetes', S.P.length)}${kpBox('Adjudicados', S.P.filter(p => p.d.award).length, 'text-violet-300')}${kpBox('Ofertas pendientes', S.pend)}${kpBox('Proveedores', provs().length)}</div>
                <div class="flex flex-wrap gap-2 mb-2 text-[10px] text-slate-400">${SUB_ST.map(x => `<span class="px-2 py-0.5 rounded border border-slate-700">${x}: <b class="text-white">${S.count[x]}</b></span>`).join('')}</div>
                <div class="overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[520px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Paquete</th><th class="text-left font-normal">Estado</th><th class="text-left font-normal">Adjudicataria</th>${th('Fin previsto')}</tr></thead><tbody>
                ${S.P.map(p => `<tr class="border-t border-slate-700"><td class="py-1 pr-2 text-white">${esc(p.n.name)}</td><td>${esc(SUB_ST.includes(p.d.st) ? p.d.st : SUB_ST[0])}</td><td class="${p.d.award ? 'text-violet-300' : ''}">${esc(p.d.award || '—')}</td><td class="${td}">${esc(p.to || '—')}</td></tr>`).join('')}</tbody></table></div>`;
        }

        // ---------- Vistas de seguimiento (dirección / equipo) comparando con una foto anterior ----------
        let repMode = false, repKind = 'dir', repBase = -1;
        const RANK = { 'On Track': 0, 'At Risk': 1, 'Delayed': 2 };
