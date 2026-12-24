# Módulo Arquitectura

Módulo de Vértice que guarda el modelo de arquitectura NAFv4.1 + Taxonomía C3 de un proyecto (capacidades, nodos, actividades, servicios y recursos) y dibuja automáticamente sus vistas en SVG: C1, C3, L2/L3, L4, L4-P4, S1, P1/P2 y P3. Permite trazar los elementos a los requisitos del módulo Requisitos, valida el modelo, ofrece una matriz de trazabilidad y exporta a SVG, PNG, Markdown, PlantUML, ArchiMate, PDF y Excel desde una sola ventana «Exportar…».

## Ficheros

| Fichero | Qué es |
| --- | --- |
| `modulo.json` | Manifiesto del módulo (contrato v3): roles, prefijo de trazas `arq`, ganchos y API pública |
| `index.html`, `css/` | La página y sus estilos |
| `js/app.js` | Página: lista de vistas, cabecera, lienzo, panel, avisos y tutorial |
| `js/salidas.js` | Matriz de trazabilidad en pantalla y a Excel; exportación de vistas y proyecto (`descargar()`) |
| `js/presencia.js`, `js/ajustes.js` | Aviso «También aquí» de quién más tiene abierta la vista, y ajustes del módulo comunes al equipo |
| `js/documento.js`, `js/pdf.js` | Documento de arquitectura: contenido (portada, vistas, anexos) desde el estado actual o una línea base, y su PDF |
| `js/lineas-base.js`, `js/lineas-base-ui.js` | Líneas base: foto de vistas, propuesta, cierre sellado con hash, comparación con el estado actual, pantalla «Líneas base», visor congelado y Excel |
| `js/flujos.js`, `js/flujos-ui.js` | Flujos de información (L3) y conexiones físicas (P3): catálogo, cobertura, impacto, bloqueantes, operaciones con deshacer, pantalla «Flujos» y su Excel |
| `js/plantuml.js` | PlantUML: texto `.puml` de las vistas pedidas, en UML, en ArchiMate o con las cajas propias |
| `js/uml.js` | UML: estereotipo de cada tipo (UAFML 1.2), forma de cada relación y cuáles se quedan sin símbolo |
| `js/paquete.js` | Paquete de diseño: ficheros de texto del `.zip` (índice, `.puml` y `.md` por vista, y los ICD y contratos que las tocan) |
| `js/archimate.js` | ArchiMate: equivalencias NAF ↔ ArchiMate, exportación a Open Exchange (.xml) e importación al libro del Excel |
| `js/importar.js` | Importar desde Excel: plantilla, lectura, análisis (qué es nuevo, qué existe, qué filas fallan) y ejecución en un paso de deshacer |
| `js/modelado.js`, `js/paleta.js`, `js/altas.js` | Modelado desde el lienzo: relaciones dibujadas, paleta de elementos y deshacer de las altas |
| `js/catalogo.js` | Tipos de elemento, relaciones admitidas, capas C3, vistas NAF y estados (solo datos) |
| `js/modelo.js` | Operaciones puras sobre el modelo: ids, relaciones permitidas, usos e impacto |
| `js/almacen.js` | Lectura y escritura del modelo en la carpeta compartida (`abrirColeccion` del motor) |
| `js/asignacion.js`, `js/asignacion-ui.js` | Asignación lógico → físico: matrices, huecos, operaciones con deshacer, pantalla «Asignación» y su Excel |
| `js/acuerdos.js`, `js/acuerdos-ui.js` | ICD de cada componente y contratos entre componentes: contenido, diferencias, versiones, aprobación y pantalla «ICD y contratos» |
| `js/decisiones.js`, `js/decisiones-ui.js` | ASR (requisitos que condicionan la arquitectura) y ADR (decisiones): estados, aprobación, qué hay que revisar y pantalla «Decisiones» |
| `js/presupuestos.js`, `js/presupuestos-ui.js` | Presupuestos técnicos: reparto del límite de un ASR, margen, riesgo aceptado, qué hay que revisar y pantalla «Presupuestos» |
| `js/rigor.js`, `js/rigor-ui.js` | Perfiles de rigor: qué avisos bloquean con cada perfil, a qué vistas tocan, informe para la línea base y pantalla «¿Listo?» |
| `js/excepciones.js` | Excepciones a un bloqueo, con motivo y fecha |
| `js/validacion.js` | Avisos de validación del modelo |
| `js/disposicion.js` | Disposición automática (árbol y capas) de cada vista |
| `js/dibujo.js` | Dibujo SVG de una vista |
| `js/lienzo.js` | Zoom, desplazamiento, selección, arrastre, punto de conexión y soltar desde la paleta |
| `js/panel.js`, `js/formularios.js` | Panel del elemento y formularios de alta y edición |
| `js/trazas.js` | Objetos trazables y requisitos por elemento |
| `js/matriz.js` | Matriz de trazabilidad capacidad - actividad - servicio - recurso |
| `js/exportar.js` | Exportación a SVG, PNG y Markdown |
| `js/demo.js` | Datos de demostración (C1 de la Fuerza Conjunta Desplegada, L4, L4-P4, S1, P1, L3, P3, ICD, ASR, ADR, presupuestos y una traza a `req:EPS-L1-001`) |
| `js/motor.js` | Ganchos para el motor: información, demo, paquete y objetos trazables |
| `js/publico.js` | API pública de solo lectura: `resumen`, `leerModelo(io, P)` y `capacidades(io, P)` |

