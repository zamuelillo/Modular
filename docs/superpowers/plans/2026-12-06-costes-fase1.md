# Módulo COSTES, fase 1: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** módulo Costes con catálogo de tarifas (CSV), EDT ligada a Planificación, presupuesto por actividad
(horas × tarifa o importe), BAC por nodo, acceso solo para Administrador y Responsable, y cifrado opcional del fichero
con frase de paso.

**Arquitectura:** Planificación publica sus actividades (con número EDT) en su resumen; Costes las lee por la API
pública y guarda solo lo económico en `costes/costes.json`, en claro o cifrado (AES-GCM, clave PBKDF2 de una frase de
paso) según sus ajustes. La lógica (tarifas, EDT, presupuesto, cifrado) va en módulos ES sin DOM, probados con
`node:test`; la página solo pinta.

**Tecnología:** JavaScript ES modules, WebCrypto (`crypto.subtle`, disponible en Node ≥ 20 y en el navegador),
almacén del motor (`escribirDirecto`, bloqueo y revisión), `node:test`, Playwright para e2e.

**Spec:** `docs/superpowers/specs/2026-12-06-costes-valor-ganado-design.md`

## Global Constraints

- Moneda: euros (`EUR`); importes con dos decimales al mostrar; en el CSV se aceptan coma o punto decimal.
- CSV de tarifas: `Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta`; unidad `hora`, `día` o `unidad`.
- Planificación no sabe nada de Costes; Costes no guarda fechas ni avance (los lee del resumen de Planificación).
- Solo Administrador y Responsable de Costes (y el superusuario) abren el módulo; sin rol **no** hay solo lectura.
- Cifrado: opcional, se activa o desactiva en los ajustes del fichero de costes. Cierre: mensual (fijo en esta fase).
- Un presupuesto de una actividad que desaparece queda **huérfano**: nunca se borra solo.
- Las tarifas en uso no se borran: se cierra su vigencia.
- Textos de la interfaz y documentación en español. Cambios en `CAMBIOS.md` («Sin publicar»).
- Pruebas: `npm run pruebas`, `npm run e2e` (en segundo plano), `cd planificacion && ./run-tests.sh`,
  `python3 herramientas/aplicar-csp.py --comprobar`, `python3 herramientas/manuales.py` si cambian manuales.
- No se fuerza nunca un push. Sin compilaciones de instaladores.

## Review Focus

1. **Frase de paso incorrecta u olvidada**: con frase incorrecta no se muestra nada ni se guarda; nunca se sobrescribe
   el fichero cifrado con un documento vacío. (Prueba en la tarea 4.)
2. **Resumen de Planificación antiguo, sin `actividades`** (o sin resumen): Costes avisa «Planificación aún no ha
   publicado sus actividades» en lugar de mostrar una EDT vacía como si no hubiera trabajo. (Prueba en la tarea 6.)
3. **CSV de tarifas real de una hoja de cálculo**: BOM, coma decimal, `;` dentro de comillas, líneas en blanco, fechas
   `dd/mm/aaaa`. (Prueba en la tarea 5.)
4. **Tarifa sin vigencia en la fecha de la actividad** (o borrada del catálogo): la línea queda sin importe con
   incidencia y el BAC del nodo se marca **incompleto**, no se suma como 0 en silencio. (Prueba en la tarea 7.)
5. **Dos responsables editando a la vez con el fichero cifrado**: el bloqueo y la revisión funcionan sobre el sobre
   cifrado igual que en claro; el segundo recibe el aviso de conflicto. (Prueba en la tarea 4.)

---

### Tarea 1: Planificación publica sus actividades en el resumen

**Ficheros:**
- Modificar: `planificacion/src/js/15-actividades-y-generar-plan.js` (`planExportRows`, línea ~267)
- Modificar: `planificacion/src/js/22-vertice.js` (`vxResumen`, línea ~278)
- Modificar: `app/modulos/planificacion/js/publico.js`
- Prueba: `planificacion/tests/vertice.test.mjs`, `tests/motor/resumen.test.mjs`

