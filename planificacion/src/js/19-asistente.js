        // ===== Asistente de datos: creación guiada desde cero e importación guiada de CSV =====
        // El borrador se guarda en DB.wizard, así que se puede cerrar y retomar más tarde.
        const WIZ_STEPS = ['Inicio', 'Dashboard', 'Organización', 'Árbol PBS', 'Tareas', 'Hitos', 'Revisión'];
        const WIZ_IMPORT = ['Inicio', 'CSV', 'Vista previa'];
        const WIZ_PFX = { Portfolio: 'PORT', Category: 'CAT', Product: 'PROD', System: 'SYS', Subsystem: 'SUB', Component: 'COMP' };
        const wizNew = mode => ({ mode, step: 1, target: 'new', title: '', families: '', team: '', providers: '', calendar: '', nodes: [], tasks: {}, ms: {}, csv: '' });
        const W = () => DB.wizard;
        const wizSave = () => dbSave();
        const WI = 'bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-500';
        const WB = 'px-3 py-1.5 rounded text-xs font-bold border';

        function ensureWizModal() {
            if (document.getElementById('wiz-modal')) return;
            document.body.insertAdjacentHTML('beforeend', `<div id="wiz-modal" class="hidden fixed inset-0 bg-slate-950/90 flex items-center justify-center z-50 backdrop-blur-sm p-3">
                <div class="bg-slate-900 border border-slate-700 rounded-lg w-full max-w-5xl h-[92vh] flex flex-col shadow-2xl">
                    <div class="flex items-center gap-3 p-4 border-b border-slate-800"><h2 class="font-bold text-cyan-400 tracking-widest text-sm">🧭 ASISTENTE DE DATOS</h2>${helpBtn('asistente')}<div id="wiz-steps" class="flex gap-1 flex-wrap text-[10px]"></div><span class="flex-1"></span><button onclick="closeWizard()" class="text-slate-400 hover:text-white text-lg leading-none" title="Cerrar (el borrador se conserva)" aria-label="Cerrar">×</button></div>
                    <div id="wiz-body" class="flex-1 overflow-auto p-5"></div>
                    <div id="wiz-foot" class="flex items-center gap-2 p-4 border-t border-slate-800"></div>
                </div></div>`);
        }
        function openWizard(mode) {
            ensureWizModal();
            if (mode && (!W() || W().mode !== mode)) { DB.wizard = wizNew(mode); wizSave(); }
            document.getElementById('wiz-modal').classList.remove('hidden');
            drawWizard();
        }
        function closeWizard() { const m = document.getElementById('wiz-modal'); if (m) m.classList.add('hidden'); }
        function wizDiscard() { uiConfirm('¿Descartar el borrador del asistente?', () => { DB.wizard = null; wizSave(); drawWizard(); }); }
        function wizGo(step) { const w = W(); if (!w) return; if (w.mode === 'create') for (let k = w.step; k < step; k++) if (!wizStepOk(k)) { w.step = k; wizSave(); drawWizard(); return; } w.step = step; wizSave(); drawWizard(); }
        function wizSet(k, v) { const w = W(); w[k] = v; wizSave(); }

        // ---------- utilidades del borrador
        const wizTeam = () => parseTeamCsv(W().team || '');
        const wizTeamOpts = sel => `<option value="">—</option>` + wizTeam().map(m => `<option ${m.name === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
        function wizNodeId(type, name) {
            const base = (WIZ_PFX[type] || 'NODO') + '-' + (clean(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 10) || 'N');
            const used = new Set(W().nodes.map(n => n.id));
            let id = base, k = 2; while (used.has(id)) id = base + '-' + k++;
            return id;
        }
        const wizDepth = n => { let d = 0, p = n; const N = W().nodes; while (p && p.parent && d < 20) { p = N.find(x => x.id === p.parent); d++; } return d; };
        function wizOrdered() { // árbol en orden padre → hijos
            const N = W().nodes, out = [], walk = (pid, d) => N.filter(n => (n.parent || '') === pid).forEach(n => { out.push([n, d]); walk(n.id, d + 1); });
            walk('', 0); N.forEach(n => { if (!out.some(([x]) => x === n)) out.push([n, 0]); });
            return out;
        }
        function wizStepOk(step) {
            const w = W(), err = m => { toast(m); return false; };
            if (step === 1 && !clean(w.title)) return err('Pon un título al dashboard.');
            if (step === 3) {
                if (!w.nodes.length) return err('Añade al menos un nodo.');
                if (w.nodes.some(n => !clean(n.name))) return err('Todos los nodos necesitan nombre.');
            }
            return true;
        }

        // ---------- construcción del CSV a partir del borrador
        function wizCsv() {
            const w = W(), H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description', L = [H];
            wizOrdered().forEach(([n]) => {
                const ms = (w.ms[n.id] || []).filter(m => clean(m.title)).map(m => clean(m.title) + (m.date ? ':' + m.date : '')).join('|');
                L.push([n.id, n.parent || '', n.type, cleanText(n.name), '1', '0', 'On Track', '0', '', ms, n.type === 'Product' ? (n.family || '') : '', n.owner || '', n.owner || '', '', '', '', '', '', descClean(n.desc || '').slice(0, DESC_MAX)].map(cellOut).join(';'));
                (w.tasks[n.id] || []).filter(t => cleanText(t.text)).forEach((t, k) => L.push([n.id + '-T' + (k + 1), n.id, 'Task', cleanText(t.text), '', String(+t.b || 0), '', String(+t.pr || 0), '', '', '', t.o || '', '', t.s || '', t.e || '', '', '0', '1', ''].map(cellOut).join(';')));
            });
            return L.join('\n');
        }

        // ---------- revisión previa de un CSV: todos los errores con su línea
        // Revisión de un CSV de la PBS: la misma que la carga (analyzeCsv); errores y avisos con su línea
        function lintCsv(raw, tm = team) { const r = analyzeCsv(raw, { team: tm }); return { errors: r.errors, warns: r.warns, rows: r.rows }; }
        const lintWarnHTML = L => L.warns.length ? `<div class="border border-amber-700/50 bg-amber-950/20 rounded p-3 mb-3"><div class="text-amber-300 font-bold text-xs mb-1">⚠ ${L.warns.length} aviso(s) (no impiden importar)</div>${L.warns.slice(0, 50).map(e => `<div class="text-xs text-slate-300 py-0.5">${e.line ? `<span class="text-amber-400 font-mono">Línea ${e.line}</span> · ` : ''}${esc(e.msg)}</div>`).join('')}${L.warns.length > 50 ? `<div class="text-xs text-slate-500">… y ${L.warns.length - 50} más</div>` : ''}</div>` : '';
        const lintHTML = L => L.errors.length ? `<div class="border border-red-700/60 bg-red-950/30 rounded p-3"><div class="text-red-300 font-bold text-xs mb-2">✖ ${L.errors.length} error(es): hay que corregirlos antes de continuar</div>${L.errors.map(e => `<div class="text-xs text-slate-300 py-0.5">${e.line ? `<span class="text-red-400 font-mono">Línea ${e.line}</span> · ` : ''}${esc(e.msg)}</div>`).join('')}</div>` : '';
        function treePreview(nodes, roots, max = 120) {
            const out = [], walk = (n, d) => { if (out.length >= max) return; out.push(`<div class="text-xs py-0.5" style="padding-left:${d * 14}px"><span class="text-slate-500">${esc(n.type)}</span> <span class="text-slate-200">${esc(n.name)}</span>${n.tasks.length ? ` <span class="text-slate-500">· ${n.tasks.length} tarea(s)</span>` : ''}${n.start ? ` <span class="text-slate-500">· ${esc(n.start)} → ${esc(n.due || '')}</span>` : ''}</div>`); n.children.forEach(c => walk(c, d + 1)); };
            roots.forEach(r => walk(r, 0));
            return out.join('') + (Object.keys(nodes).length > max ? `<div class="text-xs text-slate-500 mt-1">… y ${Object.keys(nodes).length - max} nodos más</div>` : '');
        }
        function reviewHTML(csv, team) {
            const L = lintCsv(csv, team);
            if (L.errors.length) return { ok: false, html: lintHTML(L) + lintWarnHTML(L) };
            const p = parsePbs(csv, { team }), nT = Object.values(p.nodes).reduce((a, n) => a + n.tasks.length, 0), V = validateData({ GN: p.nodes, team }), c = valCount(V.R);
            return {
                ok: true, html: lintWarnHTML(L) + `<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">${kpBox('Nodos', Object.keys(p.nodes).length)}${kpBox('Tareas', nT)}${kpBox('Errores de validación', c.error, c.error ? 'text-red-400' : 'text-green-400')}${kpBox('Avisos', c.warn, c.warn ? 'text-amber-400' : 'text-green-400')}</div>
                    <div class="grid md:grid-cols-2 gap-4"><div><div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Estructura</div><div class="bg-slate-950 border border-slate-800 rounded p-3 max-h-80 overflow-auto">${treePreview(p.nodes, p.roots)}</div></div>
                    <div><div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Validación de datos</div><div class="max-h-80 overflow-auto">${valListHTML(V.R, { links: false })}</div></div></div>`, errors: c.error
            };
        }

        // ---------- aplicar
        function wizApply() {
            const w = W(), create = w.mode === 'create', csv = create ? wizCsv() : w.csv;
            const L = lintCsv(csv); if (L.errors.length) { toast('Hay errores: revisa la vista previa.'); return; }
            const go = () => {
                let d;
                if (w.target === 'new') {
                    d = mkDash({ title: clean(w.title) || 'Dashboard importado', families: create ? w.families.split(/\r?\n/).map(clean).filter(Boolean) : [], team: create ? wizTeam() : [] });
                    if (create) { d.providers = parseProvCsv(w.providers || ''); if (clean(w.calendar)) d.calendar = { csv: w.calendar }; }
                    DB.list.push(d); loadDash(d.id);
                } else if (create) {
                    d = cur(); d.title = clean(w.title) || d.title; d.families = w.families.split(/\r?\n/).map(clean).filter(Boolean); d.team = wizTeam(); team = d.team;
                    d.providers = parseProvCsv(w.providers || ''); d.calendar = clean(w.calendar) ? { csv: w.calendar } : d.calendar; d.nodePlans = {}; d.seeded = {};
                    setTitle && setTitle();
                }
                document.getElementById('csv-input').value = csv;
                if (!processData(true)) { toast('No se pudieron cargar los datos.'); return; }
                ensureTeam();
                DB.wizard = null; dbSave(); closeWizard(); goHome();
                toast(create ? 'Dashboard creado con el asistente.' : 'Datos importados.');
            };
            if (w.target === 'replace') uiConfirm(`Se sustituirán los datos del dashboard «${cur().title}»${create ? ' (incluidos equipo, familias, proveedores y calendario)' : ''}. ¿Continuar?`, go); else go();
        }

        // ---------- pasos
        function wizRowNode(n, d) {
            const N = W().nodes, par = N.find(x => x.id === n.parent), types = typesFor(par ? { type: par.type } : null);
            const parents = N.filter(x => x.id !== n.id && !wizIsDesc(x.id, n.id));
            return `<div class="flex flex-wrap items-center gap-2 py-1.5 border-t border-slate-800" style="padding-left:${d * 16}px">
                <input value="${esc(n.name)}" placeholder="Nombre" onchange="wizNode('${n.id}','name',this.value)" class="${WI} flex-1 min-w-[160px]">
                <select onchange="wizNode('${n.id}','type',this.value)" class="${WI}">${types.map(t => `<option ${t === n.type ? 'selected' : ''}>${t}</option>`).join('')}</select>
                <select onchange="wizNode('${n.id}','parent',this.value)" title="Depende de" class="${WI} w-40"><option value="">(raíz)</option>${parents.map(p => `<option value="${esc(p.id)}" ${p.id === n.parent ? 'selected' : ''}>${esc(p.name || p.id)}</option>`).join('')}</select>
                <select onchange="wizNode('${n.id}','owner',this.value)" title="Responsable" class="${WI} w-36">${wizTeamOpts(n.owner)}</select>
                ${n.type === 'Product' ? `<input value="${esc(n.family || '')}" list="wiz-fams" placeholder="Familia" onchange="wizNode('${n.id}','family',this.value)" class="${WI} w-32">` : ''}
                <span class="text-[10px] font-mono text-slate-500 w-32 truncate" title="ID">${esc(n.id)}</span>
                <input value="${esc(n.desc || '')}" maxlength="${DESC_MAX}" placeholder="Descripción breve${n.type === 'Product' ? ' (recomendada)' : ''}" onchange="wizNode('${n.id}','desc',this.value)" class="${WI} basis-full" style="margin-left:0">
                <button onclick="wizAddNode('${n.id}')" class="text-cyan-400 text-xs hover:underline" title="Añadir subnivel">+ sub</button>
                <button onclick="wizDelNode('${n.id}')" class="text-slate-500 hover:text-red-400 text-xs" title="Eliminar">✕</button></div>`;
        }
        const wizIsDesc = (id, anc) => { let p = W().nodes.find(x => x.id === id), k = 0; while (p && p.parent && k++ < 50) { if (p.parent === anc) return true; p = W().nodes.find(x => x.id === p.parent); } return false; };
        function wizAddNode(parent) {
            const w = W(), par = w.nodes.find(x => x.id === parent), type = typesFor(par ? { type: par.type } : null)[par ? 0 : 2] || 'Product';
            const t = par ? type : 'Product';
            w.nodes.push({ id: wizNodeId(t, 'NUEVO'), type: t, name: '', parent: parent || '', owner: par ? par.owner : '', family: '' });
            wizSave(); drawWizard();
        }
        function wizNode(id, k, v) {
            const w = W(), n = w.nodes.find(x => x.id === id); if (!n) return;
            n[k] = k === 'name' ? clean(v) : k === 'desc' ? descClean(v).slice(0, DESC_MAX) : v;
            if (k === 'desc') { wizSave(); return; }
            if (k === 'name' || k === 'type') { // el ID sigue al nombre mientras no haya tareas ni hitos
                if (!(w.tasks[id] || []).length && !(w.ms[id] || []).length && !w.nodes.some(x => x.parent === id)) { n.id = '__'; n.id = wizNodeId(n.type, n.name); }
            }
            if (k === 'parent') { const par = w.nodes.find(x => x.id === v), ok = typesFor(par ? { type: par.type } : null); if (!ok.includes(n.type)) n.type = ok[0]; }
            wizSave(); drawWizard();
        }
        function wizDelNode(id) {
            const w = W();
            if (w.nodes.some(x => x.parent === id)) { toast('Ese nodo tiene subniveles: elimínalos primero.'); return; }
            w.nodes = w.nodes.filter(x => x.id !== id); delete w.tasks[id]; delete w.ms[id];
            wizSave(); drawWizard();
        }
        function wizList(kind, nid, add) {
            const w = W(), L = (w[kind][nid] = w[kind][nid] || []);
            if (add) L.push(kind === 'tasks' ? { text: '', s: '', e: '', o: (w.nodes.find(x => x.id === nid) || {}).owner || '', b: 0, pr: 0 } : { title: '', date: '' });
            wizSave(); drawWizard();
        }
        function wizItem(kind, nid, i, k, v) { const it = W()[kind][nid][i]; it[k] = v; if (kind === 'tasks' && it.s && it.e && it.e < it.s) { it[k === 's' ? 'e' : 's'] = v; } wizSave(); if (k === 's' || k === 'e') drawWizard(); }
        function wizDelItem(kind, nid, i) { W()[kind][nid].splice(i, 1); wizSave(); drawWizard(); }

        function drawWizard() {
            const w = W(), body = document.getElementById('wiz-body'), foot = document.getElementById('wiz-foot'), steps = document.getElementById('wiz-steps');
            if (!w) {
                steps.innerHTML = '';
                body.innerHTML = `<div class="max-w-2xl mx-auto space-y-4"><p class="text-sm text-slate-300">Elige cómo quieres introducir los datos. Puedes cerrar el asistente en cualquier momento: el borrador se guarda y lo retomas después.</p>
                    <button onclick="openWizard('create')" class="w-full text-left bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg p-4"><div class="font-bold text-cyan-400">✚ Crear desde cero</div><div class="text-xs text-slate-400 mt-1">Paso a paso: dashboard, equipo y organización, árbol PBS, tareas, hitos y revisión con validación de datos.</div></button>
                    <button onclick="openWizard('import')" class="w-full text-left bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-lg p-4"><div class="font-bold text-cyan-400">⇪ Importar un CSV guiado</div><div class="text-xs text-slate-400 mt-1">Pega o abre un CSV, revisa todos los errores con su número de línea y la vista previa del árbol antes de importarlo.</div></button></div>`;
                foot.innerHTML = `<span class="flex-1"></span><button onclick="closeWizard()" class="${WB} border-slate-600 text-slate-300">Cerrar</button>`;
                return;
            }
            const names = w.mode === 'create' ? WIZ_STEPS : WIZ_IMPORT, last = names.length - 1;
            steps.innerHTML = names.slice(1).map((s, i) => `<button onclick="wizGo(${i + 1})" class="px-2 py-1 rounded border ${w.step === i + 1 ? 'bg-cyan-600 text-white border-cyan-400' : i + 1 < w.step ? 'border-cyan-700 text-cyan-300' : 'border-slate-700 text-slate-500'}">${i + 1}. ${s}</button>`).join('');
            let h = '';
            const target = `<div class="flex flex-wrap gap-4 text-xs text-slate-300 mt-3"><label class="flex items-center gap-2"><input type="radio" name="wiz-t" ${w.target === 'new' ? 'checked' : ''} onchange="wizSet('target','new')"> Crear un dashboard nuevo</label><label class="flex items-center gap-2"><input type="radio" name="wiz-t" ${w.target === 'replace' ? 'checked' : ''} onchange="wizSet('target','replace')"> Sustituir los datos del dashboard actual («${esc(cur().title)}»)</label></div>`;
            if (w.mode === 'import') {
                if (w.step === 1) h = `<p class="text-xs text-slate-400 mb-2">Pega el CSV (separado por <b>;</b>, también se aceptan coma o tabulador) o ábrelo desde un archivo. Las tareas van en filas con <span class="text-cyan-400">Type = Task</span> y su nodo en Parent_ID.</p>
                    <textarea id="wiz-csv" rows="16" onchange="wizSet('csv',this.value)" class="${WI} w-full font-mono">${esc(w.csv)}</textarea>
                    <div class="flex gap-4 mt-2 text-xs"><label class="text-cyan-400 underline cursor-pointer">Abrir archivo CSV<input type="file" accept=".csv,.txt" class="hidden" onchange="readFileInto(this,'wiz-csv');setTimeout(()=>wizSet('csv',document.getElementById('wiz-csv').value),300)"></label><button onclick="document.getElementById('wiz-csv').value=SAMPLE_CSV;wizSet('csv',SAMPLE_CSV)" class="text-cyan-400 underline">Usar el ejemplo</button></div>
                    <label class="block text-xs text-slate-400 mt-4">Título (si se crea un dashboard nuevo)<br><input value="${esc(w.title)}" onchange="wizSet('title',this.value)" class="${WI} w-80 mt-1"></label>${target}`;
                else { const r = clean(w.csv) ? reviewHTML(w.csv, w.target === 'new' ? [] : team) : { ok: false, html: '<div class="text-xs text-slate-400">Primero pega o abre un CSV.</div>' }; h = r.html + (r.ok ? target : ''); w._ok = r.ok; }
            } else {
                if (w.step === 1) h = `<label class="block text-xs text-slate-400">Título del dashboard<br><input value="${esc(w.title)}" onchange="wizSet('title',this.value)" placeholder="p. ej. Programas I+D Aeroespacial" class="${WI} w-full max-w-lg mt-1 text-sm"></label>${target}`;
                else if (w.step === 2) {
                    const ta = (k, label, ph, extra = '') => `<label class="block text-xs text-slate-400">${label}<textarea rows="6" onchange="wizSet('${k}',this.value)" placeholder="${ph}" class="${WI} w-full font-mono mt-1">${esc(w[k])}</textarea>${extra}</label>`;
                    h = `<div class="grid md:grid-cols-2 gap-4">${ta('team', 'Equipo · una persona por línea: <b>Nombre;Rol</b>', 'Ana García;Ing. Sistemas')}${ta('families', 'Familias de producto · una por línea', 'Plataformas autónomas')}${ta('providers', 'Proveedores (opcional) · <b>Nombre;Área;Contacto</b>', 'Aero SL;Estructuras;ventas@aero.es')}${ta('calendar', 'Calendario laboral (opcional) · <b>Fecha;Nombre;Tipo</b> (Holiday / Workday)', '2027-01-06;Reyes;Holiday', `<button type="button" onclick="wizSet('calendar',CAL_SAMPLE);drawWizard()" class="text-cyan-400 underline mt-1">Usar festivos de ejemplo</button>`)}</div>
                        <p class="text-[11px] text-slate-500 mt-3">De lunes a viernes son laborables salvo los días indicados en el calendario.</p>`;
                }
                else if (w.step === 3) h = `<p class="text-xs text-slate-400 mb-2">Construye el árbol: productos, sistemas, subsistemas y componentes. El ID se genera solo a partir del tipo y el nombre.</p><datalist id="wiz-fams">${w.families.split(/\r?\n/).map(clean).filter(Boolean).map(f => `<option value="${esc(f)}">`).join('')}</datalist>
                    ${wizOrdered().map(([n, d]) => wizRowNode(n, d)).join('') || '<div class="text-xs text-slate-500 py-2">Todavía no hay nodos.</div>'}<button onclick="wizAddNode('')" class="${WB} border-cyan-700 text-cyan-300 mt-3">+ Añadir producto</button>`;
                else if (w.step === 4 || w.step === 5) {
                    const kind = w.step === 4 ? 'tasks' : 'ms';
                    h = `<p class="text-xs text-slate-400 mb-2">${kind === 'tasks' ? 'Añade las tareas de cada nodo (normalmente en los niveles inferiores). Con fechas de inicio y fin, el peso se calcula por duración y las fechas del nodo salen de sus tareas.' : 'Añade los hitos de cada nodo (opcional).'}</p>`
                        + wizOrdered().map(([n, d]) => `<div class="border border-slate-800 rounded p-3 mb-2" style="margin-left:${d * 16}px"><div class="flex items-center gap-2"><span class="text-[10px] text-slate-500">${esc(n.type)}</span><span class="text-sm font-bold text-slate-200 flex-1">${esc(n.name || n.id)}</span><button onclick="wizList('${kind}','${n.id}',true)" class="text-cyan-400 text-xs hover:underline">+ ${kind === 'tasks' ? 'tarea' : 'hito'}</button></div>`
                            + (w[kind][n.id] || []).map((t, i) => kind === 'tasks'
                                ? `<div class="flex flex-wrap gap-2 items-center mt-2"><input value="${esc(t.text)}" placeholder="Tarea" onchange="wizItem('tasks','${n.id}',${i},'text',this.value)" class="${WI} flex-1 min-w-[160px]"><input type="date" value="${esc(t.s)}" title="Inicio" onchange="wizItem('tasks','${n.id}',${i},'s',this.value)" class="${WI}"><input type="date" value="${esc(t.e)}" title="Fin" onchange="wizItem('tasks','${n.id}',${i},'e',this.value)" class="${WI}"><select title="Responsable" onchange="wizItem('tasks','${n.id}',${i},'o',this.value)" class="${WI} w-36">${wizTeamOpts(t.o)}</select><input type="number" min="0" step="500" value="${+t.b || 0}" title="Presupuesto (€)" onchange="wizItem('tasks','${n.id}',${i},'b',this.value)" class="${WI} w-24"><select title="Avance" onchange="wizItem('tasks','${n.id}',${i},'pr',this.value)" class="${WI}">${[0, 25, 50, 75, 100].map(v => `<option value="${v}" ${+t.pr === v ? 'selected' : ''}>${v}%</option>`).join('')}</select><button onclick="wizDelItem('tasks','${n.id}',${i})" class="text-slate-500 hover:text-red-400 text-xs">✕</button></div>`
                                : `<div class="flex flex-wrap gap-2 items-center mt-2"><input value="${esc(t.title)}" placeholder="Hito" onchange="wizItem('ms','${n.id}',${i},'title',this.value)" class="${WI} flex-1 min-w-[160px]"><input type="date" value="${esc(t.date)}" onchange="wizItem('ms','${n.id}',${i},'date',this.value)" class="${WI}"><button onclick="wizDelItem('ms','${n.id}',${i})" class="text-slate-500 hover:text-red-400 text-xs">✕</button></div>`).join('') + '</div>').join('');
                }
                else if (w.step === 6) { const r = reviewHTML(wizCsv(), wizTeam()); h = r.html; w._ok = r.ok; }
            }
            body.innerHTML = h;
            const isLast = w.step === last;
            foot.innerHTML = `<button onclick="wizDiscard()" class="${WB} border-slate-700 text-slate-400">Descartar borrador</button><span class="flex-1 text-[11px] text-slate-500">Borrador guardado automáticamente</span>
                ${w.step > 1 ? `<button onclick="wizGo(${w.step - 1})" class="${WB} border-slate-600 text-slate-300">← Anterior</button>` : ''}
                ${isLast ? `<button onclick="wizApply()" ${w._ok ? '' : 'disabled'} class="${WB} ${w._ok ? 'bg-cyan-600 text-white border-cyan-400' : 'border-slate-700 text-slate-600 cursor-not-allowed'}">${w.mode === 'create' ? '✔ Crear' : '⇪ Importar'}</button>` : `<button onclick="wizGo(${w.step + 1})" class="${WB} bg-cyan-600 text-white border-cyan-400">Siguiente →</button>`}`;
        }