## Datos en la carpeta compartida

```
<proyecto>/arquitectura/
  ajustes.json           notación, ajustes del módulo y perfil de rigor, con quién lo cambió (solo el administrador)
  presencia/             <cuenta>-<sesión>.json por pestaña abierta: { cuenta, vista, ts }
<proyecto>/arquitectura/vertice/
  elementos/<id>.json    CAP-0001, SRV-0001, NOD-0001…  (un fichero por elemento)
  relaciones/<id>.json   REL-0001…
  vistas/<id>.json       VIS-0001…  (elementos de la vista, propósito, supuestos, estado, posiciones)
  acuerdos/<id>.json     ICD.<componente> y CTR.<componente>.<componente>  (datos acordados, estado y versiones aprobadas)
  decisiones/<id>.json   ASR.<requisito> y ADR-0001…  (estado, historial y, en el ADR, la revisión de cada ASR al aceptarlo)
  presupuestos/<id>.json PTO-0001…  (requisito, regla, partidas, último límite conocido, riesgo aceptado e historial)
  excepciones/<id>.json  EXC.<regla>.<elemento>  (lo que decía el aviso, motivo, fecha, quién e historial)
  conflictos/            copias de escrituras simultáneas, para revisar
```

`posiciones` de una vista es `{ <id del elemento>: { x, y, ts } }` (esquina superior izquierda de la caja, en unidades del dibujo, y hora ISO del movimiento). Es disposición, no contenido revisable: mover cajas no cambia el estado ni el visto bueno de la vista, ni su último autor. Si dos personas mueven cajas a la vez, por caja gana el movimiento más reciente (`ts`). Una vista sin posiciones se dispone sola; el primer movimiento fija todas sus cajas donde se ven, y las cajas que se añadan después sin posición se colocan en un bloque debajo.

Las referencias de traza usan el id estable (`arq:CAP-0001`), nunca el código visible.

## Integración en Vértice

Cómo activarlo y lo que falta por casar con Requisitos y Configuración: `arquitectura/README.md`, en la raíz del repositorio.

## Editor del lienzo (fase 2)

- Arrastrar una caja la mueve (con «Rejilla», a múltiplos de 8 px); Mayús+clic o Mayús+arrastre en el fondo seleccionan varias; las flechas mueven la selección 8 px (Alt: 1 px); una tanda de flechas seguidas se guarda junta y es un solo paso de deshacer. Con un diálogo abierto, el teclado no mueve cajas.
- Barra: «Recolocar vista», «Recolocar selección», «Alinear», «Distribuir», «Rejilla», «Deshacer» y «Rehacer» (Ctrl+Z, Ctrl+Y). Deshacer guarda 20 pasos de la vista abierta y no pisa una caja que otro usuario movió después.
- Las líneas son ortogonales y rodean las cajas (`js/rutas.js`); si no hay camino, se dibuja la ruta simple de 4 puntos.
- No se cambia el tamaño de las cajas ni se editan las rutas a mano.
- Las posiciones se guardan dentro de ±20000 y, si una caja sale de la vista, pierde su posición. Un equipo con el reloj adelantado no bloquea las cajas: cada movimiento lleva una hora posterior a la de la posición que reemplaza.

## Modelado desde el lienzo (fase 3)

- Paleta «Crear:» con los tipos que admite la vista. Arrastrar uno al lienzo abre el formulario con el tipo fijo y la caja queda centrada donde se soltó; pulsarlo la crea en el centro de lo que se ve. Si la vista no tenía posiciones guardadas, antes se fijan las demás cajas donde se ven.
- Con una sola caja seleccionada aparece un punto en su borde derecho; arrastrarlo hasta otra caja crea la relación. Solo se ofrecen relaciones válidas entre esos tipos y que la vista dibuja, en los dos sentidos y sin repetir una existente; con una sola opción se crea directamente, con varias se elige. Soltar en el fondo, en la misma caja o pulsar Esc no crea nada.
- Las altas (paleta, punto de conexión, «Añadir elemento nuevo» y «Nueva relación» del panel) son pasos de deshacer. Deshacer un elemento no lo borra si ya tiene relaciones, está en otra vista o alguien lo cambió; rehacer lo repone con el mismo id, en su vista y su posición.
- Añadir un elemento reabre una vista aprobada (pasa a «En revisión»); una relación nueva no toca la vista.
- Borrar un elemento avisa de en qué vistas está y cuántas relaciones de cada tipo se borrarán con él.

