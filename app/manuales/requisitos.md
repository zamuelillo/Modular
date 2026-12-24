# Manual de Requisitos

Vértice 2.0 · manual del módulo Requisitos · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Proyecto y carpeta**: todos los módulos trabajan sobre la carpeta del proyecto activo, que se elige en la pantalla inicial. En la demostración del navegador la carpeta está simulada.
- **Acceso**: el módulo solo aparece si tienes un rol en él o «solo lectura». Los roles los asigna el superusuario o el Administrador del módulo en la pantalla inicial › **Usuarios y roles**.
- **Cabecera común**: proyecto, estado de la carpeta, usuario y roles, **Proyecto…**, ✉ buzón de mensajes entre módulos, **Tutorial**, **Buscar** (Ctrl K) y **Cambiar perfil**.
- El funcionamiento común (instalación, trabajo en equipo, copias, paquete `.vertice`, atajos y solución de problemas) está en el [manual general](../manual-usuario.md).

## Para qué sirve

Requisitos es donde se escriben, revisan y aprueban los requisitos del proyecto, con su redacción EARS, sus criterios numéricos, sus márgenes SWaP y sus planes de verificación. Lo aprobado se congela en baselines.

## Pestañas

| Pestaña | Para qué |
| --- | --- |
| Requisitos | Árbol por sistema y nivel, y la ficha del requisito elegido |
| Diagrama | Mapa de relaciones entre requisitos y nodos externos |
| Matriz | Matriz de trazabilidad directa e inversa, con los huecos; exportar a CSV o imprimir en PDF |
| Baselines | Propuestas y baselines cerradas; comparación con la versión actual |
| Conflictos | Cambios tuyos que chocaron con los de otro usuario, con las dos versiones |
| Registro | Decisiones y cambios de rol, encadenados por hash |
| Copias | Copias de seguridad del documento oficial y restauración |
| Usuarios y roles | Acceso directo a la gestión común de usuarios |
| Configuración | Sistemas, tipos, fases, tolerancias y unidades SWaP |
| Migración | Importar datos de Vértice 1.x o del Redactor sin tocar el origen |
| Importar CSV | Cargar requisitos nuevos (entran como Propuesto, con plantilla) o traer y reimportar requisitos de DOORS (ver más abajo) |
| Prueba técnica | Comprobar que la carpeta de red bloquea bien entre equipos |

## El árbol y los filtros

Los requisitos se ordenan por sistema y por nivel: L0 → L1 → L2. Cada sistema y cada requisito con hijos se pliega con su flecha; Vértice recuerda lo plegado en cada equipo. Arriba hay un buscador (ID, título o texto) y filtros por estado, tipo y nivel. **+ Nuevo** crea un requisito (solo con rol de Técnico). Un ✉ junto a un requisito indica que tiene mensajes abiertos o nuevos.

## La ficha del requisito

- **Identidad**: identificador `SISTEMA-NIVEL-NNN`, título, tipo, nivel, sistema, autor y fecha.
- **Redacción EARS** (en inglés): *While* (estado), *When* (evento), *Where* (característica), *If … then* (comportamiento no deseado), sujeto, *shall* y acción, más la restricción (conector, ≤/≥, valor y unidad). El texto se compone solo y se indica el patrón (Ubiquitous, Event-driven…). También se puede escribir en texto libre y pulsar **Convertir a EARS**.
- **Criterio para V&V**: la restricción se convierte en un criterio con tres umbrales: objetivo (OK), aceptable (con desviación) y límite (degradado). Aceptable y límite salen de las tolerancias del proyecto si no se indican.
- **Márgenes SWaP** (opcionales): Size (volumen), Weight (masa) y Power (potencia). Cada dimensión tiene asignado, actual y madurez (Estimado, Calculado, Medido). Vértice calcula el previsto, el margen y el reparto entre los hijos, y cada dimensión marcada pasa a V&V como criterio ≤.
- **Origen (source node)**: el requisito padre o un nodo externo (PBS, ADR, norma…).
- **Relaciones**: padre e hijos, y dependencias (depende de, refina a, relacionado con, en conflicto con, derivado de).
- **Plan de verificación**: una o varias filas con fase, método (T Ensayo, A Análisis, I Inspección, D Demostración, S Similaridad), MOC 0 a 9, estrategia y estado VV (No probado, Preparado, Aprobado, Omitido, Eliminado).
- **Justificación, notas, historial de versiones** y el panel de **trazas** con otros módulos (ver «Relación con los demás módulos»).

## Propietario externo

