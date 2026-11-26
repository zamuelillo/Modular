/* Utilidades de interfaz: escape, avisos, diálogos, descargas. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const COLOR_ESTADO = {
  'Pendiente de validar': 'var(--vio)', 'En progreso': 'var(--pend)', 'Propuesto': 'var(--accent)', 'En revisión': 'var(--warn)',
  'Aceptado': 'var(--ok)', 'Aprobado': 'var(--ok)', 'Rechazado': 'var(--fail)', 'Eliminado': 'var(--none)'
};
export const COLOR_VV = { 'No probado': 'var(--none)', 'Preparado': 'var(--pend)', 'Aprobado': 'var(--ok)', 'Fallido': 'var(--fail)', 'Omitido': 'var(--warn)', 'Eliminado': 'var(--none)', 'En curso': 'var(--pend)', 'Sin plan': 'var(--fail)' };
export const chipEstado = (e, extra = '') => `<span class="est" style="--c:${COLOR_ESTADO[e] || 'var(--none)'}">${esc(e)}${extra}</span>`;
export const chipVV = e => `<span class="est" style="--c:${COLOR_VV[e] || 'var(--none)'}">${esc(e)}</span>`;
export const fecha = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
export const fechaCorta = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }); };

export function toast(msg, tipo = '') {
  let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.append(box); }
  const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg; box.append(t); setTimeout(() => t.remove(), tipo === 'err' ? 6000 : 3500);
}
/* Diálogo: devuelve {el, cerrar}. */
export function modal(html, alMontar) {
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`;
  document.body.append(m);
  const cerrar = () => { m.remove(); document.removeEventListener('keydown', k); };
  const k = e => { if (e.key === 'Escape') cerrar(); };
  document.addEventListener('keydown', k);
  m.addEventListener('mousedown', e => { if (e.target === m) cerrar(); });
  m.querySelectorAll('[data-cerrar]').forEach(b => b.onclick = cerrar);
  alMontar && alMontar(m.querySelector('.box'), cerrar);
  const f = m.querySelector('input,textarea,select'); f && f.focus();
  return { el: m.querySelector('.box'), cerrar };
}
export function confirmar(titulo, texto, { boton = 'Confirmar', peligro = false, comentario = false } = {}) {
  return new Promise(res => {
    modal(`<h2>${esc(titulo)}</h2><p>${texto}</p>${comentario ? `<label class="f"><span>Comentario${comentario === 'obligatorio' ? ' (obligatorio)' : ''}</span><textarea class="inp" rows="3" id="cm"></textarea></label>` : ''}
      <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-cerrar>Cancelar</button><button class="btn ${peligro ? 'danger' : 'primary'}" id="ok">${esc(boton)}</button></div>`,
      (box, cerrar) => {
        box.querySelector('[data-cerrar]').addEventListener('click', () => res(null));
        box.querySelector('#ok').onclick = () => { const c = box.querySelector('#cm')?.value ?? ''; if (comentario === 'obligatorio' && !c.trim()) { toast('Escribe un comentario', 'err'); return; } cerrar(); res({ comentario: c }); };
      });
  });
}
export async function descargar(io, nombre, texto, tipo = 'text/plain') {
  if (io.tipo === 'escritorio' && window.__TAURI__?.dialog?.save) {
    const ruta = await window.__TAURI__.dialog.save({ defaultPath: nombre }); if (!ruta) return;
    await io.escribir(ruta, texto); toast('Guardado en ' + ruta); return;
  }
  const url = URL.createObjectURL(new Blob([texto], { type: tipo })); const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export async function copiar(texto) { try { await navigator.clipboard.writeText(texto); toast('Copiado al portapapeles'); } catch { toast('No se pudo copiar', 'err'); } }
export const opciones = (lista, sel, vacio) => (vacio != null ? `<option value="">${esc(vacio)}</option>` : '') + lista.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