## Presencia y ajustes (fase 4)

- En la cabecera de la vista, «También aquí: …» con las demás personas que la tienen abierta. Cada pestaña reescribe su marca al cambiar de vista y cada 20 s con la hora del servidor; cuenta lo del último minuto. No bloquea nada. La propia cuenta no se muestra; las marcas de más de 10 minutos (pestañas cerradas sin avisar) se borran al leer.
- «Ajustes», en la lista de vistas, solo para el administrador: «Exigir requisito también en servicios». Vale para todo el equipo; con él, Avisos muestra los servicios sin traza a requisitos. Se relee cada 20 s; si el fichero falta o está dañado, queda desactivado.

## Importar desde Excel (fase 5.1)

- «Importar Excel…», en la lista de vistas, para quien puede editar. Un solo diálogo: se elige el fichero (.xlsx o .xls) o se baja la plantilla (`plantilla-arquitectura.xlsx`, hojas «Elementos», «Relaciones» y «Valores» con los tipos y capas admitidos).
- Solo añade. Un elemento cuyo código ya está en el modelo se deja como está; lo nuevo entra como «Propuesto». La columna «Padre» crea la relación «descompone»; la hoja «Relaciones» admite cualquier relación permitida, por código o nombre de tipo.
- Antes de importar se ve el resumen y la lista de filas con error (fila, hoja y motivo; las 200 primeras). Las filas con error, y las que dependen de ellas, no se importan.
- Opcionalmente, lo nuevo se mete en una vista (solo los tipos que esa vista admite). Todo queda en un paso de deshacer «importar Excel» de esa vista; si después alguien enlazó o metió en otra vista algo de lo importado, no se deshace nada y se avisa.
- Si la carpeta falla a mitad, lo ya creado se queda y el aviso dice cuántas filas faltan.

- **Atributos de flujos y conexiones:** columnas opcionales en «Elementos» con el nombre del atributo (Criticidad, Clasificación, Horizonte, Medio, Información intercambiada…; la hoja «Valores» de la plantilla los lista). Los valores cerrados se aceptan sin mayúsculas ni tildes; un valor desconocido o un atributo que no corresponde al tipo es error de la fila.

## Flujos de información (fase 5.2)

- **Modelo.** Un flujo es un elemento «Flujo de información» (Information Exchange, código IE-…): su nodo origen lo *emite* y su nodo destino lo *recibe*; su needline es la «intercambia con» entre los dos, que se crea si falta. Una conexión física (Physical Connection, CNX-…) es un elemento de la P3 que *se conecta con* exactamente dos recursos o plataformas (A → CNX → B) y *transporta* flujos; varias conexiones para un flujo son rutas redundantes.
- **Atributos.** Flujo: información, sentido, criticidad (Baja · Media · Alta · Crítica), periodicidad, latencia, volumen, clasificación (SIN CLASIFICAR … SECRETO), escenario de misión y horizonte (Actual · Objetivo · Actual y objetivo). Conexión: medio, capacidad y horizonte. Se guardan en `atributos` del elemento.
- **Pantalla «Flujos»** (junto a Matriz): Catálogo L3 (con filtro por escenario y texto; editores: nuevo, editar, asignar, borrar), Cobertura L3 → P3 («SIN ASIGNAR», «1 ruta», «N rutas (redundante)», o «INTERNO» si sus dos nodos están en un mismo recurso), Impacto P3 → L3 («HUÉRFANO» y «Si cae»: flujos sin otra ruta, los Críticos y Altos en rojo; también recursos de una P3 sin flujos) y Calidad. «Exportar a Excel» baja `flujos-<proyecto>.xlsx` con las cuatro hojas.
- **Bloqueantes** (errores en Avisos): nodo aislado en una L3, flujo sin origen o destino (o con varios), flujo duplicado (mismos nodos, información y escenario, también cruzado si es bidireccional), flujo contradictorio (igual pero distinta clasificación o criticidad), horizonte incoherente (flujo actual cuyas conexiones son todas solo objetivo) y conexión sin dos extremos. Impiden enviar a revisión y aprobar las L3/P3 donde están. «SIN ASIGNAR» y «HUÉRFANO» no bloquean.
- **En el dibujo.** Cada flecha de la L3 dice cuántos flujos lleva; la P3 dibuja las conexiones como cajas entre sus extremos. Las fichas de nodo, flujo y conexión listan lo relacionado; la del flujo tiene «Asignar conexiones».
- **Protocolos y normas.** Un «Estándar» tiene Clase (Norma o Protocolo; vacío = Norma) y se puede poner en la P3: la conexión *cumple* su protocolo y su norma.
- **Enlaces directos antiguos** («se conecta con» entre dos recursos): se siguen dibujando, salen como aviso y «Convertir enlaces directos» (cabecera de una P3, editores) los pasa a conexiones CNX-n en un paso de deshacer. La conexión entra en todas las P3 que tienen sus dos extremos (si ninguna, en la primera que tenga uno).
- Crear un flujo, asignar conexiones y convertir enlaces son un paso de deshacer cada uno; Ctrl+Z y Ctrl+Y también funcionan dentro de la pantalla Flujos.
- Flujos y conexiones se trazan a requisitos (categorías `flujo` y `recurso`). «Exportar…» › Proyecto › «Markdown» añade una sección «Flujos de información» con el catálogo, la cobertura y las conexiones.

