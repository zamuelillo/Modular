/* #####################################################################
 * PARTE B · ESTADO DE LA APLICACIÓN E INTERFAZ
 * ##################################################################### */

/* localStorage solo para preferencias de interfaz (pestaña activa) y para
   migrar datos de versiones anteriores. Los DATOS viven en IndexedDB. */
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* almacenamiento no disponible */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* idem */ } }
};
const K_TAB = 'arbitro.v2.tab';
const K_LEGADO = { sesion: 'arbitro.v2.sesion', borrador: 'arbitro.v2.borrador' };

/* =====================================================================
 * CAPA DE PERSISTENCIA · IndexedDB
 * ---------------------------------------------------------------------
 * Base de datos del navegador "ArbitroDB" (no es la caché HTTP):
 *   kv         clave → objeto
 *                'sesion'   línea base, estado actual, trading, escalamiento,
 *                           historial de ECO aplicados, traza y cola
 *                'borrador' borrador de la vista de edición
 *   versiones  autoincremental: una instantánea por cada línea base
 *              cargada o guardada (máx. 200, DB.MAX_VERSIONES), para restaurarla.
 * Cada cambio del Store se escribe al momento (una transacción por cambio;
 * IndexedDB ejecuta en orden las transacciones del mismo almacén).
 * Funciona igual en cualquier sistema operativo: todo va dentro del HTML.
 * Si IndexedDB no está disponible (p. ej. algunos navegadores con file://
 * o en modo privado) cae a localStorage y, en último caso, a memoria,
 * avisando en la interfaz.
 * Qué la borra: NO limpiar historial ni caché. SÍ borrar "cookies y datos
 * de sitios" o el perfil del navegador → usar la copia de seguridad .json.
 * ===================================================================== */
/* =====================================================================
 * INTERFAZ ALMACÉN (1.1)
 * ---------------------------------------------------------------------
 * DB delega en un "almacén" con este contrato (todos los métodos async):
 *   modo                       'idb' | 'ls' | 'memoria' | 'carpeta'
 *   abrir()                    prepara el almacén (puede lanzar)
 *   get(k) / put(k,v) / del(k) clave → objeto JSON
 *   listarVersiones()          todas, en cualquier orden
 *   agregarVersion(v, max)     añade y recorta a las `max` más recientes
 *   actualizarVersion(v) / borrarVersion(id) / reemplazarVersiones(lista)
 *   borrarTodo()
 * Implementaciones: AlmacenNavegador (IndexedDB → localStorage → memoria),
 * AlmacenCarpeta (File System Access: una carpeta real, p. ej. sincronizada
 * con SharePoint) y AlmacenPrueba (carpeta simulada en memoria, para tests).
 * ===================================================================== */
