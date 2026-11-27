# Historial de cambios

## Modular · seguridad y pruebas en navegador (sin publicar)

| Tema | Cambio |
| --- | --- |
| Política de seguridad (CSP) | Misma política en todas las páginas, en Planificación compilada, en los módulos que crea el generador y en la app de escritorio (Tauri, que antes no tenía ninguna): sin scripts ni conexiones externas, sin `eval`, sin objetos ni marcos. Una sola fuente (`app/motor/politica-seguridad.txt`) y `herramientas/aplicar-csp.py` |
| Sin descargas de internet | V&V ya no intenta bajar las librerías de exportación de un CDN: solo usa las de `app/vendor/` |
| Inyección | Prueba en navegador que escribe cargas de inyección en la ficha del proyecto, usuarios, mensajes, trazas, requisitos, actividades y no conformidades de V&V, nodos y tareas de la PBS y programas de Calificación, y recorre las vistas: ninguna se interpreta como HTML (comprobado también que la prueba detecta un campo sin escapar) |
| Pruebas en navegador en CI | `tests/e2e` (Playwright): pantalla inicial y los cuatro módulos (cabecera común, proyecto activo, buscador, móvil, modo oscuro), roles y solo lectura, trazas (ver, abrir el otro extremo, añadir, retirar, sugerencia de evidencia), paquete con los cuatro módulos e inyección. Jobs nuevos `e2e` y `seguridad` |
| Copiloto con IA local | El copiloto de Calificación solo usa un modelo que se ejecuta en el propio equipo (Ollama, LM Studio, llama.cpp, vLLM; Qwen 3 o Gemma 3), con «Detectar modelos» y sin claves. Fuera el proveedor externo; la configuración antigua guardada (que podía llevar una clave) se borra. Prueba en navegador con un servidor local simulado |
| V&V: menos nombres globales | V&V publica en `window` solo los 255 nombres que usan sus manejadores en línea (antes, sus 779 exportaciones). La lista se genera con `herramientas/globales-vv.py` (también cuando el código del manejador se pasa como texto) y una prueba en navegador recorre sus vistas y fichas comprobando que ningún manejador se queda sin su función |
| Planificación: una sola PBS | Dentro de Vértice ya no hay gestor de dashboards locales («solo en este equipo»): solo la PBS del proyecto. El proyecto de la cabecera abre su estado y conflictos |
| Integración continua | El job de Planificación vuelve a pasar (generaba su fichero grande antes de compilar la app) |

## Modular · Planificación sin parte económica (sin publicar)

| Tema | Cambio |
| --- | --- |
| Fuera lo económico | Línea base, presupuesto y coste real de nodos y tareas, valor ganado, CPI/SPI/EAC, análisis económico, techo de gasto y marca I+D+I; en Subcontratación, presupuesto de referencia, importes de ofertas e importe adjudicado (adjudicar es elegir proveedor); en Contrataciones, los honorarios del headhunter |
| Avance | Entre niveles, cada hijo pesa según su `Weight` (vacío = 1); antes pesaba su presupuesto, así que los porcentajes de los proyectos con presupuesto pueden cambiar. Campo «Peso» en la ficha del nodo |
| Datos | `Budget`, `Spent` y `RDI` se conservan tal cual en el fichero, sin validarlos ni usarlos (nada se pierde) |
| Documentación y pruebas | Manual (F1), diseño, estructuras de datos y validación al día; pruebas adaptadas y una nueva de ponderación y conservación |

## Modular · trazas entre módulos, etapa 2 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Calificación ↔ V&V | Un requisito normativo se enlaza con las actividades de V&V que aportan su evidencia. Si una actividad enlazada cumple (OK, con desviación o con concesión), Calificación sugiere pasarlo a «Evidencia emitida»; no cambia solo: lo confirma el Responsable de Calificación, y la evidencia se rellena con la actividad y su última ejecución |
| PBS ↔ V&V | Un nodo de la PBS se enlaza con las actividades de V&V que lo verifican |
| Calificación ↔ PBS | Los elementos del árbol de producto de Calificación se enlazan con nodos de la PBS (los árboles siguen separados). «Añadir desde la PBS…» copia un nodo de la PBS con sus hijos bajo el elemento elegido, cada uno enlazado con su nodo. Pestaña «Trazas» en cada elemento |
| V&V | Panel de trazas al final de la ficha de la actividad (elementos de la PBS y requisitos normativos) y apertura directa con `?ir=vv:<actividad>`. Sus actividades se pueden enlazar desde los demás módulos (con su estado, del resumen de V&V) |
| Avisos de impacto | Al crear una traza se guarda la versión del otro objeto (la revisión del requisito). Si cambia, la traza queda «por revisar» en el panel, y en Calificación su fila lo indica; «Marcar revisada» la retira y la vuelve a crear con la versión actual, con motivo |
| Panel común | Filtros por tipo de objeto (`'calificacion:requisito'`, `'calificacion:elemento'`), versiones, revisión y un punto de extensión para las sugerencias de cada módulo. Las tareas de la PBS ya no cuentan como elementos |
| Demostración | Trazas de ejemplo con actividades de V&V (una con sugerencia de evidencia) y entre un elemento de Calificación y su nodo de la PBS |
| Pruebas | 104 del motor y los módulos (objetos trazables con tipo y versión, impacto y revisión), más las 99 de Planificación |

