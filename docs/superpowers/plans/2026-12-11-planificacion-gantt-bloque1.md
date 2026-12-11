# Planificación · Bloque 1 (Gantt) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Línea de hoy y sombreado en su sitio, nombres por encima de flechas y fondo, no laborables en Semanas y Meses.

**Architecture:** `planHTML` (planificacion/src/js/10-gantt.js) genera la capa de fondo `grid` dentro de un contenedor
con `left:<lw>ch`; `pintarLineas()` ya recoloca el svg midiendo `[data-tn]`. Se recoloca la capa de fondo igual, y la
columna de nombres (`.sticky.left-0.z-10`) sube por encima del svg y del fondo.

**Tech Stack:** JS clásico construido con `planificacion/tools/build.mjs` + `build-app.mjs`; pruebas en
`planificacion/tests/*.test.mjs` (Playwright sobre `tests/.build/app.html`).

**Spec:** docs/superpowers/specs/2026-12-11-planificacion-datos-gantt-design.md (Bloque 1)

## Global Constraints
- Sombreado: Días y Semanas = cada no laborable; Meses = cada no laborable fino + festivos del calendario en ámbar; Trimestres y Ajustar sin sombreado.
- Cambios en CAMBIOS.md «Sin publicar»; manual de Planificación si cambia lo que se ve.

## Review Focus
- Escala Ajustar con ancho de ventana cambiado: la capa de fondo se recoloca en `resize` igual que las flechas.
- Vista de un nodo (scope) y vista global: misma alineación.
- Con línea base activa (lw +6): alineación correcta.

---

### Task 1: Capa de fondo alineada con las barras

**Files:** Modify `planificacion/src/js/10-gantt.js` (grid ~l.94-96, contenedor ~l.194, `pintarLineas`); Test `planificacion/tests/gantt-capas.test.mjs` (nuevo)

- [ ] Prueba `la línea de hoy cae en el día de hoy en cada escala`: para `dias`, `semanas`, `meses`, `ajustar`, x de `[title="Hoy"]` ≈ x de inicio de una barra de actividad con `start` = hoy (|Δ| ≤ 1.5 px), con y sin línea base.
- [ ] Verla fallar (Δ ≈ 30 px).
- [ ] Marcar el contenedor de fondo con `data-fondo` y en `pintarLineas()` colocarlo con `left`/`width` del primer `[data-tn]` (como el svg).
- [ ] Verla pasar; commit.

### Task 2: Nombres por encima de flechas y fondo

**Files:** Modify `planificacion/src/js/10-gantt.js` (columna sticky de filas y cabecera); Test en `gantt-capas.test.mjs`

- [ ] Prueba `con el Gantt desplazado, la columna de nombres tapa flechas y fondo`: con una dependencia cuyo trazo cruza la columna tras `scrollLeft`, `elementFromPoint` en puntos del trazo dentro de la columna no devuelve nada del svg ni del fondo.
- [ ] Verla fallar.
- [ ] Columna de nombres con `z-index` por encima del svg (z 5) y fondo opaco; el svg y el fondo debajo.
- [ ] Verla pasar; commit.

### Task 3: No laborables en Semanas y Meses

**Files:** Modify `planificacion/src/js/10-gantt.js` (condición de `shade`); Test en `gantt-capas.test.mjs`; docs manual Planificación; CAMBIOS.md

- [ ] Prueba `no laborables según la escala`: número de elementos `[data-nolab]` > 0 en dias, semanas, meses; 0 en trimestres y ajustar; en meses un festivo del calendario (`cal.off`) lleva `data-nolab="festivo"`.
- [ ] Verla fallar.
- [ ] `shade` para `ppd >= 2` (no Ajustar): `data-nolab="finde"|"festivo"`, festivos ámbar.
- [ ] Verla pasar; build; suite de Planificación y e2e `planificacion`, `deshacer`; manuales y CAMBIOS; commit y push.
