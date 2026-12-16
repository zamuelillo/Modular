        // ---------- Módulo Planificación de Vértice (motor común + módulos) ----------
        // Planificación solo existe como módulo de Vértice (ya no hay versión independiente).
        //  · Motor: proyecto activo, identidad, registro de usuarios (roles estándar del módulo «planificacion»), ficha del
        //    proyecto (código y nombre), cabecera común (buscador, tutorial, buzón) y almacén (bloqueo y revisión).
        //  · Aspecto de Vértice: cabecera, pestañas, tipografía IBM Plex y paleta (css/vertice.css, clase vx en <html>).
        //  · Proyecto compartido: la PBS del proyecto vive en <proyecto>/pbs/pbs.json (bloqueo + revisión, como Requisitos);
        //    cada equipo trabaja en su copia local y publica sus cambios; si otro publicó antes, se fusionan por elemento
        //    (filas del CSV, actividades, claves de datos) y lo que choca se resuelve con la versión publicada (queda en «Conflictos»).
        //  · Usuarios: identidad de Windows (escritorio) o de demostración (navegador), roles de la PBS del registro común y
        //    equipo = personas del registro.
        const VERTICE_INICIO = '../../inicio.html?elegir', VX_MOD = 'planificacion';
        const VX_FORMATO = 'vertice-pbs', VX_LOCK = 'pbs.json.lock';
        const VX = { on: true, PR: null, io: null, ident: null, P: '', R: null, roles: [], estado: 'iniciando', err: '', rev: null,
            busy: false, timer: null, conflictos: [], ultimo: null, applying: false, proyecto: null, acc: null, buzon: null, mensajes: [], enlaces: [] };
        function verticeCambiarPerfil() { location.href = VERTICE_INICIO; }
        function verticeDataHTML() {
            return vxLinked()
                ? `<div class="text-xs text-slate-400 border border-slate-700 rounded p-3">Esta es la PBS del proyecto: está en la <b class="text-slate-200">carpeta del proyecto</b> (<span class="font-mono">${esc(vxDir())}/pbs.json</span>), compartida con todo el equipo. Cada cambio se publica solo a los pocos segundos; en este equipo queda una copia para trabajar sin conexión. <button onclick="vxEstadoModal()" class="underline">Estado y conflictos</button></div>`
                : `<div class="text-xs text-slate-400 border border-slate-700 rounded p-3">Este dashboard está guardado <b class="text-slate-200">solo en este equipo</b>. La PBS del proyecto de Vértice se guarda en la <b class="text-slate-200">carpeta del proyecto</b>, compartida con Requisitos y V&amp;V${VX.estado === 'sin-pbs' ? ': aún no existe; créala desde el aviso de la parte superior' : ''}. Usa «Exportar copia» para guardar o pasar los datos.</div>`;
        }
        const vxJ = o => JSON.stringify(o === undefined ? null : o);
        const vxDir = () => VX.P.replace(/[\\/]+$/, '') + '/pbs';
        const vxDash = () => VX.P ? DB.list.find(d => d.vertice && VX.PR.mismaCarpeta(d.vertice.P, VX.P)) || null : null;
        const vxLinked = () => { const d = vxDash(); return !!d && d === cur(); };
        const vxMe = () => (VX.PR && VX.R && VX.PR.usuarioDe(VX.R, VX.ident.cuenta)) || null;
        // Roles estándar del módulo: editan el Técnico y el Responsable (el Administrador configura y asigna; el Revisor revisa).
        // Sin registro de usuarios (proyecto antiguo) no hay control de roles.
        const vxCanWrite = () => !VX.R || VX.roles.some(r => ['resp', 'tec'].includes(r));
        // El responsable de un producto (dato del nodo: Owner = su nombre) edita ese producto aunque no tenga rol.
        const vxOwner = id => { const me = vxMe(), p = id && globalNodes[id]; return !!(me && p && nameKey(p.owner) === nameKey(me.nombre)); };
        const vxOwnsAny = () => { const me = vxMe(); return !!me && Object.values(globalNodes || {}).some(n => n.type === 'Product' && nameKey(n.owner) === nameKey(me.nombre)); };
        const vxCanPublish = () => vxCanWrite() || vxOwnsAny();
        // ---------- Cambios en bloque (2.0.31): importar, sustituir, restaurar, vaciar, cargar ejemplo ----------
        // Toda la PBS: Administrador de Planificación (el superusuario tiene todos los roles). Una rama: su responsable
        // (Owner del nodo o de un antecesor). Fuera de Vértice o sin registro de usuarios, sin roles: todo permitido.
        function bloqueRol() {
            if (!VX.R || !vxLinked()) return null;
            const me = vxMe();
            return { todo: VX.roles.includes('admin'), nombre: me ? me.nombre : '' };
        }
        function puedeBloque(scopeId) {
            const r = bloqueRol(); if (!r || r.todo) return true;
            if (!scopeId || !r.nombre) return false;
            for (let n = globalNodes[scopeId]; n; n = globalNodes[n.parentId]) if (n.owner && nameKey(n.owner) === nameKey(r.nombre)) return true;
            return false;
        }
        function alcancesBloque() {
            const r = bloqueRol();
            if (!r || r.todo) return [{ id: null, nombre: 'Toda la PBS' }];
            const out = [], walk = n => { if (r.nombre && n.owner && nameKey(n.owner) === nameKey(r.nombre)) { out.push({ id: n.id, nombre: n.name }); return; } n.children.forEach(walk); };
            treeRoots.forEach(walk);
            return out;
        }
        function negarBloque() { toast('Los cambios en bloque necesitan ser Administrador de Planificación o responsable del nodo.'); return false; }
        function vxCanEditHere() {
            if (!vxLinked()) return true;
            return vxCanWrite() || vxOwner(currentRoot);
        }
        // Lo que se comparte de un dashboard (sin lo propio de este equipo)
        const VX_LOCAL = ['id', 'vertice', 'lastGood', 'rejected', 'plans', 'planId', 'lineaBaseActiva'];   // la línea base que se compara es de cada equipo
        function vxShared(d) { const o = {}; Object.keys(d).sort().forEach(k => { if (!VX_LOCAL.includes(k) && d[k] !== undefined) o[k] = JSON.parse(vxJ(d[k])); }); return o; }

        // ---------- Fusión a tres bandas (base = última versión común, l = local, r = publicada) ----------
        // La del motor común (motor/almacen/fusion.js); aquí solo las reglas de la PBS: filas del CSV por su ID y
        // actividades de cada nodo por su id. Lo que choca se resuelve con la versión publicada (queda en «Conflictos»).
        const vxOrden = (o, rm, lm) => [...rm.keys(), ...lm.keys()].filter((k, i, a) => a.indexOf(k) === i && o.has(k));
        const VX_REGLAS = {
            csv: { nombre: id => 'fila ' + id + ' del CSV',
                aMapa: t => { const m = new Map(); if (!t) return m; csvRows(t).slice(1).forEach(x => { const id = x.cells[0]; if (id) m.set(id, x.cells.map(cellOut).join(SEP)); }); return m; },
                deMapa: (o, rm, lm) => { const rows = vxOrden(o, rm, lm).map(k => o.get(k)); return rows.length ? PBS_HEADER + '\n' + rows.join('\n') : ''; } },
            nodePlans: { nombre: id => 'actividad ' + id.split('\u0001')[1],
                aMapa: np => { const m = new Map(); Object.entries(np || {}).forEach(([nid, arr]) => (arr || []).forEach(i => m.set(nid + '\u0001' + i.id, i))); return m; },
                deMapa: (o, rm, lm) => { const np = {}; vxOrden(o, rm, lm).forEach(x => { const nid = x.split('\u0001')[0]; (np[nid] = np[nid] || []).push(o.get(x)); }); return np; } },
            renombres: { nombre: id => 'cambio de código ' + id.split('\u0001')[0],   // dos personas que cambian códigos a la vez: se conservan los dos
                aMapa: a => new Map((a || []).map(x => [x.de + '\u0001' + x.a + '\u0001' + x.fecha, x])),
                deMapa: (o, rm, lm) => vxOrden(o, rm, lm).map(k => o.get(k)).sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))) },
            lineasBase: { nombre: id => 'línea base ' + id,
                aMapa: a => new Map((a || []).map(x => [x.id, x])),
                deMapa: (o, rm, lm) => vxOrden(o, rm, lm).map(k => o.get(k)) },
        };
        const vxMerge = (b, l, r) => VX.FU.fusionar3(b, l, r, VX_REGLAS);

        // ---------- Lectura y publicación en la carpeta del proyecto ----------
        // Actividades con costes según el resumen de Costes (solo ids): { hay: hay resumen, lista: ids o null si el resumen no la trae }.
        async function vxConCoste() {
            if (!VX.io || !VX.P) return { hay: false, lista: null };
            const CO = await import('../costes/js/publico.js'), r = await CO.leerResumen(VX.io, VX.P);
            return r ? { hay: true, lista: Array.isArray(r.conCoste) ? r.conCoste : null } : { hay: false, lista: null };
        }
        async function vxReadOfficial() {
            const f = await VX.io.leer(vxDir() + '/pbs.json'); if (!f) return null;
            const o = JSON.parse(f.texto); if (!o || o.formato !== VX_FORMATO) throw new Error('pbs/pbs.json no es una PBS de Vértice');
            return o;
        }
        const vxPending = d => !!d && !!d.vertice && vxJ(vxShared(d)) !== d.vertice.base;
        // Aplica una versión publicada en el dashboard local (y repinta conservando dónde estaba el usuario)
        function vxApply(d, shared, rev) {
            VX.applying = true;
            try {
                Object.keys(d).forEach(k => { if (!VX_LOCAL.includes(k)) delete d[k]; });
                Object.assign(d, JSON.parse(vxJ(shared)));
                d.vertice.rev = rev; d.vertice.base = vxJ(vxShared(d));
                if (d === cur()) {
                    const keep = { currentRoot, selectedId, planMode, hireMode, subMode, repMode, editMode };
                    vxTeam(d); loadDash(d.id);
                    if (keep.currentRoot && globalNodes[keep.currentRoot]) { currentRoot = keep.currentRoot; selectedId = keep.selectedId && globalNodes[keep.selectedId] ? keep.selectedId : null; }
                    planMode = keep.planMode; hireMode = keep.hireMode; subMode = keep.subMode; repMode = keep.repMode; editMode = keep.editMode && vxCanEditHere();
                    try { applyView(); if (currentRoot && selectedId) renderDashboard(selectedId, true); else if (planMode || hireMode || subMode || repMode) refreshPlanView(); } catch (e) { }
                    d.vertice.base = vxJ(vxShared(d)); // la recarga normaliza el CSV
                }
                dbSave();
            } finally { VX.applying = false; }
        }
        // Publicación con el almacén común en modo copia (motor/almacen/almacen.js): bloqueo, fusión con lo publicado por
        // otros y nueva revisión solo si cambia algo. La copia local es el dashboard de este equipo.
        async function vxPublish() {
            const d = vxDash(); if (!d || VX.busy || !vxCanPublish() || !VX.alm) return;
            VX.busy = true; VX.estado = 'guardando'; vxPaint();
            try {
                const n0 = VX.alm.conflictos.length, r = await VX.alm.cambiar(), nuevos = VX.alm.conflictos.length - n0;
                if (nuevos > 0) toast(nuevos + ' cambio(s) tuyos coincidían con otros ya publicados: se ha mantenido la versión publicada (ver Conflictos).');
                if (r && r.revision) VX.rev = r.revision;
                VX.err = ''; VX.estado = 'ok'; VX.ultimo = new Date();
                if (VX.renPend) setTimeout(vxTerminarRenombres, 0);   // un cambio de código que esperaba a publicarse
            } catch (e) { VX.err = (e && e.message) || String(e); VX.estado = 'error'; }
            finally { VX.busy = false; vxPaint(); }
        }
        // Copia local para el almacén: lo compartido del dashboard, la versión común (base) y su revisión
        const vxCopia = {
            leer() { const d = vxDash(); return d && d.vertice ? { contenido: vxShared(d), base: d.vertice.base ? JSON.parse(d.vertice.base) : {}, revision: d.vertice.rev } : null; },
            escribir({ contenido, base, revision, soloBase }) {
                const d = vxDash(); if (!d) return; VX.rev = revision;
                if (!soloBase) { vxApply(d, contenido, revision); return; }
                // Publicado tal cual: la base pasa a ser lo publicado; lo editado mientras tanto sigue pendiente
                d.vertice.rev = revision; d.vertice.base = vxJ(base); VX.applying = true; try { dbSave(); } finally { VX.applying = false; }
            },
        };
        function vxVaciarConflictos() { if (VX.alm) VX.alm.conflictos.slice().forEach(c => VX.alm.resolver(c.id)); vxPaint(); }
        // ---------- Deshacer / rehacer (motor/deshacer.js) ----------
        // Un paso por guardado local de la PBS del proyecto: los elementos que cambió (filas del CSV, actividades y líneas
        // base por id, como en la fusión; el resto de claves enteras). Lo que llega publicado por otros (vxApply) no es un
        // paso, pero sí la foto con la que se compara: si otro cambió después ese elemento, no se deshace y se avisa.
        const vxSep = '\u0002';
        function vxFoto(d) {
            const m = new Map();
            Object.entries(vxShared(d)).forEach(([k, v]) => { const R = VX_REGLAS[k]; if (R) R.aMapa(v).forEach((x, id) => m.set(k + vxSep + id, x)); else m.set(k, v); });
            return m;
        }
        function vxNombre(c) { const [k, id] = c.split(vxSep); return id === undefined ? k : VX_REGLAS[k].nombre(id); }
        function vxAnotarPaso() {
            if (!VX.pila) return;
            const d = vxLinked() ? cur() : null;
            if (!d) { VX.foto = null; return; }
            const ahora = vxFoto(d), antes = VX.foto && VX.foto.id === d.id ? VX.foto.m : null;
            VX.foto = { id: d.id, m: ahora };
            if (!antes) { VX.pila.vaciar(); return; }
            if (VX.applying) return;
            const cambios = VX.DH.diferencias(antes, ahora);
            if (cambios.length) VX.pila.registrar({ etiqueta: 'cambio en ' + VX.DH.etiquetaDe(cambios, vxNombre), cambios });
        }
        function vxAplicarDeshacer(cambios, sentido) {
            const d = vxLinked() ? cur() : null;
            if (!d || !vxCanEditHere()) throw new Error('no puedes editar esta PBS');
            if (VX.DH.comprobar(vxFoto(d), cambios, sentido).length) throw new VX.DH.ErrorCambiado();
            const sh = vxShared(d), mapas = {};
            cambios.forEach(c => {
                const [k, id] = c.clave.split(vxSep), v = VX.DH.destino(c, sentido);
                if (id === undefined) { if (v === undefined) delete d[k]; else d[k] = JSON.parse(JSON.stringify(v)); return; }
                const m = mapas[k] = mapas[k] || VX_REGLAS[k].aMapa(sh[k]);
                if (v === undefined) m.delete(id); else m.set(id, JSON.parse(JSON.stringify(v)));
            });
            Object.entries(mapas).forEach(([k, m]) => { d[k] = VX_REGLAS[k].deMapa(m, m, m); });
            const keep = { currentRoot, selectedId, planMode, hireMode, subMode, repMode, editMode };
            loadDash(d.id);
            if (keep.currentRoot && globalNodes[keep.currentRoot]) { currentRoot = keep.currentRoot; selectedId = keep.selectedId && globalNodes[keep.selectedId] ? keep.selectedId : null; }
            planMode = keep.planMode; hireMode = keep.hireMode; subMode = keep.subMode; repMode = keep.repMode; editMode = keep.editMode;
            try { applyView(); if (currentRoot && selectedId) renderDashboard(selectedId, true); else if (planMode || hireMode || subMode || repMode) refreshPlanView(); } catch (e) { }
            dbSave();
        }
        // Tras cada guardado local (dbSave): publica a los pocos segundos si es la PBS del proyecto
        function vxChanged() {
            vxAnotarPaso();
            if (VX.applying || !VX.io || !vxLinked()) return;
            if (!vxCanPublish()) { VX.estado = 'solo-lectura'; vxPaint(); return; }
            clearTimeout(VX.timer); VX.timer = setTimeout(() => { VX.timer = null; vxPublish(); }, 1500);
            if (VX.estado !== 'guardando') { VX.estado = 'pendiente'; vxPaint(); }
        }
        // Sondeo: cambios de otros, del registro de usuarios o pendientes propios
        /* Proveedores y socios del proyecto (motor). La primera vez pasa al motor los que tenía la PBS (si el usuario puede editar la lista). */
        async function vxProveedores() {
            try {
                const PV = VX.PV = VX.PV || await import('../../motor/proveedores.js');
                let doc = await PV.leerProveedores(VX.io, VX.P);
                const propios = ((cur() && cur().providers) || []).filter(m => m && m.name);
                const norm = x => String(x || '').trim().toLowerCase();
                const faltan = propios.filter(m => !doc.lista.some(p => norm(p.nombre) === norm(m.name)));
                if (faltan.length && !VX.provMig && PV.puedeEditarProveedores(VX.R, VX.ident.cuenta)) {
                    VX.provMig = true;
                    doc = await PV.guardarProveedores(VX.io, VX.P, VX.ident, PV.fusionarProveedores(doc.lista, faltan.map(m => ({ nombre: m.name, tipo: 'proveedor', area: m.area || '', contacto: m.contact || '' })), { modo: 'añadir' }), { revisionBase: doc.revision });
                    toast('Proveedores de la PBS pasados a la lista del proyecto');
                }
                const act = doc.lista.filter(p => p.activo !== false).map(p => ({ id: p.id, name: p.nombre, area: p.area, contact: p.contacto, tipo: p.tipo }));
                // Sin permiso para migrar, se siguen viendo los de la PBS que aún no están en el motor
                if (!PV.puedeEditarProveedores(VX.R, VX.ident.cuenta)) propios.filter(m => !act.some(p => norm(p.name) === norm(m.name))).forEach(m => act.push(m));
                const cambio = JSON.stringify(act) !== JSON.stringify(window.VX_PROVS || null);
                window.VX_PROVS = act;
                if (cambio && typeof renderProv === 'function' && document.getElementById('prov-body')) renderProv();
            } catch (e) { console.warn('Proveedores del proyecto:', e); }
        }
        async function vxSync() {
            if (!VX.io || !VX.P || VX.busy || !VX.alm) return;
            try {
                await vxRegistro(); await vxProveedores();
                const d = vxDash();
                if (!d) { const off = await vxReadOfficial(); if (!off) { VX.estado = 'sin-pbs'; vxPaint(); } else vxCreateLocal(off); return; }
                if (!vxCanPublish()) {
                    // Solo lectura: se toma lo publicado (lo propio no se publica)
                    const off = await vxReadOfficial(); if (!off) return;
                    VX.rev = off.revision;
                    if (off.revision !== d.vertice.rev || vxPending(d)) { if (vxPending(d)) toast('Solo lectura: no tienes rol en Planificación. Tus cambios no se publican.'); vxApply(d, off.dash, off.revision); }
                    VX.estado = 'solo-lectura';
                } else {
                    // Lo publicado por otros: se toma, o se fusiona con lo pendiente (almacén común)
                    const n0 = VX.alm.conflictos.length;
                    await VX.alm.tareaSondeo().leer();
                    if (VX.alm.conflictos.length > n0) toast((VX.alm.conflictos.length - n0) + ' cambio(s) tuyos coincidían con otros ya publicados: se ha mantenido la versión publicada (ver Conflictos).');
                    if (vxPending(d) && !VX.timer) await vxPublish();
                    if (VX.estado !== 'guardando' && VX.estado !== 'error') VX.estado = vxPending(d) ? 'pendiente' : 'ok';
                }
                VX.err = ''; VX.ultimo = new Date();
            } catch (e) { VX.err = (e && e.message) || String(e); VX.estado = 'error'; }
            vxPaint();
        }
        function vxCreateLocal(off) {
            const d = Object.assign({ id: newId() }, JSON.parse(vxJ(off.dash)), { vertice: { P: VX.P, rev: off.revision, base: '' } });
            d.vertice.base = vxJ(vxShared(d));
            DB.list.push(d); VX.rev = off.revision; VX.estado = vxCanPublish() ? 'ok' : 'solo-lectura';
            loadDash(d.id); vxPaint();
        }
        // Primera vez: usar un dashboard de este equipo (o uno vacío) como la PBS del proyecto
        async function vxAdopt(dashId) {
            if (!vxCanWrite()) { toast('Crea la PBS del proyecto un técnico o el responsable de Planificación.'); return; }
            if (await vxReadOfficial()) { await vxSync(); return; }
            let d = dashId === 'nuevo' ? null : DB.list.find(x => x.id === dashId);
            if (!d) { d = mkDash({ title: (VX.proyecto && VX.proyecto.nombre) || 'PBS del proyecto' }); DB.list.push(d); }
            DB.list.forEach(x => { if (x !== d && x.vertice && VX.PR.mismaCarpeta(x.vertice.P, VX.P)) delete x.vertice; });
            d.vertice = { P: VX.P, rev: 0, base: '{}' };
            loadDash(d.id); vxTeam(d); persist(); dbSave();
            await vxPublish();
            if (VX.estado === 'ok') toast('La PBS ya está en la carpeta del proyecto.');
        }
        // Equipo = personas activas del registro; el perfil profesional se escribe en «Usuarios y roles» (planPerfil).
        // d.perfiles queda como respaldo de los perfiles escritos antes en la PBS.
        function vxTeam(d) {
            if (!VX.R || !d) return false;
            const prev = new Map((d.team || []).map(m => [nameKey(m.name), m.role || ''])), perf = d.perfiles = d.perfiles || {}, noms = d.nombres = d.nombres || {};
            const us = Object.values(VX.R.usuarios).filter(u => u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
            let ren = false;
            us.forEach(u => {
                if (noms[u.clave] && noms[u.clave] !== u.nombre && d === cur()) { renameRefs(noms[u.clave], u.nombre); ren = true; }
                noms[u.clave] = u.nombre;
                if (perf[u.clave] === undefined) perf[u.clave] = prev.get(nameKey(u.nombre)) || '';
            });
            const t = us.map(u => ({ name: u.nombre, role: String(u.planPerfil || '').trim() || perf[u.clave] || '' }));
            const changed = vxJ(t) !== vxJ(d.team) || ren;
            d.team = t; if (d === cur()) team = d.team;
            if (ren) persist();
            return changed;
        }
        async function vxRegistro() {
            const R = await VX.PR.leerRegistro(VX.io, VX.P);
            if (!VX.PR.exigirAcceso(R, VX.ident.cuenta, VX_MOD)) return false;
            const changed = vxJ(R && R.revision) !== vxJ(VX.R && VX.R.revision);
            VX.R = R; VX.roles = R ? VX.PR.rolesEn(R, VX.ident.cuenta, VX_MOD) : [];
            // Código y nombre los gobierna el proyecto (ficha del motor)
            try { const F = await VX.PR.leerFicha(VX.io, VX.P); if (F) VX.proyecto = { codigo: F.codigo, nombre: F.nombre }; } catch (e) { }
            if (changed) { const d = vxDash(); if (d && vxTeam(d) && d === cur()) { dbSave(); try { if (document.getElementById('team-body')) renderTeam(); } catch (e) { } } vxGuard(); }
        }
        // El equipo se gestiona en «Usuarios y roles» de Vértice
        const VX_TEAM_MSG = 'En Vértice, el equipo es el registro de usuarios del proyecto: altas, bajas, nombres y roles se gestionan en la pantalla inicial (Usuarios y roles).';
        function vxTeamLocked() { if (VX.R && vxLinked()) { toast(VX_TEAM_MSG); return true; } return false; }
        function vxUsuarios() { location.href = '../../usuarios.html?volver=modulos/planificacion/index.html'; }

        // ---------- Aspecto de Vértice ----------
        function vxHeader() {
            const old = document.querySelector('body > header') || document.querySelector('header');
            if (!old || document.getElementById('vx-top')) return;
            if (!document.getElementById('vx-interfaz-css')) { const l = document.createElement('link'); l.id = 'vx-interfaz-css'; l.rel = 'stylesheet'; l.href = '../../motor/interfaz/interfaz.css'; document.head.appendChild(l); }
            // Cabecera común del motor: Vértice · Planificación · proyecto y estado · ✉ · Tutorial · Buscar · Cambiar perfil (acciones: vxBoot)
            const top = document.createElement('div'); top.id = 'vx-top'; top.className = 'vx-top vx-cab';
            top.innerHTML = `<h1>Vértice <span class="vx-sub">Planificación</span></h1>
                <div class="vx-centro"><button type="button" class="vx-proj" id="vx-proj" onclick="vxEstadoModal()" title="PBS del proyecto: estado y conflictos"></button>
                <button type="button" class="vx-chip" id="vx-chip" onclick="vxEstadoModal()"><span class="vx-dot"></span><span id="vx-chip-t">Iniciando…</span></button>
                <span class="vx-chip vx-who" id="vx-who" data-st="user" title="Mismo usuario en todos los módulos. Los roles se asignan en la pantalla inicial."><span class="vx-dot"></span><span id="vx-who-t"></span></span>
                <button type="button" class="vx-btn vx-sm" onclick="openManual()" title="Manual (F1)">Manual</button>
                <a class="vx-btn vx-sm" href="../../inicio.html" id="vx-proyecto" title="El proyecto activo se cambia en la pantalla inicial.">Proyecto…</a></div>
                <span class="vx-acc" id="vx-acc"></span>`;
            old.parentNode.insertBefore(top, old);
            old.classList.add('vx-tabs');
            const label = { 'openPlan()': 'Planificación', 'openHires()': 'Contrataciones', 'openSub()': 'Subcontratación', 'openValidation()': 'Validación', 'openWizard()': 'Asistente', 'openConfig()': 'Configuración' };
            old.querySelectorAll('button[onclick]').forEach(b => { const k = b.getAttribute('onclick'); if (label[k]) { const badge = b.querySelector('#val-badge'); b.dataset.vxTab = k; b.innerHTML = label[k]; if (badge) b.appendChild(badge); } });
            const home = document.createElement('button'); home.type = 'button'; home.dataset.vxTab = 'home'; home.textContent = 'PBS'; home.onclick = () => goHome();
            const mb = document.getElementById('mode-btn'), bar = mb && mb.parentElement;
            if (bar) { bar.insertBefore(home, bar.firstChild); bar.appendChild(mb); }
            if (old.firstElementChild && old.firstElementChild !== bar) old.firstElementChild.classList.add('vx-hide');
            ['back-btn', 'tab-dash'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.add('vx-hide'); });
            const t = document.getElementById('app-title'); if (t) t.closest('div.min-w-0') && t.closest('div.min-w-0').classList.add('vx-hide');
        }
        /* Botones con el estilo de Vértice: texto en minúsculas (con siglas) y sin emojis. La PBS original escribe sus botones
           en mayúsculas («VISTA DIRECCIÓN»); dentro de Vértice se muestran como en Requisitos y V&V («Vista dirección»). */
        const VX_SIGLAS = new Set(['PBS', 'TRL', 'CSV', 'PDF', 'XLSX', 'XLS', 'JSON', 'HTML', 'PNG', 'SVG', 'RDI', 'KPI', 'KPIS', 'EVM', 'CPI', 'SPI', 'EAC', 'ETC', 'BAC', 'TCPI', 'EV', 'PV', 'AC', 'VG', 'WBS', 'IA', 'UAV', 'ID', 'RRHH', 'PERT', 'CPM', 'I+D+I', 'I+D', 'OK', 'PMO', 'IVA', 'ISO', 'URL', 'API', 'QA', 'TFM', 'TFG', 'CV', 'CVS', 'FTE', 'NDA', 'RFQ', 'RFP', 'PO', 'SOW', 'GANTT']);
        function vxFrase(t) {
            if (!/\p{Lu}{2}/u.test(t)) return t;
            const sin = t.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '');
            if (/\p{Ll}/u.test(sin) || !/\p{L}/u.test(sin)) return sin === t ? t : (/\p{L}/u.test(sin) ? sin : t);
            let primera = true;
            return sin.split(/(\s+)/).map(p => {
                if (!/\p{L}/u.test(p)) return p;
                const nucleo = p.replace(/^[^\p{L}\d+]+|[^\p{L}\d+]+$/gu, '');
                let r = VX_SIGLAS.has(nucleo) || /\d/.test(nucleo) ? p : p.toLowerCase();
                if (primera) { r = r.replace(/\p{L}/u, c => c.toUpperCase()); primera = false; }
                return r;
            }).join('');
        }
        function vxCasoEn(n) {
            if (n.nodeType === 3) { const b = n.parentElement; if (b && b.closest('button, .vx-btnlike') && !b.closest('#vx-top')) { const v = vxFrase(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } return; }
            if (n.nodeType !== 1 || n.closest && n.closest('#vx-top')) return;
            const bs = n.matches && n.matches('button') ? [n] : n.querySelectorAll ? n.querySelectorAll('button') : [];
            for (const b of bs) for (const t of b.childNodes) if (t.nodeType === 3) { const v = vxFrase(t.nodeValue); if (v !== t.nodeValue) t.nodeValue = v; }
        }
        function vxCaso() {
            if (VX.caso) return;
            vxCasoEn(document.body);
            VX.caso = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) vxCasoEn(n); });
            VX.caso.observe(document.body, { childList: true, subtree: true });
        }
        // ---------- Trazas, resumen público y apertura directa ----------
        /* Panel de trazas (motor) al final de la ficha del nodo: requisitos que aplican a ese elemento, actividades de V&V que lo
           verifican y elementos de Calificación que le corresponden. */
        function vxTrazas(nodeId) {
            if (!VX.TRZ || !VX.P || !globalNodes[nodeId]) return;
            const box = document.getElementById('dashboard-content'), raiz = box && box.firstElementChild; if (!raiz) return;
            let el = document.getElementById('vx-trazas');
            if (!el) { el = document.createElement('div'); el.id = 'vx-trazas'; el.className = 'vx-trz-pbs'; raiz.appendChild(el); }
            VX.TRZ.montarTrazas(el, { io: VX.io, P: VX.P, ref: 'plan:' + nodeId, con: ['requisitos', 'vv', 'calificacion:elemento'], puedeEditar: vxCanWrite(), perfil: VX_MOD,
                autor: { nombre: (vxMe() && vxMe().nombre) || VX.ident.cuenta, cuenta: VX.ident.cuenta }, titulo: 'Trazas de este elemento: requisitos, actividades de V&V y elementos de Calificación' });
        }
        /* ?ir=plan:<nodo> · ?ir=plan:hito/<id> */
        function vxIr() { const x = VX.MOD && VX.MOD.refPedida(VX_MOD); if (!x) return;
            // plan:hito/<id> (hitos enlazados desde Roadmap): se abre el nodo del que cuelga el hito
            if (String(x.objeto).startsWith('hito/')) { const h = String(x.objeto).slice(5), n = Object.values(globalNodes || {}).find(n => (n.milestones || []).some(m => m.id === h));
                if (n) goNode(n.id); else toast('El hito enlazado ya no está en la planificación'); return; }
            // un enlace con el código viejo de un nodo (cambiado con «Cambiar código…») abre el nodo con su código actual
            const id = globalNodes[x.objeto] ? x.objeto : aliasNodos(cur().renombres || [])[x.objeto];
            if (id && globalNodes[id]) goNode(id); else toast('El elemento enlazado ya no está en la PBS'); }
        /* Resumen público (pbs/resumen.json): avance calculado, estado y fechas de cada nodo. Lo escribe quien puede editar. */
        let vxResT = null, vxResUlt = '';
        function vxResumenLuego() { clearTimeout(vxResT); vxResT = setTimeout(vxResumen, 1500); }
        async function vxResumen() {
            if (!VX.io || !VX.P || !vxCanWrite() || !vxLinked() || VX.estado === 'error') return;
            const T = { Portfolio: 'Portfolio', Product: 'Producto', System: 'Sistema', Subsystem: 'Subsistema', Component: 'Componente' }, ns = Object.values(globalNodes || {});
            if (!ns.length) return;
            let ra = { edtNodos: {}, actividades: [] }; try { ra = resumenActividades(); } catch (e) { console.warn('Actividades del resumen:', e); }
            let estadoES = s => s || ''; try { ({ estadoES } = await import('./js/publico.js')); } catch (e) { console.warn('Estados del resumen:', e); }
            const nodos = ns.map(n => { const p = pctOf(agg(n)); return { id: n.id, padre: n.parentId || null, tipo: T[n.type] || n.type, nombre: n.name, responsable: n.owner || '', estado: estadoES(n.status),
                avance: p ?? (parseInt(n.progress) || 0), inicio: n.start || '', fin: n.due || '', edt: ra.edtNodos[n.id] || '' }; }).sort((a, b) => String(a.id).localeCompare(String(b.id), 'es', { numeric: true }));
            const prods = nodos.filter(n => n.tipo === 'Producto');
            const r = { formato: 'vertice-pbs-resumen', nodos, productos: prods.length, enRiesgo: nodos.filter(n => /risk|riesgo/i.test(n.estado)).length,
                avance: prods.length ? Math.round(prods.reduce((s, n) => s + n.avance, 0) / prods.length) : null, actividades: ra.actividades,
                calendario: ra.calendario || { noLaborables: [], laborables: [] }, lineasBase: ra.lineasBase || [], subcontratos: ra.subcontratos || [], hitos: ra.hitos || [], renombres: Object.entries(aliasNodos(cur().renombres || [])).map(([de, a]) => ({ de, a })) };
            const t = JSON.stringify(r); if (t === vxResUlt) return;
            try { const { publicarResumen } = await import('../../motor/almacen/resumen.js'); await publicarResumen(VX.io, vxDir() + '/resumen.json', r); vxResUlt = t; } catch (e) { console.warn('Resumen de Planificación:', e); }
        }
        /* Cambios de código de nodos (cur().renombres): las trazas de los otros módulos pasan al código nuevo. Se hace tras
           cambiar un código (publicado antes) y al abrir, por si se cortó a medias; es idempotente. */
        let vxRenOcupado = null;
        async function vxTerminarRenombres() {
            if (!VX.io || !VX.P || !vxLinked() || !vxCanPublish()) return 0;
            if (vxRenOcupado) return vxRenOcupado;
            vxRenOcupado = (async () => {
                const ren = Object.entries(aliasNodos(cur().renombres || [])); if (!ren.length) return 0;
                if (vxPending(cur())) await vxPublish();
                if (vxPending(cur()) || VX.estado === 'error') { VX.renPend = true; return 0; }   // sin publicar el código nuevo, las trazas aún no se mueven
                VX.renPend = false;
                const ENL = await import('../../motor/enlaces.js'), autor = { por: (vxMe() && vxMe().nombre) || VX.ident.cuenta, cuenta: VX.ident.cuenta, perfil: VX_MOD };
                let n = 0; for (const [de, a] of ren) n += await ENL.renombrarRef(VX.io, VX.P, 'plan:' + de, 'plan:' + a, autor);
                if (n) { try { (await import('../../motor/interfaz/trazas.js')).olvidarCache(); } catch (e) { } }
                return n;
            })();
            try { return await vxRenOcupado; } catch (e) { console.warn('Trazas del cambio de código:', e); return 0; } finally { vxRenOcupado = null; }
        }
        /* Texto para la ventana del cambio de código: cuántas trazas de otros módulos tiene el nodo. */
        async function vxContarTrazas(id) {
            if (!VX.io || !VX.P || !vxLinked()) return '';
            const ENL = await import('../../motor/enlaces.js'), c = ENL.contarRef(await ENL.leerEnlaces(VX.io, VX.P), 'plan:' + id);
            const N = { req: 'Requisitos', vv: 'V&V', cal: 'Calificación', road: 'Roadmap' };
            return c.total ? `${c.total} traza${c.total > 1 ? 's' : ''} (${Object.entries(c.porModulo).map(([k, v]) => `${N[k] || k} ${v}`).join(', ')})` : 'sin trazas de otros módulos';
        }
        /* Demostración: trazas de ejemplo entre nodos de la PBS de ejemplo y requisitos de la demo. */
        async function vxDemoTrazas() {
            if (VX.PR.ESCRITORIO || !VX.PR.mismaCarpeta(VX.P, VX.PR.CARPETA_DEMO) || !vxCanWrite() || !globalNodes['TAC-AIR']) return;
            await VX.ENL.sembrarTrazas(VX.io, VX.P, [['plan:TAC-AIR', 'req:EPS-L1-001'], ['plan:TAC-GCS', 'req:COM-L0-001'], ['plan:CRUISE-AERO', 'req:EST-FUS-L2-001'], ['plan:TAC-AIR', 'vv:I-01'], ['plan:TAC-GCS', 'vv:SYS-04']],
                { por: (vxMe() && vxMe().nombre) || VX.ident.cuenta, cuenta: VX.ident.cuenta, perfil: VX_MOD });
        }
        function vxTabs() {
            
            const act = planMode ? 'openPlan()' : hireMode ? 'openHires()' : subMode ? 'openSub()' : repMode ? '' : 'home';
            document.querySelectorAll('[data-vx-tab]').forEach(b => b.classList.toggle('vx-on', b.dataset.vxTab === act));
            const p = document.getElementById('vx-proj'), d = cur();
            // Como en Requisitos y V&V: código y nombre del proyecto (ficha del motor); la PBS concreta, en el título
            // Dentro de Vértice hay una sola PBS, la del proyecto (sin el gestor de dashboards locales de la PBS independiente)
            if (p && d) { const pr = VX.proyecto || {}; p.innerHTML = `${pr.codigo ? `<b>${esc(pr.codigo)}</b> · ` : ''}${esc(pr.nombre || d.title || '')}${d.vertice ? '' : ' <span class="vx-local">sin PBS del proyecto</span>'}`; }
            const w = document.getElementById('vx-who-t');
            if (w) { const su = VX.R && VX.ident && VX.PR.esSuper(VX.R, VX.ident.cuenta), rs = su ? ['Superusuario'] : (VX.roles || []).map(r => VX.PR.nombreRol(VX.R, VX_MOD, r));
                w.textContent = `${(VX.R && VX.ident && VX.PR.nombreDe(VX.R, VX.ident.cuenta, '')) || (VX.ident && (VX.ident.nombre || VX.ident.cuenta)) || ''} · ${rs.length ? rs.join(', ') : 'sin rol en Planificación'}`; }
            vxGuard();
        }
        // Edición según el rol: sin rol, solo lectura; responsable de producto, solo sus productos
        function vxGuard() {
            
            const mb = document.getElementById('mode-btn'), ok = vxCanEditHere();
            if (mb) { mb.disabled = !ok; mb.title = ok ? '' : !vxCanWrite() ? 'Solo lectura: no tienes rol en la PBS' : 'Solo editas los productos de los que eres responsable'; mb.classList.toggle('opacity-40', !ok); }
            if (!ok && editMode) { editMode = false; try { if (currentRoot && selectedId) renderDashboard(selectedId, true); } catch (e) { } }
        }
        /* Estado de la PBS en las fases comunes del motor (motor/interfaz/estado.js) */
        const VX_FASE = { iniciando: ['inicio'], 'sin-proyecto': ['sin-datos', 'Sin proyecto abierto'], 'sin-pbs': ['sin-datos', 'El proyecto aún no tiene PBS'], ok: ['ok'], pendiente: ['pendiente'], guardando: ['guardando'], error: ['sin-conexion'], 'solo-lectura': ['solo-lectura'], local: ['sin-datos', 'Solo en este equipo'] };
        function vxPaint() {
            
            const linked = vxLinked();
            let st = VX.P && !linked && VX.estado !== 'sin-pbs' && VX.estado !== 'iniciando' && VX.estado !== 'error' ? 'local' : VX.estado;
            // El almacén puede estar publicando lo pendiente durante una lectura (fusión con lo publicado por otro)
            if ((st === 'ok' || st === 'pendiente') && VX.alm && VX.alm.estado.fase === 'guardando') st = 'guardando';
            const c = document.getElementById('vx-chip'), t = document.getElementById('vx-chip-t');
            if (c && t) { const [fase, texto] = VX_FASE[st] || [st]; t.textContent = VX.ES ? VX.ES.textoEstado({ fase, texto, revision: st === 'ok' ? VX.rev : 0, conflictos: VX.conflictos.length }) : (texto || st); c.dataset.st = st; c.dataset.fase = fase; c.title = VX.err || ''; }
            vxBanner(); vxTabs(); vxResumenLuego();
        }
        function vxBanner() {
            let b = document.getElementById('vx-banner');
            const need = VX.estado === 'sin-pbs' || VX.estado === 'sin-proyecto';
            if (!need) { if (b) b.remove(); return; }
            if (!b) { b = document.createElement('div'); b.id = 'vx-banner'; b.className = 'vx-banner'; const tabs = document.querySelector('header.vx-tabs'); tabs.parentNode.insertBefore(b, tabs.nextSibling); }
            if (VX.estado === 'sin-proyecto') { b.innerHTML = `<b>No hay ningún proyecto abierto.</b> Ábrelo o créalo en la pantalla inicial de Vértice; mientras tanto, la PBS trabaja con datos de este equipo. <button class="vx-btn" onclick="verticeCambiarPerfil()">Ir a la pantalla inicial</button>`; return; }
            b.innerHTML = `<b>Proyecto activo: ${esc((VX.proyecto && VX.proyecto.nombre) || VX.P)}.</b> Todavía no tiene PBS. La crea un técnico o el responsable de Planificación al abrir este módulo; la verás aquí en cuanto exista.`;
        }
        /* La PBS del proyecto se prepara sola: en la carpeta de demostración, con el ejemplo; si no, vacía con el nombre del proyecto. */
        async function vxPrepararPBS() {
            if (!vxCanWrite() || await vxReadOfficial()) return;
            const demo = !VX.PR.ESCRITORIO && VX.PR.mismaCarpeta(VX.P, VX.PR.CARPETA_DEMO), d = cur();
            await vxAdopt(demo && d ? d.id : 'nuevo');
        }
        /* Buscador común: productos, sistemas y componentes de la PBS. */
        function vxBuscar(q) {
            q = String(q || '').trim().toLowerCase();
            const T = { Portfolio: 'Portfolio', Product: 'Producto', System: 'Sistema', Subsystem: 'Subsistema', Component: 'Componente' };
            return Object.values(globalNodes || {}).filter(n => !q || (n.id + ' ' + n.name + ' ' + (n.owner || '')).toLowerCase().includes(q))
                .sort((a, b) => (String(b.id).toLowerCase().startsWith(q) - String(a.id).toLowerCase().startsWith(q)) || String(a.id).localeCompare(String(b.id), 'es', { numeric: true })).slice(0, 60)
                .map(n => ({ id: n.id, titulo: n.name, sub: (T[n.type] || n.type) + (n.owner ? ' · ' + n.owner : '') + (n.status ? ' · ' + n.status : ''), abrir: () => goNode(n.id) }));
        }
        const VX_TUT = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Cabecera, árbol PBS, planificación y manual.', pasos: [
            { t: 'Planificación', x: 'Árbol de producto (PBS) con tareas e hitos, avance técnico, planificación, recursos, contrataciones y subcontratación. La PBS es la del proyecto activo y la comparte todo el equipo.' },
            { t: 'Pestañas', x: 'PBS (árbol y fichas), Planificación (Gantt), Contrataciones, Subcontratación y Configuración.', sel: 'header.vx-tabs' },
            { t: 'Estado', x: 'Si tus cambios están guardados en la carpeta del proyecto, la revisión publicada y los conflictos.', sel: '#vx-chip' },
            { t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para ir a un producto, sistema o componente.', sel: '#vx-buscar' },
            { t: 'Manual', x: 'El manual completo, también con F1.', sel: '#vx-top .vx-btn' }] }];
        function vxEstadoModal() {
            const d = vxDash(), me = vxMe();
            const rows = [['Proyecto', VX.P || '—'], ['Usuario', ((me && me.nombre) || '') + ' · ' + ((VX.ident && VX.ident.cuenta) || '')], ['Roles en Planificación', VX.R ? (VX.roles.map(r => VX.PR.nombreRol(VX.R, VX_MOD, r)).join(', ') || (vxOwnsAny() ? 'responsable de producto (edita sus productos)' : 'ninguno: solo lectura')) : 'sin registro de usuarios'],
                ['Datos en', VX.P ? vxDir() + '/pbs.json' : '—'], ['Revisión publicada', VX.rev || '—'], ['Cambios sin publicar', d && vxPending(d) ? 'sí' : 'no'], ['Última comprobación', VX.ultimo ? VX.ultimo.toLocaleTimeString('es-ES') : '—'], ['Error', VX.err || '—']];
            document.getElementById('list-title').textContent = 'PBS · carpeta del proyecto';
            document.getElementById('list-body').innerHTML = `<div class="text-xs">${rows.map(([k, v]) => `<div class="flex justify-between gap-3 border-t border-slate-800 py-1"><span class="text-slate-500">${k}</span><span class="text-right">${esc(String(v))}</span></div>`).join('')}</div>
                <div class="flex flex-wrap gap-2"><button onclick="vxSync()" class="${ADD_BTN}">COMPROBAR AHORA</button><button onclick="vxUsuarios()" class="${ADD_BTN}">USUARIOS Y ROLES</button></div>
                <div class="text-sm font-bold mt-2">Conflictos (${VX.conflictos.length})</div>
                ${VX.conflictos.length ? `<div class="text-xs text-slate-400">Tus cambios en estos elementos coincidían con otros publicados antes; se ha mantenido la versión publicada.</div>${VX.conflictos.slice(0, 50).map(c => `<div class="text-xs border-t border-slate-800 py-1">${esc(c.what)} · ${esc(c.por || '')} · ${esc(String(c.fecha).slice(11, 16))}</div>`).join('')}<button onclick="vxVaciarConflictos(); closeList()" class="${ADD_BTN} self-start">VACIAR LA LISTA</button>` : '<div class="text-xs text-slate-400">Ninguno.</div>'}`;
            document.getElementById('list-modal').classList.remove('hidden');
        }

        {   // Planificación solo existe dentro de Vértice
            document.documentElement.classList.add('en-vertice', 'vx');
            vxHeader(); vxCaso();
            // Una sola PBS, la del proyecto: sin gestor ni cambio de dashboards locales
            openDashSwitcher = function () { vxEstadoModal(); };
            const _showTab = typeof showTab === 'function' ? showTab : null;
            if (_showTab) showTab = function (t) { return _showTab.call(this, t === 'dash' ? 'base' : t); };
            // Las vistas y el equipo se envuelven para el aspecto de Vértice y los roles
            const _applyView = applyView; applyView = function () { const r = _applyView.apply(this, arguments); vxTabs(); return r; };
            const _renderDashboard = renderDashboard; renderDashboard = function (nodeId) { const r = _renderDashboard.apply(this, arguments); try { vxTrazas(nodeId); } catch (e) { console.warn(e); } return r; };
            const _toggleMode = toggleMode; toggleMode = function () { if (!editMode && !vxCanEditHere()) { toast(!vxCanWrite() ? 'Solo lectura: no tienes rol en la PBS.' : 'Solo editas los productos de los que eres responsable.'); return; } return _toggleMode.apply(this, arguments); };
            ['renameMember', 'delMember', 'applyTeamCsv', 'addMember'].forEach(f => { if (typeof window[f] === 'function') { const o = window[f]; window[f] = function () { if (vxTeamLocked()) { try { renderTeam(); } catch (e) { } return; } return o.apply(this, arguments); }; } });
            const _setRole = typeof setMemberRole === 'function' ? setMemberRole : null;
            if (_setRole) setMemberRole = function (i, v) { const d = cur(); if (VX.R && vxLinked()) { const u = Object.values(VX.R.usuarios).filter(x => x.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))[i]; if (u) { d.perfiles = d.perfiles || {}; d.perfiles[u.clave] = clean(v); } } return _setRole.apply(this, arguments); };
            const _renderTeam = typeof renderTeam === 'function' ? renderTeam : null;
            if (_renderTeam) renderTeam = function () {
                const r = _renderTeam.apply(this, arguments);
                if (VX.R && vxLinked()) {
                    document.querySelectorAll('#team-body input[aria-label="Nombre"]').forEach(i => { i.readOnly = true; i.title = 'Se cambia en «Usuarios y roles»'; });
                    document.querySelectorAll('#team-body button[onclick^="delMember"]').forEach(b => b.classList.add('vx-hide'));
                    const box = document.getElementById('team-body');
                    if (box && !document.getElementById('vx-team-note')) box.insertAdjacentHTML('beforebegin', `<div id="vx-team-note" class="vx-note">${VX_TEAM_MSG} Aquí se edita el perfil profesional de cada persona. <button class="vx-btn" onclick="vxUsuarios()">Usuarios y roles</button></div>`);
                }
                return r;
            };
            (async function vxBoot() {
                for (let k = 0; k < 200 && !(DB && DB.list && DB.list.length && cur()); k++) await new Promise(r => setTimeout(r, 50));
                try {
                    VX.PR = await import('../../motor/proyecto.js'); VX.ES = await import('../../motor/interfaz/estado.js');
                    const [CAB, BUS, TUT, BZ, MEN, ENL] = await Promise.all(['cabecera', 'buscador', 'tutorial'].map(f => import('../../motor/interfaz/' + f + '.js')).concat([import('../../motor/buzon.js'), import('../../motor/mensajes.js'), import('../../motor/enlaces.js')]));
                    let tut = null;
                    VX.acc = CAB.crearAcciones({ perfil: VERTICE_INICIO,
                        buscar: () => BUS.abrirBuscador({ placeholder: 'Buscar productos, sistemas y componentes…', buscar: vxBuscar, irA: [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuarios y módulos', href: VERTICE_INICIO }] }),
                        tutorial: () => (tut = tut || TUT.crearTutorial({ modulo: 'Planificación', intro: 'Visitas guiadas por el módulo Planificación: te señalan cada parte y no cambian nada.', itinerarios: VX_TUT, clave: 'plan-tutorial' })).abrirLista(),
                        deshacer: (VX.DH = await import('../../motor/deshacer.js'), VX.pila = VX.DH.crearDeshacer({ avisar: m => toast(m), aplicar: vxAplicarDeshacer })) });
                    const hueco = document.getElementById('vx-acc'); if (hueco) hueco.replaceWith(VX.acc.el);
                    CAB.atajoBuscar(() => document.getElementById('vx-buscar').click());
                    VX.io = await VX.PR.abrirIo(VX.PR.ESCRITORIO ? null : VX.PR.identidadDemo());
                    VX.ident = await VX.PR.identidad(VX.io);
                    VX.P = await VX.PR.carpetaProyecto(VX.io);
                    if (!VX.PR.ESCRITORIO && VX.P === VX.PR.CARPETA_DEMO) await VX.PR.asegurarDemo(VX.io, VX.P);
                    if (!VX.P) { VX.estado = 'sin-proyecto'; vxPaint(); return; }
                    await vxRegistro();
                    VX.buzon = BZ.crearBuzon({ perfil: VX_MOD, io: () => VX.io, P: () => VX.P, ident: () => VX.ident, nombre: () => (vxMe() && vxMe().nombre) || VX.ident.cuenta,
                        mensajes: () => VX.mensajes, enlaces: () => VX.enlaces, conRol: () => VX.roles.length > 0, claseBoton: 'btn sm',
                        recargar: async () => { VX.mensajes = await MEN.leerMensajes(VX.io, VX.P).catch(() => []); VX.buzon.actualizar(); }, toast });
                    VX.acc.ponerBuzon(VX.buzon.boton);
                    const leerBuzon = async () => { VX.mensajes = await MEN.leerMensajes(VX.io, VX.P).catch(() => []); VX.enlaces = await ENL.leerEnlaces(VX.io, VX.P).catch(() => []); VX.buzon.actualizar(); };
                    await leerBuzon(); VX.leerBuzon = leerBuzon;
                    // Almacén común en modo copia para pbs/pbs.json (mismo fichero, bloqueo y formato); lo lee el sondeo de la página
                    const AL = await import('../../motor/almacen/almacen.js'); VX.FU = await import('../../motor/almacen/fusion.js');
                    VX.alm = AL.abrirAlmacen({ io: VX.io, P: VX.P, modulo: VX_MOD, ident: VX.ident, motor: 'documento', modo: 'copia', carpeta: vxDir(), fichero: 'pbs.json', bloqueo: VX_LOCK, copias: 50, sondeoExterno: true,
                        copia: vxCopia, fusionar: vxMerge, extraer: o => o.dash,
                        mensajeOcupado: t => 'La PBS está ocupada por ' + ((t && t.cuenta) || 'otro equipo') + '; se reintentará',
                        envolver: (dash, { revision, ident }) => { const me = vxMe(), t = new Date().toISOString();
                            return { formato: VX_FORMATO, version: 1, revision, actualizado: t, proyecto: VX.proyecto, publicadoPor: { cuenta: ident.cuenta, nombre: (me && me.nombre) || ident.nombre || ident.cuenta, equipo: ident.equipo || '', fecha: t }, dash }; } });
                    VX.alm.on('estado', e => { if (e.fase === 'guardando') vxPaint(); });   // el chip muestra «Guardando…» también cuando publica el almacén
                    Object.defineProperty(VX, 'conflictos', { configurable: true, get: () => VX.alm.conflictos.map(c => Object.assign({}, c, { what: c.que })) });
                    await vxPrepararPBS();
                    const off = await vxReadOfficial(), d = vxDash();
                    if (off) { if (!d) vxCreateLocal(off); else { if (d !== cur()) loadDash(d.id); vxTeam(d); await vxSync(); } }
                    else { VX.estado = 'sin-pbs'; if (d) delete d.vertice; }
                    await vxProveedores(); vxPaint(); if (!VX.foto) vxAnotarPaso();
                    // Trazas con Requisitos (panel en la ficha del nodo), resumen público y apertura directa (?ir=plan:<nodo>)
                    VX.ENL = ENL; VX.MOD = await import('../../motor/modulos.js'); VX.TRZ = await import('../../motor/interfaz/trazas.js');
                    await vxDemoTrazas(); vxIr(); vxResumenLuego(); vxTerminarRenombres();
                } catch (e) { VX.err = (e && e.message) || String(e); VX.estado = 'error'; vxPaint(); }
                // Sondeo común del motor: la PBS y el buzón fallan por separado y esperan más tras un error; con la pestaña oculta no lee
                const SO = await import('../../motor/sondeo.js').catch(() => null);
                const pbs = async () => { await vxSync(); if (VX.estado === 'error') throw new Error(VX.err || 'Error'); };
                if (SO) VX.sondeo = SO.crearSondeo({ intervalo: 6000, tareas: [{ id: 'pbs', leer: pbs }].concat(VX.leerBuzon ? [{ id: 'buzon', leer: VX.leerBuzon }] : []) }), VX.sondeo.iniciar();
                else setInterval(() => { if (!document.hidden) vxSync(); }, 6000);
            })();
        }