## Modular · trazas entre módulos, etapa 1 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Trazas | Nodo de la PBS ↔ requisito (el requisito aplica a ese elemento) y requisito normativo de Calificación ↔ requisito (el requisito cubre la norma). Se crean desde cualquiera de los dos módulos y se ven en los dos, con quién y cuándo; la retirada pide motivo y queda registrada. Las crean el Técnico y el Responsable del módulo donde se crea la traza |
| Panel común | `motor/interfaz/trazas.js`: tarjeta «Trazas» en la ficha del requisito, en la ficha del nodo de la PBS y en cada requisito normativo de la base, con «Añadir traza…» (buscador común) y «Retirar» |
| Objetos trazables | Gancho `objetosTrazables(io, P)` de cada módulo: requisitos vigentes, nodos de la PBS (con su avance y estado) y requisitos normativos de la base (por norma y requisito) |
| Enlaces directos | `?ir=<referencia>` abre el otro módulo en ese objeto (`MOD.urlRef`, `MOD.refPedida`): Requisitos, Planificación y Calificación |
| Resúmenes públicos | `pbs/resumen.json` (avance calculado, estado, responsable y fechas de cada nodo) y `calificacion/resumen.json` (cifras de cada programa y cada requisito normativo de la base). Los escribe quien puede editar, solo si cambian |
| Demostración | La PBS y el programa de calificación de ejemplo se preparan solos y traen trazas con requisitos de la demo |
| Pruebas | 103 del motor y los módulos (nueva: trazas, objetos trazables, enlaces directos, resúmenes y paquete), más las 99 de Planificación |

## Modular · fase 6 (sin publicar)

| Tema | Cambio |
| --- | --- |
| V&V como módulos ES | Los 44 scripts clásicos de V&V son módulos ES: cada uno exporta lo que declara e importa lo que usa de los demás. El módulo central `js/vv.js` los reexporta en el orden de siempre y es la entrada de la página, así que se evalúan en el mismo orden que antes. Lo que un módulo cambiaba de otro (el estado `S`, `C`, `DB`, `DIRTY` y las funciones que se amplían, como `renderAll`) se cambia con `set_<nombre>`. Los manejadores en línea (`onclick="…"`) y las pruebas siguen usando los nombres globales: `js/global.js` los publica en `window` como accesos vivos |
| V&V importa el motor | Fuera el puente `window.VINCULO`/`window.MOTOR` y el evento «vinculo-listo»: `js/enlace-motor.js` importa del motor y de la API pública de Requisitos lo que usa V&V, y es el primer módulo que se evalúa. El enlace con el motor arranca al final del arranque de V&V, como antes |
| Escritorio | Se retiran tres órdenes nativas que ya no usaba nadie (`scan_dir`, `read_text`, `path_exists`) |
| Comportamiento | Sin cambios: mismos datos, misma interfaz y mismas firmas |
| Pruebas | Las de lógica de V&V cargan los módulos; una prueba nueva los carga como módulos ES de verdad en Node (enlazan, se evalúan y comparten el estado). 99 en total, más las 99 de Planificación |

