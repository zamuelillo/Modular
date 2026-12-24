# Historial de cambios

## Sin publicar

## 2.0.61 · 24 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Dependencias | jsZip 3.10.2 en la app; Tauri 2.13 en el escritorio; Playwright 1.66.1, marked 18.4.4, Tailwind 3.4.19 y jsdom 31 en las herramientas de prueba y compilación (jsdom 24 tenía dos avisos de seguridad; no va en la app). jsPDF, AutoTable y SheetJS no cambian |
| Manuales | Puestos al día con la aplicación: todos los módulos (Roadmap, Costes y Cuadro de mando faltaban en varias tablas), dependencias y predecesoras de Planificación, datos reales de Roadmap y nombres de botones de V&V. Tabla nueva «Quién depende de quién» en el manual general |
| Requisitos | El texto de la carpeta del proyecto dice «todos los módulos» en vez de «los dos perfiles». Solo cambia el texto |
| Mapa de uso | Letras de acceso en vez de números, la evidencia de V&V a Calificación, y Configuración y Arquitectura en un recuadro «Sin activar» |
| Arquitectura (sin activar) | Manual de usuario (`arquitectura/manual.md`) y mapa de cómo encaja con Requisitos y Configuración (`arquitectura/consistencia.html`) |

## 2.0.60 · 24 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Motor: preguntas al crear el proyecto | Un módulo puede declarar `opcionesCrear` en su manifiesto: «Nuevo proyecto» lo pregunta y pasa la respuesta a su gancho `crear` (`app/motor/inicio.js`, `app/motor/proyecto.js`). Ningún módulo activo lo usa, así que la pantalla no cambia |
| Arquitectura, sin activar | La notación, UML (perfil UAFML 1.2) o ArchiMate, se elige al crear el proyecto y vale para todo el equipo: lienzo, imágenes, PDF, PlantUML y paquete. Avisa de las relaciones sin símbolo, enlaza las normas y la línea base la congela. Relación nueva «especializa» |

## 2.0.59 · 24 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Arquitectura, sin activar | Perfiles de rigor (Exploración, Estándar, Estricto) que deciden qué impide aprobar una vista o cerrar una línea base, excepciones con motivo y fecha, y pantalla «¿Listo?» con lo que falta. La línea base y el PDF guardan ese estado. Un riesgo de presupuesto vencido se puede volver a aceptar. |

## 2.0.58 · 23 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Pruebas de Planificación | La batería propia de Planificación entra en el módulo con la **P**, como el resto desde la 2.0.57. La aplicación no cambia. |

## 2.0.57 · 23 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Arquitectura, sin activar | El módulo Arquitectura (vistas NAF, flujos, ICD y contratos, ASR, ADR, presupuestos y líneas base) se trae de `zamuelillo/archi` a `arquitectura/`, fuera de `app/modulos`: no cambia nada en la aplicación. En su README, lo pendiente para casarlo con Requisitos y Configuración |
| Pantalla inicial: teclas | Cada módulo se abre con una letra en vez de un número: la primera de su nombre que no use ya un módulo anterior. **R** Requisitos, **V** V&V, **P** Planificación, **C** Calificación, **O** Roadmap, **S** Costes, **U** Cuadro de mando. En el manifiesto, `orden` sustituye a `tecla` |
| Requisitos: límites y solicitudes | La ficha enseña cuánto de su límite SWaP está asignado en Configuración y qué elementos de Arquitectura lo cubren, y permite preparar o rechazar las solicitudes de cambio de límite que llegan al buzón. Solo se ve con esos módulos activos |
| Configuración y Arquitectura, sin activar | Configuración asume los límites aprobados de los requisitos y solicita el cambio cuando una variación no cabe; trae los equipos de Arquitectura al árbol y el CCB cita el ADR que cambia la arquitectura. No cambia nada en la aplicación hasta activarlos |

## 2.0.56 · 21 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: dependencias en el Gantt | Selector **Dependencias** en la barra: **Selección** (por defecto; sin flechas hasta pasar el ratón por una actividad o pulsarla, y entonces solo las suyas, cian las que llegan y gris las que salen, con lo demás atenuado), **Ruta crítica**, **Todas** o **Ninguna**; se recuerda en el equipo |
| Planificación: predecesoras en el Gantt | Bajo cada nombre, un contador «← N» en lugar del texto encadenado; al pulsarlo, mini lista («Fabricación · FI +10 d») y pulsar una lleva a su barra. La ficha del nodo sigue igual |
| Planificación: columna Pred. | Casilla opcional (apagada por defecto): número EDT delante de cada nombre y predecesoras por número, como en MS Project (`1.2.1.2+10; 1.2.1.1II`) |

## 2.0.55 · 21 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: ficha de la actividad | Las predecesoras activas se ven arriba de un vistazo, con su nodo, tipo y desfase; las demás van en «＋ Añadir o quitar predecesoras», plegado y con buscador. Marcar una la sube; desmarcarla la devuelve a su nodo. Los recursos van plegados, con el resumen de lo asignado («Luis 100 %») a la vista |

## 2.0.54 · 18 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: prueba de estrés | Nueva prueba automática que genera PBS grandes y hace miles de operaciones al azar (dependencias, desfases, mover y estirar barras, avance, tareas, hitos, anclas, tramos, sangrías, cambios de código, recargar la PBS e importar lo exportado) comprobando tras cada una que nada se rompe. Los fallos que encontró están corregidos abajo |
| Planificación: Gantt que se rompía | Una predecesora inicio-fin o fin-fin sobre una actividad muy larga ya no rompe el Gantt |
| Planificación: IDs repetidos | Convertir una tarea en hito ya no puede dejar dos elementos con el mismo ID; cargar la PBS a mano ya no duplica la actividad propia de un nodo que se había movido a otro nodo |
| Planificación: hitos | Un hito con fecha propia y dos predecesoras conserva su fecha si se borra una de ellas (antes se anclaba solo y saltaba); en la ficha, solo se ancla con «Ancla». Enlazar un hito con una flecha lo actualiza en la PBS en el acto. Soltar un hito sobre una actividad que depende de él ya no crea una dependencia circular |
| Planificación: recargar e importar lo exportado | Recargar la PBS ya no añade desfase a las tareas con avance. Reimportar el CSV de planificación o el XML de Project que se acaba de exportar deja el plan igual: las tareas y los hitos sin fecha siguen sin fecha (antes tomaban la de hoy y estiraban sus nodos) y se conservan las dependencias con hitos sin fecha |
| Planificación: tareas sin fecha y tramos | Una tarea sin fecha se coloca en su sitio en un solo guardado; al cambiar los tramos de una tarea, la fecha de fin de su nodo se actualiza en el acto |
| Planificación: mover actividades entre nodos | Una actividad movida a un nodo sin tareas le da sus fechas al nodo (antes la actividad saltaba a las del nodo al guardar otra vez) |

## 2.0.53 · 18 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: inicio real fijado | Una tarea con avance (en curso o terminada) conserva su inicio: sus predecesoras ya no la mueven, y al moverla a mano no se crea desfase. Con el avance a 0 vuelve a seguir a sus predecesoras. Una tarea terminada no cuenta para la ruta crítica |
| Planificación: cómo se ve en el Gantt | Terminada en verde; raya al principio de la barra cuando el inicio está fijado; si empezó antes de que acabara su predecesora, borde ámbar discontinuo y «⚠ N d» (también en la ficha del nodo y como aviso en la validación). El rojo queda solo para la ruta crítica |

## 2.0.52 · 18 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: fechas que se retrasaban solas | Una tarea sin fecha que es predecesora de otra de su nodo hacía que las fechas se retrasaran en cada guardado; ahora toma en la PBS la fecha calculada y se queda quieta |
| Planificación: cálculo que se rompía | Un desfase muy grande (positivo o negativo) o una fecha con el año mal escrito (p. ej. 0207) ya no rompen el cálculo; esa fecha no sube a los nodos y la validación la marca |
| Planificación: hitos sin fecha | Una tarea que depende de un hito sin fecha ya no se va a hoy; un hito anclado cuya actividad se borra conserva su fecha |
| Planificación: nodos sin tareas | Cambiar en la PBS las fechas de un nodo sin tareas mueve su actividad en el Gantt, y mover la actividad cambia las del nodo |
| Planificación: mover a un sábado | Una tarea enlazada movida a mano a un sábado o festivo empieza el siguiente día hábil |
| Planificación: avisos al importar | La revisión del CSV de planificación avisa de predecesoras que no existen y de dependencias circulares |

## 2.0.51 · 18 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: importar sin duplicar | Un CSV de planificación con el ID de una tarea, un hito o una actividad que ya existen los sustituye (antes entraban copias con «_»); de Project, una tarea sin la nota de Vértice se reconoce por su nombre en su nodo |
| Planificación: revisión gráfica al importar | Recuadros de estructura, se sustituye, se duplica y nuevo, y el árbol de lo que se va a cargar con el estado de cada elemento (también lo que se borra) |

## 2.0.50 · 18 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: tareas sin fecha | Una tarea sin fecha ni predecesoras empieza con su nodo y, si el nodo no tiene fecha, con el primer nodo superior que la tenga (antes empezaba hoy) |
| Planificación: importar no mueve las fechas | Importar el mismo fichero (PBS, rama o CSV de planificación) da siempre las mismas fechas, las del fichero: si una tarea empieza más tarde de lo que permiten sus predecesoras, el hueco pasa a desfase una sola vez; si empieza antes, la empujan |

## 2.0.49 · 18 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: fechas automáticas como MS Project | Una actividad con predecesoras empieza en cuanto lo permiten: se adelanta y se retrasa sola. Moverla a mano guarda el hueco como desfase. Al abrir, las tareas que tenían hueco con su predecesora se pegan a ella |
| Planificación: predecesoras a la vista | En pequeño bajo cada actividad de la lista del Gantt y bajo cada tarea de la ficha del nodo |

## 2.0.48 · 17 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: fechas por predecesoras en la PBS | Las fechas que dan las predecesoras (las del Gantt) pasan a las tareas, los nodos y los hitos de la PBS; si la predecesora deja de empujar, vuelven a su fecha |

## 2.0.47 · 16 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: enlaces con el código viejo | Un enlace `?ir=plan:` con el código anterior de un nodo abre el nodo con su código nuevo |

## 2.0.46 · 16 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: cambiar el código de un nodo | En la ficha del nodo, «Cambiar código…» cambia el código (ID) de un nodo que ya existe. Sus tareas y actividades conservan su ID. No se deshace con ↶ |
| Motor: trazas que siguen al nodo | Al cambiar el código de un nodo, las trazas de Requisitos, V&V, Calificación y Roadmap pasan al código nuevo (`renombrarRef`); si se corta, Planificación lo termina al abrirse |
| Costes: compromisos de un nodo con código nuevo | Costes lee los cambios de código del resumen de Planificación y pasa el compromiso del subcontrato al código nuevo |

## 2.0.45 · 16 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: código del nodo al crearlo | El código (ID) de un nodo nuevo sale propuesto a partir del tipo y el nombre y se puede cambiar; se comprueba el formato y que no se repita |

## 2.0.44 · 16 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: tareas del Gantt en su nodo | Una actividad nueva creada desde el Gantt es una tarea de su nodo en la PBS (antes quedaba suelta y no salía en la ficha del nodo). «Pasar N sueltas a tareas» (Gantt en modo edición; en Vértice, también Configuración) pasa las que ya había, con el mismo ID |

## 2.0.43 · 15 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: convertir una tarea en hito | En la ficha de una tarea (modo edición), «Convertir en hito» la pasa a hito de su nodo con el mismo nombre e ID, en la fecha en que acababa y con sus predecesoras (con una sola, anclado a ella). Las sucesoras no cambian de fecha. No se deja si la tarea tiene costes en Costes |
| Costes: actividades con costes | El resumen público de Costes lleva la lista de actividades con presupuesto, costes reales o un subcontrato comprometido (solo sus códigos, sin importes; también si el fichero está cifrado), para que Planificación no convierta en hito una tarea con costes |

