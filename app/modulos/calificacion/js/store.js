/* Capa de almacenamiento. Única pieza que cambia según dónde se ejecuta.
   Dentro de Vértice (módulo Calificación): la carpeta del proyecto con el almacén del motor (MotorStore).
   Fuera de Vértice: carpeta elegida (escritorio o navegador) o localStorage (solo para probar).
   Detecta si otro usuario modificó un fichero desde la última lectura (conflicto). */
'use strict';

/* localStorage protegido: en entornos que lo bloquean (p. ej. vistas previas aisladas) se usa memoria. */
const LS = (() => {
  const mem = {};
  let ok = false;
  try { const k = '__qualify_test'; localStorage.setItem(k, '1'); localStorage.removeItem(k); ok = true; } catch { }
  return {
    persistente: ok,
    get: k => { try { return ok ? localStorage.getItem(k) : (mem[k] ?? null); } catch { return mem[k] ?? null; } },
    set: (k, v) => { try { if (ok) return localStorage.setItem(k, v); } catch { } mem[k] = String(v); },
    remove: k => { try { if (ok) return localStorage.removeItem(k); } catch { } delete mem[k]; },
    keys: () => { try { return ok ? Object.keys(localStorage) : Object.keys(mem); } catch { return Object.keys(mem); } },
  };
})();

class ConflictError extends Error { constructor(path) { super('conflicto en ' + path); this.conflict = true; this.path = path; } }

/* Versión de escritorio: la app Electron expone `window.qualifyFS` (ver desktop/preload.js)
   con la misma interfaz que este adaptador. */
const DesktopStore = window.qualifyFS && {
  dir: null, mtimes: {}, escritorio: true,
  hasFolder() { return !!this.dir; },
  label() { return this.dir ? '📁 ' + this.dir.split(/[\\/]/).pop() : '🧪 Modo prueba (sin carpeta)'; },
  async init() { this.dir = await qualifyFS.lastFolder(); },
  async pickFolder() { const d = await qualifyFS.pickFolder(); if (!d) { const e = new Error('cancelado'); e.name = 'AbortError'; throw e; } this.dir = d; this.mtimes = {}; },
  // sin carpeta elegida se comporta como el modo prueba del navegador (localStorage)
  async read(path) { if (!this.dir) return BrowserStore.read(path); const r = await qualifyFS.read(path); if (!r) return null; this.mtimes[path] = r.mtime; return JSON.parse(r.text); },
  async write(path, obj, { force = false } = {}) {
    if (!this.dir) return BrowserStore.write(path, obj);
    const r = await qualifyFS.write(path, JSON.stringify(obj, null, 2), force ? null : (this.mtimes[path] ?? null));
    if (r.conflict) throw new ConflictError(path);
    this.mtimes[path] = r.mtime;
  },
  async remove(path) { if (!this.dir) return BrowserStore.remove(path); await qualifyFS.remove(path); delete this.mtimes[path]; },
  async list(folder) {
    if (!this.dir) return BrowserStore.list(folder);
    const out = [];
    for (const r of await qualifyFS.list(folder)) {
      try { this.mtimes[`${folder}/${r.name}`] = r.mtime; out.push(JSON.parse(r.text)); } catch { }
    }
    return out;
  },
};

