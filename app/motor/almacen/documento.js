/* =====================================================================
   Almacén del motor · documento único con bloqueo
   ---------------------------------------------------------------------
   Para los módulos que guardan un JSON oficial por carpeta (Requisitos, usuarios, PBS…):
   - conBloqueo(): bloqueo exclusivo con caducidad alrededor de una operación.
   - SincronizadorDocumento: copia local por usuario + cola de cambios pendientes + publicación
     condicionada a la revisión, con fusión a tres bandas y conflictos. El módulo aporta su modelo
     ({ aplicar, sellar, migrarEsquema, documentoNuevo, op }) y el nombre del fichero.

   1. Cada usuario trabaja sobre su copia local; cada cambio es una operación pendiente (con id único).
   2. Al publicar: bloqueo → lectura de la oficial → se aplican las operaciones comparando la versión
      original (base), la local y la actual en red → publicación condicionada a la revisión → liberación.
   3. Si no hay conflicto se publica. Si lo hay, la operación queda pendiente con las dos versiones
      para resolverla; el resto se publica igualmente.
   4. Si la red falla, los pendientes se conservan; al reintentar no se duplican (la oficial guarda los
      ids de las operaciones aplicadas).
   ===================================================================== */
import { clone, uid, ahora } from '../util.js';
import { crearSondeo } from '../sondeo.js';

const MAX_APLICADAS = 5000;

export const sep = dir => (dir.includes('\\') && !dir.includes('/')) ? '\\' : '/';
export const unir = (dir, ...p) => [dir.replace(/[\\/]+$/, ''), ...p].join(sep(dir));

/* Ejecuta fn(token) con el bloqueo `nombre` de la carpeta `dir` y lo libera siempre.
   Si no se obtiene, lanza un error con { ocupado: true, titular }. */
export async function conBloqueo(io, dir, nombre, ident, fn, { ttl = 30000, intentos = 40, espera = 150, mensaje } = {}) {
  const b = await io.bloquear(dir, nombre, ident.cuenta, ident.equipo || '', ttl, intentos, espera);
  if (!b.obtenido) throw Object.assign(new Error(mensaje ? mensaje(b.titular) : `Ocupado por ${b.titular?.cuenta || 'otro equipo'}`), { ocupado: true, titular: b.titular });
  try { return await fn(b.token); }
  finally { try { await io.liberar(dir, nombre, b.token); } catch { } }
}

export class SincronizadorDocumento extends EventTarget {
  /* io: backend (Tauri, navegador o memoria). local: {leer(), escribir(obj)} para la copia local. */
  /* modelo: { aplicar, sellar, migrarEsquema, documentoNuevo, op } del módulo. fichero y bloqueo: nombres en la carpeta. */
  constructor({ io, local, ident, carpeta, modelo, fichero, bloqueo = fichero + '.lock', ttl = 30000, copias = 300, sondeo = 15000 }) {
    super();
    if (!modelo || !fichero) throw new Error('SincronizadorDocumento: faltan el modelo o el fichero');
    Object.assign(this, { io, local, ident, carpeta, modelo, fichero, bloqueo, ttl, copias, sondeo });
    this.oficial = null;          // última versión oficial conocida
    this.pendientes = [];         // operaciones locales sin publicar
    this.vista = null;            // oficial + pendientes (lo que ve el usuario)
    this.conflictos = [];
    this.avisos = [];
    this.estado = { fase: 'inicio', red: null, ultimo: null, error: null, revision: 0, publicando: false };
    this._huella = null; this._timer = null; this._reintento = 0;
  }
  emit(t, d) { if (t === 'cambio') this._firma = this._firmaEstado(); this.dispatchEvent(new CustomEvent(t, { detail: d })); }
  /* Un sondeo sin novedades no avisa: la aplicación no repinta (ni pierde lo que se está escribiendo) si nada ha cambiado. */
  _firmaEstado() { const e = this.estado; return [e.fase, e.red, e.error, e.revision, e.publicando, this.pendientes.length, this.conflictos.length].join('|'); }
  _avisarSiCambia() { if (this._firmaEstado() !== this._firma) this.emit('cambio'); }
  get ruta() { return unir(this.carpeta, this.fichero); }

  // ------------------------------------------------ arranque
  async iniciar() {
    const l = await this.local.leer();
    if (l && l.carpeta === this.carpeta) { this.oficial = l.oficial ? this.modelo.migrarEsquema(l.oficial) : null; this.pendientes = l.pendientes || []; }
    this.recalcular();
    await this.refrescar();
    return this;
  }
  async guardarLocal() { await this.local.escribir({ carpeta: this.carpeta, oficial: this.oficial, pendientes: this.pendientes, guardado: ahora() }); }

