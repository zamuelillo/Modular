# Roadmap: hitos, ventanas de oportunidad y datos reales de los módulos (Vértice 2.0.x)

## Para qué

Roadmap muestra cómo se integran capacidades nuevas en **iteraciones** (incrementos).
Que algo entre en una iteración depende de tres cosas:

- las **decisiones** con punto de no retorno (PNR);
- las **ventanas de oportunidad** de las infraestructuras en las que se hacen los ensayos de V&V y de calificación;
- la **ejecución del desarrollo** de los componentes.

Si algo no entra en una iteración, hay que **decidir** si pasa a la siguiente.

Hoy el escenario se carga a mano. Sus datos de fallo, retraso y TRL no saben nada de lo que pasa en Planificación, V&V
o Calificación. Las trazas `road:<id>` solo sirven para navegar.

Además:

- La PBS controla los productos **en desarrollo**. Roadmap tiene que cubrir también las **evoluciones futuras**, que aún
  no están en la PBS.
- Las ventanas **se mueven** cuando cambian las disponibilidades.
- La **calificación** de componentes y de sistema son hitos del roadmap que también dependen de ventanas.

## Objetivos

- Para cada hito (incremento, componente calificado, calificación del sistema): fecha más temprana posible, comparada
  con su fecha objetivo, y estado **entra / en riesgo / no entra / cumplido**, con la cadena de causas.
- Infraestructuras con **varias ventanas**, cada una con fecha planificada y fecha actual, estado e historial de
  movimientos con motivo.
- **Decisión de iteración** cuando algo no entra: pasar al hito siguiente, mantener con riesgo o sacar del plan. La toma
  el Responsable, con motivo, y queda registrada.
- **Real y previsto**: lo enlazado con la PBS, V&V o Calificación usa sus datos en vivo; lo no enlazado (evolución
  futura) usa las estimaciones de Roadmap. Se ve qué es cada cosa.
- **Novedades sin revisar**: si un dato real o una ventana movida cambia el estado de un hito, se marca hasta que el
  Responsable lo revisa o decide.

## No objetivos

- Que Roadmap escriba en otros módulos. Solo lee sus resúmenes y las trazas.
- Costes (Roadmap sigue sin costes).
- Planificar recursos o personas de las infraestructuras más allá de cuántos ensayos caben en una ventana.
- Sustituir la simulación de SinerMap: sigue como «¿y si…?» por encima, sin guardarse.

## Antiobjetivos (sería un fracaso aunque funcione)

- Que un hito cambie de plan **sin que nadie lo decida**. Los datos reales cambian el estado, nunca el contenido de un
  hito.
- Que no se distinga lo real de lo previsto.
- Que un escenario sin PBS, sin V&V o sin Calificación deje de funcionar: todo debe funcionar solo con lo previsto.

## Enfoques

1. **Lectura en vivo** (elegido, con la marca del 2). Roadmap lee los resúmenes de los demás módulos y las trazas al
   abrir y periódicamente. La evaluación se calcula y no se guarda; solo se guardan las decisiones y lo revisado.
2. **Actualizar desde el proyecto**: un botón que lista los cambios detectados y el Técnico los acepta en el escenario.
   Da control, pero se olvida y Roadmap queda desfasado. Se toma de aquí la **marca de novedad sin revisar**.
3. **Avisos por el buzón** desde Planificación y V&V. Descartado: obliga a tocar cada módulo, genera ruido y duplica lo
   que ya publican los resúmenes.

## Diseño

### Cadena

```
Componente listo ─► Ensayo en una ventana de su infraestructura ─► Resultado ─► Hito (calificación / incremento)
(PBS o estimado)    (primera ventana en la que cabe tras estar listo)  (V&V o supuesto)  (+ PNR y ruta, + hitos requeridos)
```

- Un componente que llega tarde **pierde la ventana**: su ensayo va a la siguiente ventana en la que cabe.
- Un ensayo real con fallo necesita repetirse, en una ventana posterior a su última ejecución.
- Un hito puede **requerir otros hitos**. Por ejemplo, «SQUALL Bloque 1» requiere «INS calificada», que requiere el
  ensayo de calificación en el SIL.

### Modelo (en `roadmap/roadmap.json`)

Escenario (`escenario`), con cambios en tablas que ya existen:

- `infraestructuras[].ventanas: [{ id, inicioPlan, finPlan, inicio, fin, estado, paralelos, historial }]`
  - `estado`: `'prevista' | 'confirmada' | 'cancelada'`.
  - `paralelos`: ensayos simultáneos; por defecto 1.
  - `historial`: `[{ ts, por, de:{inicio,fin}, a:{inicio,fin}, motivo }]`.
  - **Migración**: `fechaDisponible`, `duracionMeses` y `retrasoMeses` se convierten en la ventana `V1`. El plan va de
    `fechaDisponible` a `fechaDisponible + duracionMeses`; la fecha actual se desplaza `retrasoMeses`. `iocFamilias` se
    mantiene solo para escenarios sin hitos ni ensayos (compatibilidad con el cálculo actual).