const BrowserStore = {
  dir: null,
  mtimes: {},
  async init() { },
  hasFolder() { return !!this.dir; },
  label() { return this.dir ? '📁 ' + this.dir.name : '🧪 Modo prueba (navegador)'; },

  async pickFolder() {
    if (!window.showDirectoryPicker) throw new Error('Este navegador no permite abrir carpetas. Usa Chrome o Edge.');
    this.dir = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.mtimes = {};
  },

  async _file(path, create) {
    const parts = path.split('/');
    let d = this.dir;
    for (const part of parts.slice(0, -1)) d = await d.getDirectoryHandle(part, { create });
    return d.getFileHandle(parts.at(-1), { create });
  },

  async read(path) {
    if (!this.dir) { const v = LS.get('qualify:' + path); return v ? JSON.parse(v) : null; }
    try {
      const f = await (await this._file(path, false)).getFile();
      this.mtimes[path] = f.lastModified;
      return JSON.parse(await f.text());
    } catch { return null; }
  },

  async write(path, obj, { force = false } = {}) {
    const txt = JSON.stringify(obj, null, 2);
    if (!this.dir) { LS.set('qualify:' + path, txt); return; }
    const fh = await this._file(path, true);
    if (!force && this.mtimes[path] != null) {
      const cur = (await fh.getFile()).lastModified;
      if (cur > this.mtimes[path]) throw new ConflictError(path);
    }
    const w = await fh.createWritable();
    await w.write(txt); await w.close();
    this.mtimes[path] = (await fh.getFile()).lastModified;
  },

  async remove(path) {
    if (!this.dir) { LS.remove('qualify:' + path); return; }
    const parts = path.split('/');
    let d = this.dir;
    for (const part of parts.slice(0, -1)) d = await d.getDirectoryHandle(part);
    await d.removeEntry(parts.at(-1));
    delete this.mtimes[path];
  },

  async list(folder) {
    if (!this.dir) {
      return LS.keys().filter(k => k.startsWith(`qualify:${folder}/`) && k.endsWith('.json'))
        .map(k => JSON.parse(LS.get(k)));
    }
    const out = [];
    try {
      const d = await this.dir.getDirectoryHandle(folder, { create: true });
      for await (const [name, h] of d.entries()) {
        if (h.kind !== 'file' || !name.endsWith('.json')) continue;
        try {
          const f = await h.getFile();
          this.mtimes[`${folder}/${name}`] = f.lastModified;
          out.push(JSON.parse(await f.text()));
        } catch { /* fichero ilegible: se ignora */ }
      }
    } catch { }
    return out;
  },
};

/* Dentro de Vértice: <proyecto>/calificacion/ con el io del motor (escritorio: carpeta de red; navegador: carpeta
   simulada). El proyecto es el activo de la pantalla inicial, el usuario el del registro de usuarios y los permisos
   los roles estándar del módulo (editan el Técnico y el Responsable). */