**Interfaces:**
- Produce: `pbs/resumen.json` con `nodos[].edt` (número EDT del nodo) y
  `actividades: [{ id, nodo, nombre, edt, inicio, fin, dias, avance }]` (sin hitos: `type === 'ms'` no entra;
  `inicio`/`fin` `aaaa-mm-dd`; `dias` = días hábiles trabajados, con tramos solo los de tramo).
- Produce: `actividades(resumen) -> Array` en `publico.js` (lista vacía si el resumen no la trae) y
  `tieneActividades(resumen) -> boolean` (false si falta la clave: resumen antiguo).

- [ ] **Paso 1: prueba que falla** en `planificacion/tests/vertice.test.mjs`:
  `test('resumen: publica actividades con EDT, sin hitos y sin filtro de vista')` — con la PBS de ejemplo y un filtro
  de vista activo que oculta un nodo, `vxResumen()` escribe un resumen cuyas `actividades` incluyen las de ese nodo,
  ninguna con `type` de hito, y la primera actividad del primer nodo tiene `edt === '1.1'`; cada nodo trae `edt`.
- [ ] **Paso 2:** `cd planificacion && ./run-tests.sh` → FALLA (no hay `actividades`).
- [ ] **Paso 3:** `planExportRows(scopeId, { todos = false } = {})`: con `todos` no aplica `visible(n)`. En
  `vxResumen`, `planExportRows(null, { todos: true })` y mapear filas `act` no `ms` a la forma de arriba
  (`dias = r.dur` o el recuento de días de tramo si los hay); `nodos[].edt` desde las filas `node`.
- [ ] **Paso 4:** `./run-tests.sh` → PASA, y el build de `planificacion/` regenera `app/modulos/planificacion`.
- [ ] **Paso 5: prueba** en `tests/motor/resumen.test.mjs`: `actividades(null)` → `[]`;
  `tieneActividades({ formato: 'vertice-pbs-resumen', nodos: [] })` → `false`; con `actividades: []` → `true`.
  Implementar en `publico.js`. `npm run pruebas` → PASA.
- [ ] **Paso 6: commit** `feat(planificacion): el resumen publica actividades con número EDT`.

### Tarea 2: acceso «solo con rol» en el motor

**Ficheros:**
- Modificar: `app/motor/proyecto.js` (`accesoModulo`, línea ~246)
- Modificar: `app/motor/v-usuarios.js` (`estadoEn`, línea ~53, y la casilla de solo lectura)
- Modificar: `app/motor/modulos.js` (validación del manifiesto, si comprueba claves conocidas)
- Prueba: `tests/motor/acceso.test.mjs`

**Interfaces:**
- Produce: clave de manifiesto `"acceso": "rol"` (por defecto `"lectura"`, el comportamiento actual). Con `"rol"`,
  `accesoModulo` devuelve `'no'` a quien no tiene rol aunque tenga `u.lectura` con el módulo, y también sin registro de
  usuarios (`R` nulo) → `'no'`.

- [ ] **Paso 1: pruebas que fallan** en `tests/motor/acceso.test.mjs` con un módulo de prueba con `acceso: 'rol'`:
  `sin rol y con lectura concedida → 'no'`; `con rol resp → 'rol'`; `superusuario → 'rol'`;
  `sin registro de usuarios → 'no'`; y un módulo normal sigue dando `'lectura'` sin registro.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN las de `acceso: 'rol'`.
- [ ] **Paso 3:** en `accesoModulo`, leer `MOD.porClave(id)?.acceso === 'rol'` antes de las ramas de lectura. En
  `v-usuarios.js`, para esos módulos no ofrecer «solo lectura» y mostrar «solo Administrador y Responsable».