## 2.0.42 · 15 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Exportar proyecto completo | Ya no falla con «.DS_Store: stream did not contain valid UTF-8». Los ficheros que pone el sistema (`.DS_Store` y `._*` de macOS, `Thumbs.db` y `desktop.ini` de Windows, temporales `~$*` de Office) no van en el paquete. Cualquier otro que no sea de texto (p. ej. un PDF dejado en la carpeta) se omite, y al terminar se dice cuáles. Al reemplazar un proyecto, la copia de seguridad copia también esos ficheros tal cual |
| Planificación: ancho de los nombres del Gantt | La columna de nombres a la izquierda del Gantt se ajusta arrastrando su borde (o con ← →); se recuerda en el equipo y con doble clic vuelve al ancho automático. Los nombres que no caben se cortan y se ven enteros al pasar el ratón |

## 2.0.41 · 13 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| GitHub Actions en Node 24 | `actions/checkout`, `actions/setup-node` y `actions/upload-artifact` pasan a la v6 (Node 24): GitHub deja de avisar de que Node 20 está obsoleto. Las compilaciones de escritorio usan Node 22 como el resto |

## 2.0.40 · 13 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Configuración (Árbitro SWaP), sin activar | Traída de modular3 a `configuracion/` (fuentes, pruebas, manual y lo que irá en `app/modulos/configuracion`), pero fuera de `app/modulos`: Vértice no la carga ni la enseña. Sus 58 pruebas pasan y se ejecutan en GitHub Actions. Los pasos para activarla, en `configuracion/README.md` |
| Demostración: dirección del proyecto | La tarea «Revisión Estratégica» (PORTFOLIO-T1, hasta el 01/03/2027) estaba marcada como terminada; ahora va al 75 %. Con eso el SPI(t) de Costes y del Cuadro pasa de 1,45 a 1,09 y deja de parecer que el proyecto va muy adelantado |

## 2.0.39 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Pruebas en navegador más rápidas | `npm run e2e` ejecuta cuatro ficheros a la vez: de unos 33 a menos de 10 minutos. Nuevo `npm run e2e:humo`, un grupo rápido (unos 4 minutos) con módulos, roles, inyección, buscador, trazas y Cuadro |
| Pruebas de «Añadir desde…» | El panel de Roadmap en sus cuatro tablas (nodos desde la PBS, ensayos desde V&V, capacidades desde Requisitos e hitos desde Planificación y Calificación): buscar filtra, el botón cuenta lo marcado, «Añadir» crea la fila con lo copiado, lo traído sale «ya en el borrador», Esc y «Cerrar» cierran; y un origen sin publicar avisa sin romper |
| Pruebas del buscador | El buscador común (Ctrl K): ↑ ↓ e Intro, Esc y clic fuera, «Ir a» sin tener en cuenta acentos, nada se pinta como HTML, un fallo del módulo no lo rompe; y en cada módulo encuentra datos propios |
| Pruebas de Roadmap | Las tablas de categorías y tipos de hito de `iteraciones.js` y `sinermap.js` no pueden separarse sin que falle una prueba |

## 2.0.38 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Costes: qué miden los indicadores | Revisado por qué el Cuadro daba SPI(t) 1,45 con 10 nodos vencidos en Planificación: no es un error de cálculo. Los indicadores de Costes solo miden las actividades con presupuesto (en la demo, 5 de 86, todas al 100 %), y las vencidas no tienen presupuesto. El resumen para Dirección publica ahora esa cobertura; el Cuadro la enseña en el rendimiento de plazo («sobre 5 de 86 actividades») y avisa en ámbar si no son todas. Explicado en los manuales de Costes y del Cuadro |

## 2.0.37 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Cuadro de mando: Costes | El bloque de Costes solo lo ven Dirección y el Administrador del cuadro (y el superusuario); quien entra en «solo lectura» ya no lo ve |
| Cuadro de mando: alertas | Agrupadas por módulo y tipo, de lo más grave a lo menos, con como mucho 5 por grupo y «… y N más en …» con enlace al módulo. Fechas en dd/mm/aaaa y plurales correctos («1 producto») |
| Cuadro de mando: umbrales | El Administrador cambia en «Umbrales del cuadro» los días de datos antiguos (3), fin próximo (30) y punto de no retorno próximo (90) y las alertas por grupo (5); se guardan en `cuadro/cuadro.json` |
| Planificación: estados en español | El resumen publicado y la API pública dan el estado de cada nodo en español («En plazo», «Retrasado», «En riesgo»); un resumen anterior en inglés se lee en español |

## 2.0.36 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Fecha de los datos | El Cuadro de mando dice en cada bloque de cuándo son sus datos («datos del dd/mm hh:mm»: la última publicación del módulo). Con más de 3 días la fecha sale en ámbar y hay una alerta «Datos de hace N días» con enlace al módulo. El panel de trazas (de los módulos enlazados) y Conexiones (de todos) enseñan la misma fecha con el mismo aviso |
| Motor | `motor/frescura.js`: fecha de los datos de cada módulo (el «generado» de su resumen o, con el gancho `fechaDatos`, la de su documento: Requisitos y Roadmap) y umbral de 3 días |

## 2.0.35 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación solo en Vértice | Se retira la versión independiente de la PBS: la página web suelta, la app de escritorio (Electron), el archivo de proyecto vinculado, las pestañas de Configuración de fuera de Vértice, el botón de tema propio y la línea base histórica. El tema sigue siempre al sistema, como el resto de Vértice (una elección antigua guardada ya no manda). Las pruebas de Planificación se ejecutan ahora contra el módulo dentro de Vértice |
| Planificación: contraste | Los identificadores y contadores en gris tenue (p. ej. «(CRUISE-PAY)») pasan de 2,2:1 a más de 3:1 en claro y oscuro |

## 2.0.34 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Cuadro de mando (nuevo) | Módulo 8, traído de la línea 3.0: una página para Dirección con los indicadores y alertas de Requisitos, V&V, Planificación, Calificación, Roadmap y Costes, cada alerta con enlace a su objeto, filtro por módulo, actualización cada 30 s e «Imprimir / PDF». Solo lee lo que publica cada módulo. Roles: Administrador y **Dirección** (el Revisor de este módulo, con nombre propio), y «solo lectura». Manual propio y sección en el manual general |
| Cuadro de mando: Costes | El bloque de Costes muestra presupuesto (BAC), CPI, rendimiento de plazo (SPI(t) o SPI y fin previsto) y EAC con su margen; alertas de CPI o SPI bajo 1, gasto más compromiso por encima del EAC, presupuesto incompleto o huérfano y resumen calculado con una planificación anterior. Con Costes cifrado sale «Reservado»; sin rol en Costes se ven las cifras sin enlace al módulo |
| Costes: resumen para Dirección | El resumen público (`costes/resumen.json`) incluye ahora los indicadores del proyecto a la fecha de corte (PV, EV, AC, CPI, SPI, SPI(t), fin previsto, EAC, VAC, comprometido y línea base), solo totales |
| Motor: nombre propio de un rol | Un módulo puede dar nombre propio a un rol estándar (`nombresRoles` en el manifiesto; el Cuadro de mando llama «Dirección» a su Revisor) |

## 2.0.33 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: categorías de hito | Los hitos se clasifican en tres categorías: entrega de producto (demostrador, IOC, bloque, mejora, FOC), calificación (componente calificado, calificación del sistema) y proyecto (nuevos tipos *Revisión del proyecto* e *Hito de planificación*). Cada tipo tiene su forma en el Roadmap y la leyenda cuenta los hitos de cada categoría y la oculta o muestra al pulsarla. Las revisiones de la PBS ya no se pintan en todas las familias como hitos: salen en gris como sugerencia y se añaden a una familia con un clic, que abre «Añadir desde Planificación…» con la revisión buscada y el tipo puesto. En «Añadir desde…» cada hito trae su tipo propuesto y se puede cambiar; el tipo en Datos y en el plan de incrementos se muestra con su nombre. Comprobaciones nuevas: un hito de proyecto no pone capacidades, uno de calificación indica su nodo, y uno traído de Planificación como *Bloque* propone pasar a *Hito de planificación*. Corregido: la búsqueda de «Añadir desde…» no ocultaba las filas. |
| Requisitos: manifiesto | Fuera el objeto trazable «plan» de la lista de Requisitos: el plan de verificación va dentro del requisito y en su traza con V&V, nunca se enlaza por separado. |
| Manuales y mapa de uso | Revisión. El manual general cuenta seis módulos (añade Roadmap y Costes a la tabla), recoge la matriz de trazabilidad y el propietario externo de Requisitos y el vínculo con Requisitos de V&V al día, y su sección de Planificación se iguala con el manual del módulo (Importar…, Exportar ▾, estructura, cambios en bloque, Configuración, tramos, pedido y Facturado). En Relaciones entre módulos se añaden las del Roadmap y Costes y las referencias `road:` y de elementos de Calificación, y en Conexiones qué cuelga de qué en cada módulo. El manual de Planificación corrige el asistente (tres pasos y Aplicar), dónde queda el registro de importaciones y añade la relación con Costes. El mapa de uso menciona el perfil profesional y el importar y exportar de Planificación. Los manifiestos declaran los hitos de Planificación y los elementos de Calificación como objetos enlazables. |

## 2.0.32 · 12 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Usuarios y roles: perfil profesional | En la ficha de cada persona, el bloque de Planificación tiene «Perfil profesional» (texto libre, p. ej. «Ingeniero de sistemas»), que usa Contrataciones. Lo cambia quien gestiona los roles de Planificación o un superusuario, y queda en el registro. Planificación lo toma de ahí; los perfiles escritos antes en la PBS se siguen usando mientras no se escriba uno en Usuarios y roles. |
| Planificación: Configuración en Vértice | Una sola pantalla en lugar de seis pestañas. Arriba, el estado de la PBS del proyecto (revisión publicada, si está en la carpeta, productos, nodos, tareas, actividades, hitos y última importación) con «Importar…» y «Exportar ▾» (CSV de la PBS, CSV de la planificación, PDF, Project y copia .json). Debajo, «Productos del proyecto» (responsable, familia, nodos, casilla «Activo», abrir con un clic y «+ Añadir producto»; la PBS sigue admitiendo varios productos), las familias de producto editables y el equipo con enlace a Usuarios y roles. Plegados: Historial (copias automáticas e importaciones), Avanzado (el CSV de la PBS) y Acciones en bloque (cargar el ejemplo y vaciar, solo con permiso de cambios en bloque). Desaparecen las pestañas Equipo, Cabecera y Dashboards y el aviso «propia de cada dashboard»; la versión es la de Vértice. La ayuda de columnas pasa al paso 1 del asistente de importación. Fuera de Vértice, nada cambia. |

