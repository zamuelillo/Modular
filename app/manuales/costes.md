# Manual de Costes

Vértice 2.0 · manual del módulo Costes · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Quién lo ve**: solo el **Administrador** y el **Responsable** de Costes y el superusuario. A diferencia de los demás módulos, Costes **no** admite «solo lectura»: quien no tiene rol no lo ve en la pantalla inicial ni puede abrirlo por un enlace.
- **Tecla 7** en la pantalla inicial.
- **Cabecera común**: proyecto, usuario y roles, ✉ buzón, **Tutorial**, **Buscar** (Ctrl K: actividades y tasas) y **Cambiar perfil**.

## Para qué sirve

Costes lleva el dinero del proyecto sin duplicar la planificación: un **catálogo de tasas**, el **presupuesto de cada actividad** (horas × tasa o importe directo) y el **BAC** (presupuesto a la conclusión) de cada nodo. Las fechas, el avance y la estructura los pone Planificación; Costes solo guarda lo económico. Los **costes incurridos** se anotan a mano o se cargan de un CSV. El cuadro **Resumen** da el valor planificado, el valor ganado, el coste real y el earned schedule.

## La EDT

La EDT (estructura de descomposición del trabajo) sale de Planificación, con la misma numeración que la exportación a Microsoft Project:

| En Costes | En Planificación |
| --- | --- |
| Cuenta de control | Nodo de la PBS (suma todo lo que cuelga de él) |
| Paquete de trabajo | Actividad (los hitos no llevan presupuesto) |

Planificación publica sus actividades al abrirse. Si Costes avisa de que **Planificación aún no ha publicado sus actividades**, abre Planificación una vez con un rol que pueda editar.

Si una actividad desaparece de Planificación, su presupuesto queda **huérfano**: se ve aparte (no suma en la EDT) con **Reasignar a…** otra actividad o **Borrar**. Nunca se borra solo.

## Tasas

Se cargan de un CSV (separador `;`), en **Tasas › Cargar tasas de un CSV** (fichero o texto pegado), con **Revisar** antes de **Aplicar**:

| Columna | Valores |
| --- | --- |
| Código | Identificador de la tasa (p. ej. `ING-SR`) |
| Nombre, Perfil | Descripción y perfil profesional |
| Unidad | `hora`, `día` o `unidad` |
| Importe | Euros, con coma o punto decimal (`45,50`) |
| Vigente desde, Vigente hasta | `aaaa-mm-dd` o `dd/mm/aaaa`; vacía = sin límite |

- Varias filas con el mismo código son **tramos de vigencia** de la misma tasa. La revisión avisa de solapes y huecos.
- Las filas con errores (unidad desconocida, importe no numérico, fechas al revés) salen con su número de fila y no se cargan.
- Las tasas del CSV sustituyen a las de su código. Una tasa **en uso** que no viene en el CSV **no se borra**: se conserva con la vigencia cerrada el día anterior. También se puede cerrar a mano con **Cerrar vigencia**.

## Línea base de coste

Para que costes y planificación midan lo mismo, Costes **no tiene fechas propias**:

- La línea base de coste se fija sobre una **línea base de Planificación** (Planificación › Línea base › Guardar…). Lleva su mismo nombre y sus fechas y tramos, y **congela el presupuesto** de cada actividad en ese momento. Así «Aprobada CDR» es la misma foto en el Gantt y en el cuadro de costes. Congela también las **líneas** de cada actividad, las **tasas** que usan (con sus vigencias) y el **calendario laboral**, de modo que el PV de la línea base no cambia aunque luego se toquen el presupuesto, el catálogo o los festivos. Su BAC se calcula con las fechas de la línea base.
- La fijan el **Administrador** o el **Responsable** en **Presupuesto › Línea base de coste**: elige la línea base de Planificación y pulsa **Fijar línea base de coste**. No se puede fijar si alguna actividad con presupuesto no está en esa línea base de Planificación (hay que guardar allí una nueva) o tiene líneas sin importe.
- Puede haber varias; el Administrador o el Responsable eligen con cuál mide el cuadro (**Medir con esta**) o **Medir sin línea base**. Borrar una línea base es solo del Administrador. Los cierres mensuales guardan con qué línea base se hicieron.
- **Avisos de coherencia** (en Presupuesto y en el cuadro):
  - **presupuesto cambiado** desde la línea base: el cuadro sigue midiendo con el BAC congelado;
  - **alcance sin línea base**: actividades con presupuesto que no estaban no cuentan en PV ni EV hasta fijar una línea base nueva;
  - **actividades quitadas** de Planificación: siguen en el PV con EV 0;
  - **línea base borrada en Planificación**: Costes conserva su copia de las fechas.
