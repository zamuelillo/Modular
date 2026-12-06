# Costes fase 2: reparto en el tiempo — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** que el presupuesto se reparta día a día y el VP salga de ese reparto. Las horas se valoran cada día con la tarifa vigente ese día, y las líneas de importe llevan un perfil de reparto. Además, la línea base de coste la puede fijar también el Responsable.

**Arquitectura:**
- Un módulo nuevo `reparto.js` reparte cada línea en los días hábiles de su actividad. Usa el calendario y los tramos que ya publica Planificación.
- `presupuesto.js` (BAC) e `indicadores.js` (VP, curva y meses) consumen ese reparto.
- La línea base congela las líneas, las tarifas y el calendario, y recalcula el reparto con sus fechas. Las líneas base antiguas, sin líneas, siguen con el reparto uniforme actual.
- `laborableEn` y `diasDe` pasan a `calendario.js`, que comparten los tres módulos.

**Tecnología:** JavaScript ES modules sin dependencias, node:test y Playwright (tests/e2e).

**Spec:** no hay documento de diseño aparte. Las decisiones están en «Decisiones» (abajo) y parten de la conversación del 6 de diciembre de 2026 y de `docs/manuales/costes.md` (fase 1, línea base e incurridos).

## Decisiones

1. **Permisos de la línea base.** El Administrador y el Responsable de Costes fijan la línea base de coste y eligen con cuál mide el cuadro (`puede()`). Borrarla sigue siendo solo del Administrador.
2. **Horas.** Las horas de una línea (las de la actividad completa) se reparten por igual en los días hábiles de la actividad: con tramos, solo los días de tramo; con el calendario laboral de Planificación. Cada día se valora con la tarifa vigente ese día; una tarifa por día cuenta horas/8. Si algún día de la actividad no tiene tarifa vigente, la línea queda sin importe y la incidencia da la primera fecha sin tarifa. Desaparece el aviso «la tarifa cambia durante la actividad».
3. **Perfiles de las líneas de importe** (campo `perfil`; si falta, `uniforme`):
   - `uniforme`: por igual en los días hábiles de la actividad;
   - `inicio`: todo el primer día hábil;
   - `fin`: todo el último día hábil;
   - `fecha`: todo en `fechaReparto`. Si ese día no es laborable, pasa al siguiente laborable. Puede caer fuera de las fechas de la actividad (anticipos, pagos finales), y entonces la línea lo indica en una nota informativa.

   Las líneas de horas son siempre uniformes.
4. **Céntimos exactos.** La suma de los días de una línea es exactamente su importe. El resto del redondeo va a los primeros días (1.000 € en 3 días: 333,34 + 333,33 + 333,33).
5. **Línea base.** Al fijarla se congelan, por actividad, las líneas de presupuesto (`lineas`); en la línea base, las tarifas de los códigos usados (`tarifas`, con todos sus tramos) y el calendario del resumen de Planificación en ese momento (`calendario`). El BAC de cada actividad se calcula con las fechas de la línea base, no con las actuales. Una línea base sin `lineas` (fijada antes de esta fase) reparte su `bac` uniforme en sus días, como ahora.
6. **VP.** El VP a la fecha de corte es la suma de los días repartidos hasta el corte, incluido. La curva es el acumulado por día hábil del calendario.
7. **Por meses.** Una tabla nueva en el Resumen: mes, VP del mes, VP acumulado, CR del mes, CR acumulado. Los meses van desde el primero con VP o CR hasta el último con VP.

## Restricciones globales

- Rama `main`, línea 2.0.x. Los cambios van en «Sin publicar» de `CAMBIOS.md`. No se sube la versión en este plan.
- Pruebas: `npm run pruebas`, `node --test tests/e2e/costes.test.mjs tests/e2e/modulos.test.mjs` y, al final, `npm run e2e`. Comprobaciones: `python3 herramientas/aplicar-csp.py --comprobar` y `python3 herramientas/manuales.py` (y `--comprobar`) si cambian los manuales.
- Importes en céntimos enteros en los cálculos y euros en lo que se devuelve. Sin dependencias del DOM en `calendario.js`, `reparto.js`, `presupuesto.js`, `indicadores.js` ni `lineabase.js`.
- Los textos de la interfaz y los manuales van en español.
- Los commits terminan con las líneas `Co-Authored-By` y `Claude-Session` de la sesión. No se fuerza nunca un push.

