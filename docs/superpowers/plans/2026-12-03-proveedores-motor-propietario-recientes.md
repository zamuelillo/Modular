# Proveedores en el motor, ajustes, propietario y recientes · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lista de proveedores y socios del proyecto en el motor (con migración desde Planificación), botones de ajustes del motor en la pantalla inicial, propietario externo en los requisitos y recientes en un desplegable.

**Architecture:** API sin DOM en `app/motor/proveedores.js` sobre `<proyecto>/proveedores.json` con el patrón de la ficha (`conBloqueo` + `io.publicar` con revisión). Registro de ajustes en `app/motor/ajustes.js` que pinta la pantalla inicial (`app/motor/inicio.js`). Planificación (fuente en `planificacion/src/js`, compilada con `npm run build` a `app/modulos/planificacion/index.html`) lee la lista del motor en modo Vértice. Requisitos guarda `propietario` como campo no de contenido.

**Tech Stack:** JS ES modules, `node:test`, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-proveedores-motor-propietario-recientes-design.md`

## Global Constraints

- Sin dependencias nuevas; CSP del motor (sin manejadores en línea en el motor ni en Requisitos).
- Proveedor: `{ id, nombre, tipo: 'proveedor'|'socio', area, contacto, activo }`; nombre único sin distinguir mayúsculas; quitar = `activo: false`.
- Fichero `<proyecto>/proveedores.json` `{ formato: 'vertice-proveedores', revision, lista, actualizado, por }`.
- Editan: superusuario o administrador de cualquier módulo (`MOD.idRol(m.id, 'admin')` en `PR.rolesEn`). Sin registro todavía: cualquiera (como la ficha al crear).
- CSV `Nombre;Tipo;Área;Contacto`; acepta `Name;Area;Contact` (tipo proveedor).
- Requisito: `propietario: { id, nombre } | null`; no es contenido (no cambia `rev` ni `estado`); permitido en requisitos de DOORS.
- Recientes: hasta 10, `{ carpeta, nombre, codigo }`.
- Cada entrega sube la versión con `node herramientas/subir-version.mjs` y anota CAMBIOS: 2.0.3 (tareas 1-3), 2.0.4 (tarea 4), 2.0.5 (tarea 5).

## Review Focus

1. Proyecto antiguo sin `proveedores.json` y Planificación con proveedores → se migran una vez; abrir de nuevo no duplica.
2. Usuario sin derecho de edición abre Planificación con proveedores propios → no falla; se usa la lista de la PBS hasta que alguien con derecho la migre.
3. Renombrar un proveedor en el motor → los requisitos muestran el nombre nuevo (resuelto por `id`).
4. Reciente cuya carpeta ya no existe → atenuado, se puede quitar, no rompe la pantalla.
5. Dos administradores guardando la lista a la vez → el segundo recibe aviso de conflicto (bloqueo), no pisa.

---

### Task 1: API de proveedores del motor

**Files:** Create `app/motor/proveedores.js`; Test `tests/motor/proveedores.test.mjs`.

**Interfaces (Produces):**
- `FORMATO_PROVEEDORES = 'vertice-proveedores'`, `TIPOS_PROVEEDOR = { proveedor: 'Proveedor', socio: 'Socio' }`.
- `leerProveedores(io, P) -> { revision, lista }` (`{revision:0, lista:[]}` si no hay fichero).
- `puedeEditarProveedores(R, cuenta) -> boolean`.
- `guardarProveedores(io, P, ident, lista, { revisionBase }) -> doc` — valida (nombre obligatorio, únicos, tipo válido), asigna `id` (`pv-` + aleatorio) a los que no tienen, rechaza sin permiso (`'La lista de proveedores la editan el superusuario y los administradores'`) y si `revisionBase` no coincide con la guardada (`'Otro usuario cambió la lista de proveedores; vuelve a abrirla'`). Usa `conBloqueo(io, P, 'proveedores', ident, …)` e `io.publicar(P, 'proveedores.json', 'proveedores', token, revisionBase, texto, 20)` como `cambiarFicha`.
- `fusionarProveedores(lista, entrantes, { modo: 'añadir'|'sustituir' }) -> lista` — empareja por nombre sin mayúsculas; `añadir` actualiza área/contacto/tipo no vacíos y añade los nuevos; `sustituir` marca `activo:false` los que no vienen.
- `proveedoresACsv(lista) -> string` (BOM, `;`, cabecera `Nombre;Tipo;Área;Contacto`, solo activos).
- `leerCsvProveedores(texto) -> [{ nombre, tipo, area, contacto }]` (cabecera nueva o antigua; sin cabecera = formato antiguo; tipo «socio»/«partner» → socio, resto proveedor).
- `resolverProveedor(lista, id) -> proveedor|null`.

- [ ] **Step 1:** pruebas: guardar dos (uno socio) → `revision 1`, ids `pv-…`; renombrar conserva id; duplicado «ACME»/«acme» → rechazo; usuario sin admin (luis del demo) → rechazo; `revisionBase` antigua → rechazo; `fusionarProveedores` añadir/sustituir (baja lógica); CSV nuevo y `Name;Area;Contact` antiguo; ida y vuelta CSV.
- [ ] **Step 2:** `node --test tests/motor/proveedores.test.mjs` → FAIL.
- [ ] **Step 3:** implementar. **Step 4:** PASS + `npm run pruebas` PASS.
- [ ] **Step 5:** commit «Motor: lista de proveedores y socios del proyecto».

### Task 2: Botones de ajustes del motor en la pantalla inicial

**Files:** Create `app/motor/ajustes.js`, `app/motor/v-proveedores.js`; Modify `app/motor/inicio.js` (`pintarUsuarios` → registro), `app/inicio.html` (contenedor `#ajustes` en lugar del `<details id="usu">`, estilos `.ajb`, `.lateral`); Test `tests/e2e/ajustes-motor.test.mjs`; actualizar las e2e que abren `#usu` (buscar `#usu` en `tests/e2e`).

