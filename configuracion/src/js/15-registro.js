/* ===== Informes y trazabilidad · fase 1: equipo y registro ============ *
 * - Equipo: lista de personas (nombre y rol opcional). La «persona activa»
 *   se elige una vez en la barra superior y firma todo lo que se registra.
 * - Registro de decisiones: se alimenta SOLO a partir de lo que hace la
 *   aplicación (líneas base, ECO, trading, escalamientos, disposiciones,
 *   pruebas). Solo se añade. Cada entrada lleva la huella SHA-256 de su
 *   contenido y de la entrada anterior (cadena): cualquier alteración
 *   posterior rompe la verificación desde esa entrada.
 * - El modo práctica del manual no escribe en el registro.
 * Datos en la base local: 'proyecto' (equipo, persona activa) y 'registro'.
 * ===================================================================== */

/* SHA-256 propio (sin depender de crypto.subtle, que no está en todos los contextos file://). */
const sha256 = (() => {
  const primos = []; for (let n = 2; primos.length < 64; n++) if (primos.every(p => n % p)) primos.push(n);
  const frac = x => (x - Math.floor(x)) * 0x100000000 >>> 0;
  const K = Uint32Array.from(primos, p => frac(Math.cbrt(p)));
  const H0 = Uint32Array.from(primos.slice(0, 8), p => frac(Math.sqrt(p)));
  const utf8 = s => { const o = []; for (const ch of s) { const c = ch.codePointAt(0);
    if (c < 0x80) o.push(c); else if (c < 0x800) o.push(0xc0 | c >> 6, 0x80 | c & 63);
    else if (c < 0x10000) o.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    else o.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63); } return o; };
  const r = (x, n) => x >>> n | x << (32 - n);
  return s => {
    const b = utf8(String(s)), l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
    m.set(b); m[l] = 0x80;
    const dv = new DataView(m.buffer); dv.setUint32(n - 4, (l * 8) >>> 0); dv.setUint32(n - 8, Math.floor(l * 8 / 0x100000000));
    const H = Uint32Array.from(H0), W = new Uint32Array(64);
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) W[i] = W[i - 16] + (r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ W[i - 15] >>> 3) + W[i - 7] + (r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ W[i - 2] >>> 10);
      let [a, bb, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    return Array.from(H, x => x.toString(16).padStart(8, '0')).join('');
  };
})();

const TIPOS_REG = {
  REGISTRO_INICIADO: 'Registro iniciado', LINEA_BASE: 'Línea base', ECO_APLICADO: 'ECO aplicado', ECO_RECHAZADO: 'ECO rechazado',
  ECO_REVERTIDO: 'ECO revertido', TRADING: 'Trading', CESION: 'Cesión', ESCALAMIENTO: 'Escalamiento', DISPOSICION: 'Disposición',
  PRUEBAS: 'Pruebas V&V', EQUIPO: 'Equipo', FICHA: 'Ficha de línea base', REGISTRO_ARCHIVADO: 'Registro archivado', ALCANCE: 'Alcance SWaP', SOLICITUD_REQ: 'Solicitud a un requisito'
};

/* Diferencias entre dos modelos de línea base: [[clase, texto], …] con clase Aeronave | Alta | Baja | Cambio. */
function difModelos(a, b) {
  const out = [], fv = v => v === null || v === undefined || v === '' ? '—' : typeof v === 'number' ? fmtN(v) : String(v);
  const igual = (x, y) => (x ?? null) === (y ?? null) || (fin(x) && fin(y) && Math.abs(x - y) < 1e-12);
  for (const d of Object.values(AERO)) if (!igual(a.aeronave[d.k], b.aeronave[d.k])) out.push(['Aeronave', `${d.et}: ${fv(a.aeronave[d.k])} → ${fv(b.aeronave[d.k])}`]);
  const campos = ['nombre', 'padre', 'asignacion_g', 'asignacion_vol_m3', 'masa_g', 'volumen_m3', 'x_mm', 'y_mm', 'z_mm', 'elec', 'potencia_w', 'capacidad_wh'];
  for (const [id, n] of Object.entries(b.nodos)) {
    const o = a.nodos[id];
    if (!o) { out.push(['Alta', `${n.tipo.toLowerCase()} ${id} «${n.nombre}»`]); continue; }
    const cs = campos.filter(c => (c in o || c in n) && !igual(o[c], n[c])).map(c => `${c} ${fv(o[c])} → ${fv(n[c])}`);
    if (cs.length) out.push(['Cambio', `${id} «${n.nombre}»: ${cs.join(', ')}`]);
  }
  for (const [id, o] of Object.entries(a.nodos)) if (!b.nodos[id]) out.push(['Baja', `${o.tipo.toLowerCase()} ${id} «${o.nombre}»`]);
  for (const [id, p] of Object.entries(b.parametros)) { const o = a.parametros[id];
    if (!o) out.push(['Alta', `parámetro ${id} = ${fv(p.valor)} ${p.unidad}`]);
    else if (!igual(o.valor, p.valor) || o.nodo !== p.nodo || o.unidad !== p.unidad) out.push(['Cambio', `parámetro ${id}: ${fv(o.valor)} ${o.unidad} (${o.nodo}) → ${fv(p.valor)} ${p.unidad} (${p.nodo})`]); }
  for (const id of Object.keys(a.parametros)) if (!b.parametros[id]) out.push(['Baja', `parámetro ${id}`]);
  const def = t => JSON.stringify([t.nombre, t.metodo, t.requisito, t.dependencias, t.parametros, t.sensibilidad]);
  const pa = Object.fromEntries(a.pruebas.map(t => [t.id, t]));
  for (const t of b.pruebas) { const o = pa[t.id];
    if (!o) out.push(['Alta', `prueba ${t.id} «${t.nombre}»`]);
    else { const cs = []; if (def(o) !== def(t)) cs.push('definición'); if (o.estado !== t.estado) cs.push(`estado ${o.estado} → ${t.estado}`); if (cs.length) out.push(['Cambio', `prueba ${t.id}: ${cs.join(', ')}`]); } }
  for (const t of a.pruebas) if (!b.pruebas.some(x => x.id === t.id)) out.push(['Baja', `prueba ${t.id} «${t.nombre}»`]);
  return out;
}
const GENESIS = '0'.repeat(64);