## 2.0.31 · 11 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: Gantt | Corregido: la línea de hoy y el sombreado de los días no laborables salían unos 30 px a la derecha de su sitio; ahora caen en su día en todas las escalas. Al desplazar el Gantt, las flechas de las dependencias, los hitos y el sombreado ya no se pintan sobre los nombres de las filas. Los días no laborables se ven también en semanas y meses (en meses, como trama fina), y los festivos del calendario laboral en ámbar; en trimestres y «Ajustar» no se sombrean. |
| Planificación: estructura | En modo edición, cada fila del Gantt tiene ⇤ ⇥ (y Tab / Mayús+Tab sobre su asa ⠿) para sangrar o quitar sangría: una actividad sangrada convierte la de encima en un nodo del nivel siguiente y cuelga de él; un nodo cambia de padre con su rama y ajusta su tipo. Los nodos se ordenan arrastrando su asa ⠿ entre sus hermanos. |
| Planificación: cambios en bloque | Importar, sustituir, restaurar o importar copias, vaciar, cargar el ejemplo y vaciar la planificación son cambios en bloque: en toda la PBS, solo el Administrador de Planificación (y el superusuario); en un nodo y su rama, su responsable (Owner del nodo o de uno superior). El Técnico sigue editando con normalidad, pero no en bloque. Restaurar una copia enseña antes cuántos nodos y tareas hay ahora y en la copia. |
| Planificación: importar | Un solo asistente, «Importar…» (en el Gantt, en Configuración y en el Asistente), sustituye a «Importar datos», «Importación guiada», «Generar / importar» e «Importar de Project»: reconoce el CSV de la PBS, el CSV de planificación y el XML de Project; se elige el alcance (toda la PBS o un nodo y su rama); la revisión enseña lo nuevo, lo que cambia (antes → después), lo que se borra y lo que queda fuera del alcance (no se toca); y cada importación queda anotada (quién, cuándo, fichero y resumen) en Configuración › Datos. Al importar en una rama, las columnas que no trae el fichero se conservan. |
| Planificación: exportar y Configuración | «Exportar ▾» reúne CSV, PDF y Project, para cualquiera. En Configuración, «Importar datos» pasa a «Datos de la PBS» (el CSV se ve, no se edita a mano); dentro de Vértice, el Equipo ya no tiene «Añadir» ni importar CSV (las personas se gestionan en Usuarios y roles) y desaparece la pestaña Proveedores (la lista es del proyecto). |

## 2.0.30 · 9 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: crear desde otros módulos | En **Datos**, las tablas de nodos, ensayos, capacidades e hitos tienen **Añadir desde…**: nodos desde la PBS (con su TRL y fecha de fin), ensayos desde V&V, capacidades desde Requisitos e hitos desde Planificación o Calificación. Entran en el borrador, se completan y al aplicar quedan enlazados por traza con su origen. Si el origen cambia, la tabla avisa con **Actualizar** o **Mantener**. Planificación publica el TRL de cada nodo y deja enlazar sus hitos (`plan:hito/<id>`, que en Conexiones abre el nodo del hito). «Actualizar» se guarda al aplicar (si se descarta el borrador, el aviso vuelve); lo que ya no está en Roadmap no avisa; los avisos no repintan la tabla mientras se escribe en ella |
| Imprimir / PDF en el escritorio | Corregido: en la app de escritorio de macOS no hacía nada **Imprimir / PDF** (informe para la Dirección de Costes, matriz de Requisitos, manuales, documento de base de Calificación —que se muestra a pantalla completa con «Volver»— y la alternativa al PDF del plan de Planificación), porque su vista web ignora la impresión de la página. Ahora abre el diálogo de impresión del sistema, desde el que se guarda como PDF. En el navegador no cambia nada |
| Gráfico «cómo se conectan» | El esquema de usuarios, módulos e información (manuales) incluye ahora Costes, Conexiones, la lista de proveedores y socios del motor, la importación CSV de DOORS, lo que Roadmap crea desde los demás módulos (nodos, ensayos, capacidades e hitos) y el informe para la Dirección. Su fuente queda en `docs/arquitectura-uso.architecture.json` |
| Pantalla inicial: abrir y guardar ordenados | Los botones del proyecto van en tres bloques: **Abrir** (Abrir proyecto… destacado, Recientes y Nuevo proyecto…), **Copia completa (.vertice)** (Importar… y Exportar…) y **Este proyecto** (Conexiones y Diagnóstico de sincronización). En ventana estrecha se apilan |
| Requisitos: importar CSV de requisitos nuevos | En ⚙ Ajustes, **Importar de DOORS** pasa a **Importar CSV**, con dos opciones. **Requisitos nuevos** carga requisitos que no vienen de DOORS: entran siempre como **Propuesto**, con quien importa como autor, y son requisitos como los creados en el módulo (editables, flujo de aprobación, planes de V&V por método). Hay **plantilla** para descargar, vista previa con errores y avisos de posible duplicado, e informe en CSV. Importan el Técnico, el Responsable y el Administrador. **De DOORS** no cambia |
| Planificación: alargar y acortar tramos | Corregido: en una tarea dividida en tramos no se podía alargar ni acortar un tramo tirando de sus bordes (solo se podía mover). Ahora cada tramo tiene sus bordes en modo edición: cambian su duración y el hueco con el vecino sin mover los demás; si toca a otro tramo, se fusionan. Las asas no se solapan en los tramos estrechos |
| Deshacer y rehacer | Todos los módulos tienen **↶ Deshacer** y **↷ Rehacer** en la cabecera (también **Ctrl Z** y **Ctrl Y** / **Ctrl Mayús Z**): los 3 últimos cambios guardados en la sesión, elemento a elemento. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Los actos registrados (decidir o publicar requisitos, firmas de V&V, baselines de Calificación, cierres y cifrado de Costes) no se deshacen y vacían la lista. Los pasos solo se guardan en memoria. |

## 2.0.29 · 9 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Seguridad: paquetes | Al importar un paquete `.vertice` se rechaza entero si alguna ruta sale de la carpeta del proyecto (`..`, rutas absolutas, unidades, barras invertidas o caracteres de control): no se escribe nada. |
| Seguridad: adjuntos | Un adjunto de V&V no abre ejecutables (`.exe`, `.bat`, `.ps1`, `.sh`, `.app`, `.js`…) ni rutas fuera de la carpeta del proyecto; los enlaces que no son web (`file:`, rutas de red o locales) piden confirmación antes de abrirse. |
| Seguridad: CSV | Todas las exportaciones CSV (usuarios, proveedores, Conexiones, Requisitos, V&V, Planificación, Calificación, Roadmap, Costes) neutralizan las celdas que empiezan por `=`, `+`, `-`, `@`, tabulador o retorno con un apóstrofo, para que la hoja de cálculo no las ejecute como fórmulas; al importar se quita ese apóstrofo. Los números negativos no cambian. |
| Seguridad: cifrado | Las claves de V&V y el fichero cifrado de Costes solo aceptan entre 100 000 y 10 000 000 iteraciones de PBKDF2: un fichero manipulado no puede bloquear el equipo ni debilitar la derivación. |
| Seguridad: escritorio | La app de escritorio solo lee y escribe en carpetas que el usuario eligió en un diálogo o confirmó en un aviso nativo («Acceso a una carpeta», una vez por carpeta; sale al abrir un proyecto de una versión anterior) y en los ficheros elegidos para guardar o adjuntar. Los diálogos de elegir y «abrir con su programa» pasan a ser órdenes propias de la app que comprueban la ruta; la página ya no puede abrir rutas ni diálogos por su cuenta y solo abre enlaces web. No se abren ejecutables ni ficheros fuera del proyecto, y los enlaces a rutas de red o locales se confirman en un aviso nativo. Los nombres de bloqueo y de fichero del almacén no pueden llevar carpetas. |
| Seguridad: registro de usuarios | La cadena del registro de usuarios se comprueba cada vez que se lee, no solo en Usuarios y roles. Lo editado a mano en `usuarios.json` no da permisos: valen los últimos registrados en la cadena, y quien no tiene alta registrada queda sin acceso. Si la cadena está rota, lo de después no cuenta y no se puede modificar el registro hasta que un superusuario pulse **Reparar el registro** (las entradas apartadas se conservan para auditoría). La pantalla inicial y Usuarios y roles lo avisan. |
| Seguridad: librerías | SheetJS (Excel) pasa de 0.18.5 a 0.20.3, que corrige la contaminación de prototipos y la denegación de servicio por expresiones regulares al leer ficheros manipulados; jsPDF de 2.5.1 a 4.2.1 y jsPDF-AutoTable de 3.5.28 a 5.0.9. Las exportaciones a Excel y PDF no cambian. |
| Pruebas | La prueba de inyección de HTML cubre también Costes, Roadmap, proveedores y socios y Conexiones de sus objetos. Pruebas nuevas de rutas, adjuntos, CSV e iteraciones, del ámbito del escritorio (crate `almacen`), de los permisos de la ventana, de la integridad del registro de usuarios y de las librerías de Excel y PDF. |

## 2.0.28 · 8 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Conexiones: recorrido por columnas | El dibujo del impacto pasa de anillos (hasta 2 saltos) a un recorrido a todo el ancho por columnas de saltos, hasta 6, con cajas del color de su módulo, curvas de traza, de «cuelga de él» y por revisar, y como mucho 11 cajas por columna (el resto, agrupado por módulo). Pulsar una caja centra el recorrido en ella y «← Volver a …» o Atrás deshacen el paso. El filtro de módulo atenúa las demás cajas. Cada módulo tiene su color en el motor |

## 2.0.27 · 8 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Datos sin recoger | Los resúmenes de Requisitos y Costes apuntan la versión del resumen de V&V y de Planificación con la que se calcularon. Si V&V o Planificación publican después, la pantalla inicial y Conexiones avisan de que ese módulo aún no ha recogido los últimos datos y de que se actualiza cuando lo abre alguien con rol. El motor solo avisa: no escribe datos de los módulos |
| Roadmap: revisiones del proyecto | Planificación publica sus hitos en su resumen y Roadmap enseña los de los nodos raíz (las revisiones SRR, PDR, CDR…) en su línea de tiempo, con «Hitos del motor». Solo lectura: las fechas se cambian en Planificación |
| Conexiones: por revisar | Una traza confirmada con otra versión de uno de sus extremos se marca «por revisar» desde los dos lados, también desde el elemento que cambió, y la marca dice qué extremo cambió («por revisar · cambió ENE-L1-001»). Antes solo se veía al llegar al elemento cambiado desde el otro extremo |
| Proyecto de presentación | En la demostración web, Inicio tiene un botón **Proyecto de presentación (ATALAYA-200)**: un dron de vigilancia forestal con el ciclo completo trazado entre los siete módulos (hoja de ruta, requisitos con línea base y un cambio, PBS y EDT, V&V con un vuelo fallido y su no conformidad, calificación, presupuesto, subcontratos con sus ofertas y proveedores dados de alta en el motor, y costes reales). Se importa la primera vez en `demo/ATALAYA-200` (si esa importación se cortó, se rehace) y convive con UAV-X1. Al lado, un enlace para descargar el `.vertice`, que el escritorio carga con «Importar proyecto completo…» |
| Herramientas | `herramientas/proyecto-presentacion.mjs` genera el proyecto (determinista para una fecha de referencia) y `herramientas/proyecto-presentacion-asentar.mjs` lo abre en la app para que cada módulo publique sus resúmenes y escribe `app/demo/ATALAYA-200.vertice` |
| Presentación para Dirección | Ocho vídeos del ciclo sobre ATALAYA-200 y una página que los presenta (portada con el ciclo, un paso por diapositiva y «Qué gana Dirección»). Los vídeos no se versionan: se regeneran el día de la presentación con `node herramientas/proyecto-presentacion-asentar.mjs` (el proyecto se ve bien solo el día en que se generó), `node herramientas/grabar-presentacion.mjs --salida <dir>` (necesita ffmpeg para recortar la carga) y `node herramientas/construir-presentacion.mjs --videos <dir> --salida <dir>/index.html` |

