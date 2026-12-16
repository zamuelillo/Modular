        // ---------- Configuración dentro de Vértice: una sola pantalla ----------
        // Fuera de Vértice, Configuración conserva sus pestañas (dashboards, equipo, proveedores…). Dentro, el equipo, los
        // proveedores y el proyecto son del motor: aquí se ve el estado de la PBS, se importa y exporta, se editan las
        // familias, se gestionan los productos del proyecto (varios productos en la misma PBS) y, plegado, lo avanzado.
        // Los controles de siempre (CSV, familias, copias) se mueven a esta pantalla: mismos ids y mismas funciones.
        function vxCfgMontar() {
            if (document.getElementById('vx-config')) return;
            const tabs = document.getElementById('tab-base')?.parentElement, sub = document.getElementById('cfg-sub');
            if (!tabs) return;
            const B = 'px-4 py-2 rounded text-xs font-bold', P = B + ' bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-900/50', S = B + ' border border-slate-600 text-slate-200 hover:bg-slate-700';
            const H = 'text-xs font-bold text-slate-400 uppercase tracking-widest';
            const sec = (k, t, extra = '') => `<details data-vx-sec="${k}" class="bg-slate-900/60 border border-slate-700 rounded ${extra}"><summary class="cursor-pointer select-none px-3 py-2 text-xs font-bold text-slate-300">${t}</summary><div class="px-3 pb-3 flex flex-col gap-3" data-vx-cuerpo></div></details>`;
            tabs.insertAdjacentHTML('afterend', `<div id="vx-config" class="flex flex-col gap-4">
                <div class="flex flex-wrap items-start justify-between gap-4 bg-slate-900 border border-slate-700 rounded p-4">
                    <div class="min-w-0 flex flex-col gap-1" data-vx-config="resumen"></div>
                    <div class="flex flex-wrap gap-2 items-start">
                        <button onclick="toggleModal(false);openImport()" data-importar class="${P}">⇪ Importar…</button>
                        <button onclick="toggleModal(false);pedirPasarSueltas()" data-pasar-sueltas class="${S}" title="Las actividades que no son tareas de ningún nodo pasan a tareas de su nodo, con el mismo ID">Pasar actividades sueltas a tareas</button>
                        <details class="relative" data-exportar><summary class="${S} list-none cursor-pointer select-none">⇩ Exportar ▾</summary>
                            <div class="absolute right-0 z-40 mt-1 flex flex-col bg-slate-800 border border-slate-600 rounded shadow-lg min-w-[13rem] py-1 text-xs">
                                <button onclick="this.closest('details').open=false;saveFile('pbs-' + today() + '.csv', document.getElementById('csv-input').value)" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200">CSV de la PBS</button>
                                <button onclick="this.closest('details').open=false;exportPlanCsv(null)" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200">CSV de la planificación</button>
                                <button onclick="this.closest('details').open=false;exportPlanPdf(null)" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200">PDF del Gantt</button>
                                <button onclick="this.closest('details').open=false;exportPlanProject(null)" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200">Microsoft Project (XML)</button>
                                <button onclick="this.closest('details').open=false;exportBackup()" class="text-left px-3 py-1.5 hover:bg-slate-700 text-slate-200">Copia completa (.json)</button>
                            </div></details>
                    </div>
                </div>
                <div class="flex flex-col gap-2"><div class="flex flex-wrap items-center justify-between gap-2"><span class="${H}">Productos del proyecto</span>
                    <button data-vx-alta onclick="vxCfgAlta()" class="${S}">+ Añadir producto</button></div>
                    <div class="overflow-x-auto"><table class="w-full text-xs"><thead><tr class="text-left text-slate-500"><th class="py-1 pr-2 font-normal">Producto</th><th class="py-1 pr-2 font-normal">Responsable</th><th class="py-1 pr-2 font-normal">Familia</th><th class="py-1 pr-2 font-normal text-right">Nodos</th><th class="py-1 font-normal text-center" title="Desactivado: no se ve en el dashboard ni cuenta en el portfolio (sigue en la PBS)">Activo</th></tr></thead>
                    <tbody data-vx-config="productos"></tbody></table></div></div>
                <div class="flex flex-col gap-2"><span class="${H}">Familias de producto</span><div class="text-[11px] text-slate-500">Agrupan las tarjetas del dashboard, en este orden. Al renombrar una se actualizan sus nodos.</div><div data-vx-config="familias" class="flex flex-col gap-2"></div></div>
                <div data-vx-config="equipo" class="flex flex-wrap items-center gap-3 text-xs text-slate-300 border-t border-slate-700 pt-3"></div>
                ${sec('historial', 'Historial: copias automáticas e importaciones')}
                ${sec('csv', 'Avanzado: CSV de la PBS')}
                ${sec('bloque', 'Acciones en bloque')}
            </div>`);
            const cuerpo = k => document.querySelector(`[data-vx-sec="${k}"] [data-vx-cuerpo]`);
            // Familias: la lista y la fila de alta del panel «Cabecera»
            const fams = document.querySelector('[data-vx-config="familias"]');
            fams.appendChild(document.getElementById('fr-fams'));
            fams.appendChild(document.getElementById('fr-new').parentElement);
            // Historial: el cuerpo de «Datos» (almacenamiento, copias, registro de importaciones)
            cuerpo('historial').appendChild(document.getElementById('data-body'));
            // Avanzado: el CSV tal como está (solo lectura) y sus errores
            const csv = document.getElementById('csv-input');
            csv.classList.remove('h-72'); csv.classList.add('h-48');
            cuerpo('csv').append(csv, document.getElementById('csv-err'));
            // Acciones en bloque: cargar el ejemplo y vaciar (Administrador o superusuario)
            const blq = cuerpo('bloque');
            blq.insertAdjacentHTML('beforeend', '<p class="text-[11px] text-slate-400">Sustituyen o borran toda la PBS del proyecto. Antes se guarda una copia automática (ver Historial).</p><div class="flex flex-wrap gap-4" data-vx-bloque></div>');
            blq.querySelector('[data-vx-bloque]').append(document.getElementById('base-ejemplo'), document.getElementById('base-vaciar'));
            tabs.classList.add('vx-hide'); if (sub) sub.classList.add('vx-hide');
        }
        function vxCfgResumen() {
            const d = cur(), ns = Object.values(globalNodes), prods = ns.filter(n => /^product$/i.test(n.type));
            const tareas = ns.reduce((s, n) => s + (n.tasks || []).length, 0), hitos = ns.reduce((s, n) => s + (n.milestones || []).length, 0);
            let acts = 0; try { acts = planItems().length; } catch (e) { }
            const pl = (k, a, b) => `${k} ${k === 1 ? a : b}`;
            const imp = ((d && d.importaciones) || []).slice(-1)[0];
            const cuando = t => { try { return new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }); } catch (e) { return ''; } };
            const est = !vxLinked() ? ['solo en este equipo', 'text-amber-400'] : VX.estado === 'error' ? ['error al guardar', 'text-red-400'] : vxPending(d) ? ['cambios por publicar', 'text-amber-300'] : ['en la carpeta del proyecto ✓', 'text-green-400'];
            return `<div class="text-xs font-bold text-slate-400 uppercase tracking-widest">PBS del proyecto</div>
                <div class="text-sm text-slate-200">${vxLinked() && VX.rev ? `publicada <b>r${esc(VX.rev)}</b>${VX.ultimo ? ' · ' + esc(cuando(VX.ultimo)) : ''} · ` : ''}<span class="${est[1]}">${est[0]}</span></div>
                <div class="text-xs text-slate-300">${[pl(prods.length, 'producto', 'productos'), pl(ns.length, 'nodo', 'nodos'), pl(tareas, 'tarea', 'tareas'), pl(acts, 'actividad', 'actividades'), pl(hitos, 'hito', 'hitos')].join(' · ')}</div>
                <div class="text-[11px] text-slate-500">${imp ? `Última importación: ${esc(cuando(imp.cuando))}${imp.quien ? ' · ' + esc(imp.quien) : ''}${imp.fichero ? ' · ' + esc(imp.fichero) : ''}` : 'Sin importaciones registradas.'}</div>`;
        }
        function vxCfgProductos() {
            const prods = Object.values(globalNodes).filter(n => /^product$/i.test(n.type)), w = vxCanWrite();
            if (!prods.length) return '<tr><td colspan="5" class="py-2 text-slate-500 italic">Todavía no hay productos en la PBS.</td></tr>';
            return prods.map(n => {
                const puede = w || vxOwner(n.id), cnt = allNodes(n).length;
                return `<tr data-vx-prod="${esc(n.id)}" class="border-t border-slate-800${n.inactive ? ' opacity-60' : ''}">
                    <td class="py-1.5 pr-2"><button data-vx-abrir onclick="vxCfgAbrir('${esc(n.id)}')" class="text-left text-cyan-300 hover:text-cyan-200 font-bold">${esc(n.name)}</button> <span class="font-mono text-[10px] text-slate-500">${esc(n.id)}</span></td>
                    <td class="py-1.5 pr-2 text-slate-300">${esc(n.owner || '—')}</td>
                    <td class="py-1.5 pr-2 text-slate-400">${esc(n.family || '—')}</td>
                    <td class="py-1.5 pr-2 text-right text-slate-300">${cnt}</td>
                    <td class="py-1.5 text-center"><input type="checkbox" class="accent-cyan-500" aria-label="Activo: ${esc(n.name)}" ${n.inactive ? '' : 'checked'} ${puede ? '' : 'disabled title="Lo cambia el responsable del producto o quien edita toda la PBS"'} onchange="vxCfgActivo('${esc(n.id)}', this.checked)"></td></tr>`;
            }).join('');
        }
        function vxCfgActivo(id, activo) {
            if (!(vxCanWrite() || vxOwner(id))) { toast('Solo el responsable del producto o quien edita toda la PBS lo activa o desactiva.'); return renderVxConfig(); }
            setField(id, 'inactive', !activo); renderVxConfig();
        }
        function vxCfgAbrir(id) { toggleModal(false); openProduct(id); }
        function vxCfgAlta() {
            if (!vxCanWrite()) { toast('Añadir productos es de quien edita la PBS (Técnico, Responsable o Administrador de Planificación).'); return; }
            toggleModal(false); openNewNode('');
        }
        function renderVxConfig() {
            vxCfgMontar();
            const q = k => document.querySelector(`[data-vx-config="${k}"]`);
            q('resumen').innerHTML = vxCfgResumen();
            q('productos').innerHTML = vxCfgProductos();
            const n = ((cur() && cur().team) || []).length;
            q('equipo').innerHTML = `<span><b>Equipo:</b> ${n} ${n === 1 ? 'persona' : 'personas'} del registro del proyecto. Altas, bajas, nombres y perfil profesional se gestionan fuera de la PBS.</span><button onclick="vxUsuarios()" class="text-cyan-400 hover:text-cyan-300 underline">Usuarios y roles ↗</button>`;
            renderFrame(); renderData();
            const b = puedeBloque(null);
            document.querySelector('[data-vx-sec="bloque"]').classList.toggle('hidden', !b);
            ['base-ejemplo', 'base-vaciar'].forEach(id => document.getElementById(id)?.classList.remove('hidden'));
            ['base', 'team', 'prov', 'data', 'frame', 'dash'].forEach(k => document.getElementById('panel-' + k)?.classList.add('hidden'));
            const v = document.getElementById('app-ver'); if (v && VX.version) v.textContent = 'Vértice ' + VX.version;
        }
        {
            showTab = function (t) { renderVxConfig(); };
            import('../../motor/version.js').then(m => { VX.version = m.VERSION_VERTICE; const v = document.getElementById('app-ver'); if (v) v.textContent = 'Vértice ' + VX.version; }).catch(() => { });
        }