**Interfaces:**
- `ajustes.js`: `AJUSTES = [{ id: 'usuarios', icono: '👥', nombre: 'Usuarios y roles', contar: ctx => n, montar: (el, ctx) => … }, { id: 'proveedores', icono: '🏢', nombre: 'Proveedores y socios', … }]`; `pintarAjustes(contenedor, ctx)` pinta `button.ajb[data-ajuste=id]` con `nombre · n`; `abrirAjuste(id, ctx)` abre un panel lateral `div.lateral[role=dialog]` con título, botón `✕` (`.lateral-cerrar`) y Escape, y llama a `montar`. `ctx = { io, P, R, ident, alCambiar }`.
- `v-proveedores.js`: `montarProveedores(el, ctx)` — tabla (nombre, tipo, área, contacto, ✕ quitar), fila de alta (`#pv-nombre`, `#pv-tipo`, `#pv-area`, `#pv-contacto`, `#pv-add`), `#pv-exp` (CSV), `#pv-imp` (fichero CSV con elección añadir/sustituir), en solo lectura sin permiso; guarda con `guardarProveedores` y `revisionBase` leída al montar.
- Sin proyecto abierto no se pinta la fila.
- [ ] **Step 1:** e2e: pantalla inicial con demo → existen `button.ajb[data-ajuste=usuarios]` y `[data-ajuste=proveedores]`; abrir proveedores, añadir «Acme» socio → el botón muestra `· 1`; recargar → persiste; abrir usuarios → se ve la lista compacta de usuarios; `erroresReales` vacío.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npm run e2e` PASS.
- [ ] **Step 5:** commit «Pantalla inicial: botones de ajustes del motor y panel de proveedores».

### Task 3: Planificación usa la lista del motor (y versión 2.0.3)

**Files:** Modify `planificacion/src/js/12-proveedores-y-subcontratacion.js` (`provs()`), `planificacion/src/js/22-vertice.js` (carga y migración), `planificacion/src/html/*` de la pestaña PROVEEDORES si hace falta el aviso; compilar con `cd planificacion && npm run build`; Test `tests/e2e/planificacion.test.mjs` (caso nuevo). Docs: CAMBIOS, `docs/manuales/planificacion.md`, `docs/manual-usuario.md`, `python3 herramientas/manuales.py`.

**Interfaces:**
- En modo Vértice: `VX.provs = [{ name, area, contact, tipo, id }]` (activos del motor), recargado en cada `vxSync`; `provs()` devuelve `VX.provs` si `VX.on && VX.provs`, si no `cur().providers` (web independiente sin cambios).
- Migración en `vxBoot` tras leer el registro: si `cur().providers` tiene entradas que no están en el motor (por nombre) y `puedeEditarProveedores` → `guardarProveedores(fusionarProveedores(lista, …, {modo:'añadir'}))`, toast «Proveedores pasados a la lista del proyecto»; sin permiso, no hace nada.
- Pestaña PROVEEDORES en Vértice: aviso «La lista de proveedores y socios es del proyecto: se gestiona en la pantalla inicial (Ajustes › Proveedores y socios)» con enlace a `../../inicio.html?elegir&ajuste=proveedores`; `inicio.js` abre ese ajuste si llega `ajuste` en la URL.
- [ ] **Step 1:** e2e: PBS demo con `providers` propios → al abrir Planificación, `leerProveedores` los tiene (sin duplicar al reabrir); Subcontratación ofrece los del motor.
- [ ] **Step 2:** FAIL. **Step 3:** implementar y `npm run build`. **Step 4:** `npm run e2e` y `cd planificacion && npm test` PASS.
- [ ] **Step 5:** docs, `node herramientas/subir-version.mjs` (2.0.3), `npm run pruebas`; commit «Versión 2.0.3: proveedores y socios en el motor» y push.

### Task 4: Propietario externo del requisito (versión 2.0.4)

**Files:** Modify `app/modulos/requisitos/js/v-requisitos.js` (`CAMPOS_EDIT` + casilla y selector en la tarjeta Datos, junto a Notas; etiqueta en el árbol; filtro `#fp`; búsqueda), `app/modulos/requisitos/js/app.js` (`C.filtros.propietario`, cargar `C.proveedores` con `leerProveedores` al iniciar y en el sondeo), `app/modulos/requisitos/js/modelo.js` (nada si `guardar` ya acepta campos no de contenido; comprobarlo con la prueba); Tests `tests/requisitos/propietario.test.mjs`, e2e en `tests/e2e/requisitos-doors.test.mjs` o nuevo `requisitos-propietario.test.mjs`. Docs: CAMBIOS, manual de Requisitos.

**Interfaces:** `propietario: { id, nombre } | null`. Ficha: `input#prop-on` (casilla «Propietario externo»), `select#prop-sel` con `optgroup` Proveedores / Socios (activos). Nombre mostrado: `resolverProveedor(C.proveedores, id)?.nombre || propietario.nombre + ' (ya no está en la lista)'`. Árbol: `<span class="prop">🏢 nombre</span>`. Filtro `#fp`: `''` todos, `'-'` sin propietario, `<id>`.
- [ ] **Step 1:** pruebas de modelo: guardar `propietario` en un requisito Aprobado → `rev` y `estado` iguales; en uno de DOORS → aceptado. e2e: marcar propietario en la ficha, guardar, ver `🏢 Acme` en el árbol y filtrar por él.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npm run pruebas` y `npm run e2e` PASS.
- [ ] **Step 5:** docs, versión 2.0.4, commit «Versión 2.0.4: propietario externo del requisito» y push.

### Task 5: Recientes en desplegable (versión 2.0.5)

**Files:** Modify `app/motor/proyecto.js` (`recientes`, `recordar` ~línea 71-78, nuevo `quitarReciente`), `app/motor/inicio.js` (`pintarProyecto`), `app/inicio.html` (estilos `.recs`); Tests `tests/motor/recientes.test.mjs`, e2e en `tests/e2e/modulos.test.mjs` o nuevo.

**Interfaces:** `recientes(io) -> [{ carpeta, nombre, codigo }]` (convierte las entradas antiguas de texto a `{ carpeta }`); `recordar(io, P, { nombre, codigo })` guarda hasta 10, el actual primero; `quitarReciente(io, carpeta)`. UI: `button#p-rec` «Recientes ▾» que abre `div.recs` con `button[data-rec]` (nombre y código; debajo `.ruta` con los dos últimos tramos; `title` = ruta completa) y `button[data-quitar]` ✕; las carpetas sin proyecto (`infoProyecto(...).almacen === false`) llevan la clase `.falta`.
- [ ] **Step 1:** pruebas: 12 recordados → 10, el último primero; entradas antiguas en texto se leen; `quitarReciente`; nombre y código guardados. e2e: abrir dos proyectos demo, desplegar recientes, quitar uno.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npm run pruebas` y `npm run e2e` PASS.
- [ ] **Step 5:** docs, versión 2.0.5, commit «Versión 2.0.5: proyectos recientes en un desplegable» y push.