## Modular · fase 5 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Planificación | La PBS (`zamuelillo/PBS`) es el módulo 3: fuentes y pruebas en `planificacion/`, página compilada en `app/modulos/planificacion/`. Datos en `<proyecto>/pbs/pbs.json` del proyecto activo, que se crea solo; usuario y roles del registro (editan el Técnico y el Responsable; el responsable de un producto, que es un dato del nodo, edita el suyo). Cabecera común con buscador de nodos, tutorial y buzón. API pública: la PBS y sus nodos |
| Calificación | qualify (`zamuelillo/qualify`) es el módulo 4, en `app/modulos/calificacion/`. Datos en `<proyecto>/calificacion/` (catálogo, configuración, reglas y programas) por el io del motor, con bloqueo de edición y detección de conflictos; editan el Técnico y el Responsable y el resto lo ve en solo lectura. Cabecera común con buscador de programas, elementos y requisitos normativos, tutorial y buzón. API pública: programas y catálogo |
| Misma interfaz que Vértice | Calificación pasa a la paleta, la tipografía (IBM Plex) y los componentes de Requisitos y V&V, en claro y oscuro: pestañas bajo la cabecera en lugar de la barra lateral, programa activo a la derecha de las pestañas, botones, campos, tarjetas, chips y avisos de Vértice y sin emojis. La cabecera de Calificación y de Planificación muestra, como Requisitos y V&V, el proyecto (de la ficha), el estado de la carpeta, el usuario con sus roles y «Proyecto…». En Planificación, las pestañas y los botones se ven como en Vértice (sin mayúsculas forzadas ni emojis) |
| Paquete `.vertice` | Lleva la PBS y los programas de calificación (sin bloqueos) y los comprueba |
| Pruebas | 98 del motor y los módulos, más las 99 de Planificación (job propio en la integración continua) |

## Modular · fase 1 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Estructura | Motor común en `app/motor/` (antes `app/comun/`, más `io.js` y las utilidades de `modelo.js` en `util.js`) y módulos en `app/modulos/requisitos/` y `app/modulos/vv/`. Almacén en Rust en `motor/almacen/`. `app/index.html` redirige a la pantalla inicial |
| Contrato de módulo | `modulo.json` en cada módulo (nombre, icono, entrada, datos, roles, quién los gestiona, mensajes, trazas, resumen y paquete); una prueba comprueba que coinciden con el código |
| Pruebas | `tests/motor/`, `tests/requisitos/` y `tests/vv/` (72 pruebas) |
| Integración continua | El workflow Escritorio ya no compila en cada push: solo a mano o con una etiqueta `v*` |
| Comportamiento | Sin cambios: misma carpeta de proyecto, mismos datos y mismo paquete `.vertice` |

## Modular · el proyecto gobierna (sin publicar)

| Tema | Cambio |
| --- | --- |
| Usuarios y roles en la pantalla inicial | Dentro del bloque del proyecto: lista, alta y edición de personas con roles de cualquier módulo (el componente del motor, también en su página completa con historial) |
| Propagación | El registro del proyecto gobierna los roles de todos los módulos desde que se crea (catálogo del manifiesto, nada que adoptar). V&V toma siempre las personas de cada rol del registro y se actualiza solo; los proyectos anteriores sin personas propias en V&V pasan a gobernarse también desde el registro. La adopción solo se ofrece si hay personas antiguas que pasar |
| V&V y el proyecto activo | V&V trabaja siempre sobre el proyecto activo y prepara y vincula su parte sola; fuera su gestión de proyectos y de datos propia |
| Interfaz | No se vacían los campos ni se pierde el desplazamiento al llegar cambios de la carpeta |
| Roles estándar | Superusuario y, en cada módulo, Administrador, Responsable, Técnico y Revisor (manifiestos versión 3: el módulo solo dice con qué id guarda cada uno). Requisitos conserva sus ids internos (autor, validador, autoridad, admin) con los nombres estándar. V&V separa los roles (permisos: `u.vvr`) de las funciones de ensayo (firmas: `u.vv`, sin cambios en sus datos ni en sus firmas). Los registros anteriores deducen los roles de V&V de sus funciones hasta que un superusuario los normaliza («Normalizar roles», queda en el historial) |
| Ficha del proyecto | Código y nombre en `<proyecto>/proyecto.json`, propiedad del motor (revisión, bloqueo e historial); los cambia un superusuario desde la pantalla inicial y los leen todos los módulos. Requisitos y V&V dejan de tener su propio campo de nombre; V&V lo refleja en sus datos para informes y exportaciones. Los proyectos anteriores la heredan del registro o de Requisitos |