## 2.0.26 · 7 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Conexiones del proyecto | Página nueva del motor, desde la pantalla inicial: **Impacto de un cambio** (todo lo afectado por un elemento, por sus trazas y por lo que cuelga de él, agrupado por saltos, con el camino, lo que está por revisar y un dibujo del entorno) y **Sin conectar** (siete reglas de conexión esperada con herencia: la PBS se hereda del padre y la verificación sube desde los hijos; filtros y CSV). Solo lectura |
| Trazas: jerarquía | Los módulos publican de qué cuelga cada elemento enlazable (requisito padre y sistema, nodo padre de la PBS, elemento de Calificación, familia e infraestructura del Roadmap). Requisitos publica también sus sistemas (`req:sis/<código>`) |
| Costes: trazas | Los paquetes de trabajo (`cos:`) son objetos enlazables, tomados del resumen de Planificación y sin importes; en Conexiones solo los ve quien tiene acceso a Costes |
| Enlaces directos | `?ir=cos:<actividad>` abre ese paquete en Costes y `?ir=road:<id>` la vista de Roadmap donde se ve el objeto (antes abrían el módulo sin más). En Conexiones, los sistemas de Requisitos y los programas de Calificación se muestran sin enlace porque no tienen ficha |
| Calificación: trazas | Un requisito normativo colgado de una rama cuelga del elemento publicado más cercano (o del programa) |
| Seguridad | El botón «Volver» de Usuarios y roles y de Conexiones solo acepta páginas de la propia app (rechaza `//otro-sitio/…` y rutas con `..`) |
| Trazas: lectura | Los enlaces se leen en paralelo por lotes: el panel de trazas, la sincronización de V&V y Conexiones abren antes en proyectos con muchas trazas |

## 2.0.25 · 7 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Costes: avance planificado | Pasa a ser **PV / BAC**, el presupuesto previsto hasta la fecha de cálculo sobre el total, en lugar de los días transcurridos. El avance técnico sigue siendo el de Planificación |

## 2.0.24 · 7 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Costes: tabla por producto | Cabe sin desplazamiento lateral también cuando no cargan las fuentes de la app y se usa una más ancha del sistema (antes la columna *Económico* quedaba oculta; fallaba la prueba e2e en la integración continua) |

## 2.0.23 · 7 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: pedido y Facturado | El paquete de subcontratación tiene **número de pedido (PO)**, único en el proyecto, desde que está adjudicado, y un estado nuevo, **Facturado**, tras Entregado. El resumen público publica los subcontratos (sin importes) |
| Costes: subcontratos comprometidos | Nueva vista **Subcontratos**: Costes lee los de Planificación y compromete su importe (provisión). Las facturas se ligan por su PO (campo **Pedido** en Incurridos y columna opcional *Pedido* en el CSV). Pendiente = comprometido − facturado; al **finalizar** (solo si Planificación lo tiene Facturado) pasa a cero. Reabrir, y quitar el compromiso de un paquete que ya no está en Planificación, solo el Administrador |
| Costes: coste atado | El Resumen añade **comprometido pendiente** y **coste atado** (CR + pendiente), el pendiente por producto, avisos de subcontratos y facturas que no cuadran, y los cierres guardan comprometido, facturado y pendiente. El CR, el CPI y el EAC no cambian |
| Costes: ruta crítica y factor P | **Fin previsto de la ruta crítica**: el cronograma ganado calculado solo con las actividades críticas de Planificación y medido por duración (cuentan también las que no tienen presupuesto), con aviso si pasa del fin planificado. **Factor P**: la parte del valor ganado conseguida en el orden previsto, con lo **adelantado fuera de plan** y aviso por debajo de 0,9 (también por nodo). En el Resumen y en el informe para Dirección |
| Planificación: ruta crítica en el resumen | El resumen público incluye si cada actividad es de la ruta crítica y su holgura, los mismos que el Gantt |
| Costes: nomenclatura del PMBOK | Resumen, informe, tablas y CSV con los nombres del PMBOK (con «coste»): valor planificado (**PV**), valor ganado (**EV**), coste real (**AC**), variación e índice de desempeño del cronograma y del coste, estimación a la conclusión (EAC), **estimación hasta la conclusión (ETC, nueva)** y variación a la conclusión. Tres avances a partir de cada tarea: **técnico** (Planificación), **planificado** por tiempo (días hábiles transcurridos, agregado por duración; nuevo) y **económico** = AC / BAC; el EV / BAC se llama **porcentaje completado**. La tabla por producto los muestra todos. Las cabeceras de los CSV cambian a PV, EV y AC, y el de indicadores añade la columna ETC |
| Costes: más indicadores | **EAC alternativos**: según presupuesto (CR + BAC − VG) y con coste y plazo (CR + (BAC − VG) / (CPI × SPI(t))), además de BAC / CPI; **TSPI(t)**, el ritmo de plazo necesario para acabar en fecha; y selector **Ámbito** para ver la curva S y el plazo (earned schedule) de la rama de cualquier nodo de la EDT. El informe para Dirección incluye los EAC y el TSPI(t) |
| Costes: casos límite de subcontratos | Un compromiso de 0 € cuenta como compromiso (lo facturado sale como exceso); uno posterior al corte dice en su fila por qué no suma; los avisos de facturas solo miran las de hasta el corte; al comprometer se rechaza una fecha imposible; en los CSV, un texto que empieza por = + - @ no se abre como fórmula en Excel |
| Costes: informe y CSV para Dirección | **Informe para Dirección** listo para imprimir o guardar en PDF (en claro, A4) y **Exportar CSV** con un fichero por tabla (indicadores, meses, cierres y subcontratos) |

## 2.0.22 · 6 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Costes: aspecto | Cabecera común con el proyecto, el estado y el usuario como en los demás módulos; importes con separador de miles también en cuatro cifras (6.720,00 €); en el móvil el BAC queda siempre a la vista |
| Costes: cuadro resumen | Nueva vista **Resumen** (la inicial) para control de costes a una fecha de corte: BAC, valor planificado (BAC repartido en días hábiles), valor ganado (BAC × avance de Planificación), SV y SPI; curva S; earned schedule con SPI(t), SV(t) y fin previsto; avance técnico frente a económico; reparto por producto y por categoría; cierres mensuales con su tendencia. Es independiente del resumen para Dirección |
| Costes: línea base de coste | Se fija sobre una línea base de Planificación (mismo nombre, sus fechas y tramos) y congela el BAC de cada actividad; la fijan el Administrador o el Responsable en Presupuesto (borrarla, solo el Administrador). El cuadro mide VP y VG contra ella y avisa de lo que ya no cuadra: presupuesto cambiado, alcance nuevo sin línea base, actividades quitadas de Planificación o línea base borrada allí. Los cierres guardan con qué línea base se hicieron |
| Costes: mismos días que Planificación | El VP se reparte en los días hábiles del calendario laboral de Planificación (festivos y laborables extra) y, con tramos, solo en los días de tramo |
| Planificación: resumen para Costes | El resumen público incluye los tramos de cada actividad, el calendario laboral y las líneas base (sin hitos) |
| Costes: costes incurridos | Nueva vista **Incurridos**: costes reales a mano o desde un CSV (Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia) con revisión antes de aplicar. Las horas se valoran con la tasa vigente el día del coste; volver a cargar una referencia la sustituye y las filas idénticas sin referencia no se duplican. El cuadro calcula con ellos CR, CV, CPI, TCPI, EAC y VAC, pinta el CR acumulado en la curva S y lo desglosa por producto y por categoría; los cierres mensuales guardan CR, CPI y EAC |
| Costes: reparto en el tiempo | Las horas de cada línea se reparten en los días hábiles de la actividad y cada día se valora con la tasa vigente ese día (un cambio de tasa a mitad de actividad ya no se aproxima con la del inicio). Las líneas de importe tienen perfil de reparto: uniforme, al inicio, al final o en una fecha. El VP suma lo repartido día a día y el Resumen añade una tabla **por meses** (VP y CR del mes y acumulados) |
| Costes: línea base más completa | Congela las líneas, las tasas usadas y el calendario laboral, así que su VP no cambia si después se toca el presupuesto, el catálogo o los festivos; las líneas base anteriores siguen valiendo con su BAC repartido por igual |
| Costes: casos límite del reparto | Un abono (importe negativo) se reparte con su signo; una fecha de reparto mal escrita o sin días hábiles por delante deja la línea sin importe con su aviso en vez de bloquear la página; un importe «en una fecha» en una actividad sin fechas cuenta en el VP; con línea base, la curva S y el earned schedule cuentan los días con su calendario congelado; y si al fijar la línea base falta tasa solo en sus fechas, el aviso lo dice con la fecha |
| Costes: «Tasa» en vez de «Tarifa» | Solo cambia el nombre en pantalla, manuales y CSV de incurridos (columna *Tasa*); un CSV con la columna *Tarifa* se sigue cargando y los datos guardados no cambian |
| V&V: Vista V tras sincronizar | Si el requisito resaltado en la Vista V desaparece al sincronizar con Requisitos, la vista se repinta sin resaltarlo en vez de fallar |

## 2.0.21 · 6 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Costes (nuevo módulo, fase 1, tecla 7) | Catálogo de tarifas desde CSV (Código;Nombre;Perfil;Unidad;Importe;Vigente desde;Vigente hasta) con tramos de vigencia, aviso de solapes y huecos, y tarifas en uso que no se borran (se cierra su vigencia). Presupuesto por actividad con líneas de horas × tarifa (horas de la actividad completa) o importe directo, con categoría, y BAC por nodo de la EDT. La EDT sale de la PBS y las actividades de Planificación, con su numeración; el presupuesto de una actividad que desaparece queda huérfano para reasignarlo o borrarlo. Euros, cierre mensual |
| Costes: acceso | Solo el Administrador y el Responsable de Costes (y el superusuario). Sin rol no se ve, ni en solo lectura |
| Costes: cifrado opcional | En Ajustes, el Administrador puede cifrar el fichero de costes con una frase de paso (AES-GCM). La frase no se guarda; al activarlo o cambiarla se borran las copias anteriores del historial |
| Costes: resumen para Dirección | `costes/resumen.json` con totales (BAC total y por nodo raíz y primer nivel; sin tarifas ni líneas) para un futuro cuadro de mando de Dirección. Con el fichero cifrado, «reservado» salvo que el Administrador lo permita |
| Motor: módulos solo con rol | Un módulo puede declarar `"acceso": "rol"`: sin rol no hay solo lectura (ni en Usuarios, ni en el CSV de usuarios, ni en la demostración) |
| Planificación: resumen con actividades | El resumen público incluye las actividades (sin hitos) con su número EDT, fechas y días hábiles, y el número EDT de cada nodo, aunque la vista oculte algún producto |

## 2.0.20 · 6 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: líneas de dependencia | Salen por fuera del extremo de la predecesora y llegan con flecha al extremo de la sucesora (o al borde del rombo de un hito), a media altura de la barra, también con línea base. Si la sucesora queda detrás, rodean por el borde entre filas. Antes la capa de líneas quedaba desplazada respecto al calendario y parecían salir de dentro de las barras |
| Planificación: resaltado de dependencias | Al pasar el ratón, la línea se resalta y su rótulo dice el tipo, las actividades (y tramos) y el desfase |

## 2.0.19 · 6 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: dependencias desde y hacia tramos intermedios | Con tramos, cada tramo tiene sus asas de inicio y fin en el Gantt. Una dependencia arrastrada desde un tramo o hasta un tramo sale o llega a ese tramo, y la línea sale o llega a su extremo |
| Planificación: mover tramos arrastrando | Mover un tramo cambia su hueco con el anterior y el siguiente; los demás no se mueven. Si se solapa o se toca con otro, se fusionan con el nombre del primero, y las dependencias del absorbido pasan al fusionado. Si queda uno solo, la tarea vuelve a ser continua. La tarea entera se mueve por la raya entre tramos |
| Planificación: hitos del nodo | Los hitos de la PBS y los de la planificación son lo mismo: cada hito es de un nodo, con fecha fija o anclado a una tarea, y la fecha de un hito anclado se escribe en la PBS. Los hitos que solo estaban en la planificación pasan a los hitos de su nodo |
| Planificación: hitos sin fila propia | El rombo va en la fila de su nodo y las dependencias llegan a él. Con línea base, el rombo base va en la misma fila, más abajo, y el desvío sale en el tooltip. Al soltar un hito sobre una actividad sigue en su nodo: a partir del fin queda anclado y antes del fin, con fecha fija. Cada hito tiene «FICHA ›» en la vista del nodo y en su bocadillo |
| Planificación: ruta crítica | Un hito con fecha fija y sin predecesoras ya no alarga el proyecto ni es crítico si nada depende de él |

