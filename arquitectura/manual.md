# Manual de Arquitectura

Vértice 2.0 · manual del módulo Arquitectura, sin activar todavía · [manual general](../docs/manual-usuario.md) · [cómo se conectan los módulos](../docs/arquitectura-uso.html) · [referencia técnica](modulo/README.md)

> El módulo no sale todavía en la aplicación. Este manual describe cómo funciona cuando se activa (ver [README](README.md)).

## Para qué sirve

Guarda la arquitectura del sistema como un **modelo** (capacidades, nodos, actividades, servicios, recursos, conexiones) y dibuja con él las vistas NAFv4.1. Un elemento existe una sola vez, aunque salga en varias vistas: si cambia su nombre, cambia en todas.

## Primeros pasos

1. Al crear el proyecto, elige la **notación**: UML o ArchiMate. Es la misma para todo el equipo.
2. En la pantalla inicial (**A**), el administrador asigna los roles.
3. Pulsa **Nueva vista** y elige su tipo.
4. Arrastra elementos desde la paleta **Crear:** al lienzo y une unos con otros.
5. Enlaza los elementos con sus requisitos en el panel de la derecha.
6. Mira **¿Listo?**, envía la vista a revisión y apruébala.

El **Tutorial** de la cabecera recorre la página.

## Vistas

| Vista | Qué enseña |
| --- | --- |
| **C1** | Capacidades y cómo se descomponen |
| **C3** | De qué otras capacidades depende cada una |
| **L2** | Los nodos y con quién intercambian |
| **L3** | Los flujos de información entre nodos |
| **L4** | Las actividades y la capacidad a la que contribuyen |
| **L4-P4** | Qué recurso ejecuta cada actividad, y con qué función |
| **S1** | Los servicios y cómo se descomponen |
| **P1** | Los tipos de recursos: equipos, software, plataformas y roles |
| **P2** | De qué se compone cada recurso |
| **P3** | Las conexiones físicas entre recursos, con sus interfaces y protocolos |

## Dibujar

- **Moverse**: rueda o pellizco para acercar y alejar; arrastra el fondo para desplazar. **Lista de vistas** y **Ficha** ocultan las columnas laterales y dejan más sitio.
- **Crear**: arrastra un tipo de la paleta al lienzo, o púlsalo.
- **Relacionar**: selecciona una caja y arrastra el punto de su borde derecho hasta otra. Solo se ofrecen las relaciones válidas entre esos dos tipos.
- **Colocar**: arrastra las cajas, o usa **Recolocar vista**, **Alinear**, **Distribuir** y **Rejilla**. Mayús+clic selecciona varias y las flechas las mueven. Mover cajas no cambia el estado de la vista.
- **Deshacer y rehacer**: Ctrl+Z y Ctrl+Y, hasta 20 pasos de la vista abierta.
- **Quitar de la vista** deja el elemento en el modelo; **Borrar** lo elimina de todas las vistas y avisa de lo que arrastra.
- **Impacto**, en el panel, dice qué se vería afectado si cambia el elemento.

Si otra persona tiene abierta la misma vista, la cabecera dice «También aquí: …».

## Notación

