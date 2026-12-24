# Notación del proyecto: UML o ArchiMate — diseño

## Por qué

Hoy cada persona elige en su navegador si ve Arquitectura en «NAF» o en ArchiMate. Dos arquitectos pueden ver y exportar el mismo proyecto de forma distinta. Además, lo que se llama «NAF» son cajas propias de la herramienta: NAF no define notación.

**Objetivo:** que cada proyecto se dibuje y se entregue en una notación estándar, elegida al empezar, y que la herramienta diga qué no tiene relación propia en ella.

**No entra:** intercambio con Enterprise Architect o Cameo (XMI); SysML; diagramas de actividad con orden, porque el modelo no guarda qué actividad va antes; perfiles UAF completos; activar Arquitectura.

## Formas de hacerlo

- **A. Solo el dibujo.** Lo más barato, pero trata como iguales dos notaciones que no lo son.
- **B. Dibujo y reglas sobre un solo modelo — elegida por el usuario.** ICD, ADR, presupuestos, asignación y líneas base siguen valiendo para las dos.
- **C. Un modelo por notación.** Lo más fiel, pero rehace el módulo y no deja cambiar de notación.

## 1 · Elegirla

- **Al crear el proyecto.** «Nuevo proyecto» pregunta «Notación de Arquitectura: UML / ArchiMate», sin nada marcado: hay que elegir. Sale solo si Arquitectura está activa.
- **Cómo lo sabe el motor.** Un módulo puede declarar en su manifiesto preguntas para el proyecto nuevo (`opcionesCrear`). El motor las pinta y entrega las respuestas al gancho `crear` de ese módulo. El motor no sabe qué es una notación, y un módulo sin preguntas se comporta igual que hoy.
- **Proyectos sin elegir** (los que ya existen, o si al crear falló ese paso): se ven como ahora, con las cajas propias, y un aviso «Falta elegir la notación». El administrador la elige en «Ajustes». No impide trabajar, aprobar ni cerrar.
- **Cambiarla después.** Solo el administrador, en «Ajustes». Antes de guardar ve cuántas relaciones se quedan sin símbolo propio en la notación nueva y cuáles. No cambia ningún dato ni retira aprobaciones. Queda quién la cambió, cuándo y de cuál a cuál.
- El selector «Notación» desaparece de la barra; en su lugar se lee la del proyecto. No se puede volver a «sin elegir».

## 2 · Cómo se dibuja en UML

Cajas blancas con el estereotipo UAF entre comillas angulares, código y nombre. El borde conserva el color de «Color por». Las actividades y funciones llevan esquinas redondeadas; software, recursos y plataformas, su icono UML. La leyenda dice a qué tipo corresponde cada estereotipo.

| Vista | Diagrama UML |
| --- | --- |
| C1, C3, S1, P1, L4, L4-P4 | Clases |
| L2, L3, P2 | Estructura compuesta |
| P3 | Despliegue |

| Tipo | Estereotipo | Tipo | Estereotipo |
| --- | --- | --- | --- |
| Objetivo | EnterpriseGoal | Recurso, Plataforma | ResourceArtifact |
| Capacidad | Capability | Software | Software |
| Fase | EnterprisePhase | Rol / Personal | Post |
| Servicio | ServiceSpecification | Conexión física | ResourceConnector |
| Interfaz de servicio | ServiceInterface | Función de recurso | Function |
| Nodo | OperationalPerformer | Interfaz de recurso | ResourceInterface |
| Actividad | OperationalActivity | Estándar | Standard, o Protocol |
| Flujo de información | OperationalExchange | | |

| Relación | En UML |
| --- | --- |
| descompone (mismo tipo) | Composición |
| descompone (objetivo → capacidad) | Dependencia «trace» |
| especializa | Generalización |
| implementa | Realización |
| intercambia, se conecta con | Asociación |
| ofrece | Composición |
| depende, contribuye, soporta, realiza, ejecuta, se asigna, usa, cumple | Dependencia con su etiqueta: «depends», «MapsToCapability», «supports», «IsCapableToPerform» (realiza y ejecuta), «allocate», «use», «ConformsTo» |

- La conexión física sigue siendo una caja, porque el modelo la trata como elemento con atributos, flujos e ICD. En UML puro sería una línea.
- **Los nombres UAF están sin contrastar con la norma:** `omg.org` rechaza la descarga automática. Van en una sola tabla del código para corregirlos en un sitio.

## 3 · «Especializa»

Relación nueva: «A especializa a B» = A es un tipo de B. Entre elementos del mismo tipo: capacidad, servicio, recurso, software, plataforma y rol. Se dibuja en C1, S1 y P1, en las dos notaciones, con la punta en el general (en ArchiMate, Specialization).

- En el árbol, el general queda arriba.
- **No reparte cobertura:** que un tipo general esté asignado, trazado o presupuestado no cubre a los suyos, ni al revés.
- Un elemento no puede especializarse a sí mismo ni cerrar un círculo; se rechaza al crearla y, si llega por dos equipos a la vez, sale como error.
- Entra y sale por Excel, ArchiMate, PlantUML, Markdown y líneas base como las demás.

## 4 · Reglas de cada notación

Aviso nuevo, `relacion-sin-simbolo`: la notación tiene símbolo para esa clase de relación, pero no entre esos dos tipos, y se dibuja como la genérica (Association en ArchiMate, «trace» en UML). Dice la relación, los tipos y la notación. **Solo avisa, con cualquier perfil de rigor:** el dibujo es válido, pero dice menos.

- En ArchiMate afecta, por ejemplo, a plataforma que implementa un servicio o a software que realiza una actividad sin función.
- En UML, a objetivo → capacidad.
- Las relaciones cuya forma normal es la genérica («se conecta con», «cumple», «usa», «se asigna») no avisan.

## 5 · Lo que sale

- SVG, PNG, PDF, PlantUML y paquete de diseño usan la notación del proyecto. Hoy el PDF sale siempre con las cajas propias. Markdown y Excel no llevan notación.
- El fichero de intercambio ArchiMate (`.xml`) sigue disponible en los dos casos: es un formato, no un dibujo.
- PlantUML en UML usa `class`, `component`, `node` e `interface` con su estereotipo.
- **Línea base:** al cerrarla congela la notación, dentro de su hash. Se ve, se exporta y se imprime con ella aunque el proyecto cambie después. Las cerradas antes conservan su hash y las cajas propias.

## Lo que decide quien lo construya

El dibujo exacto de los iconos, los textos y dónde se lee la notación en la barra. La demo pasa a UML.