- [ ] **Paso 4:** `npm run pruebas` → PASA.
- [ ] **Paso 5: commit** `feat(motor): módulos con acceso solo para quien tiene rol`.

### Tarea 3: andamio del módulo Costes

**Ficheros:**
- Crear (generador): `app/modulos/costes/` con
  `python3 herramientas/nuevo-modulo.py costes --nombre "Costes" --prefijo cos --tecla 7 --icono documento --descripcion "Tarifas, presupuesto por actividad y valor ganado, ligados a la EDT de Planificación."`
- Modificar: `app/modulos/costes/modulo.json`
- Prueba: `tests/costes/manifiesto.test.mjs` (nuevo; añadir `tests/costes` al script `pruebas` si no recoge la carpeta)

**Interfaces:**
- Produce: manifiesto con `roles: { admin: 'admin', resp: 'resp' }` (sin `tec` ni `rev`), `acceso: 'rol'`,
  `registro.clave: 'cos'`, `datos: 'costes'`, `trazas.prefijo: 'cos'` con `objetos: { paquete: 'Paquete de trabajo
  (actividad de Planificación), p. ej. cos:A12' }`, `resumen` declarado (lo publica la tarea 7b para el futuro módulo
  de Dirección), `exportaPaquete: false`. La tecla 6 queda reservada para otro módulo.

- [ ] **Paso 1: prueba que falla** `tests/costes/manifiesto.test.mjs`: el manifiesto existe, roles exactamente
  `['admin','resp']`, `acceso === 'rol'`, `tecla === '7'`; y `tests/motor/manifiestos.test.mjs` sigue validando todos.
- [ ] **Paso 2:** `npm run pruebas` → FALLA (no existe el módulo).
- [ ] **Paso 3:** ejecutar el generador y ajustar `modulo.json` como arriba; `ayudaRoles`: admin «Configura Costes
  (ajustes, cifrado) y asigna sus roles», resp «Carga tarifas y edita el presupuesto».
- [ ] **Paso 4:** `npm run pruebas` y `python3 herramientas/aplicar-csp.py --comprobar` → PASAN.
- [ ] **Paso 5: commit** `feat(costes): andamio del módulo con acceso solo para Administrador y Responsable`.

### Tarea 4: documento de costes y cifrado opcional

**Ficheros:**
- Crear: `app/modulos/costes/js/cifrado.js`
- Modificar: `app/modulos/costes/js/publico.js`
- Prueba: `tests/costes/cifrado.test.mjs`, `tests/costes/documento.test.mjs`

**Interfaces:**
- Produce (`cifrado.js`):
  - `cifrar(texto: string, frase: string) -> Promise<Sobre>` con
    `Sobre = { formato: 'vertice-costes-cifrado', alg: 'AES-GCM', kdf: { nombre: 'PBKDF2', hash: 'SHA-256', iteraciones: 310000, sal: base64(16 bytes) }, iv: base64(12 bytes), datos: base64 }`.
  - `descifrar(sobre: Sobre, frase: string) -> Promise<string>`; frase incorrecta → `Error` con `code === 'frase-incorrecta'`.
  - `esSobre(obj) -> boolean`.
- Produce (`publico.js`):
  - `FORMATO = 'vertice-costes'`, `documentoVacio() -> { formato, version: 1, ajustes: { moneda: 'EUR', cierre: 'mensual', cifrado: false }, tarifas: [], partidas: {} }`
    (`partidas`: `{ [idActividad]: Linea[] }`, ver tarea 7).
  - `leer(io, P, { frase } = {}) -> Promise<{ doc, rev, cifrado: boolean, bloqueado: boolean }>`: fichero ausente →
    vacío; sobre sin frase → `{ doc: null, cifrado: true, bloqueado: true }`; frase incorrecta → lanza `frase-incorrecta`.
  - `guardar(io, P, doc, rev, { frase } = {}) -> Promise<rev>` con `escribirDirecto` sobre `carpetaDatos(P, 'costes') + '/costes.json'`;
    si `doc.ajustes.cifrado` y no hay frase → lanza `Error` `code === 'falta-frase'` **sin escribir**.

