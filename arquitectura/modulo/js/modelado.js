/* =====================================================================
   Vértice · Arquitectura — modelado desde el lienzo: relaciones dibujadas entre cajas, elementos soltados desde la
   paleta y altas que entran en la pila de deshacer del lienzo.
   ===================================================================== */
import { TIPOS, VISTAS } from './catalogo.js';
import { relacionesPosibles } from './modelo.js';
import { elegirRelacion, formularioRelacion, formularioElemento } from './formularios.js';
import { ajustarARejilla } from './edicion.js';

const MEDIA = { w: 90, h: 32 };   // media caja (180 × 64): el elemento soltado queda centrado en el punto

/* crearModelado({ modelo(), vistaActual(), puedeEditar(), exige(ok), toast(msg, err), intentar(f, ok), almacen(), disp(),
     cambiarElementosVista(f), cajasVista() → Map, rejilla() → bool })
   → { enlazar(deId, aId), relacionPanel(e), soltarTipo(tipo, punto|null), nuevoElemento() } */
export function crearModelado(ctx) {
  const { modelo, vistaActual, puedeEditar, exige, toast, intentar, almacen, disp, cambiarElementosVista, cajasVista, rejilla } = ctx;
  const anotarRelacion = r => r && disp().anotar('crear relación', [{ clave: 'rel:' + r.id, doc: 'relacion', antes: undefined, despues: r }]);
  const crearRelacion = async d => { const r = await intentar(() => almacen().crearRelacion(d), 'Relación creada'); await anotarRelacion(r); return r; };

  /* Se unió la caja deId con la aId: se crea la única relación posible, se elige entre varias o se explica por qué no hay. */
  async function enlazar(deId, aId) {
    if (!exige(puedeEditar())) return;
    const v = vistaActual(), def = v && VISTAS[v.codigoNaf], M = modelo();
    if (!def) return;
    const ops = relacionesPosibles(M, v.codigoNaf, deId, aId);
    if (!ops.length) {
      const ya = [...M.relaciones.values()].some(r => def.relaciones.includes(r.tipo) && ((r.de === deId && r.a === aId) || (r.de === aId && r.a === deId)));
      const t = id => TIPOS[M.elementos.get(id)?.tipo]?.nombre || id;
      return toast(ya ? 'Ya existe esa relación' : `No hay ninguna relación válida en esta vista entre ${t(deId)} y ${t(aId)}`, true);
    }
    const op = ops.length === 1 ? ops[0] : await elegirRelacion(ops, M);
    if (op) await crearRelacion({ tipo: op.tipo, de: op.de, a: op.a });
  }

  /* Relación desde el formulario del panel: también se puede deshacer. */
  async function relacionPanel(e) {
    if (!exige(puedeEditar())) return;
    const d = await formularioRelacion({ de: e, M: modelo() });
    if (d) await crearRelacion(d);
  }

  /* Alta de un elemento del tipo dado en la vista abierta. Con punto (soltado o centro de lo visible) su caja queda
     centrada ahí; si la vista no tenía posiciones guardadas, antes se fijan las demás donde se ven. Todo es un paso de deshacer. */
  async function soltarTipo(tipo, punto) {
    if (!exige(puedeEditar())) return;
    const v = vistaActual(), def = v && VISTAS[v.codigoNaf];
    if (!def) return;
    if (!def.tipos.includes(tipo)) return toast(`Esta vista no admite elementos de tipo ${TIPOS[tipo]?.nombre || tipo}`, true);
    const d = await formularioElemento(null, { tiposPermitidos: [tipo], M: modelo() }); if (!d) return;
    const vistaId = v.id, a = n => rejilla() ? ajustarARejilla(n) : Math.round(n);
    const esquina = punto ? { x: a(punto.x - MEDIA.w), y: a(punto.y - MEDIA.h) } : null;
    await intentar(async () => {
      const actual = modelo().vistas.get(vistaId);
      if (esquina && actual && !(actual.elementos || []).some(id => actual.posiciones?.[id])) {
        const fijas = Object.fromEntries([...cajasVista()].map(([id, c]) => [id, { x: c.x, y: c.y }]));
        if (Object.keys(fijas).length) await disp().guardar(vistaId, fijas, 'crear elemento', { paso: false });
      }
      const e = await almacen().crearElemento(d);
      await cambiarElementosVista(l => [...l, e.id]);
      if (esquina) await disp().guardar(vistaId, { [e.id]: esquina }, 'crear elemento', { paso: false });
      await disp().anotar('crear elemento', [{ clave: 'elem:' + e.id, doc: 'elemento', vista: vistaId, pos: esquina, antes: undefined, despues: e }]);
    }, 'Elemento creado');
  }
  /* Botón «Añadir elemento nuevo»: elegir el tipo en el formulario; sin posición (se coloca solo). */
  async function nuevoElemento() {
    if (!exige(puedeEditar())) return;
    const v = vistaActual(), def = v && VISTAS[v.codigoNaf]; if (!def) return;
    const d = await formularioElemento(null, { tiposPermitidos: def.tipos, M: modelo() }); if (!d) return;
    const vistaId = v.id;
    await intentar(async () => {
      const e = await almacen().crearElemento(d);
      await cambiarElementosVista(l => [...l, e.id]);
      await disp().anotar('crear elemento', [{ clave: 'elem:' + e.id, doc: 'elemento', vista: vistaId, pos: null, antes: undefined, despues: e }]);
    }, 'Elemento creado');
  }

  return { enlazar, relacionPanel, soltarTipo, nuevoElemento };
}
