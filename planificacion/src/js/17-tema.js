        // ----- Tema claro / oscuro: botón ☀/☾; sin elección guardada sigue al sistema
        const THEME_KEY = 'pbs_theme';
        function themeStored() { try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : null; } catch (e) { return null; } }
        function applyTheme(t) {
            document.documentElement.setAttribute('data-theme', t);
            const b = document.getElementById('theme-btn');
            if (b) { b.textContent = t === 'light' ? '☾' : '☀'; b.title = t === 'light' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'; b.setAttribute('aria-label', b.title); }
        }
        function toggleTheme() {
            const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
            try { localStorage.setItem(THEME_KEY, t); } catch (e) { }
            applyTheme(t);
        }
        (function initTheme() {
            applyTheme(themeStored() || document.documentElement.getAttribute('data-theme') || 'dark');
            try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => { if (!themeStored()) applyTheme(e.matches ? 'light' : 'dark'); }); } catch (e) { }
        })();
