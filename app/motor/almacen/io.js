/* =====================================================================
   Acceso a ficheros. Misma interfaz para:
   - IoTauri: la app de escritorio (crate `almacen`, carpeta de red real).
   - IoSimulado: carpeta simulada en memoria (pruebas) o en IndexedDB (modo navegador / demostración).
     Reproduce la semántica del almacén: bloqueo exclusivo, caducidad, publicación condicionada.
   ===================================================================== */
import { ahora } from '../util.js';

export class IoTauri {
  constructor() { this.inv = window.__TAURI__.core.invoke; this.tipo = 'escritorio'; }
  identidad() { return this.inv('identidad'); }
  dirLocal() { return this.inv('dir_local'); }
  listar(dir) { return this.inv('listar', { dir }); }
  leer(path) { return this.inv('leer', { path }); }
  escribir(path, texto) { return this.inv('escribir', { path, texto }); }
  copiar(de, destino) { return this.inv('copiar', { de, destino }); }
  horaServidor(dir) { return this.inv('hora_servidor', { dir }); }
  bloquear(dir, nombre, cuenta, equipo, ttl, intentos, espera) { return this.inv('bloquear', { dir, nombre, cuenta, equipo, ttl, intentos, espera }); }
  renovar(dir, nombre, token) { return this.inv('renovar', { dir, nombre, token }); }
  liberar(dir, nombre, token) { return this.inv('liberar', { dir, nombre, token }); }
  titular(dir, nombre) { return this.inv('titular', { dir, nombre }); }
  publicar(dir, fichero, bloqueo, token, esperada, texto, copias) { return this.inv('publicar', { dir, fichero, bloqueo, token, esperada, texto, copias }); }
  borrarPrueba(dir) { return this.inv('borrar_prueba', { dir }); }
  borrar(path) { return this.inv('remove_file', { path }); }
  elegirCarpeta() { return this.inv('elegir_carpeta', { titulo: 'Carpeta del almacén de requisitos' }); }
  autorizar(carpeta) { return this.inv('autorizar_carpeta', { carpeta }); }
}

// ------------------------------------------------ almacenes clave-valor
export class KvMemoria {
  constructor() { this.m = new Map(); }
  async get(k) { return this.m.get(k) ?? null; }
  async put(k, v) { this.m.set(k, v); }
  async del(k) { this.m.delete(k); }
  async keys(pre) { return [...this.m.keys()].filter(k => k.startsWith(pre)); }
  async crearSiNoExiste(k, v) { if (this.m.has(k)) return false; this.m.set(k, v); return true; }
}
export class KvIdb {
  constructor(nombre = 'vertice-requisitos-carpeta') { this.nombre = nombre; }
  db() { return this._db ||= new Promise((ok, ko) => { const q = indexedDB.open(this.nombre, 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); }); }
  async tx(mode, fn) { const d = await this.db(); return new Promise((ok, ko) => { const t = d.transaction('f', mode); let r; fn(t.objectStore('f'), v => r = v); t.oncomplete = () => ok(r); t.onerror = () => ko(t.error); }); }
  get(k) { return this.tx('readonly', (s, set) => { const q = s.get(k); q.onsuccess = () => set(q.result ?? null); }); }
  put(k, v) { return this.tx('readwrite', s => s.put(v, k)); }
  del(k) { return this.tx('readwrite', s => s.delete(k)); }
  keys(pre) { return this.tx('readonly', (s, set) => { const q = s.getAllKeys(); q.onsuccess = () => set(q.result.filter(k => String(k).startsWith(pre))); }); }
  crearSiNoExiste(k, v) { return this.tx('readwrite', (s, set) => { const q = s.get(k); q.onsuccess = () => { if (q.result != null) set(false); else { s.put(v, k); set(true); } }; }); }
}

let seq = 0;
const tok = () => Date.now().toString(16) + '-' + (++seq).toString(16) + '-' + Math.random().toString(16).slice(2, 8);
const norm = p => p.replace(/\\/g, '/').replace(/\/+$/, '');
const dirname = p => norm(p).split('/').slice(0, -1).join('/');
const basename = p => norm(p).split('/').pop();
const revDe = t => { try { return JSON.parse(t).revision || 0; } catch { throw new Error('JSON no válido'); } };
const selloDe = t => { try { return JSON.parse(t).publicadoPor?.sello ?? null; } catch { return null; } };