class AlmacenNavegador {
  constructor() { this.nombre = 'ArbitroDB'; this.version = 1; this.db = null; this.modo = 'memoria'; this.mem = new Map(); this.aviso = ''; this.onAviso = null; }
  async abrir() {
    try {
      if (!window.indexedDB) throw new Error('el navegador no ofrece IndexedDB');
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open(this.nombre, this.version);
        r.onupgradeneeded = () => {
          const db = r.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          if (!db.objectStoreNames.contains('versiones')) db.createObjectStore('versiones', { keyPath: 'id', autoIncrement: true });
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('bloqueada por otra pestaña con una versión anterior'));
      });
      this.db.onversionchange = () => { this.db.close(); if (this.onAviso) this.onAviso('La base de datos se ha cerrado desde otra pestaña. Recarga la página.'); };
      this.modo = 'idb';
    } catch (e) {
      try { localStorage.setItem('arbitro.db.prueba', '1'); localStorage.removeItem('arbitro.db.prueba'); this.modo = 'ls'; }
      catch { this.modo = 'memoria'; }
      this.aviso = `IndexedDB no disponible (${e.message || e}). Guardando en ${this.modo === 'ls' ? 'localStorage (capacidad limitada)' : 'memoria: los datos se perderán al cerrar'}. Usa la copia de seguridad.`;
    }
  }
  tx(store, modo, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, modo), r = fn(t.objectStore(store));
      let out;
      if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('transacción abortada (¿cuota excedida?)'));
    });
  }
  async get(k) {
    if (this.modo === 'idb') return this.tx('kv', 'readonly', s => s.get(k));
    if (this.modo === 'ls') { const v = localStorage.getItem('arbitro.db.' + k); return v ? JSON.parse(v) : undefined; }
    return this.mem.has(k) ? clone(this.mem.get(k)) : undefined;
  }
  async put(k, v) {
    if (this.modo === 'idb') return this.tx('kv', 'readwrite', s => s.put(v, k));   // la copia estructurada se hace aquí, síncrona
    if (this.modo === 'ls') return localStorage.setItem('arbitro.db.' + k, JSON.stringify(v));
    this.mem.set(k, clone(v));
  }
  async del(k) {
    if (this.modo === 'idb') return this.tx('kv', 'readwrite', s => s.delete(k));
    if (this.modo === 'ls') return localStorage.removeItem('arbitro.db.' + k);
    this.mem.delete(k);
  }
  async listarVersiones() { return this.modo === 'idb' ? this.tx('versiones', 'readonly', s => s.getAll()) : ((await this.get('versiones')) || []); }
  async agregarVersion(v, max) {
    if (this.modo === 'idb') {
      await this.tx('versiones', 'readwrite', s => s.add(clone(v)));
      const ids = await this.tx('versiones', 'readonly', s => s.getAllKeys());
      const sobran = ids.length - max;
      if (sobran > 0) await this.tx('versiones', 'readwrite', s => { ids.slice(0, sobran).forEach(id => s.delete(id)); });
    } else {
      const l = (await this.get('versiones')) || [];
      l.push({ ...clone(v), id: (l.reduce((a, x) => Math.max(a, x.id), 0)) + 1 });
      await this.put('versiones', l.slice(-max));
    }
  }
  async actualizarVersion(v) {
    if (this.modo === 'idb') await this.tx('versiones', 'readwrite', s => s.put(clone(v)));
    else await this.put('versiones', ((await this.get('versiones')) || []).map(x => x.id === v.id ? clone(v) : x));
  }
  async borrarVersion(id) {
    if (this.modo === 'idb') await this.tx('versiones', 'readwrite', s => s.delete(id));
    else await this.put('versiones', ((await this.get('versiones')) || []).filter(v => v.id !== id));
  }
  async reemplazarVersiones(lista) {
    if (this.modo === 'idb') await this.tx('versiones', 'readwrite', s => { s.clear(); lista.forEach(v => s.put(clone(v))); });
    else await this.put('versiones', lista);
  }
  async borrarTodo() {
    if (this.modo === 'idb') {
      this.db.close();
      await new Promise(res => { const r = indexedDB.deleteDatabase(this.nombre); r.onsuccess = r.onerror = r.onblocked = () => res(); });
    } else if (this.modo === 'ls') Object.keys(localStorage).filter(k => k.startsWith('arbitro.db.')).forEach(k => localStorage.removeItem(k));
    this.mem.clear();
  }
}

/* Carpeta real vía File System Access (Edge/Chrome). Disposición:
     <carpeta>/kv/<clave>.json   y   <carpeta>/versiones/<id>.json
   createWritable() escribe en un fichero temporal y lo sustituye al cerrar,
   así que una lectura nunca ve un fichero a medias. */
