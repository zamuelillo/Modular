# Manual de Roadmap

Vértice 2.0 · manual del módulo Roadmap · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Proyecto y carpeta**: todos los módulos trabajan sobre la carpeta del proyecto activo, que se elige en la pantalla inicial. En la demostración del navegador la carpeta está simulada.
- **Acceso**: el módulo solo aparece si tienes un rol en él o «solo lectura». Los roles los asigna el superusuario o el Administrador del módulo en la pantalla inicial › **Usuarios y roles**.
- **Cabecera común**: proyecto, estado de la carpeta, usuario y roles, **Proyecto…**, ✉ buzón de mensajes entre módulos, **Tutorial**, **Buscar** (Ctrl K) y **Cambiar perfil**.
- El funcionamiento común (instalación, trabajo en equipo, copias, paquete `.vertice`, atajos y solución de problemas) está en el [manual general](../manual-usuario.md).

## Para qué sirve

Roadmap es la estrategia de la cartera: qué familias de producto comparten qué nodos tecnológicos, qué decisiones tienen punto de no retorno y cómo un fallo o un retraso mueve la IOC de cada familia. Es SinerMap adaptado a Vértice, sin costes.

## Conceptos

| Concepto | Qué es |
| --- | --- |
| Familia | Una línea de producto, con su IOC base y su TRL requerido |
| Nodo core | Una tecnología o subsistema compartido entre familias, con su TRL y su riesgo |
| Dependencia | Qué familia usa qué nodo y con qué criticidad (crítica, alta, media) |
| Infraestructura | Medios de ensayo con su fecha de disponibilidad y su duración |
| Decisión | Una elección con punto de no retorno (PNR) y varias rutas posibles |
| Capacidad | Un objetivo operativo de la familia que las rutas mejoran o empeoran |
| Hito | Un hito de una familia, en tres categorías: **entrega de producto** (demostrador, IOC, bloque, mejora, FOC), **calificación** (componente calificado, calificación del sistema) y **proyecto** (revisión del proyecto, hito de planificación) |
| Hito de proyecto | Una revisión (SRR, PDR, CDR…) o un hito de planificación que se sigue en esa familia. No pone capacidades en servicio |
| Hito de calificación | *Componente calificado* (un nodo) o *calificación del sistema*: dependen de los ensayos que se hacen en las ventanas |
| Ventana | Periodo en que una infraestructura está disponible para ensayar, con fecha planificada y fecha actual; se mueve cuando cambia la disponibilidad |
| Ensayo previsto | Un ensayo que necesita una ventana de una infraestructura: empieza cuando su nodo está listo y ocupa la primera ventana en la que cabe |
| COTS | Comprar un producto comercial en lugar de usar el nodo compartido |

## Vistas

- **Cartera**: estado de cada familia (viable, en riesgo, bloqueada), IOC proyectado y causas.
- **Sinergias**: qué familias comparten cada nodo y con qué criticidad; desde aquí se simula un fallo o el paso a COTS.
- **Infraestructura**: el calendario de medios de ensayo y sus cuellos de botella.
- **Decisiones**: cada PNR, su ruta activa, las alternativas y si están en riesgo o forzadas.
- **Capacidades**: el efecto de las rutas elegidas en los objetivos operativos.
- **Roadmap**: los hitos de cada familia en el tiempo. Cada categoría tiene su forma: las entregas son círculos (hueco el demostrador, pequeño la mejora) y rombos (IOC, FOC); la calificación, cuadrados con ✓ (hueco el componente, relleno el sistema); el proyecto, banderas (la revisión) y banderines (el hito de planificación). La **leyenda** cuenta los hitos de cada categoría y, al pulsar su botón, la oculta o la vuelve a mostrar. Con **Hitos del motor** se ven además el TRL estimado de cada nodo, los PNR y el fin de las infraestructuras.
- **Revisiones del proyecto** (en Vértice): las revisiones de la PBS (SRR, PDR, CDR…: los hitos de los nodos raíz de Planificación) aparecen en gris, como sugerencia, en cada familia. No entran en el roadmap hasta que se añaden: al pulsar una se abre **Añadir desde Planificación…** con esa revisión buscada y de tipo *Revisión del proyecto*; el hito nace en esa familia. Ya añadida, deja de sugerirse en esa familia. Una misma revisión se puede añadir a varias familias.
- **Iteraciones**: si cada hito entra en su fecha, con sus causas, y las decisiones de iteración.
- **Grafos**: la cadena de impacto de un nodo o de una familia.
- **Datos**: las tablas del escenario, para editarlas a mano o cargarlas por CSV o JSON. El tipo de un hito se elige en un desplegable agrupado por categoría. En **Añadir desde…** de Hitos, cada hito de Planificación trae su tipo propuesto (*Revisión del proyecto* para los de los nodos raíz, *Hito de planificación* para los demás) y se puede cambiar antes de añadirlo. Las comprobaciones avisan si un hito de proyecto pone capacidades en servicio, si uno de calificación no indica su nodo y, como sugerencia, si un hito traído de Planificación quedó como *Bloque*.