- Los días hábiles son siempre los del **calendario laboral de Planificación** (festivos y laborables extra) y, con tramos, solo los días de tramo, con o sin línea base.

## Resumen (cuadro de control de costes)

Es la vista que se abre al entrar. Todo se calcula a una **fecha de corte** (hoy, o la que elijas) contra la **línea base de coste** que esté elegida (BAC y fechas congelados; el avance es el actual) o, sin ella, contra la planificación y el presupuesto actuales:

- **Tres avances**:
  - **Avance técnico**: el de Planificación, que agrega el avance de las tareas.
  - **Avance planificado** = PV / BAC: el presupuesto que, según el plan, debería estar consumido a la fecha de cálculo, sobre el total.
  - **Avance económico** = AC / BAC: lo gastado sobre el presupuesto.
- **Indicadores** (nomenclatura del PMBOK, con «coste» por «costo»). El **EV** es el avance técnico de cada tarea **valorado con su presupuesto**: por eso en un nodo EV / BAC (porcentaje completado) puede diferir del avance técnico de Planificación:
  - **Presupuesto hasta la conclusión (BAC)**.
  - **Valor planificado (PV)**: la suma, hasta el corte, de lo que el presupuesto reparte en cada día, línea a línea (las horas en los días hábiles de la actividad con la tasa de cada día y los importes según su perfil de reparto).
  - **Valor ganado (EV)**: el presupuesto del trabajo hecho. Se calcula **por actividad** (BAC de la actividad × su avance técnico en Planificación) y se suma por la EDT; no es lo gastado. **Porcentaje completado** = EV / BAC.
  - **Coste real (AC)**: lo incurrido hasta el corte.
  - **Variación del cronograma (SV)** = EV − PV e **índice de desempeño del cronograma (SPI)** = EV / PV.
  - **Variación del coste (CV)** = EV − AC e **índice de desempeño del coste (CPI)** = EV / AC.
  - **Índice de desempeño del trabajo por completar (TCPI)** = (BAC − EV) / (BAC − AC): la eficiencia necesaria en lo que queda para acabar en el BAC.
  - **Estimación a la conclusión (EAC)** = BAC / CPI (el trabajo restante al ritmo de coste actual), **estimación hasta la conclusión (ETC)** = EAC − AC y **variación a la conclusión (VAC)** = BAC − EAC.
  - Con costes incurridos, dos EAC más: **trabajo restante según presupuesto** = AC + (BAC − EV) (la desviación ya incurrida no se repite) y **trabajo restante con CPI y SPI(t)** = AC + (BAC − EV) / (CPI × SPI(t)) (el más pesimista si se va retrasado y caro).
  - Verde desde 0,95, ámbar desde 0,85, rojo por debajo. Sin ningún coste incurrido anotado, los de coste salen como «sin costes incurridos».
- **Curva S**: PV acumulado, AC acumulado hasta el corte, la fecha de corte, el EV y el punto del earned schedule. El selector **Ámbito** la muestra, con el plazo, para todo el proyecto o para la rama de un nodo de la EDT (su PV, su AC, su EV y su earned schedule, contados desde el inicio de ese nodo).
- **Cronograma ganado (earned schedule)**, del estándar de valor ganado del PMI: ES (dónde debería estar el EV en la curva, en días hábiles), **SPI(t) = ES / AT** y **SV(t) = ES − AT** en días, **TSPI(t) = (PD − ES) / (PD − AT)** (el ritmo de plazo necesario para acabar en la fecha planificada: por encima de 1 hay que ir más rápido que lo planificado; no se calcula pasado el fin planificado), fin planificado y **fin previsto**; los tres avances (técnico, planificado y económico) y el porcentaje completado (EV / BAC), y avisos (actividades sin presupuesto, líneas incompletas, presupuesto huérfano).
- **Solo miden lo presupuestado.** PV, EV, SPI y SPI(t) se calculan sobre las actividades que tienen presupuesto en Costes; una actividad sin presupuesto no suma ni resta, aunque esté vencida en Planificación. Por eso el plazo de Costes puede ir bien mientras Planificación tiene nodos vencidos. En la demostración solo hay presupuesto en 5 de las 86 actividades y las 5 están al 100 %: EV = BAC, el ES llega al fin planificado de esas actividades (01/03/2027, por la dirección del proyecto) y SPI(t) = 180 / 124 días hábiles ≈ 1,45. El Cuadro de mando dice sobre cuántas actividades se calcula y avisa si no son todas.
  - **Fin previsto (ES, ruta crítica)**: el mismo cálculo solo con las actividades de la **ruta crítica** de Planificación (las que no tienen holgura), medido **por duración** (cada día hábil de la actividad vale lo mismo y lo ganado es días × avance técnico), no por presupuesto, para que cuenten también las actividades críticas sin presupuesto. El proyecto puede ir bien en conjunto con la ruta crítica retrasada; si su fin previsto pasa del planificado, se avisa. Solo para todo el proyecto, no por nodo.
  - **Factor P** (adherencia al plan): de todo el valor ganado, la parte conseguida en las actividades que tocaba según el plan a la fecha del ES. P = Σ min(EV de la actividad, su PV a la fecha del ES) / PV a la fecha del ES; 1 es que se va en orden. Lo ganado de más en actividades que aún no tocaban sale como **adelantado fuera de plan** (riesgo de retrabajo); por debajo de 0,9 se avisa. También por nodo.
