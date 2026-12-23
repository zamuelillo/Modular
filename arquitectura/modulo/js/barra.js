/* =====================================================================
   Vértice · Arquitectura — edición de la disposición: guardar posiciones (el primer movimiento fija todas las cajas),
   deshacer y rehacer por caja, y la barra de herramientas del lienzo.
   ===================================================================== */
import { crearDeshacer, comprobar, destino, ErrorCambiado } from '../../../motor/deshacer.js';
import { aplicarAltas } from './altas.js';

const xy = p => p ? { x: p.x, y: p.y } : undefined;
const igualXY = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y;

/* crearDisposicion({ almacen, colocacion(vistaId) → { nodos: Map }, avisar(msg), alCambiar(), quien() })
   → { guardar(vistaId, {id: {x, y}}, etiqueta, { paso }), anotar(etiqueta, cambios), deshacer, rehacer, estado, vaciar }
   La pila guarda movimientos de cajas y altas (cambios con `doc`, ver altas.js). */
export function crearDisposicion({ almacen, colocacion, avisar = () => {}, alCambiar = () => {}, quien = () => '' }) {
  const clave = (v, id) => v + '/' + id, partes = c => { const i = c.indexOf('/'); return [c.slice(0, i), c.slice(i + 1)]; };

  /* Lee las posiciones actuales, comprueba que nadie las cambió después del paso y escribe las del sentido pedido. */
  async function aplicar(todos, sentido) {
    const altas = todos.filter(c => c.doc), cambios = todos.filter(c => !c.doc);
    if (altas.length) await aplicarAltas(almacen, altas, sentido, { quien });
    if (!cambios.length) return;
    await almacen.pollNow();
    const M = almacen.modelo(), porVista = new Map();
    for (const c of cambios) { const [v] = partes(c.clave); if (!porVista.has(v)) porVista.set(v, []); porVista.get(v).push(c); }
    const escrituras = [];
    for (const [v, cs] of porVista) {
      const vista = M.vistas.get(v);
      if (!vista) throw new ErrorCambiado('la vista ya no existe');
      const en = new Set(vista.elementos || []), vivos = cs.filter(c => en.has(partes(c.clave)[1]));
      if (vivos.length < cs.length) avisar(`${cs.length - vivos.length} caja(s) ya no están en la vista; se omiten`);
      const actual = new Map(vivos.map(c => [c.clave, xy(vista.posiciones?.[partes(c.clave)[1]])]));
      if (comprobar(actual, vivos, sentido).length) throw new ErrorCambiado('otro usuario movió esas cajas');
      const visto = Math.max(0, ...vivos.map(c => Date.parse(vista.posiciones?.[partes(c.clave)[1]]?.ts) || 0));
      const t = new Date(Math.max(Date.now(), visto + 1)).toISOString();
      escrituras.push([v, Object.fromEntries(vivos.map(c => { const d = destino(c, sentido); return [partes(c.clave)[1], d ? { ...d, ts: t } : null]; }))]);
    }
    for (const [v, pos] of escrituras) await almacen.moverCajas(v, pos);
  }
  const pila = crearDeshacer({ max: 20, aplicar, alCambiar, avisar });
  /* Los guardados, deshacer y rehacer van en fila: cada uno parte de lo que dejó el anterior (flechas seguidas,
     dos arrastres rápidos), así no se pierden posiciones ni se confunde un paso propio con un cambio ajeno. */
  let cola = Promise.resolve();
  const enCola = f => { const p = cola.then(f, f); cola = p.catch(() => {}); return p; };

  /* Guarda las posiciones nuevas y registra el paso. En una vista sin posiciones (primer movimiento) se fijan además
     todas las cajas donde se ven; el paso solo recoge las que se movieron (deshacerlo no vuelve a la disposición automática). */
  async function guardarYa(vistaId, pos, etiqueta = 'mover cajas', { paso = true } = {}) {
    const vista = almacen.modelo().vistas.get(vistaId); if (!vista) return;
    const en = new Set(vista.elementos || []), actuales = vista.posiciones || {};
    const primera = ![...en].some(id => actuales[id]);
    const vistas = primera || Object.keys(pos).some(id => !actuales[id]) ? colocacion(vistaId).nodos : new Map();
    /* La hora del movimiento es posterior a la de toda posición que se ve: un equipo con el reloj adelantado no deja
       las cajas bloqueadas para los demás (por caja gana el ts más reciente). */
    const visto = Math.max(0, ...Object.keys(pos).map(id => Date.parse(actuales[id]?.ts) || 0));
    const t = new Date(Math.max(Date.now(), visto + 1)).toISOString(), escribir = {}, cambios = [];
    if (primera) for (const [id, c] of vistas) if (en.has(id)) escribir[id] = { x: c.x, y: c.y, ts: t };
    for (const [id, p] of Object.entries(pos)) {
      if (!en.has(id)) continue;
      const antes = xy(actuales[id]) || (primera ? xy(vistas.get(id)) : undefined), despues = { x: p.x, y: p.y };
      escribir[id] = { ...despues, ts: t };
      if (!igualXY(antes, despues)) cambios.push({ clave: clave(vistaId, id), antes, despues });
    }
    if (!Object.keys(escribir).length) return;
    await almacen.moverCajas(vistaId, escribir);
    if (paso) pila.registrar({ etiqueta, cambios });
  }

  return {
    guardar: (...a) => enCola(() => guardarYa(...a)),
    anotar: (etiqueta, cambios) => enCola(() => pila.registrar({ etiqueta, cambios })),
    deshacer: () => enCola(() => pila.deshacer()), rehacer: () => enCola(() => pila.rehacer()),
    estado: pila.estado, vaciar: pila.vaciar,
  };
}