Arriba están los indicadores, la **Fecha de situación** (el «hoy» de la simulación: las decisiones con PNR anterior quedan comprometidas), **Reiniciar simulación**, **Instrucciones** y la **Vista ejecutiva**. A la derecha, el **Registro de impacto** con cada acción y todo lo que provoca en cadena.

## Iteraciones y decisiones

La vista **Iteraciones** calcula, para cada hito, su **fecha posible** y la compara con su fecha objetivo:

- La cadena es: el nodo está listo (por su fecha estimada o, si no la tiene, por el TRL que le falta) → su ensayo ocupa la primera ventana de su infraestructura en la que cabe → el hito se cumple cuando terminan sus ensayos, sus nodos están listos y se cumplen los hitos que requiere (por ejemplo, *SQUALL Bloque 1* requiere *SQUALL calificado*, que requiere *INS calificada*).
- Un ensayo que no está listo a tiempo **pierde la ventana** y pasa a la siguiente; si la ventana está llena (cada una admite un número de ensayos a la vez), también.
- **Estados**: *Entra* (con margen), *En riesgo* (dentro del margen de riesgo del escenario, contado en meses de calendario), *No entra* (llega tarde, un ensayo no cabe en ninguna ventana, una capacidad está bajo umbral o una decisión no tiene ruta viable), *Cumplido* y *Cumplido con retraso* (todo está hecho, pero terminó después de la fecha objetivo; la tarjeta muestra cuándo terminó). Cada hito muestra sus causas.
- **Novedades**: un hito que pasa a riesgo o deja de entrar, o cuyas causas cambian (por ejemplo, al mover una ventana), se marca como *Novedad* hasta que el Responsable lo revisa o decide. **Novedades · n** filtra la lista.
- **Decisión de iteración** (Responsable o Administrador, con motivo obligatorio): **Pasar a otro hito** una capacidad, un nodo o un ensayo (a un hito posterior de la misma familia), **Mantener con riesgo**, **Sacar del plan** o **Replanificar** la fecha objetivo. Queda en el hito y en el registro de impacto.

En **Infraestructura**, cada tarjeta muestra sus **ventanas**. **Mover** cambia sus fechas actuales o su estado (prevista, confirmada o cancelada) con un motivo; la fecha planificada se conserva y el movimiento queda en su historial. Mueven ventanas el Técnico, el Responsable y el Administrador. El deslizador de retraso sigue siendo una simulación.

### Datos reales

Lo que se enlaza por traza con los demás módulos sustituye a lo previsto en Roadmap y se relee solo cada pocos segundos, sin recargar la página (con datos reales).

**Cómo se enlaza**: en la vista **Iteraciones**, cada hito tiene **Datos reales…**. Abre un panel con el hito, sus ensayos, sus nodos tecnológicos y sus capacidades; en cada uno, **Añadir traza…** busca el objeto en el otro módulo (Calificación, V&V, la PBS o Requisitos) y **Retirar** quita la traza (con motivo). Añaden y retiran el técnico, el responsable y el administrador de Roadmap.

Qué aporta cada módulo:

- **Planificación (PBS)**: un nodo enlazado con un nodo de la PBS (`road:N-EOIR` ↔ `plan:P-EOIR`) toma su fecha de fin y su avance. Si no está terminado, el nodo no está listo antes de esa fecha (o de hoy, si ya debía haber terminado); la causa dice «la PBS prevé el fin el …» o «en la PBS estaba previsto el … y va con retraso».
- **V&V**: un ensayo enlazado con una actividad de V&V (`vv:ACT-12` → `road:E-INS-Q`) toma el estado de la actividad en V&V. También vale una actividad enlazada con la infraestructura o con una de sus ventanas (`road:INF-SIL`), si esa infraestructura tiene un solo ensayo sin actividad propia; si tiene varios, el hito avisa de que hay que enlazarla con el ensayo concreto. Si la actividad está en **fallo** o con resultado **degradado**, el ensayo se vuelve a colocar en una ventana posterior a esa ejecución; si está correcta (o con desviación o concesión), se da por **hecho** y deja de ocupar ventana; si aún no tiene resultado, sigue como previsto.
- **Calificación**: un hito enlazado con un elemento de Calificación (`road:Q-INS` ↔ `cal:…/el/INS`), con un programa entero (`cal:<programa>`) o con un requisito suelto de la base cuenta los requisitos aplicables cerrados de ese elemento y de los que cuelgan de él (o del programa, o ese requisito). Con todos cerrados el hito queda **Cumplido**; si faltan, la causa dice «Calificación: n de m requisitos cerrados» y el hito no puede darse por cumplido. Si el elemento no tiene requisitos aplicables, la traza no cambia nada y el hito sigue con lo previsto.
- **Requisitos**: una capacidad enlazada con un requisito (`road:CAP-RNG` ↔ `req:UAV-L0-001`) cuenta ese requisito y todos los que cuelgan de él (sin rechazados ni eliminados), según el resumen que publica Requisitos. En el hito que pone en servicio la capacidad:

  | Situación | Efecto |
  | --- | --- |
  | Todo verificado | Solo la línea «CAP-x: verificados n de m» |
  | Falta verificar, hito futuro | La misma línea, como aviso que no bloquea |
  | Alguna verificación fallida | Como mínimo **En riesgo**; causa «<req>: verificación fallida» |
  | Hito pasado sin todo verificado | **No entra** |
  | Requisito sin aprobar a menos del margen de riesgo de la fecha | **En riesgo** («<req> sin aprobar») |
  | Requisito cambiado desde la baseline vigente | Aviso y novedad: «<req> ha cambiado desde la baseline (rev a → b)» |