const Registro = {
  lista: [], ev: new EventTarget(),
  contenido: e => JSON.stringify([e.n, e.fecha, e.tipo, e.quien, e.detalle, e.datos ?? null, e.nota ?? '', e.prev]),
  quien() { const p = Store.proyecto?.equipo?.find(x => x.id === Store.proyecto.activa); return p ? p.nombre : 'sin asignar'; },
  anotar(tipo, detalle, datos = null, nota = '') {
    if (typeof Manual !== 'undefined' && Manual.s?.practica) return null;
    const ult = this.lista[this.lista.length - 1];
    const e = { n: (ult?.n ?? 0) + 1, fecha: new Date().toISOString(), tipo, quien: this.quien(), detalle: String(detalle), datos, nota: String(nota || ''), prev: ult?.hash ?? GENESIS };
    e.hash = sha256(this.contenido(e));
    this.lista.push(e);
    DB.guardar('registro', this.lista);
    this.ev.dispatchEvent(new Event('c'));
    return e;
  },
  /* Recorre la cadena: devuelve { ok, n, fallo (nº de entrada), motivo, sello }. */
  verificar(l = this.lista) {
    // Un registro que continúa un archivo empieza enlazado con el sello del archivo, no con el génesis.
    let prev = l[0]?.tipo === 'REGISTRO_ARCHIVADO' ? l[0].datos?.sello : GENESIS;
    for (const e of l) {
      if (e.prev !== prev) return { ok: false, n: l.length, fallo: e.n, motivo: 'la entrada no enlaza con la anterior (falta o se ha insertado alguna)' };
      if (sha256(this.contenido(e)) !== e.hash) return { ok: false, n: l.length, fallo: e.n, motivo: 'su contenido no coincide con su huella (se ha modificado)' };
      prev = e.hash;
    }
    return { ok: true, n: l.length, sello: l.length ? l[l.length - 1].hash : GENESIS, fecha: l.length ? l[l.length - 1].fecha : null };
  },

  /* Archivado: el registro es lo único que crece sin límite y se guarda entero en cada anotación.
     archivar() descarga la cadena completa en un JSON verificable por sí mismo y empieza un registro
     nuevo cuya primera entrada enlaza con el sello del archivo: la cadena sigue siendo una sola. */
  UMBRAL_ARCHIVO: 2000,
  archivar() {
    if (typeof Manual !== 'undefined' && Manual.s?.practica) return { ok: false, motivo: 'no se archiva durante el modo práctica' };
    const l = this.lista, v = this.verificar(l);
    if (!l.length) return { ok: false, motivo: 'el registro está vacío' };
    if (!v.ok) return { ok: false, motivo: `la cadena no verifica (entrada ${v.fallo}); no se puede archivar un registro alterado` };
    const prim = l[0], ult = l[l.length - 1];
    const archivo = { app: 'arbitro-arquitectura', tipo: 'registro-archivado', formato: 1, exportado: new Date().toISOString(),
      programa: Store.motor?.state?.aeronave?.programa ?? '', primera: prim.n, ultima: ult.n, desde: prim.fecha, hasta: ult.fecha, sello: v.sello, entradas: l };
    descargar(`registro_archivo_${String(prim.n).padStart(5, '0')}-${String(ult.n).padStart(5, '0')}.json`, JSON.stringify(archivo), 'application/json');
    const e = { n: ult.n + 1, fecha: new Date().toISOString(), tipo: 'REGISTRO_ARCHIVADO', quien: this.quien(),
      detalle: `Registro archivado: entradas ${prim.n}–${ult.n} (${l.length}) descargadas; este registro continúa la cadena desde su sello`,
      datos: { sello: v.sello, primera: prim.n, ultima: ult.n, entradas: l.length, desde: prim.fecha, hasta: ult.fecha }, nota: '', prev: v.sello };
    e.hash = sha256(this.contenido(e));
    this.lista = [e];
    DB.guardar('registro', this.lista);
    this.ev.dispatchEvent(new Event('c'));
    return { ok: true, archivo, entrada: e };
  },
  /* Comprueba un archivo descargado: cadena íntegra y sello declarado igual al calculado. */
  verificarArchivo(o) {
    if (o?.app !== 'arbitro-arquitectura' || o?.tipo !== 'registro-archivado' || !Array.isArray(o.entradas))
      return { ok: false, motivo: 'no es un archivo de registro del Árbitro' };
    const v = this.verificar(o.entradas);
    if (!v.ok) return { ...v, archivo: o };
    if (v.sello !== o.sello) return { ok: false, n: v.n, motivo: 'el sello declarado no coincide con el calculado', archivo: o };
    const enlaza = this.lista[0]?.tipo === 'REGISTRO_ARCHIVADO' && this.lista[0].datos?.sello === v.sello;
    return { ...v, archivo: o, enlaza };
  },

  /* Foto de lo que interesa comparar antes y después de una acción. */
  captura(mo) {
    const s = mo.state;
    return {
      esc: { nivel: mo.esc.nivel, bloqueado: mo.esc.bloqueado, activos: [...mo.esc.activos] },
      tr: { masa: mo.trading.estado, vol: mo.tradingVol.estado },
      asig: Object.fromEntries(M.sistemas(s).map(x => [x.id, [x.asignacion_g, x.asignacion_vol_m3, x.nombre]])),
      pruebas: Object.fromEntries(s.pruebas.map(t => [t.id, t.estado])),
      defs: Object.fromEntries(s.pruebas.map(t => [t.id, JSON.stringify([t.nombre, t.metodo, t.requisito, t.dependencias, t.parametros, t.sensibilidad])]))
    };
  },
  /* Registra lo que ha cambiado entre dos capturas (trading, cesiones, escalamiento, disposición, pruebas). */
  cambios(a, b, nota = '', adr = null) {
    for (const [i, mag] of [[0, 'masa'], [1, 'vol']]) {
      const d = Object.keys(b.asig).filter(id => a.asig[id] && fin(a.asig[id][i]) && fin(b.asig[id][i]) && Math.abs(b.asig[id][i] - a.asig[id][i]) > 1e-12)
        .map(id => [id, b.asig[id][i] - a.asig[id][i], b.asig[id][2]]);
      if (d.length) {
        const f = v => mag === 'vol' ? UV.f(v, true) : fmtS(v, 1) + ' g';
        this.anotar('CESION', `Asignaciones de ${mag === 'vol' ? 'volumen' : 'masa'}: ${d.map(([, v, nom]) => `${nom} ${f(v)}`).join(' · ')}`, { magnitud: mag, cambios: d.map(([id, v]) => [id, v]) });
      }
    }
    for (const mag of ['masa', 'vol'])
      if (a.tr[mag] !== b.tr[mag]) this.anotar('TRADING', `Trading de ${mag === 'vol' ? 'volumen' : 'masa'}: ${a.tr[mag]} → ${b.tr[mag]}`, { magnitud: mag, de: a.tr[mag], a: b.tr[mag] });
    if (b.esc.bloqueado && (!a.esc.bloqueado || RANGO[b.esc.nivel] > RANGO[a.esc.nivel]))
      this.anotar('ESCALAMIENTO', `Escalamiento a ${b.esc.nivel} (${NIVELES[b.esc.nivel].ambito}): autonomía L2 bloqueada`, { nivel: b.esc.nivel, activos: b.esc.activos });
    if (a.esc.bloqueado && !b.esc.bloqueado)
      this.anotar('DISPOSICION', `Disposición de la revisión ${a.esc.nivel} (${NIVELES[a.esc.nivel].ambito}) registrada: autonomía L2 restaurada${adr ? ` · cambia la arquitectura según ${adr}` : ''}`, { nivel: a.esc.nivel, adr }, nota);
    const inv = [], sup = [], pen = [], alta = [], baja = [], mod = [];
    for (const [id, est] of Object.entries(b.pruebas)) {
      if (!(id in a.pruebas)) { alta.push(id); continue; }
      if (a.pruebas[id] !== est) (est === 'INVALIDADA' ? inv : est === 'VALIDA' ? sup : pen).push(id);
      else if (a.defs[id] !== b.defs[id]) mod.push(id);
    }
    for (const id of Object.keys(a.pruebas)) if (!(id in b.pruebas)) baja.push(id);
    const partes = [[inv, 'invalidadas'], [sup, 'superadas'], [pen, 'pasan a pendientes'], [alta, 'creadas'], [mod, 'modificadas'], [baja, 'eliminadas']]
      .filter(([l]) => l.length).map(([l, t]) => `${t}: ${l.join(', ')}`);
    if (partes.length) this.anotar('PRUEBAS', `Pruebas ${partes.join(' · ')}`, { invalidadas: inv, superadas: sup, pendientes: pen, creadas: alta, modificadas: mod, eliminadas: baja });
  },
  resumenBase(m) {
    const k = M.metricas(m);
    return { componentes: M.componentes(m).length, sistemas: M.sistemas(m).length, pruebas: m.pruebas.length, masa_g: k.masa, volumen_m3: k.vol };
  },
  csv() {
    return CSV.serializar(['n', 'fecha', 'tipo', 'quien', 'detalle', 'nota', 'huella', 'huella_anterior'],
      this.lista.map(e => [e.n, e.fecha, TIPOS_REG[e.tipo] ?? e.tipo, e.quien, e.detalle, e.nota, e.hash, e.prev]));
  }
};

