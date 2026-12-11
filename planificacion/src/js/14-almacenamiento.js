        // ---------- Persistencia: IndexedDB + copias automáticas + archivo de proyecto en disco (estado base en 00 Núcleo) ----------
        function idbOpen() {
            return new Promise((res, rej) => {
                if (typeof indexedDB === 'undefined' || !indexedDB) return rej(new Error('IndexedDB no disponible'));
                const r = indexedDB.open('pbs_portfolio', 1);
                r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kv'); d.createObjectStore('backups', { keyPath: 'at' }); };
                r.onsuccess = () => res(r.result);
                r.onerror = () => rej(r.error || new Error('error abriendo IndexedDB'));
                r.onblocked = () => rej(new Error('IndexedDB bloqueada'));
            });
        }
        const idbReq = (store, mode, fn) => new Promise((res, rej) => {
            if (!Store.idb) return rej(new Error('sin IndexedDB'));
            let req;
            try { const t = Store.idb.transaction(store, mode); req = fn(t.objectStore(store)); t.oncomplete = () => res(req ? req.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); } catch (e) { rej(e); }
        });
        const idbGet = (s, k) => idbReq(s, 'readonly', st => st.get(k));
        const idbPut = (s, k, v) => idbReq(s, 'readwrite', st => s === 'kv' ? st.put(v, k) : st.put(v));
        const idbDel = (s, k) => idbReq(s, 'readwrite', st => st.delete(k));
        const idbKeys = s => idbReq(s, 'readonly', st => st.getAllKeys());
        const idbAll = s => idbReq(s, 'readonly', st => st.getAll());
        const savedAtOf = txt => { try { return (JSON.parse(txt) || {}).savedAt || 0; } catch (e) { return 0; } };
        Store.init = async function () {
            try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^pbs_/.test(k)) mem[k] = localStorage.getItem(k); } } catch (e) { }
            try {
                Store.idb = await idbOpen(); Store.engine = 'IndexedDB';
                const keys = await idbKeys('kv'), vals = await idbAll('kv');
                keys.forEach((k, i) => {
                    if (typeof k !== 'string' || !/^pbs_/.test(k)) return;
                    if (k === DB_KEY && mem[k] && savedAtOf(mem[k]) > savedAtOf(vals[i])) return; // el respaldo local es más reciente
                    mem[k] = vals[i];
                });
                if (mem[DB_KEY]) await idbPut('kv', DB_KEY, mem[DB_KEY]);
                try { if (navigator.storage && navigator.storage.persist) Store.persisted = await navigator.storage.persist(); } catch (e) { }
                const h = await idbGet('kv', 'fileHandle');
                if (h) {
                    Store.file = h;
                    let perm = 'prompt';
                    try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { }
                    Store.fileState = perm === 'granted' ? 'ok' : 'needs-permission';
                }
                const b = await idbKeys('backups'); Store.lastBackup = b.length ? Math.max(...b) : 0;
            } catch (e) { Store.engine = 'localStorage'; }
            if (!mem.pbs_first_run) { mem.pbs_first_run = String(Date.now()); try { localStorage.setItem('pbs_first_run', mem.pbs_first_run); } catch (e) { } }
            Store.lastFlushed = mem[DB_KEY] || '';
        };
        Store.afterLoad = async function () { if (Store.fileState === 'ok') await Store.checkFile(); };
        function storeGet(key) { return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null; }
        function storeSet(key, val) {
            mem[key] = val;
            try { localStorage.setItem(key, val); } catch (e) { }
            if (!Store.idb) return;
            Store.pending[key] = val;
            clearTimeout(Store.timer);
            Store.timer = setTimeout(Store.flush, 400);
            if (key === DB_KEY) { clearTimeout(Store.ftimer); Store.ftimer = setTimeout(Store.writeFile, 1500); }
        }
        function storeDel(key) { delete mem[key]; try { localStorage.removeItem(key); } catch (e) { } if (Store.idb) idbDel('kv', key).catch(() => { }); }
        Store.flush = async function () {
            const p = Store.pending; Store.pending = {};
            try {
                for (const [k, v] of Object.entries(p)) {
                    if (k === DB_KEY && Store.lastFlushed && Date.now() - Store.lastBackup > BACKUP_EVERY) await Store.backup(Store.lastFlushed);
                    await idbPut('kv', k, v);
                    if (k === DB_KEY) Store.lastFlushed = v;
                }
            } catch (e) { toast('No se pudo guardar en IndexedDB: ' + (e && e.message ? e.message : e)); }
        };
        Store.backup = async function (txt) {
            try {
                const at = Date.now();
                await idbPut('backups', null, { at, size: txt.length, data: txt });
                Store.lastBackup = at;
                const keys = (await idbKeys('backups')).sort((a, b) => a - b);
                for (const k of keys.slice(0, Math.max(0, keys.length - BACKUP_KEEP))) await idbDel('backups', k);
            } catch (e) { }
        };
        Store.exportText = () => JSON.stringify({ app: 'pbs-dashboard', schema: SCHEMA, savedAt: DB.savedAt || Date.now(), db: DB });
        Store.writeFile = async function () {
            if (!Store.file || Store.fileState !== 'ok') return;
            try { const w = await Store.file.createWritable(); await w.write(Store.exportText()); await w.close(); Store.lastFileSave = Date.now(); Store.fileErr = ''; }
            catch (e) { Store.fileState = 'error'; Store.fileErr = e && e.message ? e.message : String(e); toast('No se pudo guardar en el archivo vinculado.'); }
        };
        Store.readFile = async function () { const f = await Store.file.getFile(); return JSON.parse(await f.text()); };
        Store.checkFile = async function () {
            try {
                const o = await Store.readFile(), t = o.savedAt || (o.db && o.db.savedAt) || 0;
                if (t > (DB.savedAt || 0) + 1000) uiConfirm(`El archivo vinculado es más reciente (${new Date(t).toLocaleString('es-ES')}). ¿Cargarlo en lugar de los datos de este navegador?`, () => applyImport(o));
                else await Store.writeFile();
            } catch (e) { Store.fileState = 'error'; Store.fileErr = e && e.message ? e.message : String(e); }
        };
        Store.reconnect = async function () {
            try {
                const perm = await Store.file.requestPermission({ mode: 'readwrite' });
                Store.fileState = perm === 'granted' ? 'ok' : 'needs-permission';
                if (Store.fileState === 'ok') await Store.checkFile();
            } catch (e) { Store.fileState = 'error'; Store.fileErr = e && e.message ? e.message : String(e); }
            renderHome(); if (!document.getElementById('panel-data').classList.contains('hidden')) renderData();
        };
        // Valida e instala una copia completa (se guarda antes una copia de seguridad de lo actual)
        // Revisión antes de sustituir los datos por una copia: nodos y tareas de la PBS ahora → en la copia
        function resumenCopia(o) {
            const db = o && o.db && o.db.list ? o.db : (o && o.list ? o : null), d = db && Array.isArray(db.list) ? (db.list.find(x => x && x.id === DB.current) || db.list[0]) : null;
            const cuenta = csv => { const ls = String(csv || '').split('\n').slice(1).filter(l => l.trim()), t = ls.filter(l => /^[^;]*;[^;]*;\s*(task|tarea)\s*;/i.test(l)).length; return `${ls.length - t} nodo(s) y ${t} tarea(s)`; };
            return d ? ` PBS: ${cuenta(document.getElementById('csv-input').value)} ahora → ${cuenta(d.csv)} en la copia.` : '';
        }
        function applyImport(o) {
            if (!puedeBloque(null)) return negarBloque();
            const db = o && o.db && o.db.list ? o.db : (o && o.list ? o : null);
            if (!db || !Array.isArray(db.list) || !db.list.length || !db.list.every(d => d && d.id && typeof d.title === 'string')) { toast('El archivo no es una copia válida de PBS Portfolio.'); return false; }
            Store.backup(JSON.stringify(DB));
            DB = db;
            if (!DB.list.some(d => d.id === DB.current)) DB.current = DB.list[0].id;
            dbSave(); Store.flush();
            loadDash(DB.current);
            renderData();
            toast('Datos cargados.');
            return true;
        }
        async function exportBackup() {
            const ok = await saveFile('pbs-portfolio-' + today() + '.pbs.json', Store.exportText());
            if (ok) storeSet('pbs_last_export', String(Date.now()));
            renderData();
        }
        function importBackup(inp) {
            if (!puedeBloque(null)) { if (typeof inp === 'object' && inp) inp.value = ''; return negarBloque(); }
            const f = inp.files && inp.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
                let o = null;
                try { o = JSON.parse(String(r.result)); } catch (e) { }
                if (!o) { toast('El archivo no es JSON válido.'); return; }
                uiConfirm('Se reemplazarán TODOS los datos actuales por los del archivo (antes se guarda una copia automática).' + resumenCopia(o) + ' ¿Continuar?', () => applyImport(o));
            };
            r.readAsText(f);
            inp.value = '';
        }
        function pasteImport() {
            if (!puedeBloque(null)) { return negarBloque(); }
            let o = null;
            try { o = JSON.parse((document.getElementById('imp-text').value || '').trim()); } catch (e) { }
            if (!o) { toast('El texto no es una copia válida (debe empezar por { y ser JSON completo).'); return; }
            uiConfirm('Se reemplazarán TODOS los datos actuales por los del texto (antes se guarda una copia automática).' + resumenCopia(o) + ' ¿Continuar?', () => applyImport(o));
        }
        async function linkFile() {
            if (!window.showSaveFilePicker) { toast('Este navegador no permite vincular archivos (usa Chrome o Edge). Puedes exportar copias a mano.'); return; }
            try {
                const h = await window.showSaveFilePicker({ suggestedName: 'pbs-portfolio.pbs.json', types: [{ description: 'Proyecto PBS', accept: { 'application/json': ['.json'] } }] });
                Store.file = h; Store.fileState = 'ok'; Store.fileErr = '';
                if (Store.idb) await idbPut('kv', 'fileHandle', h);
                await Store.writeFile();
                toast('Archivo vinculado: se guardará automáticamente.');
            } catch (e) { if (!e || e.name !== 'AbortError') toast('No se pudo vincular el archivo: ' + (e && e.message ? e.message : e)); }
            renderData();
        }
        async function openLinkedFile() {
            if (!window.showOpenFilePicker) { toast('Este navegador no permite abrir archivos vinculados (usa Chrome o Edge).'); return; }
            try {
                const [h] = await window.showOpenFilePicker({ types: [{ description: 'Proyecto PBS', accept: { 'application/json': ['.json'] } }] });
                const o = JSON.parse(await (await h.getFile()).text());
                uiConfirm('Se cargará el archivo y quedará vinculado (se reemplazan los datos actuales tras guardar una copia automática). ¿Continuar?', async () => {
                    if (!applyImport(o)) return;
                    try { await h.requestPermission({ mode: 'readwrite' }); Store.file = h; Store.fileState = 'ok'; if (Store.idb) await idbPut('kv', 'fileHandle', h); } catch (e) { }
                    renderData();
                });
            } catch (e) { if (!e || e.name !== 'AbortError') toast('No se pudo abrir el archivo.'); }
        }
        async function unlinkFile() { Store.file = null; Store.fileState = 'none'; if (Store.idb) await idbDel('kv', 'fileHandle').catch(() => { }); renderData(); }
        async function backupNow() { await Store.backup(JSON.stringify(DB)); toast('Copia automática creada.'); renderData(); }
        async function restoreBackup(at) {
            if (!puedeBloque(null)) { return negarBloque(); }
            try {
                const b = await idbGet('backups', +at);
                if (!b) return;
                const db = JSON.parse(b.data);
                uiConfirm(`¿Restaurar la copia del ${new Date(b.at).toLocaleString('es-ES')}?${resumenCopia({ db })} Antes se guardará una copia de lo actual.`, () => applyImport({ db }));
            } catch (e) { toast('No se pudo leer la copia.'); }
        }
        async function renderData() {
            const el = document.getElementById('data-body');
            if (!el) return;
            const dt = t => t ? new Date(+t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';
            let backups = [];
            try { backups = Store.idb ? (await idbAll('backups')).sort((a, b) => b.at - a.at) : []; } catch (e) { }
            const row = (l, v, c = 'text-white') => `<div class="flex justify-between gap-3 text-xs border-t border-slate-800 py-1"><span class="text-slate-500">${l}</span><span class="${c} text-right">${v}</span></div>`;
            const fs = { none: ['Sin vincular', 'text-amber-400'], ok: ['Vinculado · guardado automático', 'text-green-400'], 'needs-permission': ['Vinculado · requiere reconectar', 'text-amber-400'], error: ['Error: ' + Store.fileErr, 'text-red-400'] }[Store.fileState];
            const bt = (c) => `px-3 py-2 rounded border ${c} hover:bg-slate-700 text-xs font-bold`, bloque = puedeBloque(null);   // importar y restaurar copias: cambio en bloque de toda la PBS
            el.innerHTML = `
                <div class="bg-slate-900 border border-slate-700 rounded p-3">
                    ${row('Almacenamiento', Store.engine, Store.engine === 'IndexedDB' ? 'text-green-400' : 'text-amber-400')}
                    ${row('Protegido contra borrado automático', Store.persisted ? 'sí' : 'no garantizado', Store.persisted ? 'text-green-400' : 'text-amber-400')}
                    ${row('Último guardado', dt(DB.savedAt))}
                    ${window.PBS_VERTICE ? row('Datos del proyecto', vxLinked() ? 'carpeta del proyecto · r' + (VX.rev || '—') + (vxPending(cur()) ? ' · cambios por publicar' : '') : 'solo en este equipo', vxLinked() ? 'text-green-400' : 'text-amber-400') : window.pbsDesktop ? row('Archivo de proyecto', desk.path ? esc(desk.name) + (desk.dirty ? ' · cambios sin guardar' : ' · guardado') : 'sin guardar', desk.path && !desk.dirty ? 'text-green-400' : 'text-amber-400') : row('Archivo de proyecto', (Store.file ? esc(Store.file.name || '') + ' · ' : '') + fs[0], fs[1])}
                    ${row('Último guardado en archivo', dt(Store.lastFileSave))}
                    ${row('Última exportación manual', dt(mem.pbs_last_export))}
                </div>
                ${window.PBS_VERTICE ? verticeDataHTML() : window.pbsDesktop ? deskDataHTML(bt) : `<div class="text-xs text-slate-400">El archivo de proyecto (.pbs.json) es tu copia real en disco: se actualiza solo al editar. Funciona en Chrome y Edge.</div>
                <div class="flex flex-wrap gap-2">
                    <button onclick="linkFile()" class="${bt('border-cyan-600 text-cyan-300')}">VINCULAR ARCHIVO DE PROYECTO</button>
                    <button onclick="openLinkedFile()" class="${bt('border-slate-600 text-slate-200')}">ABRIR ARCHIVO</button>
                    ${Store.file ? `<button onclick="Store.reconnect()" class="${bt('border-slate-600 text-slate-200')}">RECONECTAR</button><button onclick="unlinkFile()" class="${bt('border-slate-600 text-slate-400')}">DESVINCULAR</button>` : ''}
                </div>`}
                <div class="flex flex-wrap gap-2 border-t border-slate-700 pt-3">
                    <button onclick="exportBackup()" class="${bt('border-slate-600 text-slate-200')}">EXPORTAR COPIA (.json)</button>
                    ${bloque ? `<label class="${bt('border-slate-600 text-slate-200')} cursor-pointer">IMPORTAR COPIA<input type="file" accept=".json,.txt" class="hidden" onchange="importBackup(this)"></label>` : ''}
                    <button onclick="showText('Copia de seguridad (cópiala en un archivo .pbs.json)', Store.exportText(), 'pbs-portfolio-' + today() + '.pbs.json')" class="${bt('border-slate-600 text-slate-200')}">VER COMO TEXTO</button>
                    <button onclick="backupNow()" class="${bt('border-slate-600 text-slate-200')}">CREAR COPIA AUTOMÁTICA AHORA</button>
                </div>
                ${bloque ? `<div class="border-t border-slate-700 pt-3 flex flex-col gap-2">
                    <div class="text-xs text-slate-400">Pasar datos de otro navegador o del visor: en el origen pulsa «Ver como texto», copia todo y pégalo aquí.</div>
                    <textarea id="imp-text" class="w-full h-24 bg-slate-950 border border-slate-700 p-3 text-slate-300 text-xs rounded focus:outline-none focus:border-cyan-500 resize-none font-mono" spellcheck="false" placeholder='{"app":"pbs-dashboard",...}'></textarea>
                    <div><button onclick="pasteImport()" class="${bt('border-cyan-600 text-cyan-300')}">IMPORTAR TEXTO PEGADO</button></div>
                </div>` : ''}
                <div class="border-t border-slate-700 pt-3"><div class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Copias automáticas (${backups.length}/${BACKUP_KEEP})</div>
                    <div class="space-y-1">${backups.map(b => `<div class="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded p-2 text-xs"><span class="flex-1 text-slate-200">${dt(b.at)}</span><span class="text-slate-500">${Math.round(b.size / 1024)} KB</span>${bloque ? `<button onclick="restoreBackup(${b.at})" class="px-2 py-0.5 rounded border border-cyan-600 text-cyan-300 hover:bg-slate-700 text-[10px] font-bold">RESTAURAR</button>` : ''}</div>`).join('') || '<div class="text-xs italic text-slate-500">Todavía no hay copias. Se crean solas cada 30 min de uso (se guardan las últimas ' + BACKUP_KEEP + ').</div>'}</div></div>
                <div class="border-t border-slate-700 pt-3"><div class="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Registro de importaciones</div>${registroImportHTML()}</div>`;
        }
        // Aviso en el dashboard cuando los datos solo viven en el navegador
        function dataBanner() {
            const box = (txt, btn) => `<div class="flex flex-wrap items-center gap-3 mb-4 bg-amber-950/40 border border-amber-700 rounded p-3 text-xs text-amber-200"><span class="flex-1">${txt}</span>${btn}</div>`;
            // Dentro de Vértice la PBS se guarda en la carpeta del proyecto: el estado lo dicen el indicador y el aviso de Vértice
            if (window.PBS_VERTICE) return '';
            if (Store.fileState === 'needs-permission') return box(`Archivo vinculado «${esc(Store.file.name || '')}»: hay que reconectarlo para seguir guardando en disco.`, `<button onclick="Store.reconnect()" class="${ADD_BTN}">RECONECTAR</button>`);
            if (window.pbsDesktop) return desk.path ? '' : box('Este proyecto todavía no está guardado en un archivo. Usa Archivo → Guardar como… para tener tu copia en disco.', `<button onclick="deskSaveAs()" class="border border-amber-500 text-amber-200 px-3 py-1 rounded font-bold">GUARDAR COMO…</button>`);
            if (Store.fileState === 'ok') return '';
            const last = +mem.pbs_last_export || +mem.pbs_first_run || Date.now();
            if (Date.now() - last > 7 * 864e5) return box('⚠ Tus datos solo están en este navegador y no tienes copia reciente. Vincula un archivo de proyecto o exporta una copia.', `<button onclick="openConfig('data')" class="${ADD_BTN}">GESTIONAR DATOS</button>`);
            return '';
        }

        // ----- Editar actividades e hitos (de cualquier nodo)
        let actCtx = null;
