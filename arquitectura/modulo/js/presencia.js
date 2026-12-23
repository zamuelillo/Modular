/* Presencia: quién más tiene abierta la misma vista. Un fichero por pestaña en la carpeta compartida
   (<proyecto>/arquitectura/presencia/<cuenta>-<sesión>.json = { cuenta, vista, ts }), reescrito al
   cambiar de vista y cada CADA_MS con la hora del servidor. No bloquea nada; los fallos de la carpeta
   se tragan (la lista queda vacía). */

export const CADA_MS = 20000;
export const VIGENCIA_MS = 60000;
export const LIMPIEZA_MS = 600000;

export function presentesEn(registros, { vista, yo, ahora, vigencia = VIGENCIA_MS }) {
  const out = new Set();
  for (const r of registros || []) {
    if (!r || r.vista !== vista || r.cuenta === yo || typeof r.cuenta !== 'string') continue;
    if (!(typeof r.ts === 'number' && ahora - r.ts <= vigencia)) continue;
    out.add(r.cuenta);
  }
  return [...out].sort();
}

const sanear = s => String(s).replace(/[^A-Za-z0-9_.-]+/g, '_');

export function crearPresencia({ io, dir, cuenta, sesion, cadaMs = CADA_MS, alCambiar = () => {} }) {
  const fichero = dir + '/' + sanear(cuenta) + '-' + sanear(sesion) + '.json';
  let vista = null, ultima = '[]', reloj = null, parado = false;

  async function escribir() {
    if (vista == null) return;
    const ts = await io.horaServidor();
    await io.escribir(fichero, JSON.stringify({ cuenta, vista, ts }));
  }

  async function leer() {
    let lista = [];
    try {
      if (vista != null) {
        const ahora = await io.horaServidor(), regs = [];
        for (const f of await io.listar(dir)) {
          if (f.d || !f.n.endsWith('.json')) continue;
          const ruta = dir + '/' + f.n;
          let r = null;
          try { r = JSON.parse((await io.leer(ruta))?.texto ?? 'null'); } catch { continue; }
          if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
          if (typeof r.ts === 'number' && ahora - r.ts > LIMPIEZA_MS) { await io.borrar(ruta).catch(() => {}); continue; }
          regs.push(r);
        }
        lista = presentesEn(regs, { vista, yo: cuenta, ahora });
      }
    } catch { lista = []; }
    const clave = JSON.stringify(lista);
    if (clave !== ultima) { ultima = clave; alCambiar(lista); }
    return lista;
  }

  async function latido() { try { await escribir(); } catch { /* sin carpeta: se reintenta en el siguiente */ } return leer(); }

  function programar() {
    if (reloj || !cadaMs || parado) return;
    reloj = setInterval(() => { latido(); }, cadaMs);
  }

  async function estar(id) {
    vista = id ?? null;
    if (vista == null) { try { await io.borrar(fichero); } catch { /* ya no estaba */ } }
    programar();
    return latido();
  }

  async function parar() {
    parado = true;
    if (reloj) clearInterval(reloj);
    reloj = null; vista = null;
    try { await io.borrar(fichero); } catch { /* sin carpeta */ }
  }

  return { estar, leer, parar };
}
