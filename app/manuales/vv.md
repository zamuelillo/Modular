# Manual de V&V

Vértice 2.0 · manual del módulo V&V · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Proyecto y carpeta**: todos los módulos trabajan sobre la carpeta del proyecto activo, que se elige en la pantalla inicial. En la demostración del navegador la carpeta está simulada.
- **Acceso**: el módulo solo aparece si tienes un rol en él o «solo lectura». Los roles los asigna el superusuario o el Administrador del módulo en la pantalla inicial › **Usuarios y roles**.
- **Cabecera común**: proyecto, estado de la carpeta, usuario y roles, **Proyecto…**, ✉ buzón de mensajes entre módulos, **Tutorial**, **Buscar** (Ctrl K) y **Cambiar perfil**.
- El funcionamiento común (instalación, trabajo en equipo, copias, paquete `.vertice`, atajos y solución de problemas) está en el [manual general](../manual-usuario.md).

## Para qué sirve

V&V lleva la verificación y validación de punta a punta: qué actividad verifica cada requisito, cómo se ejecutó, con qué resultado, quién lo firmó y qué no conformidades abrió. Sus requisitos vienen del módulo Requisitos, con el que queda vinculado solo.

## Secciones

Las pestañas se agrupan en cuatro secciones:

| Sección | Pestañas |
| --- | --- |
| Trazabilidad | Vista V · Mapa de salud · Requisitos · Matriz · Tendencias |
| Ejecución | Actividades · Checklists |
| Calidad | No conformidades · Firmantes · Auditoría |
| Configuración | Proyecto, campañas y aeronaves · Parámetros · Segmento tierra · Funciones de ensayo · Datos |

Los indicadores de arriba resumen el estado del proyecto; al pulsarlos se filtran las vistas.

## Estados de un resultado

Cada actividad y cada requisito tienen un estado calculado a partir de sus ejecuciones:

| Estado | Significado | Color |
| --- | --- | --- |
| OK | Cumple el objetivo | Verde |
| Con desviación | Entre objetivo y aceptable | Verde |
| Con concesión | No cumple, pero se aceptó «usar tal cual» con una NC | Verde |
| Degradado | Entre aceptable y límite | Ámbar |
| Fallo | Fuera del límite | Rojo |
| Bloqueado | Una NC bloqueante lo impide | Rojo |
| Re-verificar | Cambió el requisito o el criterio después de ejecutar | Azul |
| Pendiente de validación / Inválido | Falta checklist, medidas o firmas | Azul |
| Sin ejecutar | Todavía no hay ejecución | Gris |

## Trazabilidad

- **Vista V**: los niveles de requisitos a la izquierda y las actividades que los verifican a la derecha, coloreados por estado. Un clic abre la ficha. Se puede ajustar a la pantalla y enfocar una rama.
- **Mapa de salud**: el estado por subsistema y nivel de un vistazo.
- **Requisitos**: la lista de requisitos con su cobertura. Los que han cambiado en Requisitos aparecen como «por revisar» y los retirados, aparte, para confirmar la retirada o reincorporarlos.
- **Matriz**: requisitos frente a subsistemas, con el estado en cada celda. Se exporta a CSV o Excel.
- **Tendencias**: la evolución de los resultados en el tiempo, con filtros por campaña y aeronave.

## Actividades

Una actividad es un ensayo, un análisis, una inspección o una demostración que verifica uno o varios requisitos.