## Asignación lógico → físico (L4-P4)

- **Modelo.** Un recurso (o software, plataforma o rol) *ejecuta* una «Función de recurso» (Resource Function, `FUN-…`) que *realiza* una actividad. El «realiza» directo del recurso a la actividad sigue valiendo, con aviso. Un nodo *se asigna a* uno o varios recursos.
- **Atributos.** Función: «Capa de la función» (Tecnología · Aplicación · Negocio), que decide su tipo ArchiMate. Nodo, recurso, software, plataforma y rol: «Ámbito» (Propio · Externo); lo externo se dibuja con borde discontinuo.
- **Vista L4-P4** (Activity to Function Mapping): actividades, funciones y recursos.
- **Pantalla «Asignación»** (junto a Flujos): Actividad × Recurso (● con función, ○ directa, ◇ a través de un servicio que el recurso implementa), Nodo × Recurso y Huecos. Quien edita pulsa una celda para cambiarla; cada cambio es un paso de deshacer. «Exportar a Excel» baja `asignacion-<proyecto>.xlsx` con las tres hojas.
- **Quitar una función de una celda** quita su «ejecuta» si solo realiza esa actividad, o su «realiza» si solo la ejecuta ese recurso. Si es compartida por los dos lados no se quita desde la celda, porque cambiaría otras. La función no se borra nunca.
- **Huecos** (avisos; no bloquean): actividad sin recurso, nodo sin recurso, recurso sin asignación lógica, función incompleta, realización directa y flujo cuyas conexiones no unen los recursos de sus dos nodos. Un elemento descompuesto no se comprueba (cuentan sus hijos), un hijo vale si vale su padre, lo externo no es hueco, y sin recursos en el modelo no se avisa de actividades ni de nodos.
- La asignación de nodos no tiene diagrama: se ve en la pantalla, en las fichas y en el Excel.

## ICD y contratos

- **ICD y contrato.** El ICD describe las interfaces de **un** componente (recurso, software o plataforma). El contrato es lo que acuerdan **dos** componentes conectados; una pareja tiene uno solo, con todas sus conexiones.
- **Modelo.** Un componente *ofrece* «Interfaces de recurso» (Resource Interface, `IFR-…`) y una conexión *usa* como mucho una por extremo. Declararlas es opcional. **Es una extensión nuestra**: NAFv4.1 solo define la interfaz de servicio. La conexión y la interfaz llevan «Naturaleza» (Información · Señal · Energía · Mecánica); las que no son de Información no salen como «HUÉRFANO».
- **Pantalla «ICD»** (junto a Asignación): componentes y fronteras con su estado y, debajo, la ficha del elegido. El contenido se calcula siempre del modelo; solo se guardan referencia, responsables, notas o condiciones, aceptación y referencia del proveedor.
- **Aprobación.** Como en las vistas: un editor lo envía, un revisor puede dar el visto bueno y un responsable lo aprueba si no lo editó por último. Cada aprobación guarda una versión con su contenido. No se aprueba si el modelo cambió mientras se leía ni si no se pudieron leer los requisitos. Editarlo lo devuelve a borrador.
- **Cambios.** Si el modelo deja de coincidir con la versión aprobada, sale «con cambios» y la lista de diferencias. Cambiar una interfaz afecta a su ICD y solo a los contratos que la usan.
- **Externos.** Su ICD no se aprueba aquí: se anotan la referencia y la versión del proveedor. Entre dos externos no hay contrato.
- **Avisos** (no bloquean): frontera sin definir, frontera externa o crítica sin contrato, componente con interfaces y sin ICD, externo sin referencia, conexión sin interfaz, interfaz sin componente o con varios, documento con cambios y documento suelto.
- **Salidas.** Ficha `.md` desde la pantalla, carpetas `icd/` y `contratos/` del paquete y «Anexo D» del PDF. Las líneas base no los congelan: cada versión aprobada ya guarda su contenido.

## ASR y ADR

