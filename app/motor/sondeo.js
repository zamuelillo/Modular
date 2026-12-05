/* =====================================================================
   Sondeo común de la carpeta del proyecto (sin DOM obligatorio): un único temporizador por página con varias tareas
   de lectura (trazas, mensajes, resúmenes de otros módulos…). Cada tarea falla por separado, tiene un tiempo máximo
   por lectura y, tras un error, espera cada vez más (hasta 60 s) antes de reintentar. Con la pestaña oculta no lee.
   ===================================================================== */
const ESPERA_MAX = 60000;

/* Nombres de los ficheros de una carpeta, ordenados: si no cambia, no hace falta releer sus ficheros
   (las trazas y los mensajes no cambian una vez escritos; lo nuevo son ficheros nuevos). */
export async function firmaCarpeta(io, dir) {
  try { return (await io.listar(dir)).map(f => f.n).sort().join('|'); } catch { return ''; }
}

const conTiempo = (pr, ms) => new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('La carpeta del proyecto no responde')), ms);
  Promise.resolve(pr).then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); });
});

/* tareas: [{ id, leer: async () => …, tiempo? (ms, 30 s por defecto), intervalo? (el suyo, si lee menos a menudo) }]. Devuelve { iniciar, parar, tick, estado }. */
export function crearSondeo({ intervalo = 8000, tareas = [], ahora = () => Date.now(), oculto = () => typeof document !== 'undefined' && document.hidden } = {}) {
  const st = new Map(tareas.map(t => [t.id, { tarea: t, siguiente: 0, espera: intervalo, error: '', ultimaLectura: null, enCurso: false }]));
  let timer = null;
  async function correr(x) {
    x.enCurso = true;
    try { await conTiempo(Promise.resolve().then(() => x.tarea.leer()), x.tarea.tiempo || 30000); x.error = ''; x.fallos = 0; x.ultimaLectura = ahora(); }
    catch (e) { x.error = e?.message || String(e); x.fallos = (x.fallos || 0) + 1; }
    finally { x.espera = Math.min(ESPERA_MAX, (x.tarea.intervalo || intervalo) * 2 ** (x.fallos || 0)); x.siguiente = ahora() + x.espera; x.enCurso = false; }
  }
  /* Una pasada: lee las tareas a las que les toca (todas a la vez, cada una por su lado). */
  async function tick() {
    if (oculto()) return;
    const t = ahora();
    await Promise.all([...st.values()].filter(x => !x.enCurso && t >= x.siguiente).map(correr));
  }
  return {
    tick,
    iniciar() { clearInterval(timer); timer = setInterval(() => { tick(); }, Math.max(250, Math.min(intervalo, 1000))); return tick(); },
    parar() { clearInterval(timer); timer = null; },
    estado: id => { const x = st.get(id); return x ? { error: x.error, ultimaLectura: x.ultimaLectura } : null; },
    /* Fuerza la lectura de una tarea en la próxima pasada (p. ej. tras un cambio propio). */
    pronto(id) { const x = st.get(id); if (x) x.siguiente = 0; },
  };
}
