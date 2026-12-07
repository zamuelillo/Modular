# Módulo COSTES: costes, valor ganado y earned schedule

Estado: **validada**; fases 1 y 2 implementadas y parte de la 3 (planes `docs/superpowers/plans/2026-12-06-costes-fase1.md`
y `docs/superpowers/plans/2026-12-06-costes-fase2-reparto.md`). Lo que queda, en «Estado por fases».

> En pantalla y en los manuales la «tarifa» se llama **tasa** (cambio solo de nombre; el código, los datos y este
> documento siguen diciendo tarifa).

## Por qué

La parte económica salió de Planificación (PBS Dashboard v60 → Vértice Modular): presupuesto por tarea, línea base
presupuestaria, valor ganado, CPI/SPI/EAC, techo de gasto I+D+I, importes de Subcontratación y honorarios del
headhunter. Vuelve como **módulo propio**, para que Planificación siga sin importes y el acceso al dinero tenga sus
propios permisos, y se amplía con **horas × tarifa**, un **catálogo de tarifas** y el **earned schedule**.

## Decisiones tomadas (con el usuario, 6-12-2026)

| # | Pregunta | Decisión |
| --- | --- | --- |
| 1 | EDT | Se genera de la PBS y sus actividades, con IDs estables. No hay una EDT aparte |
| 2 | Nivel de imputación | La **actividad** (paquete de trabajo) |
| 3 | Horas | El presupuesto en horas es **de la actividad completa**: se meten las horas que convenga (no se derivan de la dedicación) |
| 4 | Reales | **A mano y desde CSV**, con horas (× tarifa vigente ese día) e importes (decidido después, 6-12-2026) |
| 5 | Quién lo ve | Solo **Administrador** y **Responsable** del módulo (y el superusuario) |
| 6 | Moneda | Euros |
| 7 | Cifrado | **Opcional**: se activa o desactiva en los ajustes del fichero de costes (frase de paso) |
| 8 | Cierres | **Mensuales**; más adelante se verá si se hacen dinámicos |
| 9 | Dirección | Costes publica un **resumen agregado** (sin tarifas ni líneas) para un futuro módulo de Dirección con cuadro de mando; tecla 7 (la 6, reservada) |

## Principio: no duplicar Planificación

- Costes **lee** de Planificación por el motor de datos común: árbol PBS, actividades (ID, nodo, nombre), fechas
  calculadas (con tramos), % de avance, hitos del nodo, equipo y líneas base. **No guarda fechas ni avance.**
- Costes **guarda solo lo económico** en su fichero del proyecto (`costes/costes.json`): tarifas, presupuestos,
  reales, líneas base de coste y cierres.
- Planificación **no sabe nada de Costes**. Si una actividad desaparece, su presupuesto queda **huérfano** (aviso y
  opción de reasignarlo a otra actividad o borrarlo), nunca se borra solo.

## EDT (WBS)

- **Paquete de trabajo** = actividad de Planificación (incluidas las de tarea de la PBS y las NODO-A). Clave: el ID de
  la actividad.
- **Cuenta de control** = nodo de la PBS: suma lo que cuelga de él. Numeración EDT la misma que en la exportación a
  Project (1, 1.2, 1.2.3).
- **Hitos del nodo**: disponibles como criterio de valor ganado («hitos ponderados»).

## Catálogo de tarifas (CSV)

`Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta`

- Unidad: `hora`, `día` o `unidad`. Importe en euros.
- Tarifas por perfil (p. ej. Ingeniero senior) o por persona. Persona → perfil desde el equipo de Planificación.
- **Vigencias**: un trabajo se valora con la tarifa vigente en su fecha; al cargar se avisa de solapes y huecos.
- Las tarifas en uso no se borran: se cierra su vigencia.

## Presupuesto por actividad

Cada actividad tiene líneas de presupuesto de dos tipos:

- **Horas × tarifa**: horas totales de la actividad completa (decisión 3) y la tarifa del catálogo. Importe =
  horas × importe de la tarifa vigente.
- **Importe directo** (€): material, viajes, subcontrata, otros.

Cada línea lleva una categoría (mano de obra, material, subcontratación, viajes, otros). BAC de la actividad = suma de
sus líneas; BAC de un nodo = suma de lo que cuelga de él.

**Reparto en el tiempo (VP)**, línea a línea, en los días hábiles de la actividad (calendario de Planificación; con
tramos, solo en los días de tramo):
- **Horas**: por igual cada día, y cada día valorado con la tarifa vigente ese día; si algún día no hay tarifa, la línea
  queda sin importe (y la actividad y sus nodos, incompletos).
- **Importe**: según su perfil: uniforme, al inicio, al final o en una fecha (si no es hábil, el siguiente hábil).
- Céntimos exactos: la suma de los días es el importe de la línea. Un importe en una actividad sin fechas suma al BAC
  pero no se reparte.

## Línea base de coste

Se guarda **junto a una línea base de Planificación** (mismo ID y nombre): la foto de fechas + la foto de presupuesto
= la línea base de medida del rendimiento (PMB). La curva VP sale de esa foto. Sin línea base, los indicadores se
calculan contra la planificación actual (marcado como «sin línea base»).

- La fijan el **Administrador** o el **Responsable**; borrarla, solo el Administrador.
- Congela las fechas y tramos de Planificación, las **líneas** de cada actividad, las **tarifas** usadas y el
  **calendario**; su BAC se valora con sus fechas.
- Avisos de coherencia: presupuesto cambiado (se comparan las líneas, no el BAC), alcance sin línea base, actividades
  quitadas y línea base borrada en Planificación.

## Reales