## Revisión: puntos de atención

1. **Hueco de tarifa a mitad de actividad**: la línea queda sin importe, con la fecha concreta, y la actividad y sus nodos salen como incompletos (Tarea 2).
2. **Actividad sin ningún día hábil** (todo festivos): sin importe e incidencia «sin días hábiles», sin dividir por cero (Tarea 2).
3. **Perfil `fecha` sin `fechaReparto`**: sin importe e incidencia (Tarea 2).
4. **Línea base antigua sin `lineas`**: el cuadro sigue funcionando con el reparto uniforme de su `bac` (Tarea 4).
5. **Redondeo**: la suma de los días es igual al importe de la línea y el VP al final es igual al BAC (Tareas 2 y 4).

---

### Tarea 1: el Responsable fija y elige la línea base

**Ficheros:**
- Modificar: `app/modulos/costes/js/vistas.js` (`htmlLineasBase`: parámetro `esAdmin` → `puede`, y nuevo `puedeBorrar`).
- Modificar: `app/modulos/costes/js/app.js` (llamada a `htmlLineasBase` con `puede: puede(), puedeBorrar: esAdmin()`; los manejadores `fijar-lb` y `usarLb` comprueban `puede()` y `borrarLb` comprueba `esAdmin()`).
- Modificar: `docs/manuales/costes.md`, `docs/manual-usuario.md` y `CAMBIOS.md` («la fija el Administrador o el Responsable»).
- Prueba: `tests/e2e/costes.test.mjs`.

**Interfaces:**
- Produce: `htmlLineasBase({ lbs, activa, planLbs, coh, edt, puede, puedeBorrar })`.

- [ ] **Paso 1: prueba que falla.** En `tests/e2e/costes.test.mjs`, test `'Costes: el Responsable fija la línea base; borrarla es del Administrador'`:
  - en Planificación, `guardarLineaBase('Revisión PDR')` y esperar 5 s;
  - abrir `modulos/costes/index.html?usuario=DEMO%5Ceva` y pulsar Presupuesto;
  - elegir «Revisión PDR» en `#lb-plan` y pulsar `#fijar-lb`;
  - comprobar que aparece `#tabla-lb tr.activa` y que `#tabla-lb [data-borrar-lb]` cuenta 0.
- [ ] **Paso 2:** `node --test tests/e2e/costes.test.mjs`. Resultado esperado: falla porque `#lb-plan` no existe para eva.
- [ ] **Paso 3:** implementar los cambios de los ficheros anteriores y actualizar el texto de ayuda de la tarjeta: «La fijan el Administrador o el Responsable».
- [ ] **Paso 4:** `node --test tests/e2e/costes.test.mjs`. Resultado esperado: todos pasan.
- [ ] **Paso 5:** commit «Costes: el Responsable también fija la línea base de coste».

### Tarea 2: reparto de una línea en el tiempo

**Ficheros:**
- Crear: `app/modulos/costes/js/calendario.js`. Mover aquí `laborableEn(cal)` y `diasDe(a, lab)` desde `indicadores.js`, que los reexporta para no romper las importaciones actuales.
- Crear: `app/modulos/costes/js/reparto.js`.
- Prueba: `tests/costes/reparto.test.mjs`; añadirla a `"pruebas"` de `package.json` si el patrón `tests/costes/*.test.mjs` no la cubre.

