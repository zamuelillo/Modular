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

Contrastado con la norma «UAFML 1.2» (OMG formal/22-07-05), que define qué extremos admite cada relación. Recomienda diagramas de SysML, que son las variantes de los de UML:

| Vista | Diagrama | En UAF |
| --- | --- | --- |
| C1, C3, S1, P1, L4, L4-P4 | Clases | Definición de bloques |
| L2, L3, P2, P3 | Estructura compuesta | Bloques internos |

L4 cabe como diagrama de clases: la norma lo admite para actividades, además del de actividad.

| Tipo | Estereotipo | Tipo | Estereotipo |
| --- | --- | --- | --- |
| Objetivo | EnterpriseGoal | Recurso, Plataforma | ResourceArtifact |
| Capacidad | Capability | Software | Software |
| Fase | ActualEnterprisePhase | Rol / Personal | Post |
| Servicio | Service | Conexión física | ResourceConnector |
| Interfaz de servicio | ServiceInterface | Función de recurso | Function |
| Nodo | OperationalPerformer | Interfaz de recurso | ResourcePort |
| Actividad | OperationalActivity | Estándar | Standard, o Protocol |
| Flujo de información | OperationalExchange | | |

| Relación | En UML | Punta en |
| --- | --- | --- |
| descompone (mismo tipo), ofrece | Composición | rombo en el todo |
| especializa | Generalización | el general |
| depende | Dependencia, sin estereotipo | aquello de lo que depende |
| contribuye | Dependencia «MapsToCapability» | la capacidad |
| soporta | Dependencia «Supports» | la actividad |
| ejecuta | Dependencia «IsCapableToPerform» | la función |
| realiza (función → actividad) | Dependencia «Implements» | la actividad |
| se asigna a (nodo → recurso) | Dependencia «Implements» | **el nodo**: en UAF es el recurso quien implementa al nodo |
| implementa (recurso → servicio) | Realización, sin estereotipo | el servicio |
| cumple | Dependencia con el texto `conformsTo` (en UAF es una propiedad, no un estereotipo) | el estándar |
| intercambia, se conecta con, usa | Asociación | — |
| realiza (recurso → actividad), descompone (objetivo → capacidad) | Dependencia genérica, con aviso (punto 4) | la actividad; la capacidad |

- La conexión física sigue siendo una caja, porque el modelo la trata como elemento con atributos, flujos e ICD. En UAF es un conector, es decir, una línea.
- «Implementa» no lleva estereotipo porque UAF solo lo admite desde un `ResourceService`, que el modelo no tiene.

## 3 · «Especializa»

Relación nueva: «A especializa a B» = A es un tipo de B. Entre elementos del mismo tipo: capacidad, servicio, recurso, software, plataforma y rol. Se dibuja en C1, S1 y P1, en las dos notaciones, con la punta en el general (en ArchiMate, Specialization).

- En el árbol, el general queda arriba.
- **No reparte cobertura:** que un tipo general esté asignado, trazado o presupuestado no cubre a los suyos, ni al revés.
- Un elemento no puede especializarse a sí mismo ni cerrar un círculo; se rechaza al crearla y, si llega por dos equipos a la vez, sale como error.
- Entra y sale por Excel, ArchiMate, PlantUML, Markdown y líneas base como las demás.

## 4 · Reglas de cada notación

Aviso nuevo, `relacion-sin-simbolo`: la notación tiene símbolo para esa clase de relación, pero no entre esos dos tipos, y se dibuja como la genérica (Association en ArchiMate, dependencia sin estereotipo en UML). Dice la relación, los tipos y la notación. **Solo avisa, con cualquier perfil de rigor:** el dibujo es válido, pero dice menos.

- **En las dos:** un recurso, software o plataforma que realiza una actividad sin función, y objetivo → capacidad.
- **Solo en ArchiMate**, entre otras: plataforma que implementa un servicio, y rol que ejecuta una función de tecnología.
- **Un rol que realiza una actividad** tiene símbolo en ArchiMate (Assignment) y no en UML.
- Las relaciones cuya forma normal es la genérica («se conecta con», «cumple» y «usa»; en ArchiMate, también «se asigna»; en UML, también «depende» e «implementa») no avisan.

## 5 · Lo que sale

- SVG, PNG, PDF, PlantUML y paquete de diseño usan la notación del proyecto. Hoy el PDF sale siempre con las cajas propias. Markdown y Excel no llevan notación.
- El fichero de intercambio ArchiMate (`.xml`) sigue disponible en los dos casos: es un formato, no un dibujo.
- PlantUML en UML usa `class` en los diagramas de clases y `component` en los de estructura compuesta, con su estereotipo.
- **Línea base:** al cerrarla congela la notación, dentro de su hash. Se ve, se exporta y se imprime con ella aunque el proyecto cambie después. Las cerradas antes conservan su hash y las cajas propias.

## Lo que decide quien lo construya

El dibujo exacto de los iconos, los textos y dónde se lee la notación en la barra. La demo pasa a UML.