- `nodos[]` añade:
  - `evolucionaDe` (id de nodo): evoluciones futuras de un nodo en desarrollo, p. ej. `N-EOIR-2` evoluciona de `N-EOIR`.
  - `fechaLista` (opcional): estimación de cuándo está listo para ensayar.
- `incrementos[]` pasa a ser la tabla de **hitos**:
  - `tipo` añade `'calificacion-componente'` y `'calificacion-sistema'`.
  - Nuevos campos: `requiere` (ids de hitos), `ensayos` (ids de ensayo) y `nodo` (para la calificación de componente).
  - `fecha` es la fecha objetivo.
- Tabla nueva `ensayos` (ensayos previstos): `{ id, nombre, infra, nodo, duracionSemanas, tipo }`.
  - `tipo`: `'desarrollo' | 'calificacion' | 'sistema'`.
  - Mientras no hay actividad de V&V enlazada, el ensayo es previsto.

Fuera del escenario (`doc.iteracion`), para que «Reiniciar simulación» no lo borre:

- `decisiones: [{ id, hito, elemento, accion, destino, motivo, por, ts, huella }]`
  - `elemento`: capacidad, nodo o ensayo.
  - `accion`: `'pasar' | 'mantener' | 'sacar'`.
- `revisado: { <hitoId>: huella }`.
  - La **huella** es el estado del hito más las claves de sus causas. Una huella distinta de la revisada es una
    **novedad**.

Efectos de cada acción:

- **Pasar**: quita el elemento del hito y lo añade a `destino`, que tiene que ser un hito posterior de la misma familia.
- **Sacar**: lo quita.
- **Mantener**: no cambia el contenido y deja la huella como revisada, con el riesgo aceptado.

### Evaluación (función pura, sin DOM)

`evaluar(escenario, reales, { hoy })` devuelve, por hito, `{ estado, fechaPosible, causas[], origen }` y, por ensayo,
`{ ventana, inicio, fin, origen }`.

1. **Componente listo** (`nodo`):
   - Real: fecha de fin del nodo de la PBS enlazado por traza (`road:N-x ↔ plan:<nodo>`); si el avance es 100 %, ya
     está.
   - Previsto: `fechaLista`, o si no `hoy + max(0, trlRequerido − trl) × mesesPorTRL`.
   - Si el nodo está en fallo en la simulación, se aplica su retraso como hoy.
2. **Ensayo**: el inicio más temprano es la fecha de componente listo de su nodo. Se coloca en la primera ventana no
   cancelada de su infraestructura donde cabe `duracionSemanas` sin superar `paralelos`. Los ensayos se procesan por
   inicio más temprano y, a igualdad, por fecha objetivo del hito que sirven.
   - Real, si hay una actividad de V&V enlazada (`vv:<act> ↔ road:E-x`, o la actividad enlazada directamente con la
     infraestructura):
     - con última ejecución OK, está cumplido en su fecha;
     - con última ejecución en fallo, se vuelve a colocar después de esa ejecución;
     - sin ejecuciones, se coloca como previsto.
   - Si no cabe en ninguna ventana, causa «sin ventana».
3. **Hito**: la fecha posible es el máximo de:
   - las fechas posibles de los hitos que requiere;
   - el fin de sus ensayos;
   - la fecha de componente listo de sus nodos.
   Además, sus capacidades tienen que estar disponibles según la ruta activa y el PNR (el cálculo de SinerMap que ya
   existe).
   - Calificación real: un hito de calificación enlazado con un elemento o programa de Calificación (`cal:<prog>/el/<n>`
     o el programa) está cumplido cuando todos los requisitos normativos aplicables de ese elemento y los que cuelgan de
     él están en el **último estado** de Calificación.
4. **Estado** del hito:
   - **cumplido**: fecha posible en el pasado y todo real y cumplido;
   - **entra**: fecha posible ≤ objetivo − `margenRiesgo` meses;
   - **en riesgo**: dentro del margen;
   - **no entra**: después del objetivo, o hay una causa bloqueante (sin ventana, ruta inválida, PNR vencido sin decidir).
5. **Causas**: cadena legible, p. ej. «N-EOIR: la PBS prevé fin 2028-11 → ensayo E-7 pierde la ventana V1 de INF-SJV
   → pasa a V2 (fin 2029-04) → 4 meses tarde».

`origen` vale `'real' | 'previsto' | 'mixto'` según de dónde salgan los datos que fijan la fecha.

### Interfaz

