/* Subcontratos comprometidos de Costes. Sin dependencias del DOM.
   Planificación gestiona el subcontrato y publica { id, po, nombre, nodo, actividades, proveedor, estado } (sin importes).
   Costes compromete su coste: una provisión de la facturación que llegará, que no tiene por qué ser lo real.
     compromisos = { [idPaquete]: { po, importe, fecha, por, finalizado?: { fecha, por } } }
   La clave es el id del paquete (no cambia); el PO es la traza con las facturas (incurridos con `po`).
   A la fecha de corte: facturado = incurridos con su PO hasta el corte; pendiente = comprometido − facturado (mínimo 0),
   0 si está finalizado; exceso = lo facturado por encima de lo comprometido. Un compromiso posterior al corte no cuenta.
   Solo se finaliza un subcontrato que Planificación tiene como Facturado. Sumas en céntimos enteros. */
import { importeReal } from './reales.js';
import { fechaValida } from './calendario.js';

const cent = e => Math.round(e * 100), euros = c => c / 100;
const error = (code, msg) => Object.assign(new Error(msg), { code });
const ADJUDICADOS = new Set(['Adjudicado', 'En curso', 'Entregado', 'Facturado']);

/* Planificación cambió el código de un nodo (renombres del resumen: [{ de, a }], en orden): el compromiso de su paquete pasa
   al código nuevo, siguiendo la cadena (A → B → C). No pisa un compromiso que ya exista con el código nuevo. */
export function remapearCompromisos(compromisos, renombres = []) {
  const out = { ...(compromisos || {}) };
  for (const { de, a } of renombres || []) if (de && a && out[de] && !out[a]) { out[a] = out[de]; delete out[de]; }
  return out;
}
export function compromisosA(subs, compromisos, reales, tarifas, corte) {
  const comp = compromisos || {}, lista = subs || [];
  const valorados = (reales || []).filter(r => r.po).map(r => ({ ...r, ...importeReal(r, tarifas) })).filter(r => r.importe !== null);
  const deSub = new Map(lista.map(s => [s.id, s]));
  const base = [...lista.map(s => ({ s, c: comp[s.id] || null })),
    ...Object.entries(comp).filter(([id]) => !deSub.has(id)).map(([id, c]) => ({ s: { id, po: c.po, nombre: id, nodo: id, actividades: [], proveedor: '', estado: '' }, c, huerfano: true }))];
  const vigentes = new Set(lista.map(s => s.po).filter(Boolean));
  const filas = base.map(({ s, c, huerfano = false }) => {
    const po = s.po || c?.po || '';
    // Un huérfano cuyo PO tiene ahora otro paquete no se lleva sus facturas: van al paquete vigente
    const facturas = po && !(huerfano && vigentes.has(po)) ? valorados.filter(r => r.po === po && r.fecha <= corte) : [];
    const fc = facturas.reduce((t, r) => t + cent(r.importe), 0);
    const vigente = !!(c && c.fecha <= corte), cc = vigente ? cent(c.importe) : 0;
    const finalizado = !!(c?.finalizado && c.finalizado.fecha <= corte);
    return { id: s.id, po, nombre: s.nombre, nodo: s.nodo, proveedor: s.proveedor, estado: s.estado, huerfano,
      comprometido: euros(cc), facturado: euros(fc), pendiente: euros(vigente && !finalizado ? Math.max(0, cc - fc) : 0), exceso: euros(vigente ? Math.max(0, fc - cc) : 0),
      fecha: c?.fecha || null, finalizado, cerrado: c?.finalizado || null, comprometidoEl: c ? c.importe : null, facturas };
  });
  const suma = k => euros(filas.reduce((t, f) => t + cent(f[k]), 0));
  const conocidos = new Set(filas.map(f => f.po).filter(Boolean));
  const porPo = new Map(lista.filter(s => s.po).map(s => [s.po, s]));
  const hastaCorte = valorados.filter(r => r.fecha <= corte);
  const avisos = {
    sinComprometer: lista.filter(s => s.po && ADJUDICADOS.has(s.estado) && !comp[s.id]),
    poDesconocido: hastaCorte.filter(r => !conocidos.has(r.po)),
    fueraDePaquete: hastaCorte.filter(r => { const s = porPo.get(r.po); return s && s.actividades?.length && !s.actividades.includes(r.actividad); }),
    huerfanos: filas.filter(f => f.huerfano),
    facturadoSinFinalizar: lista.filter(s => s.estado === 'Facturado' && comp[s.id] && !comp[s.id].finalizado),
    finalizadoSinFacturado: lista.filter(s => comp[s.id]?.finalizado && s.estado !== 'Facturado'),
  };
  return { filas, total: { comprometido: suma('comprometido'), facturado: suma('facturado'), pendiente: suma('pendiente'), exceso: suma('exceso') }, avisos };
}

/* Pendiente de cada fila sumado en su nodo y todos sus ancestros: Map<idNodo, euros>. */
export function pendientePorNodo(filas, edt) {
  const m = new Map();
  for (const f of filas || []) {
    const c = cent(f.pendiente); if (!c) continue;
    for (let n = edt.porNodo.get(f.nodo); n; n = n.padre ? edt.porNodo.get(n.padre) : null) m.set(n.id, (m.get(n.id) || 0) + c);
  }
  for (const [k, c] of m) m.set(k, euros(c));
  return m;
}

export function comprometer(compromisos, sub, importe, fecha, ident) {
  if (!sub?.po) throw error('sin-po', 'Este subcontrato no tiene número de pedido en Planificación: no se puede comprometer');
  if (compromisos?.[sub.id]?.finalizado) throw error('finalizado', 'El subcontrato está finalizado: reábrelo para corregir el compromiso');
  const v = Number(importe);
  if (!Number.isFinite(v) || v < 0) throw error('importe', 'Importe no válido');
  if (!fechaValida(fecha)) throw error('fecha', 'Fecha no válida');
  return { ...compromisos, [sub.id]: { po: sub.po, importe: euros(cent(v)), fecha, por: ident.cuenta } };
}
export function finalizar(compromisos, sub, ident, ahora) {
  const c = compromisos?.[sub.id];
  if (!c) throw error('sin-compromiso', 'No hay coste comprometido que finalizar');
  if (sub.estado !== 'Facturado') throw error('no-facturado', 'Solo se finaliza cuando Planificación marca el subcontrato como Facturado');
  return { ...compromisos, [sub.id]: { ...c, finalizado: { fecha: ahora, por: ident.cuenta } } };
}
/* Solo el compromiso de un paquete que ya no está en Planificación (el Administrador lo comprueba en el manejador). */
export function quitarHuerfano(compromisos, subs, id) {
  if ((subs || []).some(s => s.id === id)) throw error('no-huerfano', 'Ese subcontrato sigue en Planificación: se corrige o se finaliza, no se quita');
  const { [id]: _, ...resto } = compromisos || {}; return resto;
}
export function reabrir(compromisos, id) {
  const c = compromisos?.[id]; if (!c) return compromisos;
  const { finalizado, ...resto } = c; return { ...compromisos, [id]: resto };
}