/* ===== <vista-informes> ================================================= */
class VistaInformes extends Vista {
  iniciar() {
    this.sec = 'cuadro'; this.periodo = '30'; this.selECO = null; this.desde = ''; this.hasta = ''; this.ftipo = ''; this.q = ''; this.confirmar = null; this.copiado = false;
    this.versiones = []; this.selLB = null;
    const cargar = async () => { try { this.versiones = await DB.listarVersiones(); } catch { this.versiones = []; } this.programar(); };
    cargar(); DB.ev.addEventListener('versiones', cargar);
    Store.on('ver-ficha', e => { this.sec = 'lineas'; this.selLB = e.detail.id; this.programar(); });
    Store.on('ver-eco', e => { this.sec = 'eco'; this.selECO = e.detail.id; this.programar(); });
    Registro.ev.addEventListener('c', () => this.programar());
    Store.on('proyecto', () => this.programar());
    this.addEventListener('click', e => this.onClick(e));
    this.addEventListener('change', e => this.onChange(e));
    this.addEventListener('input', e => { if (e.target.id === 'reg-q') { this.q = e.target.value; clearTimeout(this._t); this._t = setTimeout(() => this.render(), 200); } });
  }
  guardarProyecto() { DB.guardar('proyecto', Store.proyecto); Store.emit('proyecto'); }
  onChange(e) {
    const t = e.target, P = Store.proyecto;
    if (t.id === 'reg-tipo') { this.ftipo = t.value; return this.render(); }
    if (t.id === 'reg-archivo' && t.files?.[0]) {
      const f = t.files[0]; t.value = '';
      leerArchivoTexto(f).then(txt => {
        let o = null; try { o = JSON.parse(txt); } catch { o = null; }
        this.verifArch = { nombre: f.name, ...Registro.verificarArchivo(o) }; this.render();
      });
      return;
    }
    if (t.id === 'eco-sel') { this.selECO = t.value; return this.render(); }
    if (t.id === 'periodo') { this.periodo = t.value; return this.render(); }
    if (t.id === 'reg-desde' || t.id === 'reg-hasta') { this[t.id === 'reg-desde' ? 'desde' : 'hasta'] = t.value; return this.render(); }
    if (t.dataset.lb) {   // título o motivo de la ficha: se guardan y quedan en el registro
      const v = this.versiones.find(x => x.id === Number(t.dataset.lb)); if (!v) return;
      const c = t.dataset.c, nuevo = t.value.trim();
      if ((v[c] || '') === nuevo) return;
      v[c] = nuevo; DB.actualizarVersion(v);
      Registro.anotar('FICHA', `${v.codigo}: ${c === 'titulo' ? 'título' : 'motivo'} «${nuevo || '—'}»`, { codigo: v.codigo, huella: v.huella, campo: c });
      return;
    }
    if (t.dataset.per) {
      const p = P.equipo.find(x => x.id === t.dataset.per); if (!p) return;
      const antes = p[t.dataset.c]; p[t.dataset.c] = t.value.trim();
      if (antes !== p[t.dataset.c]) Registro.anotar('EQUIPO', `${t.dataset.c === 'nombre' ? 'Nombre' : 'Rol'} de «${antes || p.nombre}» → «${p[t.dataset.c]}»`);
      this.guardarProyecto(); this.render();
    }
    if (t.name === 'activa') { P.activa = t.value || null; this.guardarProyecto(); this.render(); }
  }
  onClick(e) {
    const b = e.target.closest('[data-i]'); if (!b || b.disabled) return;
    const P = Store.proyecto, v = b.dataset.v;
    switch (b.dataset.i) {
      case 'sec': this.sec = v; break;
      case 'add-per': {
        const id = 'P' + Date.now().toString(36), nombre = `Persona ${P.equipo.length + 1}`;
        P.equipo.push({ id, nombre, rol: '' }); if (!P.activa) P.activa = id;
        Registro.anotar('EQUIPO', `Alta en el equipo: «${nombre}»`); this.guardarProyecto(); break;
      }
      case 'del-per': {
        if (this.confirmar !== v) { this.confirmar = v; break; }
        const p = P.equipo.find(x => x.id === v); P.equipo = P.equipo.filter(x => x.id !== v); if (P.activa === v) P.activa = null;
        this.confirmar = null; Registro.anotar('EQUIPO', `Baja en el equipo: «${p?.nombre}»`); this.guardarProyecto(); break;
      }
      case 'lb': this.selLB = Number(v); break;
      case 'aprobar': case 'anular': {
        const x = this.versiones.find(y => y.id === Number(v)); if (!x) return;
        x.aprobada = b.dataset.i === 'aprobar' ? { quien: Registro.quien(), fecha: new Date().toISOString() } : null;
        DB.actualizarVersion(x);
        Registro.anotar('FICHA', `${x.codigo} ${x.aprobada ? 'marcada como aprobada' : ': aprobación anulada'}`, { codigo: x.codigo, huella: x.huella, aprobada: !!x.aprobada });
        break;
      }
      case 'lb-csv': { const x = this.versiones.find(y => y.id === Number(v)); if (x) descargar(`linea_base_${x.codigo || 'v' + x.id}.csv`, LineaBase.aCSV(x.base)); return; }
      case 'imprimir': window.print(); return;
      case 'traz-csv': descargar(`trazabilidad_${new Date().toISOString().slice(0, 10)}.csv`, this.csvTraz()); return;
      case 'csv': descargar(`registro_decisiones_${new Date().toISOString().slice(0, 10)}.csv`, Registro.csv()); return;
      case 'archivar': {
        if (this.confirmar !== 'archivar') { this.confirmar = 'archivar'; break; }
        this.confirmar = null; this.msgArch = Registro.archivar(); break;
      }
      case 'no-archivar': this.confirmar = null; break;
      case 'copiar': try { navigator.clipboard.writeText(Registro.verificar().sello); this.copiado = true; } catch { this.copiado = false; } break;
      default: return;
    }
    this.render();
  }

