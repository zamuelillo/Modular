const clone = o => structuredClone(o);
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

export { ManejadorMemoria, FicheroMemoria };