- **Por meses**: PV del mes y acumulado, y AC del mes y acumulado hasta el mes del corte (el mes del corte, resaltado).
- **Comprometido pendiente** y **coste atado** (AC + comprometido pendiente): lo que ya está atado aunque aún no haya llegado la factura (ver *Subcontratos*). No cambian el AC, el CPI ni el EAC; si el coste atado supera el EAC, se avisa.
- **Por producto** (ordenado por BAC, con AC, CPI y el pendiente de sus subcontratos) y **por categoría** (presupuesto frente a incurrido).
- **Cierres mensuales**: el Administrador y el Responsable guardan la foto de los indicadores del mes de la fecha de corte (uno por mes; volver a guardarlo lo sustituye). La tabla muestra la tendencia y la vista de productos, la diferencia de EV con el cierre anterior. Los cierres guardan también el comprometido, el facturado y el pendiente totales.
- **Informe para Dirección**: documento con la cabecera (proyecto, fecha de corte, línea base y fecha de emisión), los indicadores (con los EAC alternativos, el TSPI(t), el fin previsto de la ruta crítica y el factor P), la curva S, las tablas por producto, por meses y de subcontratos, y los últimos 6 cierres con los avisos. **Imprimir / PDF** abre el diálogo del navegador (elige «Guardar como PDF»); se imprime siempre en claro, A4 vertical, sin partir las filas. **Volver** regresa al Resumen.
- **Exportar CSV**: un fichero por tabla (indicadores por nodo de la EDT, por meses, cierres y subcontratos), con separador «;», coma decimal y UTF-8 con BOM, que se abre bien en Excel. Se llama `costes-<tabla>-<proyecto>-<corte>.csv`.

## Subcontratos (coste comprometido)

**Planificación gestiona el subcontrato** (paquete, ofertas, adjudicación y estado) y le pone el **número de pedido (PO)** al adjudicar. Costes lee esos subcontratos y **compromete su coste**: una provisión de la facturación que llegará, que no tiene por qué ser lo real. La traza con las facturas es el PO.

- Cada fila: PO, paquete, proveedor, estado en Planificación, **comprometido**, **facturado** (incurridos con ese PO hasta el corte) y **pendiente** = comprometido − facturado (mínimo 0). Si se ha facturado de más, se indica el exceso. Al desplegar la fila se ven sus facturas.
- **Comprometer** (Administrador o Responsable): importe y fecha (por defecto, hoy). Solo con PO. Se puede corregir mientras no esté finalizado. Un compromiso con fecha posterior al corte no cuenta.
- **Finalizar** (Administrador o Responsable): solo cuando Planificación marca el subcontrato como **Facturado**. El pendiente pasa a **0**, se haya facturado lo previsto o no. **Reabrir**, solo el Administrador.
- **Avisos** en el Resumen: subcontrato adjudicado con PO sin comprometer; factura con un PO que no existe en Planificación; factura con PO cuya actividad no es del paquete; subcontrato Facturado sin finalizar; compromiso de un paquete que ya no está en Planificación (se conserva; si su PO lo tiene ahora otro paquete, las facturas van a ese; el Administrador puede **quitarlo**); subcontrato finalizado que Planificación ya no tiene como Facturado.

## Incurridos (costes reales)

En **Incurridos**, la lista de costes incurridos (filtrable por mes) y dos formas de añadirlos:

- **A mano**: fecha, actividad, tipo (**horas × tasa** o **importe**), categoría, concepto, referencia (factura, parte…) y **pedido** (opcional: el PO del subcontrato al que pertenece la factura, entre los que tiene Planificación). Las horas se valoran con la tasa **vigente el día del coste** (el presupuesto, la de cada día planificado).
- **Desde un CSV** (exportación de contabilidad o de partes de horas), separador «;», con la cabecera `Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia;Pedido` (la columna *Pedido*, el PO, es opcional: los CSV sin ella siguen valiendo). (Un CSV con la columna con su nombre anterior, *Tarifa*, también vale.) *Actividad* es el identificador de Planificación; *Tipo* vacío vale horas si solo hay horas; *Categoría* vacía vale mano de obra (horas) u otros (importe). Se revisa antes de aplicarlo. Al volver a cargar, una fila con la **misma referencia sustituye** a la anterior y una sin referencia idéntica a otra ya anotada no se duplica, así que se puede cargar cada mes el fichero acumulado.