- **ASR** (requisito que condiciona la arquitectura). La pantalla «Decisiones» propone candidatos: los requisitos que ya trazan con la arquitectura y los de tipo PRE, INT, SEG, NOR, RES o EYM. Un editor de Arquitectura lo propone con su *driver* y su motivo, y un Revisor o Responsable de **Requisitos** que no lo haya propuesto lo confirma. La confirmación guarda la revisión del requisito. En Requisitos no se escribe nada.
- **ADR** (decisión). Contexto, alternativas, decisión, consecuencias y riesgos, con los ASR que resuelve y los elementos que gobierna. Lo envía a revisión un editor, un revisor puede dar el visto bueno y lo acepta un responsable que no lo editara por último. Todos sus ASR deben estar confirmados y al día; un ADR sin ASR también vale.
- **Un ADR aceptado no se edita, se sustituye.** El anterior sigue vigente hasta que se acepta el nuevo; entonces quedan por revisar los elementos de los dos, y se marcan uno a uno desde su ficha o la del ADR.
- **Cambios.** «Por revisar» se calcula, no se guarda: si cambia un requisito, lo están su ASR y los ADR que se apoyan en él. Se vuelve a confirmar el ASR y después el responsable anota «Sigue valiendo» con su motivo, o se sustituye el ADR.
- **Avisos** (no bloquean): ASR por revisar, ASR confirmado sin ADR aceptado, ADR por revisar y elemento por revisar. Un recurso gobernado por un ADR vigente no sale como «sin asignación».
- **Si no se pueden leer los requisitos**, no se confirma ningún ASR ni se acepta un ADR que tenga ASR, y las salidas dicen «sin comprobar».
- **Salidas.** Ficha `.md` desde la pantalla, carpeta `adr/` y tabla de ASR en el `LEEME.md` del paquete, y el anexo «ASR y decisiones» del PDF: todos los ASR, y los ADR que gobiernan algo de las vistas elegidas o que no gobiernan nada. Los rechazados no salen. Las líneas base no los congelan.

## Presupuestos

- **Qué es.** El reparto del límite de un ASR (latencia, disponibilidad, capacidad…) entre recursos, aplicaciones, plataformas y conexiones. El límite se lee siempre del requisito (su *objetivo*); no se escribe aquí.
- **SWaP no se reparte aquí.** El límite de masa, volumen, potencia o energía lo fija el requisito y lo reparte Configuración (en Modular, sin activar). La ficha del ASR lo dice y no deja crear un presupuesto con él.
- **Cálculo.** Previsto = estimación con el crecimiento de su madurez, el mismo que en Requisitos; sin estimación cuenta la cuota. Reglas: Suma, Producto (disponibilidad en serie, sin crecimiento) y Peor caso. Estados: Incompleto, Dentro, Excedido y Riesgo aceptado; se calculan, no se guardan.
- **Quién.** Lo crea y lo cambia quien edita Arquitectura, sin ciclo de aprobación. El riesgo de uno excedido lo acepta un responsable que no lo editara por último, con motivo, encargado y fecha; deja de valer si el total empeora o cambia el límite o la regla.
- **Cambios.** Si cambia el requisito o deja de ser un ASR, sale «por revisar» con el límite de antes y el de ahora. Con el ASR al día, un editor pulsa «Repasado».
- **Avisos** (cuáles bloquean lo dice el perfil de rigor): excedido, incompleto, por revisar, repartido de más, partida que supera su cuota, partida sin elemento y riesgo con la fecha de revisión pasada. Un ASR con presupuesto no sale como «sin ADR».
- **Salidas.** Ficha `.md`, carpeta `presupuestos/` y tabla en el `LEEME.md` del paquete, y anexo «Presupuestos» del PDF: los que tienen alguna partida en las vistas elegidas. **Las líneas base sí los congelan**, ya calculados; una con presupuestos sale «ALTERADA» en una versión de la aplicación anterior a ellos.

## Perfiles de rigor y «¿Listo?»

El administrador elige en «Ajustes» cuánto se exige al proyecto. Dibujar se puede siempre: el perfil decide qué impide **enviar a revisión o aprobar una vista** y **cerrar una línea base**. Sin elegir nada vale Exploración.

| Bloquea desde | Qué |
| --- | --- |
| Siempre | Errores del modelo: relación no permitida, nodo aislado, flujo sin origen o destino, duplicado o contradictorio, horizonte incoherente, conexión mal formada |
| Estándar | Capacidad sin requisito (y servicio, si el ajuste lo pide), actividad o nodo sin recurso, frontera externa o crítica sin contrato, presupuesto excedido, riesgo aceptado vencido |
| Estricto | ASR sin resolver; ASR, ADR, elemento o presupuesto por revisar; ICD o contrato con cambios, suelto o sin aprobar; frontera sin definir; componente sin ICD; externo sin referencia; actividad sin capacidad; recurso sin asignación lógica ni ADR; función incompleta; conexiones que no llevan el flujo; presupuesto incompleto, repartido de más o con partidas que fallan |
| Nunca | Sin capa C3, código repetido, servicio sin actividad, realización directa, enlace directo, conexión sin interfaz, interfaz sin componente |