  /* Lee la oficial; si cambió, la toma como base y recalcula la vista (detecta conflictos pronto). */
  async refrescar() {
    try {
      const l = await this.io.leer(this.ruta);
      this.estado.red = true; this.estado.error = null;
      if (!l) { this.estado.fase = this.oficial ? 'sin-oficial' : 'sin-almacen'; this._avisarSiCambia(); return false; }
      const h = `${l.m}:${l.t}`;
      if (h === this._huella && this.oficial) { this.actualizarFase(); this._avisarSiCambia(); return false; }
      const doc = this.modelo.migrarEsquema(JSON.parse(l.texto));
      const nueva = !this.oficial || doc.revision !== this.oficial.revision;
      this._huella = h; this.oficial = doc;
      // Las operaciones que ya están en la oficial (publicadas por un intento cuyo resultado se perdió) salen de la cola.
      this.pendientes = this.pendientes.filter(o => !doc.aplicadas[o.id]);
      this.recalcular(); await this.guardarLocal(); this.actualizarFase();
      if (nueva) this.emit('oficial', { revision: doc.revision, por: doc.publicadoPor });
      this.emit('cambio'); return nueva;
    } catch (e) {
      this.estado.red = false; this.estado.error = String(e.message || e); this.actualizarFase(); this._avisarSiCambia(); return false;
    }
  }
  /* Vista = oficial + pendientes aplicados (sin publicar). Los que chocan con la oficial se marcan. */
  recalcular() {
    if (!this.oficial) { this.vista = null; this.conflictos = []; return; }
    const r = this.modelo.aplicar(this.oficial, this.pendientes);
    this.vista = r.doc; this.conflictos = r.conflictos;
    // Marca en la cola las operaciones en conflicto (con las dos versiones) para resolverlas.
    const ids = new Map(r.conflictos.map(c => [c.op.id, c]));
    this.pendientes.forEach(o => { const c = ids.get(o.id); if (c && !o.resuelta) o.conflicto = { motivo: c.motivo, base: c.base ?? null, mia: c.mia ?? null, red: c.red ?? null, campos: c.campos || [] }; });
  }
  actualizarFase() {
    const s = this.estado; s.revision = this.oficial?.revision || 0;
    s.fase = !this.oficial ? (s.red === false ? 'sin-conexion' : 'sin-almacen')
      : this.conflictos.length ? 'conflictos'
      : s.red === false ? 'sin-conexion'
      : this.pendientes.length ? 'pendientes' : 'sincronizado';
  }

  // ------------------------------------------------ cambios locales
  async encolar(o) {
    if (o.tipo === 'guardar') {
      // Varias ediciones del mismo elemento sin publicar se funden en una (conservando la base original).
      const prev = this.pendientes.find(x => x.tipo === 'guardar' && x.col === o.col && x.uid === o.uid && !x.conflicto);
      if (prev) { prev.datos = o.datos; prev.t = o.t; }
      else this.pendientes.push(o);
    } else this.pendientes.push(o);
    this.recalcular(); this.actualizarFase(); await this.guardarLocal(); this.emit('cambio');
    this.programar(1500);
    return o;
  }
  /* Guardar un elemento: la base es la versión oficial actual del elemento (null si es nuevo). */
  /* Operación propia del módulo (decisiones, configuración…): se encola tal cual. */
  operar(tipo, campos) { return this.encolar(this.modelo.op(tipo, campos, this.ident)); }
  guardar(col, datos) {
    const base = this.oficial?.[col]?.[datos.uid] ?? null;
    return this.encolar(this.modelo.op('guardar', { col, uid: datos.uid, base: clone(base), datos: clone(datos) }, this.ident));
  }

  /* Resolver un conflicto de guardado: los valores elegidos pasan a ser la nueva propuesta sobre la versión de red. */
  async resolver(opId, elegido) {
    const o = this.pendientes.find(x => x.id === opId); if (!o) return;
    if (o.tipo !== 'guardar' || !o.conflicto) return;
    const red = this.oficial?.[o.col]?.[o.uid];
    const datos = Object.assign(clone(red || o.datos), elegido);
    const n = this.modelo.op('guardar', { col: o.col, uid: o.uid, base: clone(red), datos }, this.ident);
    this.pendientes = this.pendientes.filter(x => x.id !== opId).concat(n);
    this.recalcular(); this.actualizarFase(); await this.guardarLocal(); this.emit('cambio'); this.programar(500);
  }
  async descartar(opId) {
    this.pendientes = this.pendientes.filter(x => x.id !== opId);
    this.recalcular(); this.actualizarFase(); await this.guardarLocal(); this.emit('cambio');
  }