## 2.0.18 · 6 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Planificación: cuatro tipos de relación | Además de fin-inicio (FI): inicio-inicio (II), fin-fin (FF) e inicio-fin (IF), con desfase positivo o negativo. Entran en las fechas, la ruta crítica y las holguras. Las líneas del Gantt salen y llegan por el extremo que marca el tipo |
| Planificación: crear dependencias arrastrando | En modo edición, cada barra tiene un asa en el inicio y otra en el fin: se arrastra hasta el inicio o el fin de otra actividad y el tipo sale de los extremos |
| Planificación: dependencias entre cualquier nodo | Las predecesoras pueden ser de cualquier actividad de la PBS (también al mover actividades y al importar de MS Project). La ficha las agrupa por nodo, con buscador |
| Planificación: tramos | Una tarea se puede dividir en tramos con nombre (diseño, pruebas de fabricación, retrofits…), con huecos entre ellos. Una fila, un bloque por tramo; una dependencia puede salir de un tramo o llegar a un tramo concreto. La carga de recursos solo cuenta los días de tramo |
| Planificación: línea base | Guardar la planificación con nombre, elegir con cuál comparar (cada equipo la suya) y borrarla. Con línea base, la fila no crece: mitad superior la barra actual, mitad inferior la línea base. Columna «Desvío» con el retraso del fin en días hábiles |
| Planificación: fecha límite | Por actividad: triángulo arriba de la fila en el Gantt, en rojo si el fin calculado la sobrepasa, y aviso en la validación |
| Planificación: hitos anclados al inicio o al fin | Un hito se ancla al inicio o al fin de una tarea con desfase positivo o negativo (fin − 10 d), desde su ficha. El arrastre de hitos sigue igual; si sus predecesoras no le dejan ir donde se suelta, se avisa |
| Planificación: ficha desde la vista del nodo | Cada tarea y cada hito de la planificación del nodo tiene «FICHA ›»; en visualización se ve sin poder cambiarla |
| Planificación: % de avance legible | Con línea base o con tramos, el % va junto al responsable; los tramos no llevan rótulo en la barra |
| Planificación: CSV y MS Project | Columna *Predecessors* con el tipo (`T1:2:II`; también se leen FS, SS, SF). MS Project exporta e importa los cuatro tipos sin convertirlos; los tramos salen en las notas de la tarea |
| **Actualizar todos los equipos a la vez** | Una versión anterior ve todos los tipos como fin-inicio y las tareas con tramos como continuas, y al guardar (mover una actividad, cargar un CSV) puede borrar tipos, tramos o dependencias entre nodos |

## 2.0.17 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: estado más preciso | Si un guardado falla por un dato del propio cambio (no por la carpeta), la cabecera ya no pasa a «Sin conexión» |
| Planificación: «Guardando…» | Mientras se publica lo pendiente tras recibir un cambio de otro, la cabecera dice «Guardando…» y no «Sincronizado» |
| Requisitos y V&V: menos repintados | Una lectura de la carpeta sin novedades ya no avisa de cambios: no se repintan la pantalla ni la ventana de sincronización |
| V&V: guardado que falla | Si solo falla la escritura (la carpeta se puede leer), la lectura sigue cada 3 s y el guardado se reintenta en cada pasada, sin esperar cada vez más |

## 2.0.16 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Motor de datos común (fase 3) | V&V guarda con el motor común: su cola de escritura pasa al motor colección. No cambia ningún fichero de la carpeta del proyecto: un equipo con la 2.0.15 sigue trabajando con uno con la 2.0.16. Con esto, todos los módulos leen, guardan y detectan los cambios de otros de la misma forma |
| V&V: no se pierde lo que no se pudo guardar | Si la carpeta no responde al guardar, el cambio queda pendiente y se guarda solo cuando vuelve (antes se descartaba tras un reintento). La cabecera lo indica: «Sin conexión · N pendientes» |
| V&V: estado común | La cabecera de V&V muestra el mismo estado que el resto de módulos (Sincronizado, Guardando…, Sin conexión, Conflictos…) |
| V&V: un solo sondeo | La carpeta de V&V y el vínculo con Requisitos se leen con el sondeo común: no leen con la ventana oculta y, tras un error, esperan cada vez más antes de reintentar |

## 2.0.15 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Motor de datos común (fase 2) | Planificación, Roadmap, Calificación, la ficha del proyecto, el registro de usuarios y la lista de proveedores guardan con el motor común; Requisitos sincroniza a través de él. No cambia ningún fichero de la carpeta del proyecto: un equipo con la 2.0.14 sigue trabajando con uno con la 2.0.15 |
| Roadmap y Calificación: estado común | Su cabecera muestra el mismo estado que el resto de módulos (Sincronizado · revisión, Sin conexión, Solo lectura…) |
| Calificación: cambios de otros | Lo que guardan otros aparece solo, sin recargar la página. Si estás escribiendo en un campo o tienes un diálogo abierto, espera a que termines y la cabecera lo indica («Cambios de otros: se cargan al terminar»). Los mensajes se leen cada 6 s |
| Guardado más seguro | Si falla la conexión justo al guardar, el estado pasa enseguida a «Sin conexión»; un fichero a medio sincronizar sale como «Error» y se reintenta, sin tomarlo |

## 2.0.14 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Motor de datos común (fase 1) | Primer paso para que todos los módulos lean, guarden y detecten los cambios de otros de la misma forma. No cambia ningún fichero de la carpeta del proyecto: un equipo con la 2.0.13 sigue trabajando con uno con la 2.0.14 |
| Resúmenes publicados | Requisitos, V&V, Planificación y Calificación publican su resumen con la misma función, y solo cuando su contenido cambia: la fecha que muestra el diagnóstico es la del último cambio real |
| Estado de sincronización | Requisitos y Planificación usan los mismos textos de estado (Sincronizado, Cambios sin publicar, Guardando…, Sin conexión, Conflictos…), con la revisión, los pendientes y los conflictos |
| Detección de cambios de otros | Requisitos y Planificación leen la carpeta con el sondeo común: no leen con la ventana oculta y, tras un error de lectura, esperan cada vez más antes de reintentar. En Planificación los mensajes se leen en el mismo sondeo, cada 6 s |
| Diagnóstico: conflictos de datos | El diagnóstico de sincronización cuenta, por módulo, los conflictos de datos de los últimos 30 días (dos personas cambiaron lo mismo a la vez) |

## 2.0.13 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: datos reales desde la interfaz | Corregido: no había forma de crear en la interfaz las trazas que dan datos reales a Roadmap (ningún panel ofrecía Roadmap). Ahora cada hito de la vista **Iteraciones** tiene **Datos reales…**: enlaza el hito con Calificación, sus ensayos con V&V, sus nodos con la PBS y sus capacidades con Requisitos |
| Diagnóstico: copias en conflicto | Corregido: las copias de seguridad de V&V (carpeta `copias/`, partes `-p0`, `-p1`…) salían como copias en conflicto de OneDrive. Ahora también se reconocen los conflictos con nombres de equipo con guiones (`requisitos-MacBook-de-Ana.json`) |
| Planificación en Vértice | Corregido: a los 7 días aparecía el aviso «Tus datos solo están en este navegador…», que es de la PBS suelta en el navegador. Dentro de Vértice la PBS se guarda en la carpeta del proyecto y el aviso ya no sale |

## 2.0.12 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: capacidades y requisitos | Las **capacidades** se pueden enlazar con requisitos. El hito que pone en servicio la capacidad cuenta la verificación del requisito y de los que cuelgan de él, según el resumen de Requisitos: muestra «CAP-x: verificados n de m, k fallidos»; una verificación fallida lo deja como mínimo *En riesgo*; un hito pasado sin todo verificado *No entra*; un requisito sin aprobar a menos del margen de riesgo lo pone *En riesgo*; un requisito cambiado desde la baseline vigente avisa y sale como novedad. Requisitos aparece entre las fuentes de datos reales |

## 2.0.11 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Requisitos: matriz de trazabilidad | Pestaña nueva **Matriz**: directa (requisito → planes VV, actividades de V&V asignadas, trazas con otros módulos) e inversa (actividad, nodo de la PBS, elemento de Calificación o capacidad del Roadmap → requisitos que cubre), con sus **huecos**: sin plan, plan vacío, verificación fallida, sin aprobar, sin padre, hijos sin verificar, actividad sobre un requisito retirado. Sobre la versión actual o una baseline cerrada. **Exportar CSV** (Excel) e **Imprimir / PDF** con cabecera de proyecto, base, fecha y autor |
| Requisitos: resumen publicado | Requisitos publica `requisitos/resumen.json` con el estado, la revisión y la verificación de cada requisito, para los demás módulos. Aparece en el diagnóstico de sincronización |

## 2.0.10 · 5 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Peticiones a V&V | **Pedir a V&V** solo se envía sobre lo publicado: si el requisito o su plan tienen cambios sin publicar, se publican antes. La petición lleva una copia del plan pedido. En la Bandeja de V&V, una petición sobre un requisito que V&V aún no tiene lo explica, en vez de quedarse sin botones |
| Peticiones atendidas | Al atender una petición, la traza de la asignación lleva la petición: cuenta como atendida (en V&V, Requisitos, el buzón y la pantalla inicial) aunque fallara escribir la respuesta |
| V&V: asignaciones | Las trazas de la carpeta mandan: lo que se añade o quita en V&V se escribe como traza. Una copia de V&V que va por detrás ya no puede retirar la asignación que hizo otra persona |
| Estado VV declarado | En la ficha del requisito, el estado VV de un plan sin actividades de V&V asignadas se marca como *declarado* |
| Sondeo común | Roadmap y Requisitos leen lo de los demás módulos con un sondeo común: cada lectura falla por separado, con tiempo máximo y esperas crecientes tras un error |
| Roadmap: fecha de los datos | La vista Iteraciones indica de cuándo son los datos de la PBS, V&V y Calificación enlazados, o que falta su resumen |
| Diagnóstico de sincronización | Nuevo en la pantalla inicial: de cuándo es lo publicado por cada módulo, peticiones sin atender con su antigüedad y copias en conflicto de OneDrive, con texto para soporte |

## 2.0.9 · 4 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| V&V: avisos de Requisitos | Corregido: una petición enviada desde un requisito podía no avisar a V&V. El buzón solo se leía al final de la sincronización del vínculo, y si fallaba un paso anterior (p. ej. `requisitos.json` a medio sincronizar por OneDrive) no se leía. Ahora el buzón se lee siempre y por separado |
| V&V: errores de sincronización | Si falla la sincronización con Requisitos se avisa al momento y queda un aviso visible con la causa, la hora de la última sincronización correcta y **Reintentar ahora**. Una lectura colgada de la carpeta ya no deja parada la sincronización |
| Mensajes y trazas | Un fichero que no se puede leer (a medio sincronizar) se salta y no impide leer los demás. En Requisitos, si falla leer el resumen de V&V, las trazas y los mensajes llegan igual |