- **Vista o línea base.** A una vista la bloquea lo que toca sus elementos, flujos, relaciones, ASR, ADR y presupuestos. A la línea base, lo que toca alguna vista aprobada y los ASR, ADR, presupuestos, ICD y contratos que no están en ninguna. Lo demás sale como «fuera de lo aprobado». Los ASR y ADR aún propuestos no cuentan.
- **Excepciones.** El responsable exime una regla en un elemento con motivo y fecha. Caduca al pasar la fecha o si el aviso dice otra cosa (también al cambiar el nombre del elemento). Los errores no se eximen; los presupuestos tienen «Aceptar el riesgo», que se puede renovar cuando vence.
- **Antes de aprobar o cerrar** se releen ajustes, trazas, requisitos y modelo. Si algo no se puede leer, sale «SIN COMPROBAR» y no se sigue (en Exploración solo importan los ajustes). Si la vista ha cambiado entretanto, tampoco.
- **Cambiar el perfil** no quita aprobaciones: «¿Listo?» dice cuáles no pasarían hoy. Queda quién lo cambió y cuándo.
- **Una regla nueva** en el validador se clasifica en `REGLAS` (`js/rigor.js`); hasta entonces bloquea siempre y falla una prueba.
- Como el resto de permisos, es una ayuda para trabajar en orden, no una barrera de seguridad: quien puede escribir en la carpeta puede cambiar los ficheros.

## Líneas base (fase 5.3)

- **Qué guarda.** Un fichero por línea base en `<carpeta>/arquitectura/lineas-base/<id>.json` (`id` = nombre normalizado + fecha). Lleva las vistas, sus elementos (con atributos), los flujos de información que emiten o reciben sus nodos, las relaciones con los dos extremos dentro las trazas a requisitos de esos elementos y los presupuestos que los tocan.
- **Propuesta y cierre.** «Nueva propuesta» (responsable o administrador) recoge todas las vistas no retiradas y se puede regenerar. «Cerrar» (solo responsable) congela las vistas **aprobadas** en ese momento, anota las que quedaron fuera y sella el contenido con SHA-256; después no se modifica. Antes de proponer o cerrar se releen las trazas y los requisitos; si no se pueden leer, no se hace. No se cierra con bloqueos (ver «Perfiles de rigor»): la cerrada guarda, dentro de su hash, el perfil, los avisos y las excepciones; una así sale «ALTERADA» en una versión de la aplicación anterior a los perfiles.
- **Integridad.** Una línea base cerrada cuyo fichero no cuadra con su hash sale como «ALTERADA».
- **Comparar** con el estado actual de esas vistas: vistas eliminadas o retiradas, cambios de estado y de contenido (nombre, propósito, supuestos, elementos), vistas aprobadas después, elementos añadidos, quitados o cambiados (con los campos y atributos), relaciones añadidas o quitadas requisitos añadidos o quitados y presupuestos añadidos, quitados o con otro límite, previsto o estado. Mover cajas no cuenta.
- **Ver** dibuja la vista tal como quedó, en solo lectura; **Excel** baja `linea-base-<id>.xlsx` con las hojas Vistas, Elementos, Relaciones, Trazas, Presupuestos (si hay) y Cambios.
- No se restaura el modelo desde una línea base ni se comparan dos líneas base entre sí.

## Documento de arquitectura (fase 5.4)

- «Exportar…» › Proyecto › «Documento PDF» (cualquiera que abra el módulo) pide el origen: **estado actual** (vistas aprobadas) o una **línea base cerrada e íntegra**. Con línea base, texto, diagramas y trazas salen de lo congelado, nada del modelo actual.
- Contenido: portada (proyecto, origen, fecha, autor), índice, una sección por vista en el orden C, S, L, P (propósito, diagrama, elementos, trazabilidad de servicios y recursos, supuestos y avisos) y anexos: A matriz de trazabilidad, B flujos y su cobertura, C bloqueantes y, si los hay, ICD y contratos de esas vistas, ASR y decisiones, presupuestos y estado para la línea base, con las letras que siguen (con línea base, D son las vistas que quedaron fuera; después, los presupuestos y el estado que se congelaron). Pie con proyecto, origen y «Página N de M». Un diagrama muy ancho va en una página apaisada con su título; el índice ocupa las páginas que necesite.
- Generado con jsPDF y su plugin de tablas (`app/vendor/`), cargados bajo demanda. Las fuentes estándar del PDF solo tienen WinAnsi: «→» sale como «->» y lo demás que falte como «?». Fichero `arquitectura-<proyecto>[-<línea base>].pdf`. Documento técnico: sin marca de clasificación ni tabla de control.

## Notación del proyecto: UML o ArchiMate

Se elige al crear el proyecto y es la misma para todo el equipo; el administrador puede cambiarla en «Ajustes», que dice antes qué relaciones se quedarían sin símbolo. Los datos son los mismos: cambian el dibujo y los avisos. La siguen el lienzo, SVG, PNG, PDF, PlantUML y el paquete de diseño; Markdown y Excel no llevan notación. Un proyecto anterior sale con las cajas propias hasta que el administrador elija.

Normas (también enlazadas en la barra de la vista y en «Ajustes»):