## Modular · fase 4 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Módulos declarativos | `app/motor/modulos.js` lee los manifiestos (versión 2) del índice generado `app/modulos/indice.js`. El motor ya no importa Requisitos: lo que solo sabe hacer un módulo va en sus ganchos (`js/motor.js`) y lo que comparte, en su API pública (`js/publico.js`) |
| Registro de usuarios | Roles, gestores, altas, personas sin acceso, adopción de roles y demostración desde los manifiestos. Mismo formato de `usuarios.json`: los registros de Vértice 1.6 se verifican íntegros y se siguen modificando (prueba con un registro real de 1.6) |
| Mensajes y enlaces | `vinculo.js` se divide en `motor/mensajes.js` (tipos de mensaje de los manifiestos; notas a un módulo o a todos), `motor/enlaces.js` (trazas `de → a` con los prefijos de los manifiestos), `modulos/requisitos/js/publico.js` y `modulos/vv/js/publico.js` |
| Pantalla inicial, usuarios y buzón | Tarjetas, teclas, roles por módulo, columnas y casillas de roles, ayuda y destinatarios de los mensajes, desde los manifiestos. «Entrar siempre con este perfil» guarda la página del módulo |
| Paquete `.vertice` | Exclusiones, documentos con revisión, comprobación y resumen de cada módulo desde sus manifiestos y ganchos; exportan el superusuario y los gestores de los módulos que lo declaran |
| Generador | `herramientas/nuevo-modulo.py` crea un módulo que funciona sin tocar el motor; `herramientas/indice-modulos.py` regenera el índice. Prueba de aceptación: se genera un módulo en una copia y el motor no cambia |
| Pruebas | 91: contrato de los manifiestos, índice al día, reglas de dependencias, compatibilidad con 1.6 y módulo nuevo |

## Modular · fase 3 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Cabecera común | `app/motor/interfaz/cabecera.js`: «Vértice · módulo · zona del módulo · ✉ · Tutorial · Buscar · Cambiar perfil», con los mismos ids en todos los módulos (`#vx-tut`, `#vx-buscar`, `#vx-perfil`). En pantallas anchas cabe en una línea: encogen el proyecto, el usuario y los chips, nunca las acciones. «Usuarios y roles» usa la misma estructura |
| Buscador común | `buscador.js`: ventana, teclado (↑ ↓ Intro Esc), Ctrl K y «/», y accesos «Ir a» (pantalla inicial, el otro módulo, usuarios y roles). Cada módulo aporta `buscar(q)` con sus datos |
| Tutorial común | `tutorial.js`: lista de itinerarios con progreso, anillo, tarjeta plegable, pasos que se completan (`ok`) y modo práctica. Requisitos aporta sus visitas guiadas; V&V sus itinerarios y el modo práctica sobre el proyecto de ejemplo |
| Estilos | `interfaz.css` con las variables comunes; fuera los estilos duplicados de buscador, tutorial y cabecera de los dos módulos |
| Corrección | En Requisitos el selector de usuario de la cabecera ya no se corta |

## Modular · fase 2 (sin publicar)

| Tema | Cambio |
| --- | --- |
| Almacén único | `app/motor/almacen/`: `io.js` (escritorio y carpeta simulada), `documento.js` (bloqueo y Sincronizador genérico; el de Requisitos es una subclase; el registro de usuarios usa `conBloqueo`) y `coleccion.js` (un sobre por elemento, el formato de la FolderDB de 1.6) |
| V&V en la carpeta del proyecto | V&V usa la colección del motor en el escritorio y en el navegador: sus datos van siempre en `<proyecto>/vv/vertice/…`. En el escritorio los datos de 1.6 se leen tal cual. Sin proyecto activo, en el navegador sigue en local |
| Migración automática | Si la carpeta no tiene datos de V&V, al abrir se copian desde `vv/proyecto.json` (1.6) o, en el navegador, desde los proyectos guardados en él; el navegador queda como copia |
| Paquete `.vertice` | Lleva los datos reales de V&V (`vv/vertice/…`) sin los conflictos; la instantánea `vv/proyecto.json` ya no se escribe y solo se exporta si no hay datos reales. Al reemplazar un proyecto también se sustituyen los datos de V&V (la copia de seguridad los guarda) |
| Corrección | En la carpeta compartida el vínculo con Requisitos no se guardaba (no estaba entre los datos del proyecto): en el escritorio de 1.6, V&V aparecía sin vincular tras reiniciar. Ahora se guarda, y un proyecto importado en otra carpeta se vuelve a vincular con ella |
| Artefacto | Se quita el modo de base de datos del artefacto de claude.ai (`claude.use('db')`); se conservan descargas y adjuntos |
| Pruebas | 85 pruebas: almacén (colección con dos equipos, bloqueo) y paquete `.vertice` |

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