**Interfaces:**
- Produce:
  - `calendario.js`: `laborableEn(cal) -> (fecha) => boolean` y `diasDe({ inicio, fin, tramos? }, lab) -> string[]` (ordenados y sin repetir).
  - `reparto.js`:
    - `PERFILES = ['uniforme', 'inicio', 'fin', 'fecha']`;
    - `repartoLinea(l, act, tarifas, lab) -> { importe: number|null, incidencia: string|null, nota: string|null, dias: Array<[fecha, céntimos]> }`;
    - `repartoActividad(lineas, act, tarifas, lab) -> { lineas: Array<l & {importe, incidencia, nota}>, c: céntimos, incompleto: boolean, diario: Map<fecha, céntimos> }`.

  `act` es `{ inicio, fin, tramos? }`. Una línea sin importe aporta `dias: []`.

- [ ] **Paso 1: pruebas que fallan** en `tests/costes/reparto.test.mjs`. Datos: tarifa `ING` hora a 50 € hasta 2026-12-31 y a 60 € desde 2027-01-01; tarifa `TALLER` día a 320 €; actividad del 2026-12-28 al 2027-01-08 con el calendario `{ noLaborables: ['2027-01-06'] }`, que da 9 días hábiles.
  - `'reparto: horas con la tarifa de cada día'`: 90 h dan 10 h al día; 4 días a 50 € y 5 a 60 €, importe 5.000; `dias.length === 9`; `dias[0]` es `['2026-12-28', 50000]`; incidencia `null`.
  - `'reparto: tarifa por día cuenta horas/8'`: `TALLER` con 72 h son 8 h al día, 320 € al día e importe 2.880.
  - `'reparto: hueco de tarifa a mitad de actividad → sin importe con la fecha'`: tarifa `X` hasta 2026-12-31 y desde 2027-01-05. Resultado: `importe === null` y la incidencia contiene `'2027-01-04'`.
  - `'reparto: perfiles de importe'`, con 1.000 €:
    - `uniforme` da 9 días cuya suma es exactamente 100000 céntimos, con el primer día a 11112;
    - `inicio` da `[['2026-12-28', 100000]]`;
    - `fin` da `[['2027-01-08', 100000]]`;
    - `fecha` con `fechaReparto: '2027-01-06'` pasa a `'2027-01-07'` (festivo); con `'2027-02-15'`, `nota` no es null y el importe se mantiene;
    - `fecha` sin `fechaReparto` da `importe === null`.
  - `'reparto: actividad sin días hábiles'`: del 2027-01-06 al 2027-01-06 con ese festivo da `importe === null` e incidencia `/días hábiles/`.
  - `'reparto: con tramos, solo los días de tramo'`: tramos `[['2026-12-28','2026-12-29'],['2027-01-07','2027-01-08']]` y 1.000 € uniforme dan 4 días de 25000.
  - `'reparto: actividad suma sus líneas por día'`: una línea de horas y otra de importe en `repartoActividad`. `c` es la suma de los importes, `diario.get('2026-12-28')` es la suma de los dos repartos ese día, e `incompleto` vale `true` si una de las líneas no tiene importe.
- [ ] **Paso 2:** `node --test tests/costes/reparto.test.mjs`. Resultado esperado: falla porque el módulo no existe.
- [ ] **Paso 3:** implementar `calendario.js` y `reparto.js`. Reparto uniforme en céntimos: `base = floor(c / n)` y los `c − base·n` primeros días llevan un céntimo más. Las horas se reparten por igual (`horas / n` por día) y se valoran por día con `Math.round`; el importe es la suma de los días.
- [ ] **Paso 4:** `node --test tests/costes/*.test.mjs`. Resultado esperado: todos pasan (las pruebas existentes de indicadores siguen importando de `indicadores.js`).
- [ ] **Paso 5:** commit «Costes: reparto de cada línea en los días hábiles (tarifa de cada día, perfiles de importe)».

### Tarea 3: el BAC sale del reparto

**Ficheros:**
- Modificar: `app/modulos/costes/js/presupuesto.js`. `importeLinea` y `bac` usan `reparto.js`.
- Modificar: `app/modulos/costes/js/app.js`:
  - `bac(X.edt, X.doc.partidas, X.doc.tarifas, X.resPlan?.calendario)`;
  - en `pintarActividad`, `importeLinea(l, X.doc.tarifas, act, laborableEn(X.resPlan?.calendario))`.