- [ ] **Paso 1: pruebas que fallan** (`cifrado.test.mjs`): ida y vuelta con la frase correcta; frase incorrecta →
  `frase-incorrecta`; dos cifrados del mismo texto dan `iv` y `sal` distintos; el sobre no contiene el texto en claro
  (buscar un nombre de tarifa en el JSON del sobre).
- [ ] **Paso 2: pruebas que fallan** (`documento.test.mjs`, con `IoSimulado`): sin fichero → `documentoVacio()`;
  guardar en claro y releer; activar cifrado (guardar con `ajustes.cifrado = true` y frase) → el fichero es un sobre y
  `leer` sin frase da `bloqueado`; **Review Focus 1**: `leer` con frase incorrecta lanza y el fichero queda igual
  (mismo texto antes y después); guardar cifrado sin frase lanza `falta-frase` y no cambia el fichero;
  desactivar (guardar con `cifrado = false` y la frase en memoria) → en claro; **Review Focus 5**: dos lecturas con la
  misma `rev`, la primera guarda, la segunda `guardar` cifrada da el error de conflicto de `escribirDirecto`.
- [ ] **Paso 3:** `npm run pruebas` → FALLAN.
- [ ] **Paso 4:** implementar con `crypto.subtle` (`importKey` PBKDF2 → `deriveKey` AES-GCM 256). Base64 con
  `btoa`/`atob` sobre bytes (existe en Node ≥ 16). La frase **no se guarda nunca** (ni en el fichero ni en
  `localStorage`); la página la tiene en memoria mientras está abierta.
- [ ] **Paso 5:** `npm run pruebas` → PASA.
- [ ] **Paso 6: commit** `feat(costes): documento de costes con cifrado opcional por frase de paso`.

### Tarea 5: catálogo de tarifas desde CSV

**Ficheros:**
- Crear: `app/modulos/costes/js/tarifas.js`
- Prueba: `tests/costes/tarifas.test.mjs`

**Interfaces:**
- Produce:
  - `Tarifa = { codigo, nombre, perfil, unidad: 'hora'|'día'|'unidad', importe: number, desde: 'aaaa-mm-dd'|'', hasta: 'aaaa-mm-dd'|'' }`
    (vacío = sin límite). Varias filas con el mismo código = tramos de vigencia de la misma tarifa.
  - `leerTarifasCsv(texto: string) -> { tarifas: Tarifa[], incidencias: { fila: number, texto: string }[] }`.
  - `incidenciasVigencia(tarifas) -> { codigo, texto }[]` (solapes y huecos entre tramos del mismo código).
  - `tarifaVigente(tarifas, codigo, fecha) -> Tarifa | null`.
  - `fusionarTarifas(actuales, nuevas, enUso: Set<codigo>) -> { tarifas, avisos }`: un código en uso que desaparece del
    CSV **no** se borra: se le cierra la vigencia el día anterior a la carga y se avisa.

- [ ] **Paso 1: pruebas que fallan**: CSV correcto de 3 filas → 3 tarifas; **Review Focus 3**: con BOM, coma decimal
  (`"45,50"` → `45.5`), `"Ingeniero; senior"` entre comillas, líneas en blanco y fechas `01/02/2027` → `2027-02-01`;
  cabecera reconocida sin importar mayúsculas ni tildes (`codigo` = `Código`); unidad desconocida, importe no numérico
  o `desde > hasta` → incidencia con número de fila y la fila no entra; dos tramos de `ING-SR` que se solapan → una
  incidencia de solape; con hueco → una de hueco; `tarifaVigente` elige el tramo de la fecha y devuelve `null` fuera
  de vigencia; `fusionarTarifas` con un código en uso ausente del CSV lo conserva con `hasta` cerrado.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN.