const MotorStore = window.VERTICE_CALIFICACION && {
  motor: true, dir: null, mtimes: {}, escribiendo: 0, listado: false, PR: null, io: null, ident: null, P: '', R: null, ficha: null, roles: [],
  async init() {
    const PR = this.PR = await import('../../../motor/proyecto.js'), MOD = await import('../../../motor/modulos.js');
    this.DIR = await import('../../../motor/almacen/directo.js');
    this.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); this.ident = await PR.identidad(this.io); this.P = await PR.carpetaProyecto(this.io);
    if (!this.P) { this.dir = null; return; }
    if (!PR.ESCRITORIO && PR.mismaCarpeta(this.P, PR.CARPETA_DEMO)) await PR.asegurarDemo(this.io, this.P);
    this.dir = MOD.carpetaDatos(this.P, 'calificacion');
    await this.refrescarUsuario();
    if (window.verticeMontar) await window.verticeMontar(this);
  },
  async refrescarUsuario() {
    this.R = await this.PR.leerRegistro(this.io, this.P).catch(() => null); this.ficha = await this.PR.leerFicha(this.io, this.P).catch(() => null);
    if (!this.PR.exigirAcceso(this.R, this.ident.cuenta, 'calificacion')) return;
    this.roles = this.R ? this.PR.rolesEn(this.R, this.ident.cuenta, 'calificacion') : [];
  },
  hasFolder() { return !!this.dir; },
  label() { return this.dir ? 'Proyecto: ' + ((this.ficha && (this.ficha.nombre || this.ficha.codigo)) || this.P) : 'Sin proyecto abierto'; },
  nombreUsuario() { return (this.R && this.PR.nombreDe(this.R, this.ident.cuenta, '')) || this.ident?.nombre || this.ident?.usuario || this.ident?.cuenta || ''; },
  /* Sin registro (proyecto antiguo) no hay control de roles. */
  puedeEscribir() { return !!this.dir && (!this.R || this.roles.some(r => ['resp', 'tec'].includes(r))); },
  soloLectura() { return !this.puedeEscribir(); },
  async pickFolder() { location.href = '../../inicio.html?elegir'; const e = new Error('cancelado'); e.name = 'AbortError'; throw e; },
  ruta(path) { return this.dir + '/' + path; },
  async read(path) { if (!this.dir) return null; const l = await this.io.leer(this.ruta(path)); if (!l) return null; this.mtimes[path] = l.m; try { return JSON.parse(l.texto); } catch { return null; } },
  /* Escritura directa común del motor (bloqueo <fichero>.lock + fecha de modificación): comprobar que nadie lo cambió
     desde la última lectura y escribir es una sola operación; si otro guardó entre medias, no se escribe (conflicto). */
  async write(path, obj, { force = false } = {}) {
    if (!this.dir) throw new Error('No hay proyecto abierto');
    const ruta = this.ruta(path), i = ruta.lastIndexOf('/');
    this.escribiendo++;
    try {
      const r = await this.DIR.escribirDirecto(this.io, { carpeta: ruta.slice(0, i), fichero: ruta.slice(i + 1), ident: this.ident, base: force ? null : (this.mtimes[path] ?? null), version: 'mtime', sangria: 2,
        mensaje: t => `Otro usuario (${t?.cuenta || 'otro equipo'}) está guardando ${path}; vuelve a intentarlo` }, () => obj);
      this.mtimes[path] = r.m;
    } catch (e) { if (e.conflicto) throw new ConflictError(path); throw e; }
    finally { this.escribiendo--; }
  },
  /* Ficheros de datos que otro ha cambiado desde la última lectura: los leídos con otra fecha, y programas nuevos o
     borrados. Un error al listar la carpeta se lanza (el sondeo lo muestra como sin conexión). */
  async cambiosDeOtros() {
    if (!this.dir || this.escribiendo || !this.listado) return [];
    const out = [], fecha = async dir => new Map((await this.io.listar(dir)).filter(f => !f.d && f.n.endsWith('.json')).map(f => [f.n, f.m]));
    const raiz = await fecha(this.dir), progs = await fecha(this.ruta('programas'));
    for (const [p, m] of Object.entries(this.mtimes)) {
      if (!p.endsWith('.json')) continue;
      const [d, n] = p.includes('/') ? p.split('/') : ['', p], vista = d === 'programas' ? progs : d ? null : raiz;
      if (vista && vista.get(n) !== m) out.push(p);
    }
    for (const n of progs.keys()) if (this.mtimes['programas/' + n] == null) out.push('programas/' + n);
    return out;
  },
  async remove(path) { if (!this.dir) return; try { await this.io.borrar(this.ruta(path)); } catch { } delete this.mtimes[path]; },
  async list(folder) {
    if (!this.dir) return [];
    const out = []; let fs = []; try { fs = await this.io.listar(this.ruta(folder)); } catch { }
    for (const f of fs) { if (f.d || !f.n.endsWith('.json')) continue; const p = `${folder}/${f.n}`, l = await this.io.leer(this.ruta(p)); if (!l) continue; try { out.push(JSON.parse(l.texto)); this.mtimes[p] = l.m; } catch { } }
    if (folder === 'programas') { for (const k of Object.keys(this.mtimes)) if (k.startsWith('programas/') && k.endsWith('.json') && !fs.some(f => 'programas/' + f.n === k)) delete this.mtimes[k]; this.listado = true; }
    return out;
  },
};

const Store = MotorStore || DesktopStore || BrowserStore;