| | UML | ArchiMate |
| --- | --- | --- |
| Norma | [UML 2.5.1](https://www.omg.org/spec/UML/2.5.1), con los estereotipos de [UAFML 1.2](https://www.omg.org/spec/UAF/1.2) | [ArchiMate 3.2](https://pubs.opengroup.org/architecture/archimate32-doc.singlepage/) y la guía de la OTAN para NAFv4 |
| Se nota en | El estereotipo de cada caja y la forma de cada línea | El color de la capa y el tipo de cada caja |

No son del todo equivalentes: una relación que la notación no sabe expresar se dibuja como la genérica y sale en Avisos, sin impedir aprobar. El administrador puede cambiar la notación en **Ajustes**, que dice antes qué relaciones perderían su símbolo. Los datos no cambian.

## Aprobar una vista

Una vista pasa por **Propuesto**, **En revisión**, **Aprobado** y **Retirado**. Un editor la envía a revisión, un revisor puede dar el visto bueno y un responsable la aprueba. Añadir un elemento a una vista aprobada la devuelve a revisión.

El administrador elige en **Ajustes** cuánto se exige:

| Perfil | Qué impide aprobar y cerrar |
| --- | --- |
| **Exploración** (de partida) | Solo los errores del modelo |
| **Estándar** | Además, capacidades sin requisito, actividades o nodos sin recurso, fronteras externas o críticas sin contrato, presupuestos excedidos y riesgos aceptados vencidos |
| **Estricto** | Además, casi todo lo pendiente: decisiones por revisar, ICD y contratos sin aprobar o con cambios, y presupuestos incompletos |

**¿Listo?** lista lo que falta con ese perfil y lleva a cada cosa. El responsable puede **eximir** un bloqueo con motivo y fecha; los errores del modelo no se eximen.

## Las demás pantallas

| Botón | Para qué |
| --- | --- |
| **Matriz** | La trazabilidad de capacidad a actividad, servicio y recurso |
| **Flujos** | Los flujos de las L3, qué conexión de las P3 lleva cada uno, qué se pierde si cae una y los bloqueantes |
| **Asignación** | Qué recurso hace cada actividad y dónde está cada nodo. Se cambia pulsando la celda; **Huecos** dice lo que falta |
| **ICD** | El **ICD** describe las interfaces de un componente; el **contrato**, lo que acuerdan dos componentes conectados. Cada aprobación guarda una versión y luego se ve qué ha cambiado |
| **Decisiones** | Los **ASR** (requisitos que condicionan la arquitectura) y los **ADR** (qué se decidió y por qué) |
| **Presupuestos** | El reparto del límite de un ASR: latencia, disponibilidad, capacidad… |
| **Líneas base** | Congelar las vistas aprobadas y compararlas con el estado actual |

### Decisiones

- Un **ASR** lo propone un editor de Arquitectura y lo confirma un Revisor o Responsable de **Requisitos** que no lo haya propuesto.
- Un **ADR** aceptado no se edita: se sustituye por otro. El anterior sigue vigente hasta que se acepta el nuevo.
- Si cambia un requisito, su ASR y los ADR que se apoyan en él salen «por revisar».

### Presupuestos

El límite se lee siempre del requisito y no se escribe aquí. Si el total se excede, el responsable puede aceptar el riesgo con motivo, encargado y fecha.

La **masa, el volumen, la potencia y la energía no se reparten aquí**, sino en Configuración.

### Líneas base

Un responsable o administrador crea la propuesta y un responsable la cierra. Al cerrarla se congelan las vistas **aprobadas**, sus trazas y sus presupuestos; después no se modifica. Si su fichero se altera, sale como «ALTERADA». No se puede volver al modelo de una línea base: solo verla, compararla y exportarla.

## Importar y exportar

- **Importar Excel…** e **Importar ArchiMate…** solo añaden: lo que ya existe se deja como está y lo nuevo entra como «Propuesto». Antes de importar se ve el resumen y las filas con error. Hay plantilla para el Excel.
- **Exportar…** reúne todas las salidas:

| De la vista abierta | Del proyecto completo |
| --- | --- |
| SVG, PNG, Markdown, PlantUML | Markdown, ArchiMate (.xml, para Archi o Sparx EA), documento PDF, paquete de diseño (.zip) y matriz en Excel |

El **paquete de diseño** lleva un PDF con todo y una carpeta por vista elegida, con su `.puml` y su ficha `.md`; aparte, los ICD, contratos, ADR y presupuestos que las tocan. El PDF y el paquete pueden salir del estado actual o de una línea base cerrada. PlantUML coloca las cajas a su manera: no conserva las posiciones del lienzo.

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Requisitos** | Capacidades, servicios, nodos, actividades, recursos, flujos y conexiones se enlazan con los requisitos que cubren, y la ficha del requisito los enseña. Requisitos confirma los ASR. | Traza y requisitos leídos |
| **Configuración** | El árbol de configuración trae los equipos creados aquí, con su traza. Los límites SWaP los fija el requisito y los reparte Configuración; Arquitectura los enseña. Su CCB puede citar un ADR aceptado. | Modelo publicado y traza |

La autonomía vinculada en Configuración se reparte allí y sale de Presupuestos. Roadmap no toma todavía las capacidades de Arquitectura.

## Roles en Arquitectura

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Elige la notación, el perfil de rigor y los ajustes; asigna los roles; edita | Aprueba vistas, ICD, contratos y ADR; cierra líneas base; acepta riesgos y exime bloqueos; edita | Crea y edita elementos, relaciones y vistas; las envía a revisión | Da el visto bueno; no edita |

Quien editó algo por última vez no puede aprobarlo.

**Flujo típico**: capacidades (C1) trazadas a requisitos → nodos, flujos y actividades (L2, L3, L4) → recursos y conexiones (P1, P2, P3) → asignación, ICD y decisiones → aprobar las vistas → cerrar la línea base → exportar el documento.