- Prueba: `tests/costes/presupuesto.test.mjs`.

**Interfaces:**
- Consume: `repartoActividad` y `repartoLinea` (Tarea 2) y `laborableEn` (`calendario.js`).
- Produce:
  - `importeLinea(l, tarifas, act, lab) -> { importe, incidencia, nota }`;
  - `bac(edt, partidas, tarifas, cal = null)`, con las mismas salidas que ahora más `porActividad.get(id).diario: Map<fecha, céntimos>`.

- [ ] **Paso 1: pruebas que fallan.**
  - Sustituir `'presupuesto: la tarifa cambia durante la actividad → se valora al inicio y se avisa'` por `'presupuesto: la tarifa cambia durante la actividad → cada día con la suya'`: la actividad cruza el cambio de 50 € a 60 €, el importe es la mezcla por días y la incidencia es `null`.
  - Adaptar el resto de llamadas a `importeLinea(l, tarifas, act)`.
  - Añadir `'presupuesto: BAC con el calendario de Planificación'`: un festivo dentro de la actividad no cambia el importe de una línea de importe uniforme, pero sí el de una de horas que cruza un cambio de tarifa.
- [ ] **Paso 2:** `node --test tests/costes/presupuesto.test.mjs`. Resultado esperado: falla.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** `npm run pruebas` y `node --test tests/e2e/costes.test.mjs`. Resultado esperado: todo pasa. El texto de la ventana de la actividad dirá: «Las horas son las de la actividad completa; se reparten en sus días hábiles y cada día se valora con su tarifa».
- [ ] **Paso 5:** commit «Costes: el BAC sale del reparto diario».

### Tarea 4: VP del reparto, línea base congelada y meses

**Ficheros:**
- Modificar: `app/modulos/costes/js/lineabase.js`.
- Modificar: `app/modulos/costes/js/indicadores.js`.
- Modificar: `app/modulos/costes/js/app.js` (llamada a `fijarLineaBase` con el sexto argumento).
- Pruebas: `tests/costes/lineabase.test.mjs` y `tests/costes/indicadores.test.mjs`.

**Interfaces:**
- Consume: `repartoActividad` (Tarea 2) y `bac(..., cal)` (Tarea 3).
- Produce:
  - `fijarLineaBase(lbPlan, edt, totales, ident, ahora, { partidas, tarifas, calendario })`. Cada actividad lleva además `lineas` (copia de las partidas). La línea base lleva `tarifas` (solo los códigos usados) y `calendario`. El `bac` de cada actividad se calcula con las fechas de la línea base. Las comprobaciones de `incompleto` y `sin-fechas` se hacen con esas fechas.
  - `indicadores(...)` añade `meses: Array<{ mes, pv, pvAcum, ac, acAcum }>`. `ac` y `acAcum` son `null` sin costes incurridos.

- [ ] **Paso 1: pruebas que fallan.**
  - `lineabase.test.mjs`, `'línea base: congela líneas, tarifas y calendario, y valora con sus fechas'`: si la línea base de Planificación adelanta una actividad al tramo de la tarifa antigua, `lb.actividades.A1.bac` usa la tarifa antigua y no la actual. Además, `lb.tarifas` solo trae los códigos usados y `lb.calendario` es el del resumen.
  - `indicadores.test.mjs`:
    - `'indicadores: VP del reparto (perfil inicio)'`: una línea `inicio` de 1.000 € hace que el VP en su primer día sea 1.000;
    - `'indicadores: línea base antigua sin líneas reparte su BAC uniforme'`: con el objeto `LB` actual, sin `lineas`, se mantiene el resultado de hoy (VP 930 a 13 de enero);
    - `'indicadores: al final del plan el VP es el BAC'`;
    - `'indicadores: tabla por meses'`, con dos meses: `pvAcum` del último es igual al BAC y `acAcum` igual al CR.
