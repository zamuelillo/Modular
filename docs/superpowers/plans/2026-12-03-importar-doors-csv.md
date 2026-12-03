# Importar requisitos de DOORS por CSV · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Asistente en ⚙ Ajustes de Requisitos que importa y reimporta CSV de DOORS (varios módulos), crea planes de V&V desde el método de verificación y bloquea el contenido de los requisitos de DOORS.

**Architecture:** Lógica pura en `app/modulos/requisitos/js/doors.js` (leer CSV, proponer correspondencias, analizar, aplicar sobre una copia del documento), probada en Node. La vista `v-doors.js` la usa y publica con `C.sync.publicarDocumento(doc => aplicarDoors(doc, …), evento)` como la Migración. El modelo rechaza ediciones de contenido y decisiones sobre requisitos con `doors`.

**Tech Stack:** JavaScript ES modules sin dependencias, `node:test`, Playwright (tests/e2e).

**Spec:** `docs/superpowers/specs/2026-12-03-importar-doors-csv-design.md`

## Global Constraints

- Sin dependencias nuevas; sin `eval` ni manejadores en línea (CSP del motor; acciones con `onclick` asignado en JS como el resto de vistas de Requisitos).
- Textos de interfaz en español; campo del requisito: `doors: { modulo, id, importado, por, fichero }`.
- Configuración guardada en `d.config.doors.modulos[<módulo>] = { columnas, fijos, metodos }`.
- Importados nuevos: estado `Aprobado`, `rev: 1`. Cambio: revisión guardada en `d.revisiones["uid@rev"]`, `rev + 1`, sigue `Aprobado`.
- Planes de V&V existentes: nunca se borran ni cambian en una reimportación.
- Solo el Administrador de Requisitos (`C.puede('admin')`) importa.
- Todo o nada: con un error en cualquier fila no se aplica nada.

## Review Focus

1. CSV exportado de DOORS en Windows-1252 con tildes («Señal», «presión») → se lee bien, no con `�`.
2. Celdas con saltos de línea y comillas (texto de requisito multilínea) → una sola fila.
3. Reimportar exactamente el mismo fichero → todo «Sin cambios», ninguna revisión nueva.
4. Mismo ID en dos módulos → dos requisitos distintos; los desaparecidos solo se calculan dentro del módulo importado.
5. Fila vacía al final o columnas sobrantes → se ignoran sin error.

---

### Task 1: Lectura del CSV y propuestas de correspondencia

**Files:**
- Create: `app/modulos/requisitos/js/doors.js`
- Test: `tests/requisitos/doors.test.mjs`

**Interfaces:**
- Produces:
  - `decodificar(bytes: Uint8Array|ArrayBuffer|string) -> string` (UTF-8 con `fatal: true`; si falla, `windows-1252`; quita BOM).
  - `leerCsv(texto: string) -> { cabeceras: string[], filas: { linea: number, celdas: Record<string,string> }[] }` (separador `;` `,` o `\t` según cuál aparezca más en la primera línea fuera de comillas; filas completamente vacías se omiten; `linea` es la del fichero, 1 = cabecera).
  - `CAMPOS = ['id','texto','titulo','sistema','nivel','tipo','padre','metodo','justificacion','notas','modulo']`.
  - `proponerColumnas(cabeceras: string[]) -> Record<campo, cabecera|''>` por sinónimos sin tildes ni mayúsculas (id: `object identifier|absolute number|id`; texto: `object text|text|texto|requirement`; titulo: `heading|title|titulo|object heading`; metodo: `verification method|metodo|method|verification`; padre: `parent|padre`; sistema: `system|sistema|subsystem`; nivel: `level|nivel`; tipo: `type|tipo|category`; modulo: `module|modulo`).
  - `proponerMetodo(valor: string) -> 'T'|'A'|'I'|'D'|'S'|''` (test/ensayo→T, analysis/análisis→A, inspection/inspección/review→I, demonstration/demostración→D, similarity/similaridad→S; también la inicial sola).
  - `partirMetodos(celda: string) -> string[]` (separa por `/ , ;` o espacios, sin vacíos ni repetidos).

- [ ] **Step 1: Escribir pruebas** en `tests/requisitos/doors.test.mjs`:
  - `decodificar` de bytes Windows-1252 de `"ID;Texto\r\n1;Señal de presión\r\n"` → contiene `Señal de presión`; de UTF-8 con BOM → sin BOM.
  - `leerCsv('ID;Text\n"A-1";"Línea 1\nLínea 2 ""x"""\n\n')` → 1 fila, `celdas.Text === 'Línea 1\nLínea 2 "x"'`, `linea === 2`.
  - Detecta `,` y `\t`.
  - `proponerColumnas(['Object Identifier','Object Text','Verification Method','Parent'])` → `{ id:'Object Identifier', texto:'Object Text', metodo:'Verification Method', padre:'Parent', titulo:'' … }`.
  - `partirMetodos('Test / Analysis')` → `['Test','Analysis']`; `proponerMetodo('Inspection') === 'I'`, `proponerMetodo('T') === 'T'`, `proponerMetodo('xyz') === ''`.
