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
| Hito | Una entrega del roadmap: demostrador, IOC, bloque, mejora o FOC, o un hito de calificación |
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
- **Roadmap**: los incrementos de cada familia en el tiempo.
- **Iteraciones**: si cada hito entra en su fecha, con sus causas, y las decisiones de iteración.
- **Grafos**: la cadena de impacto de un nodo o de una familia.
- **Datos**: las tablas del escenario, para editarlas a mano o cargarlas por CSV o JSON.

Arriba están los indicadores, la **Fecha de situación** (el «hoy» de la simulación: las decisiones con PNR anterior quedan comprometidas), **Reiniciar simulación**, **Instrucciones** y la **Vista ejecutiva**. A la derecha, el **Registro de impacto** con cada acción y todo lo que provoca en cadena.

## Iteraciones y decisiones

La vista **Iteraciones** calcula, para cada hito, su **fecha posible** y la compara con su fecha objetivo:

- La cadena es: el nodo está listo (por su fecha estimada o, si no la tiene, por el TRL que le falta) → su ensayo ocupa la primera ventana de su infraestructura en la que cabe → el hito se cumple cuando terminan sus ensayos, sus nodos están listos y se cumplen los hitos que requiere (por ejemplo, *SQUALL Bloque 1* requiere *SQUALL calificado*, que requiere *INS calificada*).
- Un ensayo que no está listo a tiempo **pierde la ventana** y pasa a la siguiente; si la ventana está llena (cada una admite un número de ensayos a la vez), también.
- **Estados**: *Entra* (con margen), *En riesgo* (dentro del margen de riesgo del escenario), *No entra* (llega tarde, un ensayo no cabe en ninguna ventana, una capacidad está bajo umbral o una decisión no tiene ruta viable) y *Cumplido*. Cada hito muestra sus causas.
- **Novedades**: un hito que pasa a riesgo o deja de entrar, o cuyas causas cambian (por ejemplo, al mover una ventana), se marca como *Novedad* hasta que el Responsable lo revisa o decide. **Novedades · n** filtra la lista.
- **Decisión de iteración** (Responsable o Administrador, con motivo obligatorio): **Pasar a otro hito** una capacidad, un nodo o un ensayo (a un hito posterior de la misma familia), **Mantener con riesgo**, **Sacar del plan** o **Replanificar** la fecha objetivo. Queda en el hito y en el registro de impacto.

En **Infraestructura**, cada tarjeta muestra sus **ventanas**. **Mover** cambia sus fechas actuales o su estado (prevista, confirmada o cancelada) con un motivo; la fecha planificada se conserva y el movimiento queda en su historial. Mueven ventanas el Técnico, el Responsable y el Administrador. El deslizador de retraso sigue siendo una simulación.

En esta versión todo sale de los datos de Roadmap (previstos); los datos reales de Planificación, V&V y Calificación llegarán en la siguiente.

## Guardado y permisos

El escenario se guarda en la carpeta del proyecto (`roadmap/roadmap.json`), con bloqueo y revisión, a los pocos segundos de cada cambio. Editan el Técnico, el Responsable y el Administrador de Roadmap. El Revisor y quien tiene solo lectura pueden simular, pero no se guarda nada y la página lo avisa. Si otra persona guarda, la página se recarga con su versión. Las decisiones de iteración, lo revisado y los movimientos de ventana se guardan aparte del escenario: **Reiniciar simulación** no los borra.

## Relación con los demás módulos

Las familias, los nodos y las decisiones se pueden enlazar desde el panel de trazas de los demás módulos (`road:<id>`): por ejemplo, una familia con su producto de la PBS o un nodo con la actividad de V&V que lo madura. Queda pendiente que un fallo de V&V o un retraso de la PBS marquen solos el nodo enlazado.

Roadmap usa la tipografía y la paleta de Vértice, en claro y en oscuro según el sistema.

## Roles en Roadmap

el Administrador configura el escenario y asigna sus roles; el Responsable aprueba el escenario y las decisiones de ruta; el Técnico carga y edita familias, nodos, dependencias, decisiones, capacidades e incrementos; el Revisor revisa sin editar.

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Planificación** | Las familias y nodos tecnológicos se pueden enlazar con productos y nodos de la PBS. | Traza |
| **V&V** | Un nodo tecnológico o una decisión se puede enlazar con actividades de V&V: sus resultados ayudan a valorar retrasos e impactos. | Traza |
| **Requisitos** | Familias, nodos y decisiones se pueden enlazar con los requisitos que los motivan. | Traza |
| **Calificación** | Los nodos y decisiones se pueden enlazar con elementos o requisitos normativos. | Traza |

Las familias, nodos y decisiones de Roadmap son objetos trazables (`road:<id>`): aparecen en el buscador común y en el panel **Trazas** de los demás módulos.

**Flujo típico**: definir familias y nodos tecnológicos compartidos → registrar decisiones con su punto de no retorno y sus rutas → planificar capacidades e incrementos → enlazarlos con la PBS y con las actividades de V&V que los respaldan.