En cada hito, **Datos** indica si se ha evaluado con datos **Reales**, **Previstos** o **Mixtos**; en el cronograma, la línea hasta la fecha posible es continua con datos reales y discontinua con previstos. Cuando los datos reales cambian, el registro de impacto anota qué hitos cambian de estado o de fecha y avisa si alguno empeora. Retirar la traza devuelve el elemento a lo previsto. Encima de la lista de hitos se indica de cuándo son los datos de cada módulo enlazado (sus resúmenes se reescriben cuando cambian) o que aún no ha publicado su resumen.

## Guardado y permisos

El escenario se guarda en la carpeta del proyecto (`roadmap/roadmap.json`), con bloqueo y revisión, a los pocos segundos de cada cambio. Editan el Técnico, el Responsable y el Administrador de Roadmap. El Revisor y quien tiene solo lectura pueden simular, pero no se guarda nada y la página lo avisa. Si otra persona guarda, la página se recarga con su versión; si guarda justo mientras tú cambias algo, tu cambio no la pisa: se avisa, se recarga y tendrás que repetirlo. Un escenario guardado antes de las ventanas se convierte y se guarda al abrirlo. Las decisiones de iteración, lo revisado y los movimientos de ventana se guardan aparte del escenario: **Reiniciar simulación** no los borra.


## Deshacer y rehacer

Cada guardado del escenario (familias, nodos, decisiones, capacidades, hitos, datos generales…) se puede deshacer (↶) y rehacer (↷), hasta 3 pasos. Las decisiones de iteración y las fotos de lo creado desde otros módulos no entran. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Ver «Deshacer y rehacer» en el manual de usuario.

## Roles en Roadmap

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Configura el escenario y asigna los roles de Roadmap | Aprueba el escenario y las decisiones de ruta y de iteración; edita todo | Carga y edita familias, nodos, dependencias, decisiones, capacidades e incrementos; mueve ventanas | Revisa el escenario; no edita |

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Planificación** | Las familias y nodos tecnológicos se pueden enlazar con productos y nodos de la PBS; un nodo enlazado toma su fecha de fin y su avance. | Traza |
| **V&V** | Un nodo tecnológico o una decisión se puede enlazar con actividades de V&V; un ensayo enlazado toma su resultado (fallo, hecho o pendiente) en la vista Iteraciones. | Traza |
| **Requisitos** | Familias, nodos y decisiones se pueden enlazar con los requisitos que los motivan. Una capacidad enlazada cuenta la verificación de sus requisitos y de los que cuelgan de ellos en el hito que la pone en servicio. | Traza y resumen publicado |
| **Cuadro de mando** | Familias, nodos y puntos de no retorno próximos o vencidos sin ruta. | Escenario publicado |
| **Calificación** | Los nodos y decisiones se pueden enlazar con elementos o requisitos normativos; un hito enlazado con un elemento se cumple cuando están cerrados todos los requisitos de ese elemento y de los que cuelgan de él. | Traza |

Los objetos de Roadmap tienen referencia propia (`road:<id>`): aparecen en el buscador común y en el panel **Trazas** de los demás módulos. Un enlace `?ir=road:<id>` abre la vista donde se ve el objeto (Cartera, Sinergias, Capacidades, Decisiones o Iteraciones). Lo que da datos reales (hitos, ensayos, nodos y capacidades) se enlaza desde **Datos reales…** en cada hito de la vista Iteraciones. Los nodos enlazados con la PBS, los ensayos enlazados con V&V, los hitos enlazados con Calificación y las capacidades enlazadas con Requisitos toman sus datos reales (ver *Datos reales*).

En **Conexiones** (pantalla inicial) las capacidades y los hitos cuelgan de su familia, las ventanas de su infraestructura y los ensayos previstos de su infraestructura (la ventana de un ensayo se calcula, no se guarda). Una capacidad sin requisitos enlazados sale como «Capacidad sin definir». Ver la sección *Conexiones* del manual de usuario.

Roadmap usa la tipografía y la paleta de Vértice, en claro y en oscuro según el sistema.

**Flujo típico**: definir familias y nodos tecnológicos compartidos → registrar decisiones con su punto de no retorno y sus rutas → planificar capacidades e incrementos → enlazarlos con la PBS y con las actividades de V&V que los respaldan.