En la tarjeta Datos de la ficha, la casilla **Propietario externo** indica que el requisito es de un proveedor o socio. Al marcarla, se elige de la lista del proyecto (pantalla inicial › Ajustes › Proveedores y socios), agrupada en Proveedores y Socios, y se guarda con **Guardar cambios**. Es solo informativo: no cambia la revisión ni el estado, y también se puede poner en los requisitos de DOORS. En el árbol se ve `🏢 nombre`, la búsqueda lo encuentra y el filtro **Propietario** muestra los de un proveedor o los que no tienen. Si se renombra el proveedor, el requisito muestra el nombre nuevo; si se quita de la lista, conserva el nombre con «(ya no está en la lista)».

## Ciclo de vida

| Estado | Quién lo pone | Siguiente paso |
| --- | --- | --- |
| En progreso | El Técnico al crear o editar | Proponer |
| Propuesto | El Técnico | El Revisor inicia la revisión |
| En revisión | El Revisor | Aceptar, rechazar o devolver |
| Aceptado | El Revisor (validación técnica) | El Responsable aprueba |
| Aprobado | El Responsable (aprobación formal) | Entra en la siguiente baseline |
| Rechazado | Revisor o Responsable | Reabrir o eliminar |
| Eliminado | El Técnico al retirarlo | — |

- **Editar un requisito propuesto, en revisión, aceptado o aprobado** crea una revisión nueva y lo devuelve a En progreso. Las decisiones anteriores quedan con la revisión anterior.
- **Separación de funciones** (activa por defecto): nadie acepta ni aprueba una revisión que ha modificado él mismo.
- Cada decisión registra usuario, rol, fecha, equipo y revisión.

## Derivar

**Derivar** copia un requisito completo (EARS, criterio, SWaP y planes) a uno o varios destinos: sistema, nivel y padre. Las copias tienen identidad nueva, un enlace al origen y empiezan en **Pendiente de validar** hasta que un Revisor las valida. Desde el diagrama, **+ Derivar hijo** hace lo mismo.

## Diagrama

Filas por nivel y una fila para los nodos externos. Se colorea por estado, tipo o estado VV, con colores bien separados (también para daltonismo), una banda de color en la cabecera de cada nodo y un icono por estado (○ propuesto, ▶ en progreso, ⧗ pendiente de validar, ? en revisión, ✓ aceptado, ✓✓ aprobado, ✕ rechazado) que se repite en la leyenda; y marca avisos (problemas, SWaP sobrerrepartido). Un clic resalta la cadena de un requisito y abre un panel con **Abrir** y **+ Derivar hijo**. Se exporta a SVG o Mermaid.

## Baselines

1. El Responsable o el Administrador crea una **propuesta**: recoge todos los requisitos activos con su estado. Se puede regenerar mientras esté abierta.
2. Al **cerrarla**, se congelan solo los aprobados, con su hash. Una baseline cerrada no cambia.
3. La pestaña compara cada baseline con la versión actual: qué se añadió, cambió o retiró.

## Matriz de trazabilidad

La matriz que piden las auditorías, siempre al día con lo que publican V&V y los demás módulos.

- **Directa** (requisito → verificación): por cada requisito activo, su sistema y nivel, estado y revisión, padre e hijos, relaciones, planes VV con las actividades de V&V asignadas y su estado (*según V&V* o *declarado*), trazas con otros módulos y huecos.
- **Inversa** (objeto → requisitos): cada actividad de V&V, nodo de la PBS, elemento de Calificación o capacidad del Roadmap enlazado, con los requisitos que cubre.
- **Huecos**: sin plan de verificación; plan sin actividad ni estado declarado; verificación fallida; requisito sin aprobar; sin padre (salvo L0); hijos sin verificar; actividad de V&V asignada a un requisito retirado.
- **Base**: la versión actual o una baseline cerrada. Con una baseline se ven el texto y los planes de la baseline, el estado de verificación actual, y se marca la revisión actual si el requisito ha cambiado.
- **Solo huecos** y el filtro de texto acotan la tabla. **Exportar CSV** (para Excel: UTF-8, separador «;») e **Imprimir / PDF** salen con la cabecera de proyecto, base, fecha y autor.

Requisitos publica además un **resumen** (`requisitos/resumen.json`) con el estado y la verificación de cada requisito, para los demás módulos: Roadmap lo usa para las capacidades enlazadas. Se actualiza solo cuando cambia, mientras lo tiene abierto alguien con rol en Requisitos.

## Publicación, conflictos y copias

Trabajas sobre tu copia; Vértice publica unos segundos después de cada cambio o al pulsar **Publicar ahora**. Si otro usuario cambió campos distintos del mismo requisito, se combinan. Si cambió los mismos, tu cambio va a **Conflictos** con las dos versiones para que elijas; nunca se sobrescribe sin aviso. **Copias** guarda una versión por publicación (las últimas 300) y una diaria, y el Administrador puede restaurar cualquiera.

