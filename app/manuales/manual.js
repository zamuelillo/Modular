/* Manuales: imprimir (o guardar como PDF) y descargar el Markdown. En la app de escritorio se guarda con el diálogo del sistema. */
document.getElementById('imprimir').onclick = () => window.print();
const d = document.getElementById('descargar'), T = window.__TAURI__;
if (T && T.dialog && T.core) d.onclick = async e => {
  e.preventDefault();
  try { const txt = await (await fetch(d.getAttribute('href'))).text(); const ruta = await T.dialog.save({ defaultPath: d.getAttribute('download') }); if (ruta) await T.core.invoke('write_text', { path: String(ruta), text: txt }); }
  catch (er) { alert('No se pudo guardar: ' + (er.message || er)); }
};