- **Nueva actividad**: desde la pestaña o desde un requisito. Se indican tipo, entorno (vuelo, tierra, banco, simulación…), nivel, requisitos que verifica y criterios.
- **Criterios**: cada uno con objetivo, aceptable y límite, y el sentido (≤ o ≥). **Traer de los requisitos** copia los criterios definidos en Requisitos. Cambiar los umbrales de una actividad con resultados exige un motivo, y esos resultados pasan a **Re-verificar**.
- **Una actividad sin criterio numérico** se evalúa por veredicto (OK o Fallo) con su justificación.
- **Criterio cualitativo**: en un ensayo o un vuelo, un criterio puede ser cualitativo (tipo «Cualitativo»), por ejemplo «El paracaídas se despliega correctamente». No tiene unidad ni umbrales: en la ejecución se registra **Cumple**, **Cumple con observaciones** o **No cumple**, que cuentan como Correcto, Desviación o Fallo.
- **Checklist**: en la ficha de la actividad se elige qué plantilla usa: la predeterminada de su entorno u otra con nombre (por ejemplo, una para el ensayo #01 SIL y otra para el #02).
- **Adjuntos**: fotos, vídeos, logs o cualquier fichero (**Adjuntar ficheros…**) y enlaces a ellos (**Añadir enlace**: dirección web o ruta de red). Los ficheros se copian a la carpeta del proyecto (`vv/adjuntos/`) con su huella SHA-256; en el escritorio se abren con su programa. En la demostración del navegador se admiten ficheros de hasta 5 MB.

## Ejecuciones

Una ejecución es una vez que se hace una actividad, en una aeronave y, opcionalmente, en una campaña. Su ficha se abre en el panel lateral, que se puede ensanchar arrastrando su borde izquierdo.

1. **Nueva ejecución** desde la ficha de la actividad: aeronave, campaña, configuración de lanzamiento (segmento tierra) y personas en cada función.
2. **Checklist** por fases: antes, durante y después del ensayo. Cada punto se marca como pendiente, OK, KO o N/A (teclas 1 a 4). Un punto puede tener subtareas. **Marcar pendientes como OK** da por buenos los que quedan en una fase.
3. **Medidas**: el valor de cada criterio. Vértice calcula el veredicto (OK, con desviación, degradado o fallo). En los criterios cualitativos se elige cumple, con observaciones o no cumple; con observaciones, se escriben en el campo que aparece al lado (es obligatorio), quedan firmadas con la ejecución y salen en los documentos.
4. **Adjuntos de la ejecución**: como en la actividad (registros de vuelo, vídeos, fotos…). Con la ejecución cerrada ya no se añaden ni se quitan.
5. **Evidencias**: ficheros adjuntos, con su huella.
6. **Firmas**: cuando la ejecución es válida, firman las funciones que exige su checklist (siempre el Responsable del ensayo y el Revisor independiente; además, según los documentos, Director de ensayo, Inspector, Piloto, Calidad…). Cada firmante usa su frase de paso.
7. Con todas las firmas, la ejecución queda **cerrada y bloqueada**: nadie puede cambiarla.
8. **Reabrir** solo lo puede hacer el Chief Engineer, con motivo y su firma; si los parámetros lo piden, también Calidad.

Según los parámetros, algunas actividades (por nivel, entorno o criticidad) exigen además una **firma cualificada**: el PDF del informe firmado con un certificado reconocido. Vértice comprueba que el PDF corresponde al contenido.

Desde una ejecución se exportan el **informe** (PDF o Word), el **paquete verificable** (JSON con hashes y firmas, que cualquiera puede comprobar en Configuración › Datos › **Verificar un paquete de firmas**) y los resultados en **Excel**.

## No conformidades (NC)

- Se crean desde una ejecución en fallo o desde la pestaña, con su nivel: **Bloqueante** (bloquea lo afectado), **Degradante** (lo limita) o **Sin impacto técnico** (aviso).
- Avanzan por: Abierta → En análisis → Disposición decidida → Acción implementada → Eficacia verificada → Cerrada. También pueden anularse.
- **Disposiciones**: corregir y re-verificar, aceptar con concesión («usar tal cual»), cambiar el requisito o anular. Una NC bloqueante no admite concesión.
- **Bajar el nivel** de una NC exige firma. **Cerrar** solo lo puede hacer el Chief Engineer.
- Se exportan a CSV y a documento.

## Campañas

Una campaña agrupa ejecuciones de un periodo (por ejemplo, «Ensayos en vuelo de mayo»). Si hay ejecuciones sin campaña que encajan por fechas, aeronave y entorno, un botón las asigna todas de una vez («Asignar 3 ejecuciones sin campaña que encajan»). Se puede cambiar la campaña de una ejecución sin alterar su huella, cerrarla para que no admita más, descargar sus evidencias en un ZIP con manifiesto y eliminarla (pide confirmación; sus ejecuciones quedan sin campaña).

## Calidad: firmantes y auditoría

- **Firmantes**: cada persona que firma crea su clave con una frase de paso. Las claves se pueden **revocar** (las firmas posteriores dejan de valer) y verificar con su acreditación.
- **Funciones de ensayo**: la asignación de funciones la firma el Chief Engineer.
- **Auditoría**: el registro de todos los cambios, encadenado por hash. **Verificar** comprueba que nadie lo ha alterado.

## Configuración

- **Proyecto, campañas y aeronaves**: nombre y fase del proyecto, campañas, y aeronaves con su número de serie, estado y configuración por subsistema.
- **Parámetros**: niveles, subsistemas, criticidades, entornos, plantillas de checklist por entorno (en la pestaña Checklists: además de la predeterminada de cada entorno, plantillas con nombre que se **crean** con **Nueva plantilla** —vacías o como copia de la predeterminada—, se **duplican**, **renombran** y **eliminan**; cada punto se **edita** —texto, fase, tipo y sección del documento—, se **reordena** con ↑ ↓ y sus subpuntos se quitan con ✕; **PDF** saca la plantilla para imprimirla y rellenarla a mano. Las ejecuciones ya registradas conservan su checklist), política de firma cualificada y si reabrir requiere Calidad. Cambiar la criticidad pide confirmación; renombrar un subsistema se propaga; no se puede quitar uno en uso.
- **Segmento tierra**: tipos de equipo con sus campos (texto, número, lista, ángulo), equipos por número de serie y configuraciones de lanzamiento (catapulta y boosters con orden y retardo). La configuración elegida se copia en la ejecución y en el informe.
- **Datos**: importar y exportar requisitos, actividades y resultados (CSV y Excel), configuración (JSON), copias de seguridad y restaurar el ejemplo.

## Vínculo con Requisitos

V&V se vincula solo con el módulo Requisitos del mismo proyecto: un proyecto de V&V por carpeta. Los requisitos llegan de Requisitos y no se editan en V&V. Para pedir un cambio, **Pedir cambio** envía una solicitud al buzón de Requisitos. V&V sugiere el estado VV de cada plan y el Revisor de Requisitos lo confirma (ver «Relación con los demás módulos»).

- **Peticiones de Requisitos**: llegan al buzón aunque falle otro paso de la sincronización. Se atienden en la **Bandeja** creando o asignando una actividad. La asignación deja una traza con la petición, así que cuenta como atendida aunque fallara escribir la respuesta. Si el requisito aún no está en la copia de V&V (Requisitos no lo ha publicado o se ha retirado), la Bandeja lo indica y se podrá atender en cuanto se publique.
- **Asignaciones**: las trazas de la carpeta mandan. Lo que añades o quitas en V&V se escribe como traza; nunca se retira la asignación de otra persona porque tu copia vaya por detrás.
- **Errores**: si no se puede sincronizar con Requisitos (p. ej. `requisitos.json` a medio sincronizar), aparece un aviso con la causa, la hora de la última sincronización correcta y **Reintentar ahora**.

## Roles en V&V

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Configuración (niveles, parámetros, plantillas), funciones de ensayo y roles de V&V | Aprueba y decide: cierres, concesiones y conformidad | Actividades, campañas, ejecuciones y NC; atiende las peticiones de verificación | Revisión independiente de ejecuciones y NC |


## Deshacer y rehacer

Cada cambio guardado de actividades, requisitos, ejecuciones, firmantes, no conformidades o datos del proyecto se puede deshacer (↶) y rehacer (↷), hasta 3 pasos. Lo que toca firmas (firmar o anular) no se deshace y vacía la lista de pasos. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Ver «Deshacer y rehacer» en el manual de usuario.

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Requisitos** | Las actividades verifican requisitos de Requisitos; los cambios allí marcan aquí lo que hay que re-verificar. Los criterios de los requisitos se traen a las actividades. El estado VV que sugiere V&V lo confirma el Revisor de Requisitos. | Vínculo automático; **Petición de verificación** llega por el buzón y **Solicitud de cambio** se envía desde aquí |
| **Calificación** | Una actividad enlazada con un requisito normativo aporta su evidencia: si cumple, Calificación sugiere «Evidencia emitida» y su Responsable lo confirma. | Traza actividad ↔ requisito normativo |
| **Planificación** | Una actividad se puede enlazar con el nodo de la PBS sobre el que se hace (por ejemplo, el ensayo de propulsión con su nodo). | Traza |
| **Roadmap** | Las actividades se pueden enlazar con ensayos, nodos tecnológicos o decisiones. Un ensayo enlazado toma aquí su resultado: un fallo o un degradado lo lleva a una ventana posterior, y uno correcto lo da por hecho. | Traza y resumen publicado |
| **Cuadro de mando** | Requisitos verificados, actividades, ejecuciones que hay que re-verificar, fallos y NC abiertas, con enlace a cada una. | Resumen publicado |

V&V publica un resumen (`vv/resumen.json`) con el estado de actividades y ejecuciones: los demás módulos lo usan para mostrar el estado de lo enlazado sin abrir los datos de V&V.

**Flujo típico**: llega una petición de verificación → se define la actividad (criterios numéricos o cualitativos, plantilla de checklist) → se registra la ejecución, se completa la checklist, se miden los criterios y se adjuntan los registros → se firma → el resultado vuelve a Requisitos (estado VV) y, como evidencia, a Calificación.