  // ------------------------------------------------ publicación
  programar(ms) { clearTimeout(this._timer); this._timer = setTimeout(() => this.publicar().catch(() => {}), ms); }
  async publicar() {
    if (this.estado.publicando) return { publicado: false, motivo: 'en curso' };
    const listos = this.pendientes.filter(o => !o.conflicto || o.resuelta);
    if (!listos.length) { await this.refrescar(); return { publicado: false, motivo: 'nada', conflictos: this.conflictos.length, avisos: [] }; }
    this.estado.publicando = true; this.emit('cambio');
    let token = null;
    try {
      const b = await this.io.bloquear(this.carpeta, this.bloqueo, this.ident.cuenta, this.ident.equipo, this.ttl, 60, 150);
      if (!b.obtenido) throw Object.assign(new Error(`El almacén está ocupado por ${b.titular?.cuenta || '¿?'} (${b.titular?.equipo || ''})`), { ocupado: true });
      token = b.token;
      const l = await this.io.leer(this.ruta);
      if (!l) throw new Error('El JSON oficial no existe en la carpeta');
      const doc = this.modelo.migrarEsquema(JSON.parse(l.texto));
      const r = this.modelo.aplicar(doc, this.pendientes, { publicar: true });
      let pub = null;
      const nuevas = r.aplicadas.filter(o => !doc.aplicadas[o.id]);
      if (nuevas.length) {
        const out = r.doc;
        out.revision = doc.revision + 1; out.actualizado = ahora();
        out.publicadoPor = { cuenta: this.ident.cuenta, equipo: this.ident.equipo, fecha: out.actualizado, sello: token + ':' + uid('p'), operaciones: nuevas.length };
        const ids = Object.entries(out.aplicadas).sort((a, b) => a[1] - b[1]);
        if (ids.length > MAX_APLICADAS) out.aplicadas = Object.fromEntries(ids.slice(-MAX_APLICADAS));
        await this.modelo.sellar(out);
        pub = await this.io.publicar(this.carpeta, this.fichero, this.bloqueo, token, doc.revision, JSON.stringify(out), this.copias);
        this.oficial = out; this._huella = `${pub.m}:${JSON.stringify(out).length}`;
      } else this.oficial = doc;
      const hechas = new Set(r.aplicadas.map(o => o.id));
      this.pendientes = this.pendientes.filter(o => !hechas.has(o.id));
      this.avisos = r.avisos;
      this.recalcular(); this.estado.red = true; this.estado.error = null; this.estado.ultimo = ahora(); this._reintento = 0;
      await this.guardarLocal(); this.actualizarFase();
      this.emit('publicado', { revision: this.oficial.revision, aplicadas: nuevas.length, conflictos: this.conflictos.length, avisos: r.avisos });
      return { publicado: !!pub, revision: this.oficial.revision, aplicadas: nuevas.length, conflictos: this.conflictos.length, avisos: r.avisos };
    } catch (e) {
      const msg = String(e.message || e);
      this.estado.error = msg; if (!e.ocupado && !/^(REVISION|BLOQUEO|VERIFICACION)/.test(msg)) this.estado.red = false;
      this._reintento = Math.min(this._reintento + 1, 6);
      this.actualizarFase(); this.emit('cambio');
      this.programar(Math.min(60000, 2000 * 2 ** this._reintento));    // reintento con espera creciente; no duplica (ids)
      return { publicado: false, error: msg };
    } finally {
      if (token) { try { await this.io.liberar(this.carpeta, this.bloqueo, token); } catch { } }
      this.estado.publicando = false; this.emit('cambio');
    }
  }

