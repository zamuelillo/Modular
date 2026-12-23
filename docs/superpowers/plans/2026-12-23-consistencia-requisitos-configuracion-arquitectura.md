# Consistencia entre Requisitos, Configuración y Arquitectura — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que cada límite, reparto, equipo y decisión tenga un solo dueño y los otros módulos lo lean.

**Architecture:** una tabla de unidades en el motor; lecturas entre módulos solo por `publico.js` y resúmenes; vínculos con las trazas del motor. En Configuración (scripts clásicos) los datos ajenos entran por `modulo/js/vertice.js`, que los deja en `window.VERTICE_CFG`.

**Tech Stack:** JavaScript sin framework ni librerías nuevas, `node:test`, jsdom (pruebas del Árbitro) y Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-consistencia-requisitos-configuracion-arquitectura-design.md`

## Global Constraints

- Arquitectura y Configuración siguen fuera de `app/modulos`. Sin ellas, Requisitos no cambia nada de lo que se ve.
- Unidades base: g, m³, W, Wh y min. Solo convierte `app/motor/unidades.js`.
- Un módulo solo importa de otro su `publico.js`. Si el otro puede faltar: `MOD.ids().includes(id)` y después `import()`.
- Nadie escribe en la carpeta de otro módulo.
- Cuenta el límite del último requisito Aprobado o Aceptado, y solo se cambia en Requisitos.
- Configuración nunca aplica una ECO que deje un requisito incumplido y peor que antes, tampoco con el CCB.
- Si algo no se ha podido leer, se dice; nunca se toma por vacío.
- Rama `claude/trusting-feynman-7n1m3n`; `CAMBIOS.md` en «Sin publicar»; la versión solo sube al fusionar con `main`.
- Pruebas: `npm run pruebas`, `node configuracion/build.mjs`, `node arquitectura/probar.mjs`.

## Review Focus

1. Límite con unidad desconocida («lb») o vacía: no se ofrece ni se toma por gramos → Tareas 1 y 2.
2. Requisitos ilegible a mitad de sincronizar: el límite y las ECO en espera no cambian → Tareas 3 y 5.
3. El requisito vuelve a revisión después de aprobado: sigue valiendo el último valor aprobado → Tarea 3.
4. El requisito se aprueba con menos de lo pedido: la ECO sigue en espera → Tarea 5.
5. Una ECO reduce un exceso ya existente, o varias ECO caben sueltas pero no juntas: la primera pasa; la segunda se detiene al ir a aplicarla → Tarea 5.

---

### Task 1: Unidades y probar los dos módulos juntos

**Files:** Create `app/motor/unidades.js`, `tests/motor/unidades.test.mjs`, `arquitectura/tests/e2e/consistencia.test.mjs`. Modify `arquitectura/probar.mjs`.

**Interfaces — Produces:**
- `aBase(valor, unidad) → { magnitud, valor, unidad } | null`; magnitud: `'masa' | 'volumen' | 'potencia' | 'energia' | 'tiempo'`.
- `deBase(valor, unidad) → number` (`NaN` si no la conoce).
- `probar.mjs` monta también Configuración: `node configuracion/build.mjs --sin-pruebas`, `modulo/` y `dist/modulo/index.html` en `app/modulos/configuracion/`.

- [ ] Prueba que falla: `aBase(12,'kg')` → masa 12000 g; `aBase(4.5,'L')` → volumen 0.0045 m³; `aBase(1,'cm³')` → 1e-6; `aBase(1.5,'h')` → tiempo 90 min; `aBase(2,'kWh')` → energia 2000; `aBase(5,'mW')` → potencia 0.005 y `aBase(5,'MW')` → 5e6; `aBase(3,'lb')`, `aBase(3,'')` y `aBase(NaN,'g')` → `null`; `deBase(860,'kg')` → 0.86.
- [ ] Comprobar que falla, implementar con una tabla `{ unidad: [magnitud, factor] }` y comprobar que pasa. Solo W y Wh distinguen mayúsculas en el prefijo.
- [ ] e2e: `page.modulo(6)` abre «Modular · Configuración» y `page.modulo(9)` Arquitectura, en el mismo proyecto y sin errores.
- [ ] Commit.

### Task 2: Requisitos publica sus límites

**Files:** Create `app/modulos/requisitos/js/limites.js`, `tests/requisitos/limites.test.mjs`. Modify `app/modulos/requisitos/js/publico.js`, `arquitectura/modulo/js/{trazas,presupuestos}.js`.

**Interfaces — Produces**, desde `publico.js`:
- `leerLimites(io, P) → Map<ref, { ref, id, titulo, texto, estado, rev, tipo, sistema, limites }> | null`; `sistema` es el código y cada límite `{ magnitud, dir, valor, unidad, original: { nombre, obj, unidad }, swap: bool }`; `magnitud` `null` si la unidad no se convierte.
- `num`, `MADUREZ`, `REDACCION_DEF`, `redaccionDe`.

- [ ] Pruebas que fallan: SWaP de 12 kg, 12 L y 2400 W da tres límites en base; un criterio «≤ 200 ms» da `magnitud:'tiempo'`; «≤ 3 lb» da `magnitud:null` con su original; sin almacén, `null`; no incluye eliminados.
- [ ] Implementar moviendo el cálculo de `limitesDe` de Arquitectura, que pasa a usar `leerLimites`; las formas `{ limite, swap }` que consume Presupuestos no cambian.
- [ ] `node arquitectura/probar.mjs tests/motor/manifiestos.test.mjs`: la prueba «solo importa de otro su API pública» pasa a verde. Lógica de Arquitectura: 292 sin fallos.
- [ ] Commit.

### Task 3: Límites vigentes

**Files:** Create `configuracion/modulo/js/limites.js` (sin DOM), `arquitectura/tests/arquitectura/limites-configuracion.test.mjs`. Modify `app/modulos/requisitos/js/limites.js` (`vigente`: el requisito si está Aceptado o Aprobado; si no, su revisión más alta con una decisión a Aceptado o Aprobado en `registro`, o guardada con ese estado; el contenido, de `revisiones[uid@rev]` o del propio requisito si no ha cambiado de revisión).

**Interfaces — Consumes:** `leerLimites`, que añade a cada entrada `vigente: { rev, limites } | null`. **Produces:**
- `CLAVES = { mtow_g: 'masa', volumenMax_m3: 'volumen', potenciaMax_w: 'potencia', autonomia_min: 'tiempo' }`.
- `candidatos(limites, clave) → [{ ref, id, titulo, estado, valor }]`.
- `vigentes({ limites, vinculos, enlaces, elementos }) → { aeronave: { [clave]: Tope }, nodos: { [codigo]: { masa_g?: Tope, volumen_m3?: Tope, potencia_w?: Tope } }, avisos }`, con `Tope = { ref, id, rev, valor, origen }`; `null` si no se ha leído Requisitos.

- [ ] Pruebas que fallan: 12 kg vigente → 12000 g; el requisito pasa a «En revisión» con 11 kg y sigue 12000; aprobado, reabierto con comentario y después editado, sigue 12000 (su revisión queda guardada como «En progreso»); sin ninguna revisión aprobada no hay tope y sale en `avisos`; eliminado → aviso; `limites === null` → `null`; la traza `req:sis/EPS` ↔ `cfg:E0021` manda sobre el código; sin traza vale el mismo código; dos requisitos para un sistema, el más estricto; «≤ 3 s» no es candidato a autonomía.
- [ ] Implementar, comprobar y commit.

### Task 4: El Trader asume los topes

**Files:** Modify `configuracion/src/js/{03-motor,05-store,07-barra-resumen,13-asistente,18-arbol}.js`, `configuracion/modulo/js/vertice.js`. Test `configuracion/test/{motor,arbol}.mjs`, `arquitectura/tests/e2e/consistencia.test.mjs`.

**Interfaces — Produces:**
- `VERTICE_CFG.topes() → vigentes(…) | null`, `VERTICE_CFG.candidatos(clave)`, `VERTICE_CFG.vincular(clave, ref|null)`.
- `Store.asumirLimites() → n`, por `guardarBase`, con la descripción «MTOW 5000 → 12000 g (UAV-L0-001 rev 3)»; `0` si ya coinciden.
- `ceder` se detiene en el tope del receptor y registra lo que falta.

- [ ] Pruebas jsdom que fallan: `asumirLimites` crea una sola LB y repetirlo no crea otra; conserva las ECO aplicadas y las ediciones del árbol sin publicar; bajar el MTOW por debajo de la masa activa T3; `ceder` y `autoTrading` no pasan del tope; una asignación escrita por encima se rechaza en árbol, asistente y CSV; el campo con requisito no se edita; sin permiso de edición no guarda y avisa.
- [ ] Implementar. Sin `VERTICE_CFG` el Árbitro independiente no cambia: sus 58 pruebas en verde.
- [ ] e2e: vincular la masa a `UAV-L0-001` pasa de 5000 a 12000 g; cambiar y aprobar el requisito cambia el límite al volver a Configuración. Commit.

### Task 5: Solicitar el cambio al requisito

**Files:** Modify `configuracion/src/js/{03-motor,05-store,07-barra-resumen,11-variaciones,15-registro}.js`, `configuracion/modulo/js/{vertice,publico}.js`, `configuracion/modulo/modulo.json`, `app/modulos/requisitos/js/{app,v-requisitos}.js`. Create `app/modulos/requisitos/js/solicitudes.js`, `tests/requisitos/solicitudes.test.mjs`. Test `configuracion/test/motor.mjs`, `consistencia.test.mjs`.

**Interfaces — Produces:**
- `valorar(deltas)` añade `requisitos: [{ ref, id, codigo, magnitud, limite, antes, necesario, origen }]`, los que quedarían incumplidos y peor que antes.
- Estados nuevos de la ECO en la cola: `EN_ESPERA` y `RECHAZADA_REQ`, con `item.solicitudes: [uid]`. `Store.aplicar` vuelve a valorar y no aplica si `requisitos` no está vacío.
- `Store.solicitar(item, motivo)`; mensaje `limite` («Solicitud de cambio de requisito», para requisitos): `{ tipo, eco, ref, magnitud, actual, necesario, unidad, motivo, origen }`.
- `solicitudes.js`: `solicitudesDe(mensajes, ref) → [...]` sin responder; `valorPedido(solicitud, unidad)`.
- Resumen: `reparto: [{ uid, codigo, nombre, masa_g, volumen_m3, decision }]`; `asignaciones` sin las que fija un requisito.
- `configuracion/publico.js`: `repartoDeSistema(resumen, enlaces, codigoSistema) → { masa_g, volumen_m3, elementos, decision } | null`.

- [ ] Pruebas que fallan en Configuración: una ECO que pasa de 12 kg da el requisito y el valor necesario y no se aplica, tampoco como CCB; una que baja de 13 a 12,5 kg sí se aplica; dos que caben sueltas y no juntas: la segunda se detiene; con el requisito aprobado por menos de lo pedido sigue en espera, y con lo pedido vuelve a `PENDIENTE`; al rechazar queda `RECHAZADA_REQ` con el motivo; Requisitos ilegible no cambia ningún estado; la sesión guardada conserva los estados.
- [ ] Pruebas que fallan en Requisitos: `valorPedido` da 4.35 para 4350 g en kg; «Preparar el cambio» solo toca el borrador; sin Configuración declarada no importa nada ni enseña nada.
- [ ] Implementar. Preparar, el Técnico; rechazar, el Técnico o el Responsable. El texto del mensaje `asignacion` deja de prometer una revisión aprobada.
- [ ] e2e del recorrido entero: ECO → solicitud → borrador → aprobación → ECO aplicada; y el rechazo. `npm run pruebas` en verde con los módulos inactivos. Commit.

### Task 6: Enseñar el reparto en Requisitos y Arquitectura

**Files:** Modify `arquitectura/modulo/js/{trazas,presupuestos,decisiones-ui,presupuestos-ui,app}.js`, `app/modulos/requisitos/js/v-requisitos.js`. Test `arquitectura/tests/arquitectura/presupuestos.test.mjs`, `consistencia.test.mjs`.

**Interfaces — Consumes:** `leerResumen` y `repartoDeSistema`. **Produces:** cada entrada de `leerRequisitos` gana `asignado: string[]` y `enConfiguracion: bool`.

- [ ] Pruebas que fallan: un requisito vinculado como autonomía tiene `limite: null` y sale en `swap`; un presupuesto suyo ya guardado se conserva, avisa «Ahora se reparte en Configuración» y no admite cambios salvo retirarlo; sin Configuración, todo como hoy.
- [ ] Implementar; el panel de trazas del requisito añade `'arquitectura'` solo si está declarada.
- [ ] La ficha del requisito enseña, bajo masa y volumen, lo asignado por Configuración y su decisión.
- [ ] e2e: el requisito y el ASR de masa enseñan límite y asignación; el requisito enseña el recurso que lo cubre. Commit.

### Task 7: Traer equipos de Arquitectura

**Files:** Modify `configuracion/src/js/18-arbol.js`, `configuracion/modulo/js/vertice.js`, `arquitectura/modulo/js/{publico,app}.js`. Test `configuracion/test/arbol.mjs`, `consistencia.test.mjs`.

**Interfaces — Produces:**
- `arquitectura/publico.js`: `recursos(io, P) → [{ ref, codigo, nombre, tipo, software }]`, sin retirados.
- `VERTICE_CFG.recursosSinElemento()`, `VERTICE_CFG.enlazarRecurso(uid, ref)`, `VERTICE_CFG.montarTrazas(el, uid)`.
- Resumen: cada elemento gana `masa_g` (o `null`).

- [ ] Pruebas que fallan: traer un recurso crea el elemento bajo el seleccionado, `HW_CUSTOM` o `SW_FW`, fuera del SWaP hasta completar sus datos; el árbol publicable no cambia; si la traza no se puede escribir, el elemento no se crea y se dice.
- [ ] Implementar, con el recuento informativo de elementos sin equipo y el panel de trazas (`arquitectura:recurso`, `requisitos:sistema`).
- [ ] e2e: traer un equipo, verlo en la ficha del recurso con su código y su masa; un recurso ya traído no se vuelve a ofrecer. Commit.

### Task 8: El CCB cita un ADR

**Files:** Modify `configuracion/src/js/{03-motor,07-barra-resumen,15-registro}.js`, `configuracion/modulo/js/vertice.js`, `arquitectura/modulo/js/{publico,decisiones-ui}.js`. Test `configuracion/test/registro.mjs`, `consistencia.test.mjs`.

**Interfaces — Produces:**
- `arquitectura/publico.js`: `adrAceptados(io, P) → [{ id, titulo }]`.
- `disposicion({ cambiaArquitectura, adr })`; el registro guarda `datos.adr`.
- Resumen: `disposiciones: [{ fecha, nivel, nota, adr, por }]`, las últimas 100.

- [ ] Pruebas que fallan: «sí» sin ADR no registra y sigue bloqueado; «sí» con ADR registra y lo guarda; «no» registra con `adr: null`; sin Arquitectura no pregunta; quien no es del CCB sigue sin poder.
- [ ] Implementar; el ADR enseña quién lo citó y cuándo. e2e del recorrido. Commit.

### Task 9: Ejemplo, documentos y revisión final

**Files:** Modify `configuracion/{manual,README}.md`, `arquitectura/README.md`, `CAMBIOS.md`, `CLAUDE.md`, demo de Configuración en Modular.

- [ ] La demo en Modular enlaza `req:sis/EPS` ↔ ENE y trae el MTOW vinculado a `UAV-L0-001` y una ECO que no cabe en `EPS-L1-001`, para ver la solicitud.
- [ ] Corregir en `manual.md` «Requisitos SWaP gestionados» y la tabla de módulos; en los README, tachar lo resuelto y dejar para la activación que Requisitos atienda los mensajes `limite` y `asignacion` (hoy el manifiesto no puede declarar tipos de un módulo ausente).
- [ ] Todo en verde, en partes paralelas: `npm run pruebas`, `npm run e2e`, 58 y las nuevas del Árbitro, lógica y e2e de Arquitectura, `consistencia`.
- [ ] Revisión del cambio completo contra el diseño y el Review Focus; corregir lo importante con prueba primero. Commit y push.