**Pedir a V&V** (en la tarjeta de verificación de la ficha) solo se envía sobre un requisito y un plan ya publicados: si tienen cambios sin publicar, se publican antes; si no se puede (sin conexión o con conflictos), se avisa y no se envía. La petición lleva una copia del plan pedido. Queda atendida cuando V&V asigna una actividad, aunque su respuesta tarde. El estado VV de un plan sin actividades de V&V asignadas se marca como *declarado*: lo pone el validador. Con actividades asignadas, V&V sugiere el estado y el validador lo confirma con **Aplicar**.

## Administración

Registro, Copias, Usuarios y roles, Configuración, Migración, Importar CSV y Prueba técnica están dentro de la pestaña **⚙ Ajustes**, con un menú lateral; al volver a Ajustes se abre la última sección usada.


- **Configuración**: sistemas y subsistemas, los 13 tipos (Funcional, Prestaciones, Interfaz…), fases de V&V, tolerancias del criterio y unidades y crecimiento SWaP por madurez.
- **Migración**: lee datos de Vértice 1.x o del Redactor, permite elegir la correspondencia de niveles y muestra un informe de discrepancias antes de publicar. Los requisitos entran sin aprobación.
- **Prueba técnica**: obligatoria antes de usar una carpeta de red nueva. Se ejecuta a la vez en varios equipos y la verificación debe dar CORRECTO; si no, esa carpeta no garantiza el bloqueo entre equipos y no debe usarse.

## Importar requisitos nuevos por CSV

Los requisitos que no vienen de DOORS (de un cliente, de una hoja de trabajo) se cargan en bloque desde **⚙ Ajustes › Importar CSV › Requisitos nuevos**. Pueden hacerlo el Técnico, el Responsable y el Administrador.

1. **Descargar plantilla**: un CSV para Excel con las columnas `Texto*`, `Sistema*` (código o nombre), `Nivel*` (L0, L1, L2), `Título`, `Tipo`, `Padre` (ID de Vértice de un requisito que ya existe), `Métodos` (T, A, I, D, S o su nombre, separados por comas), `Justificación` y `Notas`, con dos filas de ejemplo que se borran. En Excel, guárdalo como «CSV UTF-8».
2. **Fichero**: las columnas se reconocen por su nombre aunque cambie el orden (en español o inglés, con o sin tildes); si no, se asignan a mano.
3. **Vista previa**: qué pasará con cada fila. Son **errores** que falte el texto, el sistema o el nivel no existan o el padre no exista. Son **avisos** un tipo o método desconocido (se ignoran) y un **posible duplicado** (ya hay un requisito con el mismo texto en el mismo sistema, o se repite en el fichero). **Descargar informe (CSV)** baja la vista previa entera.
4. **Importar como Propuesto**: todo o nada; con errores no entra ninguna fila.

Cada requisito entra en estado **Propuesto**, con quien importa como autor y un ID normal de Vértice, para que pase el flujo de revisión y aprobación. Desde ese momento es un requisito como los creados en el módulo: se edita, el texto se lee como EARS si encaja y cada método de «Métodos» crea un plan de V&V «No probado» (primera fase del proyecto, MOC4). El registro anota cada requisito creado con el fichero y la línea. No hay reimportación: volver a cargar el mismo fichero crea requisitos nuevos.

## Importar de DOORS

Los requisitos cerrados de DOORS se traen por CSV desde **⚙ Ajustes › Importar CSV › De DOORS** (solo el Administrador). DOORS sigue mandando sobre ellos; en Vértice se trabaja su validación.

1. **Fichero**: el CSV exportado de DOORS (UTF-8 o Windows-1252; separador `;`, `,` o tabulador; textos con saltos de línea entre comillas).
2. **Módulo de DOORS** (SRS, IRS…): cada requisito se reconoce por *módulo + ID*, así que el mismo ID en dos módulos son dos requisitos. Si el CSV mezcla módulos, asigna la columna «Módulo de DOORS».
3. **Correspondencia de columnas**: para cada campo (ID de DOORS y texto, obligatorios; título, sistema, nivel, tipo, padre, método de verificación, justificación y notas) eliges la columna del CSV. Sistema y nivel pueden ser un valor fijo para todo el fichero. Si asignas el método de verificación, cada valor de DOORS («Test», «Analysis», «T/A»…) se asocia a un método de Vértice con su fase y MOC. Cada módulo recuerda su correspondencia para la siguiente importación.
4. **Vista previa**: qué pasa con cada línea (nuevo, cambia y qué campos, sin cambios, error) y los requisitos del módulo que ya no vienen en el fichero; solo se marcan como Eliminado si lo eliges (el CSV puede ser una vista parcial). Se descarga como informe CSV.
5. **Importar**: se publica todo de una vez como una revisión; con un error en cualquier fila no se importa nada.