El AC solo suma lo anotado en actividades de la EDT; lo de actividades que ya no están en Planificación sale como huérfano, y un coste sin importe (tasa sin vigencia ese día) se avisa en el cuadro. Las tasas usadas en costes incurridos cuentan como en uso. La ficha de cada actividad en Presupuesto muestra también lo incurrido.

## Presupuesto

En **Presupuesto**, el árbol EDT con el BAC de cada nodo y de cada actividad. Pulsa una actividad para editar sus líneas:

- **Horas × tasa**: las horas de la **actividad completa** (las que convenga) y una tasa del catálogo. Las horas se **reparten por igual en los días hábiles** de la actividad (calendario de Planificación y, con tramos, solo los días de tramo) y **cada día se valora con la tasa vigente ese día**: si la tasa cambia a mitad de la actividad, cada parte va a su precio. Si algún día no hay tasa vigente, la línea queda sin importe y dice qué día. Una tasa por día cuenta 8 horas por día.
- **Importe**: euros directos (material, subcontratación, viajes, otros), con un **perfil de reparto** en el tiempo: **Uniforme** (por igual en los días hábiles), **Al inicio** (el primer día hábil), **Al final** (el último) o **En una fecha** (p. ej. la fecha prevista de una factura; si no es hábil, el siguiente día hábil; puede caer fuera de las fechas de la actividad, y la línea lo indica). El perfil no cambia el BAC, solo cuándo cuenta en el PV.
- Cada línea lleva una **categoría**: mano de obra, material, subcontratación, viajes u otros.

Una línea sin importe (tasa sin elegir, sin vigencia algún día de la actividad o retirada del catálogo; importe «En una fecha» sin fecha) marca la actividad y sus nodos como **incompleto**: no se suma como cero sin avisar.

## Ajustes (Administrador)

- **Moneda**: euros. **Cierre de indicadores**: mensual.
- **Cifrado con frase de paso** (opcional). El fichero `costes/costes.json` está en la carpeta compartida del proyecto: sin cifrar, quien tenga acceso a la carpeta puede abrirlo. Cifrado (AES-GCM con una clave derivada de la frase), solo lo abre quien conoce la frase.
  - La frase se pide al abrir el módulo y **no se guarda en ningún sitio**. **Si se olvida, los datos no se pueden recuperar.**
  - Al activar el cifrado o cambiar la frase se borran las copias anteriores del historial del fichero (estaban en claro o con la frase anterior).
  - **Desactivar el cifrado** deja el fichero otra vez en claro.
- **Resumen para Dirección**: Costes publica `costes/resumen.json` con totales (BAC total y de los nodos raíz y su primer nivel; nunca tasas ni líneas) y los indicadores a la fecha de corte (PV, EV, AC, CPI, SPI, SPI(t) y fin previsto, EAC, VAC, comprometido y línea base) y cuántas actividades de la planificación tienen presupuesto para el [Cuadro de mando](cuadro.md). Con el fichero cifrado se publica solo «reservado», salvo que el Administrador marque **Publicar el resumen para Dirección aunque el fichero esté cifrado**.


## Deshacer y rehacer

Los cambios de presupuesto, tasas, línea base, subcontratos e incurridos se pueden deshacer (↶) y rehacer (↷), hasta 3 pasos. Los cierres, la frase de paso y el cifrado no se deshacen y vacían la lista de pasos. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Ver «Deshacer y rehacer» en el manual de usuario.

## Relación con los demás módulos

- **Planificación**: Costes lee su resumen público (nodos, actividades, fechas, número EDT y subcontratos con su PO y estado, sin importes). Planificación no sabe nada de Costes.
- **Trazas**: los paquetes de trabajo se pueden enlazar como `cos:<id de actividad>`. Costes los publica como objetos trazables a partir del resumen de Planificación (nombre y número EDT, sin importes y sin abrir el fichero de Costes, que puede ir cifrado); cada paquete cuelga del nodo de la PBS de su actividad.
- **Enlaces directos**: `?ir=cos:<id de actividad>` abre Costes con ese paquete en Presupuesto.
- **Conexiones** (pantalla inicial): los paquetes aparecen en el impacto de un cambio en su nodo, solo para quien tiene acceso a Costes.
- **Dirección**: el resumen agregado está pensado para un futuro módulo de Dirección con cuadro de mando; el cuadro Resumen es solo para control de costes dentro del módulo; los indicadores para Dirección se añadirán al mismo resumen más adelante.
