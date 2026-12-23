# Perfiles de rigor y «¿Listo?» — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que el perfil del proyecto decida qué impide aprobar una vista o cerrar una línea base, con excepciones justificadas y una pantalla que diga qué falta.

**Architecture:** `rigor.js` (sin DOM) clasifica los avisos que ya da `validar` y calcula qué toca cada uno; `excepciones.js` guarda las exenciones en una séptima colección. `app.js` pregunta a `rigor.js` en las tres puertas (revisión, aprobación y cierre). La pantalla, el PDF y la línea base pintan el mismo informe.

**Tech Stack:** JavaScript sin framework ni librerías nuevas, `node:test` y Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-perfiles-de-rigor-design.md`

## Global Constraints

- Todo en `arquitectura/` (rutas `js/` = `arquitectura/modulo/js/`; `tests/` = `arquitectura/tests/`). No se tocan el motor, Requisitos ni Configuración. Arquitectura sigue sin activar.
- Perfil por defecto: Exploración. Los errores del modelo bloquean en los tres y no se eximen.
- Lo no leído nunca se toma por bueno.
- Todo texto de la carpeta compartida se pinta con `esc`.
- Las líneas base cerradas antes conservan su hash.
- Rama `claude/trusting-feynman-7n1m3n`; `CAMBIOS.md` en «Sin publicar»; la versión solo sube al fusionar con `main`.
- Pruebas: `node arquitectura/probar.mjs` (lógica) y `node arquitectura/probar.mjs tests/e2e/arquitectura.test.mjs tests/e2e/consistencia.test.mjs` (navegador). Cada prueba nueva se ve fallar antes.

## Review Focus

1. El fichero de ajustes está dañado o la carpeta cae: no se aprueba por «volver» a Exploración → Tareas 1 y 5.
2. Otro sube el perfil o edita el modelo mientras tengo la pantalla abierta: al aprobar cuenta lo de ahora → Tarea 5.
3. La excepción se dio con un texto y el problema ha empeorado: vuelve a bloquear → Tarea 2.
4. Un aviso de algo que ya no está en el modelo, o de un ASR sin elementos: no se pierde, cuenta para la línea base → Tarea 3.
5. Una regla nueva se añade al validador y nadie la clasifica: la prueba falla → Tarea 3.

---

### Task 1: El perfil en los ajustes

**Files:** Modify `js/ajustes.js`, `js/formularios.js` (`formularioAjustes`), `js/app.js` (`releerAjustes`, `editarAjustes`, carga). Test `tests/arquitectura/ajustes.test.mjs`.

**Interfaces — Produces:**
- `PERFILES = ['Exploración', 'Estándar', 'Estricto']`.
- `AJUSTES_DEFECTO = { exigirRequisitoEnServicios: false, perfil: 'Exploración', cambiosPerfil: [] }`; `cambiosPerfil: [{ de, a, por, ts }]`, los 50 últimos.
- `leerAjustes(io, P)` → ajustes; si el fichero existe y no se puede leer, está dañado o trae un perfil desconocido, los valores por defecto más `ilegible: true`. Sin fichero no hay `ilegible`.
- `guardarAjustes(io, P, ajustes, { por })` relee antes de escribir y añade a `cambiosPerfil` solo si el perfil cambia. Un perfil desconocido lanza `Error('Perfil desconocido')`.

- [ ] Pruebas que fallan: sin fichero, defecto sin `ilegible`; JSON dañado, carpeta caída y `perfil:'Máximo'` → `ilegible: true`; guardar Estándar anota `{ de:'Exploración', a:'Estándar', por, ts }`; guardar otra vez sin cambiar el perfil no anota; un fichero antiguo sin perfil → Exploración. Adaptar las cuatro pruebas existentes a las claves nuevas.
- [ ] Implementar. En `app.js`, si la relectura viene `ilegible` se conservan los ajustes anteriores y se marca `X.ajustes.ilegible`.
- [ ] Selector «Perfil de rigor» en `formularioAjustes`, con una línea por perfil. Con ajustes ilegibles, guardar los reemplaza después de avisar.
- [ ] `node arquitectura/probar.mjs tests/arquitectura/ajustes.test.mjs` sin fallos. Commit.

### Task 2: Excepciones

**Files:** Create `js/excepciones.js`, `tests/arquitectura/excepciones.test.mjs`. Modify `js/almacen.js` (colección `excepciones`, `guardarExcepcion`, «aplicar mi versión»), `js/presupuestos.js` (`aceptarRiesgo`), `tests/arquitectura/{almacen,presupuestos}.test.mjs`.

**Interfaces — Produces:**
- `idExcepcion(regla, elemento) → 'EXC.' + regla + '.' + elemento`.
- `eximir(previo, avisos, { motivo, fecha, cuenta, visto, hoy }) → doc`; `avisos` son todos los de esa regla y elemento; `visto` es `firma(avisos)` de lo que había en pantalla. Doc: `{ id, regla, elemento, textos, motivo, fecha, por, ts, estado: 'Vigente' | 'Retirada', historial }`.
- `retirar(doc, cuenta) → doc`; `firma(avisos) → string` (textos ordenados).
- `estadoExcepcion(doc, avisos, hoy) → 'Vigente' | 'Vencida' | 'Cambiada' | 'Retirada'`.
- `M.excepciones: Map`; en un modelo sin ella (línea base) se toma por vacía. `almacen.guardarExcepcion(doc, op)`.

- [ ] Pruebas que fallan: sin motivo, fecha pasada o `visto` distinto → error; vale el mismo día de la fecha y vence al siguiente; un texto nuevo entre los avisos → `Cambiada`; que desaparezca uno de los textos → sigue `Vigente`; retirar y volver a dar conserva el historial; dos equipos eximen lo mismo a la vez → conflicto, no se pisa.
- [ ] Prueba que falla en `presupuestos.test.mjs`: un presupuesto en «Riesgo aceptado» con fecha pasada admite `aceptarRiesgo` otra vez; con fecha vigente sigue dando «Solo se acepta el riesgo de un presupuesto excedido». La pantalla ofrece el botón en ese caso.
- [ ] Implementar siguiendo `guardarPresupuesto`. Commit.

### Task 3: El informe

**Files:** Create `js/rigor.js`, `tests/arquitectura/rigor.test.mjs`. Modify `js/acuerdos.js` (aviso `acuerdo-sin-aprobar`), `js/validacion.js` (quitar `bloqueantesDeVista`), `tests/arquitectura/{acuerdos,validacion}.test.mjs`.

**Interfaces — Consumes:** `PERFILES`, `estadoExcepcion`, `idExcepcion`, `validar`. **Produces:**
- `REGLAS: { [regla]: { desde: 'Siempre' | 'Estándar' | 'Estricto' | 'Nunca', bloque, eximible } }`, con el reparto de la tabla del diseño; `bloque` ∈ `'Modelo' | 'Trazabilidad' | 'Asignación' | 'Contratos' | 'Decisiones' | 'Presupuestos'`.
- `bloquea(perfil, regla) → bool`; una regla sin clasificar bloquea siempre.
- `ambitos(M, reqs) → Map<vistaId, Set<id>>`: elementos, flujos y relaciones de la vista, y los ids de ASR, ADR y PTO que la tocan.
- `informe(M, { avisos, perfil, reqs, hoy, sinLeer = [] }) → { perfil, estado: 'LISTO' | 'NO LISTO' | 'SIN COMPROBAR', sinLeer, vistas: { aprobadas, total, fuera: [{ id, nombre, estado }] }, bloqueos, eximidos, avisos, fuera, noPasarian: [vistaId] }`; cada fila `{ regla, elemento, texto, bloque, vistas: [id], excepcion? }`.
- `bloqueosDeVista(inf, vistaId) → fila[]`, busca en `bloqueos` y `fuera`.

- [ ] Prueba que falla: las reglas que emiten los ficheros de `validar` (buscadas en su código) y las claves de `REGLAS` son las mismas.
- [ ] Pruebas que fallan, un modelo pequeño por caso: capacidad sin requisito avisa en Exploración y bloquea en Estándar; `asr-sin-adr` solo en Estricto; un error bloquea en Exploración también una L2; un bloqueo que solo toca una vista propuesta va a `fuera` y `bloqueosDeVista` sí lo da; ASR sin elementos trazados y contrato suelto van a `bloqueos`; una excepción vigente pasa la fila a `eximidos` y vencida o cambiada la devuelve; una excepción sobre un error o un presupuesto se ignora; sin vistas aprobadas nunca `LISTO`; `sinLeer:['requisitos']` → `SIN COMPROBAR` en Estándar y sin efecto en Exploración; `sinLeer:['ajustes']` → `SIN COMPROBAR` en los tres; una aprobada con bloqueo sale en `noPasarian`.
- [ ] Prueba que falla: contrato en borrador sin versiones → `acuerdo-sin-aprobar`; con una versión aprobada o retirado, no; con cambios solo sale `acuerdo-con-cambios`.
- [ ] Implementar y llevar a `rigor.test.mjs` los casos de `bloqueantesDeVista`. Rendimiento: 300 conexiones y 40 vistas en menos de 200 ms, ejecutada sola. Commit.

### Task 4: La línea base guarda su estado

**Files:** Modify `js/lineas-base.js`, `js/lineas-base-ui.js`. Test `tests/arquitectura/lineas-base.test.mjs`.

**Interfaces — Consumes:** `informe`. **Produces:** `cerrar(io, P, M, id, { por, comentario, reqs, requisitos, informe })` guarda `lb.listo = { perfil, avisos, eximidos: [{ regla, elemento, texto, motivo, por, fecha }] }` dentro del hash.

- [ ] Pruebas que fallan: con `estado` distinto de `'LISTO'` lanza un error que dice cuántos bloqueos hay o qué falta por leer y no escribe nada; con `LISTO` guarda `listo` y `verificar` da `true`; cambiar a mano el motivo de una excepción da `false`; una línea base cerrada sin `listo` sigue dando `true`; sin `informe` lanza un error.
- [ ] Implementar: `contenido` nombra `listo` solo si existe, igual que `presupuestos`. El detalle de la línea base enseña perfil y excepciones. Commit.

### Task 5: Las puertas y la pantalla

**Files:** Create `js/rigor-ui.js`. Modify `js/app.js`, `js/formularios.js` (diálogo de excepción), `js/panel.js` (marca «bloquea»), `css/`. Test `tests/e2e/arquitectura.test.mjs`.

**Interfaces — Consumes:** `informe`, `bloqueosDeVista`, `eximir`, `retirar`, `cerrar`. **Produces:** `pintarListo(cont, { informe, ajustes, permisos: { eximir }, acciones: { ir, eximir, retirar } })`; en `app.js`, `informeActual()` y `async informeFresco()` (relee ajustes, trazas, requisitos y modelo).

- [ ] e2e que fallan, en navegador:
  - Con Exploración la demo se aprueba como hoy. Al pasar a Estándar, una vista con una capacidad sin requisito no se envía a revisión y el mensaje lleva a «¿Listo?».
  - El Responsable exime con motivo y fecha, la vista se aprueba y la fila sale con el motivo; al retirarla vuelve a bloquear. Un Editor y un Revisor no ven «Eximir…».
  - Con dos pestañas: el administrador sube el perfil en una y la otra, sin recargar, ya no aprueba.
  - Se daña `ajustes.json`: no aprueba ni cierra, y la pantalla dice **SIN COMPROBAR**.
  - No se cierra una línea base con bloqueos; resueltos, se cierra y su detalle enseña el perfil.
  - «Ir» abre el elemento, el ASR o el presupuesto. Un motivo con `<img onerror>` sale como texto.
- [ ] Implementar. `sinBloqueantes` pasa a `async` y usa `informeFresco`; tras releer, la vista que se aprueba debe seguir en la misma `rev`, y si no, se avisa y no se aprueba.
- [ ] Botón «¿Listo?» junto a Presupuestos; paso nuevo en el tutorial. Commit.

### Task 6: Anexo, manual y cierre

**Files:** Modify `js/documento.js`, `js/app.js` (`crearPdf`), `arquitectura/modulo/README.md`, `arquitectura/README.md`, `CAMBIOS.md`. Test `tests/arquitectura/documento.test.mjs`.

**Interfaces:** `contenidoDocumento(actual, { …, informe = null })` añade el anexo «Estado para la línea base»: cabecera `['Estado', 'Bloque', 'Qué pasa', 'Motivo y fecha de la excepción']`. Con línea base usa `lb.listo`; sin `informe` ni `listo`, no hay anexo.

- [ ] Pruebas que fallan: estado actual con un bloqueo y una excepción; línea base con `listo` y otra sin él; con todos los anexos a la vez el séptimo lleva la letra G (hoy las letras acaban en F).
- [ ] Implementar y documentar perfiles, tabla de reglas, excepciones y la carpeta nueva.
- [ ] Batería completa: `npm run pruebas`, las dos de Arquitectura, `npm run e2e`, `node configuracion/build.mjs` y `planificacion/run-tests.sh`; después, el resultado de GitHub en la rama.
- [ ] Revisión de toda la rama contra el diseño, corregir lo importante, commit y push a la rama.