class AlmacenCarpeta {
  constructor(raiz) { this.raiz = raiz; this.modo = 'carpeta'; this.aviso = ''; this.kv = null; this.ver = null; }
  async abrir() {
    if (!this.raiz) throw new Error('no hay carpeta seleccionada');
    if (this.raiz.queryPermission) {
      let p = await this.raiz.queryPermission({ mode: 'readwrite' });
      if (p !== 'granted' && this.raiz.requestPermission) p = await this.raiz.requestPermission({ mode: 'readwrite' });
      if (p !== 'granted') throw new Error('permiso de escritura denegado sobre la carpeta');
    }
    this.kv = await this.raiz.getDirectoryHandle('kv', { create: true });
    this.ver = await this.raiz.getDirectoryHandle('versiones', { create: true });
  }
  async _leer(dir, nombre) {
    try { const f = await (await dir.getFileHandle(nombre)).getFile(); return JSON.parse(await f.text()); }
    catch (e) { if (e?.name === 'NotFoundError') return undefined; throw e; }
  }
  async _escribir(dir, nombre, v) {
    const w = await (await dir.getFileHandle(nombre, { create: true })).createWritable();
    try { await w.write(JSON.stringify(v)); await w.close(); } catch (e) { try { await w.abort?.(); } catch { /* ya cerrado */ } throw e; }
  }
  async _borrar(dir, nombre) { try { await dir.removeEntry(nombre); } catch (e) { if (e?.name !== 'NotFoundError') throw e; } }
  get(k) { return this._leer(this.kv, k + '.json'); }
  put(k, v) { return this._escribir(this.kv, k + '.json', v); }
  del(k) { return this._borrar(this.kv, k + '.json'); }
  async listarVersiones() {
    const out = [];
    for await (const [n] of this.ver.entries()) if (n.endsWith('.json')) { const v = await this._leer(this.ver, n); if (v) out.push(v); }
    return out;
  }
  async agregarVersion(v, max) {
    const l = await this.listarVersiones();
    const id = l.reduce((a, x) => Math.max(a, x.id), 0) + 1;
    await this._escribir(this.ver, id + '.json', { ...clone(v), id });
    const ids = l.map(x => x.id).concat(id).sort((a, b) => a - b);
    for (const x of ids.slice(0, Math.max(0, ids.length - max))) await this._borrar(this.ver, x + '.json');
  }
  actualizarVersion(v) { return this._escribir(this.ver, v.id + '.json', clone(v)); }
  borrarVersion(id) { return this._borrar(this.ver, id + '.json'); }
  async reemplazarVersiones(lista) {
    for (const x of await this.listarVersiones()) await this._borrar(this.ver, x.id + '.json');
    for (const v of lista) await this._escribir(this.ver, v.id + '.json', clone(v));
  }
  async borrarTodo() {
    for (const d of [this.kv, this.ver]) for await (const [n] of d.entries()) await this._borrar(d, n);
  }
}

/* Carpeta simulada en memoria con la misma superficie que
   FileSystemDirectoryHandle: sirve para probar AlmacenCarpeta sin disco. */
class ManejadorMemoria {
  constructor(nombre = 'raiz') { this.kind = 'directory'; this.name = nombre; this.hijos = new Map(); this.fallos = 0; }
  async getDirectoryHandle(n, o = {}) {
    let h = this.hijos.get(n);
    if (!h) { if (!o.create) throw Object.assign(new Error('no existe'), { name: 'NotFoundError' }); h = new ManejadorMemoria(n); this.hijos.set(n, h); }
    return h;
  }
  async getFileHandle(n, o = {}) {
    let h = this.hijos.get(n);
    if (!h) { if (!o.create) throw Object.assign(new Error('no existe'), { name: 'NotFoundError' }); h = new FicheroMemoria(n, this); this.hijos.set(n, h); }
    return h;
  }
  async removeEntry(n) { if (!this.hijos.delete(n)) throw Object.assign(new Error('no existe'), { name: 'NotFoundError' }); }
  async *entries() { for (const e of [...this.hijos]) yield e; }
}
class FicheroMemoria {
  constructor(n, padre) { this.kind = 'file'; this.name = n; this.texto = ''; this.padre = padre; }
  async getFile() { const t = this.texto; return { text: async () => t, size: t.length, lastModified: this.mtime || 0 }; }
  async createWritable() {
    const f = this; let buf = '';
    return {
      write: async d => { if (f.padre.fallos > 0) { f.padre.fallos--; throw new Error('disco lleno (simulado)'); } buf += d; },
      close: async () => { f.texto = buf; f.mtime = Date.now(); },   // el contenido solo cambia al cerrar
      abort: async () => { buf = ''; }
    };
  }
}
class AlmacenPrueba extends AlmacenCarpeta {
  constructor() { super(new ManejadorMemoria()); this.modo = 'prueba'; }
}