- Vista nueva **Iteraciones**, después de Roadmap:
  - línea de tiempo con las ventanas por infraestructura (planificada en contorno, actual rellena, movidas con flecha);
  - hitos por familia con su estado;
  - lo previsto punteado y lo real sólido.
  - Debajo, la lista de hitos con estado, causas y, para los que no entran, los botones **Pasar a…**, **Mantener con
    riesgo** y **Sacar del plan**, con motivo obligatorio y solo para el Responsable.
  - Un indicador «Novedades · n» filtra los hitos con novedad.
- **Infraestructura**: las ventanas de cada infraestructura, con **Mover ventana** (fechas y motivo; Técnico,
  Responsable o Administrador) y su historial. Avisa cuando se superan los `paralelos`.
- **Datos**: tablas `ventanas` y `ensayos`, y las columnas nuevas de nodos e incrementos, con importación CSV como el
  resto.
- **Objetos enlazables** nuevos (`objetosTrazables`):
  - `road:INF-x` (infraestructura);
  - `road:INF-x/V1` (ventana);
  - `road:<hito>`;
  - `road:E-x` (ensayo previsto).
  Así se enlazan desde el panel de trazas de V&V, Planificación y Calificación, sin cambiar sus modelos.
- El **registro de impacto** recoge los movimientos de ventana, las decisiones de iteración y las novedades.

### Lectura de datos reales (entrega 2)

- Planificación: `leerResumen` (fechas y avance por nodo de la PBS).
- V&V: `leerResumen` (`ensayos[].st` y `ejecuciones[]` con `fecha` y `lvl`).
- Calificación: `leerResumen` (`items`, `elementos`). Calificación publicará además el último estado (`estadoFinal`) en
  su resumen, el único cambio fuera de Roadmap.
- Trazas: `leerEnlaces` + `activos`.
- Se relee cada 8 s junto al sondeo actual. Si cambia la huella de algún hito, aparece la novedad.

### Permisos

- Mover ventanas y editar hitos y ensayos: Técnico, Responsable y Administrador de Roadmap.
- Decisiones de iteración y marcar como revisado: Responsable y Administrador.
- Revisor y solo lectura: ven todo y pueden simular, pero no se guarda nada.

### Pruebas

- Lógica (`tests/roadmap/iteraciones.test.mjs`):
  - migración de infraestructura a la ventana V1;
  - ensayo que pierde la ventana y pasa a la siguiente;
  - ventana cancelada;
  - `paralelos` superado;
  - hito que requiere otro hito;
  - estados entra, en riesgo y no entra con `margenRiesgo`;
  - previsto por TRL y por `fechaLista`;
  - decisión pasar, sacar y mantener;
  - huella y novedad.
  - Entrega 2, además: fecha de la PBS por traza, ensayo de V&V con OK y con fallo, calificación cumplida por el último
    estado, y escenario sin módulos enlazados igual que previsto.
- Navegador: vista Iteraciones (estados y decisión con motivo), mover ventana con historial y recálculo, permisos del
  Revisor, novedad tras cambiar un resumen real.

### Entregas

1. **2.0.6** · Hitos, ventanas y decisiones de iteración, todo en Roadmap con datos previstos.
2. **2.0.7** · Datos reales de la PBS, V&V y Calificación, con novedades sin revisar.
3. **2.0.8** · Requisitos como condición de entrada en servicio de una capacidad (diseño aparte cuando lleguemos).

## Decidido con el usuario

- Lectura en vivo con marca de novedad sin revisar.
- La infraestructura es la necesaria para hacer el ensayo de V&V: el efecto en los hitos llega a través del ensayo.
- Las ventanas se mueven por cambios de disponibilidad.
- Hitos de calificación (componente calificado, calificación del sistema) en el roadmap, dependientes de ventanas.
- La PBS cubre lo que está en desarrollo; Roadmap cubre además las evoluciones futuras.

## Decisiones mías (revisables)

- Las ventanas las mueve el Técnico, el Responsable o el Administrador, siempre con motivo.
- Las decisiones de iteración las toma el Responsable (o el Administrador).
- Un hito de calificación se cumple cuando todos los requisitos normativos aplicables de su elemento están en el último
  estado de Calificación.
- Evoluciones como nodos con `evolucionaDe`, no como versiones dentro del nodo.
- La tabla de incrementos se amplía como tabla de hitos en lugar de crear otra.
- Los ensayos se colocan en ventanas por orden de inicio más temprano, sin optimizar.
- Las decisiones y lo revisado se guardan fuera del escenario, para que sobrevivan a «Reiniciar simulación».

## Para el que lo construya

- Cómo integrar `evaluar` con el cálculo de SinerMap (`sinermap.js`). Se recomienda un módulo aparte
  (`js/iteraciones.js` puro y `js/v-iteraciones.js` para la vista) que reciba el estado calculado de SinerMap.
- Diseño visual de la línea de tiempo, dentro del estilo de Vértice.
- Datos de demostración: ventanas, ensayos y hitos de calificación en el escenario ficticio.