/* Barra de disposición (solo quien edita). acciones: recolocarVista, recolocarSeleccion, alinear(modo), distribuir(eje),
   deshacer, rehacer, rejilla(bool). */
export function pintarBarra(cont, { puede, nSel = 0, rejilla = true, estado = {}, acciones }) {
  if (!cont) return;
  if (!puede) { cont.innerHTML = ''; cont.hidden = true; return; }
  cont.hidden = false;
  const tit = t => ` title="${t}"`;
  const dis = (cond, motivo) => cond ? '' : ` disabled title="${motivo}"`;
  cont.innerHTML = `<button type="button" class="btn sm" id="btn-recolocar"${tit('Vuelve a disponer todas las cajas de la vista')}>Recolocar vista</button>
    <button type="button" class="btn sm" id="btn-recolocar-sel"${nSel >= 2 ? tit('Vuelve a disponer solo las cajas seleccionadas') : dis(false, 'Selecciona al menos 2 cajas (Mayús+clic)')}>Recolocar selección</button>
    <select class="inp sm" id="sel-alinear" aria-label="Alinear"${dis(nSel >= 2, 'Selecciona al menos 2 cajas (Mayús+clic)')}><option value="">Alinear ▾</option><option value="izquierda">Izquierda</option><option value="centro">Centro</option><option value="derecha">Derecha</option><option value="arriba">Arriba</option><option value="medio">Medio</option><option value="abajo">Abajo</option></select>
    <select class="inp sm" id="sel-distribuir" aria-label="Distribuir"${dis(nSel >= 3, 'Selecciona al menos 3 cajas (Mayús+clic)')}><option value="">Distribuir ▾</option><option value="horizontal">Horizontal</option><option value="vertical">Vertical</option></select>
    <label class="f-inline"><input type="checkbox" id="chk-rejilla"${rejilla ? ' checked' : ''}> Rejilla</label>
    <button type="button" class="btn sm" id="btn-deshacer"${estado.deshacer ? ` title="Deshacer: ${estado.deshacer} (Ctrl+Z)"` : ' disabled title="Nada que deshacer"'}>Deshacer</button>
    <button type="button" class="btn sm" id="btn-rehacer"${estado.rehacer ? ` title="Rehacer: ${estado.rehacer} (Ctrl+Y)"` : ' disabled title="Nada que rehacer"'}>Rehacer</button>`;
  const $ = s => cont.querySelector(s);
  $('#btn-recolocar').onclick = acciones.recolocarVista;
  $('#btn-recolocar-sel').onclick = acciones.recolocarSeleccion;
  $('#sel-alinear').onchange = e => { const m = e.target.value; e.target.value = ''; if (m) acciones.alinear(m); };
  $('#sel-distribuir').onchange = e => { const m = e.target.value; e.target.value = ''; if (m) acciones.distribuir(m); };
  $('#chk-rejilla').onchange = e => acciones.rejilla(e.target.checked);
  $('#btn-deshacer').onclick = acciones.deshacer;
  $('#btn-rehacer').onclick = acciones.rehacer;
}