- [ ] **Paso 3:** implementar (reutilizar el troceo de celdas de `planificacion/js/publico.js` copiándolo como
  función local; no importar un privado).
- [ ] **Paso 4:** `npm run pruebas` → PASA.
- [ ] **Paso 5: commit** `feat(costes): catálogo de tarifas desde CSV con vigencias`.

### Tarea 6: EDT ligada a Planificación

**Ficheros:**
- Crear: `app/modulos/costes/js/edt.js`
- Prueba: `tests/costes/edt.test.mjs`

**Interfaces:**
- Consume: `leerResumen`, `actividades`, `tieneActividades` (tarea 1).
- Produce:
  - `construirEdt(resumen) -> { estado: 'ok'|'sin-resumen'|'sin-actividades', raices: NodoEdt[], porActividad: Map<id, ActividadEdt> }`
    con `NodoEdt = { id, edt, nombre, tipo, hijos: NodoEdt[], actividades: ActividadEdt[] }` y
    `ActividadEdt = { id, edt, nombre, nodo, inicio, fin, dias }`; orden por número EDT (numérico: `1.10` después de `1.9`).
  - `huerfanas(partidas, porActividad) -> string[]` (ids de actividad con partidas que ya no existen en Planificación).

- [ ] **Paso 1: pruebas que fallan**: resumen con 2 nodos y 3 actividades → árbol con las actividades en su nodo y su
  `edt`; **Review Focus 2**: `construirEdt(null)` → `estado: 'sin-resumen'`; resumen sin la clave `actividades` →
  `'sin-actividades'`; con `actividades: []` → `'ok'` y árbol de nodos sin paquetes; orden `1.2` < `1.10`;
  `huerfanas({ A1: [..], AX: [..] }, mapa sin AX)` → `['AX']`.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** `npm run pruebas` → PASA.
- [ ] **Paso 5: commit** `feat(costes): EDT desde los nodos y actividades de Planificación`.

### Tarea 7: presupuesto por actividad y BAC por nodo

**Ficheros:**
- Crear: `app/modulos/costes/js/presupuesto.js`
- Prueba: `tests/costes/presupuesto.test.mjs`

**Interfaces:**
- Consume: `tarifaVigente` (tarea 5), `construirEdt` (tarea 6).
- Produce:
  - `Linea = { id, tipo: 'horas'|'importe', categoria: 'mano de obra'|'material'|'subcontratación'|'viajes'|'otros', concepto, tarifa?: codigo, horas?: number, importe?: number }`.
  - `CATEGORIAS` (la lista anterior, en ese orden).
  - `importeLinea(linea, tarifas, fecha) -> { importe: number|null, incidencia: string|null }`: `horas` →
    `horas × importe` de la tarifa vigente en `fecha` (unidad `hora`; con unidad `día`, `horas / 8 × importe`; unidad
    `unidad` no vale para horas → incidencia); `importe` → tal cual.
  - `bac(edt, partidas, tarifas) -> { total, incompleto: boolean, porNodo: Map<id, { bac, incompleto }>, porActividad: Map<id, { bac, incompleto, lineas: [...] }>, huerfano: number }`.
    El BAC de un nodo suma sus actividades y sus nodos hijos; las partidas huérfanas no suman a ningún nodo y se dan
    aparte en `huerfano`.
- Regla de fase 1 (spec: «la valoración de horas usa la tarifa vigente en cada día», que llega con el reparto en el
  tiempo de la fase 2): la línea de horas se valora con la tarifa vigente en el **inicio** de la actividad; si la
  tarifa cambia de tramo antes del fin, incidencia «la tarifa cambia durante la actividad: se valorará por días en la
  fase 2».

