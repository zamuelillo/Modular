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
- Solo se aplica un límite de un requisito Aprobado o Aceptado.
- Si algo no se ha podido leer, se dice; nunca se toma por vacío.
- Rama `claude/trusting-feynman-7n1m3n`; `CAMBIOS.md` en «Sin publicar»; la versión solo sube al fusionar con `main`.
- Pruebas: `npm run pruebas`, `node configuracion/build.mjs`, `node arquitectura/probar.mjs`.

## Review Focus

1. Límite con unidad desconocida («lb», «slug») o vacía: no se ofrece ni se toma por gramos → Tareas 1 y 2.
2. Requisitos ilegible a mitad de sincronizar: «sin leer», nunca «perdido» → Tarea 3.
3. Aplicar un límite con ECO aplicadas o que ya no cabe: ECO conservadas y escalado normal → Tarea 4.
4. El código de un sistema cambia, o dos elementos enlazan el mismo sistema: manda la traza; con dos se suman y se dice → Tarea 5.
5. Dos personas traen el mismo recurso a la vez: dos elementos, ambos visibles y enlazados; nada se pierde → Tarea 7.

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

### Task 3: Estado de los vínculos

**Files:** Create `configuracion/modulo/js/limites.js` (sin DOM), `arquitectura/tests/arquitectura/limites-configuracion.test.mjs`.

**Interfaces — Consumes:** `leerLimites`. **Produces:**
- `CLAVES = { mtow_g: 'masa', volumenMax_m3: 'volumen', autonomia_min: 'tiempo' }`.
- `candidatos(limites, clave) → [{ ref, id, titulo, estado, rev, valor }]` (≤ en masa y volumen, ≥ en autonomía).
- `estadoVinculo(clave, ref, valorActual, limites) → { estado: 'al-dia'|'cambiado'|'sin-aprobar'|'perdido'|'sin-leer', valor, id, rev }`.

- [ ] Pruebas que fallan, una por estado de la tabla del diseño, más: `limites === null` → `sin-leer`; 12 kg y 12000 g → `al-dia` (tolerancia relativa 1e-9); un requisito con dos límites de la misma magnitud usa el más estricto; un plazo «≤ 3 s» no es candidato a autonomía.
- [ ] Implementar, comprobar y commit.

### Task 4: Tomar, aplicar y pedir cambio en Configuración

**Files:** Modify `configuracion/src/js/{05-store,13-asistente,18-arbol}.js`, `configuracion/modulo/js/vertice.js`, `configuracion/modulo/modulo.json`. Test `configuracion/test/arbol.mjs`, `arquitectura/tests/e2e/consistencia.test.mjs`.

**Interfaces — Produces:**
- `VERTICE_CFG.limites() → { [clave]: { ref, estado, valor, id, rev } }`, `VERTICE_CFG.candidatos(clave)`, `VERTICE_CFG.vincular(clave, ref|null)`, `VERTICE_CFG.pedirCambio(clave, motivo)`.
- `Store.aplicarLimites(claves) → n`, por `guardarBase` con la descripción «MTOW 5000 → 12000 g (UAV-L0-001 rev 3)».
- Mensaje `limite` («Petición de cambio de límite», para requisitos) en el manifiesto.
- En el resumen: `limites: { [clave]: { ref, valor, estado } }`.

- [ ] Pruebas jsdom que fallan: `aplicarLimites` crea una LB con esa descripción y conserva las ECO aplicadas; bajar el MTOW por debajo de la masa activa T3 y bloquea; un campo vinculado sale de solo lectura en el árbol y en el asistente; un cambio de límite no pisa ediciones del árbol sin publicar.
- [ ] Implementar. Sin `VERTICE_CFG` el Árbitro independiente no cambia: 58 pruebas anteriores en verde.
- [ ] e2e: vincular el MTOW a `UAV-L0-001`, ver 5000 → 12000, aplicar y leer `resumen.json`; pedir cambio deja un mensaje `limite` en el buzón de Requisitos; con rol Revisor no hay botones.
- [ ] Commit.

### Task 5: Publicar el reparto y enseñarlo en Requisitos

**Files:** Modify `configuracion/modulo/js/{vertice,publico}.js`, `app/modulos/requisitos/js/{app,v-requisitos}.js`. Create `app/modulos/requisitos/js/reparto.js`, `tests/requisitos/reparto.test.mjs`.

**Interfaces — Produces:**
- Resumen: `reparto: [{ uid, codigo, nombre, masa_g, volumen_m3, decision }]`; `asignaciones` sin las claves L0 vinculadas.
- `configuracion/publico.js`: `repartoDeSistema(resumen, enlaces, codigoSistema) → { masa_g, volumen_m3, elementos, decision } | null`.
- `reparto.js`: `leerReparto(io, P) → fn(codigoSistema) | null` y `diferencia(asignado, unidad, base) → { texto, valor, difiere }`.

- [ ] Pruebas que fallan: sin Configuración declarada, `leerReparto` da `null` y no importa nada; la traza `req:sis/EPS` ↔ `cfg:E0021` manda sobre el código; sin traza vale el mismo código; dos elementos para un sistema se suman y salen los dos; 860 g frente a «0.86» kg no difiere; frente a «4.2» kg difiere y propone 0.86.
- [ ] Implementar el aviso bajo `#calc-weight` y `#calc-size`, y «Usar este valor», que escribe en el borrador.
- [ ] El texto del mensaje `asignacion` pasa a: «Compruébalo en los requisitos de cada sistema». Un cambio que solo aplica límites de requisitos se anota con nivel `REQ`, no `CCB`.
- [ ] e2e: el requisito de EST enseña el valor del Trader, el botón rellena el borrador y no guarda; `npm run pruebas` en verde con los módulos inactivos.
- [ ] Commit.

### Task 6: Arquitectura enseña el reparto y respeta la autonomía

**Files:** Modify `arquitectura/modulo/js/{trazas,presupuestos,decisiones-ui,presupuestos-ui,app}.js`, `app/modulos/requisitos/js/v-requisitos.js`. Test `arquitectura/tests/arquitectura/presupuestos.test.mjs`, `consistencia.test.mjs`.

**Interfaces — Consumes:** `leerResumen` y `repartoDeSistema`. **Produces:** cada entrada de `leerRequisitos` gana `asignado: string[]` y `enConfiguracion: bool`.

- [ ] Pruebas que fallan: un requisito vinculado como autonomía tiene `limite: null` y sale en `swap`; un presupuesto suyo ya guardado se conserva, avisa «Ahora se reparte en Configuración» y no admite cambios salvo retirarlo; sin Configuración, todo como hoy.
- [ ] Implementar; el panel de trazas del requisito añade `'arquitectura'` solo si está declarada.
- [ ] e2e: el ASR de masa enseña límite y asignación; el requisito enseña el recurso que lo cubre. Commit.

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

- [ ] La demo en Modular enlaza `req:sis/EPS` ↔ ENE y propone el vínculo de la masa, sin aplicarlo.
- [ ] Corregir en `manual.md` «Requisitos SWaP gestionados» y la tabla de módulos; en los README, tachar lo resuelto y dejar para la activación que Requisitos atienda los mensajes `limite` y `asignacion` (hoy el manifiesto no puede declarar tipos de un módulo ausente).
- [ ] Todo en verde, en partes paralelas: `npm run pruebas`, `npm run e2e`, 58 y las nuevas del Árbitro, lógica y e2e de Arquitectura, `consistencia`.
- [ ] Revisión del cambio completo contra el diseño y el Review Focus; corregir lo importante con prueba primero. Commit y push.
