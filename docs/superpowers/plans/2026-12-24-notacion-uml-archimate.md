# Notación del proyecto: UML o ArchiMate — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que cada proyecto tenga una sola notación, UML o ArchiMate, elegida al crearlo, que decida el dibujo, las exportaciones y los avisos.

**Architecture:** la notación es un ajuste del módulo (`ajustes.json`). `uml.js` (sin DOM) hace para UML lo que `archimate.js` para ArchiMate: tipo → estereotipo y relación → símbolo. `dibujo.js` y `plantuml.js` eligen por notación. El motor solo gana una pregunta genérica en «Nuevo proyecto», declarada por el manifiesto.

**Tech Stack:** JavaScript sin framework ni librerías nuevas, `node:test`, Playwright y PlantUML real para comprobar los `.puml`.

**Spec:** `docs/superpowers/specs/2026-12-24-notacion-uml-archimate-design.md`

## Global Constraints

- `js/` = `arquitectura/modulo/js/`; `tests/` = `arquitectura/tests/`. Del motor solo cambian `app/motor/inicio.js`, `app/motor/proyecto.js` y sus pruebas. No se tocan Requisitos ni Configuración. Arquitectura sigue sin activar.
- Valores de `notacion`: `null` (sin elegir), `'uml'`, `'archimate'`. `null` dibuja como hoy.
- Las líneas base cerradas antes conservan su hash.
- Todo texto de la carpeta compartida se pinta con `esc` o `textContent`; en PlantUML, con `etiqueta`.
- Rama `claude/trusting-feynman-7n1m3n`; `CAMBIOS.md` en «Sin publicar»; la versión solo sube al fusionar con `main`.
- Cada prueba nueva se ve fallar antes. Lógica: `node arquitectura/probar.mjs`; navegador: `node arquitectura/probar.mjs tests/e2e/arquitectura.test.mjs tests/e2e/consistencia.test.mjs`; motor: `npm run pruebas` y `npm run e2e`.

## Review Focus

1. Se crea el proyecto y falla el paso de Arquitectura: el proyecto queda creado y sin notación, con aviso → Tareas 1 y 2.
2. Dos equipos guardan ajustes: cambiar el perfil no borra la notación que otro acaba de elegir → Tarea 2.
3. Un círculo de «especializa» que llega de dos equipos: el árbol se dibuja y sale el error → Tarea 3.
4. Línea base cerrada antes de esta fase, o en otra notación que la actual: íntegra y dibujada como se cerró → Tarea 5.
5. Nombre con `»`, comillas o HTML dentro de una caja UML o de un `.puml` → Tareas 4 y 5.

---

### Task 1: Preguntas del módulo en «Nuevo proyecto»

**Files:** Modify `app/motor/inicio.js` (`nuevo`), `app/motor/proyecto.js` (`crearProyecto`), `tests/motor/proyecto.test.mjs`, `tests/motor/manifiestos.test.mjs`, prueba de navegador del motor que crea proyectos.

**Interfaces — Produces:**
- Manifiesto: `opcionesCrear: [{ clave, nombre, ayuda, valores: [[id, texto], …] }]`, opcional.
- `crearProyecto(io, P, ident, { nombre, codigo, nombreUsuario, opciones = {} })`; el gancho `crear(io, P, ident, datos)` recibe `datos.opciones[idModulo][clave]`.

- [ ] Pruebas que fallan: `crear` de un módulo registrado recibe sus opciones; un valor que no está en `valores` o que falta lanza `Error('Elige <nombre> de <módulo>')` antes de escribir nada en la carpeta; sin `opcionesCrear`, los datos de hoy no cambian; si `crear` falla, el proyecto queda creado; `manifiestos` valida la forma.
- [ ] Implementar. En el diálogo, un grupo de botones de radio por pregunta, sin marcar; «Crear proyecto» sin elegir dice qué falta y no cierra.
- [ ] Prueba de navegador con un módulo de prueba. Commit.

### Task 2: La notación en los ajustes

**Files:** Modify `js/ajustes.js`, `js/motor.js`, `modulo.json`, `js/formularios.js` (`formularioAjustes`), `js/app.js`. Test `tests/arquitectura/ajustes.test.mjs`, `tests/e2e/arquitectura.test.mjs`.

**Interfaces — Consumes:** Tarea 1. **Produces:**
- `NOTACIONES = { uml: 'UML', archimate: 'ArchiMate' }`; ajustes con `notacion` y `cambiosNotacion: [{ de, a, por, ts }]` (50 últimos).
- `guardarAjustes(io, P, cambios, { por })`: relee y aplica solo las claves que trae `cambios`. Notación desconocida → `Error('Notación desconocida')`; volver a `null` → `Error('Elige la notación')`.
- `crear(io, P, ident, datos)` guarda `{ notacion: datos.opciones?.arquitectura?.notacion }` si viene.

- [ ] Pruebas que fallan: crear con UML deja `ajustes.json`; sin opción no escribe; fichero antiguo → `notacion: null` sin `ilegible`; notación desconocida en el fichero → `ilegible: true`; guardar solo el perfil conserva la notación de otro equipo; el cambio queda anotado.
- [ ] Implementar. `modulo.json` declara la pregunta. `X.notacion` sale de los ajustes; se quitan `#sel-notacion` y `arq-notacion`. `#notacion` dice la del proyecto o «Falta elegir la notación» (botón a Ajustes para el administrador).
- [ ] Prueba de navegador: un editor no puede elegir; el administrador sí; la otra pestaña cambia de dibujo al releer. Commit.