- [ ] **Paso 1: pruebas que fallan**: 10 h × tarifa de 50 €/h → 500; 2 días a 400 €/día con 16 h → 800; importe
  directo 1.200 → 1.200; BAC de un nodo con dos actividades y un hijo suma las tres; **Review Focus 4**: tarifa sin
  vigencia en el inicio (o código borrado) → `importe: null`, incidencia, actividad y todos sus ancestros con
  `incompleto: true`, y el total no la cuenta como 0 sin marcar; partida de una actividad huérfana → fuera de los
  nodos y en `huerfano`; cambio de tramo durante la actividad → incidencia de cambio de tarifa.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN.
- [ ] **Paso 3:** implementar (sumas en céntimos enteros para no arrastrar errores de coma flotante; devolver euros).
- [ ] **Paso 4:** `npm run pruebas` → PASA.
- [ ] **Paso 5: commit** `feat(costes): presupuesto por actividad y BAC por nodo`.

### Tarea 7b: resumen público para Dirección (cuadro de mando)

**Ficheros:**
- Crear: `app/modulos/costes/js/resumen.js`
- Modificar: `app/modulos/costes/js/publico.js` (`leerResumen`, `rutaResumen`)
- Prueba: `tests/costes/resumen.test.mjs`

**Interfaces:**
- Consume: `bac` (tarea 7), `construirEdt` (tarea 6), `publicarResumen(io, ruta, r)` del motor.
- Produce `costes/resumen.json` (lo leerá un módulo de Dirección con un cuadro de mando; Costes no depende de él):
  `{ formato: 'vertice-costes-resumen', version: 1, moneda: 'EUR', cierre: 'mensual', estado: 'ok'|'sin-actividades'|'reservado',
  bac, incompleto, huerfano, nodos: [{ id, edt, nombre, tipo, bac, incompleto }], indicadores: null }`.
  - Solo agregados: **nunca** tarifas, importes unitarios ni líneas por actividad. `nodos` = raíces y su primer nivel.
  - `indicadores: null` en fase 1; la fase 2 lo rellena con `{ corte, pv, ev, ac, cpi, spi, eac, vac }` y la 3 con el
    earned schedule, sin cambiar el resto del formato.
  - Con el fichero cifrado, se publica `estado: 'reservado'` sin cifras, salvo que el Administrador active en Ajustes
    «Publicar el resumen para Dirección aunque el fichero esté cifrado» (`ajustes.resumenDireccion: true`).
  - `resumenCostes(edt, totales, ajustes) -> objeto` (puro) y `leerResumen(io, P)` en `publico.js` (null si no hay).

- [ ] **Paso 1: pruebas que fallan**: el resumen no contiene ningún código de tarifa ni concepto de línea; con
  `cifrado: true` y sin `resumenDireccion` → `estado: 'reservado'` y sin `bac` ni `nodos`; con `resumenDireccion` →
  cifras; `indicadores === null`; `leerResumen` devuelve null si no hay fichero y el objeto si lo hay.
- [ ] **Paso 2:** `npm run pruebas` → FALLAN. **Paso 3:** implementar; la página lo publica al guardar.
- [ ] **Paso 4:** `npm run pruebas` → PASA. **Paso 5: commit** `feat(costes): resumen agregado para Dirección`.

### Tarea 8: página de Costes (Tarifas, Presupuesto, Ajustes)

**Ficheros:**
- Modificar: `app/modulos/costes/index.html`, `app/modulos/costes/js/app.js`
- Crear: `app/modulos/costes/js/vistas.js` (pintado de las tres vistas; `app.js` arranca, lee y guarda)
- Modificar: `app/modulos/costes/js/motor.js` (demo: tarifas y partidas de ejemplo sobre la PBS de demostración)
- Prueba: `tests/e2e/costes.test.mjs`

**Interfaces:**
- Consume: todo lo anterior; `PR.exigirAcceso(X.R, cuenta, 'costes')` al arrancar (con `acceso: 'rol'` echa a quien no
  tiene rol).