- [ ] **Step 2:** `node --test tests/requisitos/doors.test.mjs` → FAIL (módulo inexistente).
- [ ] **Step 3:** Implementar las funciones anteriores en `doors.js`.
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5:** Commit «Requisitos: lectura de CSV de DOORS y propuestas de correspondencia».

### Task 2: Análisis, aplicación e informe

**Files:**
- Modify: `app/modulos/requisitos/js/doors.js`
- Test: `tests/requisitos/doors.test.mjs`

**Interfaces:**
- Consumes: Task 1; de `modelo.js`: `requisitoNuevo`, `planNuevo`, `CAMPOS_CONTENIDO`, `clone`/`igual` (los que ya exporta o usa `migracion.js`), `NIVELES`, `METODOS`.
- Produces:
  - `conf = { modulo: string, columnas: Record<campo,cabecera>, fijos: { sistema?: uidSistema, nivel?: 'L0'|'L1'|'L2' }, metodos: Record<valorDoors, { metodo: 'T'|…|'', fase: string, moc: number }> }`.
  - `analizar(d, filas, conf, { cuenta }) -> { filas: Fila[], desaparecidos: {uid,id,doorsId}[], resumen: { nuevos, cambian, iguales, errores, planes } }` donde `Fila = { linea, modulo, doorsId, accion: 'nuevo'|'cambia'|'igual'|'error', campos: string[], errores: string[], avisos: string[], datos, planes: {metodo,fase,moc}[] }`. Clave `modulo + doorsId` (módulo de la columna `modulo` si está asignada; si no, `conf.modulo`). Sistema por código o nombre (sin mayúsculas); nivel `L0/L1/L2`; tipo por código o nombre de `d.config.tipos` (desconocido → vacío + aviso); padre por ID de DOORS del mismo módulo, en el proyecto o en el fichero. Errores: falta id, falta texto, id repetido en el fichero, sistema o nivel desconocido, padre inexistente. `cambia` compara `titulo, texto, tipo, nivel, sistema, padre, justificacion` (texto pasado por la misma normalización EARS/libre que `requisitoNuevo`). Aviso si un plan existente tiene un método que ya no viene.
  - `aplicarDoors(doc, analisis, conf, { cuenta, fichero, eliminarDesaparecidos = false }) -> doc` muta la copia: nuevos (`requisitoNuevo` + `estado:'Aprobado'` + `doors`), cambios (revisión en `doc.revisiones`, `rev+1`, `estado` sin tocar, `doors.importado/por/fichero` actualizados), planes nuevos (solo métodos que el requisito no tenga ya), desaparecidos → `estado:'Eliminado'` si se pide, `doc.config.doors.modulos[conf.modulo] = { columnas, fijos, metodos }`, `ver` incrementado en cada objeto tocado. Lanza `Error` si `analisis.resumen.errores > 0`.
  - `informeCSV(analisis) -> string` (BOM, `;`, columnas `linea;modulo;id_doors;accion;campos;errores;avisos`).
- [ ] **Step 1: Pruebas** (sobre el demo de `PR.asegurarDemo` + `leerOficial`, como `baselines.test.mjs`):
  - Importar 2 filas nuevas de `SRS` con método `Test / Analysis` → 2 requisitos `Aprobado`, `rev 1`, `doors.modulo === 'SRS'`, 2 planes cada uno, `config.doors.modulos.SRS` guardado.
  - Reimportar lo mismo → `resumen.iguales === 2`, `aplicarDoors` no cambia `rev` ni crea planes.
  - Cambiar el texto de una fila → `accion 'cambia'`, `campos` incluye `texto`; tras aplicar `rev 2`, `estado 'Aprobado'`, existe `revisiones['<uid>@1']`.
  - Mismo ID `1` en `SRS` y en `IRS` → 2 requisitos distintos; importar `IRS` sin la fila no marca desaparecidos de `SRS`.
  - Fila sin texto y sistema desconocido → `accion 'error'`; `aplicarDoors` lanza; el documento no cambia.
  - Desaparecido con `eliminarDesaparecidos: true` → `Eliminado`; con `false` → sin cambios.
  - Plan existente modificado (fase cambiada) y método `Inspection` añadido en DOORS → se añade el plan I y el modificado queda igual.
