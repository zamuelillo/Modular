# Árbitro SWaP · código fuente

- `src/index.html`: plantilla (marcado y estilos mínimos).
- `src/js/NN-*.js`: módulos; se concatenan en orden en un único `<script>`.
- `src/tailwind.css` + `tailwind.config.cjs`: Tailwind v3 compilado con las clases usadas en `src/`.
- `build.mjs`: genera `dist/swap.html` (un solo archivo, sin dependencias externas) y ejecuta las pruebas.
- `test/run.mjs`: utilidades y pruebas generales; carga los archivos de área (`practica`, `volumen`, `asistente-cde`, `registro`, `fichas`, `informes`, `motor`). Pruebas de extremo a extremo con jsdom sobre `dist/swap.html`.

Documentación: Documento de diseño, Especificación de formatos, Documento de arquitectura, Manual de usuario y Guía de mantenimiento y notas de versión (versión 1.0).

Uso: `npm i` y después `node build.mjs` (o `node build.mjs --sin-pruebas`).
