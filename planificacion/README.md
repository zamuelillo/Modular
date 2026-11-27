# Vértice · Planificación

Módulo **Planificación** de Vértice (antes, perfil «PBS y planificación» del repositorio PBS): árbol PBS (portfolio → producto → sistema → subsistema → componente) con tareas e hitos, avance técnico y económico (valor ganado), planificación con recursos (Gantt), contrataciones, subcontratación, informes, validación de datos, asistente, tema claro/oscuro y manual integrado.

El mismo código se publica de dos formas:

- **Dentro de Vértice**: `app/modulos/planificacion/index.html` (tarjeta 3 de la pantalla inicial). Usa el motor: proyecto activo, ficha del proyecto, registro de usuarios con los roles estándar (editan Técnico y Responsable; el responsable de un producto, dato del nodo, edita ese producto), cabecera común (buscador de nodos, tutorial, buzón) y la carpeta del proyecto (`<proyecto>/pbs/pbs.json`, con bloqueo, revisión y fusión por elemento). La PBS del proyecto se crea sola al abrir el módulo. Manifiesto, ganchos y API pública en `app/modulos/planificacion/` (`modulo.json`, `js/motor.js`, `js/publico.js`).
- **Página web independiente** (`dist/pbs-dashboard.html`): un único HTML que funciona en el visor de artefactos de Claude o abierto en un navegador.

## Contenido

| Carpeta / archivo | Contenido |
|---|---|
| `src/` | Código fuente: `index.html` (plantilla), `head/`, `css/`, `html/`, `js/00…22` (módulos) |
| `docs/` | Manual (`manual.md`, también dentro de la app), diseño, arquitectura, estructuras de datos y validación; `generado/` con inventario y catálogo de pruebas |
| `tests/` | Pruebas (`*.test.mjs`, node:test + Playwright) y datos de prueba (`fixtures/`) |
| `tools/` | Construcción, tema, documentación, fixtures y utilidades |
| `baseline/pbs-v60.html` | Línea base histórica (antes de la 1.0) |

## Uso

```
npm ci                          # dependencias (Tailwind 3.4, marked, Playwright)
npx playwright install chromium # la primera vez
npm run build                   # src/ → dist/pbs-dashboard.html (web) y ../app/modulos/planificacion/index.html (Vértice)
npm test                        # construye y ejecuta la batería con el CSS compilado
npm run docs                    # documentación PDF/MD (necesita mmdc: npm i -g @mermaid-js/mermaid-cli)
```

Después de cambiar `src/` o `docs/manual.md`, ejecuta `npm run build` y sube también `app/modulos/planificacion/index.html`: el workflow de pruebas comprueba que coincide con el código fuente.

## Módulos (`src/js`)

00 Núcleo · 01 Estado y datos de ejemplo · 02 CSV y cálculo PBS · 03 Árbol y navegación · 04 Equipo · 05 KPIs y económico · 06 Dashboards y configuración · 07 Productos e hitos · 08 Motor de planificación · 09 Recursos y reparto · 10 Gantt · 11 Contrataciones, headhunter y utilidades · 12 Proveedores y subcontratación · 13 Informes · 14 Almacenamiento · 15 Actividades y generar plan · 16 Edición y ficha de nodo · 17 Tema · 18 Validación de datos · 19 Asistente de datos · 20 Manual integrado · 21 Escritorio (app Electron anterior; inactivo en Vértice) · 22 Vértice (aspecto, carpeta del proyecto, fusión, roles y equipo del registro). `css/vertice.css` aplica el aspecto de Vértice solo dentro de Vértice.

Se concatenan en orden en un único `<script>` y comparten el ámbito global.

## Hoja de ruta de la integración

P0 perfil en Vértice ✓ · P1 importador robusto y modelo único de tarea ✓ · P2 datos en la carpeta del proyecto, roles PBS, equipo desde el registro y aspecto de Vértice ✓ · P3 recursos y planificación · P4 lectura de Requisitos y V&V · P5 publicación de la PBS para Requisitos y V&V · P6 buzón y documentación.
