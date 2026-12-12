// Tema antes de pintar (evita parpadeo): sigue siempre al sistema, como el resto de Vértice, y carga sus tipografías.
(function () {
  var claro = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches;
  document.documentElement.setAttribute('data-theme', claro ? 'light' : 'dark');
  document.documentElement.classList.add('vx');
  var l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap';
  document.head.appendChild(l);
})();
