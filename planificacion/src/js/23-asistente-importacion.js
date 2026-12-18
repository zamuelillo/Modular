        // ---------- Asistente único de importación (2.0.31) ----------
        // Archivo → Alcance → Revisión → Aplicar. Sustituye a «Importar datos», «Importación guiada», «Generar / importar»
        // e «Importar de Project». Lo que queda fuera del alcance no se toca (se avisa). Cada importación se anota.
        let asi = null;
        const ASI_PASOS = ['Archivo', 'Alcance', 'Revisión'];
        const PBS_CAMPOS = [['parent', 'Padre'], ['type', 'Tipo'], ['name', 'Nombre'], ['owner', 'Responsable'], ['status', 'Estado'], ['start', 'Inicio'], ['due', 'Fin'], ['budget', 'Presupuesto'], ['progress', 'Avance'], ['spent', 'Gastado']];
        // Columna del CSV → campos del nodo / de la tarea
        const ASI_NODO = { trl: ['trl'], budget: ['budget'], status: ['status'], milestones: ['milestones'], family: ['family'], owner: ['owner'], team: ['team'], start: ['start'], due: ['due'], rdi: ['rdi'], spent: ['spent'], weight: ['weight'], desc: ['desc'], active: ['inactive'], type: ['type'] };
        const ASI_TAREA = { budget: ['b'], owner: ['o'], start: ['s'], due: ['e'], spent: ['ac'], weight: ['w'], progress: ['pr', 'done'] };
        function asiTipo(texto) {
            const t = String(texto || '').replace(/^﻿/, '').trim();
            if (!t) return null;
            if (/<Project[\s>]/.test(t)) return 'project';
            const head = (csvRows(t.split('\n')[0], detectSep(t))[0] || { cells: [] }).cells.map(h => fold(h).replace(/[^a-z0-9]/g, ''));
            const padre = head.some(k => ['parentid', 'parent', 'padre', 'idpadre', 'codigopadre', 'nodopadre'].includes(k));
            if (!padre && head[0] === 'id' && head.some(k => ['duration', 'duracion', 'predecessors', 'node'].includes(k))) return 'plan';
            if (padre && head.some(k => ['id', 'codigo', 'code'].includes(k))) return 'pbs';
            return null;
        }
        function openImport(scopeId) {
            const al = alcancesBloque();
            if (!al.length) return negarBloque();
            const pre = scopeId && globalNodes[scopeId] && puedeBloque(scopeId) ? scopeId : al[0].id;
            asi = { paso: 0, tipo: null, texto: '', fichero: '', alcance: pre, nodoIni: scopeId || null, modo: 'anadir', sub: true, pmodo: 'nodos', rev: null, err: '' };
            asiPintar();
            document.getElementById('asi-modal').classList.remove('hidden');
        }
        function closeImport() { const m = document.getElementById('asi-modal'); if (m) m.classList.add('hidden'); asi = null; }
        function asiCargar(texto, fichero) {
            const tipo = asiTipo(texto);
            if (!tipo) { asi.err = 'No se reconoce el formato: debe ser un CSV de la PBS (con ID y Parent_ID), un CSV de planificación (ID;Name;Type;Start;Duration…) o un XML de Microsoft Project.'; asiPintar(); return false; }
            if (tipo === 'project') { try { const px = leerMspdi(texto); if (!px.tareas.length) throw new Error('el fichero no tiene tareas.'); asi.px = px; } catch (e) { asi.err = 'No se puede leer el XML: ' + e.message; asiPintar(); return false; } }
            Object.assign(asi, { tipo, texto, fichero: fichero || 'texto pegado', err: '', paso: 1 });
            if (tipo === 'pbs' || tipo === 'project') asi.modo = 'sustituir';
            asiPintar(); return true;
        }
        function asiArchivo(inp) {
            const f = inp.files && inp.files[0]; if (!f) return; inp.value = '';
            const r = new FileReader(); r.onload = () => asiCargar(decodeText(r.result), f.name); r.readAsArrayBuffer(f);
        }
        function asiGenerar() { Object.assign(asi, { tipo: 'generar', texto: '', fichero: 'tareas de la PBS', err: '', paso: 1, modo: 'anadir' }); if (!asi.alcance) asi.alcance = asi.nodoIni || (treeRoots[0] && treeRoots[0].id); asiPintar(); }
        function asiSet(k, v) { asi[k] = v; if (asi.paso === 2) asi.rev = asiRevisar(); asiPintar(); }
        function asiIr(p) {
            if (p === 2) { if (asi.tipo === 'generar' && !asi.alcance) { asi.err = 'Elige un nodo.'; asiPintar(); return; } asi.rev = asiRevisar(); }
            asi.paso = p; asi.err = ''; asiPintar();
        }
        // Nodos de la rama del alcance (null = toda la PBS)
        const asiRama = id => new Set((id && globalNodes[id] ? allNodes(globalNodes[id]) : treeRoots.flatMap(allNodes)).map(n => n.id));
        // Filas comparables de una PBS (nodos y tareas), por ID
        function asiFilas(nodes, ids) {
            const m = new Map();
            nodes.forEach(n => {
                if (ids && !ids.has(n.id)) return;
                m.set(n.id, { tarea: false, parent: n.parentId || '', type: n.type, name: n.name, owner: n.owner || '', status: n.status || '', start: n.start || '', due: n.due || '', budget: '', progress: '', weight: n.weight ?? '', spent: n.spent || '' });
                n.tasks.forEach(t => m.set(t.id, { tarea: true, parent: n.id, type: 'Task', name: t.text, owner: t.o || '', status: '', start: t.s || '', due: t.e || '', budget: t.b ? String(t.b) : '', progress: String(t.pr || 0), weight: String(r4(t.w)), spent: t.ac ? String(t.ac) : '' }));
            });
            return m;
        }
        // Qué entra de un CSV de la PBS con alcance de nodo: la rama del nodo (sus nodos y los nuevos que cuelgan de ella)
        function asiAceptados(r, S) {
            const rama = asiRama(S), ok = new Set();
            // tareas de un nodo de la rama que no viene en el fichero: el nodo se queda como está, con esas tareas
            let fuera = 0;
            Object.entries(r.externas || {}).forEach(([pid, ts]) => {
                if (!rama.has(pid)) { fuera += ts.length; return; }
                const n = globalNodes[pid]; r.nodes[pid] = Object.assign({}, n, { tasks: ts, children: [], team: n.team.slice(), milestones: n.milestones.slice() }); normW(ts);
            });
            r.externas = {};
            // columnas que no trae el fichero: en una rama se conserva lo que hay (toda la PBS se carga tal cual, como siempre)
            if (!S) { const ok = new Set(Object.keys(r.nodes)); return { ok, fuera: 0, rama }; }
            const cols = r.cols || new Set(), tareaDe = new Map(Object.values(globalNodes).flatMap(n => n.tasks.map(t => [t.id, t])));
            Object.values(r.nodes).forEach(n => {
                const o = globalNodes[n.id];
                if (o) Object.entries(ASI_NODO).forEach(([c, ks]) => { if (!cols.has(c)) ks.forEach(k => { n[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; }); });
                n.tasks.forEach(t => { const x = tareaDe.get(t.id); if (x) Object.entries(ASI_TAREA).forEach(([c, ks]) => { if (!cols.has(c)) ks.forEach(k => { t[k] = x[k]; }); }); });
            });
            const fileNodes = Object.values(r.nodes);
            let cambio = true;
            while (cambio) {
                cambio = false;
                fileNodes.forEach(n => {
                    if (ok.has(n.id)) return;
                    const dentro = n.id === S || rama.has(n.id) || (!globalNodes[n.id] && (ok.has(n.parentId) || rama.has(n.parentId)));
                    if (dentro) { ok.add(n.id); cambio = true; }
                });
            }
            fileNodes.forEach(n => {
                if (!ok.has(n.id)) { fuera += 1 + n.tasks.length; return; }
                // una tarea que hoy está en otra rama no se trae aquí
                n.tasks = n.tasks.filter(t => { const o = Object.values(globalNodes).find(x => x.tasks.some(y => y.id === t.id)); if (o && !rama.has(o.id)) { fuera++; return false; } return true; });
                // el nodo del alcance conserva su padre; un nodo de la rama no puede salir de ella
                if (n.id === S) n.parentId = globalNodes[S].parentId || null;
                else if (!ok.has(n.parentId) && !rama.has(n.parentId)) n.parentId = (globalNodes[n.id] || {}).parentId || S;
            });
            return { ok, fuera, rama };
        }
        // Qué cambia en una actividad que ya existe si se sustituye por la fila del fichero
        function asiCamposAct(o, i) {
            const ms = i.type === 'ms', rs = x => (x.res || []).map(n => n + (allocOf(x, n) < 100 ? ':' + allocOf(x, n) : '')).join('|');
            return [['Nombre', cleanText(o.name), cleanText(i.name)], ['Inicio', o.start || '', i.start || ''], !ms && ['Duración', String(+o.dur || 1), String(i.dur)],
                ['Predecesoras', predOut(o.pred || []), predOut(i.pred || [])], !ms && ['Recursos', rs(o), rs(i)], !ms && ['Avance', String(o.pr || 0), String(i.pr || 0)]]
                .filter(c => c && c[1] !== c[2]);
        }
        // Estructura que se va a cargar, en árbol: cada fila { nivel, clase: nodo|tarea|act|hito, id, name, estado, det }.
        // estado: nuevo, sustituye, duplica, igual (viene y no cambia), borra (está y no viene) o nodo (solo da contexto).
        function asiArbol(rev, S) {
            const filas = [], est = new Map();
            rev.nuevos.forEach(x => x.id && est.set(x.id, { estado: 'nuevo' }));
            rev.cambian.forEach(x => est.set(x.id, { estado: 'sustituye', det: x.campos }));
            rev.duplican.forEach(x => est.set(x.id, { estado: 'duplica', det: x.con ? `ya hay «${x.name}» con el ID ${x.con}` : `ya hay «${x.name}»` }));
            rev.iguales.forEach(x => est.set(x.id, { estado: 'igual' }));
            const borra = new Map();   // nodo → lo que se borra en él
            rev.borran.forEach(x => { const n = globalNodes[x.id], dueño = n ? n.parentId || '' : (Object.values(globalNodes).find(m => m.tasks.some(t => t.id === x.id)) || {}).id || (planItems().find(i => i.id === x.id) || {}).nodeId || '';
                (borra.get(dueño) || borra.set(dueño, []).get(dueño)).push({ id: x.id, name: x.name, nodo: !!n }); });
            const fila = (nivel, clase, id, name, e) => filas.push(Object.assign({ nivel, clase, id, name }, e || { estado: 'igual' }));
            const borrados = (id, nivel) => (borra.get(id) || []).forEach(b => fila(nivel, b.nodo ? 'nodo' : 'tarea', b.id, b.name, { estado: 'borra' }));
            if (asi.tipo === 'pbs') {
                const ns = Object.values(rev.r.nodes).filter(n => rev.ok.has(n.id)), hijos = new Map();
                ns.forEach(n => { const p = rev.ok.has(n.parentId) ? n.parentId : ''; (hijos.get(p) || hijos.set(p, []).get(p)).push(n); });
                const walk = (n, k) => { fila(k, 'nodo', n.id, n.name, est.get(n.id)); n.tasks.forEach(t => fila(k + 1, 'tarea', t.id, t.text, est.get(t.id))); borrados(n.id, k + 1); (hijos.get(n.id) || []).forEach(c => walk(c, k + 1)); };
                (hijos.get('') || []).forEach(n => walk(n, 0));
                return filas;
            }
            // planificación, actividades generadas y Project: el árbol de la PBS hasta los nodos que reciben algo
            const porNodo = new Map(), nuevosN = (rev.an && rev.an.nodosNuevos) || [], clase = i => i.type === 'ms' || i.ms ? 'hito' : 'act';
            const meter = (nodo, x) => (porNodo.get(nodo) || porNodo.set(nodo, []).get(nodo)).push(x);
            if (rev.an) rev.an.ops.forEach((o, k) => meter(o.nodo, { id: o.it ? o.it.id : 'nuevo-' + (k + 1), name: o.t.name, clase: clase(o), e: { estado: o.it ? 'sustituye' : 'nuevo' } }));
            else (rev.items || []).forEach(i => meter(i.nodeId, { id: i.id, name: i.name, clase: (planItems().find(x => x.id === i.id) || {}).tk ? 'tarea' : clase(i), e: est.get(i.id) }));
            borra.forEach((xs, nodo) => { if (!porNodo.has(nodo)) porNodo.set(nodo, []); });
            const lleva = new Set();   // nodos con algo debajo (y sus superiores)
            const subir = id => { for (let x = id, k = 0; x && !lleva.has(x) && k < 60; k++) { lleva.add(x); const n = globalNodes[x] || nuevosN.find(m => m.key === x); x = n && n.parentId; } };
            porNodo.forEach((xs, nodo) => subir(nodo));
            const walk = (id, name, k, nuevo) => {
                if (!lleva.has(id)) return;
                fila(k, 'nodo', id, name, { estado: nuevo ? 'nuevo' : 'nodo' });
                (porNodo.get(id) || []).forEach(x => fila(k + 1, x.clase, x.id, x.name, x.e));
                borrados(id, k + 1);
                const n = globalNodes[id]; (n ? n.children : []).forEach(c => walk(c.id, c.name, k + 1));
                nuevosN.filter(m => m.parentId === id).forEach(m => walk(m.key, m.name, k + 1, true));
            };
            const raiz = S && globalNodes[S] ? [globalNodes[S]] : treeRoots;
            raiz.forEach(n => walk(n.id, n.name, 0));
            nuevosN.filter(m => !m.parentId).forEach(m => walk(m.key, m.name, 0, true));
            return filas;
        }
        function asiRevisar() {
            const S = asi.alcance, rev = { nuevos: [], cambian: [], duplican: [], iguales: [], borran: [], fuera: 0, errores: [], avisos: [], resumen: '' };
            if (asi.tipo === 'pbs') {
                const r = analyzeCsv(asi.texto, { team, externos: S ? new Set(Object.keys(globalNodes)) : null });
                rev.errores = r.errors.map(e => (e.line ? 'Línea ' + e.line + ': ' : '') + e.msg);
                rev.avisos = r.warns.map(e => (e.line ? 'Línea ' + e.line + ': ' : '') + e.msg);
                if (rev.errores.length) return rev;
                const { ok, fuera, rama } = asiAceptados(r, S);
                rev.fuera = fuera; rev.r = r; rev.ok = ok;
                const ant = asiFilas(Object.values(globalNodes), rama), nue = asiFilas(Object.values(r.nodes), ok);
                if (S && !ok.has(S)) { ant.delete(S); globalNodes[S].tasks.forEach(t => ant.delete(t.id)); }   // sin la fila del nodo del alcance, el nodo (y sus tareas) se queda como está
                nue.forEach((v, id) => {
                    const a = ant.get(id);
                    if (!a) { rev.nuevos.push({ id, name: v.name, tarea: v.tarea }); return; }
                    const derivadas = !v.tarea && (globalNodes[id].tasks.length || (r.nodes[id] || { tasks: [] }).tasks.length);   // fechas y avance del nodo salen de sus tareas
                    const campos = PBS_CAMPOS.filter(([k]) => String(a[k]) !== String(v[k]) && !(a.tarea && k === 'type') && !(derivadas && ['start', 'due'].includes(k))).map(([k, l]) => [l, a[k], v[k]]);
                    (campos.length ? rev.cambian : rev.iguales).push({ id, name: v.name, campos, tarea: v.tarea });
                });
                ant.forEach((v, id) => { if (!nue.has(id)) rev.borran.push({ id, name: v.name, tarea: v.tarea }); });
            } else if (asi.tipo === 'plan' || asi.tipo === 'generar') {
                const rama = asiRama(S), def = S || asi.nodoIni || (treeRoots[0] && treeRoots[0].id);
                let items = asi.tipo === 'plan' ? parsePlanCsv(asi.texto, def) : planFromNode(def, asi.sub).filter(i => !i.tk);
                if (S) { rev.fuera = items.filter(i => !rama.has(i.nodeId)).length; items = items.filter(i => rama.has(i.nodeId)); }
                rev.items = items;
                // Un ID que ya existe (tarea, hito o actividad) sustituye a ese elemento; uno nuevo con el nombre de algo que ya hay
                // en su nodo entraría como una segunda copia (se duplica); el resto es nuevo.
                const hay = {}; planItems().forEach(i => { hay[i.id] = i; });
                const enFichero = new Set(items.map(i => i.id)), sustituir = asi.modo === 'sustituir';
                items.forEach(i => {
                    const o = hay[i.id], nodo = (globalNodes[(o || i).nodeId] || {}).name;
                    if (o) { const campos = asiCamposAct(o, i); (campos.length ? rev.cambian : rev.iguales).push({ id: i.id, name: i.name, nodo, campos, tarea: !!o.tk }); return; }
                    const gemelo = (nodePlans()[i.nodeId] || []).find(x => !enFichero.has(x.id) && x.type === i.type && cleanText(x.name) === cleanText(i.name) && !(sustituir && !x.tk && !x.mk));
                    (gemelo ? rev.duplican : rev.nuevos).push({ id: i.id, name: i.name, nodo, con: gemelo && gemelo.id });
                });
                if (sustituir) {
                    const nodos = asi.tipo === 'generar' ? (asi.sub ? allNodes(globalNodes[def]) : [globalNodes[def]]).map(n => n.id) : [...new Set(items.map(i => i.nodeId))];
                    rev.nodos = nodos;
                    nodos.forEach(id => (nodePlans()[id] || []).filter(i => !i.tk && !i.mk && !enFichero.has(i.id)).forEach(i => rev.borran.push({ id: i.id, name: i.name })));
                }
                // Predecesoras que no están en ningún sitio y ciclos: se avisa antes de aplicar
                items.forEach(i => (i.pred || []).forEach(p => { if (!hay[p.id] && !enFichero.has(p.id)) rev.avisos.push(`«${i.id}» depende de «${p.id}», que no está ni en el fichero ni en la planificación: se ignora esa dependencia.`); }));
                const fuera = new Set((rev.borran || []).map(x => x.id)), mezcla = [...planItems().filter(x => !enFichero.has(x.id) && !fuera.has(x.id)), ...items];
                if (items.length && schedule({ start: cur().planStart || '', items: mezcla }).cyc) rev.avisos.push('Las predecesoras forman una dependencia circular: las fechas de las actividades del ciclo no serán fiables. Revisa la columna Predecessors.');
                if (!items.length && !sustituir) rev.errores.push(asi.tipo === 'plan' ? 'El CSV no contiene actividades del alcance.' : 'El nodo no tiene tareas ni subniveles de los que generar actividades.');
            } else if (asi.tipo === 'project') {
                const rama = asiRama(S), an = analizarProject(asi.px, { modo: asi.pmodo, nodo: S || asi.nodoIni || '' });
                if (S) {
                    const okNuevo = new Set(), dentro = k => rama.has(k) || okNuevo.has(k);
                    an.nodosNuevos = an.nodosNuevos.filter(x => { if (x.parentId && dentro(x.parentId)) { okNuevo.add(x.key); return true; } rev.fuera++; return false; });
                    const quedan = an.ops.filter(o => dentro(o.nodo));
                    rev.fuera += an.ops.length - quedan.length;
                    an.ops = quedan; an.ops.forEach(o => { o.pred = o.pred.filter(p => quedan.includes(p.q)); });
                    if (an.fest.length) { rev.avisos.push(`${an.fest.length} día(s) del calendario laboral no se importan: el calendario es de toda la PBS.`); an.fest = []; }
                    an.actualizar = an.ops.filter(o => o.it).length; an.crear = an.ops.length - an.actualizar;
                }
                rev.an = an; rev.avisos.push(...an.avisos);
                rev.nuevos = an.ops.filter(o => !o.it).map(o => ({ id: '', name: o.t.name }));
                rev.cambian = an.ops.filter(o => o.it).map(o => ({ id: o.it.id, name: o.it.name, campos: [] }));
                if (!an.ops.length && !an.fest.length && !an.nodosNuevos.length) rev.errores.push('No hay nada que importar en el alcance elegido.');
            }
            if (!rev.errores.length) rev.arbol = asiArbol(rev, S);
            rev.resumen = [rev.nuevos.length && `${rev.nuevos.length} nuevo(s)`, rev.cambian.length && `${rev.cambian.length} cambia(n)`, rev.duplican.length && `${rev.duplican.length} se duplica(n)`, rev.borran.length && `${rev.borran.length} se borra(n)`, rev.fuera && `${rev.fuera} fuera del alcance`].filter(Boolean).join(', ') || 'sin cambios';
            return rev;
        }
        function asiAplicar() {
            if (!asi || !asi.rev || asi.rev.errores.length) return false;
            const S = asi.alcance, rev = asi.rev;
            if (!puedeBloque(S)) return negarBloque();
            let ok = true;
            if (asi.tipo === 'pbs') ok = S ? fusionarPbs(rev, S) : (document.getElementById('csv-input').value = asi.texto, processData(true));
            else if (asi.tipo === 'plan' || asi.tipo === 'generar') aplicarActividades(rev.items, asi.modo === 'sustituir', rev.nodos || [], asi.tipo === 'generar');
            else if (asi.tipo === 'project') aplicarProject(rev.an);
            if (!ok) return false;
            const d = cur(), r = bloqueRol();
            d.importaciones = (d.importaciones || []).concat([{ quien: (r && r.nombre) || '', cuando: new Date().toISOString(), fichero: asi.fichero, tipo: asi.tipo, alcance: S ? (globalNodes[S] || {}).name || S : 'Toda la PBS', resumen: rev.resumen }]).slice(-50);
            dbSave();
            refreshPlanView();
            toast('Importado: ' + rev.resumen + '.');
            closeImport();
            return true;
        }
        // La rama del alcance se sustituye por lo que trae el fichero; lo demás de la PBS queda igual
        function fusionarPbs(rev, S) {
            const r = rev.r, ok = rev.ok, rama = asiRama(S), nuevo = {};
            const deFichero = Object.values(r.nodes).filter(n => ok.has(n.id)), fechaFichero = {};
            deFichero.forEach(n => n.tasks.forEach(t => { if (t.id && t.s) fechaFichero[t.id] = t.s; }));   // antes de recalcular
            Object.values(globalNodes).forEach(n => {   // la rama va donde estaba el nodo del alcance
                if (n.id === S) { (ok.has(S) ? [] : [n]).concat(deFichero).forEach(x => { nuevo[x.id] = x; }); return; }
                if (!rama.has(n.id)) nuevo[n.id] = n;
            });
            const prev = { nodes: globalNodes, val: document.getElementById('csv-input').value };
            globalNodes = nuevo; persist();
            if (!processData(false)) { globalNodes = prev.nodes; document.getElementById('csv-input').value = prev.val; processData(false); return false; }
            if (r.hasPred) {
                const tareas = new Set(deFichero.flatMap(n => n.tasks.map(t => t.id))), live = new Set(planItems().map(i => i.id));
                planItems().forEach(i => { if (tareas.has(i.id)) i.pred = predsOcultas(i.pred, (r.preds[i.id] || []).filter(p => live.has(p.id) && p.id !== i.id).map(p => { const q = { id: p.id, lag: p.lag }; if (p.tipo) q.tipo = p.tipo; return q; })); });
                planItems().forEach(i => { if (i.tk && fechaFichero[i.id]) i.start = fechaFichero[i.id]; });   // la fecha del fichero
                huecosDeFichero([...tareas]);
            }
            commitTaskEdits();
            return true;
        }
        // Actividades de un CSV de planificación o generadas desde las tareas: se añaden o sustituyen las de sus nodos
        function aplicarActividades(items, sustituir, nodos, generar) {
            const enFichero = new Set(items.map(i => i.id));
            if (sustituir) nodos.forEach(id => { nodePlans()[id] = generar ? [] : (nodePlans()[id] || []).filter(i => i.tk || i.mk || enFichero.has(i.id)); if (generar) delete (cur().seeded || {})[id + '-A']; });
            if (generar && sustituir) { syncTaskPlan(false); persist(); return; }
            // un ID que ya existe sustituye a ese elemento (no se copia); los nuevos solo cambian de ID si chocan con un nodo o una tarea
            const hay = {}; planItems().forEach(i => { hay[i.id] = i; });
            const used = new Set([...Object.keys(globalNodes), ...Object.values(globalNodes).flatMap(n => n.tasks.map(t => t.id)), ...Object.keys(hay)]), map = {};
            items.forEach(i => { const o = i.id; if (hay[o]) { map[o] = o; return; } while (used.has(i.id)) i.id += '_'; used.add(i.id); map[o] = i.id; });
            let pbs = false;
            items.forEach(i => {
                i.pred = (i.pred || []).map(p => Object.assign({}, p, { id: map[p.id] || p.id })).filter(p => used.has(p.id) && p.id !== i.id);
                const o = hay[i.id];
                if (!o) { nodeItems(i.nodeId).push(i); return; }
                // una tarea sin fecha que en el fichero trae la que ya mostraba (la de su nodo) sigue sin fecha en la PBS
                const igualSinFecha = o.tk && !(taskOf(o) || { t: { s: 'x' } }).t.s && mismoDiaHabil(i.start, o.start);
                Object.assign(o, { name: i.name, start: igualSinFecha ? '' : i.start, pred: predsOcultas(o.pred, i.pred) });
                if (o.type !== 'ms') { Object.assign(o, { dur: i.dur, res: i.res, alloc: i.alloc, pr: i.pr }); if (!o.tk) o.w = i.w; }
                if (o.tk ? itemToTask(o) : o.mk ? itemToMs(o) : false) pbs = true;
            });
            huecosDeFichero(items.map(i => i.id));
            if (pbs) { commitTaskEdits(); return; }
            fechasPorPredecesoras();
            dbSave();
        }
        const ASI_PLANTILLAS = {
            pbs: 'ID;Parent_ID;Type;Name;Owner;Start;Due;Progress;Weight;Predecessors\nPROD-1;;Product;Producto;Ana;;;;;\nSYS-1;PROD-1;System;Sistema;Ana;;;;;\nT1;SYS-1;Task;Diseño;Ana;2027-01-04;2027-01-29;0;1;\nT2;SYS-1;Task;Fabricación;Ana;2027-02-01;2027-03-26;0;1;T1\n',
            plan: 'ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node\nA1;Revisión de diseño;Task;2027-01-04;5;;Ana;0;1;\nA2;Ensayo;Task;;10;A1;Luis:50;0;1;\nH1;Aceptación;Milestone;;0;A2:0:FF;;0;1;\n'
        };
        function asiPintar() {
            if (!document.getElementById('asi-modal')) document.body.insertAdjacentHTML('beforeend', `<div id="asi-modal" class="hidden fixed inset-0 bg-slate-950/90 flex items-center justify-center z-50 backdrop-blur-sm p-3">
                <div class="bg-slate-800 border border-slate-600 rounded-lg shadow-2xl w-full max-w-2xl p-5 flex flex-col gap-3 max-h-full overflow-y-auto" role="dialog" aria-labelledby="asi-title">
                    <div class="flex justify-between items-center border-b border-slate-700 pb-3">
                        <h3 id="asi-title" class="text-base font-bold text-cyan-400">Importar <button type="button" onclick="openManual('planificacion')" title="Ayuda" class="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600 text-slate-400 hover:text-cyan-300 text-xs">?</button></h3>
                        <button onclick="closeImport()" class="text-slate-400 hover:text-white font-bold text-xl" aria-label="Cerrar">✕</button>
                    </div>
                    <div id="asi-pasos" class="flex gap-2 text-[11px]"></div>
                    <div id="asi-body" class="flex flex-col gap-3 text-xs text-slate-300"></div>
                    <div id="asi-err" class="text-xs text-red-400"></div>
                    <div id="asi-pie" class="flex justify-end gap-2"></div>
                </div></div>`);
            if (!asi) return;
            const B = 'px-4 py-2 rounded text-xs font-bold', P = B + ' bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-40', C = B + ' text-slate-300 hover:bg-slate-700', L = 'flex items-center gap-2';
            document.getElementById('asi-pasos').innerHTML = ASI_PASOS.map((t, k) => `<span class="px-2 py-1 rounded border ${k === asi.paso ? 'border-cyan-400 text-cyan-300' : k < asi.paso ? 'border-slate-600 text-slate-300' : 'border-slate-700 text-slate-500'}">${k + 1}. ${t}</span>`).join('');
            document.getElementById('asi-err').textContent = asi.err || '';
            const body = document.getElementById('asi-body'), pie = document.getElementById('asi-pie');
            const cancelar = `<button onclick="closeImport()" class="${C}">CANCELAR</button>`;
            const tipoTxt = { pbs: 'CSV de la PBS (nodos y tareas)', plan: 'CSV de planificación (actividades)', project: 'XML de Microsoft Project', generar: 'Actividades generadas desde las tareas de la PBS' }[asi.tipo] || '';
            if (asi.paso === 0) {
                body.innerHTML = `<p class="text-slate-400">Elige de dónde vienen los datos. Se reconoce solo el tipo: CSV de la PBS, CSV de planificación o XML de Microsoft Project.</p>
                    <label class="${P} cursor-pointer self-start">ABRIR ARCHIVO…<input type="file" accept=".csv,.txt,.xml" class="hidden" data-asi-file onchange="asiArchivo(this)"></label>
                    <textarea id="asi-texto" class="w-full h-32 bg-slate-950 border border-slate-700 p-3 text-slate-300 text-xs rounded font-mono" spellcheck="false" placeholder="…o pega aquí el CSV"></textarea>
                    <div class="flex flex-wrap gap-3 items-center"><button onclick="asiCargar(document.getElementById('asi-texto').value,'')" class="${B} border border-slate-600 text-slate-200 hover:bg-slate-700">USAR EL TEXTO PEGADO</button>
                    <button onclick="asiGenerar()" class="${B} border border-slate-600 text-slate-200 hover:bg-slate-700">GENERAR DESDE LAS TAREAS DE LA PBS</button></div>
                    <details data-asi-columnas class="text-slate-400"><summary class="cursor-pointer select-none">Columnas que se reconocen</summary>
                        <p class="mt-1">Por nombre, en cualquier orden, en inglés o español. <b>PBS</b>: <span class="text-cyan-400 font-mono">ID;Parent_ID;Type;Name</span> y, opcionales, <span class="text-cyan-400 font-mono">TRL;Status;Progress;Milestones;Family;Owner;Team;Start;Due;Weight;Description;Predecessors;Active</span>; las tareas, <span class="font-mono">Type = Task</span> con su nodo en Parent_ID. <b>Planificación</b>: las columnas de la plantilla. <b>Project</b>: el XML que guarda Microsoft Project (Archivo › Guardar como › XML).</p></details>
                    <div class="text-slate-400">Plantillas: <button class="underline text-cyan-400" onclick="saveFile('plantilla-pbs.csv', ASI_PLANTILLAS.pbs)">PBS (CSV)</button> · <button class="underline text-cyan-400" onclick="saveFile('plantilla-planificacion.csv', ASI_PLANTILLAS.plan)">planificación (CSV)</button></div>`;
                pie.innerHTML = cancelar;
                return;
            }
            if (asi.paso === 1) {
                const al = alcancesBloque(), ops = [...al];
                if (asi.nodoIni && !ops.some(a => a.id === asi.nodoIni) && puedeBloque(asi.nodoIni)) ops.unshift({ id: asi.nodoIni, nombre: globalNodes[asi.nodoIni].name });
                if (asi.tipo === 'generar') { const i = ops.findIndex(a => a.id === null); if (i >= 0) ops.splice(i, 1, ...treeRoots.map(n => ({ id: n.id, nombre: n.name }))); }
                if (!ops.some(a => a.id === asi.alcance)) asi.alcance = ops.length ? ops[0].id : null;
                const radio = (name, v, cur, txt, fn) => `<label class="${L}"><input type="radio" name="${name}" ${v === cur ? 'checked' : ''} onchange="${fn}" class="accent-cyan-500"> ${txt}</label>`;
                body.innerHTML = `<div><span class="text-slate-400">Origen:</span> <b>${esc(tipoTxt)}</b>${asi.fichero ? ` · <span class="font-mono">${esc(asi.fichero)}</span>` : ''}</div>
                    <fieldset class="flex flex-col gap-2 border border-slate-700 rounded p-3"><legend class="text-[11px] text-slate-500 px-1">Alcance: lo de fuera no se toca</legend>
                        ${ops.map(a => radio('asi-al', a.id, asi.alcance, a.id ? `«${esc(a.nombre)}» y su rama` : 'Toda la PBS', `asiSet('alcance',${a.id ? `'${esc(a.id)}'` : 'null'})`)).join('')}</fieldset>
                    ${asi.tipo === 'pbs' ? `<div class="text-slate-400">${asi.alcance ? 'Los nodos y tareas de la rama se sustituyen por los del fichero: lo que no venga en él se borra.' : 'La PBS entera se sustituye por la del fichero.'}</div>` : ''}
                    ${asi.tipo === 'plan' || asi.tipo === 'generar' ? `<fieldset class="flex flex-col gap-2 border border-slate-700 rounded p-3"><legend class="text-[11px] text-slate-500 px-1">Las actividades</legend>
                        ${radio('asi-modo', 'anadir', asi.modo, 'se añaden a las que hay', "asiSet('modo','anadir')")}${radio('asi-modo', 'sustituir', asi.modo, asi.tipo === 'generar' ? 'sustituyen a las de los nodos (se rehacen desde sus tareas)' : 'sustituyen a las añadidas a mano en sus nodos', "asiSet('modo','sustituir')")}
                        ${asi.tipo === 'generar' ? `<label class="${L}"><input type="checkbox" ${asi.sub ? 'checked' : ''} onchange="asiSet('sub',this.checked)" class="accent-cyan-500"> incluir los subniveles</label>` : ''}</fieldset>` : ''}
                    ${asi.tipo === 'project' ? `<fieldset class="flex flex-col gap-2 border border-slate-700 rounded p-3"><legend class="text-[11px] text-slate-500 px-1">Las tareas nuevas van</legend>
                        ${radio('asi-pm', 'nodos', asi.pmodo, 'a los nodos de sus tareas de resumen (se crean los que falten)', "asiSet('pmodo','nodos')")}${radio('asi-pm', 'nodo', asi.pmodo, 'todas al nodo del alcance', "asiSet('pmodo','nodo')")}</fieldset>` : ''}`;
                pie.innerHTML = `${cancelar}<button onclick="asiIr(0)" class="${C}">ATRÁS</button><button onclick="asiIr(2)" class="${P}" ${ops.length ? '' : 'disabled'}>SIGUIENTE</button>`;
                return;
            }
            const rev = asi.rev;
            const an = rev.an;
            body.innerHTML = `<div><span class="text-slate-400">Origen:</span> <b>${esc(tipoTxt)}</b> · <span class="text-slate-400">Alcance:</span> <b>${asi.alcance ? '«' + esc((globalNodes[asi.alcance] || {}).name || asi.alcance) + '» y su rama' : 'Toda la PBS'}</b></div>
                ${rev.errores.length ? `<div class="text-red-400" data-asi-errores>${rev.errores.slice(0, 20).map(e => '✖ ' + esc(e)).join('<br>')}</div>` : `
                ${asiRecuadros(rev)}
                ${asiArbolHTML(rev.arbol || [])}
                ${an && an.fest.length ? `<div class="text-slate-400">Días nuevos del calendario laboral: <span class="font-mono" data-asi="dias">${an.fest.length}</span></div>` : ''}
                ${rev.fuera ? `<div class="text-amber-300">⚠ ${rev.fuera} elemento(s) del fichero quedan fuera del alcance y no se importan.</div>` : ''}`}
                ${rev.avisos.length ? `<div class="text-amber-300 flex flex-col gap-0.5 max-h-40 overflow-y-auto" data-asi-avisos>${rev.avisos.slice(0, 40).map(a => `<div>⚠ ${esc(a)}</div>`).join('')}</div>` : ''}`;
            pie.innerHTML = `${cancelar}<button onclick="asiIr(1)" class="${C}">ATRÁS</button><button id="asi-ok" onclick="asiAplicar()" class="${P}" ${rev.errores.length ? 'disabled' : ''}>APLICAR</button>`;
        }
        // Colores de cada estado en la revisión (los mismos en los recuadros y en el árbol)
        const ASI_ESTADOS = { nuevo: ['Nuevo', 'bg-green-500/15 text-green-300 border-green-500/50'], sustituye: ['Se sustituye', 'bg-amber-500/15 text-amber-300 border-amber-500/50'],
            duplica: ['Se duplica', 'bg-red-500/15 text-red-300 border-red-500/60'], borra: ['Se borra', 'bg-slate-700/40 text-slate-400 border-slate-500'], igual: ['Sin cambios', 'bg-slate-800 text-slate-400 border-slate-700'] };
        function asiRecuadros(rev) {
            const arb = rev.arbol || [], estructura = arb.filter(f => f.estado !== 'borra' && f.estado !== 'nodo').length, an = rev.an;
            const caja = (k, n, titulo, sub, cls) => `<div class="rounded border p-2 ${cls}"><div class="text-[10px] uppercase tracking-wide opacity-80">${titulo}</div><div class="text-xl font-bold font-mono" data-asi="${k}">${n}</div><div class="text-[10px] opacity-70">${sub}</div></div>`;
            return `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2" data-asi-recuadros>
                ${caja('estructura', estructura, 'Estructura', 'elementos que trae el fichero', 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200')}
                ${caja('cambian', rev.cambian.length, ASI_ESTADOS.sustituye[0], 'ya existen y cambian', ASI_ESTADOS.sustituye[1])}
                ${caja('duplican', rev.duplican.length, ASI_ESTADOS.duplica[0], 'otro ID con un nombre que ya está', ASI_ESTADOS.duplica[1])}
                ${caja('nuevos', rev.nuevos.length, ASI_ESTADOS.nuevo[0], 'no estaban', ASI_ESTADOS.nuevo[1])}</div>
                <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400"><span>Se borran: <b class="font-mono text-slate-200" data-asi="borran">${rev.borran.length}</b></span><span>Sin cambios: <b class="font-mono text-slate-200" data-asi="iguales">${rev.iguales.length}</b></span>
                <span>Fuera del alcance (no se tocan): <b class="font-mono text-slate-200" data-asi="fuera">${rev.fuera}</b></span>${an ? `<span>Nodos nuevos en la PBS: <b class="font-mono text-slate-200" data-asi="nodos">${an.nodosNuevos.length}</b></span>` : ''}</div>`;
        }
        function asiArbolHTML(filas) {
            if (!filas.length) return '';
            const ic = { nodo: '▸', tarea: '☐', act: '▬', hito: '◆' };
            const det = f => Array.isArray(f.det) ? f.det.map(([c, a, b]) => `<div class="text-[10px] text-slate-400">${esc(c)}: <span class="line-through">${esc(a) || '—'}</span> → <span class="text-amber-300">${esc(b) || '—'}</span></div>`).join('') : f.det ? `<div class="text-[10px] text-red-300">${esc(f.det)}</div>` : '';
            const max = 400, vis = filas.slice(0, max);
            return `<div><div class="flex justify-between items-baseline mb-1"><span class="text-slate-400">Estructura que se va a cargar</span>
                <span class="flex flex-wrap gap-1 text-[10px]">${['nuevo', 'sustituye', 'duplica', 'borra', 'igual'].map(k => `<span class="px-1.5 rounded border ${ASI_ESTADOS[k][1]}">${ASI_ESTADOS[k][0]}</span>`).join('')}</span></div>
                <div data-asi-arbol class="max-h-72 overflow-y-auto border border-slate-700 rounded bg-slate-900/60 py-1">${vis.map(f => {
                    const e = ASI_ESTADOS[f.estado], nodo = f.clase === 'nodo';
                    return `<div data-fila="${esc(f.id)}" data-estado="${f.estado}" class="flex items-start gap-2 px-2 py-0.5 ${f.estado === 'borra' ? 'opacity-70' : ''}" style="padding-left:${f.nivel * 14 + 8}px">
                        <span class="w-3 text-slate-500 shrink-0">${ic[f.clase] || '·'}</span>
                        <div class="min-w-0 flex-1"><span class="${nodo ? 'font-bold text-slate-200' : 'text-slate-300'} ${f.estado === 'borra' ? 'line-through' : ''}">${esc(f.name)}</span> <span class="text-slate-500 font-mono text-[10px]">${f.id.startsWith('nuevo-') ? '' : esc(f.id)}</span>${det(f)}</div>
                        ${e ? `<span class="shrink-0 px-1.5 rounded border text-[10px] ${e[1]}">${e[0]}</span>` : ''}</div>`;
                }).join('')}${filas.length > max ? `<div class="px-2 text-slate-500">… y ${filas.length - max} más</div>` : ''}</div></div>`;
        }
        // Registro de importaciones (Configuración › Datos)
        function registroImportHTML() {
            const xs = ((cur() && cur().importaciones) || []).slice().reverse();
            if (!xs.length) return '<div class="text-xs text-slate-500">Sin importaciones registradas.</div>';
            return `<div class="space-y-1 text-xs" data-registro-import>${xs.slice(0, 20).map(x => `<div class="bg-slate-900 border border-slate-700 rounded p-2"><span class="text-slate-400">${esc(new Date(x.cuando).toLocaleString('es-ES'))}</span> · <b>${esc(x.quien || 'sin usuario')}</b> · ${esc(x.fichero)} · ${esc(x.alcance)} · <span class="text-cyan-300">${esc(x.resumen)}</span></div>`).join('')}</div>`;
        }