const DB = {
  almacen: null,
  get modo() { return this.almacen ? this.almacen.modo : 'memoria'; },   // 'idb' | 'ls' | 'memoria' | 'carpeta' | 'prueba'
  estado: 'inicial',        // 'guardando' | 'ok' | 'error'
  error: '', aviso: '', ultimo: null, escrituras: 0,
  persistente: null, uso: null, cuota: null, ajena: false,
  ev: new EventTarget(),
  tabId: Math.random().toString(36).slice(2),
  canal: typeof BroadcastChannel === 'function' ? new BroadcastChannel('arbitro-db') : null,
  MAX_VERSIONES: 200,
  nombre: 'ArbitroDB', version: 1,

  /* ---- proyectos (1.2) ----
     Cada proyecto tiene sus propios datos: las claves de CLAVES_PROYECTO se guardan
     como «p.<id>.<clave>» y cada versión de línea base lleva el campo pid.
     El índice de proyectos es una clave global: { v, activo, lista:[{id,nombre,creado,archivado}] }. */
  CLAVES_PROYECTO: ['sesion', 'arbol', 'sync', 'sync-previo', 'borrador', 'asistente', 'proyecto', 'registro', 'diario', 'manual-respaldo'],
  pid: null, indice: null, bloqueado: false,
  clave(k) { return this.pid && this.CLAVES_PROYECTO.includes(k) ? `p.${this.pid}.${k}` : k; },
  nuevoId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); },

  emitir() { this.ev.dispatchEvent(new Event('estado')); },

  /* `almacen`: instancia ya creada (tests, carpeta elegida); sin ella, el del navegador. */
  async abrir(almacen) {
    this.almacen = almacen || new AlmacenNavegador();
    this.almacen.onAviso = m => { this.aviso = m; this.emitir(); };
    try { await this.almacen.abrir(); this.aviso = this.almacen.aviso || ''; }
    catch (e) {
      if (!(this.almacen instanceof AlmacenNavegador)) {   // carpeta que no abre: vuelve al navegador avisando
        const motivo = e?.message || String(e);
        this.almacen = new AlmacenNavegador(); this.almacen.onAviso = m => { this.aviso = m; this.emitir(); };
        await this.almacen.abrir();
        this.aviso = `No se pudo abrir la carpeta (${motivo}). Se usa el almacén del navegador.`;
      } else throw e;
    }
    if (this.canal) this.canal.onmessage = m => { if (m.data?.tab !== this.tabId && m.data?.tipo === 'guardado' && m.data?.pid === this.pid) { this.ajena = true; this.emitir(); } };
    await this.cargarIndice();
    await this.actualizarAlmacenamiento();
  },

  /* Lee el índice; si no existe (datos de la 1.0/1.1) migra lo guardado como primer proyecto.
     Los datos antiguos se copian, no se borran: la migración es recuperable. */
  async cargarIndice() {
    let idx = await this.almacen.get('proyectos');
    if (!idx?.lista?.length) {
      const id = 'p1', ses = await this.almacen.get('sesion');
      for (const k of this.CLAVES_PROYECTO) { const v = await this.almacen.get(k); if (v !== undefined) await this.almacen.put(`p.${id}.${k}`, v); }
      for (const v of (await this.almacen.listarVersiones()) || []) if (!v.pid) await this.almacen.actualizarVersion({ ...v, pid: id });
      idx = { v: 1, activo: id, lista: [{ id, nombre: ses?.motor?.base?.aeronave?.programa || 'Proyecto 1', creado: new Date().toISOString(), archivado: false, migrado: !!ses }] };
      await this.almacen.put('proyectos', idx);
    }
    this.indice = idx;
    const vivo = idx.lista.filter(p => !p.archivado);
    this.pid = (vivo.find(p => p.id === idx.activo) || vivo[0] || idx.lista[0]).id;
  },
  async guardarIndice() { await this.almacen.put('proyectos', this.indice); },
  /* Relee el índice (otra pestaña pudo cambiarlo) antes de modificarlo. */
  async refrescarIndice() { const i = await this.almacen.get('proyectos'); if (i?.lista) this.indice = i; return this.indice; },
  proyectoActivo() { return this.indice?.lista.find(p => p.id === this.pid) || null; },
  async resumenProyecto(id) {
    const ses = await this.almacen.get(`p.${id}.sesion`);
    return { guardado: ses?.guardado || null, programa: ses?.motor?.base?.aeronave?.programa || '', fuente: ses?.fuente || '', pendientes: (ses?.cola || []).filter(i => i.estado !== 'APLICADO').length };
  },
  async crearProyecto(nombre) {
    await this.refrescarIndice();
    const id = this.nuevoId();
    this.indice.lista.push({ id, nombre: (nombre || '').trim() || 'Proyecto nuevo', creado: new Date().toISOString(), archivado: false });
    await this.guardarIndice(); return id;
  },
  async duplicarProyecto(id, nombre) {
    await this.refrescarIndice();
    const o = this.indice.lista.find(p => p.id === id); if (!o) throw new Error('el proyecto no existe');
    const nuevo = this.nuevoId();
    for (const k of this.CLAVES_PROYECTO) { if (k === 'sync' || k === 'sync-previo') continue; const v = await this.almacen.get(`p.${id}.${k}`); if (v !== undefined) await this.almacen.put(`p.${nuevo}.${k}`, v); }   // la copia no queda enlazada a la carpeta compartida
    for (const v of (await this.almacen.listarVersiones()).filter(x => x.pid === id)) { const { id: _i, ...r } = v; await this.almacen.agregarVersion({ ...r, pid: nuevo }, 1e9); }
    this.indice.lista.push({ id: nuevo, nombre: (nombre || '').trim() || `${o.nombre} (copia)`, creado: new Date().toISOString(), archivado: false });
    await this.guardarIndice(); return nuevo;
  },
  async renombrarProyecto(id, nombre) {
    await this.refrescarIndice(); const p = this.indice.lista.find(x => x.id === id);
    if (p && nombre.trim()) { p.nombre = nombre.trim(); await this.guardarIndice(); }
  },
  async archivarProyecto(id, archivado = true) {
    await this.refrescarIndice(); const p = this.indice.lista.find(x => x.id === id); if (!p) return;
    if (archivado && this.indice.lista.filter(x => !x.archivado && x.id !== id).length === 0) throw new Error('debe quedar al menos un proyecto activo');
    p.archivado = archivado; await this.guardarIndice();
  },
  /* Elimina datos y versiones del proyecto. Si es el abierto en esta pestaña se bloquean las
     escrituras (hay que recargar) para que el guardado automático no lo resucite. */
  async eliminarProyecto(id) {
    await this.refrescarIndice();
    if (!this.indice.lista.some(p => p.id === id)) return;
    if (this.indice.lista.filter(p => p.id !== id && !p.archivado).length === 0) throw new Error('debe quedar al menos un proyecto activo');
    if (id === this.pid) this.bloqueado = true;
    for (const k of this.CLAVES_PROYECTO) await this.almacen.del(`p.${id}.${k}`);
    for (const v of (await this.almacen.listarVersiones()).filter(x => x.pid === id)) await this.almacen.borrarVersion(v.id);
    this.indice.lista = this.indice.lista.filter(p => p.id !== id);
    if (this.indice.activo === id) this.indice.activo = this.indice.lista.find(p => !p.archivado).id;
    await this.guardarIndice();
  },
  async abrirProyecto(id) {
    await this.refrescarIndice(); if (!this.indice.lista.some(p => p.id === id)) throw new Error('el proyecto no existe');
    this.indice.activo = id; await this.guardarIndice();
  },

  get(k) { return this.almacen.get(this.clave(k)); },
  put(k, v) { return this.almacen.put(this.clave(k), v); },
  del(k) { return this.almacen.del(this.clave(k)); },
  /* Escritura con indicador de estado (lo que usa la aplicación). */
  async guardar(k, v) {
    if (this.bloqueado) return;
    this.estado = 'guardando'; this.emitir();
    try {
      await (v === undefined || v === null ? this.del(k) : this.put(k, v));
      this.estado = 'ok'; this.error = ''; this.ultimo = new Date(); this.escrituras++;
      if (k === 'sesion' && this.canal) this.canal.postMessage({ tipo: 'guardado', tab: this.tabId, pid: this.pid });
      if (this.escrituras % 20 === 1) this.actualizarAlmacenamiento();
    } catch (e) {
      this.estado = 'error'; this.error = e?.message || String(e);
    }
    this.emitir();
  },

  /* ---- versiones de línea base (solo las del proyecto abierto) ---- */
  async listarVersiones() { return ((await this.almacen.listarVersiones()) || []).filter(v => v.pid === this.pid).sort((a, b) => b.id - a.id); },
  async agregarVersion(v) {
    try {
      await this.almacen.agregarVersion({ ...v, pid: this.pid }, 1e9);
      const mias = (await this.listarVersiones()).reverse();   // de la más antigua a la más reciente
      for (const x of mias.slice(0, Math.max(0, mias.length - this.MAX_VERSIONES))) await this.almacen.borrarVersion(x.id);
    } catch (e) { this.estado = 'error'; this.error = 'versión no guardada: ' + (e?.message || e); }
    this.ev.dispatchEvent(new Event('versiones')); this.emitir();
  },
  async actualizarVersion(v) { await this.almacen.actualizarVersion({ ...v, pid: this.pid }); this.ev.dispatchEvent(new Event('versiones')); this.emitir(); },
  async borrarVersion(id) { await this.almacen.borrarVersion(id); this.ev.dispatchEvent(new Event('versiones')); },
  async reemplazarVersiones(lista) {
    for (const x of await this.listarVersiones()) await this.almacen.borrarVersion(x.id);
    for (const v of lista) { const { id: _i, ...r } = v; await this.almacen.agregarVersion({ ...r, pid: this.pid }, 1e9); }
  },

  /* ---- almacenamiento ---- */
  async actualizarAlmacenamiento() {
    try {
      if (navigator.storage?.persisted) this.persistente = await navigator.storage.persisted();
      if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); this.uso = e.usage; this.cuota = e.quota; }
    } catch { /* API no disponible (p. ej. file:// en algunos navegadores) */ }
    this.emitir();
  },
  async pedirPersistencia() {
    try { if (navigator.storage?.persist) this.persistente = await navigator.storage.persist(); }
    catch { this.persistente = false; }
    await this.actualizarAlmacenamiento();
    return this.persistente;
  },
  borrarTodo() { return this.almacen.borrarTodo(); }
};

async function leerArchivoTexto(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}
function descargar(nombre, texto, tipo = 'text/csv;charset=utf-8') {
  const blob = new Blob([(tipo.startsWith('text/csv') ? '﻿' : '') + texto], { type: tipo });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

