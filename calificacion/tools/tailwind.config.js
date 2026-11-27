// Clases que usa el módulo Calificación (la página y sus scripts, en app/modulos/calificacion).
// Paleta y tipografía de Vértice: los colores de Tailwind apuntan a las variables de la página (claro u oscuro según el sistema).
const mezcla = (v, p) => `color-mix(in srgb, var(${v}) ${p}%, var(--surface))`;
const escala = (claro, medio, fuerte) => ({ 50: claro, 100: claro, 200: medio, 300: medio, 400: fuerte, 500: fuerte, 600: fuerte, 700: fuerte, 800: fuerte, 900: fuerte });
module.exports = {
  content: ['../app/modulos/calificacion/index.html', '../app/modulos/calificacion/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        slate: { 50: 'var(--surface2)', 100: 'var(--bg)', 200: 'var(--line)', 300: 'var(--line)', 400: 'var(--muted)', 500: 'var(--muted)', 600: 'var(--muted)', 700: 'var(--ink)', 800: 'var(--ink)', 900: 'var(--ink)' },
        indigo: escala('var(--accent2)', mezcla('--accent', 35), 'var(--accent)'),
        emerald: escala(mezcla('--ok', 12), mezcla('--ok', 35), 'var(--ok)'),
        amber: escala(mezcla('--warn', 12), mezcla('--warn', 35), 'var(--warn)'),
        red: escala(mezcla('--fail', 12), mezcla('--fail', 35), 'var(--fail)'),
      },
    },
  },
};