- UML: [UML 2.5.1](https://www.omg.org/spec/UML/2.5.1) y [UAFML 1.2](https://www.omg.org/spec/UAF/1.2), de donde salen los estereotipos.
- ArchiMate: [ArchiMate 3.2](https://pubs.opengroup.org/architecture/archimate32-doc.singlepage/) y la guía de la OTAN para NAFv4 con ArchiMate (su enlace, en «Ajustes»).

| Tipo | Estereotipo UML | Tipo | Estereotipo UML |
| --- | --- | --- | --- |
| Objetivo | EnterpriseGoal | Recurso, Plataforma | ResourceArtifact |
| Capacidad | Capability | Software | Software |
| Fase | ActualEnterprisePhase | Rol / Personal | Post |
| Servicio | Service | Conexión física | ResourceConnector |
| Interfaz de servicio | ServiceInterface | Función de recurso | Function |
| Nodo | OperationalPerformer | Interfaz de recurso | ResourcePort |
| Actividad | OperationalActivity | Estándar | Standard, o Protocol |

| Relación | En UML | Punta en |
| --- | --- | --- |
| descompone, ofrece | Composición | rombo en el todo |
| especializa | Generalización | el general |
| contribuye | «MapsToCapability» | la capacidad |
| soporta | «Supports» | la actividad |
| ejecuta | «IsCapableToPerform» | la función |
| realiza (función → actividad) | «Implements» | la actividad |
| se asigna a (nodo → recurso) | «Implements» | el nodo |
| implementa (recurso → servicio) | Realización | el servicio |
| cumple | Dependencia `conformsTo` | el estándar |
| depende | Dependencia | aquello de lo que depende |
| intercambia, se conecta con, usa | Asociación | — |

- Las equivalencias con ArchiMate están en la sección siguiente. En ArchiMate, «Color por» no se aplica: manda el color de la capa.
- Una relación que la notación no sabe expresar entre esos dos tipos se dibuja como la genérica y sale en Avisos. Nunca impide aprobar ni cerrar.
- **«Especializa»**: A es un tipo de B, entre dos elementos del mismo tipo (capacidad, servicio, recurso, software, plataforma o rol). Se dibuja en C1, S1 y P1. No reparte cobertura ni trazas, y no admite círculos.
- Al cerrar una línea base se congela la notación: se ve y se exporta con ella aunque el proyecto cambie. Las cerradas antes conservan su hash y las cajas propias.

## ArchiMate: intercambio

- «Exportar…» › Proyecto › «ArchiMate (.xml)»: el proyecto en ArchiMate Model Exchange File Format 3.x (`arquitectura-<proyecto>-archimate.xml`), para abrirlo en Archi, Sparx EA u otras herramientas. Lleva todos los elementos (también los Retirados), las relaciones, las propiedades (NAF código, NAF tipo, Estado, Capa C3, atributos y los requisitos trazados, solo informativos) y cada vista como diagrama con las posiciones de sus cajas.
- Equivalencias fijas (`js/archimate.js`): Objetivo → Goal, Capacidad → Capability, Fase → Plateau, Servicio → Application Service (Technology Service si su capa C3 es Core Enterprise o Communications), Interfaz → Application Interface, Nodo → Grouping, Actividad → Business Process, Software → Application Component, Recurso → Device, Plataforma → Equipment, Rol → Business Role, Función de recurso → Technology, Application o Business Process según su capa, Interfaz de recurso → Technology o Application Interface según su capa, Conexión física → Communication Network (Distribution Network si es de Energía o Mecánica), Estándar → Contract (Artifact si su Clase es Protocolo). Siguen la guía «NAFv4.1 ArchiMate Implementation» de la OTAN; el nombre de la especialización («# Node», «# Operational Activity», «# Protocol»…) va en la propiedad «NAF especialización», bajo el código de cada caja, en la leyenda y en el PlantUML.
- Una relación sale con su tipo ArchiMate (Composition, Aggregation entre nodos, Serving, Realization, Assignment, Flow en las needlines) solo si ese par de tipos está en la tabla de pares válidos; si no, como Association. Siempre lleva la propiedad «NAF relación», que es la que manda al importar. Cada flujo de información sale como relación Flow de su emisor a su receptor, con sus atributos y las conexiones que lo transportan; uno sin emisor o receptor sale como Business Object, con aviso.
- «Importar ArchiMate…» (quien puede editar): el mismo diálogo y las mismas reglas que el Excel (solo añade, lo nuevo entra como Propuesto, un paso de deshacer en la vista elegida). Los tipos sin equivalente NAF (Requirement, Artifact, Junction…) y las relaciones hacia ellos salen en la lista de errores con su motivo. Sin «NAF código», cada elemento recibe el siguiente código libre de su prefijo. Un Flow entre dos nodos crea el flujo con «emite», «recibe» y la needline si falta. Se siguen leyendo los ficheros con las equivalencias anteriores (Business Actor, Business Function, Node, Constraint; needline como Association). Un Grouping sin «NAF tipo» se descarta: en ArchiMate agrupa cualquier cosa.
- No se importan los diagramas ni las trazas a requisitos.
- El dibujo en ArchiMate se explica en «Notación del proyecto».

## Exportar y PlantUML

- «Exportar…» está en la lista de vistas (abre con *Proyecto completo*) y en la barra de la vista (abre con *Vista actual*; sin vista abierta, esa opción sale deshabilitada).
  - Vista actual: imagen SVG, imagen PNG, Markdown, PlantUML.
  - Proyecto completo: Markdown (vistas aprobadas), ArchiMate (.xml), Documento PDF (con su origen), Paquete de diseño (.zip) y la matriz de trazabilidad en Excel. «Exportar a Excel» de la pantalla Matriz sigue ahí.
- Paquete de diseño (`arquitectura-<proyecto>[-<línea base>]-<fecha>.zip`, `js/paquete.js`): se eligen las vistas con casillas, del estado actual (marcadas las aprobadas) o de una línea base cerrada (todas marcadas).
  - `LEEME.md`: índice con el estado de cada vista; `documento.pdf`: las vistas elegidas, con su estado, y los anexos del proyecto entero; y una carpeta por vista (`C1-Capacidades/`) con su `.puml` y su ficha `.md`. Además, `icd/`, `contratos/` y `adr/` con los que tocan esas vistas (solo del estado actual).
  - Con una línea base, todo sale de su modelo congelado y de sus trazas.
- PlantUML (`vista-<NAF>-<id>.puml` y los del paquete): un bloque `@startuml … @enduml` por fichero, con título y estado. PlantUML coloca las cajas a su manera: las posiciones del lienzo no se conservan.
  - UML: `class` (C1, C3, L4, L4-P4, S1, P1) o `component` (L2, L3, P2, P3), con su estereotipo y la línea de cada relación.
  - Proyecto sin notación elegida, o línea base cerrada antes de que existiera: `rectangle` con el tipo como estereotipo y el color de su fila; `descompone` como composición (`*--`).
  - ArchiMate: `!include <archimate/Archimate>` y las macros de la biblioteca de PlantUML (Strategy_Capability, Business_Process, Technology_Device…), con las mismas equivalencias que el `.xml`.
  - En una L3, cada flujo de información de una needline sale como una flecha de su emisor a su receptor (Rel_Flow en ArchiMate); una needline sin flujos sale como «intercambia». Los requisitos trazados van como comentario (`' C1-1: REQ-1, REQ-2`), no se dibujan.
  - Las etiquetas van en una sola línea y entre comillas: un nombre no puede colar órdenes de PlantUML. Los signos «<» y «>» salen como `<U+003C>` y `<U+003E>`, para que PlantUML los escriba en vez de tomarlos por formato.
  - Se prueba con PlantUML 1.2025.4 real (`tests/arquitectura/plantuml-real.test.mjs`; descarga el `.jar` a `tests/.cache/` o usa `PLANTUML_JAR`; se omite sin Java).

## App de escritorio (macOS)

- `escritorio/` (Tauri) y `motor/almacen/` (almacén en Rust) son copia de los de Modular. La app se llama «Vértice Arquitectura» (`es.vertice.arquitectura`), así convive con Vértice instalado.
- Se compila en GitHub (Actions › «Escritorio · macOS» › Run workflow) o en Codemagic (`codemagic.yaml`, workflow `tauri-macos-build`). Sale un `.dmg` universal (Apple Silicon e Intel) sin firmar: la primera vez, clic derecho › Abrir (o Ajustes › Privacidad y seguridad › Abrir igualmente).
- Proyecto de ejemplo para el escritorio: `examples/proyecto-ejemplo.vertice` (Requisitos y Arquitectura de la demostración, sin registro de usuarios). Se carga en la pantalla inicial con «Importar…» (Copia completa) en una carpeta vacía; luego, en «Usuarios», «Crear registro» te deja como superusuario.
- En el escritorio las descargas (SVG, PNG, Markdown, PlantUML, Excel, PDF, ArchiMate) abren el diálogo nativo de guardar.

## Tamaño del lienzo

- El módulo usa todo el ancho de la ventana y el lienzo llega hasta la cabecera de Avisos (su alto se recalcula al cambiar la ventana o la barra).
- «Lista de vistas» y «Ficha», arriba a la derecha, ocultan esas columnas; se recuerda en el navegador (`arq-sin-lista`, `arq-sin-panel`).

## Pendiente

- Nada del editor; ver «Pendiente conocido» para lo que toca al motor y a Requisitos.

## Límites asumidos

- Los permisos se comprueban en la interfaz con los roles leídos al abrir la página; no son una barrera de seguridad frente a quien tiene escritura en la carpeta compartida.
- Si un borrado de elemento choca con otro usuario a mitad, lo ya hecho (relaciones borradas, vistas actualizadas) se queda; el elemento no se borra y el conflicto sale en Avisos para reintentarlo.
