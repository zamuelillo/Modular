/* =====================================================================
 * SINCRONIZACIÓN CON LA CARPETA COMPARTIDA (1.2 · Fase D)
 * ---------------------------------------------------------------------
 * La carpeta compartida es una carpeta de SharePoint/OneDrive sincronizada
 * en el equipo (la aplicación no necesita permisos ni registro en SharePoint:
 * solo lee y escribe ficheros con File System Access). Disposición:
 *   <carpeta>/proyectos/<id>/meta.json        nombre del proyecto
 *   <carpeta>/proyectos/<id>/rev-0001.json    revisiones INMUTABLES
 * Publicación secuencial: cada «Sincronizar» crea la revisión siguiente. Como
 * cada revisión es un fichero nuevo y nadie reescribe los ya publicados,
 * OneDrive no genera copias en conflicto. Si otra persona publicó antes de
 * que publiques, no se sobrescribe nada: se avisa y se conserva tu versión.
 * La revisión vigente es la de número más alto presente en la carpeta.
 * Estados: sin carpeta · no publicado · pendiente de publicar · revisión nueva
 * · sincronizado · carpeta no disponible · conflicto · error.
 * ===================================================================== */
const Sync = {
  carpeta: null, nombre: '', sync: null, estado: 'sin-carpeta', remotoRev: 0, remotos: [], msg: '', ocupado: false,
  copiasConflicto: [], previo: null, _esc: -1, _huella: null, ev: new EventTarget(), _t: null,
  soporta: () => typeof window.showDirectoryPicker === 'function',
  emitir() { this.ev.dispatchEvent(new Event('estado')); },
  get H() { return this._H || (this._H = new AlmacenCarpeta(null)); },

  async iniciar() {
    try { this.sync = (await DB.get('sync')) || {}; } catch { this.sync = {}; }
    try { this.previo = (await DB.get('sync-previo')) || null; } catch { this.previo = null; }
    try { const h = await DB.get('sync-carpeta'); if (h?.kind === 'directory') { this.carpeta = h; this.nombre = h.name; } } catch { /* el almacén no guarda manejadores */ }
    await this.refrescar();
    clearInterval(this._t); this._t = setInterval(() => { if (!this.ocupado) this.refrescar(); }, 30000);
  },
  async guardarSync() { try { await DB.guardar('sync', this.sync); } catch { /* se reintenta en la próxima sincronización */ } },

  /* ---- carpeta ---- */
  async elegir() {
    if (!this.soporta()) { this.msg = 'Este navegador no permite elegir carpetas (usa Edge o Chrome).'; return this.emitir(); }
    try { this.carpeta = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { if (e?.name !== 'AbortError') { this.msg = 'No se pudo abrir la carpeta: ' + (e?.message || e); this.emitir(); } return; }
    this.nombre = this.carpeta.name; this.msg = '';
    try { await DB.put('sync-carpeta', this.carpeta); } catch { this.msg = 'La carpeta se usará en esta sesión; este almacén no puede recordarla.'; }
    await this.refrescar();
  },
  async desconectar() {
    this.carpeta = null; this.nombre = ''; this.remotos = []; this.remotoRev = 0; this.msg = '';
    try { await DB.del('sync-carpeta'); } catch { /* sin manejador guardado */ }
    await this.refrescar();
  },
  async permiso(pedir) {
    if (!this.carpeta) return false;
    if (!this.carpeta.queryPermission) return true;
    let p = await this.carpeta.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && pedir && this.carpeta.requestPermission) p = await this.carpeta.requestPermission({ mode: 'readwrite' });
    return p === 'granted';
  },
  async dirProyectos(crear = false) { const r = await this.carpeta.getDirectoryHandle('proyectos', { create: crear }); return r; },
  async revs(dir) {
    const nums = [], raros = [];
    for await (const [n] of dir.entries()) {
      const m = n.match(/^rev-(\d{4,})\.json$/);
      if (m) nums.push(+m[1]); else if (/^rev-/.test(n)) raros.push(n);
    }
    return { max: nums.length ? Math.max(...nums) : 0, raros };
  },

  /* ---- contenido y huella del proyecto abierto ---- */
  async contenido() {
    return { sesion: Store.sesion(), arbol: Store.arbol, registro: Registro.lista, proyecto: Store.proyecto, versiones: await DB.listarVersiones() };
  },
  /* Lo que cuenta como «cambio local»: no el instante de guardado, el registro interno de mensajes ni los ids de versión. */
  texto(o) {
    const s = clone(o.sesion || {}); delete s.guardado; if (s.motor) delete s.motor.log;
    return JSON.stringify({ s, a: o.arbol, r: o.registro, p: o.proyecto, v: (o.versiones || []).map(({ id, pid, ...r }) => r) });
  },
  async huellaDe(o) {
    const t = this.texto(o);
    try { if (globalThis.crypto?.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } } catch { /* sin SubtleCrypto */ }
    return sha256(t);
  },
  async huellaLocal() {
    return this.huellaDe(await this.contenido());
  },

  /* ---- estado ---- */
  async refrescar() {
    if (!this.carpeta) { this.estado = 'sin-carpeta'; this.remotos = []; return this.emitir(); }
    try {
      if (!(await this.permiso(false))) { this.estado = 'sin-conexion'; this.msg = 'Pulsa «Reconectar» para dar de nuevo permiso a la carpeta.'; return this.emitir(); }
      await this.listar();
      if (!this.sync?.remotoId) this.estado = 'local';
      else {
        const dirty = (await this.huellaLocal()) !== this.sync.huella;
        this.estado = this.remotoRev > (this.sync.base || 0) ? (dirty ? 'conflicto' : 'remoto-nuevo') : (dirty ? 'pendiente' : 'sincronizado');
      }
      if (this.estado !== 'conflicto' && this.msg.startsWith('Pulsa «Reconectar»')) this.msg = '';
    } catch (e) { this.estado = 'sin-conexion'; this.msg = 'No se puede leer la carpeta: ' + (e?.message || e); }
    this.emitir();
  },
  async listar() {
    this.remotos = []; this.remotoRev = 0; this.copiasConflicto = [];
    let raiz; try { raiz = await this.dirProyectos(false); } catch (e) { if (e?.name === 'NotFoundError') return; throw e; }
    for await (const [id, h] of raiz.entries()) {
      if (h.kind !== 'directory') continue;
      const meta = await this.H._leer(h, 'meta.json').catch(() => undefined), { max, raros } = await this.revs(h);
      this.remotos.push({ id, nombre: meta?.nombre || id, rev: max });
      if (id === this.sync?.remotoId) { this.remotoRev = max; this.copiasConflicto = raros; }
    }
  },

  /* ---- acciones ---- */
  async sincronizar() {
    if (this.ocupado) return;
    if (!this.carpeta) { Store.ir('proyectos'); return; }
    if (typeof Manual !== 'undefined' && Manual.s?.practica) { this.msg = 'Termina el modo práctica antes de sincronizar.'; return this.emitir(); }
    this.ocupado = true; this.emitir();
    try {
      if (!(await this.permiso(true))) { this.estado = 'sin-conexion'; this.msg = 'Sin permiso sobre la carpeta.'; return; }
      await this.refrescar();
      switch (this.estado) {
        case 'local': case 'pendiente': await this.publicar(); break;
        case 'remoto-nuevo': await this.traer(this.remotoRev); break;
        case 'conflicto': this.msg = `Otra persona publicó la revisión ${this.remotoRev} mientras tenías cambios sin publicar. No se ha sobrescrito nada: elige cómo resolverlo.`; Store.ir('proyectos'); break;
        case 'sincronizado': this.msg = `Ya estás al día (revisión ${this.sync.base}).`; break;
      }
    } catch (e) { this.estado = 'error'; this.msg = 'Error al sincronizar: ' + (e?.message || e); }
    finally { this.ocupado = false; this.emitir(); }
  },
  async publicar() {
    const raiz = await this.dirProyectos(true);
    let id = this.sync.remotoId, base = this.sync.base || 0, dir;
    if (!id) {
      id = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      dir = await raiz.getDirectoryHandle(id, { create: true });
      await this.H._escribir(dir, 'meta.json', { id, nombre: DB.proyectoActivo()?.nombre || 'Proyecto', creado: new Date().toISOString() });
    } else dir = await raiz.getDirectoryHandle(id);
    const { max } = await this.revs(dir);
    if (max > base) { this.estado = 'conflicto'; this.msg = `Otra persona publicó la revisión ${max} mientras preparabas la tuya. No se ha sobrescrito nada.`; return; }
    const n = max + 1, c = await this.contenido(), quien = Store.proyecto.equipo?.find(p => p.id === Store.proyecto.activa)?.nombre || 'sin firmar';
    await this.H._escribir(dir, `rev-${String(n).padStart(4, '0')}.json`, { v: 1, rev: n, base, fecha: new Date().toISOString(), autor: quien, nombre: DB.proyectoActivo()?.nombre, contenido: c });
    this.sync = { ...this.sync, remotoId: id, base: n, huella: await this.huellaDe(c) };
    await this.guardarSync(); this._esc = -1;
    if (this.sync.copia) descargar(`arbitro_copia_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify({ app: 'arbitro-arquitectura', formato: 1, exportado: new Date().toISOString(), sesion: c.sesion, arbol: c.arbol, borrador: null, asistente: Store.asistente ?? null, proyecto: c.proyecto, registro: c.registro, versiones: c.versiones }), 'application/json');
    this.msg = `Publicada la revisión ${n}.`; await this.refrescar();
  },
  async leerRev(id, n) {
    const dir = await (await this.dirProyectos(false)).getDirectoryHandle(id);
    const r = await this.H._leer(dir, `rev-${String(n).padStart(4, '0')}.json`);
    if (!r?.contenido?.sesion?.motor) throw new Error(`la revisión ${n} no es válida`);
    return r;
  },
  /* Escribe el contenido de una revisión en el proyecto local `pid`. */
  async aplicar(pid, r) {
    const o = r.contenido, A = DB.almacen, k = n => `p.${pid}.${n}`;
    await A.put(k('sesion'), o.sesion);
    if (o.arbol?.elementos) await A.put(k('arbol'), o.arbol); else await A.del(k('arbol'));
    await A.put(k('registro'), o.registro || []);
    await A.put(k('proyecto'), o.proyecto || { equipo: [], activa: null });
    await A.del(k('diario'));
    for (const v of (await A.listarVersiones()).filter(x => x.pid === pid)) await A.borrarVersion(v.id);
    for (const v of o.versiones || []) { const { id: _i, ...x } = v; await A.agregarVersion({ ...x, pid }, 1e9); }
    return this.huellaDe(o);
  },
  async traer(n) {
    const id = this.sync.remotoId, r = await this.leerRev(id, n);
    this.previo = { fecha: new Date().toISOString(), contenido: await this.contenido() };   // por si hace falta volver
    await DB.guardar('sync-previo', this.previo);
    const huella = await this.aplicar(DB.pid, r);
    this.sync = { ...this.sync, base: n, huella }; await DB.guardar('sync', this.sync);
    Proyectos.recargar();
  },
  /* Conflicto: «copia» guarda tu versión como proyecto aparte y trae la última revisión. */
  async resolver(modo) {
    if (this.estado !== 'conflicto') return;
    this.ocupado = true; this.emitir();
    try {
      if (modo === 'copia') {
        const nombre = (DB.proyectoActivo()?.nombre || 'Proyecto') + ' (mi versión)';
        await DB.duplicarProyecto(DB.pid, nombre);
        const dup = DB.indice.lista.at(-1); await DB.almacen.put(`p.${dup.id}.sync`, {});   // la copia no queda enlazada a la carpeta
        await this.traer(this.remotoRev);
      }
    } catch (e) { this.estado = 'error'; this.msg = 'No se pudo resolver: ' + (e?.message || e); }
    finally { this.ocupado = false; this.emitir(); }
  },
  async restaurarPrevio() {
    if (!this.previo?.contenido) return;
    const r = { contenido: this.previo.contenido };
    this.sync = { ...this.sync, huella: '' }; await DB.guardar('sync', this.sync);
    await this.aplicar(DB.pid, r); await DB.guardar('sync-previo', null); this.previo = null;
    Proyectos.recargar();
  },
  /* Trae como proyecto local uno que solo está en la carpeta compartida. */
  async importar(id) {
    this.ocupado = true; this.emitir();
    try {
      const rev = this.remotos.find(r => r.id === id)?.rev; if (!rev) throw new Error('el proyecto no tiene revisiones');
      const r = await this.leerRev(id, rev), pid = await DB.crearProyecto(r.nombre || id);
      const huella = await this.aplicar(pid, r);
      await DB.almacen.put(`p.${pid}.sync`, { remotoId: id, base: rev, huella });
      await DB.abrirProyecto(pid); Proyectos.recargar();
    } catch (e) { this.estado = 'error'; this.msg = 'No se pudo traer el proyecto: ' + (e?.message || e); }
    finally { this.ocupado = false; this.emitir(); }
  },
  /* Acción del chip de la cabecera según el estado. */
  async accionChip() {
    if (this.estado === 'sin-conexion') { try { await this.permiso(true); } catch { /* sin permiso */ } return this.refrescar(); }
    if (['sin-carpeta', 'conflicto', 'error'].includes(this.estado)) return Store.ir('proyectos');
    return this.sincronizar();
  },
  async opcionCopia(v) { this.sync = { ...this.sync, copia: !!v }; await this.guardarSync(); this.emitir(); }
};

const ETIQUETA_SYNC = {
  ocupado: ['⟳ Sincronizando…', 'border-slate-700 text-slate-300'],
  'sin-carpeta': ['☁ Sin carpeta compartida', 'border-slate-700 text-slate-400'],
  local: ['☁ No publicado', 'border-slate-600 text-slate-300'],
  pendiente: ['☁ Pendiente de publicar', 'border-amber-600 bg-amber-950 text-amber-200'],
  'remoto-nuevo': ['☁ Hay una revisión nueva', 'border-sky-600 bg-sky-950 text-sky-200'],
  sincronizado: ['☁ Sincronizado', 'border-emerald-800 text-emerald-300'],
  'sin-conexion': ['☁ Carpeta no disponible', 'border-amber-600 bg-amber-950 text-amber-200'],
  conflicto: ['⚠ Conflicto', 'border-red-600 bg-red-950 text-red-200'],
  error: ['⚠ Error de sincronización', 'border-red-600 bg-red-950 text-red-200']
};