## 2.0.8 · 4 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: degradado | Un ensayo con resultado **degradado** en V&V cuenta como fallo (como en la sugerencia de V&V) y se recoloca en una ventana posterior |
| Roadmap: cumplido con retraso | Estado nuevo **Cumplido con retraso**: el hito ya pasó y todo está hecho, pero terminó después de su fecha objetivo (antes se quedaba en «No entra») |
| Roadmap: más trazas reales | Un hito cuenta también con un **programa** entero de Calificación o un **requisito** suelto de su base (los programas se pueden elegir en el panel de trazas). Una actividad de V&V enlazada con la **infraestructura** vale para su único ensayo; si tiene varios, el hito avisa de que hay que enlazarla con el ensayo |
| Roadmap: guardado | Si otra persona guarda mientras cambias algo, tu cambio ya no pisa el suyo: se avisa y se recarga. Los escenarios antiguos se guardan convertidos al abrirlos. Una iteración guardada incompleta ya no rompe las decisiones ni los movimientos de ventana |
| Roadmap: decisiones | Al cambiar la acción de una decisión se conservan el motivo y la fecha escritos |
| Roadmap: margen y relectura | El margen de riesgo se cuenta en meses de calendario. La relectura de los datos reales solo vuelve a leer las trazas cuando cambia la carpeta de trazas |

## 2.0.7 · 4 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: datos reales | La vista **Iteraciones** usa los datos de los demás módulos enlazados por traza: la fecha de fin y el avance de la **PBS** para los nodos, el resultado de **V&V** para los ensayos (si falló se recoloca en una ventana posterior; si está correcto se da por hecho) y los requisitos cerrados de **Calificación** para los hitos (con todos cerrados, el hito queda cumplido). Se releen solos sin recargar; cada hito indica si se evalúa con datos reales, previstos o mixtos y el registro avisa de los hitos que empeoran |
| Calificación: resumen | El resumen público incluye el elemento de cada requisito, la jerarquía de elementos y el estado final, para que otros módulos sepan qué está cerrado |

## 2.0.6 · 4 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Roadmap: iteraciones | Vista nueva **Iteraciones**: para cada hito, su fecha posible frente a la objetivo y si **entra**, está **en riesgo** o **no entra**, con la cadena de causas (nodo listo → ensayo en la primera ventana de su infraestructura en la que cabe → hitos requeridos). Hitos de calificación (*componente calificado* y *calificación del sistema*) y ensayos previstos. Los hitos que cambian de estado se marcan como **novedad** hasta revisarlos |
| Roadmap: decisiones de iteración | Cuando un hito no entra, el Responsable decide con motivo: pasar una capacidad, un nodo o un ensayo al siguiente hito, mantener con riesgo, sacar del plan o replanificar |
| Roadmap: ventanas de oportunidad | Cada infraestructura tiene varias ventanas (prevista, confirmada o cancelada). Se mueven con motivo desde Infraestructura, conservando la fecha planificada y con historial. Los escenarios guardados se convierten solos (cada infraestructura pasa a tener su ventana V1). Las decisiones y los movimientos no se borran al reiniciar la simulación |
| Roadmap: trazas | Infraestructuras, ventanas, hitos y ensayos se pueden enlazar desde los demás módulos (`road:INF-SJV/V1`, `road:Q-INS`…) |

## 2.0.5 · 3 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Requisitos de DOORS: notas y propietario | Corregido: en un requisito de DOORS cuyo texto no estaba escrito como lo redacta Vértice (p. ej. en minúscula o sin punto), guardar las notas o el propietario regeneraba el texto y se rechazaba como cambio de contenido. Ahora su contenido se guarda tal cual vino de DOORS |
| Pantalla inicial: recientes | Los proyectos recientes ya no se acumulan como etiquetas con la ruta completa: botón **Recientes ▾** que despliega una lista con nombre y código del proyecto, el final de la ruta (completa al pasar el ratón) y ✕ para quitarlo. Se guardan hasta 10 con su nombre y código; las carpetas que ya no tienen proyecto se ven atenuadas. Se siguen leyendo los recientes guardados por versiones anteriores |

## 2.0.4 · 3 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Requisitos: propietario externo | Casilla «Propietario externo» en la ficha para indicar el proveedor o socio del que es el requisito (de la lista del proyecto, agrupada por tipo). Solo informativo: no cambia la revisión ni el estado y vale también para los requisitos de DOORS. Etiqueta 🏢 en el árbol, búsqueda y filtro «Propietario» (incluido «Sin propietario»); el nombre se resuelve por el identificador del proveedor y, si ya no está en la lista, se conserva con un aviso |

## 2.0.3 · 3 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Proveedores y socios en el motor | Lista única del proyecto (`proveedores.json`, con revisión, bloqueo e historial): nombre, tipo (Proveedor o Socio), área y contacto, con identificador estable. La editan el superusuario y los administradores; CSV `Nombre;Tipo;Área;Contacto` (y el antiguo `Name;Area;Contact`), añadir o sustituir; quitar es una baja lógica. Planificación la usa en Subcontratación y, la primera vez que se abre, le pasa sus proveedores sin duplicar; su pestaña Proveedores enlaza a la lista del proyecto |
| Pantalla inicial: ajustes | Fila **Ajustes** con un botón pequeño por ajuste del motor (👥 Usuarios y roles, 🏢 Proveedores y socios) y su contador; cada uno abre su panel lateral (✕ o Escape). «Usuarios y roles» deja de ser un bloque plegable. Enlace directo `inicio.html?elegir&ajuste=<id>` |

## 2.0.2 · 3 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| Requisitos: importar de DOORS | Nueva sección en ⚙ Ajustes para traer requisitos de DOORS por CSV (UTF-8 o Windows-1252, `;` `,` o tabulador). Varios módulos: cada requisito se reconoce por módulo + ID. Correspondencia de columnas y de métodos de verificación guardada por módulo, vista previa por línea con informe CSV y todo o nada. Los importados entran Aprobado, con revisión nueva si cambian al reimportar; los planes de V&V se crean por método y nunca se borran al reimportar; los que ya no vienen solo se eliminan si se elige. En Vértice su contenido no se edita (aviso «Gestionado por DOORS»): se trabajan su V&V, relaciones y notas. Filtro «Origen» y búsqueda por módulo:ID |

## 2.0.1 · 3 de diciembre de 2026

| Tema | Cambio |
| --- | --- |
| V&V: uso | Panel de detalle más ancho (920 px) y ajustable arrastrando su borde; el ancho se recuerda en el equipo. **Nueva plantilla** de checklist desde cero (vacía) o como copia de la predeterminada del entorno. En un criterio cualitativo «Cumple con observaciones», las observaciones se escriben al registrar el resultado (obligatorias en ese caso), forman parte del contenido firmado y salen en los documentos |
| Requisitos | Pestañas de trabajo (Requisitos, Diagrama, Baselines, Conflictos) y **⚙ Ajustes** con menú lateral: Registro, Copias, Usuarios y roles, Configuración, Migración y Prueba técnica. Diagrama con colores bien separados (también con daltonismo), banda de color en cada nodo e icono por estado en el nodo y en la leyenda |
| Calificación | Catálogo con filtros (dominio, ámbito, edición por verificar, uso) y borrado de varias normas marcadas; las que están en uso solo se eliminan si se quitan también de las bases, con sus trazas. El árbol y la pestaña «Base de calificación» distinguen los requisitos propios de los de los elementos de debajo, que se pueden listar. Matriz filtrable por cualquier elemento del árbol y por dominio de la norma |
| V&V | Plantillas de checklist con nombre además de la predeterminada de cada entorno, elegidas en la ficha de la actividad; puntos editables y reordenables, subpuntos que se quitan, duplicar, renombrar y PDF para imprimir. Criterios de éxito cualitativos (cumple, con observaciones, no cumple). Adjuntos en actividades y ejecuciones: ficheros copiados a la carpeta del proyecto con su SHA-256 y enlaces; en el escritorio se abren con su programa (nuevo complemento opener: hay que recompilar el instalador) |
| Usuarios y roles | Lista compacta que no crece con los módulos: una línea por persona con un indicador por módulo (relleno: con rol; discontinuo: solo lectura; tachado: sin acceso), sus roles al pasar el ratón y el número de funciones de ensayo. Al pulsar una persona se despliegan sus roles por módulo. Filtro «Acceso a [módulo] [con rol / solo lectura / sin acceso / superusuario]». En la ficha, un bloque plegable por módulo con su resumen (abiertos los que tienen roles). La explicación pasa a «? Cómo funciona» y los avisos a una línea |
| Correcciones de uso (2) | Planificación: en modo edición los hitos de la PBS se veían todos al principio del Gantt (la posición se perdía) y el calendario de las filas de nodo empezaba unos píxeles más a la derecha que el de las actividades y la regla; corregido. Las ramas (familias, categorías…) con todos sus productos desactivados tampoco se ven en visualización. Los recursos que se quitan desaparecen del Gantt: la ficha de la actividad muestra también, con su casilla, las personas de fuera del equipo del área y las contrataciones (antes no se podían desmarcar); la actividad de una tarea que se deja sin recursos ya no recupera al responsable de la PBS ni lo muestra como recordatorio; y quitar a alguien del equipo del área o de un nodo lo quita de las actividades afectadas. Escritorio: el arrastrar y soltar de la página (árbol de Calificación) no funcionaba en Windows porque la ventana capturaba el arrastre de ficheros; desactivado |
| Correcciones de uso | Pantalla inicial: un módulo sin acceso ya no se ve (el estilo del botón anulaba el ocultado). Roadmap: cabecera completa como los demás módulos (proyecto, estado de la carpeta, usuario y roles, «Proyecto…»), con la zona central común del motor. Calificación: el elemento arrastrado se queda donde se suelta (borde superior: delante; inferior: detrás; centro: dentro). Planificación: los productos desactivados tampoco salen en el Gantt de un portfolio o categoría; la escala va en un desplegable; el hito soltado sobre una actividad queda donde se suelta (se ancla solo si cae en el fin o después); las actividades se reordenan o cambian de nodo arrastrando su asa ⠿ |
| Manual de usuario | Los manuales se abren desde la pantalla inicial (📖 Manuales: el general, el de cada módulo visible y el mapa de uso), con índice, **Imprimir / PDF** y **Descargar** (Markdown); van dentro de la app (`app/manuales/`, generados con `herramientas/manuales.py`). Un manual por módulo en `docs/manuales/` (uso, roles y relación con los demás módulos, con flujo típico). `docs/manual-usuario.md`: el motor y los cinco módulos, su uso y sus relaciones, el trabajo en equipo, roles y permisos, atajos, solución de problemas y glosario |
| Roadmap (nuevo) | SinerMap (`zamuelillo/sinermap`) como quinto módulo, sin costes ni exportación para IA: familias, nodos tecnológicos y sinergias, infraestructura, decisiones con punto de no retorno y rutas, capacidades e IOC, roadmap de incrementos, grafos de impacto y vista ejecutiva. El escenario se guarda en la carpeta del proyecto (`roadmap/roadmap.json`, con bloqueo); editan el Técnico, el Responsable y el Administrador; sus familias, nodos y decisiones se pueden trazar desde los demás módulos |
| Acceso por módulo | Quien no tiene rol en un módulo no lo ve (ni en la pantalla inicial ni por enlace), salvo que se le conceda «solo lectura». Usuarios y roles se exportan y cargan por CSV, con vista previa por línea |
| Pantalla inicial | Un módulo por línea (icono, tecla, nombre, descripción, rol y mensajes), para cualquier número de módulos visibles |
| Planificación | Productos activables en modo edición (desactivados, no se ven en visualización y conservan sus datos). La planificación se exporta en PDF (Gantt A3) y para Microsoft Project (XML), y se **importa de Project (XML MSPDI)** con vista previa: lo exportado vuelve reconocido por su ID (fechas, duración, avance, predecesoras y recursos); las tareas nuevas van a los nodos de sus tareas de resumen (se crean los que falten) o a un nodo elegido; comienzo-comienzo y fin-fin pasan a fin-inicio con su desfase, comienzo-fin se avisa y se omite; el avance se redondea al 25 % y se traen los festivos. Gantt con **escala de tiempos** (días, semanas, meses, trimestres o ajustar) y botón «Hoy». En modo edición los **hitos se arrastran**: a otra fecha, a otro nodo o sobre una actividad, que los **ancla a su fin**; un hito anclado movido a la derecha conserva el ancla con desfase en días hábiles, llevado antes del fin se desancla con aviso, y la ficha tiene «Desanclar» |
| Calificación | Al eliminar un programa, elemento o requisito de la base se retiran sus trazas. Los elementos se mueven arrastrándolos o con «Mover a…» |
| V&V: proyecto de ejemplo | Corregido: la primera vez que se abría V&V en el navegador, el ejemplo podía quedarse sin las últimas actividades o ejecuciones, que se borraban también de la carpeta. V&V abría una copia parcial del proyecto mientras aún lo estaba guardando, y el siguiente guardado daba por borrado lo que faltaba |
| Pruebas | Los 16 recorridos de V&V en Python (de V&V 1.x suelto, sin comprobaciones) pasan a pruebas en navegador (`tests/e2e/vv-flujos.test.mjs`). Cubren el ejemplo completo, las no conformidades, las firmas y la reapertura, el paquete verificable, las exportaciones (PDF, Word, Excel y ZIP con manifiesto), las campañas, las tendencias, los parámetros, las actividades y los criterios. Los recorridos de base de datos, persistencia, copias, gestión de proyectos, escritorio, escala, importación y tutorial ya los cubren las pruebas del motor. 21 pruebas en navegador |
| Copiloto: Ollama en Docker | `herramientas/ollama/docker-compose.yml` arranca Ollama en `localhost:11434` con los orígenes de la app de escritorio ya permitidos, para probar el copiloto de Calificación sin instalar nada más |
| Accesibilidad | En los cuatro módulos, todo lo que se activa con un clic se alcanza con Tab y se activa con Intro o Espacio: tarjetas e indicadores de Planificación, segmentos y avisos de Calificación, árbol de Requisitos. Todo campo tiene nombre para los lectores de pantalla: etiquetas explícitas en Requisitos, la pantalla inicial y Tendencias de V&V; en las tablas, el encabezado de la columna. Lo hace el motor una sola vez (`app/motor/interfaz/accesibilidad.js`, instalado por la cabecera común). Una prueba en navegador recorre la pantalla inicial, los cuatro módulos y todas las pestañas de V&V |
| V&V sin manejadores en línea | Los 440 `onclick`/`onchange`/`ontoggle`/`onkeydown` del HTML de V&V pasan a acciones delegadas (`data-accion`, `data-cambio`, `data-plegar`, `data-intro`, `data-tecla`). Las ejecuta el motor (`app/motor/interfaz/acciones.js`) con un lenguaje mínimo y sin `eval`: llamadas con argumentos literales, `this.value`, `event`… Lo que no cabe en ese lenguaje es una función con nombre (`44-acciones.js`). V&V ya no publica sus funciones en `window` (de 258 nombres a los 11 que leen las pruebas). `herramientas/globales-vv.py` falla si vuelve a aparecer un manejador en línea, y una prueba en navegador recorre todas las vistas, fichas y diálogos comprobando cada acción |
| Calificación: guardados simultáneos | Corregido: si dos usuarios guardaban a la vez el mismo fichero, los dos pasaban la comprobación de cambios y el segundo pisaba al primero sin aviso. Ahora cada fichero se guarda con el bloqueo del motor (`conBloqueo`): uno guarda y el otro recibe el aviso de conflicto. Los modelos de escritura simultánea de cada módulo están documentados en el README |
| Compilación por separado | Tres workflows de GitHub que se lanzan por separado: **Escritorio · Windows**, **Escritorio · macOS** (Mac de GitHub) y **Escritorio · macOS (Codemagic)**, que lanza la compilación o las pruebas de Codemagic |
| Pruebas en Codemagic | Workflow `pruebas` en `codemagic.yaml` (seguridad, lógica, navegador y Planificación en el Mac M2 del plan gratuito), lanzado desde la web de Codemagic o con `herramientas/codemagic.mjs`, para no depender de los minutos de GitHub Actions |