export class IoSimulado {
  /* kv compartido entre clientes = misma carpeta de red. reloj(): hora del «servidor». fallo(): simular red caída. */
  constructor(kv, { ident, reloj = () => Date.now(), latencia = 0 } = {}) {
    Object.assign(this, { kv, ident: ident || { cuenta: 'DEMO\\usuario', usuario: 'usuario', dominio: 'DEMO', equipo: 'NAVEGADOR', fuente: 'simulada' }, reloj, latencia });
    this.tipo = 'simulado'; this.caida = false;
  }
  async _p() { if (this.caida) throw new Error('No se puede acceder a la carpeta de red (simulado)'); if (this.latencia) await new Promise(r => setTimeout(r, this.latencia)); }
  async identidad() { return this.ident; }
  async dirLocal() { return 'local'; }
  async autorizar() { return true; }
  async listar(dir) {
    await this._p(); const pre = norm(dir) + '/', out = new Map();
    for (const k of await this.kv.keys(pre)) {
      const rest = k.slice(pre.length), parts = rest.split('/');
      if (parts.length === 1) { const f = await this.kv.get(k); out.set(parts[0], { n: parts[0], m: f.m, t: f.texto.length, d: false }); }
      else if (!out.has(parts[0])) out.set(parts[0], { n: parts[0], m: 0, t: 0, d: true });
    }
    return [...out.values()].sort((a, b) => a.n.localeCompare(b.n));
  }
  async leer(path) { await this._p(); const f = await this.kv.get(norm(path)); return f ? { texto: f.texto, m: f.m, t: f.texto.length } : null; }
  async escribir(path, texto) { await this._p(); await this.kv.put(norm(path), { texto, m: this.reloj() }); }
  async copiar(de, a) { await this._p(); const f = await this.kv.get(norm(de)); if (!f) throw new Error(de + ': no existe'); await this.escribir(a, f.texto); }   // como en Tauri: sin leerlo como texto
  async horaServidor() { await this._p(); return this.reloj(); }
  async bloquear(dir, nombre, cuenta, equipo, ttl, intentos = 1, espera = 10) {
    const p = norm(dir) + '/' + nombre; let roto = null, ultimo = null, roturas = 0;
    for (let i = 0; i < Math.max(1, intentos); i++) {
      await this._p();
      const b = { token: tok(), cuenta, equipo, pid: 0, desde: Date.now() };
      if (await this.kv.crearSiNoExiste(p, { texto: JSON.stringify(b), m: this.reloj() })) return { obtenido: true, token: b.token, titular: b, edad: 0, roto, intentos: i + 1 };
      const f = await this.kv.get(p);
      if (f) {
        const tit = JSON.parse(f.texto), edad = this.reloj() - f.m;
        if (edad > ttl) { const g = await this.kv.get(p); if (g && JSON.parse(g.texto).token === tit.token) { await this.kv.del(p); roto = tit; if (++roturas <= 5) i--; continue; } }
        ultimo = { tit, edad };
      }
      await new Promise(r => setTimeout(r, espera));
    }
    return { obtenido: false, token: null, titular: ultimo?.tit ?? null, edad: ultimo?.edad ?? null, roto, intentos };
  }
  async _vigente(dir, nombre, token) { const f = await this.kv.get(norm(dir) + '/' + nombre); return !!f && JSON.parse(f.texto).token === token; }
  async renovar(dir, nombre, token) { await this._p(); if (!await this._vigente(dir, nombre, token)) return false; const p = norm(dir) + '/' + nombre; const f = await this.kv.get(p); await this.kv.put(p, { ...f, m: this.reloj() }); return true; }
  async liberar(dir, nombre, token) { await this._p(); if (!await this._vigente(dir, nombre, token)) return false; await this.kv.del(norm(dir) + '/' + nombre); return true; }
  async titular(dir, nombre) { await this._p(); const f = await this.kv.get(norm(dir) + '/' + nombre); return f ? [JSON.parse(f.texto), this.reloj() - f.m] : null; }
  async publicar(dir, fichero, bloqueo, token, esperada, texto, copias = 300) {
    await this._p();
    if (!await this._vigente(dir, bloqueo, token)) throw new Error('BLOQUEO_PERDIDO: el bloqueo ya no es de este equipo');
    const p = norm(dir) + '/' + fichero, cur = await this.kv.get(p), actual = cur ? revDe(cur.texto) : 0;
    if (esperada != null && esperada !== actual) throw new Error(`REVISION_CAMBIADA: se esperaba la revisión ${esperada} y la oficial es ${actual}`);
    const nueva = revDe(texto); if (nueva !== actual + 1) throw new Error(`REVISION_INVALIDA: la nueva revisión debe ser ${actual + 1} y es ${nueva}`);
    let copia = null;
    if (cur && copias > 0) {
      const stem = fichero.replace(/\.json$/, ''), h = norm(dir) + '/historial/';
      copia = `historial/${stem}-r${String(actual).padStart(7, '0')}.json`;
      await this.kv.put(norm(dir) + '/' + copia, { texto: cur.texto, m: this.reloj() });
      const dia = h + 'diario/' + stem + '-' + ahora().slice(0, 10).replace(/-/g, '') + '.json';
      if (!await this.kv.get(dia)) await this.kv.put(dia, { texto: cur.texto, m: this.reloj() });
      const revs = (await this.kv.keys(h + stem + '-r')).sort();
      for (const k of revs.slice(0, Math.max(0, revs.length - copias))) await this.kv.del(k);
    }
    await this._p();
    if (!await this._vigente(dir, bloqueo, token)) throw new Error('BLOQUEO_PERDIDO: el bloqueo cambió durante la publicación');
    const again = await this.kv.get(p); if ((again ? revDe(again.texto) : 0) !== actual) throw new Error('REVISION_CAMBIADA: otro equipo publicó durante la publicación');
    const m = this.reloj(); await this.kv.put(p, { texto, m });
    const fin = await this.kv.get(p); if (revDe(fin.texto) !== nueva || selloDe(fin.texto) !== selloDe(texto)) throw new Error('VERIFICACION: el fichero oficial no contiene lo publicado');
    return { revision: nueva, anterior: actual, copia, m };
  }
  async borrar(path) { await this._p(); await this.kv.del(norm(path)); }
  async borrarPrueba(dir) { await this._p(); if (!basename(dir).startsWith('prueba-')) throw new Error('Solo se pueden borrar carpetas de prueba'); for (const k of await this.kv.keys(norm(dir) + '/')) await this.kv.del(k); }
  async elegirCarpeta() { return 'carpeta-demo'; }
}
export { basename, dirname };