### Task 3: «Especializa»

**Files:** Modify `js/catalogo.js`, `js/modelo.js`, `js/almacen.js`, `js/validacion.js`, `js/rigor.js`, `js/dibujo.js` (`aristasDisposicion`), `js/archimate.js`, `js/importar.js`. Test `tests/arquitectura/{modelo,validacion,archimate,importar,asignacion}.test.mjs`.

**Interfaces — Produces:**
- `RELACIONES.especializa` (de = el particular, a = el general), en C1, S1 y P1. `TIPOS_ESPECIALIZABLES = ['capacidad','servicio','recurso','software','plataforma','rol']`.
- `cierraCiclo(M, { tipo, de, a })` → boolean, para `especializa`; regla de error `especializa-en-circulo` («Siempre», bloque Modelo).

- [ ] Pruebas que fallan: permitida solo entre iguales de la lista; crear A→B y luego B→A se rechaza, también por Excel y ArchiMate; con el círculo ya guardado, un error por elemento implicado y la vista se dibuja; en el árbol el general es el padre; Specialization ida y vuelta en `.xml`; un recurso asignado no cubre a los que lo especializan.
- [ ] Implementar y commit.

### Task 4: Dibujo UML y aviso de cada notación

**Files:** Create `js/uml.js`, `tests/arquitectura/uml.test.mjs`. Modify `js/dibujo.js`, `js/archimate.js`, `js/validacion.js`, `js/rigor.js`, `js/app.js`, CSS. Test también `tests/e2e/arquitectura.test.mjs`.

**Interfaces — Consumes:** `NOTACIONES`, `especializa`. **Produces:**
- `estereotipo(e)` → texto sin comillas; `relacionUml(r, M)` → `{ clase: 'composicion'|'generalizacion'|'realizacion'|'dependencia'|'asociacion', etiqueta: '', alReves: false }`, con las tablas del diseño; `alReves` solo en «se asigna a» (la punta va en el nodo).
- `sinSimbolo(r, M, notacion)` → `null` o `{ de, a }` con los nombres de los tipos en esa notación.
- `validar(M, { …, notacion })` añade `relacion-sin-simbolo` («Nunca», bloque Modelo).
- `dibujarVista(…, { notacion: null | 'uml' | 'archimate' })`.

- [ ] Pruebas que fallan: todos los tipos del catálogo tienen estereotipo y todas las relaciones, símbolo; plataforma → servicio avisa en ArchiMate y no en UML; rol → actividad, en UML y no en ArchiMate; recurso → actividad y objetivo → capacidad, en las dos; «se asigna a» pinta la punta en el nodo; «se conecta con», en ninguna; sin notación, ningún aviso.
- [ ] Navegador: cada vista de la demo en UML, con rombo, triángulo hueco, dependencia discontinua y etiqueta; nombre con HTML como texto; selección, arrastre y vista de impacto siguen; sin notación, el dibujo de hoy no cambia.
- [ ] Ajustes: al elegir otra notación, la lista de relaciones que pierden su símbolo antes de guardar.
- [ ] Capturas de C1, L3, L4-P4 y P3 en las dos notaciones, miradas una a una. Commit.

### Task 5: Exportaciones y línea base

**Files:** Modify `js/plantuml.js`, `js/paquete.js`, `js/salidas.js`, `js/formularios.js` (`dialogoExportar`), `js/lineas-base.js`, `js/lineas-base-ui.js`, `js/app.js`. Test `tests/arquitectura/{plantuml,plantuml-real,paquete,lineas-base}.test.mjs` y navegador.

**Interfaces — Consumes:** Tarea 4. **Produces:** `cerrar(…, { …, notacion })` guarda `lb.notacion` si la hay, dentro de `contenido(lb)`.

- [ ] Pruebas que fallan: `.puml` UML con `class` o `component` según la vista, `*--`, `--|>`, `..|>`, `..>` y `--`, y todas las vistas de la demo pasan por PlantUML real; un nombre con `>>`, comillas o salto de línea no forma una orden; línea base antigua íntegra; cambiar `lb.notacion` a mano → «ALTERADA»; una línea base en UML se ve y exporta en UML con el proyecto en ArchiMate; el PDF usa la notación.
- [ ] Implementar y commit.

### Task 6: Demo, manual y cierre

**Files:** Modify `js/demo.js`, tutorial en `js/app.js`, `arquitectura/modulo/README.md`, `arquitectura/README.md`, manual del motor sobre manifiestos, `CAMBIOS.md`.

- [ ] La demo elige UML y lleva un ejemplo de «especializa»; adaptar las pruebas que cuentan sus elementos.
- [ ] Manual: tablas de equivalencias, con la norma UAFML 1.2 de la que salen, y `opcionesCrear`.
- [ ] Todas las baterías, incluida Planificación en GitHub; repaso de la rama contra el diseño; subir a la rama e informe final.
