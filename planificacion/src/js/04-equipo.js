        // Las personas que ya figuran como responsables en la PBS pasan a estar disponibles para asignarlas como recursos
        function ensureTeam() {
            const names = new Set(team.map(m => m.name));
            let add = 0;
            Object.values(globalNodes).forEach(n => [n.owner, ...n.team, ...n.tasks.map(t => t.o)].forEach(x => {
                if (x && x !== SUBC && !String(x).startsWith('Contratación · ') && !names.has(x)) { names.add(x); team.push({ name: x, role: '' }); add++; }
            }));
            if (add) teamSave();
        }
        function teamLoad() { team = cur().team; }
        function teamSave() { cur().team = team; dbSave(); }
        function ownerSelect(cur, oc, cls) {
            const names = team.map(m => m.name);
            const all = [SUBC].concat(cur && cur !== SUBC && !names.includes(cur) ? [cur] : [], names);
            return `<select onchange="${oc}" class="${cls}"><option value="">— sin asignar —</option>${all.map(x => `<option value="${esc(x)}" ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
        }
        function redraw() { refreshTree(); if (currentRoot && selectedId) renderDashboard(selectedId, true); }
        function openTeam() { toggleModal(true); showTab('team'); }
        function closeTeam() { toggleModal(false); }
        function renderTeam() {
            document.getElementById('team-csv').value = teamCsvText();
            document.getElementById('team-body').innerHTML = team.length ? team.map((m, i) => `
                <div class="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded p-2 text-xs">
                    <input value="${esc(m.name)}" onchange="renameMember(${i}, this.value)" title="Nombre (al cambiarlo se actualiza en todas sus asignaciones)" aria-label="Nombre" class="flex-1 min-w-0 bg-transparent border border-transparent hover:border-slate-700 focus:border-cyan-500 rounded px-1 text-white font-bold focus:outline-none">
                    <input value="${esc(m.role)}" onchange="setMemberRole(${i}, this.value)" title="Rol" aria-label="Rol" class="w-32 min-w-0 bg-transparent border border-transparent hover:border-slate-700 focus:border-cyan-500 rounded px-1 text-slate-400 focus:outline-none">
                    <button onclick="delMember(${i})" class="text-slate-500 hover:text-red-400" title="Quitar">✕</button>
                </div>`).join('') : '<div class="text-slate-500 text-xs italic">Aún no hay personas en el equipo.</div>';
        }
        function addMember() {
            const nm = clean(document.getElementById('tm-name').value), role = clean(document.getElementById('tm-role').value);
            if (!nm || team.some(m => m.name === nm)) return;
            team.push({ name: nm, role });
            teamSave();
            document.getElementById('tm-name').value = '';
            document.getElementById('tm-role').value = '';
            renderTeam(); redraw();
        }
        // Cambiar el nombre de una persona actualiza todas sus referencias: responsable y equipo de nodos,
        // responsable (o track record) de tareas y recursos, dedicaciones y «realizada por» de la planificación
        function renameRefs(oldN, newN) {
            let k = 0;
            Object.values(globalNodes).forEach(n => {
                if (n.owner === oldN) { n.owner = newN; k++; }
                if ((n.team || []).includes(oldN)) { n.team = [...new Set(n.team.map(x => x === oldN ? newN : x))]; k++; }
                n.tasks.forEach(t => { if (t.o === oldN) { t.o = newN; k++; } });
            });
            Object.values(cur().nodePlans || {}).forEach(arr => arr.forEach(i => {
                if ((i.res || []).includes(oldN)) { i.res = [...new Set(i.res.map(x => x === oldN ? newN : x))]; k++; }
                if (i.alloc && oldN in i.alloc) { i.alloc[newN] = i.alloc[oldN]; delete i.alloc[oldN]; }
                if (i.by === oldN) { i.by = newN; k++; }
            }));
            return k;
        }
        function renameMember(i, value) {
            const m = team[i], nw = clean(value), old = m && m.name;
            if (!m || nw === old) return;
            if (!nw) { toast('El nombre no puede quedar vacío.'); renderTeam(); return; }
            if (team.some((x, j) => j !== i && x.name === nw)) { toast(`Ya hay una persona llamada «${nw}» en el equipo.`); renderTeam(); return; }
            m.name = nw;
            const k = renameRefs(old, nw);
            teamSave(); persist(); dbSave(); renderTeam(); redraw();
            if (planMode) refreshPlanView();
            toast(`«${old}» → «${nw}»: ${k} asignación(es) actualizada(s).`);
        }
        function setMemberRole(i, value) { if (!team[i]) return; team[i].role = clean(value); teamSave(); dbSave(); renderTeam(); }
        // Quita a una persona de las actividades de esos nodos (recurso y dedicación). La actividad de una tarea que se queda
        // sin nadie no vuelve a tomar al responsable.
        function quitarDePlan(nm, nodes) {
            const ids = new Set(nodes.map(n => n.id));
            planItems().forEach(i => { if (!ids.has(i.nodeId) || !(i.res || []).includes(nm)) return;
                i.res = i.res.filter(x => x !== nm); if (i.alloc) delete i.alloc[nm];
                if (i.tk && !i.res.some(r => !isHire(r) && !isSub(r))) i.sinRec = true; });
        }
        function delMember(i) {
            const nm = team[i].name;
            const finish = () => {
                team = team.filter(m => m.name !== nm);
                teamSave();
                Object.values(globalNodes).forEach(n => { n.team = n.team.filter(x => x !== nm); });
                quitarDePlan(nm, Object.values(globalNodes));
                persist(); renderTeam(); redraw();
            };
            if (!affectedBy(nm, Object.values(globalNodes)).length) return finish();
            openReassign({ nm, nodes: Object.values(globalNodes), title: `Quitar a ${nm} del equipo del área`, candidates: team.map(m => m.name).filter(x => x !== nm), after: finish });
        }
        function affectedBy(nm, nodes) {
            const items = [];
            nodes.forEach(n => {
                if (n.owner === nm) items.push({ n, txt: `Responsable del nodo «${n.name}»` });
                n.tasks.forEach((t, ti) => { if (t.o === nm) items.push({ n, ti, txt: `Tarea «${t.text}» · en «${n.name}»` }); });
            });
            return items;
        }
        // Al desactivar a alguien de un nivel, se muestran sus asignaciones por debajo para reasignarlas
        function toggleTeam(id, idx) {
            const n = globalNodes[id], nm = team[idx] && team[idx].name;
            if (!n || !nm) return;
            if (!n.team.includes(nm)) return update(id, x => { x.team.push(nm); });
            const drop = () => { quitarDePlan(nm, allNodes(n)); update(id, x => { x.team = x.team.filter(y => y !== nm); }); };
            if (!affectedBy(nm, allNodes(n)).length) return drop();
            openReassign({ nm, nodes: allNodes(n), title: `Quitar a ${nm} de «${n.name}»`, candidates: n.team.filter(y => y !== nm), after: drop });
        }
        let pendingRs = null;
        function openReassign(o) {
            const items = affectedBy(o.nm, o.nodes);
            pendingRs = { items, after: o.after };
            document.getElementById('rs-title').textContent = o.title;
            document.getElementById('rs-body').innerHTML = `<div class="text-xs text-slate-400 mb-2">${esc(o.nm)} tiene ${items.length} asignación(es) por debajo de este nivel. Reasígnalas o déjalas sin responsable para evitar incoherencias:</div>`
                + items.map(it => `<div class="text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded p-2">${esc(it.txt)}</div>`).join('');
            document.getElementById('rs-target').innerHTML = '<option value="">— dejar sin asignar —</option>' + o.candidates.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
            document.getElementById('reassign-modal').classList.remove('hidden');
        }
        function closeReassign() { pendingRs = null; document.getElementById('reassign-modal').classList.add('hidden'); }
        function confirmReassign() {
            if (!pendingRs) return;
            const to = document.getElementById('rs-target').value, f = pendingRs.after;
            pendingRs.items.forEach(it => { if (it.ti === undefined) it.n.owner = to; else it.n.tasks[it.ti].o = to; });
            closeReassign();
            f();
        }
        const TAB = 'px-4 py-2 rounded text-xs font-bold border';
        function initResizer() {
            const aside = document.getElementById('tree-container'), rz = document.getElementById('resizer');
            const saved = parseInt(storeGet('pbs_tree_w'));
            aside.style.width = saved ? saved + 'px' : (window.innerWidth < 768 ? '9.5rem' : '20rem');
            let drag = false;
            rz.addEventListener('pointerdown', e => { drag = true; rz.setPointerCapture(e.pointerId); e.preventDefault(); });
            rz.addEventListener('pointermove', e => {
                if (!drag) return;
                const w = Math.min(Math.max(e.clientX - aside.getBoundingClientRect().left, 110), Math.min(640, window.innerWidth - 120));
                aside.style.width = w + 'px';
            });
            const end = () => { if (drag) { drag = false; storeSet('pbs_tree_w', String(parseInt(aside.style.width))); } };
            rz.addEventListener('pointerup', end);
            rz.addEventListener('pointercancel', end);
        }
