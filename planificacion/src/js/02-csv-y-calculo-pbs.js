
        function toggleModal(show) {
            const modal = document.getElementById('data-modal');
            show ? modal.classList.remove('hidden') : modal.classList.add('hidden');
        }

        function loadSample() {
            if (!puedeBloque(null)) return negarBloque();
            uiConfirm('¿Cargar el ejemplo? Sustituye toda la PBS de este dashboard por la del ejemplo (con su equipo y familias).', () => {
                team = DEMO_TEAM.map(m => ({ ...m })); teamSave();
                cur().families = DEMO_FAMILIES.slice(); dbSave();
                document.getElementById('csv-input').value = SAMPLE_CSV;
                processData(true);
            });
        }

        function clearMemory() {
            if (!puedeBloque(null)) return negarBloque();
            uiConfirm('¿Vaciar los datos de este dashboard?', () => {
                cur().csv = ''; dbSave();
                document.getElementById('csv-input').value = '';
                document.getElementById('tree-container').innerHTML = '<div class="text-slate-500 italic text-xs mt-4">Sin datos.</div>';
                globalNodes = {}; treeRoots = []; currentRoot = null; selectedId = null; applyView();
            });
        }

        const collapsed = new Set();
        let selectedId = null;
        let currentRoot = null;
        let editMode = false;
        // Descripción de nodo: texto libre de hasta DESC_MAX caracteres; sin «;» (separador del CSV) ni saltos de línea
        const DESC_MAX = 400;
        const descClean = s => String(s == null ? '' : s).replace(/;/g, ',').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

        // Fechas: el nodo empieza con la primera de sus tareas y termina con la última; el peso se reparte por duración
        function syncNodeDates(n) {
            const ok = d => toDay(d) !== null, ts = n.tasks || [], ss = ts.map(t => t.s).filter(ok).sort(), ee = ts.map(t => t.e).filter(ok).sort();   // una fecha no válida (año mal escrito) no se propaga al nodo
            if (ss.length) n.start = ss[0];
            if (ee.length) n.due = ee[ee.length - 1];
            if (ts.length && ts.every(t => t.s && t.e)) {
                const d = ts.map(t => { const a = toDay(t.s), b = toDay(t.e); return a === null || b === null || b < a ? 1 : Math.max(1, countWork(a, b)); });
                const tot = d.reduce((x, y) => x + y, 0);
                ts.forEach((t, k) => t.w = d[k] / tot);
                fixSum(ts);
            }
        }
        // Cada nodo empieza con la fecha más temprana y termina con la más tardía de sus tareas y de sus nodos inferiores
        const datesDerived = n => (n.tasks || []).some(t => t.s || t.e) || (n.children.length > 0 && n.children.some(c => c.start || c.due));
        function rollDates() {
            const walk = n => {
                n.children.forEach(walk);
                syncNodeDates(n);
                const ss = [], ee = [];
                const ok = d => toDay(d) !== null;
                (n.tasks || []).forEach(t => { if (ok(t.s)) ss.push(t.s); if (ok(t.e)) ee.push(t.e); });
                n.children.forEach(c => { if (ok(c.start)) ss.push(c.start); if (ok(c.due)) ee.push(c.due); });
                if (n.children.length && (ss.length || ee.length)) {
                    if (ss.length) n.start = ss.sort()[0];
                    if (ee.length) n.due = ee.sort()[ee.length - 1];
                }
            };
            treeRoots.forEach(walk);
        }
        function fixSum(ts) {
            ts.forEach(t => t.w = r4(t.w));
            const d = r4(1 - ts.reduce((a, t) => a + t.w, 0));
            const big = ts.reduce((m, t) => t.w > m.w ? t : m, ts[0]);
            big.w = r4(big.w + d);
        }
        // Pesos: las tareas de cada nodo suman siempre 1
        function normW(ts) {
            if (!ts.length) return;
            const s = ts.reduce((a, t) => a + Math.max(0, t.w), 0);
            ts.forEach(t => t.w = s > 0 ? Math.max(0, t.w) / s : 1 / ts.length);
            fixSum(ts);
        }
        // Fija el peso de una tarea y reparte el resto proporcionalmente
        function setWeight(ts, i, v) {
            if (ts.length === 1) { ts[0].w = 1; return; }
            v = Math.min(1, Math.max(0, v));
            const others = ts.filter((_, k) => k !== i);
            const so = others.reduce((a, t) => a + t.w, 0);
            ts[i].w = v;
            others.forEach(t => t.w = so > 0 ? t.w * (1 - v) / so : (1 - v) / others.length);
            fixSum(ts);
        }
        // Avance propio = suma(peso x avance de sus tareas); null si no hay tareas. Sin datos económicos: el avance es solo técnico.
        const KEYS = ['nt', 'nd'];
        const zeroAgg = () => ({ p: null, w: 1, nt: 0, nd: 0 });
        // Fracción del plazo del nodo ya transcurrida (null sin fechas): para el estado automático
        function planFrac(n) {
            const s = Date.parse(n.start), e = Date.parse(n.due);
            return isNaN(s) || isNaN(e) || e <= s ? null : Math.min(1, Math.max(0, (Date.now() - s) / (e - s)));
        }
        function aggOwn(n) {
            const r = zeroAgg();
            if (!n.tasks.length) return r;
            r.p = n.tasks.reduce((a, t) => a + t.w * t.pr / 100, 0);
            n.tasks.forEach(t => { r.nt++; if (t.pr === 100) r.nd++; });
            return r;
        }
        // Agrega componentes ponderando por su peso: el de cada hijo es su columna Weight (si falta, todos pesan igual);
        // las tareas propias del nodo cuentan como un componente de peso 1
        function combine(comps) {
            const r = zeroAgg();
            comps.forEach(c => KEYS.forEach(k => r[k] += c[k]));
            const wp = comps.filter(c => c.p !== null), wt = c => c.w > 0 ? c.w : 0, tot = wp.reduce((a, c) => a + wt(c), 0);
            if (wp.length) r.p = tot > 0 ? wp.reduce((a, c) => a + c.p * wt(c), 0) / tot : wp.reduce((a, c) => a + c.p, 0) / wp.length;
            return r;
        }
        const pesoNodo = n => { const v = parseFloat(n.weight); return isNaN(v) || v < 0 ? 1 : v; };
        function agg(n) { const r = combine([aggOwn(n), ...n.children.map(agg)]); r.w = pesoNodo(n); return r; }
        const aggCalc = agg;
        const pctOf = a => a.p === null ? null : Math.round(100 * a.p);
        // ---------- Lectura de CSV ----------
        // Separador: «;» por defecto (Excel en español); al leer se aceptan también «,» y tabulador. Comillas dobles como en
        // Excel (RFC 4180): un texto entre comillas puede llevar el separador, saltos de línea y "" para una comilla.
        const SEP = ';';
        function detectSep(txt) {
            const s = String(txt || '').replace(/^﻿/, ''); let q = false, a = 0, b = 0, t = 0, any = false;
            for (let i = 0; i < s.length; i++) {
                const ch = s[i];
                if (ch === '"') { q = !q; continue; }
                if (q) continue;
                if (ch === '\n') { if (any) break; continue; }
                if (ch !== '\r' && ch !== ' ') any = true;
                if (ch === ';') a++; else if (ch === ',') b++; else if (ch === '\t') t++;
            }
            return a >= b && a >= t ? ';' : b >= t ? ',' : '\t';
        }
        // Filas del CSV: [{ ln: línea donde empieza, cells: [...] }]; las filas vacías se omiten
        function csvRows(raw, sep) {
            const s = String(raw || '').replace(/^﻿/, ''); sep = sep || detectSep(s);
            const out = []; let row = [], cell = '', q = false, ln = 1, start = 1, quoted = false;
            const endCell = () => { let c = quoted ? cell : cell.trim(); if (/^'[=+\-@\t]/.test(c)) c = c.slice(1); row.push(c); cell = ''; quoted = false; };
            const endRow = () => { endCell(); if (row.some(c => c !== '')) out.push({ ln: start, cells: row }); row = []; };
            for (let i = 0; i < s.length; i++) {
                const ch = s[i];
                if (q) {
                    if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
                    else { if (ch === '\n') ln++; cell += ch; }
                } else if (ch === '"' && cell.trim() === '') { q = true; quoted = true; cell = ''; }
                else if (ch === sep) endCell();
                else if (ch === '\n') { endRow(); ln++; start = ln; }
                else if (ch !== '\r') cell += ch;
            }
            if (cell !== '' || row.length) endRow();
            return out;
        }
        // Celda de salida: sin saltos de línea; entre comillas si lleva «;» o comillas
        // Un texto que empieza por = + - @ va precedido de «'» para que la hoja de cálculo no lo tome por fórmula (csvRows lo quita al leer)
        const cellOut = s => { let v = String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim(); if (typeof s !== 'number' && /^[=+\-@\t]/.test(v) && !/^-?\d+([.,]\d+)?$/.test(v)) v = "'" + v; return /[;"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
        const listIn = s => String(s || '').split(/[;|]/).map(x => x.trim()).filter(Boolean);
        // Texto sin acentos, en minúsculas y sin espacios: para comparar cabeceras y nombres
        const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
        // Fechas: AAAA-MM-DD, DD/MM/AAAA, D/M/AA (también con «-» o «.»), y el número de serie de Excel. Devuelve AAAA-MM-DD, '' o null (no válida)
        function dateIn(v) {
            v = String(v == null ? '' : v).trim().replace(/[ T]\d{1,2}:\d{2}(:\d{2})?(\.\d+)?Z?$/, '');
            if (!v) return '';
            let y, m, d, k;
            if ((k = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) { y = +k[1]; m = +k[2]; d = +k[3]; }
            else if ((k = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/))) { d = +k[1]; m = +k[2]; y = +k[3]; if (k[3].length === 2) y += 2000; }
            else if (/^\d{5}$/.test(v) && +v >= 20000 && +v <= 80000) return new Date(Date.UTC(1899, 11, 30) + (+v) * DAY).toISOString().slice(0, 10);
            else return null;
            const t = new Date(Date.UTC(y, m - 1, d));
            return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
        }
        // Números en formato español o inglés: 12.500 · 12.500,75 · 1,5 · 0.25 · 1 234 € · 60 %. Devuelve número, NaN (no válido) o null (vacío).
        // Con miles = false (pesos, avance), «0.333» es un decimal y no 333.
        function numIn(v, miles = true) {
            let s = String(v == null ? '' : v).trim().replace(/[\s €$%]/g, '');
            if (!s) return null;
            const neg = /^-/.test(s); s = s.replace(/^[-+]/, '');
            if (!/^[\d.,]+$/.test(s)) return NaN;
            const lc = s.lastIndexOf(','), lp = s.lastIndexOf('.');
            if (lc >= 0 && lp >= 0) s = lc > lp ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
            else if (lc >= 0) s = s.match(/,/g).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
            else if (lp >= 0 && (s.match(/\./g).length > 1 || (miles && /^\d{1,3}(\.\d{3})+$/.test(s)))) s = s.replace(/\./g, '');
            if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
            const n = parseFloat(s); return neg ? -n : n;
        }
        // Avance en pasos de 25 (0, 25, 50, 75, 100); «x» = hecho. Devuelve { pr, raw } o null si no es válido
        function progressIn(v) {
            const s = String(v == null ? '' : v).trim();
            if (!s) return { pr: 0, raw: 0 };
            if (/^\[?x\]?$/i.test(s)) return { pr: 100, raw: 100 };
            const n = numIn(s, false);
            if (n === null || isNaN(n) || n < 0 || n > 100) return null;
            return { pr: Math.min(100, Math.max(0, Math.round(n / 25) * 25)), raw: n };
        }

        function parseTasks(str) {
            return str ? str.split('|').filter(t => t.trim()).map(t => {
                const raw = t.trim();
                const m = raw.match(/^\[(x|\d+)%?\]/i);
                const pr = !m ? 0 : /x/i.test(m[1]) ? 100 : Math.min(100, Math.max(0, Math.round((parseInt(m[1]) || 0) / 25) * 25));
                const p = raw.replace(/^\[[^\]]*\]\s*/, '').split('~'), w = numIn(p[1], false), dt = x => dateIn(x) || '';
                return { pr, done: pr === 100, text: p[0].trim(), w: w === null || isNaN(w) ? 1 : Math.max(0, w),
                    b: (p[2] || '').trim(), o: (p[3] || '').trim(), ac: (p[4] || '').trim(), s: dt(p[5]), e: dt(p[6]) };  // b y ac: importes antiguos, se conservan sin usarlos
            }) : [];
        }
        function parseMilestones(str) {
            return str ? str.split('|').filter(m => m.trim()).map(m => {
                const i = m.indexOf(':');
                return i < 0 ? { title: m.trim(), date: '' } : { title: m.slice(0, i).trim(), date: m.slice(i + 1).trim() };
            }) : [];
        }

        // ---------- CSV de la PBS ----------
        // Columnas en el orden en que se exportan; al importar se reconocen por su nombre (en cualquier orden, en inglés o en español)
        const PBS_COLS = [['id', 'ID'], ['parent', 'Parent_ID'], ['type', 'Type'], ['name', 'Name'], ['trl', 'TRL'], ['budget', 'Budget'], ['status', 'Status'],
            ['progress', 'Progress'], ['tasks', 'Tasks'], ['milestones', 'Milestones'], ['family', 'Family'], ['owner', 'Owner'], ['team', 'Team'], ['start', 'Start'],
            ['due', 'Due'], ['rdi', 'RDI'], ['spent', 'Spent'], ['weight', 'Weight'], ['desc', 'Description'], ['pred', 'Predecessors'], ['active', 'Active']];
        const PBS_HEADER = PBS_COLS.map(c => c[1]).join(SEP);
        const COL_ALIAS = {
            id: ['id', 'codigo', 'code'], parent: ['parentid', 'parent', 'padre', 'idpadre', 'codigopadre', 'nodopadre', 'nodo'], type: ['type', 'tipo'],
            name: ['name', 'nombre', 'titulo', 'title', 'tarea', 'task'], trl: ['trl'], budget: ['budget', 'presupuesto', 'coste', 'costeprevisto', 'importe'],
            status: ['status', 'estado'], progress: ['progress', 'avance', 'progreso', 'porcentaje', 'completado'], tasks: ['tasks', 'tareas'], milestones: ['milestones', 'hitos'],
            family: ['family', 'familia'], owner: ['owner', 'responsable', 'propietario', 'asignado', 'asignadoa'], team: ['team', 'equipo'],
            start: ['start', 'inicio', 'fechainicio', 'startdate', 'comienzo'], due: ['due', 'fin', 'fechafin', 'end', 'enddate', 'duedate', 'finalizacion', 'final'],
            rdi: ['rdi', 'idi', 'i+d+i', 'rd'], spent: ['spent', 'gastado', 'costereal', 'real', 'actual', 'gasto'], weight: ['weight', 'peso'],
            desc: ['description', 'descripcion', 'desc'], pred: ['predecessors', 'predecesoras', 'predecesores', 'dependencias', 'dependede', 'dependson'], active: ['active', 'activo']
        };
        const headKey = h => { const k = fold(h).replace(/[^a-z0-9+]/g, ''); return Object.keys(COL_ALIAS).find(c => COL_ALIAS[c].includes(k)) || null; };
        const nameKey = s => fold(s).replace(/\s+/g, ' ');
        // Analiza un CSV de la PBS sin tocar el estado. Devuelve los nodos y TODOS los errores y avisos con su línea.
        // opts.team: personas del equipo para cotejar responsables (se corrige mayúsculas/acentos; los desconocidos se avisan)
        function analyzeCsv(raw, opts = {}) {
            const errors = [], warns = [], E = (line, msg) => errors.push({ line, msg }), W = (line, msg) => warns.push({ line, msg }), S = opts.lenient ? W : E; // S: error que en modo tolerante (datos ya guardados) es aviso
            const sep = detectSep(raw), rows = csvRows(raw, sep), nodes = {}, roots = [], taskRows = [], used = new Map(), preds = {}, rounded = [];
            const res = { nodes, roots, errors, warns, preds, sep, hasPred: false, rows: [], externas: {} };
            if (!rows.length) { E(1, 'El CSV está vacío.'); return res; }
            const head = rows[0].cells.map(headKey), col = {};
            head.forEach((k, i) => { if (k && col[k] === undefined) col[k] = i; });
            if (col.id === undefined) { E(rows[0].ln, 'Falta la fila de cabecera (ID;Parent_ID;Type;Name;…) o no tiene la columna ID.'); return res; }
            if (col.name === undefined) { E(rows[0].ln, 'La cabecera no tiene la columna Name (nombre).'); return res; }
            const unknown = rows[0].cells.filter((h, i) => h && !head[i]);
            if (unknown.length) W(rows[0].ln, 'Columnas que no se usan: ' + unknown.join(', ') + '.');
            res.hasPred = col.pred !== undefined;
            res.cols = new Set(Object.keys(col));
            const teamBy = new Map((opts.team || []).map(m => [nameKey(m.name), m.name]));
            const person = (v, ln) => {
                const s = clean(v); if (!s || !teamBy.size) return s;
                const t = teamBy.get(nameKey(s));
                if (t) { if (t !== s) W(ln, `«${s}» se toma como «${t}», del equipo.`); return t; }
                W(ln, `«${s}» no está en el equipo.`); return s;
            };
            rows.slice(1).forEach(({ ln, cells }) => {
                const g = k => col[k] === undefined ? '' : String(cells[col[k]] == null ? '' : cells[col[k]]).trim(), id = g('id'), type = g('type');
                if (cells.length > rows[0].cells.length) W(ln, `Tiene ${cells.length} columnas y la cabecera ${rows[0].cells.length}: lo que sobra se ignora. ¿Hay un «;» dentro de un texto sin comillas?`);
                if (!id) { E(ln, 'ID vacío.'); return; }
                if (used.has(id)) { E(ln, `ID «${id}» repetido (ya está en la línea ${used.get(id)}).`); return; }
                used.set(id, ln);
                const task = /^(task|tarea)$/i.test(type), num = (k, label, miles = true) => {
                    const v = numIn(g(k), miles); if (v !== null && (isNaN(v) || v < 0)) { S(ln, `${label} «${g(k)}» no es un número válido.`); return 0; } return v || 0;
                };
                const date = (k, label) => { const v = dateIn(g(k)); if (v === null) { S(ln, `${label} «${g(k)}» no es una fecha (AAAA-MM-DD o DD/MM/AAAA).`); return ''; } return v; };
                const s = date('start', 'Start'), e = date('due', 'Due');
                if (s && e && e < s) S(ln, 'La fecha de fin es anterior a la de inicio.');
                const pg = progressIn(g('progress'));
                if (!pg) S(ln, `Progress «${g('progress')}» no es un número entre 0 y 100.`);
                else if (pg.raw !== pg.pr && g('progress')) rounded.push({ id, task, txt: `línea ${ln}: ${g('progress')} → ${pg.pr} %` });
                let desc = descClean(g('desc'));
                if (desc.length > DESC_MAX) { W(ln, `La descripción tiene ${desc.length} caracteres (máximo ${DESC_MAX}): se recorta.`); desc = desc.slice(0, DESC_MAX); }
                if (res.hasPred && g('pred')) preds[id] = listIn(g('pred')).map(x => Object.assign(predIn(x), { ln }));
                const wv = numIn(g('weight'), false);
                if (wv !== null && (isNaN(wv) || wv < 0)) S(ln, `Weight «${g('weight')}» no es un número válido.`);
                res.rows.push({ ln, id, parent: g('parent'), type, name: g('name'), task });
                if (task) {
                    const pid = g('parent');
                    if (!pid) { E(ln, `La tarea «${g('name') || id}» no indica su nodo en Parent_ID.`); return; }
                    taskRows.push({ ln, pid, wSet: wv !== null && !isNaN(wv), t: { id, pr: pg ? pg.pr : 0, done: !!pg && pg.pr === 100, text: cleanText(g('name')) || 'Tarea',
                        w: wv === null || isNaN(wv) ? 1 : Math.max(0, wv), b: g('budget'), o: person(g('owner'), ln), ac: g('spent'), s, e } });  // b y ac: datos económicos antiguos, se conservan sin usarlos
                    return;
                }
                if (!type) W(ln, `«${id}» no tiene Type.`);
                if (g('parent') === id) E(ln, `«${id}» no puede ser su propio padre.`);
                // Budget, Spent y RDI: datos económicos de versiones anteriores; ya no se usan, pero se conservan tal cual al guardar
                const bud = g('budget'), sp = g('spent');
                nodes[id] = {
                    id, parentId: g('parent') || null, type: type || 'Unknown', name: cleanText(g('name')) || 'Unnamed', ln,
                    trl: g('trl') || '0', budget: bud || '', status: g('status') || 'Unknown', progress: String(pg ? pg.pr : 0),
                    tasks: parseTasks(g('tasks')), milestones: parseMilestones(g('milestones')), family: g('family'), owner: person(g('owner'), ln),
                    team: listIn(g('team')).map(x => person(x, ln)), start: s, due: e,
                    rdi: /^(rdi|i\+d\+i|idi|s[ií]|yes|true|1)$/i.test(g('rdi')) && /^product$/i.test(type),
                    spent: sp || '', weight: wv === null || isNaN(wv) ? null : Math.max(0, wv), inactive: /^(no|n|false|0|inactivo|inactive|desactivado)$/i.test(String(g('active') || '').trim()), desc, pRaw: g('progress'), children: [], inheritedRisk: false
                };
            });
            const all = Object.values(nodes);
            if (!all.length && !errors.length) E(null, 'El CSV no contiene ningún nodo.');
            // Tareas en formato antiguo (columna Tasks): ID NODO-T<n>, sin chocar con las filas Task
            all.forEach(n => n.tasks.forEach((t, k) => { let tid = n.id + '-T' + (k + 1), j = 2; while (used.has(tid)) tid = n.id + '-T' + (k + 1) + '-' + j++; used.set(tid, n.ln); t.id = tid; }));
            const wSet = {}, taskIds = new Set(taskRows.map(r => r.t.id));
            taskRows.forEach(r => {
                const n = nodes[r.pid];
                if (!n && opts.externos && opts.externos.has(r.pid)) { (res.externas[r.pid] = res.externas[r.pid] || []).push(r.t); return; }   // importación con alcance: tarea de un nodo que ya existe
                if (!n) { E(r.ln, taskIds.has(r.pid) ? `«${r.t.id}» cuelga de una tarea («${r.pid}»); debe colgar de un nodo.` : `La tarea «${r.t.text}» apunta a un nodo inexistente «${r.pid}».`); return; }
                n.tasks.push(r.t); if (r.wSet) wSet[n.id] = r.ln;
            });
            all.forEach(n => {
                if (n.parentId && !nodes[n.parentId] && !(opts.externos && opts.externos.has(n.parentId))) S(n.ln, taskIds.has(n.parentId) ? `«${n.id}» cuelga de una tarea («${n.parentId}»); debe colgar de un nodo.` : `El nodo «${n.name}» apunta a un padre inexistente «${n.parentId}».`);
                const hasT = n.tasks.length > 0;
                if (hasT && numIn(n.pRaw, false) > 0) W(n.ln, `Progress de «${n.id}» (${n.pRaw}) se recalcula a partir de sus tareas.`);
                if (wSet[n.id] && n.tasks.length > 1 && n.tasks.every(t => t.s && t.e)) W(wSet[n.id], `Las tareas de «${n.id}» tienen fechas: su peso se calcula por duración y se ignora la columna Weight.`);
                normW(n.tasks);
            });
            const rd = rounded.filter(r => r.task || !(nodes[r.id] && nodes[r.id].tasks.length)).map(r => r.txt);
            if (rd.length) W(null, `Avance redondeado a pasos de 25 % en ${rd.length} fila(s): ${rd.slice(0, 8).join(' · ')}${rd.length > 8 ? ' …' : ''}.`);
            all.forEach(n => { delete n.pRaw; delete n.ln; });
            Object.entries(preds).forEach(([id, list]) => list.forEach(p => { if (!used.has(p.id)) W(p.ln, `«${id}» depende de «${p.id}», que no está en el CSV: se ignora esa dependencia.`); }));
            all.forEach(n => { if (n.parentId && nodes[n.parentId]) nodes[n.parentId].children.push(n); else roots.push(n); });
            const seen = new Set(), walk = n => { if (seen.has(n.id)) return; seen.add(n.id); n.children.forEach(walk); };
            roots.forEach(walk);
            if (seen.size !== all.length) E(null, 'Ciclo en la jerarquía: ' + all.filter(n => !seen.has(n.id)).slice(0, 4).map(n => n.id).join(', ') + ' se apuntan entre sí como padres.');
            errors.sort((a, b) => (a.line || 0) - (b.line || 0));
            return res;
        }
        // Lee el CSV de nodos sin tocar el estado; lanza Error con la línea del primer error
        function parsePbs(raw, opts) {
            const r = analyzeCsv(raw, opts);
            if (r.errors.length) { const e = r.errors[0]; throw new Error((e.line ? 'Línea ' + e.line + ': ' : '') + e.msg); }
            return r;
        }
        let lastCsvErr = '';
        // Botón «IMPORTAR DATOS»: misma revisión que el asistente (todos los errores con su línea; los avisos se confirman)
        function importCsv(force) {
            const box = document.getElementById('csv-input'), raw = box.value.trim(), el = document.getElementById('csv-err');
            if (!raw) return false;
            if (!puedeBloque(null)) return negarBloque();
            const L = analyzeCsv(raw, { team });
            if (L.errors.length) { if (el) el.innerHTML = lintHTML(L) + lintWarnHTML(L); toast('El CSV tiene ' + L.errors.length + ' error(es): no se ha cargado.'); return false; }
            if (L.warns.length && !force) {
                if (el) el.innerHTML = lintWarnHTML(L) + `<button onclick="importCsv(true)" class="bg-cyan-600 hover:bg-cyan-500 px-4 py-2 rounded text-white text-xs font-bold">IMPORTAR IGUALMENTE</button>`;
                return false;
            }
            return processData(true);
        }
        // Carga transaccional: si algo falla se vuelve al estado anterior y se explica el motivo
        function processData(hideModal = true) {
            const box = document.getElementById('csv-input'), rawCsv = box.value.trim(), errEl = document.getElementById('csv-err');
            if (!rawCsv) return false;
            const prev = { nodes: globalNodes, roots: treeRoots, val: box.value, dcsv: cur() ? cur().csv : '' };
            try {
                const r = parsePbs(rawCsv, { lenient: !hideModal, team: hideModal ? team : [] });
                globalNodes = r.nodes; treeRoots = r.roots;
                rollDates();
                syncTaskPlan(hideModal, r.hasPred ? r.preds : null);
                if (currentRoot && !globalNodes[currentRoot]) currentRoot = null;
                if (selectedId && !globalNodes[selectedId]) selectedId = null;
                persist();
                refreshTree();
                applyView();
                if (currentRoot && selectedId) renderDashboard(selectedId, true);
                cur().lastGood = cur().csv; dbSave();
                lastCsvErr = ''; if (errEl) errEl.textContent = '';
                if (hideModal) toggleModal(false);
                return true;
            } catch (e) {
                lastCsvErr = (e && e.message) || String(e);
                globalNodes = prev.nodes; treeRoots = prev.roots; box.value = prev.val; if (cur()) cur().csv = prev.dcsv;
                try { if (prev.roots.length) { refreshTree(); applyView(); } } catch (x) { }
                if (errEl) errEl.textContent = '✖ No se han cargado los datos: ' + lastCsvErr + ' Se mantiene lo anterior.';
                toast('Datos no válidos: ' + lastCsvErr);
                return false;
            }
        }
        // Identificador estable de cada tarea: el del CSV o, si es nueva, NODO-T<n> libre (no cambia aunque se borren o reordenen otras)
        function ensureTaskIds() {
            const used = new Set(Object.keys(globalNodes));
            Object.values(globalNodes).forEach(n => n.tasks.forEach(t => { if (t.id) { if (used.has(t.id)) t.id = ''; else used.add(t.id); } }));
            // un ID nuevo tampoco puede ser el de un hito ni el de una actividad suelta (p. ej. una tarea convertida en hito conserva su ID)
            Object.values(globalNodes).forEach(n => (n.milestones || []).forEach(m => { if (m.id) used.add(m.id); }));
            Object.values((cur() && cur().nodePlans) || {}).flat().forEach(i => { if (i && i.id && (!i.tk || i.type === 'ms')) used.add(i.id); });
            Object.values(globalNodes).forEach(n => n.tasks.forEach(t => { if (t.id) return; let k = 1; while (used.has(n.id + '-T' + k)) k++; t.id = n.id + '-T' + k; used.add(t.id); }));
        }
        // Predecesoras en el CSV: ID (fin-inicio), ID:desfase o ID:desfase:TIPO (FI, II, FF, IF; al leer también FS, SS, SF).
        // FI no se escribe; con otro tipo el desfase va siempre (ID:0:II). Los enlaces a tramos no van al CSV.
        const PRED_RE = /^(.+?)(?::([-+]?\d+))?(?::(FI|II|FF|IF|FS|SS|SF))?$/i;
        function predIn(x) {
            const m = String(x).trim().match(PRED_RE), p = { id: m[1].trim(), lag: m[2] ? parseInt(m[2]) : 0 };
            const t = m[3] ? tipoDep({ tipo: m[3].toUpperCase() }) : 'FI'; if (t !== 'FI') p.tipo = t;
            return p;
        }
        const predOut = p => (p || []).map(x => { const t = tipoDep(x); return x.id + (x.lag || t !== 'FI' ? ':' + (x.lag || 0) : '') + (t !== 'FI' ? ':' + t : ''); }).join('|');
        // Serializa el estado actual a CSV y lo guarda
        function persist() {
            ensureTaskIds();
            const np = (cur() && cur().nodePlans) || {};
            const rows = Object.values(globalNodes).flatMap(n => [[
                n.id, n.parentId || '', n.type, n.name, n.trl, n.budget || '', n.status, String(pctOf(agg(n)) ?? n.progress),
                '',
                n.milestones.map(m => m.title + (m.date ? ':' + m.date : '')).join('|'),
                n.family || '', n.owner || '', n.team.join('|'), n.start || '', n.due || '', n.rdi ? 'RDI' : '', n.spent || '', n.weight ?? '', n.desc || '', '', n.inactive ? 'no' : ''
            ].map(cellOut).join(SEP), ...n.tasks.map(t => [
                t.id, n.id, 'Task', t.text, '', t.b ? String(t.b) : '', '', String(t.pr || 0), '', '', '', t.o || '', '', t.s || '', t.e || '', '', t.ac ? String(t.ac) : '', String(r4(t.w)), '',
                predOut(((np[n.id] || []).find(i => i.id === t.id) || {}).pred)
            ].map(cellOut).join(SEP))]);
            const csv = PBS_HEADER + '\n' + rows.join('\n');
            document.getElementById('csv-input').value = csv;
            saveCsv(csv);
        }

        function propagateRisk(node) {
            let hasRisk = node.status === 'At Risk';
            node.children.forEach(child => { if (propagateRisk(child)) hasRisk = true; });
            node.inheritedRisk = hasRisk;
            return hasRisk;
        }