  htmlIntegridad(v) {
    return `<div class="rounded border-2 px-3 py-2 ${v.ok ? 'border-emerald-700 bg-emerald-950/40' : 'border-red-600 bg-red-950/60'}">
      <div class="flex flex-wrap items-center gap-2"><b class="${v.ok ? 'text-emerald-200' : 'text-red-200'}">${v.ok ? '✓ Integridad verificada' : `✗ Registro alterado desde la entrada ${v.fallo}`}</b>
        <span class="text-slate-400 text-[11px]">${v.n} entradas · cadena SHA-256</span></div>
      ${v.ok ? `<div class="mt-1 text-[11px] text-slate-300">Sello actual <span class="font-mono text-slate-100 break-all">${v.sello}</span>${v.fecha ? ` · ${new Date(v.fecha).toLocaleString('es-ES')}` : ''}
        <button data-i="copiar" class="${UI.btn} !py-0 ml-1">${this.copiado ? 'Copiado' : 'Copiar'}</button></div>
        <div class="text-[10px] text-slate-500 mt-1">Anota el sello en el acta o en vuestro PLM: si alguien reescribiera el registro, el sello dejaría de coincidir.</div>`
        : `<div class="mt-1 text-[11px] text-red-200">La entrada ${v.fallo}: ${esc(v.motivo)}. Las entradas posteriores tampoco pueden considerarse fiables.</div>`}</div>`;
  }