## 2.0 · 27 de noviembre de 2026

Vértice pasa a ser un **motor común con cuatro módulos** (Requisitos, V&V, Planificación y Calificación), todos siempre activos y en un solo instalador. Los datos de 1.6 se siguen leyendo y su registro de usuarios se verifica íntegro.

| Tema | Cambio |
| --- | --- |
| Motor y módulos | Motor común en `app/motor/` (proyecto, usuarios y roles, mensajes, enlaces, almacén, interfaz común) y módulos en `app/modulos/<id>/`, cada uno con su manifiesto (`modulo.json`, versión 3), sus ganchos para el motor y su API pública. El motor no conoce ningún módulo: lo saca de los manifiestos (índice generado). Las pruebas comprueban que un módulo solo usa de otro su API pública. `herramientas/nuevo-modulo.py` crea un módulo que funciona sin tocar el motor |
| Almacén único | Todos los módulos guardan en la carpeta del proyecto con las primitivas del motor (documento con bloqueo y revisión, colección de sobres, io de escritorio y del navegador). V&V trabaja siempre sobre el proyecto activo |
| El proyecto gobierna | Usuarios y roles de todos los módulos se gestionan en la pantalla inicial y se propagan solos. Ficha del proyecto (código y nombre) del motor. Roles estándar en cada módulo: Administrador, Responsable, Técnico y Revisor, además del superusuario; en V&V, las funciones de ensayo (firmas) van aparte de los roles |
| Pantalla inicial | Compacta: el proyecto y, en una sola fila, los cuatro módulos (icono, nombre, tecla, tu rol y mensajes; la descripción al pasar el ratón). «Usuarios y roles» aparece plegado |
| Interfaz común | Misma cabecera en todos los módulos (proyecto, estado, usuario y roles, ✉ buzón, Tutorial, Buscar con Ctrl K, Cambiar perfil), misma paleta y tipografía, claro y oscuro, también en móvil. No se pierden los campos ni el sitio en la página al llegar cambios |
| Planificación (nuevo) | La PBS (`zamuelillo/PBS`) como módulo: árbol de producto con tareas e hitos, avance técnico, Gantt, recursos, contrataciones y subcontratación, sobre la PBS del proyecto. **Sin parte económica**: el avance entre niveles pondera cada hijo por su peso (`Weight`); los datos económicos antiguos se conservan sin usarlos. Dentro de Vértice, una sola PBS (la del proyecto) |
| Calificación (nuevo) | qualify (`zamuelillo/qualify`) como módulo: programas, árbol de producto, base de calificación con métodos de cumplimiento, matriz, baselines, catálogo de normas, reglas y documento de la base. **Copiloto con IA local** (Qwen 3, Gemma 3 vía Ollama, LM Studio o llama.cpp): los datos no salen del equipo |
| Trazas entre módulos | Panel común en la ficha de cada objeto: nodo de la PBS ↔ requisito ↔ requisito normativo, requisito normativo ↔ actividad de V&V (con sugerencia de «Evidencia emitida» que confirma el Responsable), nodo ↔ actividad, elemento de Calificación ↔ nodo («Añadir desde la PBS…»). Enlaces directos entre módulos (`?ir=<referencia>`), resúmenes públicos y avisos «por revisar» si cambia un requisito enlazado |
| V&V como módulos ES | Los 44 scripts clásicos son módulos ES (en el orden de siempre), importan el motor directamente y publican en `window` solo lo que usan sus manejadores en línea |
| Seguridad | Política de seguridad de contenido en todas las páginas y en la app de escritorio (antes sin ninguna): sin scripts ni conexiones externas, sin `eval`, sin objetos ni marcos. Nada se descarga de internet (librerías en `app/vendor/`). Fuera las órdenes nativas que no se usaban. Prueba que inyecta código en todos los campos compartidos |
| Paquete `.vertice` | Lleva los cuatro módulos, las trazas y la versión de Vértice que lo creó; cada módulo comprueba su parte |
| Pruebas | 109 de lógica (motor y módulos), 100 de Planificación, 11 en navegador (pantalla inicial y los cuatro módulos, móvil, modo oscuro, roles, trazas, paquete, copiloto local, manejadores de V&V e inyección) y las del almacén en Rust (Linux y Windows), todas en la integración continua |

## 1.6 · 26 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Proyecto completo | La pantalla inicial tiene el **proyecto activo**: Abrir, Nuevo, Importar, Exportar y recientes. El proyecto elegido lo usan los dos módulos; Requisitos ya no pide carpeta («Proyecto…» vuelve a la pantalla inicial) |
| Un proyecto de V&V por carpeta | V&V guarda su proyecto en `vv/proyecto.json` y lo carga al abrir la carpeta; si no hay ninguno, propone usar el actual o crear uno vacío. En el escritorio los datos de V&V van siempre en `<proyecto>/vv` |
| Paquete `.vertice` | Exporta el proyecto entero (requisitos, usuarios, V&V con evidencias, mensajes, enlaces y baselines; historial opcional) con hash por fichero. Exportan el superusuario y el administrador de Requisitos. Se importa en una carpeta vacía o, solo el superusuario, sobre un proyecto existente tras una copia de seguridad `<carpeta>-copia-AAAAMMDDhhmmss` |
| Mensajes | Cabecera del hilo en dos líneas (tipo, sentido y fecha; debajo los estados): ya no se solapan. Pestañas más cortas |
| Diagrama | Nodo con id, etiquetas y título en líneas separadas y letra mayor; al abrir se ve el diagrama entero; leyenda plegable; la ficha del nodo es un panel lateral que no tapa nodos; atenuado más suave; la barra cabe en una línea |