- [ ] **Step 2:** `node --test tests/requisitos/doors.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit «Requisitos: análisis y aplicación de la importación de DOORS».

### Task 3: Bloqueo en el modelo

**Files:**
- Modify: `app/modulos/requisitos/js/modelo.js` (rama `guardar` de requisitos, ~línea 245; rama `decision`, ~línea 268)
- Test: `tests/requisitos/doors.test.mjs`

**Interfaces:** `aplicar(oficial, ops)` devuelve rechazo con `motivo` `'Requisito gestionado por DOORS: se cambia en DOORS y se vuelve a importar'` cuando:
- `guardar` sobre un requisito con `cur.doors` cambia algún campo de `CAMPOS_CONTENIDO` (las notas y otros campos sí se guardan);
- `decision` sobre un requisito con `doors`.
Los planes (`col: 'planesVV'`) y relaciones de un requisito de DOORS se guardan normalmente. `migrarEsquema` no toca `doors`.
- [ ] **Step 1: Pruebas:** guardar texto nuevo → rechazado con ese motivo; guardar `notas` → aceptado; decisión → rechazada; guardar un plan suyo → aceptado.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npm run pruebas` → todo PASS.
- [ ] **Step 5:** Commit «Requisitos: los requisitos de DOORS no se editan en Vértice».

### Task 4: Interfaz (asistente, ficha y lista)

**Files:**
- Create: `app/modulos/requisitos/js/v-doors.js`
- Modify: `app/modulos/requisitos/js/app.js` (TABS: `['doors','Importar de DOORS']` tras `migracion`; `VISTAS.doors = vistaDoors`; título del botón Ajustes), `v-requisitos.js` (ficha y árbol/filtros)
- Test: `tests/e2e/requisitos-doors.test.mjs`; actualizar la lista de subpestañas en `tests/e2e/requisitos-ajustes.test.mjs`

**Interfaces:**
- `vistaDoors(main, C)`: estado de módulo `S = { texto, fichero, conf, analisis, eliminar }`. Pasos en tarjetas como `v-migracion.js`:
  1. `input#dr-fich` (type file, `.csv`) → `decodificar(await f.arrayBuffer())`.
  2. Módulo: `select#dr-mod` con los de `d.config.doors.modulos` + `input#dr-modnuevo`; al elegir uno guardado se cargan sus `columnas/fijos/metodos`, si no `proponerColumnas`.
  3. Un `select[data-campo]` por campo de `CAMPOS`; sistema y nivel con `select#dr-sis` / `#dr-niv` de valor fijo. Si hay columna de método: tabla de valores distintos con `select[data-met]` (método o «ignorar»), fase y MOC.
  4. Vista previa: totales, tabla por fila (acción, ID, campos/errores/avisos, máx. 300), desaparecidos con `input#dr-elim`, `button#dr-inf` (descarga `informeCSV`).
  5. `button#dr-imp` deshabilitado si hay errores o no es admin → `C.sync.publicarDocumento(async doc => aplicarDoors(doc, S.analisis, S.conf, {...}), { tipo: 'importacion-doors', detalle: 'DOORS <módulo> (<fichero>): N nuevos, M cambian' })`, `toast` y `C.irA('requisitos')`.
- Ficha: si `r.doors`, `editable = false` para el contenido, aviso `div.note#doors-aviso` «Gestionado por DOORS · módulo X · ID Y · importado el … por …. Para cambiarlo, cámbialo en DOORS y vuelve a importar.»; sin botones de decisión; planes, relaciones y notas siguen operativos.
- Árbol/lista: `módulo:ID` de DOORS junto al ID de Vértice; la búsqueda `C.filtros.q` también mira `doors.id`; filtro `select#fo` (Origen: todos / DOORS / Vértice) en `C.filtros.origen`.
- [ ] **Step 1: Prueba e2e** (patrón de `requisitos-ajustes.test.mjs`): Ajustes → «Importar de DOORS»; `setInputFiles('#dr-fich', { name:'srs.csv', mimeType:'text/csv', buffer })` con 2 filas (`Object Identifier;Object Text;Verification Method`, sistema y nivel fijos); la vista previa dice 2 nuevos; importar; en la lista aparecen con `SRS:`; abrir uno → existe `#doors-aviso` y el textarea de texto está `disabled`; `erroresReales(page)` vacío.
- [ ] **Step 2:** `node --test tests/e2e/requisitos-doors.test.mjs` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run e2e` → PASS (incluida `requisitos-ajustes` actualizada, `accesibilidad`, `inyeccion`).
- [ ] **Step 5:** Commit «Requisitos: asistente Importar de DOORS y ficha bloqueada».

### Task 5: Documentación y versión

**Files:** `CAMBIOS.md` («Sin publicar»), `docs/manuales/requisitos.md` (sección «Importar de DOORS»), regenerar `app/manuales/` con `python3 herramientas/manuales.py`, `node herramientas/subir-version.mjs` (→ 2.0.2).
- [ ] **Step 1:** Escribir CAMBIOS y manual; regenerar manuales.
- [ ] **Step 2:** `node herramientas/subir-version.mjs`; `npm run pruebas` → PASS.
- [ ] **Step 3:** Commit «Versión 2.0.2: importación de requisitos de DOORS» y push a `main`.