  /* Archivado del registro y verificación de archivos descargados. */
  htmlArchivo(v) {
    const l = Registro.lista, p0 = l[0], cont = p0?.tipo === 'REGISTRO_ARCHIVADO' ? p0.datos : null;
    const enP = typeof Manual !== 'undefined' && Manual.s?.practica, grande = l.length >= Registro.UMBRAL_ARCHIVO;
    const m = this.msgArch, a = this.verifArch, fd = f => f ? new Date(f).toLocaleDateString('es-ES') : '—';
    const btn = this.confirmar === 'archivar'
      ? `<span class="text-amber-200">Se descargará el registro completo (${l.length} entradas) y aquí empezará uno nuevo enlazado con su sello. Guarda bien el archivo.</span>
         <button data-i="archivar" class="${UI.btnRojo}">Descargar y archivar</button><button data-i="no-archivar" class="${UI.btn}">Cancelar</button>`
      : `<button data-i="archivar" ${!l.length || !v.ok || enP ? 'disabled' : ''} class="${UI.btn}">Archivar registro…</button>`;
    return `<div class="no-imprimir border border-slate-800 rounded px-3 py-2 space-y-1.5 text-[11px] text-slate-300">
      ${cont ? `<div>Este registro continúa el archivo de las entradas ${cont.primera}–${cont.ultima} (${fd(cont.desde)} → ${fd(cont.hasta)}), sello <span class="font-mono text-slate-100">${esc(String(cont.sello).slice(0, 16))}…</span></div>` : ''}
      ${grande ? `<div class="text-amber-300">El registro tiene ${l.length} entradas y se reescribe entero en cada anotación: conviene archivarlo.</div>` : ''}
      <div class="flex flex-wrap items-center gap-2">${btn}
        <label class="${UI.btn} cursor-pointer ml-auto">Verificar un archivo…<input type="file" id="reg-archivo" accept=".json,application/json" class="hidden"></label></div>
      ${m ? (m.ok ? `<div class="text-emerald-300">Registro archivado: entradas ${m.archivo.primera}–${m.archivo.ultima} descargadas. Anota también su sello: ${esc(m.archivo.sello.slice(0, 16))}…</div>`
        : `<div class="text-red-300">No se ha archivado: ${esc(m.motivo)}.</div>`) : ''}
      ${a ? (a.ok ? `<div class="text-emerald-300">✓ ${esc(a.nombre)}: ${a.n} entradas íntegras (${a.archivo.primera}–${a.archivo.ultima}), sello <span class="font-mono">${esc(a.sello.slice(0, 16))}…</span>${a.enlaza ? ' · es el archivo que continúa este registro.' : ''}</div>`
        : `<div class="text-red-300">✗ ${esc(a.nombre)}: ${a.fallo ? `alterado desde la entrada ${a.fallo}: ` : ''}${esc(a.motivo)}.</div>`) : ''}
    </div>`;
  }

