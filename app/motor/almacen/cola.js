/* =====================================================================
   Cola de escritura del motor colección (2.0.16)
   ---------------------------------------------------------------------
   Lo que hasta la 2.0.15 era la cola propia de V&V (SYNC.q / SYNC.sent / drain): los cambios de cada elemento
   (ruta lógica) esperan aquí y se escriben de uno en uno, en orden. Si llega un valor más nuevo de la misma ruta
   mientras se escribe, se escribe después (no se pierde). Si una escritura falla (carpeta sin conexión), la operación
   se conserva y la pasada termina: se reintenta en el siguiente vaciar() (el sondeo común lo llama en cada lectura).

   crearCola({ escribir(ruta, op), alEscribir?({ op, ruta, ok, error? }), alCambiar?() }) →
     { poner(ruta, datos, j?), borrar(ruta), pendiente(ruta), quitar(ruta), rutas(), tamano, ocupada, error,
       enviados (ruta → j de lo último guardado; el objeto no se reasigna nunca), ultimoOk, vaciar() }
   op: { datos, j } (j: JSON estable de datos, o la marca que ponga el módulo) · { borrar: true }
   ===================================================================== */
import { estable } from './coleccion.js';

export function crearCola({ escribir, alEscribir = () => {}, alCambiar = () => {} }) {
  const q = new Map(), enviados = {};
  let pasada = null;
  const avisar = () => { try { alCambiar(); } catch (e) { console.error(e); } };
  const cola = {
    enviados, error: '', ultimoOk: null,
    get tamano() { return q.size; },
    get ocupada() { return !!pasada; },
    poner(ruta, datos, j = estable(datos)) { q.set(ruta, { datos, j }); },
    borrar(ruta) { q.set(ruta, { borrar: true }); },
    pendiente: ruta => q.get(ruta),
    quitar(ruta) { q.delete(ruta); },
    rutas: () => [...q.keys()],
    vaciar() {
      if (pasada) return pasada;
      if (!q.size) return Promise.resolve();   // nada que escribir: ni pasada ni avisos
      let fin; const esta = new Promise(r => { fin = r; });
      pasada = esta;   // ocupada desde ya, aunque la cola esté vacía y la pasada acabe enseguida
      (async () => {
        avisar();
        try {
          while (q.size) {
            const [ruta, op] = q.entries().next().value, tipo = op.borrar ? 'borrar' : 'guardar';
            try { await escribir(ruta, op.borrar ? { borrar: true } : { datos: JSON.parse(JSON.stringify(op.datos)), j: op.j }); }
            catch (e) {
              cola.error = String(e?.message || e);
              try { alEscribir({ op: tipo, ruta, ok: false, error: cola.error }); } catch (x) { console.error(x); }
              return;
            }
            if (q.get(ruta) === op) q.delete(ruta);
            if (op.borrar) delete enviados[ruta]; else enviados[ruta] = op.j;
            cola.error = ''; cola.ultimoOk = new Date().toISOString();
            try { alEscribir({ op: tipo, ruta, ok: true }); } catch (x) { console.error(x); }
            avisar();
          }
        } finally { pasada = null; avisar(); fin(); }
      })();
      return esta;
    },
  };
  return cola;
}