## 1.5 · 26 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Proyecto único | Una carpeta de proyecto con subcarpetas: `requisitos/` (almacén), `usuarios/` (registro), `vv/` (resumen y, en el escritorio, datos de V&V), `mensajes/` (buzón) y `enlaces/` (asignaciones). Los almacenes antiguos con `requisitos.json` en la raíz se siguen abriendo. Contrato en `app/comun/proyecto.js` y `app/comun/vinculo.js` |
| Usuarios | Registro único de usuarios con roles en Requisitos y en V&V, encadenado por hash, con bloqueo e historial. **Superusuario** con control total (siempre al menos uno); el administrador de Requisitos asigna los roles de Requisitos y el Chief Engineer los de V&V. Personas «sin acceso» para roles de V&V. Página «Usuarios y roles» común, desde la pantalla inicial y los dos módulos. Los roles de V&V que ya existían se adoptan por nombre |
| Permisos | Quien no tiene rol en un módulo lo ve en solo lectura y comenta en el buzón. En V&V, atienden peticiones Chief Engineer, Responsable del ensayo, Ingeniería de ensayos y Jefatura de V&V; cualquier rol de V&V pide cambios. Requisitos aplica los roles del registro al publicar |
| Mensajes | Icono ✉ con contador (sin texto) en la cabecera de los dos módulos: peticiones, solicitudes de cambio y notas en hilos, con respuesta y comentarios de cualquier usuario. Lo que escribe un módulo es novedad para todos los usuarios del otro hasta que alguien con rol en ese módulo lo marca como leído, responde o comenta; cada comentario del otro lado vuelve a avisar. Pestañas Novedades, Pendientes, Todos, Enviados y Actividad; aviso al llegar un mensaje; ✉ en el árbol de Requisitos. Corrige que la solicitud de cambio solo se viera dentro de la ficha |
| Identidad | En el escritorio el usuario es siempre la cuenta de Windows, también en V&V (el nombre ya no se escribe a mano); una cuenta fuera del registro ve todo en solo lectura. El selector de usuario solo existe en la demostración |
| Pantalla inicial | Usuario y proyecto, tus roles en cada módulo (o «solo lectura») y lo que te espera en el buzón. En la demo, el usuario elegido es el mismo en los dos módulos |
| Identificadores | Los IDs de Requisitos son los únicos; los antiguos IDs de V&V quedan como alias. Al vincular, lo que no está en Requisitos pasa a «Retirado · revisar» |
| V&V | «Vincular con Requisitos»: espejo de solo lectura de los requisitos, bandeja de peticiones, crear o asignar actividades desde una petición y «Pedir cambio». Importar requisitos o criterios por CSV se bloquea mientras está vinculado |
| Baselines | Pestaña «Baselines» en Requisitos: propuesta con todos los requisitos activos (se puede regenerar) y baseline cerrada con solo los aprobados, sellada con hash e inmutable, en `requisitos/baselines/`. Comparación con la versión actual, exportación CSV/JSON y entrada en el registro. V&V muestra la baseline vigente y si un requisito cambió desde ella |
| Decisiones | Un requisito aprobado se puede reabrir (vuelve a «En progreso») con comentario obligatorio; lo hacen la autoridad competente o el administrador |
| Trazabilidad | Las peticiones de verificación se ven como las solicitudes de cambio: estado, quién la atendió, actividad y su resultado, y enlace al hilo, en la ficha de Requisitos y en las fichas del requisito y de la actividad en V&V |
| Filtros | Filtro por nivel (L0, L1, L2) en el árbol y en el diagrama de Requisitos |
| MoV y MOC en V&V | La lista de requisitos muestra el MoV y el MOC de cada plan VV del perfil Requisitos; filtros por MoV y MOC; columna en la exportación de la matriz. «Crear actividad» desde un plan VV rellena tipo, nombre, criterios y MOC, y la deja asignada a ese plan. La ficha de la actividad muestra los planes VV que verifica |
| Niveles de la V | Columna «Requisitos L» (L0, L1, L2) en Parámetros: decide qué nivel de la V corresponde a cada nivel del perfil Requisitos; sin ella se asocian por orden |
| Segmento tierra | Configuración › Segmento tierra en V&V: tipos de equipo con campos configurables (texto, número con unidad, lista, ángulo) y uso (catapulta, booster u otro), equipos con S/N y sus valores, y configuraciones de lanzamiento (catapulta + boosters con orden y retardo de encendido, notas). Cada ejecución elige su configuración de lanzamiento: se copia al cerrar la preparación, sale en el registro de configuración del informe y avisa si cambia. Ejemplo cargable (catapulta neumática, boosters laterales, ventral y axial), CSV de equipos e inclusión en el JSON de configuración. Cada tipo puede apuntar a un sistema L0 de Requisitos |
| Checklists | Plantillas completas plegables (plegar o desplegar todas), checklist de cada ejecución plegable y sus fases plegables (con plegar y desplegar todo); estado de cada punto y subpunto en un desplegable (teclas 1-4); añadir pasos y subtareas durante la ejecución, solo para esa ejecución o, marcando la casilla, también en la checklist del entorno; añadir subtareas en la plantilla |
| Requisitos | Tarjeta «Verificación»: actividades asignadas, última ejecución, tendencia y estado VV sugerido por V&V (lo confirma el validador). Aviso de impacto al guardar un cambio que afecta a la verificación. Nuevo estado VV «Fallido» |
| Cabecera | Requisitos y V&V con el mismo grupo a la derecha (mensajes, Tutorial, Buscar y Cambiar perfil, mismo formato) en una sola línea; los chips de estado se acortan con el texto completo al pasar el ratón. Requisitos estrena buscador (Ctrl K: requisitos por id, alias, título o texto, y sistemas) y tutorial guiado con tres itinerarios (Primeros pasos, Decisiones y baselines, Proyecto conectado) |
| Tutorial | Itinerarios nuevos «Proyecto conectado» (vínculo, MoV y MOC, mensajes, usuarios y roles) y «Segmento tierra»; «Ejecutar y firmar» explica el plegado, el desplegable de estado y los pasos añadidos. En V&V el sobre de mensajes va pegado a la izquierda de «Tutorial», con su mismo tamaño |
| Demo | `herramientas/empaquetar-demo.py` empaqueta los dos perfiles y la página de usuarios como demo web (sin `vendor/` salvo `--con-vendor`) |

## 1.4 · 25 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Perfiles | Pantalla inicial para elegir el perfil **Requisitos** o **V&V**, con opción de recordarlo en el equipo y «Cambiar perfil» en la cabecera de los dos |
| Escritorio | Un solo instalador de Vértice con los dos perfiles: incluye los comandos del almacén de requisitos (bloqueo, publicación, identidad de Windows). Se retira el instalador separado de Vértice Requisitos |
| Estructura | La interfaz de requisitos pasa a `app/requisitos/`; el workflow Escritorio compila también el programa `prueba-concurrencia` |

## Vértice Requisitos 0.10 · 25 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Redacción | Vuelven los campos EARS en inglés (While, When, Where, If … then, The, shall, acción y restricción) con vista previa y patrón, y el modo texto libre con conversión a EARS |
| Criterios | La restricción genera el criterio de Vértice (objetivo, aceptable, límite) con tolerancias automáticas configurables |
| SWaP | Márgenes Size/Weight/Power con casilla por dimensión, madurez, previsto, margen y reparto entre hijos |
| Trazabilidad | *Source node* externo (PBS, ADR, norma…) además del requisito padre; la migración del Redactor conserva EARS, criterio, SWaP y nodos externos |
| Árbol | Plegable por sistema y por requisito, con «expandir todo», «plegar todo» y panel ocultable |
| Diagrama | Vuelve el diagrama del Redactor: fila de externos, color por estado/tipo/estado VV, avisos, panel de información y zoom |

## Vértice Requisitos 0.9 · 25 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Persistencia | JSON oficial único en carpeta de red con bloqueo `CREATE_NEW`, caducidad medida con el reloj del servidor, publicación condicionada a la revisión, verificación posterior y copias por revisión y diarias |
| Colaboración | Copia local por usuario, cambios pendientes idempotentes, comparación base/local/red, fusión de campos distintos y conflictos con ambas versiones; trabajo sin conexión |
| Identidad y roles | Cuenta de la sesión de Windows del dominio (sin Entra ID); roles autor, validador, autoridad y administrador; decisiones con usuario, rol, fecha y revisión; separación de funciones; registro encadenado por hash que detecta ediciones externas |
| Requisitos | Título, 13 tipos, nivel L0/L1/L2, sistema, padre, autor y fecha; estados acordados más «Pendiente de validar» para derivados; revisiones con historial |
| VV | Varios planes VV por requisito con fase, método (T/A/I/D/S), MOC 0–9, estrategia y estado VV independiente |
| Navegación | Árbol L0 → L1 → L2 por sistema, diagrama con dependencias y derivaciones (SVG y Mermaid), derivación a varios destinos |
| Migración | Desde la carpeta compartida (Vértice y Redactor) con informe de discrepancias; Simulación → Análisis/MOC 8 sin ambigüedad |
| Prueba técnica | Pestaña y programa `prueba-concurrencia` para comprobar la exclusión entre equipos en la carpeta real, desconexiones, volumen y lista de comprobación del piloto |
| CI | Workflow de pruebas (Node y Rust en Linux y Windows) y workflow de compilación de la app de escritorio |

## 1.3 · 23 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Redactor de requisitos | Nuevo `herramientas/redactor-requisitos.html`: EARS en inglés, criterios, márgenes SWaP, source_node, diagrama de relaciones, manual y recorrido guiado; exporta el CSV de requisitos de Vértice |
| Criterios de requisitos | Datos › Criterios de aceptación de requisitos: importación y exportación por CSV (`requisito; criterio; unidad; sentido; objetivo; aceptable; limite; fuente`) con validación y diferencias |
| Criterios de requisitos | Se ven en la ficha del requisito y se copian a las actividades al crearlas, a las «por definir» vacías al importarlos, y con «Traer de los requisitos» en el editor de actividades |
| Pruebas | El arnés de pruebas encuentra la app en `app/`; pruebas de contrato con ficheros generados por el Redactor |

## 1.2.1 · 23 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Escritorio | Si se elige la carpeta a otro nivel (por ejemplo la carpeta `vertice` de dentro), se usa automáticamente la que contiene los datos |
| Escritorio | Los errores de lectura de la carpeta (permisos de macOS, OneDrive) se muestran en la cabecera con la solución, en lugar de ver la carpeta vacía |
| Escritorio | Botón Diagnóstico en el estado: ruta de datos, contenido de la carpeta y lectura de prueba, para copiar y enviar |

## 1.2 · 22 de noviembre de 2026

| Tema | Cambio |
| --- | --- |
| Escritorio | App para Windows y macOS con Tauri 2 (`escritorio/`), compilada en GitHub Actions sin firmar |
| Datos compartidos | Carpeta de SharePoint sincronizada con OneDrive: un JSON por elemento, versión por documento, lectura de cambios cada 3 s, conflictos sin pérdida de datos y detección de copias en conflicto de OneDrive |
| Exportaciones | En escritorio, diálogo Guardar como del sistema |

## 1.1 · 19 de noviembre de 2026

Mejoras tras las pruebas de usuario.

| Tema | Cambio |
| --- | --- |
| Eliminar | Un único diálogo de confirmación con Cancelar y Esc en todas las eliminaciones; el proyecto exige escribir su nombre |
| Descargas | Documentación y plantillas descargables en la copia local, sin depender de la plataforma |
| Claves | Rol fijo Gestor de claves (esquema 8); revocan el propio firmante, el Chief Engineer o el Gestor de claves |
| Parámetros | Nueva pestaña Configuración › Parámetros: niveles, criticidades, subsistemas y entornos con renombrado de referencias, bloqueo de lo que está en uso y aviso de impacto; configuración completa en JSON; CSV de subsistemas, roles y aeronaves |
| Checklists | Importación y exportación por CSV con diferencias y copia de seguridad previa |
| Guardado | IndexedDB como almacén local, carpeta vinculada con guardado continuo y copia diaria (Chrome y Edge), y guardado o carga manual en JSON |

## 1.0 · 15 de noviembre de 2026

Primera versión completa, construida por fases.

| Fase | Contenido |
| --- | --- |
| Base | Modelo en V configurable, requisitos y actividades, propagación por criticidad, mapa de salud, checklist de validación por fases con sublistas, documento final único por ejecución, aeronaves con configuración por número de serie, roles, asistente de proyecto y duplicado |
| A · Base técnica | Base de datos JSON compartida con sincronización en tiempo real, esquema versionado con migraciones, copias de seguridad automáticas, firmas electrónicas con claves personales cifradas, cierre y reapertura firmados, roles firmados, auditoría encadenada, firma cualificada y paquete de verificación |
| B · Escala y actividades | Vista V agrupada, modo foco, filtros, buscador global, listas por tramos, matriz de trazabilidad con exportación, tipos de actividad (ensayo, análisis, inspección, demostración) y cobertura por método; probado con 1.000 requisitos |
| Gestión | Ventana de gestión de proyectos (abrir, duplicar, copia, JSON, archivar, eliminar) y diálogo del estado real de la base de datos |
| C · Exportaciones | PDF con portada, índice y hoja de firmas; Word editable; Excel de resultados completo; ZIP de evidencias con manifiesto SHA-256 |
| Campañas | Campañas de ensayo con asignación automática, resumen y ZIP por campaña |
| D1 · Importación | CSV propio de requisitos con validación, diferencias, «Retirado · revisar» y exportación al mismo formato |
| D2 · No conformidades | Tres niveles que restringen el estado, cuatro disposiciones, flujo con firmas, concesión del Chief Engineer, informe y CSV |
| D3 · Tendencias | Histórico calculado de requisitos y NC, evolución por criterio, filtros por campaña y aeronave |
| Consistencia | Nombre Vértice, navegación en cuatro menús, términos unificados, leyenda, plurales, buscador ampliado y mejoras de móvil |
| Tutorial | Cinco itinerarios guiados sobre un proyecto de práctica que nunca se guarda |
| Paquete | Librerías locales para exportar sin conexión en la copia del paquete |