  htmlRegistro() {
    const v = Registro.verificar(), q = norm(this.q);
    const d0 = this.desde ? new Date(this.desde + 'T00:00:00').getTime() : -Infinity, d1 = this.hasta ? new Date(this.hasta + 'T23:59:59').getTime() : Infinity;
    const l = Registro.lista.filter(e => { const f = new Date(e.fecha).getTime();
      return f >= d0 && f <= d1 && (!this.ftipo || e.tipo === this.ftipo) && (!q || norm(`${e.detalle} ${e.quien} ${e.nota}`).includes(q)); }).slice().reverse();
    const col = { ESCALAMIENTO: 'bg-red-800 text-red-100', DISPOSICION: 'bg-emerald-800 text-emerald-100', ECO_APLICADO: 'bg-sky-900 text-sky-100', ECO_RECHAZADO: 'bg-red-900 text-red-200',
      ECO_REVERTIDO: 'bg-amber-800 text-amber-100', TRADING: 'bg-amber-900 text-amber-100', CESION: 'bg-amber-950 text-amber-200', LINEA_BASE: 'bg-indigo-900 text-indigo-100', PRUEBAS: 'bg-slate-700 text-slate-100' };
    const mal = v.ok ? Infinity : v.fallo;
    return `<article id="zona-impresion" class="space-y-3">
      <div class="hidden print:block text-[12px] font-bold">Extracto del registro de decisiones · ${esc(Store.motor.state.aeronave.programa)} · ${this.desde || 'inicio'} → ${this.hasta || 'hoy'} · generado el ${new Date().toLocaleString('es-ES')} por ${esc(Registro.quien())}</div>
      ${this.htmlIntegridad(v)}
      ${this.htmlArchivo(v)}
      <div class="no-imprimir flex flex-wrap items-center gap-2">
        <label class="flex items-center gap-1 text-[11px] text-slate-400">Desde <input type="date" id="reg-desde" value="${esc(this.desde)}" class="${UI.inp} !w-36"></label>
        <label class="flex items-center gap-1 text-[11px] text-slate-400">Hasta <input type="date" id="reg-hasta" value="${esc(this.hasta)}" class="${UI.inp} !w-36"></label>
        <select id="reg-tipo" class="${UI.inp} !w-44"><option value="">Todos los tipos</option>${Object.entries(TIPOS_REG).map(([k, t]) => `<option value="${k}" ${k === this.ftipo ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <input id="reg-q" data-foco="reg-q" value="${esc(this.q)}" placeholder="Buscar en detalle, persona o nota…" class="${UI.inp} !w-64">
        <span class="text-[11px] text-slate-500">${l.length} de ${Registro.lista.length}</span>
        <button data-i="csv" ${Registro.lista.length ? '' : 'disabled'} class="${UI.btn} ml-auto">Exportar CSV</button><button data-i="imprimir" class="${UI.btnAzul}">Imprimir extracto</button></div>
      <div class="overflow-x-auto border border-slate-800 rounded"><table class="tabla w-full">
        <thead><tr class="text-[10px] uppercase text-slate-500 text-left bg-slate-900"><th>#</th><th>Fecha</th><th>Quién</th><th>Tipo</th><th>Detalle</th><th>Huella</th></tr></thead>
        <tbody>${l.slice(0, 400).map(e => `<tr class="border-t border-slate-800 align-top ${e.n >= mal ? 'bg-red-950/40' : ''}">
          <td class="text-slate-500 tabnum">${e.n}</td><td class="tabnum text-slate-400">${new Date(e.fecha).toLocaleString('es-ES')}</td><td>${esc(e.quien)}</td>
          <td><span class="px-1.5 rounded text-[10px] font-bold ${col[e.tipo] ?? 'bg-slate-800 text-slate-300'}">${esc(TIPOS_REG[e.tipo] ?? e.tipo)}</span></td>
          <td class="!whitespace-normal min-w-[260px]">${glosTxt(esc(e.detalle))}${e.nota ? `<div class="text-[11px] text-emerald-300">Nota: ${esc(e.nota)}</div>` : ''}</td>
          <td class="font-mono text-[10px] text-slate-500" title="${e.hash}">${e.hash.slice(0, 10)}…</td></tr>`).join('')
          || '<tr><td colspan="6" class="text-slate-500">Sin entradas para este filtro.</td></tr>'}</tbody></table></div>
      ${l.length > 400 ? '<div class="text-[11px] text-slate-500">Se muestran las 400 más recientes; el CSV las incluye todas.</div>' : ''}
      <p class="text-[10px] text-slate-500">El registro se escribe solo con lo que haces en la aplicación y solo admite añadir entradas. El modo práctica del manual no escribe aquí.</p></article>`;
  }

  /* Ficha documental de una línea base (versión): todo se genera desde su contenido. */
  htmlFicha(v, anterior) {
    const m = normalizarVolumen(clone(v.base)), k = M.metricas(m), ac = m.aeronave, e = k.elec;
    let nace = null; try { const mo = new MotorCascada(m); nace = { nivel: mo.esc.nivelActual, activos: mo.esc.activos }; } catch { nace = null; }
    const vigente = v.huella && v.huella === sha256(JSON.stringify(Store.motor.base));
    const dif = anterior ? difModelos(normalizarVolumen(clone(anterior.base)), m) : null;
    const relac = Registro.lista.filter(x => x.datos?.codigo === v.codigo || (v.ecos || []).includes(x.datos?.eco));
    const fila = (a, b) => `<tr class="border-t border-slate-800"><td class="text-slate-400">${a}</td><td class="tabnum">${b}</td></tr>`;
    const comps = []; M.recorrer(m, (n, p) => { if (n.tipo === 'COMPONENTE') comps.push(`<tr class="border-t border-slate-800"><td style="padding-left:${6 + p * 10}px">${esc(n.id)}</td><td>${esc(n.nombre)}</td>
      <td class="text-right tabnum">${fmt(n.masa_g, 1)}</td><td class="text-right tabnum">${fmt(UV.ver(n.volumen_m3), UV.d)}</td><td class="text-right tabnum">${fmt(n.x_mm)} / ${fmt(n.y_mm)} / ${fmt(n.z_mm)}</td>
      <td>${n.elec ? esc(n.elec) + ' ' + fmt(n.potencia_w) + ' W' + (n.elec === 'BATERIA' ? ' · ' + fmt(n.capacidad_wh) + ' Wh' : '') : '—'}</td></tr>`); });
    const sec = (t, h) => `<section class="space-y-1"><h3 class="text-[11px] uppercase tracking-wider text-sky-300 border-b border-slate-800 pb-0.5">${t}</h3>${h}</section>`;
    return `<article id="zona-impresion" class="border border-slate-800 rounded bg-slate-900/60 p-4 space-y-4">
      <header class="flex flex-wrap items-start justify-between gap-3">
        <div><div class="text-[10px] uppercase tracking-wider text-slate-500">Ficha de línea base · ${esc(ac.programa)}</div>
          <h2 class="text-lg font-bold text-slate-100">${esc(v.codigo || '#' + v.id)}${v.titulo ? ' · ' + esc(v.titulo) : ''}</h2>
          <div class="flex flex-wrap gap-1.5 mt-1">${vigente ? '<span class="px-1.5 rounded bg-sky-800 text-sky-100 text-[10px] font-bold">VIGENTE</span>' : ''}
            ${v.aprobada ? `<span class="px-1.5 rounded bg-emerald-800 text-emerald-100 text-[10px] font-bold">APROBADA · ${esc(v.aprobada.quien)} · ${new Date(v.aprobada.fecha).toLocaleString('es-ES')}</span>` : '<span class="px-1.5 rounded bg-slate-700 text-slate-200 text-[10px] font-bold">SIN APROBAR</span>'}
            ${nace ? `<span class="text-[11px] text-slate-400">nace en</span> ${UI.nivel(nace.nivel)}` : ''}</div></div>
        <div class="no-imprimir flex flex-wrap gap-1.5">
          ${v.codigo ? (v.aprobada ? `<button data-i="anular" data-v="${v.id}" class="${UI.btn}">Anular aprobación</button>` : `<button data-i="aprobar" data-v="${v.id}" class="${UI.btnVerde}">Marcar como aprobada</button>`) : ''}
          <button data-i="lb-csv" data-v="${v.id}" class="${UI.btn}">CSV</button><button data-i="imprimir" class="${UI.btnAzul}">Imprimir / PDF</button></div></header>
      ${v.codigo ? `<div class="no-imprimir grid gap-2 md:grid-cols-2">
        <label class="space-y-0.5"><span class="text-[10px] uppercase text-slate-500">Título (opcional)</span><input data-lb="${v.id}" data-c="titulo" data-foco="lb-${v.id}-t" value="${esc(v.titulo || '')}" placeholder="p. ej. Configuración para ensayo en vuelo" class="${UI.inp}"></label>
        <label class="space-y-0.5"><span class="text-[10px] uppercase text-slate-500">Motivo (opcional)</span><input data-lb="${v.id}" data-c="motivo" data-foco="lb-${v.id}-m" value="${esc(v.motivo || '')}" placeholder="Por qué existe esta línea base" class="${UI.inp}"></label></div>` : ''}
      ${sec('Identificación', `<table class="tabla w-full"><tbody>
        ${fila('Fecha', new Date(v.fecha).toLocaleString('es-ES'))}${fila('Origen', esc(v.fuente || '—') + ' · ' + esc(v.desc || ''))}
        ${v.motivo ? fila('Motivo', esc(v.motivo)) : ''}${fila('ECO incorporados', (v.ecos || []).length ? esc(v.ecos.join(', ')) : '—')}
        ${fila('Huella del contenido', `<span class="font-mono text-[10px] break-all">${esc(v.huella || 'no disponible (versión anterior al módulo)')}</span>`)}</tbody></table>`)}
      ${sec('Presupuestos y centrado', `<div class="grid gap-3 lg:grid-cols-2">
        <table class="tabla w-full"><tbody>
          ${fila('Masa total', `${fmt(k.masa, 1)} / ${fmt(k.mtow)} g (margen ${fmtS(k.mtow - k.masa, 1)} g)`)}
          ${fila('Volumen total', k.volMax > 0 ? `${UV.f(k.vol)} / ${UV.f(k.volMax)} (margen ${UV.f(k.volMax - k.vol, true)})` : UV.f(k.vol) + ' · sin volumen máximo')}
          ${fila('CdG X', `${fmt(k.cdg, 2)} % (banda ${fmt(ac.cdgIdeal_pct, 1)} ± ${fmt(k.tol, 1)} %)`)}
          ${fila('CdG Y / Z', `${fmtS(k.y, 1)} / ${fmtS(k.z, 1)} mm`)}
          ${fila('Eléctrico', e.dem > 0 ? `potencia ${fmtS(e.margenP, 0)} % · energía ${fmtS(e.margenE, 0)} % (mín. ${fmt(e.min)} %)` : 'sin cargas')}</tbody></table>
        <table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Sistema</th><th class="text-right">Masa / asig. g</th><th class="text-right">Vol / asig. ${UV.et}</th></tr></thead><tbody>
          ${k.sistemas.map(s => `<tr class="border-t border-slate-800"><td>${esc(s.nombre)}</td><td class="text-right tabnum ${s.deficit > 0 ? 'text-red-300' : ''}">${fmt(s.masa, 1)} / ${s.asig === null ? '—' : fmt(s.asig, 1)}</td>
            <td class="text-right tabnum ${s.deficitVol > 0 ? 'text-red-300' : ''}">${fmt(UV.ver(s.vol), UV.d)} / ${s.asigVol === null ? '—' : fmt(UV.ver(s.asigVol), UV.d)}</td></tr>`).join('')}</tbody></table></div>
        ${nace?.activos.length ? `<div class="text-[11px] text-red-300">${nace.activos.map(x => '▸ ' + glosTxt(esc(x))).join('<br>')}</div>` : ''}`)}
      ${sec(`Diferencias con ${anterior ? esc(anterior.codigo || '#' + anterior.id) : 'la anterior'}`, !anterior ? '<div class="text-[11px] text-slate-500">Es la primera línea base registrada.</div>'
        : dif.length ? `<ul class="text-[11px] space-y-0.5">${dif.slice(0, 200).map(([c, t]) => `<li><span class="inline-block w-16 text-[10px] font-bold ${c === 'Alta' ? 'text-emerald-300' : c === 'Baja' ? 'text-red-300' : 'text-amber-300'}">${c.toUpperCase()}</span>${esc(t)}</li>`).join('')}</ul>${dif.length > 200 ? `<div class="text-[11px] text-slate-500">… y ${dif.length - 200} más</div>` : ''}`
        : '<div class="text-[11px] text-slate-500">Sin diferencias de contenido.</div>')}
      ${sec('Requisitos de aeronave', `<table class="tabla w-full"><tbody>${Object.values(AERO).map(d => fila(d.et, d.texto ? esc(ac[d.k]) : d.vol ? (ac[d.k] > 0 ? UV.f(ac[d.k]) : 'sin control') : `${fmtN(ac[d.k])} ${esc(d.u)}`)).join('')}</tbody></table>`)}
      ${sec(`Componentes (${comps.length})`, `<details open><summary class="no-imprimir cursor-pointer text-[11px] text-slate-400">Mostrar / ocultar</summary><div class="overflow-x-auto"><table class="tabla w-full">
        <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Id</th><th>Nombre</th><th class="text-right">Masa g</th><th class="text-right">Vol ${UV.et}</th><th class="text-right">X / Y / Z mm</th><th>Eléctrico</th></tr></thead><tbody>${comps.join('')}</tbody></table></div></details>`)}
      ${Object.keys(m.parametros).length ? sec('Parámetros CAD', `<table class="tabla w-full"><tbody>${Object.entries(m.parametros).map(([id, p]) => fila(esc(id), `${fmtN(p.valor)} ${esc(p.unidad)} · ${esc(p.nodo)}`)).join('')}</tbody></table>`) : ''}
      ${sec(`Pruebas V&amp;V (${m.pruebas.length})`, `<table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Id</th><th>Prueba</th><th>Mét.</th><th>Requisito</th><th>Estado</th><th>Depende de</th></tr></thead><tbody>
        ${m.pruebas.map(t => `<tr class="border-t border-slate-800 align-top"><td>${esc(t.id)}</td><td class="!whitespace-normal">${esc(t.nombre)}</td><td>${esc(t.metodo)}</td><td class="!whitespace-normal">${esc(t.requisito || '—')}</td><td>${esc(ESTADOS_VV[t.estado] ?? t.estado)}</td><td class="!whitespace-normal text-[10px]">${esc([...t.dependencias, ...t.parametros].join(', '))}</td></tr>`).join('')}</tbody></table>`)}
      ${sec(`Registro relacionado (${relac.length})`, relac.length ? `<ul class="text-[11px] space-y-0.5">${relac.map(x => `<li><span class="text-slate-500 tabnum">#${x.n} ${new Date(x.fecha).toLocaleString('es-ES')}</span> · ${esc(x.quien)} · ${esc(x.detalle)}${x.nota ? ' · Nota: ' + esc(x.nota) : ''}</li>`).join('')}</ul>` : '<div class="text-[11px] text-slate-500">Sin entradas que la citen.</div>')}
      <footer class="text-[10px] text-slate-500 border-t border-slate-800 pt-1">Generada el ${new Date().toLocaleString('es-ES')} · sello del registro ${esc(Registro.verificar().ok ? Registro.verificar().sello.slice(0, 16) + '…' : 'NO VERIFICA')}</footer>
    </article>`;
  }

  htmlLineas() {
    const l = this.versiones, sel = l.find(v => v.id === this.selLB) ?? l[0];
    if (!sel) return '<div class="text-slate-500 text-[12px]">Aún no hay líneas base registradas.</div>';
    const actual = sha256(JSON.stringify(Store.motor.base)), i = l.indexOf(sel), anterior = l[i + 1] ?? null;
    return `<div class="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)] items-start">
      <aside class="space-y-1 lg:sticky lg:top-24 max-h-[75vh] overflow-y-auto">
        ${l.map(v => `<button data-i="lb" data-v="${v.id}" class="w-full text-left px-2 py-1.5 rounded border ${v === sel ? 'border-sky-600 bg-sky-950' : 'border-slate-800 hover:border-slate-600'}">
          <div class="flex items-center gap-1.5"><b class="text-slate-100">${esc(v.codigo || '#' + v.id)}</b>${v.huella === actual ? '<span class="px-1 rounded bg-sky-800 text-sky-100 text-[9px]">VIGENTE</span>' : ''}${v.aprobada ? '<span class="px-1 rounded bg-emerald-800 text-emerald-100 text-[9px]">APROBADA</span>' : ''}</div>
          <div class="text-[11px] text-slate-300 truncate">${esc(v.titulo || v.desc || '')}</div><div class="text-[10px] text-slate-500 tabnum">${new Date(v.fecha).toLocaleString('es-ES')}</div></button>`).join('')}
        <p class="text-[10px] text-slate-500 px-1">Se guardan las ${DB.MAX_VERSIONES} últimas. Cada carga, edición o congelación crea una nueva.</p></aside>
      ${this.htmlFicha(sel, anterior)}</div>`;
  }

  htmlEquipo() {
    const P = Store.proyecto, usos = id => Registro.lista.filter(e => e.quien === P.equipo.find(x => x.id === id)?.nombre).length;
    const roles = ['Responsable de programa', 'Miembro del CCB', 'Jefe de sistema', 'Ingeniería', 'Calidad / V&V'];
    return `<div class="space-y-3 max-w-4xl">
      <p class="text-[12px] text-slate-300">Las personas del equipo firman lo que se registra. Elige quién trabaja ahora (también desde la barra superior); el rol es solo una etiqueta.</p>
      <datalist id="roles-sug">${roles.map(r => `<option value="${esc(r)}"></option>`).join('')}</datalist>
      <div class="overflow-x-auto"><table class="tabla w-full"><thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>Activa</th><th>Nombre</th><th>Rol</th><th class="text-right">Entradas</th><th></th></tr></thead>
        <tbody>${P.equipo.map(p => `<tr class="border-t border-slate-800">
          <td><input type="radio" name="activa" value="${esc(p.id)}" ${P.activa === p.id ? 'checked' : ''} class="accent-sky-500" aria-label="Trabajar como ${esc(p.nombre)}"></td>
          <td><input data-per="${esc(p.id)}" data-c="nombre" data-foco="per-${esc(p.id)}-n" value="${esc(p.nombre)}" class="${UI.inp} !w-56"></td>
          <td><input data-per="${esc(p.id)}" data-c="rol" data-foco="per-${esc(p.id)}-r" value="${esc(p.rol)}" list="roles-sug" placeholder="opcional" class="${UI.inp} !w-56"></td>
          <td class="text-right tabnum text-slate-400">${usos(p.id)}</td>
          <td class="text-right"><button data-i="del-per" data-v="${esc(p.id)}" class="${this.confirmar === p.id ? 'px-2 rounded bg-red-700 text-white' : UI.btnRojo + ' !py-0'}">${this.confirmar === p.id ? '¿Quitar?' : '✕'}</button></td></tr>`).join('')
          || '<tr><td colspan="5" class="text-slate-500">Aún no hay nadie en el equipo: lo que se registre quedará como «sin asignar».</td></tr>'}</tbody></table></div>
      <div class="flex items-center gap-3"><button data-i="add-per" class="${UI.btnVerde}">＋ Persona</button>
        <label class="flex items-center gap-1 text-[11px] text-slate-400"><input type="radio" name="activa" value="" ${P.activa ? '' : 'checked'} class="accent-sky-500"> Nadie (sin asignar)</label></div>
      <p class="text-[10px] text-slate-500">Quitar a alguien no cambia el registro: cada entrada guarda el nombre de quien la firmó.</p></div>`;
  }

  render() {
    const sec = (k, t) => `<button data-i="sec" data-v="${k}" class="px-3 py-1 rounded ${this.sec === k ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}">${t}</button>`;
    pintar(this, `<div class="space-y-3 max-w-6xl">
      <div class="flex flex-wrap items-center gap-2"><h2 class="text-sm font-bold text-slate-100 mr-2">📑 Informes y trazabilidad</h2>
        <nav class="flex gap-1 border border-slate-800 rounded p-0.5">${sec('cuadro', 'Cuadro ejecutivo')}${sec('lineas', 'Líneas base')}${sec('traz', 'Trazabilidad')}${sec('eco', 'Informe de ECO')}${sec('registro', 'Registro de decisiones')}${sec('equipo', `Equipo (${Store.proyecto.equipo.length})`)}</nav>
        <span class="ml-auto text-[11px] text-slate-400">Trabajando como: <b class="text-slate-100">${esc(Registro.quien())}</b></span></div>
      ${({ cuadro: () => this.htmlCuadro(), lineas: () => this.htmlLineas(), traz: () => this.htmlTraz(), eco: () => this.htmlECO(), equipo: () => this.htmlEquipo() }[this.sec] ?? (() => this.htmlRegistro()))()}</div>`);
  }
}

