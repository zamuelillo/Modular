        // ===== 21 · Escritorio: integración con la app de escritorio (Electron). Sin window.pbsDesktop no hace nada =====
        // El proyecto vive en un archivo .pbs.json (la copia completa de DB). La copia interna (IndexedDB) sigue funcionando
        // como respaldo; cada cambio marca el proyecto como editado y, si tiene archivo, se guarda solo a los 1,2 s.
        // (DESK, desk y DESK_LAST se declaran en 00 Núcleo porque dbSave los usa desde el arranque)
        function deskState() { if (DESK) DESK.setState({ path: desk.path, name: desk.name || 'Sin título', dirty: desk.dirty }); const e = document.getElementById('desk-file'); if (e) e.innerHTML = deskFileLabel(); }
        const deskFileLabel = () => `${esc(desk.name || 'Proyecto sin guardar')}${desk.dirty ? ' <span class="text-amber-400">●</span>' : ''}`;
        const deskRemember = () => { try { localStorage.setItem(DESK_LAST, desk.path || ''); } catch (e) { } };
        function deskChanged() { // lo llama dbSave en cada guardado interno
            if (!DESK || desk.loading) return;
            desk.dirty = true; deskState();
            if (desk.path) { clearTimeout(desk.timer); desk.timer = setTimeout(() => deskSave(), 1200); }
        }
        const deskSafeName = s => String(s || 'Proyecto').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Proyecto';
        async function deskSave(closeAfter) {
            if (!DESK) return false;
            clearTimeout(desk.timer);
            if (!desk.path) return deskSaveAs(closeAfter);
            try {
                const r = await DESK.save(desk.path, Store.exportText());
                desk.path = r.path; desk.name = r.name; desk.dirty = false; deskState(); deskRemember();
                if (closeAfter) DESK.closeNow();
                return true;
            } catch (e) { toast('No se pudo guardar el archivo: ' + ((e && e.message) || e)); return false; }
        }
        async function deskSaveAs(closeAfter) {
            if (!DESK) return false;
            const r = await DESK.saveAs(Store.exportText(), desk.name || deskSafeName(cur() && cur().title) + '.pbs.json');
            if (!r) return false;
            desk.path = r.path; desk.name = r.name; desk.dirty = false; deskState(); deskRemember();
            toast('Proyecto guardado: ' + r.name);
            if (closeAfter) DESK.closeNow();
            return true;
        }
        // Abre un archivo de proyecto (con diálogo si no se indica ruta)
        async function deskOpen(p, opts = {}) {
            if (!DESK) return false;
            if (desk.dirty && !opts.force) { uiConfirm('Hay cambios sin guardar en el archivo del proyecto actual (siguen en la copia interna). ¿Abrir otro proyecto igualmente?', () => deskOpen(p, { force: true })); return false; }
            let r;
            try { r = await DESK.open(p || ''); } catch (e) { toast('No se pudo abrir: ' + ((e && e.message) || e)); return false; }
            if (!r) return false;
            let o = null; try { o = JSON.parse(r.text); } catch (e) { }
            desk.loading = true; const ok = !!o && applyImport(o); desk.loading = false;
            if (!ok) { toast('«' + r.name + '» no es un proyecto de PBS Dashboard válido.'); return false; }
            desk.path = r.path; desk.name = r.name; desk.dirty = false; deskState(); deskRemember();
            return true;
        }
        function deskNew(force) {
            if (!DESK) return;
            if (desk.dirty && !force) { uiConfirm('Hay cambios sin guardar en el archivo del proyecto actual (siguen en la copia interna). ¿Crear un proyecto nuevo igualmente?', () => deskNew(true)); return; }
            desk.loading = true;
            Store.backup(JSON.stringify(DB));
            const d = mkDash({ title: 'Nuevo proyecto' });
            DB = { current: d.id, list: [d] };
            dbSave(); loadDash(d.id); goHome();
            desk.loading = false;
            desk.path = ''; desk.name = ''; desk.dirty = false; deskState(); deskRemember();
            openWizard();
        }
        function deskExportCsv() { persist(); saveFile(deskSafeName(cur() && cur().title) + '-' + today() + '.csv', document.getElementById('csv-input').value); }
        // Bloque de la pestaña DATOS en escritorio (sustituye al «archivo vinculado» del navegador)
        function deskDataHTML(bt) {
            return `<div class="text-xs text-slate-400">Proyecto: <b id="desk-file" class="text-slate-200">${deskFileLabel()}</b>${desk.path ? ` <span class="font-mono text-[10px] text-slate-500 break-all">${esc(desk.path)}</span>` : ''}</div>
                <div class="text-xs text-slate-400">En la app de escritorio el proyecto se guarda en su archivo .pbs.json (Archivo → Guardar), con guardado automático una vez guardado. Se conserva la versión anterior como .bak.</div>
                <div class="flex flex-wrap gap-2"><button onclick="deskOpen()" class="${bt('border-cyan-600 text-cyan-300')}">ABRIR…</button><button onclick="deskSave()" class="${bt('border-slate-600 text-slate-200')}">GUARDAR</button><button onclick="deskSaveAs()" class="${bt('border-slate-600 text-slate-200')}">GUARDAR COMO…</button></div>`;
        }
        if (DESK) {
            document.documentElement.classList.add('is-desktop');
            DESK.onMenu((cmd, arg) => {
                const acts = { new: () => deskNew(), open: () => deskOpen(), 'open-path': () => deskOpen(arg), save: () => deskSave(), 'save-as': () => deskSaveAs(), 'save-then-close': () => deskSave(true), 'export-csv': deskExportCsv, manual: () => openManual(), validate: () => openValidation(), wizard: () => openWizard(), theme: () => toggleTheme() };
                if (acts[cmd]) acts[cmd]();
            });
            // Al arrancar: archivo pedido desde el Finder, o el último proyecto si existe. Si el archivo es más reciente que la copia
            // interna (p. ej. editado en otro equipo) se carga; si no, se mantiene la copia interna y se marca como editado si difiere.
            (async function deskBoot() {
                for (let k = 0; k < 100 && !(DB && DB.list && DB.list.length); k++) await new Promise(r => setTimeout(r, 50));
                const pending = await DESK.pending();
                desk.loading = false;
                if (pending) { await deskOpen(pending, { force: true }); return; }
                let last = ''; try { last = localStorage.getItem(DESK_LAST) || ''; } catch (e) { }
                if (!last || !(await DESK.recents()).includes(last)) { deskState(); return; }
                try {
                    const r = await DESK.open(last), o = JSON.parse(r.text), fileAt = +(o.savedAt || (o.db && o.db.savedAt) || 0);
                    desk.path = r.path; desk.name = r.name;
                    if (fileAt > (+DB.savedAt || 0)) { desk.loading = true; applyImport(o); desk.loading = false; desk.dirty = false; }
                    else desk.dirty = r.text !== Store.exportText() && JSON.stringify((o.db || o).list) !== JSON.stringify(DB.list);
                } catch (e) { desk.path = ''; desk.name = ''; }
                deskState();
            })();
        }
