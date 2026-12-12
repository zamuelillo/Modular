---
title: PBS Dashboard · Documento de diseño
version: 1.0
---

# PBS Dashboard · Documento de diseño

## 1. Propósito y alcance

Herramienta de gestión de ingeniería para carteras de productos organizadas como árbol PBS, con seguimiento de avance técnico y económico, planificación con recursos, contrataciones y subcontratación. Alcance 1.0: funciones de la línea base v60 + tema claro/oscuro, validación de datos, asistente de datos, descripción de nodos y manual integrado. Fuera de alcance: sincronización multiusuario y datos compartidos entre navegadores.

## 2. Arquitectura

- **Aplicación de página única** en un solo archivo HTML (Tailwind CSS compilado + JavaScript sin frameworks), que solo se usa como módulo de Vértice (`app/modulos/planificacion/index.html`).
- **Código fuente** en `src/`, ensamblado por `tools/build.mjs` (paso intermedio en `dist/`) y `tools/build-app.mjs` en `app/modulos/planificacion/index.html`:
  - `src/index.html` (plantilla con directivas `@include`), `src/head/` (configuración de Tailwind y arranque del tema), `src/css/` (tema y estilos), `src/html/body.html` (marcado estático), `src/js/` (módulos), `docs/manual.md` (manual integrado).
  - Los módulos JS se concatenan en orden numérico en un único `<script>` y comparten el ámbito global; las declaraciones `const/let` dependen de ese orden.

| Módulo | Responsabilidad |
|---|---|
| 00 Núcleo | Estado persistente (`DB`, `Store`), constantes y utilidades compartidas |
| 01 Estado y datos de ejemplo | Estado del árbol, equipo y CSV de ejemplo |
| 02 CSV y cálculo PBS | Lectura/validación de CSV, pesos, avance agregado, fechas, exportación |
| 03 Árbol y navegación | Árbol, vistas, modo edición, inicio, familias |
| 04 Equipo | Equipo, responsables, reasignación |
| 05 KPIs y económico | TRL, ratios, económico, listados |
| 06 Dashboards y configuración | Dashboards, recuperación, configuración, alta de nodos |
| 07 Productos e hitos | Productos, burbujas de hitos |
| 08 Motor de planificación | Calendario, `schedule`, cargas, siembra desde tareas, arrastre, colapso |
| 09 Recursos y reparto | Reparto por peso |
| 10 Gantt | Dibujo del Gantt, ruta crítica |
| 11 Contrataciones y utilidades | Contrataciones, headhunter, RRHH, descargas, textos |
| 12 Proveedores y subcontratación | Proveedores, paquetes, ofertas |
| 13 Informes | Fotos de seguimiento y comparativas |
| 14 Almacenamiento | IndexedDB (copia local), copias |
| 15 Actividades y generar plan | Ventana de actividad, CSV de planificación |
| 16 Edición y ficha de nodo | Actualización de campos, tareas, hitos, ficha |
| 17 Tema | Tema claro/oscuro |
| 18 Validación de datos | Comprobaciones, inspector, ventana y contador |
| 19 Asistente | Creación guiada e importación guiada |
| 20 Manual | Manual integrado y ayuda contextual |

## 3. Modelo de datos

- **DB**: `{ current, list: [dashboard], wizard }`.
- **Dashboard**: `id, title, families[], team[{name, role}], csv, lastGood, rejected, nodePlans{nodeId: [actividad]}, seeded{}, calendar{csv}, providers[], subc, hh, snaps[]`.
- **Nodo** (se reconstruye desde el CSV): `id, parentId, type, name, desc, trl, status, progress, tasks[], milestones[], family, owner, team[], start, due, weight, children[]` (y `budget`, `spent` y `rdi`, datos económicos antiguos que se conservan sin usarlos).
- **Tarea**: `text, pr (0/25/50/75/100), w (peso), o (responsable), s, e (fechas)` (y `b`, `ac`: importes antiguos que se conservan sin usarlos).
- **Actividad**: `id, nodeId, name, type (task|ms), start, dur (días hábiles), pred[{id, lag}], res[], alloc{}, pr, w`.
- **Fuente de verdad del árbol**: el CSV del dashboard. Cada edición actualiza los nodos en memoria y regenera el CSV (`persist`).