Los importados entran como **Aprobado**. Al reimportar, si su contenido cambió, pasan a una revisión nueva (siguen Aprobado) y la V&V enlazada queda por revisar. Los planes de V&V se crean por cada método; al reimportar se añaden los de métodos nuevos y **nunca se borran ni se cambian** los existentes.

En la ficha, un requisito de DOORS muestra «Gestionado por DOORS» con su módulo e ID: su contenido no se edita ni pasa por decisiones en Vértice, pero sí sus planes de V&V, sus relaciones y sus notas. En el árbol se ve su `módulo:ID`, la búsqueda lo encuentra por él y el filtro **Origen** separa los de DOORS de los creados en Vértice, que conviven y se trabajan con normalidad.

## El Redactor

`herramientas/redactor-requisitos.html` es una app ligera para escribir requisitos antes de llevarlos a Vértice: EARS, criterios, SWaP y origen. Exporta CSV que se importan en V&V (**Datos › Importar requisitos**) o en Requisitos por la Migración.

## Roles en Requisitos

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Sistemas, configuración, copias, migración y roles de Requisitos | Aprueba formalmente, reabre aprobados y cierra baselines | Crea, edita y propone requisitos y planes VV; responde a las solicitudes de V&V | Revisa, acepta o rechaza; valida derivaciones y confirma el estado VV |


## Deshacer y rehacer

Los cambios de requisitos, planes, sistemas y relaciones que ya existían se pueden deshacer (↶) y rehacer (↷), hasta 3 pasos. Crear un requisito no es un paso; decidir (aprobar, rechazar…) o publicar un documento vacía la lista de pasos, porque queda registrado. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Ver «Deshacer y rehacer» en el manual de usuario.

## Relación con los demás módulos

Requisitos es el punto de partida: lo que aquí se aprueba es lo que los demás verifican, implementan o respaldan.

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **V&V** | V&V trabaja siempre sobre los requisitos de este módulo. Los nuevos o cambiados llegan solos; los cambiados aparecen en V&V como «por revisar» y sus resultados como **Re-verificar**. Los criterios definidos aquí se copian a las actividades. V&V sugiere el estado VV de cada plan y el Revisor de Requisitos lo confirma. | Vínculo automático, **Petición de verificación** (Requisitos → V&V) y **Solicitud de cambio** (V&V → Requisitos) por el buzón |
| **Planificación** | Cada requisito se puede enlazar con el nodo de la PBS que lo implementa. | Traza desde la ficha del requisito o del nodo |
| **Calificación** | Un requisito puede respaldar un requisito normativo de la base de calificación. | Traza desde cualquiera de las dos fichas |
| **Roadmap** | Un requisito se puede enlazar con una familia, un nodo tecnológico, una capacidad o una decisión del roadmap. Enlazado con una capacidad, su verificación (y la de los que cuelgan de él) cuenta en el hito que la pone en servicio. | Traza y resumen publicado |
| **Cuadro de mando** | Requisitos aprobados, en revisión y por revisar, y SWaP por encima de lo asignado. | Documento oficial |

Cuando se activen **Configuración** y **Arquitectura** (hoy no salen en la aplicación), la ficha del requisito enseñará además cuánto de su límite SWaP está asignado y qué elementos de la arquitectura lo cubren. El límite sigue siendo del requisito: si una variación no cabe, Configuración manda una solicitud, y aquí el Técnico pulsa **Preparar el cambio** (que sigue su aprobación normal) o se rechaza con un motivo.

El panel **Trazas** de la ficha del requisito muestra todo lo enlazado, con su estado en su módulo y un enlace directo para abrirlo. Si el objeto enlazado cambia de versión, la traza queda **por revisar**.

**Conexiones** (pantalla inicial) usa además la jerarquía de Requisitos: cada requisito cuelga de su padre vigente y de su sistema, y cada sistema (`req:sis/<código>`) de su sistema padre. Así el impacto de cambiar un requisito o un sistema incluye lo que cuelga de él, la asignación a la PBS se hereda del padre y la verificación sube desde los hijos. Ver la sección *Conexiones* del manual de usuario.

**Flujo típico**: redactar y aprobar el requisito → pedir la verificación a V&V → enlazarlo con su nodo de la PBS y, si lo respalda, con su requisito normativo → V&V informa del resultado y el estado VV se confirma aquí.