- Vistas:
  - **Tarifas**: tabla del catálogo, botón «Cargar CSV» (revisión previa con incidencias antes de aplicar, como la
    carga de nodos de Planificación), cerrar vigencia de una tarifa.
  - **Presupuesto**: árbol EDT plegable con BAC por nodo (y «incompleto»); al abrir una actividad, sus líneas
    (añadir, editar, borrar; horas × tarifa con selector del catálogo o importe directo, con categoría); bloque de
    huérfanas con «Reasignar a…» y «Borrar»; aviso de `sin-resumen` / `sin-actividades`.
  - **Ajustes** (solo Administrador): «Cifrar el fichero de costes con una frase de paso» (activar pide la frase dos
    veces y avisa de que **si se olvida, los datos no se pueden recuperar**; desactivar pide la frase; «Cambiar frase»);
    «Publicar el resumen para Dirección aunque el fichero esté cifrado»; «Cierre: mensual» como texto informativo.
  - Con el fichero cifrado, al abrir el módulo se pide la frase antes de mostrar nada; frase incorrecta → mensaje y
    se vuelve a pedir.
- Demo (`demo.porCuenta` del generador): en la carpeta de demostración, 4 tarifas y partidas en 3 actividades de la
  PBS de ejemplo; sin cifrado.

- [ ] **Paso 1: pruebas e2e que fallan** en `tests/e2e/costes.test.mjs` (mismo arranque que
  `tests/e2e/planificacion.test.mjs`): el responsable de la demo abre Costes y ve el árbol EDT con BAC; un técnico sin
  rol en Costes que abre `modulos/costes/` acaba en `inicio.html?…sinacceso=costes`; cargar un CSV con una fila mala
  muestra la incidencia y aplica las buenas; añadir una línea de 10 h a una actividad sube el BAC de su nodo; activar
  el cifrado, recargar, frase incorrecta → mensaje; frase correcta → mismos datos.
- [ ] **Paso 2:** `npm run e2e` (en segundo plano) → FALLAN.
- [ ] **Paso 3:** implementar las vistas con los estilos comunes (`motor/interfaz/interfaz.css`), cabecera, buscador
  (actividades y tarifas) y tutorial «Primeros pasos» como en Roadmap.
- [ ] **Paso 4:** `npm run e2e` y `python3 herramientas/aplicar-csp.py --comprobar` → PASAN.
- [ ] **Paso 5: commit** `feat(costes): pantallas de tarifas, presupuesto y ajustes`.

### Tarea 9: documentación, cambios y versión

**Ficheros:**
- Modificar: `app/modulos/costes/README.md`, `docs/manual-usuario.md`, crear `docs/manuales/costes.md`
- Modificar: `docs/superpowers/specs/2026-12-06-costes-valor-ganado-design.md` (decisiones 7 y 8)
- Modificar: `CAMBIOS.md` («Sin publicar»)

- [ ] **Paso 1:** manual de Costes: quién lo ve, CSV de tarifas (formato y ejemplo), presupuesto, huérfanas, cifrado
  (qué protege, qué no: quien tenga la frase lo lee todo; si se pierde, no hay recuperación).
- [ ] **Paso 2:** `python3 herramientas/manuales.py` → sin errores.
- [ ] **Paso 3:** `CAMBIOS.md`: entrada del módulo Costes (fase 1) y del resumen de Planificación con actividades.
- [ ] **Paso 4:** batería completa: `npm run pruebas`, `cd planificacion && ./run-tests.sh`, `npm run e2e`,
  `python3 herramientas/aplicar-csp.py --comprobar` → todo en verde.
- [ ] **Paso 5:** al fusionar con `main`: `node herramientas/subir-version.mjs`; `npm run pruebas` (comprueba versión).
- [ ] **Paso 6: commit** `docs(costes): manual, cambios y versión`.
