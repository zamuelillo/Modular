/* =====================================================================
   Vértice · Arquitectura — paleta de elementos: los tipos que admite la vista. Se arrastran al lienzo (arrastrar y
   soltar HTML con el tipo en TIPO_ARRASTRE) o se pulsan (la caja se crea en el centro de lo que se ve).
   ===================================================================== */
import { TIPOS } from './catalogo.js';
import { esc } from './formularios.js';
import { TIPO_ARRASTRE } from './lienzo.js';

/* pintarPaleta(cont, { tipos: [tipo], puede: bool, acciones: { elegir(tipo) } }) */
export function pintarPaleta(cont, { tipos = [], puede = false, acciones }) {
  if (!cont) return;
  if (!puede || !tipos.length) { cont.innerHTML = ''; cont.hidden = true; return; }
  cont.hidden = false;
  cont.innerHTML = '<span class="muted small">Crear:</span>' + tipos.map(t => `<button type="button" class="btn sm paleta-tipo" draggable="true" data-tipo="${esc(t)}"
    title="Arrastra al lienzo para crear un elemento de tipo ${esc(TIPOS[t].nombre)} (${esc(TIPOS[t].nombreNaf)}), o pulsa para crearlo en el centro"><span class="letra">${esc(TIPOS[t].letra)}</span> ${esc(TIPOS[t].nombre)}</button>`).join('');
  cont.querySelectorAll('[data-tipo]').forEach(b => {
    const t = b.dataset.tipo;
    b.addEventListener('dragstart', ev => { ev.dataTransfer.setData(TIPO_ARRASTRE, t); ev.dataTransfer.effectAllowed = 'copy'; });
    b.onclick = () => acciones.elegir(t);
  });
}
