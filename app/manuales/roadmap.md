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
| Incremento | Una entrega del roadmap: demostrador, IOC, bloque, mejora o FOC |
| COTS | Comprar un producto comercial en lugar de usar el nodo compartido |

## Vistas

- **Cartera**: estado de cada familia (viable, en riesgo, bloqueada), IOC proyectado y causas.
- **Sinergias**: qué familias comparten cada nodo y con qué criticidad; desde aquí se simula un fallo o el paso a COTS.
- **Infraestructura**: el calendario de medios de ensayo y sus cuellos de botella.
- **Decisiones**: cada PNR, su ruta activa, las alternativas y si están en riesgo o forzadas.
- **Capacidades**: el efecto de las rutas elegidas en los objetivos operativos.
- **Roadmap**: los incrementos de cada familia en el tiempo.
- **Grafos**: la cadena de impacto de un nodo o de una familia.
- **Datos**: las tablas del escenario, para editarlas a mano o cargarlas por CSV o JSON.

Arriba están los indicadores, la **Fecha de situación** (el «hoy» de la simulación: las decisiones con PNR anterior quedan comprometidas), **Reiniciar simulación**, **Instrucciones** y la **Vista ejecutiva**. A la derecha, el **Registro de impacto** con cada acción y todo lo que provoca en cadena.

## Guardado y permisos

El escenario se guarda en la carpeta del proyecto (`roadmap/roadmap.json`), con bloqueo y revisión, a los pocos segundos de cada cambio. Editan el Técnico, el Responsable y el Administrador de Roadmap. El Revisor y quien tiene solo lectura pueden simular, pero no se guarda nada y la página lo avisa. Si otra persona guarda, la página se recarga con su versión.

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