- [ ] **Paso 2:** `node --test tests/costes/*.test.mjs`. Resultado esperado: fallan esas pruebas.
- [ ] **Paso 3:** implementar.
  - En `indicadores`, `porAct` toma `diario` de una de tres fuentes:
    1. con línea base y `lineas`: `repartoActividad(lbAct.lineas, lbAct, lb.tarifas, laborableEn(lb.calendario))`;
    2. con línea base sin `lineas`: el reparto uniforme de `lbAct.bac` en `diasDe`;
    3. sin línea base: `totales.porActividad.get(id).diario`.
  - El VP es la suma del diario hasta el corte.
  - La curva recorre los días hábiles del calendario, más cualquier fecha con importe, desde el primero hasta el último.
- [ ] **Paso 4:** `npm run pruebas`. Resultado esperado: todo pasa.
- [ ] **Paso 5:** commit «Costes: VP del reparto diario, línea base que congela líneas y tarifas, y meses».

### Tarea 5: interfaz de perfiles y tabla por meses

**Ficheros:**
- Modificar: `app/modulos/costes/js/vistas.js`.
  - `htmlActividad`: en las líneas de importe, `<select data-c="perfil">` con Uniforme, Al inicio, Al final y En una fecha, más `<input type="date" data-c="fechaReparto">` visible solo con `fecha`. La nota se muestra bajo el importe.
  - `htmlResumen`: tarjeta `#meses` con una tabla de filas `tr[data-mes]` y las columnas Mes, VP del mes, VP acumulado, CR del mes y CR acumulado.
- Modificar: `app/modulos/costes/js/app.js`. `leerBorrador` lee `perfil` y `fechaReparto`, y no guarda `perfil` cuando es `uniforme`.
- Modificar: `app/modulos/costes/index.html` (estilos mínimos de `#meses` en la misma línea que `#cierres`).
- Prueba: `tests/e2e/costes.test.mjs`.

- [ ] **Paso 1: prueba que falla.** Test `'Costes: perfil de reparto de una línea y tabla por meses'`:
  - en `AERO-FUS-T3`, añadir un importe de 3.000 € con perfil «En una fecha» el 2026-09-15 y guardar;
  - en el Resumen con corte 2026-09-30, el VP del mes 2026-09 sube 3.000 € respecto al valor anterior;
  - `#meses tr[data-mes]` tiene al menos 3 filas.
- [ ] **Paso 2:** `node --test tests/e2e/costes.test.mjs`. Resultado esperado: falla.
- [ ] **Paso 3:** implementar.
- [ ] **Paso 4:** `node --test tests/e2e/costes.test.mjs tests/e2e/modulos.test.mjs`. Resultado esperado: todo pasa, sin errores de consola.
- [ ] **Paso 5:** commit «Costes: perfil de reparto en las líneas de importe y tabla por meses».

### Tarea 6: manuales, cambios y revisión visual

**Ficheros:** `docs/manuales/costes.md`, `docs/manual-usuario.md` (9 ter), `CAMBIOS.md` («Sin publicar») y el tutorial de `app.js`.

- [ ] **Paso 1:** documentar:
  - en «Presupuesto», que las horas se reparten por días con la tarifa de cada día;
  - los perfiles de reparto;
  - en «Resumen», la tabla por meses y la nueva definición del VP;
  - en «Línea base», que congela líneas, tarifas y calendario.

  Quitar la «Aproximación de esta fase».
- [ ] **Paso 2:** `python3 herramientas/manuales.py && python3 herramientas/manuales.py --comprobar` y `python3 herramientas/aplicar-csp.py --comprobar`. Resultado esperado: «al día».
- [ ] **Paso 3:** `npm run pruebas` y `npm run e2e` (en segundo plano). Resultado esperado: todo pasa.
- [ ] **Paso 4:** capturas (claro, oscuro y 400 px, sin desbordamiento horizontal) y artefacto de revisión regenerado.
- [ ] **Paso 5:** commit y push «Costes fase 2: manuales y cambios».
