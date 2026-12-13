/* =====================================================================
 * DIARIO DE OPERACIONES (1.1)
 * ---------------------------------------------------------------------
 * Fuente de verdad del estado: una época (instantánea) + las operaciones
 * posteriores. 'sesion' sigue guardándose como caché de arranque rápido.
 * Cada operación lleva dispositivo, reloj de Lamport, fecha, tipo y un
 * parche: { "ruta": valor } con rutas de dos niveles ("motor.state",
 * "cola", "uid"…). Reproducir = época + parches en orden (Lamport, y a
 * igualdad el identificador de dispositivo), de forma determinista.
 * Fase 1: un único escritor (este dispositivo). La fusión entre
 * dispositivos (Fase 2) reutiliza el mismo formato.
 * Se compacta en una época nueva al superar MAX_OPS operaciones.
 * ===================================================================== */
const Diario = {
  MAX_OPS: 40, clave: 'diario',
  dispositivo: null, lamport: 0, epoca: null, ops: [], previo: new Map(), cola: Promise.resolve(), listo: false,

  /* Aplana una sesión en rutas de dos niveles → texto JSON (para comparar). */
  planas(s) {
    const m = new Map();
    for (const [k, v] of Object.entries(s || {})) {
      if (k === 'guardado') continue;
      if (v && typeof v === 'object' && !Array.isArray(v) && k === 'motor') for (const [k2, v2] of Object.entries(v)) m.set(k + '.' + k2, JSON.stringify(v2));
      else m.set(k, JSON.stringify(v));
    }
    return m;
  },
  aplicar(sesion, parche) {
    const s = clone(sesion);
    for (const [ruta, txt] of Object.entries(parche)) {
      const v = txt === null ? undefined : JSON.parse(txt), [k, k2] = ruta.split('.');
      if (k2) { s[k] = s[k] || {}; if (v === undefined) delete s[k][k2]; else s[k][k2] = v; }
      else if (v === undefined) delete s[k]; else s[k] = v;
    }
    return s;
  },
  orden(a, b) { return a.l - b.l || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0); },
  reproducir(ops = this.ops, epoca = this.epoca) {
    let s = clone(epoca.sesion);
    for (const o of [...ops].sort(this.orden)) s = this.aplicar(s, o.p);
    return s;
  },

  /* Abre el diario. Si no existe (datos de la 1.0 o primera vez) crea la época 1
     a partir de la sesión actual: es la migración. */
  async iniciar(sesionActual) {
    let d = null;
    try { d = await DB.get(this.clave); } catch { d = null; }
    this.migrado = false;
    if (d?.epoca?.sesion) { this.dispositivo = d.dispositivo; this.lamport = d.lamport || 0; this.epoca = d.epoca; this.ops = d.ops || []; }
    else {
      this.dispositivo = this.dispositivo || 'd-' + Math.random().toString(36).slice(2, 8);
      this.lamport = 0; this.ops = [];
      this.epoca = { id: 1, fecha: new Date().toISOString(), sesion: clone(sesionActual), origen: sesionActual ? 'migracion-1.0' : 'nueva' };
      this.migrado = true;
      await this.persistir();
    }
    this.previo = this.planas(this.reproducir());
    this.listo = true;
    if (!this.migrado && sesionActual) await this.registrar(sesionActual, 'ARRANQUE');   // lo que cambia al abrir (p. ej. la traza) también queda en el diario
  },
  persistir() { return DB.guardar(this.clave, { v: 1, dispositivo: this.dispositivo, lamport: this.lamport, epoca: this.epoca, ops: this.ops }); },

  /* Registra la diferencia entre la sesión nueva y el último estado conocido. */
  registrar(sesion, tipo = 'CAMBIO') {
    if (!this.listo) return this.cola;
    this.cola = this.cola.then(async () => {
      const nuevo = this.planas(sesion), p = {};
      for (const [r, t] of nuevo) if (this.previo.get(r) !== t) p[r] = t;
      for (const r of this.previo.keys()) if (!nuevo.has(r)) p[r] = null;
      if (!Object.keys(p).length) return;
      this.ops.push({ l: ++this.lamport, d: this.dispositivo, t: new Date().toISOString(), tipo, p });
      this.previo = nuevo;
      if (this.ops.length > this.MAX_OPS) this.compactar();
      await this.persistir();
    }).catch(e => { DB.error = 'diario: ' + (e?.message || e); DB.estado = 'error'; });
    return this.cola;
  },
  compactar() {
    this.epoca = { id: this.epoca.id + 1, fecha: new Date().toISOString(), sesion: this.reproducir(), origen: 'compactacion' };
    this.ops = [];
  },
  /* ¿Reproducir el diario da exactamente la sesión guardada? */
  verificar(sesion) {
    const a = this.planas(this.reproducir()), b = this.planas(sesion);
    if (a.size !== b.size) return false;
    for (const [r, t] of b) if (a.get(r) !== t) return false;
    return true;
  },
  async esperar() { await this.cola; }
};
