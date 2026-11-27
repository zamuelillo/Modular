
        // ---------- Módulo de contrataciones propuestas ----------
        function openHires() { closeList(); hireMode = true; planMode = subMode = repMode = false; currentRoot = null; selectedId = null; ganttOf = null; hideMsBubble(); applyView(); }
        const todayIdx = sch => { const t = todayDay(); let lo = 0, hi = sch.days.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sch.days[m] >= t) hi = m; else lo = m + 1; } return lo; };
        // Tareas de todos los nodos asignadas a contrataciones, con su tiempo pendiente
        function hireTasks(plan, sch) {
            const today = todayIdx(sch), out = [];
            plan.items.forEach(i => {
                if (i.type !== 'task') return;
                const r = sch.res[i.id];
                (i.res || []).filter(isHire).forEach(n => {
                    const a = allocOf(i, n), pr = i.pr || 0, from = Math.max(r.es, today), to = r.ef - 1, remain = Math.max(0, to - from + 1);
                    const late = pr < 100 && !remain, pend = pr >= 100 ? 0 : late ? Math.max(1, Math.ceil((r.ef - r.es) * (1 - pr / 100))) : Math.min(remain, Math.max(1, Math.ceil((r.ef - r.es) * (1 - pr / 100))));
                    out.push({ i, n, role: hireRole(n), a, from: late ? to : from, fs: pr >= 100 ? from : r.es, to, remain, pend, effort: pend * a / 100, node: globalNodes[i.nodeId], done: !pend });
                });
            });
            return out;
        }
        // Optimización: por perfil, se agrupan las tareas pendientes en el mínimo de personas sin superar el 100 % diario
        function optimizeHires(act) {
            const out = {};
            [...new Set(act.map(x => x.role))].forEach(role => {
                const tasks = act.filter(x => x.role === role).sort((a, b) => a.fs - b.fs || b.a - a.a), hires = [];
                tasks.forEach(t => {
                    let h = hires.find(h => { for (let d = t.fs; d <= t.to; d++) if ((h.load[d] || 0) + t.a > 100.5) return false; return true; });
                    if (!h) { h = { role, name: `${HIRE_PREFIX}${role} #${hires.length + 1}`, tasks: [], load: {}, from: Infinity, to: -Infinity, effort: 0 }; hires.push(h); }
                    for (let d = t.fs; d <= t.to; d++) h.load[d] = (h.load[d] || 0) + t.a;
                    h.tasks.push(t); h.from = Math.min(h.from, t.from); h.to = Math.max(h.to, t.to); h.effort += t.effort;
                });
                out[role] = hires;
            });
            return out;
        }
        // Contrataciones tal y como están asignadas en la planificación (una por nombre), incluidas las ya completadas
        function currentHires(list) {
            const out = {};
            list.forEach(t => {
                const L = out[t.role] = out[t.role] || [];
                let x = L.find(y => y.name === t.n);
                if (!x) { x = { role: t.role, name: t.n, tasks: [], load: {}, from: Infinity, to: -Infinity, effort: 0 }; L.push(x); }
                for (let d = t.fs; d <= t.to; d++) x.load[d] = (x.load[d] || 0) + t.a;
                x.tasks.push(t); x.from = Math.min(x.from, t.fs); x.to = Math.max(x.to, t.to); x.effort += t.effort;
            });
            Object.values(out).forEach(L => L.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true })));
            return out;
        }
        function applyHireOpt() {
            uiConfirm('Se reasignarán las tareas pendientes a las contrataciones optimizadas (se renombran los perfiles propuestos). ¿Continuar?', () => {
                const plan = gplan(), sch = schedule(plan), opt = optimizeHires(hireTasks(plan, sch).filter(x => !x.done));
                Object.values(opt).forEach(hs => hs.forEach(h => h.tasks.forEach(t => {
                    if (t.n === h.name) return;
                    if (hhData()[t.n] && !hhData()[h.name]) { hhData()[h.name] = hhData()[t.n]; delete hhData()[t.n]; }
                    const i = t.i;
                    i.alloc = i.alloc || {};
                    i.res = [...new Set((i.res || []).map(n => n === t.n ? h.name : n))];
                    delete i.alloc[t.n]; i.alloc[h.name] = t.a;
                })));
                dbSave(); renderHires();
            });
        }
        function renderHires() {
            const el = document.getElementById('hire-container');
            if (!el) return;
            const plan = gplan(), sch = schedule(plan), H = hireTasks(plan, sch), act = H.filter(x => !x.done), opt = optimizeHires(act), curH = currentHires(act), D = sch.days;
            const head = `<div class="flex flex-wrap items-center gap-2 mb-4"><h2 class="text-xl font-bold text-white mr-2">Contrataciones propuestas</h2>${helpBtn('contrataciones')}</div>`;
            if (!H.length) { el.innerHTML = head + '<div class="border-2 border-dashed border-slate-800 rounded-lg p-8 text-center text-slate-500 text-sm">Todavía no hay contrataciones propuestas. Aparecen cuando «Proponer reparto por peso» deja tareas sin cubrir (ninguna tarea por debajo del ' + MIN_ALLOC + ' % de dedicación).</div>'; return; }
            const roles = Object.keys(curH).sort((a, b) => a.localeCompare(b, 'es')), cur_ = {};
            act.forEach(x => { (cur_[x.role] = cur_[x.role] || new Set()).add(x.n); });
            roles.forEach(r => { opt[r] = opt[r] || []; });
            const nowN = roles.reduce((s, r) => s + cur_[r].size, 0), optN = roles.reduce((s, r) => s + opt[r].length, 0), eff = act.reduce((s, x) => s + x.effort, 0);
            const peak = r => { const m = {}; act.filter(x => x.role === r).forEach(x => { for (let d = x.from; d <= x.to; d++) m[d] = (m[d] || 0) + x.a; }); return Math.max(0, ...Object.values(m)); };
            const dt = k => fromDay(D[Math.min(k, D.length - 1)]);
            const changed = roles.some(r => opt[r].some(h => h.tasks.some(t => t.n !== h.name)));
            const rolesRows = roles.map(r => `<tr class="border-t border-slate-700"><td class="py-1 pr-2"><button onclick="showRoleNeed('${esc(r)}')" class="text-white underline decoration-dotted hover:text-cyan-300 text-left" title="Mostrar las tareas que necesitan este perfil">${esc(r)} ▸</button></td><td class="text-right font-mono">${cur_[r].size}</td><td class="text-right font-mono text-amber-300">${opt[r].length}</td><td class="text-right font-mono">${Math.round(peak(r))}%</td><td class="text-right font-mono">${+opt[r].reduce((s, h) => s + h.effort, 0).toFixed(1)} d·p</td></tr>`).join('');
            hireStore = [];
            const cards = roles.map(r => curH[r].map(h => `<div class="bg-slate-900 border border-slate-700 border-l-4 border-l-amber-400 rounded-lg p-4 ${h.tasks.every(t => t.done) ? 'opacity-60' : ''}">
                    <div class="flex flex-wrap justify-between gap-2"><div><div class="font-bold text-amber-300 text-sm">${esc(h.name)}${h.tasks.every(t => t.done) ? ' <span class="text-[10px] text-green-400 font-normal">· completada</span>' : ''}</div><div class="mt-1">${hhBadge(h.name)}</div><div class="flex gap-1 mt-1"><button onclick="showHr(${hireStore.push(h) - 1})" class="px-2 py-0.5 rounded border border-amber-500 text-amber-300 hover:bg-slate-700 text-[10px] font-bold">PERFIL RRHH</button><button onclick="showHh(${hireStore.length - 1})" class="px-2 py-0.5 rounded border border-sky-500 text-sky-300 hover:bg-slate-700 text-[10px] font-bold" title="Encargo a empresa de selección: externaliza la búsqueda, pero la persona se incorpora a plantilla">HEADHUNTER</button></div></div><div class="text-xs text-slate-400">${dt(h.from)} → ${dt(h.to)} · ${+h.effort.toFixed(1)} d·p · ocupación ${Math.round(100 * h.effort / (h.to - h.from + 1))}%</div></div>
                    ${h.tasks.map(t => `<div class="flex flex-wrap justify-between gap-2 text-xs py-1 border-t border-slate-800"><span class="text-slate-300">${esc(t.i.name)}${t.node ? ` <span class="text-slate-500">· ${esc(t.node.name)}</span>` : ''}</span><span class="font-mono text-slate-400 whitespace-nowrap">${dt(t.from)} → ${dt(t.to)} · ${t.a}% · ${t.pend} d pend.</span></div>`).join('')}
                </div>`).join('')).join('');
            const done = H.length - act.length;
            el.innerHTML = head + `
                <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">${kpBox('Perfiles', roles.length)}${kpBox('Contrataciones propuestas', nowN)}${kpBox('Mínimo posible', optN, optN < nowN ? 'text-green-400' : 'text-white')}${kpBox('Esfuerzo pendiente', +eff.toFixed(1) + ' d·p')}</div>
                <div class="flex flex-wrap items-center gap-2 mb-4"><button onclick="showHrAll()" class="${ADD_BTN}">PERFILES RRHH</button><button onclick="applyHireOpt()" class="${ADD_BTN}" ${changed ? '' : 'disabled style="opacity:.5"'}>AGRUPAR EN EL MÍNIMO DE PERSONAS</button>
                    <span class="text-[11px] text-slate-500">${changed ? 'Las tareas pendientes se pueden cubrir con menos personas sin superar el 100 % diario. Al agrupar se reasignan y se eliminan los solapes.' : 'Las contrataciones pendientes ya son el mínimo posible y no se solapan.'}</span></div>
                <div class="bg-slate-900 border border-slate-800 rounded-lg p-4 mb-4"><div class="text-slate-400 text-xs font-bold tracking-widest uppercase mb-2">Por perfil (todos los nodos)</div>
                    <div class="overflow-x-auto"><table class="w-full text-xs text-slate-400 min-w-[420px]"><thead><tr class="text-[10px] uppercase tracking-widest text-slate-500"><th class="text-left font-normal">Perfil</th><th class="text-right font-normal">Actuales</th><th class="text-right font-normal">Mínimo posible</th><th class="text-right font-normal">Pico demanda</th><th class="text-right font-normal">Esfuerzo pendiente</th></tr></thead><tbody>${rolesRows}</tbody></table></div></div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">${cards || '<div class="text-slate-500 text-xs italic">Todas las tareas con contratación están completadas.</div>'}</div>
                ${done ? `<div class="text-[11px] text-slate-500 mt-3">${done} asignación(es) a tareas ya completadas: no generan contratación ni cuentan como carga.</div>` : ''}
                <div class="text-[10px] text-slate-500 mt-3">Tiempo pendiente = días hábiles que quedan de cada tarea según su avance, desde hoy hasta su fin. El perfil de cada contratación es el de la persona cuya tarea no se pudo cubrir.</div>`;
        }

        // ----- Perfiles para RRHH (texto listo para publicar) y visor de textos
        let hireStore = [];
        // Perfil de puesto para publicar en RRHH: un perfil por rol, con tantas posiciones como personas optimizadas
        function hrText(role, hs) {
            const plan = gplan(), sch = schedule(plan), D = sch.days, dt = k => fromDay(D[Math.min(k, D.length - 1)]);
            const tasks = hs.flatMap(h => h.tasks), nodes = [...new Map(tasks.filter(t => t.node).map(t => [t.node.id, t.node])).values()];
            const prods = [...new Set(nodes.map(n => (prodOf(n) || n).name))], from = Math.min(...hs.map(h => h.from)), to = Math.max(...hs.map(h => h.to));
            const peak = Math.round(Math.max(...hs.map(h => Math.max(0, ...Object.values(h.load))))), eff = +hs.reduce((a, h) => a + h.effort, 0).toFixed(1);
            const peers = team.filter(m => m.role === role).map(m => m.name);
            const byNode = {};
            tasks.forEach(t => { const k = t.node ? t.node.name : 'Sin nodo'; (byNode[k] = byNode[k] || new Set()).add(t.i.name); });
            const L = [];
            L.push(`OFERTA DE EMPLEO · ${role.toUpperCase()}`, `Área: ${cur().title}`, '');
            L.push(`Posiciones: ${hs.length}`, `Incorporación deseada: ${dt(from)} · Fin previsto: ${dt(to)}`);
            L.push(`Dedicación: ${peak >= 90 ? 'jornada completa (100 %)' : 'parcial, hasta ' + peak + ' %'} · Esfuerzo total estimado: ${eff} días-persona`, '');
            L.push('CONTEXTO', `Incorporación a ${prods.length ? 'los productos ' + prods.join(', ') : 'el programa'}, dentro de ${cur().title}.`);
            if (peers.length) L.push(`Se integrará con el equipo actual de ${role}: ${peers.join(', ')}.`);
            L.push('', 'RESPONSABILIDADES');
            Object.entries(byNode).forEach(([k, set]) => { L.push(`- ${k}:`); [...set].forEach(x => L.push(`    · ${x}`)); });
            L.push('', 'REQUISITOS', `- Experiencia acreditada como ${role} en proyectos de ingeniería de sistemas / defensa o aeroespacial.`, `- Conocimiento del ámbito técnico de: ${nodes.map(n => n.name).join(', ') || '[a completar]'}.`, '- Capacidad de trabajo por paquetes con hitos y seguimiento de valor ganado.', '- Titulación técnica superior. [ajustar]', '', 'VALORABLE', '- Experiencia previa en entornos de programa con requisitos de calidad y trazabilidad.', '',
                'CONDICIONES', '- Tipo de contrato: [a completar]', '- Ubicación / modalidad: [a completar]', '- Banda salarial: [a completar]', '- Persona de contacto RRHH: [a completar]');
            return L.join('\n');
        }
        // Dónde se necesita un perfil: tareas pendientes agrupadas por nodo (tipo de nodo, sin ruta)
        function showRoleNeed(role) {
            const plan = gplan(), sch = schedule(plan), D = sch.days, dt = k => fromDay(D[Math.min(k, D.length - 1)]);
            const ts = hireTasks(plan, sch).filter(x => !x.done && x.role === role), by = {};
            ts.forEach(t => { const k = t.node ? t.node.id : ''; (by[k] = by[k] || []).push(t); });
            document.getElementById('list-title').textContent = 'Tareas que necesitan · ' + role;
            document.getElementById('list-body').innerHTML = `<div class="text-xs text-slate-400">${ts.length} tarea(s) pendiente(s) en ${Object.keys(by).length} nodo(s).</div>` + Object.entries(by).map(([id, l]) => {
                const n = globalNodes[id];
                return `<div class="bg-slate-900 border-l-4 border-amber-400 rounded p-3"><div class="flex flex-wrap justify-between gap-2"><div><div class="text-white font-bold text-sm">${n ? esc(n.name) : 'Sin nodo'}</div><div class="text-[10px] text-slate-500 uppercase">${n ? esc(n.type) : ''}</div></div>${n ? `<button onclick="goNode('${esc(n.id)}')" class="${ADD_BTN} self-start">IR AL NODO</button>` : ''}</div>
                    ${l.map(t => `<div class="flex flex-wrap justify-between gap-2 text-xs py-1 border-t border-slate-800 mt-1"><span class="text-slate-300">${esc(t.i.name)}</span><span class="font-mono text-slate-400 whitespace-nowrap">${dt(t.from)} → ${dt(t.to)} · ${t.a}% · ${t.pend} d pend.</span></div>`).join('')}</div>`;
            }).join('') || '<div class="text-slate-500 text-xs italic">No hay tareas pendientes para este perfil.</div>';
            document.getElementById('list-modal').classList.remove('hidden');
        }
        // ---------- Externalización por headhunter: seguimiento como en subcontratación ----------
        const HH_ST = ['Propuesta', 'Encargo enviado', 'Candidatos presentados', 'Entrevistas', 'Oferta', 'Incorporado'];
        const HH_COL = ['border-slate-500 text-slate-300', 'border-sky-500 text-sky-300', 'border-violet-500 text-violet-300', 'border-amber-500 text-amber-300', 'border-orange-500 text-orange-300', 'border-green-500 text-green-400'];
        const CAND_ST = ['Presentado', 'Entrevista', 'Oferta', 'Contratado', 'Descartado'];
        const hhData = () => (cur().hh = cur().hh || {});
        const hhD = name => { const d = hhData()[name] = hhData()[name] || {}; d.cands = d.cands || []; if (!HH_ST.includes(d.st)) d.st = HH_ST[0]; return d; };
        function hhBadge(name) {
            const d = hhData()[name];
            return d && d.st && d.st !== HH_ST[0] ? `<span class="px-2 py-0.5 rounded border ${HH_COL[HH_ST.indexOf(d.st)]} text-[10px] font-bold" title="Estado de la búsqueda con headhunter">🔎 ${esc(d.st)}${d.firm ? ' · ' + esc(d.firm) : ''}</span>` : '';
        }
        function hhSet(k, f, v) {
            const hh = hireStore[k]; if (!hh) return;
            const d = hhD(hh.name);
            if (f === 'fee') d.fee = Math.max(0, Math.min(100, parseFloat(v) || 0));
            else if (f === 'salary') d.salary = Math.max(0, parseFloat(v) || 0);
            else d[f] = v;
            if (f === 'firm' && v && d.st === HH_ST[0]) d.st = HH_ST[1];
            dbSave(); showHh(k); renderHires();
        }
        function hhAddCand(k) {
            const hh = hireStore[k], el = document.getElementById('hh-cn'); if (!hh || !el) return;
            const n = clean(el.value); if (!n) return;
            const d = hhD(hh.name); d.cands.push({ name: n, st: CAND_ST[0] });
            if (HH_ST.indexOf(d.st) < 2) d.st = HH_ST[2];
            dbSave(); showHh(k); renderHires();
        }
        function hhCand(k, i, v) {
            const hh = hireStore[k]; if (!hh) return;
            const d = hhD(hh.name), c = d.cands[i]; if (!c) return;
            c.st = v;
            if (v === 'Contratado') d.st = HH_ST[5]; else if (v === 'Oferta' && HH_ST.indexOf(d.st) < 4) d.st = HH_ST[4]; else if (v === 'Entrevista' && HH_ST.indexOf(d.st) < 3) d.st = HH_ST[3];
            dbSave(); showHh(k); renderHires();
        }
        function hhDelCand(k, i) { const hh = hireStore[k]; if (!hh) return; hhD(hh.name).cands.splice(i, 1); dbSave(); showHh(k); renderHires(); }
        function hhBrief(k) { const hh = hireStore[k]; if (hh) showText('Encargo a headhunter · ' + hh.name, hhText(hh), 'encargo-headhunter.txt'); }
        function hhText(hh) {
            const d = hhD(hh.name), txt = hrText(hh.role, [hh]).replace('OFERTA DE EMPLEO', 'ENCARGO A EMPRESA DE SELECCIÓN (HEADHUNTER)');
            return txt + '\n\n' + ['CONDICIONES DEL ENCARGO', '- Empresa: ' + (d.firm || '[a completar]'), '- Tipo: búsqueda directa / retained search.', '- Honorarios: ' + (d.fee ? d.fee + ' % del salario bruto anual' + (d.salary ? ' (' + eur(d.salary * d.fee / 100) + ')' : '') : '[a completar]'), '- Plazo de presentación de candidatos: [a completar]', '- Garantía de reposición: [a completar]', '- Confidencialidad: el proyecto y el cliente no se revelan hasta fase final.'].join('\n');
        }
        // Ficha de seguimiento de la búsqueda con headhunter
        function showHh(k) {
            const hh = hireStore[k];
            if (!hh) return;
            const d = hhD(hh.name), IN = 'bg-slate-950 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-cyan-500';
            const fee = d.fee && d.salary ? d.salary * d.fee / 100 : 0, names = provs().map(m => m.name);
            document.getElementById('list-title').textContent = 'Headhunter · ' + hh.name;
            document.getElementById('list-body').innerHTML = `
                <div class="text-xs text-slate-400">La búsqueda se externaliza a una empresa de selección, pero la persona se incorpora a plantilla (no es subcontratación). Aquí controlas el estado, los honorarios y los candidatos.</div>
                <div class="flex flex-wrap gap-1">${HH_ST.map((s, i) => `<button onclick="hhSet(${k},'st','${s}')" class="px-2 py-1 rounded border text-[10px] font-bold ${d.st === s ? HH_COL[i] + ' bg-slate-700' : 'border-slate-700 text-slate-500 hover:bg-slate-800'}">${s}</button>`).join('')}</div>
                <div class="grid grid-cols-2 gap-2 text-xs">
                    <label class="text-slate-400">Empresa de selección<input list="hh-firms" value="${esc(d.firm || '')}" onchange="hhSet(${k},'firm',this.value)" class="${IN} w-full mt-1" placeholder="Nombre"><datalist id="hh-firms">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
                    <label class="text-slate-400">Fecha del encargo<input type="date" value="${esc(d.date || '')}" onchange="hhSet(${k},'date',this.value)" class="${IN} w-full mt-1"></label>
                    <label class="text-slate-400">Salario bruto anual estimado (€)<input type="number" min="0" step="1000" value="${d.salary || ''}" onchange="hhSet(${k},'salary',this.value)" class="${IN} w-full mt-1"></label>
                    <label class="text-slate-400">Honorarios (% del salario)<input type="number" min="0" max="100" step="1" value="${d.fee || ''}" onchange="hhSet(${k},'fee',this.value)" class="${IN} w-full mt-1"></label>
                </div>
                ${fee ? `<div class="text-xs text-slate-300">Honorarios estimados: <b class="text-white">${eur(fee)}</b></div>` : ''}
                <div class="text-slate-400 text-xs font-bold tracking-widest uppercase">Candidatos (${d.cands.length})</div>
                ${d.cands.map((c, i) => `<div class="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded p-2 text-xs"><span class="flex-1 text-white">${esc(c.name)}</span><select onchange="hhCand(${k},${i},this.value)" class="${IN}">${CAND_ST.map(s => `<option ${s === c.st ? 'selected' : ''}>${s}</option>`).join('')}</select><button onclick="hhDelCand(${k},${i})" class="text-slate-500 hover:text-red-400" title="Quitar">✕</button></div>`).join('') || '<div class="text-slate-500 text-xs italic">Aún no hay candidatos presentados.</div>'}
                <div class="flex gap-2"><input id="hh-cn" class="${IN} flex-1" placeholder="Nombre del candidato" onkeydown="if(event.key==='Enter')hhAddCand(${k})"><button onclick="hhAddCand(${k})" class="${ADD_BTN}">AÑADIR</button></div>
                <label class="text-xs text-slate-400">Notas<textarea rows="2" onchange="hhSet(${k},'notes',this.value)" class="${IN} w-full mt-1">${esc(d.notes || '')}</textarea></label>
                <div class="flex flex-wrap gap-2"><button onclick="hhBrief(${k})" class="${ADD_BTN}">GENERAR ENCARGO (TEXTO)</button></div>`;
            document.getElementById('list-modal').classList.remove('hidden');
        }
        function showHr(k) { const h = hireStore[k]; if (h) showText('Perfil RRHH · ' + h.name, hrText(h.role, [h]), 'perfil-rrhh.txt'); }
        function showHrAll() {
            const plan = gplan(), sch = schedule(plan), opt = optimizeHires(hireTasks(plan, sch).filter(x => !x.done));
            const txt = Object.entries(opt).filter(([, hs]) => hs.length).map(([r, hs]) => hrText(r, hs)).join('\n\n' + '─'.repeat(40) + '\n\n');
            showText('Perfiles RRHH · todos los roles', txt || 'No hay contrataciones pendientes.', txt ? 'perfiles-rrhh.txt' : '');
        }
