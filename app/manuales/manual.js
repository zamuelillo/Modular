/* Manuales: imprimir (o guardar como PDF) y descargar el Markdown. En la app de escritorio se guarda con el diálogo del sistema. */
/* En el escritorio, diálogo nativo: la vista web de macOS ignora window.print(). */
document.getElementById('imprimir').onclick = () => window.__TAURI__?.core ? window.__TAURI__.core.invoke('imprimir') : window.print();
const d = document.getElementById('descargar'), T = window.__TAURI__;
if (T && T.core) d.onclick = async e => {
  e.preventDefault();
  try { const txt = await (await fetch(d.getAttribute('href'))).text(); const ruta = await T.core.invoke('elegir_guardar', { nombre: d.getAttribute('download'), titulo: 'Guardar' }); if (ruta) await T.core.invoke('write_text', { path: String(ruta), text: txt }); }
  catch (er) { alert('No se pudo guardar: ' + (er.message || er)); }
};
