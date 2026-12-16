        const cur = () => DB.list.find(d => d.id === DB.current) || DB.list[0];
        const dbSave = () => { DB.savedAt = Date.now(); DB.schema = 1; storeSet(DB_KEY, JSON.stringify(DB)); refreshValBadge(); vxChanged(); };
        const saveCsv = v => { cur().csv = v; dbSave(); };
        { const av = document.getElementById('app-ver'); if (av) av.textContent = 'v' + APP_VERSION; }
        const mkDash = o => ({ id: newId(), title: o.title || 'Nuevo dashboard', families: o.families || [], team: o.team || [], csv: o.csv || '' });
        function initDB() {
            try { const raw = JSON.parse(storeGet(DB_KEY) || 'null'); if (raw && raw.list && raw.list.length) DB = raw; } catch (e) {}
            if (!DB.list.length) {
                const legacy = storeGet('pbs_csv_data');
                if (legacy) {
                    let t = [];
                    try { t = JSON.parse(storeGet('pbs_team') || '[]') || []; } catch (e) {}
                    DB.list.push(mkDash({ title: 'INGENIERIA DE SOLUCIONES - MISILES', csv: legacy, team: t }));
                } else {
                    DB.list.push(mkDash({ title: 'INGENIERIA DE SOLUCIONES - MISILES', csv: SAMPLE_CSV, team: DEMO_TEAM.map(m => ({ ...m })), families: DEMO_FAMILIES.slice() }));
                }
                DB.current = DB.list[0].id;
                dbSave();
            }
            if (!DB.list.some(d => d.id === DB.current)) DB.current = DB.list[0].id;
        }
        function setTitle() {
            document.getElementById('app-title').textContent = cur().title + ' ▾';
            document.title = cur().title;
        }
        function loadDash(id) {
            DB.current = id;
            const d = cur();
            team = d.team;
            repararRenombres(d);
            planMode = hireMode = subMode = repMode = false; ganttOf = null; currentRoot = null; selectedId = null; collapsed.clear();
            document.getElementById('csv-input').value = d.csv || '';
            setTitle();
            if (d.csv) {
                if (!processData(false)) quarantine(d);
                ensureTeam();
            } else { globalNodes = {}; treeRoots = []; refreshTree(); applyView(); }
            if (!d.families.length) d.families = [...new Set(Object.values(globalNodes).map(n => n.family).filter(Boolean))];
            dbSave();
            migratePlans();
            autoPlan();
            refreshTree();
        }
        // Datos guardados que no se pueden cargar: se apartan (nunca se borran) y se vuelve a la última versión válida
        function quarantine(d) {
            d.rejected = { csv: d.csv, err: lastCsvErr || 'datos no válidos', at: new Date().toISOString() };
            d.csv = d.lastGood || '';
            const box = document.getElementById('csv-input'); box.value = d.csv;
            globalNodes = {}; treeRoots = [];
            if (d.csv && !processData(false)) { d.csv = ''; box.value = ''; globalNodes = {}; treeRoots = []; }
            dbSave();
            if (!d.csv) { try { refreshTree(); applyView(); } catch (e) { } }
            rescueBar(d);
        }
        function rescueBar(d) {
            let b = document.getElementById('rescue-bar');
            if (b) b.remove();
            if (!d || !d.rejected) return;
            b = document.createElement('div'); b.id = 'rescue-bar';
            b.className = 'fixed top-0 inset-x-0 z-[90] bg-red-950 border-b border-red-700 text-red-100 text-xs px-4 py-2 flex flex-wrap items-center gap-3';
            b.innerHTML = `<span class="flex-1 min-w-[200px]">⚠ Los datos guardados no se podían cargar (${esc(d.rejected.err)}). Se han apartado y ${d.csv ? 'se ha restaurado la última versión válida' : 'el dashboard está vacío'}.</span>
                <button onclick="showRejected()" class="underline font-bold">Ver datos apartados</button><button onclick="openConfig('data')" class="underline font-bold">Copias automáticas</button><button onclick="dropRejected()" class="underline">Descartarlos</button><button onclick="this.parentNode.remove()" class="font-bold">✕</button>`;
            document.body.appendChild(b);
        }
        function showRejected() { const d = cur(); if (d && d.rejected) showText('Datos apartados · ' + d.rejected.err, d.rejected.csv, 'datos-apartados-' + today() + '.csv'); }
        function dropRejected() { const d = cur(); if (d) { delete d.rejected; dbSave(); } const b = document.getElementById('rescue-bar'); if (b) b.remove(); }
        // Pantalla de rescate si el arranque falla por cualquier otra causa
        function rescueScreen(err) {
            const o = document.createElement('div'); o.id = 'rescue-screen';
            o.className = 'fixed inset-0 z-[100] bg-slate-950 text-slate-200 flex items-center justify-center p-6';
            o.innerHTML = `<div class="max-w-xl w-full bg-slate-900 border border-red-700 rounded-lg p-6 space-y-3 text-sm"><div class="text-red-400 font-bold">No se ha podido arrancar con los datos guardados</div><div class="text-xs text-slate-400">${esc((err && err.message) || String(err))}</div>
                <div class="text-xs text-slate-400">Tus datos no se han borrado. Elige cómo continuar:</div>
                <div class="flex flex-wrap gap-2"><button onclick="rescueLastGood()" class="${ADD_BTN}">VOLVER A LA ÚLTIMA VERSIÓN VÁLIDA</button><button onclick="rescueText()" class="${ADD_BTN}">VER MIS DATOS (TEXTO)</button><button onclick="rescueSample()" class="bg-red-700 hover:bg-red-600 text-white text-xs font-bold px-4 py-2 rounded">EMPEZAR CON DATOS DE EJEMPLO</button></div><textarea id="rescue-txt" class="hidden w-full h-40 bg-slate-950 border border-slate-700 p-2 text-xs font-mono"></textarea></div>`;
            document.body.appendChild(o);
        }
        function rescueText() { const t = document.getElementById('rescue-txt'); t.classList.remove('hidden'); t.value = JSON.stringify(DB); t.select(); }
        async function rescueLastGood() { try { DB.list.forEach(d => { if (d.lastGood) { d.rejected = { csv: d.csv, err: 'arranque fallido', at: new Date().toISOString() }; d.csv = d.lastGood; } }); dbSave(); if (Store.flush) await Store.flush(); } catch (e) { } location.reload(); }
        function rescueSample() { try { const bad = JSON.stringify(DB); storeSet('pbs_db_rescued', bad); storeDel(DB_KEY); } catch (e) { } setTimeout(() => location.reload(), 600); }
        function openConfig(t = 'base') { toggleModal(true); showTab(t); }
        function openDashSwitcher() {
            document.getElementById('dash-switch-body').innerHTML = DB.list.map(d => `<button onclick="openDash('${esc(d.id)}')" class="w-full text-left p-3 rounded border ${d.id === DB.current ? 'bg-cyan-700/40 border-cyan-500' : 'bg-slate-900 border-slate-700 hover:bg-slate-700'}"><span class="font-bold text-white text-sm">${esc(d.title)}</span>${d.id === DB.current ? ' <span class="text-[10px] text-cyan-400">(actual)</span>' : ''}</button>`).join('');
            document.getElementById('dash-modal').classList.remove('hidden');
        }
        function closeDashSwitcher() { document.getElementById('dash-modal').classList.add('hidden'); }
        function openDash(id) { closeDashSwitcher(); toggleModal(false); loadDash(id); }
        function renderDashList() {
            document.getElementById('dash-list').innerHTML = DB.list.map(d => `
                <div class="flex items-center gap-2 bg-slate-900 border ${d.id === DB.current ? 'border-cyan-500' : 'border-slate-700'} rounded p-2 text-xs">
                    <span class="flex-1 min-w-0 truncate text-white font-bold">${esc(d.title)}</span>
                    <span class="text-slate-500">${d.id === DB.current ? 'actual' : ''}</span>
                    ${d.id === DB.current ? '' : `<button onclick="openDash('${esc(d.id)}')" class="text-cyan-400 hover:text-cyan-300 font-bold">ABRIR</button>`}
                    ${DB.list.length > 1 ? `<button onclick="delDash('${esc(d.id)}')" class="text-slate-500 hover:text-red-400" title="Eliminar">✕</button>` : ''}
                </div>`).join('');
        }
        function delDash(id) {
            const d = DB.list.find(x => x.id === id);
            if (!d || DB.list.length < 2) return;
            uiConfirm(`¿Eliminar el dashboard «${d.title}» y todos sus datos?`, () => {
                DB.list = DB.list.filter(x => x.id !== id);
                if (DB.current === id) loadDash(DB.list[0].id); else dbSave();
                renderDashList();
            });
        }
        function toggleNewDash(show) { document.getElementById('newdash-form').classList.toggle('hidden', !show); }
        function createDash() {
            const title = clean(document.getElementById('nd-title').value);
            if (!title) return;
            const sample = document.getElementById('nd-sample').checked;
            let families = document.getElementById('nd-fams').value.split(/\r?\n/).map(clean).filter(Boolean);
            let t = parseTeamCsv(document.getElementById('nd-team').value);
            if (sample) { if (!t.length) t = DEMO_TEAM.map(m => ({ ...m })); if (!families.length) families = DEMO_FAMILIES.slice(); }
            const d = mkDash({ title, families, team: t, csv: sample ? SAMPLE_CSV : '' });
            DB.list.push(d);
            ['nd-title', 'nd-fams', 'nd-team'].forEach(k => { document.getElementById(k).value = ''; });
            document.getElementById('nd-sample').checked = false;
            toggleNewDash(false);
            loadDash(d.id);
            showTab('base');
        }

        // ---------- Cabecera del dashboard: título y cabeceras de producto ----------
        function renderFrame() {
            const d = cur();
            document.getElementById('fr-title').value = d.title;
            document.getElementById('fr-fams').innerHTML = d.families.map((f, i) => {
                const n = Object.values(globalNodes).filter(x => x.family === f).length;
                return `<div class="flex items-center gap-2"><input value="${esc(f)}" onchange="renameFam(${i},this.value)" class="${INP} flex-1"><span class="text-[10px] text-slate-500 w-16 text-right">${n} nodo(s)</span>
                    <button onclick="moveFam(${i},-1)" class="text-slate-400 hover:text-white">↑</button><button onclick="moveFam(${i},1)" class="text-slate-400 hover:text-white">↓</button><button onclick="delFam(${i})" class="text-slate-500 hover:text-red-400" title="Quitar">✕</button></div>`;
            }).join('') || '<div class="text-slate-500 text-xs italic">Sin cabeceras definidas.</div>';
        }
        function setTitleCfg(v) { const t = clean(v); if (!t) return renderFrame(); cur().title = t; dbSave(); setTitle(); }
        function addFam() {
            const el = document.getElementById('fr-new'), v = clean(el.value), f = cur().families;
            if (!v || f.includes(v)) return;
            f.push(v); el.value = ''; dbSave(); renderFrame(); refreshTree();
        }
        function renameFam(i, v) {
            const nv = clean(v), f = cur().families, old = f[i];
            if (!nv || f.includes(nv)) return renderFrame();
            f[i] = nv;
            Object.values(globalNodes).forEach(n => { if (n.family === old) n.family = nv; });
            persist(); dbSave(); renderFrame(); refreshTree();
        }
        function moveFam(i, dir) {
            const f = cur().families, j = i + dir;
            if (j < 0 || j >= f.length) return;
            [f[i], f[j]] = [f[j], f[i]];
            dbSave(); renderFrame(); refreshTree();
        }
        function delFam(i) {
            const f = cur().families, old = f[i];
            const used = Object.values(globalNodes).filter(n => n.family === old);
            const go = () => { used.forEach(n => { n.family = ''; }); f.splice(i, 1); persist(); dbSave(); renderFrame(); refreshTree(); };
            if (used.length) uiConfirm(`${used.length} nodo(s) usan «${old}»; quedarán sin familia. ¿Continuar?`, go); else go();
        }
        function familySelect(n) {
            const f = cur().families, all = n.family && !f.includes(n.family) ? [...f, n.family] : f;
            return `<select onchange="setField('${esc(n.id)}','family',this.value)" class="${INP}"><option value="">sin familia</option>${all.map(x => `<option value="${esc(x)}" ${x === n.family ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
        }

        // ---------- Equipo: importar CSV ----------
        function parseTeamCsv(txt) {
            const out = [];
            csvRows(txt).forEach((r, i) => {
                const c = r.cells, name = clean(c[0] || '');
                if (!name || (i === 0 && /^(name|nombre)$/i.test(name))) return;
                if (!out.some(m => m.name === name)) out.push({ name, role: clean(c.slice(1).join(' ')) });
            });
            return out;
        }
        const teamCsvText = () => 'Name;Role\n' + team.map(m => cellOut(m.name) + ';' + cellOut(m.role)).join('\n');
        function applyTeamCsv(mode) {
            const inc = parseTeamCsv(document.getElementById('team-csv').value);
            if (!inc.length) return;
            const done = () => { teamSave(); persist(); renderTeam(); redraw(); };
            if (mode === 'add') {
                inc.forEach(m => { const ex = team.find(x => x.name === m.name); if (ex) ex.role = m.role || ex.role; else team.push(m); });
                return done();
            }
            const keep = new Set(inc.map(m => m.name)), nodes = Object.values(globalNodes), had = new Set(team.map(m => m.name));
            // misma posición, nombre nuevo → se trata como cambio de nombre (se conservan sus asignaciones)
            const ren = team.map((m, i) => [m.name, inc[i] && inc[i].name]).filter(([a, b]) => b && !keep.has(a) && !had.has(b));
            if (ren.length) return uiConfirm(`Cambios de nombre detectados: ${ren.map(([a, b]) => `«${a}» → «${b}»`).join(', ')}. Se actualizarán sus asignaciones. ¿Continuar?`, () => {
                ren.forEach(([a, b]) => renameRefs(a, b));
                const ren2 = new Set(ren.map(([a]) => a)), removed2 = team.map(m => m.name).filter(x => !keep.has(x) && !ren2.has(x));
                removed2.forEach(nm => quitarDePlan(nm, nodes)); removed2.forEach(nm => nodes.forEach(n => { if (n.owner === nm) n.owner = ''; n.team = n.team.filter(x => x !== nm); n.tasks.forEach(t => { if (t.o === nm) t.o = ''; }); }));
                team = inc; done(); dbSave();
            });
            const removed = team.map(m => m.name).filter(x => !keep.has(x));
            const aff = removed.reduce((s, nm) => s + affectedBy(nm, nodes).length, 0);
            const go = () => {
                removed.forEach(nm => quitarDePlan(nm, nodes)); removed.forEach(nm => nodes.forEach(n => { if (n.owner === nm) n.owner = ''; n.team = n.team.filter(x => x !== nm); n.tasks.forEach(t => { if (t.o === nm) t.o = ''; }); }));
                team = inc;
                done();
            };
            if (aff) uiConfirm(`${removed.length} persona(s) que se quitan tienen ${aff} asignación(es); quedarán sin responsable. ¿Continuar?`, go); else go();
        }
        // Texto de un archivo: UTF-8 y, si no lo es (CSV guardado por Excel en Windows), Windows-1252
        function decodeText(buf) {
            try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
            catch (e) { return new TextDecoder('windows-1252').decode(buf); }
        }
        function readFileInto(inp, targetId) {
            const f = inp.files && inp.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => { document.getElementById(targetId).value = decodeText(r.result); };
            r.readAsArrayBuffer(f);
            inp.value = '';
        }
        function showTab(t) {
            ['base', 'team', 'prov', 'data', 'frame', 'dash'].forEach(k => {
                document.getElementById('panel-' + k).classList.toggle('hidden', k !== t);
                document.getElementById('tab-' + k).className = TAB + (k === 'prov' ? ' vx-hide' : '') + (k === t ? ' bg-cyan-600 text-white border-cyan-400' : ' bg-slate-800 text-slate-300 border-slate-600');   // en Vértice, los proveedores son del proyecto (motor): sin pestaña
            });
            if (t === 'base') { const b = puedeBloque(null); ['base-ejemplo', 'base-vaciar'].forEach(id => document.getElementById(id)?.classList.toggle('hidden', !b)); document.getElementById('base-bloque')?.classList.toggle('hidden', b); }
            if (t === 'team') renderTeam();
            if (t === 'prov') renderProv();
            if (t === 'data') renderData();
            if (t === 'frame') renderFrame();
            if (t === 'dash') renderDashList();
        }

        // ---------- Crear nodos desde la interfaz ----------
        const NODE_TYPES = ['Portfolio', 'Category', 'Product', 'System', 'Subsystem', 'Component'];
        const NEXT_TYPE = { portfolio: 'Category', category: 'Product', product: 'System', system: 'Subsystem', subsystem: 'Component', component: 'Component' };
        const TYPE_PREFIX = { Portfolio: 'PORT', Category: 'CAT', Product: 'PROD', System: 'SYS', Subsystem: 'SUB', Component: 'COMP' };
        const ADD_BTN = 'bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold px-4 py-2 rounded';
        let newNodeCtx = { parentId: '' };
        function uniqueId(type, name) {
            const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 14).replace(/-+$/, '') || 'NUEVO';
            const base = (TYPE_PREFIX[type] || 'NODO') + '-' + slug;
            let id = base, k = 2;
            while (globalNodes[id]) id = base + '-' + k++;
            return id;
        }
        // Cambios de código (cur().renombres, en orden) → { códigoViejo: códigoActual }, siguiendo las cadenas (A → B → C). Un
        // código que vuelve a estar en uso (ida y vuelta C1 → X → C1) deja de ser viejo.
        function aliasNodos(lista) {
            const al = {}; (lista || []).forEach(r => { if (r && r.de && r.a) { al[r.de] = r.a; delete al[r.a]; } });
            const fin = c => { const visto = new Set(); while (al[c] && !visto.has(c)) { visto.add(c); c = al[c]; } return c; };
            const out = {}; Object.keys(al).forEach(k => { const f = fin(k); if (f !== k) out[k] = f; });
            return out;
        }
        // Lo publicado por otros con un código viejo (cambios hechos antes de recibir el cambio de código): la fila del nodo
        // con el código viejo, si ya existe la del nuevo, sobra; sus tareas, hijos y actividades pasan al nodo con el código nuevo.
        function repararRenombres(d) {
            const al = aliasNodos(d.renombres || []); if (!Object.keys(al).length || !d.csv) return false;
            const lineas = String(d.csv).split('\n'), filas = csvRows(d.csv), nodo = c => !/^task$/i.test(c[2] || ''), ids = new Set(filas.slice(1).filter(f => nodo(f.cells)).map(f => f.cells[0]));
            let cambio = false; const fuera = [];
            filas.slice(1).forEach(f => { const c = f.cells;
                if (nodo(c) && al[c[0]]) { if (ids.has(al[c[0]])) { fuera.push(f); cambio = true; return; } c[0] = al[c[0]]; cambio = true; }
                if (al[c[1]]) { c[1] = al[c[1]]; cambio = true; } });
            if (cambio) d.csv = [lineas[0], ...filas.slice(1).filter(f => !fuera.includes(f)).map(f => f.cells.map(cellOut).join(SEP))].join('\n');
            const np = d.nodePlans || {};
            Object.keys(al).forEach(k => { if (!np[k]) return; const dst = np[al[k]] = np[al[k]] || [], ya = new Set(dst.map(i => i.id));
                np[k].forEach(i => { if (!ya.has(i.id)) { i.nodeId = al[k]; dst.push(i); } }); delete np[k]; cambio = true; });
            ['seeded', 'subc'].forEach(x => { const o = d[x]; if (o) Object.keys(al).forEach(k => { if (k in o) { if (!(al[k] in o)) o[al[k]] = o[k]; delete o[k]; cambio = true; } }); });
            return cambio;
        }
        // El código de un nodo: mayúsculas, números y guiones (2 a 40), sin coincidir con otro nodo ni con una tarea o actividad.
        // Devuelve '' si vale o el motivo. propio: el código actual del nodo (no cuenta como repetido).
        function codigoNodoError(codigo, propio = '') {
            const c = String(codigo || '');
            if (!/^[A-Z0-9][A-Z0-9-]{1,39}$/.test(c)) return 'El código solo admite mayúsculas, números y guiones (de 2 a 40).';
            if (c === propio) return '';
            const al = aliasNodos(cur().renombres || []);
            if (al[c] && al[c] !== propio) return `El código «${c}» era de otro nodo (ahora «${al[c]}»): elige otro para no confundir sus trazas.`;
            const usados = new Set(Object.keys(globalNodes));
            Object.values(globalNodes).forEach(n => (n.tasks || []).forEach(t => t.id && usados.add(t.id)));
            planItems().forEach(i => usados.add(i.id));
            return usados.has(c) ? `Ya hay un nodo, tarea o actividad con el código «${c}».` : '';
        }
        const nnCodigo = el => { const p = el.selectionStart; el.value = el.value.toUpperCase(); try { el.setSelectionRange(p, p); } catch (e) { } el.dataset.tocado = 1; };
        // parentId vacío = añadir producto; con parentId = añadir subnivel de ese nodo.
        // Los campos siguen el orden y los nombres de las columnas del CSV (se muestran junto a cada etiqueta).
        const NN_SEL = 'w-full bg-slate-950 border border-slate-700 text-slate-200 rounded px-2 py-2 text-sm focus:outline-none focus:border-cyan-500';
        const nnLab = (txt, col, inner, extra = '') => `<label class="text-xs text-slate-400 flex flex-col gap-1 ${extra}"><span>${txt} <span class="font-mono text-[10px] text-slate-500">${col}</span></span>${inner}</label>`;
        function openNewNode(parentId) {
            const par = globalNodes[parentId] || null, isProd = !par;
            const type = isProd ? 'Product' : (NEXT_TYPE[(par.type || '').toLowerCase()] || 'System');
            newNodeCtx = { parentId: par ? par.id : '' }; nnPending = null;
            const nodes = Object.values(globalNodes), f = cur().families, S = NN_SEL;
            const defParent = isProd ? ((nodes.find(x => /^categor/i.test(x.type)) || treeRoots[0] || {}).id || '') : '';
            document.getElementById('nn-title').textContent = isProd ? 'Añadir producto' : `Añadir subnivel de «${par.name}»`;
            document.getElementById('nn-body').innerHTML = `
                <div class="flex items-center justify-between text-[11px] text-slate-500"><label class="flex items-center gap-2"><span class="font-mono">ID</span><input id="nn-id" oninput="nnCodigo(this)" maxlength="40" spellcheck="false" class="font-mono text-slate-200 bg-slate-950 border border-slate-700 rounded px-2 py-1 w-48 focus:outline-none focus:border-cyan-500"></label><span>Se propone a partir del tipo y el nombre; puedes cambiarlo</span></div>
                <div class="grid grid-cols-3 gap-2">
                    ${isProd ? `<input type="hidden" id="nn-type" value="Product">${nnLab('Tipo', 'Type', `<input value="Product" disabled class="${S}">`)}` : nnLab('Tipo', 'Type', `<select id="nn-type" onchange="nnPreview()" class="${S}">${typesFor(par).map(t => `<option ${t === type ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
                    ${nnLab('Nombre', 'Name', `<input id="nn-name" oninput="nnPreview()" class="${S}" onkeydown="if(event.key==='Enter')createNode()">`, 'col-span-2')}
                </div>
                ${nnLab('Descripción breve' + (isProd ? ' (recomendada)' : ''), 'Description', `<textarea id="nn-desc" maxlength="${DESC_MAX}" rows="2" oninput="descCounter(this,'nn-dc')" class="${S} resize-y"></textarea><span id="nn-dc" class="text-[10px] text-slate-500 text-right">0 / ${DESC_MAX}</span>`)}
                ${isProd ? `<div class="grid grid-cols-2 gap-2">${nnLab('Depende de', 'Parent_ID', `<select id="nn-parent" class="${S}"><option value="">— sin padre (raíz) —</option>${nodes.map(x => `<option value="${esc(x.id)}" ${x.id === defParent ? 'selected' : ''}>${esc(x.type)} · ${esc(x.name)}</option>`).join('')}</select>`)}
                    ${nnLab('Familia', 'Family', `<select id="nn-family" class="${S}"><option value="">sin familia</option>${f.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select>`)}</div>`
                    : `<div class="text-[11px] text-slate-500">Depende de <span class="font-mono">Parent_ID</span>: <b class="text-slate-300">${esc(par.name)}</b> <span class="font-mono">(${esc(par.id)})</span></div>`}
                <div class="grid grid-cols-3 gap-2">
                    ${nnLab('Responsable', 'Owner', ownerSelect('', 'nnOwner()', S).replace('<select ', '<select id="nn-owner" '), 'col-span-2')}
                    ${nnLab('Estado', 'Status', `<select id="nn-status" class="${S}">${['On Track', 'Delayed', 'At Risk'].map(s => `<option>${s}</option>`).join('')}</select>`)}
                </div>
                <div class="text-xs text-slate-400">Equipo <span class="font-mono text-[10px] text-slate-500">Team</span><div id="nn-team" class="flex flex-wrap gap-1 mt-1">${team.map((m, i) => `<button type="button" data-n="${esc(m.name)}" onclick="this.classList.toggle('nn-on');nnTeamPaint()" class="nn-chip px-2 py-0.5 rounded border text-[11px] bg-slate-800 border-slate-700 text-slate-400">${esc(m.name)}</button>`).join('') || '<span class="text-slate-500">Sin equipo definido</span>'}</div></div>
                <div class="grid grid-cols-3 gap-2">
                    ${nnLab('TRL', 'TRL', `<select id="nn-trl" class="${S}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(t => `<option>${t}</option>`).join('')}</select>`)}
                    ${nnLab('Inicio', 'Start', `<input id="nn-start" type="date" onchange="nnDates()" class="${S}">`)}
                    ${nnLab('Fecha límite', 'Due', `<input id="nn-due" type="date" onchange="nnDates()" class="${S}">`)}
                </div>
                <div class="text-[11px] text-slate-500"><span class="font-mono">Progress</span> se calcula a partir de las tareas.</div>
                <div class="border-t border-slate-700 pt-2 text-xs font-bold text-slate-300">Tarea inicial <span class="font-mono text-[10px] font-normal text-slate-500">fila Type = Task</span></div>
                ${nnLab('Tarea', 'Name', `<input id="nn-task" class="${S}" placeholder="Definición y alcance">`)}
                <div class="grid grid-cols-2 gap-2">
                    ${nnLab('Inicio', 'Start', `<input id="nn-ts" type="date" oninput="this.dataset.touched=1" class="${S}">`)}${nnLab('Fin', 'Due', `<input id="nn-te" type="date" oninput="this.dataset.touched=1" class="${S}">`)}
                    ${nnLab('Responsable', 'Owner', ownerSelect('', '', S).replace('<select ', '<select id="nn-towner" '))}
                </div>
                <div class="border-t border-slate-700 pt-2 text-xs font-bold text-slate-300">Hito <span class="font-mono text-[10px] font-normal text-slate-500">Milestones</span></div>
                <div class="grid grid-cols-2 gap-2">${nnLab('Título', 'Título', `<input id="nn-ms" class="${S}" placeholder="Hito de entrega">`)}${nnLab('Fecha', 'AAAA-MM-DD', `<input id="nn-msd" type="date" oninput="this.dataset.touched=1" class="${S}">`)}</div>
                <details class="border-t border-slate-700 pt-2"><summary class="cursor-pointer text-xs font-bold text-cyan-400">⬆ O CARGAR DESDE CSV</summary>
                    <div class="text-[11px] text-slate-500 mt-2">Mismo formato que «Importar datos», separado por <b>;</b>: <span class="text-cyan-400 break-all">ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description</span>. Las tareas van en filas con Type = Task. Las filas sin padre se cuelgan ${isProd ? 'del nodo elegido en «Depende de»' : 'de este nodo'}.</div>
                    <textarea id="nn-csv" oninput="nnPending=null;document.getElementById('nn-review').innerHTML=''" class="w-full h-28 mt-2 bg-slate-950 border border-slate-700 p-2 text-slate-300 text-xs rounded focus:outline-none focus:border-cyan-500 resize-y font-mono" spellcheck="false" placeholder="ID;Parent_ID;Type;Name;…"></textarea>
                    <div class="flex flex-wrap items-center gap-3 mt-2"><label class="text-cyan-400 hover:text-cyan-300 text-xs underline cursor-pointer">Abrir archivo CSV<input type="file" accept=".csv,.txt" class="hidden" onchange="readFileInto(this,'nn-csv')"></label>
                        <button type="button" onclick="saveFile('plantilla-producto.csv', nnTemplate())" class="text-cyan-400 hover:text-cyan-300 text-xs underline">Descargar plantilla de ${isProd ? 'producto' : 'subnivel'}</button>
                        <span class="flex-1"></span><button type="button" onclick="nnReview()" class="${ADD_BTN}">REVISAR</button><button id="nn-imp" type="button" onclick="importNodesCsv()" disabled class="${ADD_BTN} opacity-40">AÑADIR</button></div>
                    <div id="nn-review" class="mt-2"></div>
                </details>`;
            document.getElementById('node-modal').classList.remove('hidden');
            nnPreview();
            document.getElementById('nn-name').focus();
        }
        const nnVal = id => { const e = document.getElementById(id); return e ? e.value : ''; };
        function nnPreview() { const e = document.getElementById('nn-id'); if (e && !e.dataset.tocado) e.value = uniqueId(nnVal('nn-type') || 'Product', clean(nnVal('nn-name')) || 'NUEVO'); }
        function nnTeamPaint() { document.querySelectorAll('#nn-team .nn-chip').forEach(b => { const on = b.classList.contains('nn-on'); b.classList.toggle('bg-cyan-600', on); b.classList.toggle('text-white', on); b.classList.toggle('border-cyan-400', on); b.classList.toggle('bg-slate-800', !on); b.classList.toggle('text-slate-400', !on); b.classList.toggle('border-slate-700', !on); }); }
        function nnOwner() { // el responsable entra en el equipo y es el responsable por defecto de la tarea inicial
            const o = nnVal('nn-owner'), t = document.getElementById('nn-towner');
            document.querySelectorAll('#nn-team .nn-chip').forEach(b => { if (b.dataset.n === o) b.classList.add('nn-on'); }); nnTeamPaint();
            if (t && !t.value) t.value = o;
        }
        function nnDates() { // la tarea inicial y el hito toman por defecto las fechas del nodo
            const s = nnVal('nn-start'), d = nnVal('nn-due'), set = (id, v) => { const e = document.getElementById(id); if (e && !e.dataset.touched && v) e.value = v; };
            set('nn-ts', s); set('nn-te', d); set('nn-msd', d);
        }
        // Plantilla con todas las columnas: nodo + subnivel + dos tareas + hito
        function nnTemplate() {
            const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight;Description';
            const isProd = !newNodeCtx.parentId, own = (team[0] || {}).name || '';
            const t0 = isProd ? 'Product' : (NEXT_TYPE[(globalNodes[newNodeCtx.parentId].type || '').toLowerCase()] || 'System'), t1 = NEXT_TYPE[t0.toLowerCase()] || 'Component';
            return [H,
                `NUEVO-1;;${t0};Nombre del ${isProd ? 'producto' : 'nodo'};3;;On Track;0;;Hito de entrega:2027-06-30;${isProd ? (cur().families[0] || '') : ''};${own};${own};;;;;;Descripción breve (hasta ${DESC_MAX} caracteres, sin punto y coma)`,
                `NUEVO-1-1;NUEVO-1;${t1};Primer subnivel;3;;On Track;0;;;;${own};${own};;;;;;`,
                `NUEVO-1-1-T1;NUEVO-1-1;Task;Diseño;;;;0;;;;${own};;2027-01-11;2027-02-26;;;;`,
                `NUEVO-1-1-T2;NUEVO-1-1;Task;Pruebas;;;;0;;;;${own};;2027-03-01;2027-04-30;;;;`].join('\n') + '\n';
        }
        // Revisión del CSV antes de añadirlo: IDs renombrados, errores por línea, recálculos y validación
        let nnPending = null;
        // CSV pegado en «Añadir desde CSV»: con cabecera (columnas por nombre, en cualquier orden) o sin ella (orden del CSV exportado)
        function nnPrepare(txt) {
            const all = csvRows(txt), keys = PBS_COLS.map(c => c[0]);
            const head = all.length ? all[0].cells.map(headKey) : [], hdr = head[0] === 'id' && head.filter(Boolean).length > 1;
            const body = hdr ? all.slice(1) : all;
            const rows = body.map(r => keys.map((k, idx) => { const i = hdr ? head.indexOf(k) : idx; return i < 0 ? '' : String(r.cells[i] == null ? '' : r.cells[i]).trim(); }));
            const ids = new Set(rows.map(c => c[0])), map = {}, renamed = [], used = new Set(Object.keys(globalNodes));
            Object.values(globalNodes).forEach(n => n.tasks.forEach(t => t.id && used.add(t.id)));
            rows.forEach(c => { if (!c[0]) return; let nid = c[0], k = 2; while (used.has(nid)) nid = c[0] + '-' + k++; used.add(nid); map[c[0]] = nid; if (nid !== c[0]) renamed.push([c[0], nid]); });
            const defParent = newNodeCtx.parentId || nnVal('nn-parent') || '';
            const out = rows.map(c => {
                const o = c.slice(), par = o[1] || '';
                if (o[0]) o[0] = map[o[0]];
                o[1] = par && ids.has(par) ? map[par] : (par && globalNodes[par] ? par : defParent);
                if (!o[2]) o[2] = defParent ? 'System' : 'Product';
                o[12] = listIn(o[12]).join('|');
                o[18] = descClean(o[18]);
                o[19] = listIn(o[19]).map(x => { const m = x.match(/^(.+?)(:[-+]?\d+)?$/); return (map[m[1]] || m[1]) + (m[2] || ''); }).join('|');
                return o.map(cellOut).join(SEP);
            });
            return { out, renamed, lns: body.map(r => r.ln), rows, map };
        }
        function nnReview() {
            const txt = nnVal('nn-csv').trim(), box = document.getElementById('nn-review'), btn = document.getElementById('nn-imp');
            nnPending = null; btn.disabled = true; btn.classList.add('opacity-40');
            if (!txt) { box.innerHTML = '<div class="text-xs text-slate-400">Pega un CSV o abre un archivo.</div>'; return; }
            const P = nnPrepare(txt), base = document.getElementById('csv-input').value.replace(/\s+$/, ''), nBase = base.split(/\r?\n/).length;
            const full = base + '\n' + P.out.join('\n'), L = lintCsv(full);
            const own = e => e.line && e.line > nBase, lineOf = e => P.lns[e.line - nBase - 1] || e.line - nBase; // líneas referidas al CSV pegado
            const errs = L.errors.filter(e => own(e) || !e.line), warns = L.warns.filter(own);
            let h = '';
            if (P.renamed.length) h += `<div class="text-xs text-amber-300 mb-1">ID ya existentes, se renombran: ${P.renamed.map(([a, b]) => `<span class="font-mono">${esc(a)} → ${esc(b)}</span>`).join(', ')}</div>`;
            if (errs.length) h += `<div class="border border-red-700/60 bg-red-950/30 rounded p-2"><div class="text-red-300 font-bold text-xs mb-1">✖ ${errs.length} error(es)</div>${errs.map(e => `<div class="text-xs text-slate-300">${e.line ? `<span class="text-red-400 font-mono">Línea ${lineOf(e)}</span> · ` : ''}${esc(e.msg)}</div>`).join('')}</div>`;
            if (warns.length) h += `<div class="mt-1">${warns.map(e => `<div class="text-xs text-amber-300"><span class="font-mono">Línea ${lineOf(e)}</span> · ${esc(e.msg)}</div>`).join('')}</div>`;
            if (!errs.length) {
                const p = parsePbs(full, { team }), nw = new Set(Object.values(P.map)), sub = {}; nw.forEach(id => { if (p.nodes[id]) sub[id] = p.nodes[id]; });
                const V = validateData({ GN: p.nodes, team }).R.filter(x => !x.ref.node || nw.has(x.ref.node));
                h += `<div class="text-xs text-green-400 mt-1">✔ ${Object.keys(sub).length} nodo(s) y ${Object.values(sub).reduce((a, n) => a + n.tasks.length, 0)} tarea(s) listos para añadir.</div>` + (V.length ? `<div class="max-h-40 overflow-auto">${valListHTML(V, { links: false })}</div>` : '');
                nnPending = P; btn.disabled = false; btn.classList.remove('opacity-40');
            }
            box.innerHTML = h;
        }
        // Añade los nodos revisados sin tocar lo que ya existe
        function importNodesCsv() {
            if (!nnPending) { nnReview(); if (!nnPending) return; }
            const P = nnPending; nnPending = null;
            persist();
            const box = document.getElementById('csv-input');
            box.value = box.value.replace(/\s+$/, '') + '\n' + P.out.join('\n');
            closeNewNode();
            if (!processData(false)) return;
            const defParent = newNodeCtx.parentId || '';
            let a = globalNodes[defParent];
            while (a) { collapsed.delete(a.id); a = globalNodes[a.parentId]; }
            const first = Object.values(P.map).find(i => globalNodes[i] && !(globalNodes[i].parentId && P.rows.some(c => P.map[c[0]] === globalNodes[i].parentId)));
            if (!currentRoot) openProduct((prodOf(globalNodes[first]) || globalNodes[first] || {}).id || first);
            else { selectedId = first; renderDashboard(first); refreshTree(); }
            toast(Object.values(P.map).filter(i => globalNodes[i]).length + ' nodo(s) añadido(s).');
        }
        function delNode(id) {
            const n = globalNodes[id];
            if (!n) return;
            const all = allNodes(n), kids = all.length - 1;
            uiConfirm(`¿Eliminar «${n.name}»${kids ? ' y sus ' + kids + ' subnivel(es)' : ''}? Se perderán sus tareas, hitos y planificación.`, () => {
                const par = globalNodes[n.parentId], ids = new Set(all.map(x => x.id));
                ids.forEach(i => { delete globalNodes[i]; delete nodePlans()[i]; delete subData()[i]; });
                const wasRoot = !!currentRoot && ids.has(currentRoot);
                if (wasRoot || !par) { currentRoot = null; selectedId = null; } else { selectedId = par.id; }
                persist();
                processData(false);
                const live = new Set(planItems().map(i => i.id));
                planItems().forEach(i => { i.pred = (i.pred || []).filter(p => live.has(p.id)); });
                dbSave();
                if (!currentRoot) goHome(); else { refreshTree(); renderDashboard(selectedId); }
                toast('Nodo eliminado.');
            });
        }
        function closeNewNode() { document.getElementById('node-modal').classList.add('hidden'); }
        function createNode() {
            const g = nnVal, name = clean(g('nn-name'));
            if (!name) { document.getElementById('nn-name').focus(); return; }
            const type = g('nn-type') || 'Product', parentId = newNodeCtx.parentId || g('nn-parent'), id = clean(g('nn-id')).toUpperCase() || uniqueId(type, name);
            const errId = codigoNodoError(id); if (errId) { toast(errId); document.getElementById('nn-id').focus(); return; }
            if (g('nn-start') && g('nn-due') && g('nn-due') < g('nn-start')) { toast('La fecha límite no puede ser anterior a la fecha de inicio.'); return; }
            const ts = g('nn-ts'), te = g('nn-te');
            if (ts && te && te < ts) { toast('La tarea inicial no puede terminar antes de empezar.'); return; }
            const owner0 = g('nn-owner');
            const tm = [...document.querySelectorAll('#nn-team .nn-on')].map(b => b.dataset.n);
            if (owner0 && !tm.includes(owner0)) tm.unshift(owner0);
            globalNodes[id] = {
                id, parentId: parentId || null, type, name, trl: g('nn-trl') || '1', budget: '', status: g('nn-status') || 'On Track', progress: '0',
                tasks: [{ pr: 0, done: false, text: clean(g('nn-task')) || 'Definición y alcance', w: 1, o: g('nn-towner') || owner0, s: ts, e: te }],
                milestones: [{ title: clean(g('nn-ms')) || 'Hito de entrega', date: g('nn-msd') || g('nn-due') || '' }], children: [], inheritedRisk: false, family: type === 'Product' ? g('nn-family') : '', owner: owner0, team: tm,
                start: g('nn-start'), due: g('nn-due'), rdi: false, spent: '', weight: null, desc: descClean(g('nn-desc')).slice(0, DESC_MAX)
            };
            closeNewNode();
            persist();
            let a = globalNodes[parentId];
            while (a) { collapsed.delete(a.id); a = globalNodes[a.parentId]; }
            processData(false);
            if (!currentRoot) openProduct(id);
            else { selectedId = id; renderDashboard(id); refreshTree(); }
        }
