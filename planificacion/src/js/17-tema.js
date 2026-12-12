        // ----- Tema claro / oscuro: sigue al sistema, como el resto de Vértice
        function applyTheme(t) { document.documentElement.setAttribute('data-theme', t); }
        (function initTheme() {
            applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
            try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => applyTheme(e.matches ? 'light' : 'dark')); } catch (e) { }
        })();