## 4. Reglas de cálculo

- **Pesos**: si todas las tareas de un nodo tienen inicio y fin, peso ∝ días hábiles; si no, pesos del CSV normalizados a 1.
- **Avance del nodo**: Σ peso × avance de sus tareas, agregado con sus subniveles, que pesan según su `Weight` (vacío = 1); las tareas propias cuentan como un componente de peso 1. No hay parte económica (desde Vértice Modular).
- **Fechas**: cada nodo toma el mínimo y el máximo de las fechas de sus tareas y nodos inferiores, de abajo arriba (`rollDates`). Se bloquean en edición cuando son derivadas.
- **Planificación**: días hábiles (L–V menos festivos del calendario); predecesoras fin→inicio con desfase; holgura y ruta crítica.
- **Siembra del Gantt**: cada tarea genera la actividad `NODO-Tn` una sola vez (registro `seeded`); lo borrado no reaparece salvo en carga manual de CSV, que además actualiza nombre, fechas, avance y peso y quita las actividades de tareas eliminadas.
- **Cargas**: dedicación diaria por persona; sobrecarga > 100 %. Las tareas completadas no cuentan como carga, no generan contratación y no conservan recursos (quien la hizo queda en la tarea como *track record*).
- **Contrataciones**: tareas sin cubrir tras el reparto por peso (mínimo de dedicación); optimización por agrupación sin solapes.

## 5. Almacenamiento y robustez

- **IndexedDB** con espejo en `localStorage`, guardado diferido y copias automáticas periódicas (10 últimas). Archivo `.pbs.json` vinculable (File System Access) y exportación/importación de copias.
- **Carga transaccional**: el CSV se valida antes de aplicarse; si falla, se mantiene lo anterior con el error y su línea.
- **Cuarentena**: datos guardados que no cargan se apartan en `rejected` y se restaura `lastGood`, con aviso.
- **Descargas**: capacidad `downloads` del visor de Claude (con confirmación); enlace normal fuera del visor; texto para copiar como último recurso.

## 6. Tema

Paleta de Tailwind enlazada a variables CSS (`--c-<familia>-<tono>`) generadas por `tools/gen-theme.py`. Oscuro = paleta original; claro = grises propios y acentos espejados; `text-white` pasa a oscuro salvo sobre fondos de acento. El tema se fija en el `<head>` antes de pintar; preferencia del sistema por defecto y elección guardada por navegador.

## 7. Validación de datos y asistente

- `validateData()` revisa el dashboard activo (incluida la planificación); `validateData({GN, team})` revisa datos aún no cargados. Resultado: lista de hallazgos `{sev: error|warn|info, area, msg, ref}`. Solo lectura.
- `lintCsv()` recorre todo el CSV y devuelve **todos** los errores con su línea y avisos no bloqueantes; `parsePbs()` es la autoridad final (ciclos).
- El asistente guarda su borrador en `DB.wizard`, genera un CSV en el formato oficial y lo aplica con la misma carga que la importación normal.

## 8. Manual integrado

`docs/manual.md` es la única fuente: el build lo convierte en HTML por secciones (`{#id}`) y lo incrusta en la app. La ventana *Manual* tiene índice y búsqueda; los botones «?» abren la sección correspondiente. El mismo Markdown genera el PDF.

## 9. Calidad

- Batería de tests (`./run-tests.sh`, Node + Playwright): lógica, extremo a extremo, tema y contraste, validación, asistente, productos y manual. Cada test parte de almacenamiento vacío y falla ante cualquier error de JavaScript.
- Línea base inmutable v60 para detectar regresiones.

## 10. Decisiones

| Fecha | Decisión |
|---|---|
| 2026-11-04 | CSV siempre separado por `;` |
| 2026-11-04 | Tareas como filas `Type = Task` en el CSV |
| 2026-11-18 | Código organizado en módulos con build a HTML único |
| 2026-11-18 | El módulo debug pasa a «Validación de datos» y está en producción |
| 2026-11-18 | Descripción breve en cualquier nodo (recomendada en productos, máx. 400); columna `Description` |
| 2026-11-18 | Ventana de alta de nodo alineada con las columnas del CSV |
| 2026-11-18 | Documentación en PDF + Markdown |