  /* Crea el almacén en una carpeta vacía (revisión 1). */
  async crearAlmacen({ nombre, codigo, nombreUsuario }) {
    const b = await this.io.bloquear(this.carpeta, this.bloqueo, this.ident.cuenta, this.ident.equipo, this.ttl, 10, 150);
    if (!b.obtenido) throw new Error('La carpeta está bloqueada por otro equipo');
    try {
      if (await this.io.leer(this.ruta)) throw new Error('Ya existe un almacén en esta carpeta');
      const d = this.modelo.documentoNuevo({ nombre, codigo, cuenta: this.ident.cuenta, nombreUsuario });
      d.revision = 1; d.publicadoPor = { cuenta: this.ident.cuenta, equipo: this.ident.equipo, fecha: ahora(), sello: b.token + ':crear' };
      await this.modelo.sellar(d);
      await this.io.publicar(this.carpeta, this.fichero, this.bloqueo, b.token, 0, JSON.stringify(d), this.copias);
    } finally { await this.io.liberar(this.carpeta, this.bloqueo, b.token); }
    this._huella = null; await this.refrescar();
  }

  /* Publica un documento completo como nueva revisión (migración o restauración), con registro del evento. */
  async publicarDocumento(transformar, evento) {
    const b = await this.io.bloquear(this.carpeta, this.bloqueo, this.ident.cuenta, this.ident.equipo, this.ttl, 60, 150);
    if (!b.obtenido) throw new Error(`El almacén está ocupado por ${b.titular?.cuenta || '¿?'}`);
    try {
      const l = await this.io.leer(this.ruta); const actual = l ? this.modelo.migrarEsquema(JSON.parse(l.texto)) : null;
      const out = await transformar(clone(actual));
      out.revision = (actual?.revision || 0) + 1; out.actualizado = ahora();
      out.publicadoPor = { cuenta: this.ident.cuenta, equipo: this.ident.equipo, fecha: out.actualizado, sello: b.token + ':' + uid('p'), evento: evento.tipo };
      out.registro.push(Object.assign({ n: (out.registro.at(-1)?.n || 0) + 1, uid: uid('g'), fecha: out.actualizado, cuenta: this.ident.cuenta }, evento));
      await this.modelo.sellar(out);
      await this.io.publicar(this.carpeta, this.fichero, this.bloqueo, b.token, actual?.revision ?? 0, JSON.stringify(out), this.copias);
    } finally { await this.io.liberar(this.carpeta, this.bloqueo, b.token); }
    this._huella = null; await this.refrescar();
  }

  /* Restaurar una copia del historial: su contenido pasa a ser una revisión nueva (la numeración no retrocede). */
  async restaurar(rutaCopia) {
    const l = await this.io.leer(rutaCopia); if (!l) throw new Error('No se encuentra la copia');
    const copia = this.modelo.migrarEsquema(JSON.parse(l.texto));
    await this.publicarDocumento(async actual => {
      const out = clone(copia);
      // El registro no se pierde: se conserva el actual (que incluye las entradas de la copia) y se anota la restauración.
      out.registro = actual ? actual.registro : out.registro;
      out.aplicadas = Object.assign({}, copia.aplicadas, actual?.aplicadas);
      return out;
    }, { tipo: 'restauracion', detalle: `Restauración de la revisión ${copia.revision} (${rutaCopia.split(/[\\/]/).pop()})`, revisionRestaurada: copia.revision });
  }
  async listarCopias() {
    const h = unir(this.carpeta, 'historial');
    const a = (await this.io.listar(h)).filter(e => !e.d && /\.json$/.test(e.n)).map(e => ({ ...e, ruta: unir(h, e.n), tipo: 'revision' }));
    const b = (await this.io.listar(unir(h, 'diario'))).filter(e => !e.d && /\.json$/.test(e.n)).map(e => ({ ...e, ruta: unir(h, 'diario', e.n), tipo: 'diaria' }));
    return [...a, ...b].sort((x, y) => y.m - x.m);
  }

  // ------------------------------------------------ sondeo
  /* Sondeo común del motor (motor/sondeo.js): no lee con la pestaña oculta y, tras un error de lectura, espera cada vez
     más antes de reintentar. Publicar lo pendiente no depende del sondeo. opciones: { ahora, oculto } (pruebas). */
  arrancarSondeo(opciones = {}) {
    this.pararSondeo();
    this.sondeo$ = crearSondeo({ intervalo: this.sondeo, ...opciones, tareas: [{ id: 'documento', leer: async () => {
      if (this.estado.publicando) return;
      await this.refrescar(); if (this.estado.red === false) throw new Error(this.estado.error || 'Sin conexión con la carpeta');
    } }] });
    return this.sondeo$.iniciar();
  }
  pararSondeo() { this.sondeo$?.parar(); clearTimeout(this._timer); }
}


/* Copia local en memoria (pruebas) */
export class LocalMemoria { constructor() { this.v = null; } async leer() { return clone(this.v); } async escribir(o) { this.v = clone(o); } }
