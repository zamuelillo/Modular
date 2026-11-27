// Tema antes de pintar (evita parpadeo): elección guardada o, si no hay, la preferencia del sistema.
// Dentro de Vértice (window.PBS_VERTICE) se sigue siempre al sistema, como el resto de Vértice, y se cargan sus tipografías.
(function () {
  var vx = !!window.PBS_VERTICE, t = null;
  if (!vx) { try { t = localStorage.getItem('pbs_theme'); } catch (e) { } }
  if (t !== 'light' && t !== 'dark') t = (window.matchMedia && matchMedia('(prefers-color-scheme: ' + (vx ? 'dark' : 'light') + ')').matches) ? (vx ? 'dark' : 'light') : (vx ? 'light' : 'dark');
  document.documentElement.setAttribute('data-theme', t);
  if (vx) {
    document.documentElement.classList.add('vx');
    var l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap';
    document.head.appendChild(l);
    if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) { document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light'); });
  }
})();
