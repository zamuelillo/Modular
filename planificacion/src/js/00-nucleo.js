        // ===== 00 · Núcleo: estado persistente, almacenamiento base, constantes y utilidades compartidas por todos los módulos =====
        const APP_VERSION = '1.4.0';
        // App de escritorio (Electron): puente nativo y estado del archivo de proyecto (ver 21 Escritorio)
        const DESK = window.pbsDesktop || null;
        const desk = { path: '', name: '', dirty: false, timer: null, loading: !!DESK }; // loading hasta terminar el arranque
        const DESK_LAST = 'pbs_desktop_file';
        const DB_KEY = 'pbs_db';
        const DEMO_FAMILIES = ['Plataformas Autónomas', 'Espacio y Propulsión', 'Navegación y Guiado'];
        let DB = { current: null, list: [] };
        const Store = { idb: null, engine: 'localStorage', persisted: false, file: null, fileState: 'none', fileErr: '', lastFlushed: '', lastBackup: 0, lastFileSave: 0, pending: {}, timer: null, ftimer: null };
        // La app trabaja con una copia en memoria (lectura síncrona); cada cambio se escribe a IndexedDB, se refleja en
        // localStorage como respaldo y, si hay un archivo vinculado, se guarda también en él.
        const mem = {};
        const SCHEMA = 1, BACKUP_EVERY = 30 * 60 * 1000, BACKUP_KEEP = 10;
        const newId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        const DAY = 864e5;
        const HIRE_PREFIX = 'Contratación · ', MIN_ALLOC = 40, SUBC = 'Subcontratación';
        const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
        const clean = s => String(s).replace(/[,|~;\n\r]/g,' ').trim();
        // Nombres de nodos, tareas y actividades: admiten comas y «;» (el CSV los exporta entre comillas); sin saltos de línea
        const cleanText = s => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
        // Redondeo a 4 decimales (pesos)
        const r4 = x => Math.round(x * 1e4) / 1e4;
        const eur = v => '€' + Math.round(v).toLocaleString('es-ES');
        function toast(msg) {
            const t = document.createElement('div');
            t.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-slate-800 border border-cyan-500 text-slate-100 text-xs px-4 py-2 rounded shadow-lg z-[100] max-w-[90vw] text-center';
            t.textContent = msg;
            document.body.appendChild(t);
            setTimeout(() => t.remove(), 3800);
        }
        function uiConfirm(msg, yes) {
            cfYes = yes;
            document.getElementById('cf-msg').textContent = msg;
            document.getElementById('confirm-modal').classList.remove('hidden');
        }
        // Descargas: en el visor de Claude pasan por la capacidad «downloads» (el visor pide confirmación);
        // abierto directamente en un navegador se usa un enlace de descarga normal.
        const today = () => new Date().toISOString().slice(0, 10);
        async function saveFile(filename, data) {
            if (window.pbsDesktop) { // app de escritorio: diálogo nativo «Guardar»
                try { const ok = await window.pbsDesktop.exportFile(filename, data); if (ok) toast('Archivo guardado: ' + filename); return ok; }
                catch (e) { showText('No se pudo guardar · copia el texto en un archivo ' + filename, String(data)); return false; }
            }
            if (window.__TAURI__ && window.__TAURI__.dialog && window.__TAURI__.core) { // dentro de Vértice (escritorio): diálogo «Guardar como»
                try {
                    const p = await window.__TAURI__.dialog.save({ defaultPath: filename, title: 'Guardar' });
                    if (!p) return false;
                    await window.__TAURI__.core.invoke('write_text', { path: String(p), text: String(data) });
                    toast('Archivo guardado: ' + String(p).split(/[\\/]/).pop()); return true;
                } catch (e) { showText('No se pudo guardar · copia el texto en un archivo ' + filename, String(data)); return false; }
            }
            let dl = null;
            try { if (window.claude && typeof window.claude.use === 'function') dl = await window.claude.use('downloads'); } catch (e) { dl = null; }
            if (dl) {
                try { await dl.save({ filename, data }); toast('Archivo guardado: ' + filename); return true; }
                catch (e) {
                    const c = e && e.code;
                    if (c === 'declined') { toast('Descarga cancelada.'); return false; }
                    if (c === 'rate_limited') { toast('Ya hay una descarga pendiente de confirmar.'); return false; }
                    showText('No se pudo descargar · copia el texto en un archivo ' + filename, String(data)); return false;
                }
            }
            if (window.claude) { showText('Copia este texto en un archivo ' + filename, String(data)); return false; }
            try {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' }));
                a.download = filename;
                document.body.appendChild(a); a.click(); a.remove();
                setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                return true;
            } catch (e) { showText('Copia este texto en un archivo ' + filename, String(data)); return false; }
        }
        let txtName = '';
        function showText(title, txt, filename) {
            txtName = filename || '';
            document.getElementById('list-title').textContent = title;
            document.getElementById('list-body').innerHTML = `<textarea id="txt-out" readonly rows="18" class="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-3 text-xs font-mono focus:outline-none">${esc(txt)}</textarea>
                <div class="flex items-center gap-2 mt-2"><button onclick="copyTxt()" class="${ADD_BTN}">COPIAR</button>${txtName ? `<button onclick="saveFile(txtName, document.getElementById('txt-out').value)" class="${ADD_BTN}">DESCARGAR</button>` : ''}<span id="txt-ok" class="text-xs text-green-400"></span></div>`;
            document.getElementById('list-modal').classList.remove('hidden');
        }
        function copyTxt() {
            const ta = document.getElementById('txt-out'), ok = document.getElementById('txt-ok');
            if (!ta) return;
            const done = () => { if (ok) ok.textContent = 'Copiado'; };
            try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); }); return; } } catch (e) { }
            try { ta.select(); document.execCommand('copy'); done(); } catch (e) { if (ok) ok.textContent = 'Selecciona el texto y cópialo (Ctrl+C)'; }
        }