A mano o desde un CSV `Fecha;Actividad;Tipo;Categoría;Concepto;Tarifa;Horas;Importe;Referencia` (en pantalla la
columna se llama *Tasa*; las dos valen). Horas × tarifa vigente el día del coste; importes tal cual. Volver a cargar una
referencia la sustituye; una fila idéntica sin referencia no se duplica. Lo anotado en actividades que ya no están sale
como huérfano.

## Valor ganado (recupera y amplía el bloque de la v60)

- **Fecha de corte** elegida por el usuario (por defecto, hoy).
- **EV** = BAC × % avance de la actividad (0/25/50/75/100 de Planificación). Técnica por paquete: % completo (por
  defecto), 0/100, 50/50 o hitos ponderados.
- **AC**: reales hasta la fecha de corte. **PV**: curva de la línea base hasta la fecha de corte.
- Indicadores: CV = EV − AC, SV = EV − PV, CPI = EV/AC, SPI = EV/PV, ETC, EAC = BAC/CPI, EAC = AC + (BAC − EV),
  EAC = AC + (BAC − EV)/(CPI·SPI), VAC = BAC − EAC, TCPI = (BAC − EV)/(BAC − AC). Avance técnico frente a económico
  (EV/BAC).
- **Techo de gasto I+D+I**: tipo de cuenta de un producto: techo y gastado, no se suma a niveles superiores (como v60).
- **Subcontratación**: importe adjudicado = coste comprometido del paquete; presupuesto de referencia y ofertas.
- **Contrataciones propuestas**: coste estimado con la tarifa del perfil.

## Earned schedule

Unidad de tiempo: días hábiles del calendario de Planificación (agrupado por semanas o meses en informes).

- **ES** = C + (EV − PV_C) / (PV_{C+1} − PV_C), con C el último periodo completo en que PV ≤ EV.
- **AT** = tiempo transcurrido desde el inicio hasta la fecha de corte. **PD** = duración planificada (línea base).
- **SV(t)** = ES − AT · **SPI(t)** = ES / AT · **TSPI(t)** = (PD − ES) / (PD − AT).
- **Previsión**: IEAC(t) = AT + (PD − ES) / SPI(t); fin previsto = inicio + IEAC(t) días hábiles. Se muestra junto al
  fin de la ruta crítica de Planificación.
- Por cualquier nodo de la EDT (cada uno con su curva PV).
- Fase posterior opcional: factor P (adherencia a la secuencia planificada).

## Pantallas

1. **Tarifas**: catálogo, carga CSV, vigencias e incidencias.
2. **Presupuesto**: árbol EDT con BAC por nodo; por actividad, líneas de horas × tarifa o importe.
3. **Reales**: carga e incidencias (cuando se defina el origen).
4. **Valor ganado**: fecha de corte, KPIs (BAC, PV, EV, AC, CPI, SPI, SPI(t), SV(t), EAC, VAC, TCPI, fin previsto por
   ES), curva S (PV, EV, AC con la marca de ES) y tabla por nodo.
5. **Cierres**: foto periódica (mensual) de los indicadores para ver la tendencia.

## Acceso (decisión 5)

- Solo **Administrador** y **Responsable** del módulo Costes (y el superusuario) abren el módulo. A diferencia del
  resto de módulos, quien no tiene rol **no** lo ve en solo lectura.
- `costes/costes.json` está en la carpeta compartida del proyecto: sin cifrar, quien tenga acceso a la carpeta puede
  abrirlo. Por eso el **cifrado es opcional** (decisión 7) y se activa en los **ajustes del fichero de costes** (solo el
  Administrador): AES-GCM con clave derivada (PBKDF2) de una frase de paso que conocen Administrador y Responsable.
  La frase no se guarda en ningún sitio; si se olvida, los datos no se recuperan (se avisa al activarlo).

## Fases

1. Tarifas + EDT ligada + presupuesto por actividad (horas × tarifa o importe) + BAC por nodo + acceso restringido + cifrado opcional.
2. Línea base de coste ligada a la de Planificación + PV en el tiempo + reales + EV, CPI/SPI, EAC/VAC/TCPI + curva S.
3. Earned schedule + previsión de fin + cierres + techo I+D+I + compromisos de subcontratación + exportación.

## Estado por fases (6-12-2026)

- **Fase 1**: hecha.
- **Fase 2**: hecha (línea base ligada a Planificación, VP por reparto diario con perfiles, reales, EV, CPI/SPI,
  EAC/VAC/TCPI, curva S, tabla por meses).
- **Fase 3**: hechos el earned schedule (ES, SPI(t), SV(t)), el fin previsto, los cierres mensuales, los subcontratos
  comprometidos (PO desde Planificación, pendiente y coste atado) y la exportación (informe para Dirección y CSV por
  tabla; ver `2026-12-06-costes-fase3-design.md`). Falta:
  - marca de I+D (sin techo de gasto) y contrataciones propuestas (fuera de esta fase por decisión del usuario);
  - hechos después: EAC alternativos y TSPI(t), curva y ES por nodo;
  - **descartadas** (7-12-2026, con el usuario) las técnicas de EV por paquete (0/100, 50/50, hitos): el EV es el avance
    técnico de cada tarea de Planificación valorado con su presupuesto, sin pesos ni un segundo avance;
  - hechos después: comparación del fin previsto con la ruta crítica (cronograma ganado de las actividades críticas) y
    factor P (adherencia al plan, con lo adelantado fuera de plan).

## Pendiente de decidir

- Si los cierres pasan a ser dinámicos (decisión 8).

Plan de la fase 1: `docs/superpowers/plans/2026-12-06-costes-fase1.md`.
