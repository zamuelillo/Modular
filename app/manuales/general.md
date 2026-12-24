# Vértice 2.0 · Manual de usuario

Versión 2.0 · actualizado el 24 de diciembre de 2026 (versión 2.0.60) · [versión editable en Claude Docs](https://claude.ai/artifact/TwqVhK9kYKwW3KK7N632GG)

## 1. Introducción

Vértice 2.0 es una plataforma de ingeniería para prototipos de sistemas aéreos no tripulados. Se compone de un **motor común** y **siete módulos** que trabajan sobre la misma carpeta de proyecto.

| Tecla | Módulo | Para qué sirve |
| --- | --- | --- |
| R | **Requisitos** | Redactar requisitos (EARS), fijar criterios y márgenes SWaP, revisarlos y aprobarlos por rol, y congelarlos en baselines |
| V | **V&V** | Planificar y registrar la verificación y validación: actividades, ejecuciones, firmas, no conformidades y campañas |
| P | **Planificación** | Gestionar el árbol de producto (PBS) con tareas e hitos, avance técnico, Gantt, recursos, contrataciones y subcontratación |
| C | **Calificación** | Construir la base de calificación: normas aplicables a cada elemento, métodos de cumplimiento, matriz y baselines, con un copiloto de IA local |
| O | **Roadmap** | La estrategia de la cartera: familias de producto, nodos tecnológicos compartidos, decisiones con punto de no retorno, capacidades e IOC |
| S | **Costes** | Tasas, presupuesto por actividad ligado a la EDT de Planificación, costes reales, subcontratos comprometidos y cuadro de control (solo su Administrador y su Responsable) |
| U | **Cuadro de mando** | Para Dirección: indicadores y alertas de todos los módulos del proyecto en una página, con enlace a cada objeto; solo lectura e imprimible |

Roadmap está adaptado de SinerMap y no lleva costes (sección 9 bis); Costes es el único módulo sin solo lectura (sección 9 ter).

El motor aporta lo que comparten todos:

- **El proyecto gobierna.** La ficha del proyecto, los usuarios y sus roles en todos los módulos se gestionan en un solo sitio: la pantalla inicial.
- **La misma cabecera** en todos los módulos: buzón de mensajes, tutorial, buscador (Ctrl K) y vuelta a la pantalla inicial.
- **Las trazas** entre objetos de módulos distintos: requisito ↔ nodo de la PBS ↔ requisito normativo ↔ actividad de V&V, y también con el Roadmap y los paquetes de Costes, con enlaces directos y avisos cuando algo enlazado cambia.
- **El paquete `.vertice`**, que exporta e importa el proyecto entero.

**A quién va dirigido.** A todas las personas que trabajan en un proyecto: ingenieros de sistemas y de diseño, responsables de V&V y de calidad, jefes de proyecto, técnicos de ensayo y administradores del proyecto. Cada uno ve y puede hacer lo que le permiten sus roles (sección 13).

**Cómo leer este manual.** Las secciones 2 a 5 explican lo común y conviene leerlas primero. Las secciones 6 a 9 quater explican cada módulo y se pueden leer por separado. La sección 10 explica cómo se relacionan los módulos entre sí. El resto es referencia: trabajo en equipo, paquete `.vertice`, roles, atajos, problemas frecuentes y glosario.

Cada módulo tiene además un **Tutorial** en su cabecera, que recorre la pantalla paso a paso sobre el proyecto de ejemplo.

## 2. Conceptos básicos

Todo en Vértice gira alrededor de un **proyecto**, que es una carpeta compartida. Quien entra lo hace con su cuenta, y sus **roles** en cada módulo deciden qué puede hacer.

### Proyecto y carpeta del proyecto

Un proyecto es una carpeta, normalmente en una biblioteca de SharePoint sincronizada con OneDrive en cada equipo. Todos los módulos guardan ahí sus datos, cada uno en su subcarpeta:

| Subcarpeta | Qué contiene |
| --- | --- |
| `proyecto.json` | Ficha del proyecto: código y nombre |
| `usuarios/` | Registro de usuarios y sus roles en todos los módulos |
| `requisitos/` | Los requisitos (un documento con historial y baselines) |
| `vv/` | Actividades, ejecuciones, firmas, no conformidades… (un fichero por elemento) |
| `pbs/` | La PBS del proyecto (Planificación) |
| `calificacion/` | Programas, catálogo de normas, reglas y configuración de Calificación |
| `roadmap/` | El escenario de Roadmap y sus decisiones de iteración |
| `costes/` | Tasas, presupuesto y costes reales (se puede cifrar) y el resumen para Dirección |
| `cuadro/` | Los umbrales del Cuadro de mando |
| `mensajes/`, `enlaces/` | El buzón entre módulos y las trazas entre objetos |

No edites estos ficheros a mano: Vértice controla quién escribe, las versiones y los conflictos (sección 11). Para mover un proyecto entero se usa el paquete `.vertice` (sección 12).

El **proyecto activo** es el que se eligió en la pantalla inicial. Todos los módulos trabajan siempre sobre él; para cambiar de proyecto se vuelve a la pantalla inicial.

### Usuarios, roles y superusuario

Cada persona se identifica con su cuenta de Windows (`DOMINIO\usuario`). El registro de usuarios del proyecto dice qué roles tiene en cada módulo.

- **Superusuario**: administra todos los módulos y la ficha del proyecto. Quien crea el proyecto lo es.
- **Cuatro roles por módulo**, iguales en todos: Administrador, Responsable, Técnico y Revisor.
- **Sin rol** en un módulo, no se ve, salvo que el administrador conceda «solo lectura» (se consulta y se comenta en el buzón).
- **Funciones de ensayo** (solo V&V): Chief Engineer, Responsable del ensayo, Piloto, Calidad… No dan permisos; dicen quién firma cada paso de una ejecución y pueden ser personas sin acceso a Vértice.

La tabla completa de permisos está en la sección 13.

### Escritorio y navegador

|  | App de escritorio | Navegador (demostración) |
| --- | --- | --- |
| Dónde están los datos | En la carpeta del proyecto, en red | En una carpeta simulada dentro del navegador |
| Quién eres | Tu cuenta de Windows | Un usuario de demostración elegido en la lista |
| Para qué | Trabajo real en equipo | Conocer la aplicación y formar a usuarios |

En el navegador se crea solo el **proyecto de ejemplo** (UAV-X1 · Prototipo de inspección), con datos en todos los módulos y trazas entre ellos. Es el que usan los tutoriales.

### Sincronización

Cada equipo trabaja sobre su copia y Vértice publica los cambios en la carpeta. Los demás los ven en unos segundos, más lo que tarde OneDrive en sincronizar (normalmente menos de un minuto). Sin conexión se puede seguir trabajando: al volver, se publican los cambios y Vértice avisa de los conflictos que haya.

Cada módulo muestra en su cabecera el estado: sincronizado, guardando, con cambios sin publicar, sin conexión o con conflictos, con la revisión de la carpeta y cuántos cambios y conflictos quedan. Todos los módulos usan los mismos textos. En V&V, si la carpeta no responde al guardar, el cambio queda pendiente («Sin conexión · N pendientes») y se guarda solo cuando vuelve. Calificación carga sola lo que guardan otros; si estás escribiendo en un campo o tienes un diálogo abierto, espera a que termines y lo indica en la cabecera. Al pulsarlo se abre el detalle.

Los módulos leen lo de los demás (trazas, mensajes y resúmenes) cada pocos segundos. Cada lectura falla por separado: si un fichero está a medio sincronizar, el resto sigue llegando y se reintenta, esperando un poco más tras cada error. Si algo no se sincroniza, **Diagnóstico de sincronización** (en la pantalla inicial) muestra de cuándo es lo publicado por cada módulo, las peticiones sin atender con su antigüedad, los conflictos de datos de los últimos 30 días por módulo y las copias en conflicto que haya creado OneDrive, con un texto para enviar a soporte.

Algunos módulos calculan parte de lo que enseñan con lo que publica otro: Requisitos, el estado de verificación con lo de V&V, y Costes, su presupuesto por paquete con la EDT de Planificación. Ese cálculo se rehace cuando abre el módulo alguien con rol en él. Mientras tanto, la pantalla inicial y Conexiones avisan («Requisitos aún no ha recogido los últimos datos de V&V…»), porque lo que muestran de ese módulo puede no estar al día. El aviso no nombra módulos a los que el usuario no tiene acceso.

## 3. Instalación y primer uso

Para empezar hacen falta tres cosas: una biblioteca compartida, la app instalada en cada equipo y un proyecto creado por quien vaya a ser su superusuario.

### Preparar la carpeta compartida (una vez por equipo de trabajo)

1. En el sitio de SharePoint del equipo, crea una biblioteca de documentos (por ejemplo `Vertice-datos`).
2. Da permiso de **edición** a los usuarios de Vértice.
3. Cada usuario abre la biblioteca en el navegador y pulsa **Sincronizar** (o «Agregar acceso directo a Mis archivos»). Aparece como una carpeta en el Explorador o en el Finder.
4. Recomendado: clic derecho en la carpeta › **Mantener siempre en este dispositivo**, para que OneDrive no deje los ficheros solo en la nube.

### Instalar la app

Los instaladores de esta versión no están firmados, así que el sistema avisa la primera vez.

- **Windows:** abre el `.exe` (se instala solo para tu usuario, sin permisos de administrador) o el `.msi`. Si SmartScreen avisa, pulsa **Más información › Ejecutar de todas formas**.
- **macOS:** abre el `.dmg` y arrastra Vértice a Aplicaciones. La primera vez, macOS lo bloqueará: ve a **Ajustes del Sistema › Privacidad y seguridad › Abrir igualmente**. Si dice que la app «está dañada», ejecuta en Terminal: `xattr -dr com.apple.quarantine "/Applications/Vértice.app"`.

### Primer arranque

1. Abre Vértice. Aparece la **pantalla inicial**.
2. En «Proyecto», pulsa **Nuevo proyecto…**. Elige la carpeta del proyecto dentro de la biblioteca sincronizada e indica el código y el nombre. Vértice crea la parte de cada módulo y el registro de usuarios, contigo como superusuario.
3. Si te han enviado un proyecto completo, pulsa **Importar…** (bloque «Copia completa») y elige el fichero `.vertice`.
4. Abre **Ajustes › Usuarios y roles** y da de alta a los demás con su cuenta `DOMINIO\usuario` y sus roles en cada módulo.
5. Elige un módulo con su botón o con su tecla (la letra que lleva al lado).

Los demás usuarios abren Vértice, pulsan **Abrir proyecto…** y eligen la misma carpeta. Desde entonces aparece en «Recientes».

### Probar sin instalar nada

La versión de navegador (demostración) abre directamente el proyecto de ejemplo. En la cabecera de cada módulo se puede cambiar de usuario de demostración para ver la aplicación con otros roles. Es la forma recomendada de formar a los usuarios antes de usar un proyecto real.

## 4. El motor: pantalla inicial y usuarios

La pantalla inicial es la puerta de Vértice: en ella se elige el proyecto, se entra en un módulo y se gestionan los usuarios. Se vuelve a ella desde cualquier módulo con **Cambiar perfil**.

### Bloque «Proyecto»

Arriba aparece el proyecto activo (código, nombre y carpeta). Debajo, sus acciones en tres bloques: **Abrir** (abrir, recientes y nuevo), **Copia completa (.vertice)** (importar y exportar el proyecto entero) y **Este proyecto** (Conexiones y diagnóstico, solo con un proyecto abierto). En una ventana estrecha los bloques se apilan.

| Bloque | Botón | Qué hace | Quién puede |
| --- | --- | --- | --- |
| Abrir | **Abrir proyecto…** | Elige otra carpeta de proyecto. Si la carpeta no tiene proyecto, ofrece crearlo o importarlo | Cualquiera con acceso a la carpeta |
| Abrir | **Recientes ▾** | Despliega los últimos 10 proyectos abiertos en este equipo: nombre y código, debajo el final de la ruta (la completa al pasar el ratón) y ✕ para quitarlo de la lista. Las carpetas que ya no tienen proyecto se ven atenuadas | — |
| Abrir | **Nuevo proyecto…** | Crea un proyecto completo en una carpeta: la parte de cada módulo y el registro de usuarios, con quien lo crea como superusuario | Cualquiera |
| Copia completa | **Importar…** | Trae un fichero `.vertice` (sección 12). Comprueba hashes e integridad antes de escribir nada | Cualquiera, en carpeta vacía; el superusuario, sobre un proyecto existente |
| Copia completa | **Exportar…** | Genera un único fichero `.vertice` con todos los módulos, usuarios, mensajes y trazas | Superusuario y Administrador de Requisitos (el botón explica quién si está desactivado) |
| Este proyecto | **Conexiones** | Impacto de un cambio y elementos sin conectar, a través de las trazas | Cualquiera con el proyecto abierto |
| Este proyecto | **Diagnóstico de sincronización** | De cuándo es lo publicado por cada módulo, peticiones y solicitudes sin atender (con los días que llevan), conflictos de datos de los últimos 30 días y copias en conflicto de OneDrive. **Copiar** deja el texto listo para soporte | Cualquiera con el proyecto abierto |

### Elegir módulo

Debajo aparece un módulo por línea, solo los que puedes ver: icono, tecla, nombre, descripción, tus roles en ese módulo y los mensajes pendientes. Si no tienes acceso a un módulo, no aparece; si llegas a él por un enlace, vuelves aquí con el aviso «No tienes acceso a…».

- Se entra con un clic o pulsando la tecla del módulo: **R** Requisitos, **V** V&V, **P** Planificación, **C** Calificación, **O** Roadmap, **S** Costes, **U** Cuadro de mando. Es la primera letra del nombre que no usa ya un módulo anterior, y es la misma para todos los usuarios.
- Con **Entrar siempre con este perfil en este equipo** activado, Vértice abre directamente ese módulo la próxima vez. Para volver a elegir, usa **Cambiar perfil** en la cabecera.

### Ajustes del proyecto

Bajo el proyecto hay una fila **Ajustes** con un botón pequeño por cada ajuste común a todos los módulos, con su número de elementos: **👥 Usuarios y roles** y **🏢 Proveedores y socios**. Cada botón abre su panel a la derecha; se cierra con ✕ o Escape.

**Proveedores y socios** es la lista del proyecto: nombre, tipo (Proveedor o Socio), área y contacto. La usan Planificación (Subcontratación) y Requisitos (propietario externo). La editan el superusuario y los administradores de cualquier módulo; el resto la ve en solo lectura. Se exporta e importa en CSV (`Nombre;Tipo;Área;Contacto`; también vale el antiguo `Name;Area;Contact` de Planificación), añadiendo o sustituyendo. Quitar un proveedor no lo borra: deja de ofrecerse, pero lo que lo usaba sigue mostrando quién era.

En Requisitos, cada requisito puede tener un **propietario externo** de esta lista (casilla en su ficha, etiqueta 🏢 en el árbol y filtro Propietario); es solo informativo.

### Usuarios y roles

El panel **Usuarios y roles** muestra la lista de personas del proyecto, con un buscador por nombre o cuenta.

Cada persona ocupa una línea: nombre y cuenta, la insignia de superusuario si lo es y **un indicador por módulo** (su tecla). Relleno: tiene rol; con borde discontinuo: solo lectura; tachado: sin acceso. Al pasar el ratón por un indicador se ven sus roles; «+n» junto a V&V es el número de funciones de ensayo. **Al pulsar la persona** (o con Intro) se despliegan sus roles y funciones por módulo; al volver a pulsar se pliega. El filtro **Acceso a** muestra quién tiene rol, solo lectura o ningún acceso en un módulo. La explicación completa está en **? Cómo funciona**.

- **Añadir persona**: cuenta de Windows (`DOMINIO\usuario`), nombre tal como debe salir en firmas e informes, y sus roles en cada módulo.
- **Editar** (o **Ver**, si no puedes gestionarla): cambia los roles de una persona. Cada módulo es un bloque plegable con su resumen en la cabecera; vienen abiertos los que tienen roles o funciones. Cada administrador solo asigna los roles de su módulo; el superusuario, todos.
- **Funciones de V&V**: las funciones de ensayo de cada persona (Chief Engineer, Piloto, Calidad…). Pueden darse a personas sin acceso a Vértice, que aparecen solo para firmar.
- **Qué hace cada rol**: la ayuda de los cuatro roles estándar en cada módulo.
- **Historial de cambios**: quién dio de alta, cambió o retiró cada rol y cuándo. Cada cambio va encadenado por hash al anterior y la cadena se comprueba cada vez que un módulo lee el registro.

* **Solo lectura (sin rol)**: casilla por módulo. Sin rol ni esta casilla, la persona no ve el módulo. La concede el administrador de ese módulo.
* **Exportar CSV** y **Cargar CSV…**: la lista de personas con sus roles en un fichero con las columnas `cuenta;nombre;superusuario;requisitos;vv;planificacion;calificacion;roadmap;costes;cuadro;funciones_vv` (Costes no admite `lectura`). En cada módulo, los roles (Administrador, Responsable, Técnico, Revisor) y/o `lectura`, separados por `|`; vacío es sin acceso. **Revisar** muestra qué hará cada línea (alta, cambio, sin cambios o error) y **Aplicar** solo se activa sin errores. El modo **Sustituir**, solo para el superusuario, da de baja a quien no está en el fichero.

Los cambios de usuarios y roles se guardan en el registro del proyecto y los aplican todos los módulos sin más pasos.

Casos especiales:

- **Proyecto sin registro de usuarios** (proyectos antiguos): aparece «Este proyecto todavía no tiene registro de usuarios» y el botón **Crear el registro de usuarios**.
- **Funciones de V&V**: si un proyecto de V&V antiguo ya tenía personas en sus funciones de ensayo, se pueden incorporar al registro común con un clic.
- **Normalizar roles**: convierte roles antiguos de cada módulo a los cuatro roles estándar.
- **Registro editado fuera de Vértice**: si alguien cambia `usuarios/usuarios.json` a mano (por ejemplo, para darse un rol), Vértice no aplica lo editado: valen los últimos permisos que quedaron registrados en la cadena, y quien no tiene alta registrada queda sin acceso. La pantalla inicial y este panel lo avisan; el siguiente cambio guardado desde aquí deja el fichero como lo registrado.
- **Cadena rota**: si lo manipulado es el propio historial, los cambios desde la entrada rota no cuentan y no se pueden hacer cambios hasta que un superusuario pulse **Reparar el registro**. Las entradas apartadas se conservan en el fichero para auditoría, y la reparación queda anotada en el historial. Las personas cuya alta estaba en lo apartado quedan sin acceso: vuelve a darlas de alta si corresponde.

### Ficha del proyecto

El código y el nombre del proyecto los cambia solo el superusuario. Todos los módulos muestran los mismos en su cabecera, en informes y en exportaciones.

### En la demostración

En el navegador, el bloque de usuarios incluye un selector de usuario de demostración. Marta no tiene roles y ve todo en solo lectura, lo que sirve para ver la aplicación con permisos mínimos. **Reiniciar los datos de demostración** vuelve al proyecto de ejemplo original.

#### Proyecto de presentación (ATALAYA-200)

Además del proyecto de ejemplo (UAV-X1), la demostración trae un proyecto completo pensado para presentar Vértice: **ATALAYA-200 · Dron de vigilancia forestal**. En él están trazados entre sí todos los módulos, desde la hoja de ruta hasta el coste real. Incluye un vuelo de autonomía fallido, su no conformidad, el cambio del requisito de batería que deja trazas por revisar y la repetición del vuelo, que se ve como desviación en Costes.

- Pulsa **Proyecto de presentación (ATALAYA-200)**. La primera vez se importa en la carpeta `demo/ATALAYA-200`; las siguientes solo se activa, y lo que hayas cambiado en él se conserva.
- Para volver a UAV-X1, elígelo en **Recientes**.
- **Descargar el .vertice** baja el fichero del proyecto. En la aplicación de escritorio se carga con **Importar…** (bloque «Copia completa») en una carpeta vacía (sección 12).
- En **Conexiones**, «Sin conectar» solo muestra una capacidad futura del Roadmap (detección nocturna), que aún no tiene requisitos: es lo que Vértice avisa a propósito.
- Costes compara con el día de hoy, así que el proyecto se ve como está previsto el día en que se generó (CDR pasado y ensayos en curso). Con el paso de los días, los indicadores de plazo se desplazan.

## 5. Interfaz común de los módulos

Todos los módulos comparten la misma cabecera, el mismo buscador, el mismo buzón y el mismo tutorial. Lo que se aprende en uno sirve en los demás.

### La cabecera

De izquierda a derecha:

1. **Vértice y el nombre del módulo.**
2. **Zona del módulo**: el proyecto activo, el estado de sincronización (al pulsarlo se abre el detalle) y tu usuario con tus roles en ese módulo.
3. **↶ Deshacer** y **↷ Rehacer** (ver abajo).
4. **✉ Buzón** de mensajes entre módulos, con el número de novedades.
5. **Tutorial**.
6. **Buscar** (Ctrl K).
7. **Cambiar perfil**, que vuelve a la pantalla inicial. Si hay cambios sin guardar, avisa antes de salir.

### Deshacer y rehacer

Todos los módulos tienen **↶ Deshacer** y **↷ Rehacer** en la cabecera, también con **Ctrl Z** y **Ctrl Y** (o **Ctrl Mayús Z**; ⌘ en Mac) cuando no se está escribiendo en un campo.

- Se pueden deshacer los **3 últimos cambios guardados** en esta sesión. Al pasar el ratón por el botón se ve cuál se deshará («Deshacer: cambio en …»).
- Deshacer escribe por el camino normal del módulo: queda guardado y lo ven los demás como cualquier otro cambio. Rehacer vuelve a aplicarlo.
- Se deshace **elemento a elemento** (un requisito, una actividad, una partida, una fila de la PBS…). Si **otra persona ha cambiado después ese mismo elemento**, no se deshace nada y se avisa: «No se puede deshacer: esos datos han cambiado después».
- Los actos que quedan registrados (decidir o publicar requisitos, firmar en V&V, baselines de Calificación, cierres o frase de Costes…) **no se deshacen** y vacían la lista de pasos.
- Los pasos solo se guardan en memoria: al salir del módulo o recargar se pierden. Sin permiso de edición los botones salen desactivados.

### Buscador (Ctrl K)

Se abre con **Ctrl K** (⌘K en Mac), con **/** cuando no se está escribiendo en un campo, o con el botón Buscar.

- Busca en los datos del módulo: requisitos por ID, título o texto; actividades y ejecuciones en V&V; nodos y tareas en Planificación; requisitos normativos y elementos en Calificación; familias, nodos, capacidades e hitos en Roadmap; actividades y tasas en Costes.
- Ofrece también accesos comunes («Ir a»): pantalla inicial, Usuarios y roles y los demás módulos, cuando su nombre coincide con lo escrito.
- No distingue mayúsculas ni acentos.
- Teclado: **↑ ↓** para elegir, **Intro** para abrir, **Esc** para cerrar.

### Buzón de mensajes

El buzón reúne los mensajes entre módulos del proyecto. Se abre como un panel lateral con cinco pestañas:

| Pestaña | Qué muestra |
| --- | --- |
| Novedades | Lo que han escrito otros módulos y nadie del tuyo ha atendido aún |
| Pendientes | Mensajes que tu módulo tiene que atender |
| Todos | Todos los hilos del proyecto |
| Enviados | Lo que ha escrito tu módulo |
| Actividad | Las trazas que los demás módulos han creado o cambiado |

Tipos de mensaje:

- **Petición de verificación**: de Requisitos a V&V. La atienden el Responsable o el Técnico de V&V, por ejemplo creando la actividad que la cubre.
- **Solicitud de cambio**: de V&V a Requisitos. La atiende el Técnico de Requisitos.
- **Notas libres**, en cualquier sentido.

Cada hilo tiene su respuesta y comentarios. Cualquier usuario puede comentar, aunque solo tenga lectura. Un mensaje es novedad para todo el módulo que lo recibe hasta que alguien de ese módulo lo marca como leído, responde o comenta. El estado es del módulo, no de cada persona: si un compañero lo atiende, deja de ser novedad para ti.

### Tutorial

El botón **Tutorial** abre la lista de itinerarios del módulo, cada uno con su duración aproximada y tu progreso. Un itinerario resalta cada elemento de la pantalla y explica qué hace. Algunos pasos esperan a que hagas la acción; otros avanzan con **Siguiente**.

Los itinerarios en **modo práctica** (por ejemplo en V&V) trabajan sobre una copia de datos de ejemplo. Lo que hagas ahí no toca el proyecto real y se descarta al salir.

### Aspecto y uso con teclado

- **Claro u oscuro**: Vértice sigue el tema del sistema operativo. Todos los módulos usan la misma paleta y tipografía.
- **Teclado**: todo lo que se pulsa con el ratón se alcanza con **Tab** y se activa con **Intro** o **Espacio**, también tarjetas, filas y nodos de árbol. **Esc** cierra diálogos y fichas.
- **Lectores de pantalla**: todos los campos tienen nombre; los de las tablas toman el encabezado de su columna.
- **Cambios que llegan mientras escribes**: no se pierde el campo en el que estás ni la posición en la página; la pantalla se actualiza al salir del campo.

## 6. Módulo Requisitos

Requisitos es donde se escriben, revisan y aprueban los requisitos del proyecto, con su redacción EARS, sus criterios numéricos, sus márgenes SWaP y sus planes de verificación. Lo aprobado se congela en baselines.

### Pestañas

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
| Importar CSV | Cargar requisitos nuevos (entran como Propuesto, con plantilla) o traer y reimportar requisitos de DOORS (ver el manual de Requisitos) |
| Prueba técnica | Comprobar que la carpeta de red bloquea bien entre equipos |

### El árbol y los filtros

Los requisitos se ordenan por sistema y por nivel: L0 → L1 → L2. Cada sistema y cada requisito con hijos se pliega con su flecha; Vértice recuerda lo plegado en cada equipo. Arriba hay un buscador (ID, título o texto) y filtros por estado, tipo y nivel. **+ Nuevo** crea un requisito (solo con rol de Técnico). Un ✉ junto a un requisito indica que tiene mensajes abiertos o nuevos.

### La ficha del requisito

- **Identidad**: identificador `SISTEMA-NIVEL-NNN`, título, tipo, nivel, sistema, autor y fecha.
- **Redacción EARS** (en inglés): *While* (estado), *When* (evento), *Where* (característica), *If … then* (comportamiento no deseado), sujeto, *shall* y acción, más la restricción (conector, ≤/≥, valor y unidad). El texto se compone solo y se indica el patrón (Ubiquitous, Event-driven…). También se puede escribir en texto libre y pulsar **Convertir a EARS**.
- **Criterio para V&V**: la restricción se convierte en un criterio con tres umbrales: objetivo (OK), aceptable (con desviación) y límite (degradado). Aceptable y límite salen de las tolerancias del proyecto si no se indican.
- **Márgenes SWaP** (opcionales): Size (volumen), Weight (masa) y Power (potencia). Cada dimensión tiene asignado, actual y madurez (Estimado, Calculado, Medido). Vértice calcula el previsto, el margen y el reparto entre los hijos, y cada dimensión marcada pasa a V&V como criterio ≤.
- **Origen (source node)**: el requisito padre o un nodo externo (PBS, ADR, norma…).
- **Relaciones**: padre e hijos, y dependencias (depende de, refina a, relacionado con, en conflicto con, derivado de).
- **Plan de verificación**: una o varias filas con fase, método (T Ensayo, A Análisis, I Inspección, D Demostración, S Similaridad), MOC 0 a 9, estrategia y estado VV (No probado, Preparado, Aprobado, Omitido, Eliminado).
- **Justificación, notas, historial de versiones** y el panel de **trazas** con otros módulos (sección 10).

### Propietario externo

En la tarjeta Datos de la ficha, la casilla **Propietario externo** indica que el requisito es de un proveedor o socio. Al marcarla, se elige de la lista del proyecto (pantalla inicial › Ajustes › Proveedores y socios), agrupada en Proveedores y Socios, y se guarda con **Guardar cambios**. Es solo informativo: no cambia la revisión ni el estado, y también se puede poner en los requisitos de DOORS. En el árbol se ve `🏢 nombre`, la búsqueda lo encuentra y el filtro **Propietario** muestra los de un proveedor o los que no tienen. Si se renombra el proveedor, el requisito muestra el nombre nuevo; si se quita de la lista, conserva el nombre con «(ya no está en la lista)».

### Ciclo de vida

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

### Derivar

**Derivar** copia un requisito completo (EARS, criterio, SWaP y planes) a uno o varios destinos: sistema, nivel y padre. Las copias tienen identidad nueva, un enlace al origen y empiezan en **Pendiente de validar** hasta que un Revisor las valida. Desde el diagrama, **+ Derivar hijo** hace lo mismo.

### Diagrama

Filas por nivel y una fila para los nodos externos. Se colorea por estado, tipo o estado VV, con colores bien separados (también para daltonismo), una banda de color en la cabecera de cada nodo y un icono por estado (○ propuesto, ▶ en progreso, ⧗ pendiente de validar, ? en revisión, ✓ aceptado, ✓✓ aprobado, ✕ rechazado) que se repite en la leyenda; y marca avisos (problemas, SWaP sobrerrepartido). Un clic resalta la cadena de un requisito y abre un panel con **Abrir** y **+ Derivar hijo**. Se exporta a SVG o Mermaid.

### Baselines

1. El Responsable o el Administrador crea una **propuesta**: recoge todos los requisitos activos con su estado. Se puede regenerar mientras esté abierta.
2. Al **cerrarla**, se congelan solo los aprobados, con su hash. Una baseline cerrada no cambia.
3. La pestaña compara cada baseline con la versión actual: qué se añadió, cambió o retiró.

### Matriz de trazabilidad

La matriz que piden las auditorías, siempre al día con lo que publican V&V y los demás módulos.

- **Directa** (requisito → verificación): por cada requisito activo, su sistema y nivel, estado y revisión, padre e hijos, relaciones, planes VV con las actividades de V&V asignadas y su estado (*según V&V* o *declarado*), trazas con otros módulos y huecos.
- **Inversa** (objeto → requisitos): cada actividad de V&V, nodo de la PBS, elemento de Calificación o capacidad del Roadmap enlazado, con los requisitos que cubre.
- **Huecos**: sin plan de verificación; plan sin actividad ni estado declarado; verificación fallida; requisito sin aprobar; sin padre (salvo L0); hijos sin verificar; actividad de V&V asignada a un requisito retirado.
- **Base**: la versión actual o una baseline cerrada. Con una baseline se ven el texto y los planes de la baseline, el estado de verificación actual, y se marca la revisión actual si el requisito ha cambiado.
- **Solo huecos** y el filtro de texto acotan la tabla. **Exportar CSV** (para Excel: UTF-8, separador «;») e **Imprimir / PDF** salen con la cabecera de proyecto, base, fecha y autor.

Requisitos publica además un **resumen** (`requisitos/resumen.json`) con el estado y la verificación de cada requisito, para los demás módulos: Roadmap lo usa para las capacidades enlazadas. Se actualiza solo cuando cambia, mientras lo tiene abierto alguien con rol en Requisitos.

### Publicación, conflictos y copias

Trabajas sobre tu copia; Vértice publica unos segundos después de cada cambio o al pulsar **Publicar ahora**. Si otro usuario cambió campos distintos del mismo requisito, se combinan. Si cambió los mismos, tu cambio va a **Conflictos** con las dos versiones para que elijas; nunca se sobrescribe sin aviso. **Copias** guarda una versión por publicación (las últimas 300) y una diaria, y el Administrador puede restaurar cualquiera.

### Administración

Registro, Copias, Usuarios y roles, Configuración, Migración, Importar CSV y Prueba técnica están dentro de la pestaña **⚙ Ajustes**, con un menú lateral; al volver a Ajustes se abre la última sección usada.


- **Configuración**: sistemas y subsistemas, los 13 tipos (Funcional, Prestaciones, Interfaz…), fases de V&V, tolerancias del criterio y unidades y crecimiento SWaP por madurez.
- **Migración**: lee datos de Vértice 1.x o del Redactor, permite elegir la correspondencia de niveles y muestra un informe de discrepancias antes de publicar. Los requisitos entran sin aprobación.
- **Importar CSV**: con **Requisitos nuevos** carga requisitos que no vienen de DOORS (entran como Propuesto y siguen el flujo de aprobación; hay plantilla para descargar). Con **De DOORS** trae requisitos de DOORS por CSV y los actualiza al reimportar; quedan bloqueados («Gestionado por DOORS») y se trabaja su V&V. Ver el manual de Requisitos.
- **Prueba técnica**: obligatoria antes de usar una carpeta de red nueva. Se ejecuta a la vez en varios equipos y la verificación debe dar CORRECTO; si no, esa carpeta no garantiza el bloqueo entre equipos y no debe usarse.

### El Redactor

`herramientas/redactor-requisitos.html` es una app ligera para escribir requisitos antes de llevarlos a Vértice: EARS, criterios, SWaP y origen. Exporta CSV que se importan en V&V (**Datos › Importar requisitos**) o en Requisitos por la Migración.

## 7. Módulo V&V

V&V lleva la verificación y validación de punta a punta: qué actividad verifica cada requisito, cómo se ejecutó, con qué resultado, quién lo firmó y qué no conformidades abrió. Sus requisitos vienen del módulo Requisitos, con el que queda vinculado solo.

### Secciones

Las pestañas se agrupan en cuatro secciones:

| Sección | Pestañas |
| --- | --- |
| Trazabilidad | Vista V · Mapa de salud · Requisitos · Matriz · Tendencias |
| Ejecución | Actividades · Checklists |
| Calidad | No conformidades · Firmantes · Auditoría |
| Configuración | Proyecto, campañas y aeronaves · Parámetros · Segmento tierra · Funciones de ensayo · Datos |

Los indicadores de arriba resumen el estado del proyecto; al pulsarlos se filtran las vistas.

### Estados de un resultado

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

### Trazabilidad

- **Vista V**: los niveles de requisitos a la izquierda y las actividades que los verifican a la derecha, coloreados por estado. Un clic abre la ficha. Se puede ajustar a la pantalla y enfocar una rama.
- **Mapa de salud**: el estado por subsistema y nivel de un vistazo.
- **Requisitos**: la lista de requisitos con su cobertura. Los que han cambiado en Requisitos aparecen como «por revisar» y los retirados, aparte, para confirmar la retirada o reincorporarlos.
- **Matriz**: requisitos frente a subsistemas, con el estado en cada celda. Se exporta a CSV o Excel.
- **Tendencias**: la evolución de los resultados en el tiempo, con filtros por campaña y aeronave.

### Actividades

Una actividad es un ensayo, un análisis, una inspección o una demostración que verifica uno o varios requisitos.

- **Nueva actividad**: desde la pestaña o desde un requisito. Se indican tipo, entorno (vuelo, tierra, banco, simulación…), nivel, requisitos que verifica y criterios.
- **Criterios**: cada uno con objetivo, aceptable y límite, y el sentido (≤ o ≥). **Traer de los requisitos** copia los criterios definidos en Requisitos. Cambiar los umbrales de una actividad con resultados exige un motivo, y esos resultados pasan a **Re-verificar**.
- **Una actividad sin criterio numérico** se evalúa por veredicto (OK o Fallo) con su justificación.
- **Criterio cualitativo**: en un ensayo o un vuelo, un criterio puede ser cualitativo (tipo «Cualitativo»), por ejemplo «El paracaídas se despliega correctamente». No tiene unidad ni umbrales: en la ejecución se registra **Cumple**, **Cumple con observaciones** o **No cumple**, que cuentan como Correcto, Desviación o Fallo.
- **Checklist**: en la ficha de la actividad se elige qué plantilla usa: la predeterminada de su entorno u otra con nombre (por ejemplo, una para el ensayo #01 SIL y otra para el #02).
- **Adjuntos**: fotos, vídeos, logs o cualquier fichero (**Adjuntar ficheros…**) y enlaces a ellos (**Añadir enlace**: dirección web o ruta de red). Los ficheros se copian a la carpeta del proyecto (`vv/adjuntos/`) con su huella SHA-256; en el escritorio se abren con su programa. En la demostración del navegador se admiten ficheros de hasta 5 MB.

### Ejecuciones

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

### No conformidades (NC)

- Se crean desde una ejecución en fallo o desde la pestaña, con su nivel: **Bloqueante** (bloquea lo afectado), **Degradante** (lo limita) o **Sin impacto técnico** (aviso).
- Avanzan por: Abierta → En análisis → Disposición decidida → Acción implementada → Eficacia verificada → Cerrada. También pueden anularse.
- **Disposiciones**: corregir y re-verificar, aceptar con concesión («usar tal cual»), cambiar el requisito o anular. Una NC bloqueante no admite concesión.
- **Bajar el nivel** de una NC exige firma. **Cerrar** solo lo puede hacer el Chief Engineer.
- Se exportan a CSV y a documento.

### Campañas

Una campaña agrupa ejecuciones de un periodo (por ejemplo, «Ensayos en vuelo de mayo»). Si hay ejecuciones sin campaña que encajan por fechas, aeronave y entorno, un botón las asigna todas de una vez («Asignar 3 ejecuciones sin campaña que encajan»). Se puede cambiar la campaña de una ejecución sin alterar su huella, cerrarla para que no admita más, descargar sus evidencias en un ZIP con manifiesto y eliminarla (pide confirmación; sus ejecuciones quedan sin campaña).

### Calidad: firmantes y auditoría

- **Firmantes**: cada persona que firma crea su clave con una frase de paso. Las claves se pueden **revocar** (las firmas posteriores dejan de valer) y verificar con su acreditación.
- **Funciones de ensayo**: la asignación de funciones la firma el Chief Engineer.
- **Auditoría**: el registro de todos los cambios, encadenado por hash. **Verificar** comprueba que nadie lo ha alterado.

### Configuración

- **Proyecto, campañas y aeronaves**: nombre y fase del proyecto, campañas, y aeronaves con su número de serie, estado y configuración por subsistema.
- **Parámetros**: niveles, subsistemas, criticidades, entornos, plantillas de checklist por entorno (en la pestaña Checklists: además de la predeterminada de cada entorno, plantillas con nombre que se **crean** con **Nueva plantilla** —vacías o como copia de la predeterminada—, se **duplican**, **renombran** y **eliminan**; cada punto se **edita** —texto, fase, tipo y sección del documento—, se **reordena** con ↑ ↓ y sus subpuntos se quitan con ✕; **PDF** saca la plantilla para imprimirla y rellenarla a mano. Las ejecuciones ya registradas conservan su checklist), política de firma cualificada y si reabrir requiere Calidad. Cambiar la criticidad pide confirmación; renombrar un subsistema se propaga; no se puede quitar uno en uso.
- **Segmento tierra**: tipos de equipo con sus campos (texto, número, lista, ángulo), equipos por número de serie y configuraciones de lanzamiento (catapulta y boosters con orden y retardo). La configuración elegida se copia en la ejecución y en el informe.
- **Datos**: importar y exportar requisitos, actividades y resultados (CSV y Excel), configuración (JSON), copias de seguridad y restaurar el ejemplo.

### Vínculo con Requisitos

V&V se vincula solo con el módulo Requisitos del mismo proyecto: un proyecto de V&V por carpeta. Los requisitos llegan de Requisitos y no se editan en V&V. Para pedir un cambio, **Pedir cambio** envía una solicitud al buzón de Requisitos. V&V sugiere el estado VV de cada plan y el Revisor de Requisitos lo confirma (ver «Relación con los demás módulos»).

- **Peticiones de Requisitos**: llegan al buzón aunque falle otro paso de la sincronización. Se atienden en la **Bandeja** creando o asignando una actividad. La asignación deja una traza con la petición, así que cuenta como atendida aunque fallara escribir la respuesta. Si el requisito aún no está en la copia de V&V (Requisitos no lo ha publicado o se ha retirado), la Bandeja lo indica y se podrá atender en cuanto se publique.
- **Asignaciones**: las trazas de la carpeta mandan. Lo que añades o quitas en V&V se escribe como traza; nunca se retira la asignación de otra persona porque tu copia vaya por detrás.
- **Errores**: si no se puede sincronizar con Requisitos (p. ej. `requisitos.json` a medio sincronizar), aparece un aviso con la causa, la hora de la última sincronización correcta y **Reintentar ahora**.

## 8. Módulo Planificación

Planificación gestiona la PBS del proyecto (*Product Breakdown Structure*): el árbol de producto con sus tareas e hitos, el avance técnico, la planificación en Gantt con recursos, las contrataciones y la subcontratación. No lleva datos económicos. Dentro de Vértice hay una sola PBS por proyecto, guardada en la carpeta del proyecto (`pbs/pbs.json`).

### Conceptos

- **Nodo**: cada elemento del árbol. Los niveles son portfolio → categoría → producto → sistema → subsistema → componente. Cada nodo tiene tipo, nombre, descripción breve, responsable, equipo, fechas, TRL, estado, tareas e hitos.
- **Tarea**: trabajo dentro de un nodo, con avance (0, 25, 50, 75 o 100 %), fechas, peso y responsable.
- **Hito**: una fecha clave del nodo, con fecha fija o anclada a una tarea. En el Gantt es un rombo en la fila del nodo.
- **Actividad**: cada barra del Gantt. Cada tarea es una actividad con el mismo ID.

### Pestañas

PBS · Planificación · Contrataciones · Subcontratación · Validación · Asistente · Configuración, y el botón **✎ Editar** para pasar de lectura a edición.

### Pantalla de inicio

- **Indicadores**: productos, avance global, nodos en riesgo y nodos retrasados. Los que llevan ▸ abren el detalle.
- **Familias**: las tarjetas de producto se agrupan por familia y se pliegan con ▾ / ▸ (o Colapsar todo / Expandir todo).
- **Tarjeta de producto**: tipo e ID, nombre, descripción, estado, TRL, avance técnico, responsable, fechas y próximo hito. Al pulsarla (o con Intro) se abre el producto.
- **Vista dirección** y **Vista equipo**: informes de seguimiento.

### Ficha de un nodo

Al abrir un producto aparece el árbol a la izquierda y la ficha del nodo elegido a la derecha.

- **Avance técnico (ponderado)**: suma de peso × avance de las tareas del nodo, combinada con la de sus subniveles. Cada subnivel pesa según su **peso** (vacío = 1); las tareas propias del nodo cuentan como un componente de peso 1.
- **Peso de las tareas**: si todas tienen inicio y fin, es proporcional a su duración en días hábiles; si no, se usa el peso indicado o un reparto igual.
- **Fechas del nodo**: van de la tarea o subnivel más temprano al más tardío. Cuando se calculan así, aparecen bloqueadas: se cambian en las tareas o en los subniveles.
- **Tareas**: avance, texto, peso, inicio, fin y responsable. Una tarea al 100 % guarda quién la hizo («✔ Realizada por…»).
- **Hitos**: línea de tiempo del nodo.
- **Trazas**: requisitos que se asignan al nodo, actividades de V&V que lo verifican y elementos de Calificación que le corresponden (sección 10).

En modo edición se cambian los campos, se añaden o quitan tareas e hitos, se cambia el tipo, el padre o el peso, o se elimina el nodo. La descripción admite 400 caracteres.

**Activar y desactivar productos.** En modo edición, cada tarjeta de producto tiene la casilla **Activo**. Un producto desactivado se ve atenuado y marcado «DESACTIVADO» en edición, y en visualización desaparece del inicio, los indicadores, el Gantt global y los informes. Sus datos, tareas y trazas se conservan, y vuelve a verse al activarlo.

### Añadir productos y subniveles

En modo edición, **+ Añadir producto** (en el inicio) o **+ Añadir subnivel** (en la ficha) abren un formulario: ID (se genera del tipo y el nombre), tipo, nombre, descripción, de quién depende, familia, responsable, estado, equipo, TRL, fechas, una tarea inicial y un hito. También se puede **cargar desde CSV**: **Revisar** muestra los errores con su número de línea y **Añadir** solo se activa sin errores.

### Planificación (Gantt)

- **Tarea = actividad**: lo que cambias en la ficha se ve en el Gantt, y lo que cambias en el Gantt (mover, alargar, editar) vuelve a la tarea y a las fechas del nodo.
- **Arrastrar** una barra la mueve en el tiempo; tirar de sus bordes la alarga o acorta.
- **Calendario laboral**: de lunes a viernes, con festivos cargados por CSV.
- **Dependencias y ruta crítica**: cuatro tipos de relación, con desfase en días hábiles (positivo o negativo): **FI** fin-inicio (la de siempre), **II** inicio-inicio, **FF** fin-fin e **IF** inicio-fin. Las predecesoras pueden ser de cualquier nodo de la PBS (en la ficha, agrupadas por nodo y con buscador). Cada línea sale por fuera del extremo de la predecesora que marca el tipo (por la derecha si es el fin, por la izquierda si es el inicio) y llega con una flecha al extremo de la sucesora (o al borde del rombo de un hito). Si la sucesora queda detrás, rodea por el borde entre filas. Al pasar el ratón por una línea se resalta y dice el tipo, las actividades y el desfase. La ruta crítica se marca en rojo. Las dependencias circulares se rechazan.
- **Qué flechas se ven**: lo decide el selector **Dependencias** de la barra: **Selección** (de partida: solo las de la actividad bajo el ratón o pulsada; en cian las que llegan y en gris las que salen), **Ruta crítica**, **Todas** o **Ninguna**. Se recuerda en el equipo.
- **Predecesoras**: bajo cada nombre, un contador «← 2»; al pulsarlo se abre la lista, y pulsar una lleva a su barra. La casilla **Columna Pred.** (apagada de partida) pone el número EDT delante de cada nombre y las predecesoras por número, como en MS Project. En la ficha, las activas están arriba y **＋ Añadir o quitar predecesoras** despliega las demás.
- **Recursos**: en edición, se pulsa una actividad para asignar personas y dedicación. En la ficha van plegados, con lo asignado a la vista («Luis 100 %»). Las sobrecargas (más del 100 % diario) se marcan.
- **Proponer reparto por peso**: reparte la dedicación de cada persona entre sus tareas simultáneas y propone contrataciones cuando no llega.
- **Exportar ▾** (para todos): CSV de la planificación, PDF del Gantt o Microsoft Project (XML), del nodo abierto y sus subniveles o de todo.

* **PDF del Gantt**: el Gantt en A3 apaisado, con la tabla EDT, nombre, inicio, fin, días, avance y recursos, y las barras con el avance, la ruta crítica en rojo, los hitos y la línea de hoy. Ocupa varias páginas si hace falta.
* **Microsoft Project (XML)**: un fichero XML que Microsoft Project abre directamente (Archivo › Abrir): la PBS como EDT, fechas, duración en días hábiles, avance, dependencias de los cuatro tipos con su desfase (los tramos van en las notas de la tarea), recursos con su dedicación y los festivos del calendario laboral.
* **Importar…** (modo edición, en el Gantt; también en Configuración y en el Asistente): un solo asistente en tres pasos y **Aplicar**. **1 Archivo**: abre o pega un CSV de la PBS (nodos y tareas), un CSV de planificación (`ID;Name;Type;Start;Duration;Predecessors;Resources;Progress;Weight;Node`) o un XML de Microsoft Project (en Project, *Archivo › Guardar como › XML*; los .mpp no se leen); el tipo se reconoce solo. También puedes generar las actividades desde las tareas de la PBS o descargar las plantillas. **2 Alcance**: toda la PBS o un nodo y su rama (sale elegido el nodo del Gantt); con un CSV de la PBS, la rama se sustituye por lo que trae el fichero (lo que no venga se borra; las columnas que no trae se conservan); con actividades, se añaden o sustituyen. **3 Revisión**: lo nuevo, lo que cambia (antes → después), lo que se borra, lo que queda fuera del alcance (no se toca), los errores con su línea y los avisos; con errores no se puede aplicar. **Aplicar**: se guarda (en Vértice se publica) y queda anotado quién, cuándo, el fichero y el resumen en *Configuración › Historial › Registro de importaciones* (fuera de Vértice, *Configuración › Datos*). De Project, lo exportado desde aquí vuelve reconocido por su identificador; se importan los cuatro tipos de dependencia con su desfase, el avance se redondea al 25 % y los festivos pasan al calendario laboral (solo con alcance de toda la PBS).
* **Escala de tiempos**: en el desplegable «Escala», días, semanas, meses, trimestres o «Ajustar» (todo el plan en pantalla); «HOY» lleva el Gantt a la fecha actual. La escala elegida se recuerda. Los días no laborables se sombrean en las escalas de días, semanas y meses (en meses, como una trama fina); los del calendario laboral (festivos) en ámbar. En trimestres y «Ajustar» no se sombrean. La línea roja vertical marca hoy.
* **Arrastrar hitos** (modo edición): el rombo está en la fila de su nodo y queda donde se suelta. A otra fecha en esa fila. Sobre la fila de otro nodo, pasa a ese nodo (también en la PBS). Sobre una actividad, si cae en el fin de la barra o después, se **ancla a su fin** (predecesora fin-inicio, con el desfase en días hábiles; a ±2 días del fin se imanta al fin; el rombo se ve con borde blanco). Si cae antes del fin, queda con fecha fija. En los dos casos el hito sigue en su nodo. Mientras arrastras, el rótulo dice qué pasará. Un hito anclado movido a la derecha conserva el ancla con desfase; llevado antes del fin se desancla con aviso. En la ficha del hito, «DESANCLAR» lo deja con la fecha que tiene.
* **Reordenar actividades** (modo edición): arrastra el asa ⠿ de una actividad arriba o abajo. Soltada en la mitad superior de otra actividad queda delante; en la inferior, detrás; sobre un nodo, pasa a ese nodo, al final. Las tareas de la PBS siguen el mismo orden y nodo; las dependencias se conservan.
* **Estructura desde el Gantt** (modo edición): al pasar por una fila aparecen ⇤ ⇥ (o, con el asa ⠿ seleccionada, Mayús+Tab y Tab). **⇥ en una actividad**: la actividad de encima pasa a ser un nodo del nivel siguiente, con su nombre, responsable y fechas, y esta actividad cuelga de él (la primera actividad de un nodo no se puede sangrar; las dependencias de la que pasa a nodo se quitan y se avisa de cuántas). **⇤ en una actividad**: pasa al nodo padre. **⇥ en un nodo**: cuelga del nodo hermano de encima; **⇤**: sube un nivel y queda justo detrás de su antiguo padre. El nodo lleva consigo su rama y su tipo se ajusta al nivel. **Ordenar nodos**: arrastra el asa ⠿ de un nodo arriba o abajo, entre sus hermanos (mismo padre). Todo se deshace con ↶. El responsable de un producto solo puede cambiar la estructura dentro de su producto.
* **Crear dependencias arrastrando** (modo edición): al pasar por una actividad aparecen dos asas, al inicio y al fin de la barra. Con tramos, cada tramo tiene las suyas, y la dependencia sale de ese tramo o llega a él (el inicio del primero y el fin del último son los de la tarea entera). Arrastra una hasta el inicio o el fin de otra actividad: fin → inicio crea FI, inicio → inicio II, fin → fin FF e inicio → fin IF. Si ya había una dependencia entre las dos, cambia de tipo.
* **Tramos** (diseño, pruebas de fabricación, retrofits…): en la ficha, «DIVIDIR EN TRAMOS» parte la tarea en tramos con nombre, duración y hueco mínimo antes de cada uno. Es una sola fila con un bloque por tramo (el nombre de cada tramo se ve al pasar el ratón y en la ficha). Una dependencia va a la tarea entera o puede salir de un tramo de la predecesora y llegar a un tramo concreto («aplica al tramo»). Quitar tramos hasta dejar uno deshace la división. **Mover un tramo** (modo edición): arrástralo. Cambian su hueco con el anterior y con el siguiente, y los demás tramos no se mueven. Si se solapa o se toca con el anterior o el siguiente, se fusionan en uno solo con el nombre del primero. Las dependencias del tramo absorbido pasan al fusionado, y si queda un solo tramo, la tarea vuelve a ser continua. **Alargar o acortar un tramo** (modo edición): tira de su borde izquierdo o derecho. Cambia el hueco con el tramo vecino y los demás no se mueven (el borde izquierdo del primero cambia el inicio de la tarea). Cada tramo dura al menos un día, y si llega a tocar a otro, se fusionan como al moverlo. La tarea entera se mueve arrastrando la raya entre tramos. La carga de recursos solo cuenta los días de tramo.
* **Fecha límite**: en la ficha. En el Gantt es un triángulo en la parte de arriba de la fila, apuntando a la fecha (media fila de alto; un cuarto con línea base), gris si se cumple y rojo si el fin calculado la sobrepasa; la validación también lo avisa.
* **Hitos anclados al inicio o al fin**: en la ficha del hito, «Anclado a la tarea», el extremo (inicio o fin) y el desfase en días hábiles, también negativo (p. ej. fin − 10 para una revisión diez días antes de acabar; inicio para un kick-off). El hito sigue a su tarea. Arrastrarlo funciona como siempre; si se lleva antes del extremo al que está anclado, se desancla. Si sus predecesoras no le dejan ir donde se suelta, se avisa.
* **Hitos del nodo**: un hito de la PBS y un hito de la planificación son lo mismo. Cada hito pertenece a un nodo y tiene fecha fija o va anclado al inicio o al fin de una tarea; si va anclado, su fecha la calcula la planificación y se escribe en la PBS. Cambiar a mano la fecha de un hito anclado lo desancla. En el Gantt el rombo va en la fila de su nodo (no tiene fila propia), las dependencias llegan a él y, con línea base, el rombo de la línea base va en la misma fila, más abajo, y el desvío del hito sale en su tooltip. Un hito que solo estaba en la planificación (versiones anteriores) pasa a los hitos de su nodo.
* **Ficha desde la vista del nodo**: cada tarea y cada hito del nodo tienen «FICHA ›». En visualización se ve sin cambiarla; en modo edición se edita.
* **% de avance**: con línea base o con tramos, el % va junto al responsable, fuera de la barra.
* **Línea base**: «Línea base › GUARDAR…» guarda las fechas calculadas con un nombre (quien puede publicar la PBS; se comparte con todo el proyecto). En el desplegable cada equipo elige con cuál comparar, o «Ninguna». Con una línea base elegida, cada fila mantiene su altura: la mitad superior es la barra actual y la inferior, en gris, la de la línea base. La columna «Desvío» da el retraso del fin en días hábiles (en rojo si hay retraso; «nueva» si la actividad no estaba). 🗑 la borra para todos.
* **Versiones**: los tipos de relación, los tramos y las dependencias entre nodos llegan con la 2.0.18. Una versión anterior lo ve todo como fin-inicio y continuo, y al guardar puede perderlo: **actualiza todos los equipos a la vez**.
* **Productos desactivados**: no salen en el Gantt ni en las exportaciones en visualización, tampoco al abrir un portfolio o una categoría; solo al abrir el propio producto. En modo edición se ven atenuados.
* Las dos exportaciones incluyen todo el plan o, desde la ficha de un nodo, solo ese nodo y sus subniveles. Los productos desactivados no se exportan.

### Contrataciones y subcontratación

- **Contrataciones**: los perfiles que hay que contratar, cuando el reparto deja tareas sin cubrir. Para cada uno, las tareas que lo necesitan, el periodo y la carga. **Agrupar en el mínimo de personas** reasigna sin superar el 100 % diario. Incluye el texto del puesto para RR. HH. y el seguimiento de la búsqueda externa (Propuesta → Encargo → Candidatos → Entrevistas → Oferta → Incorporado).
- **Subcontratación**: lo asignado a «Subcontratación». Cada paquete sigue Propuesto → Solicitud de oferta → Adjudicado → En curso → Entregado → **Facturado** (ya no queda nada por facturar), con los proveedores de la lista del proyecto (Ajustes › Proveedores y socios en la pantalla inicial; dentro de Vértice, Planificación no tiene pestaña de proveedores). La primera vez que se abre Planificación, los proveedores que tenía la PBS pasan a esa lista. No se registran importes, y lo subcontratado no cuenta como sobrecarga. Desde que se adjudica, el paquete lleva su **número de pedido (PO)**, único en el proyecto: es la traza con **Costes**, que compromete el coste del subcontrato y liga sus facturas por ese número, y solo deja finalizarlo cuando aquí está en **Facturado**. Quitar la adjudicación no borra el PO.

El resumen público que lee Costes incluye, por cada actividad, si está en la **ruta crítica** y su **holgura**, los mismos que el Gantt: Costes los usa para calcular el fin previsto de la ruta crítica.

### Informes, validación y asistente

- **Vista dirección**: compara el estado actual con una foto guardada: avance, mejoras, retrasos, nodos que entran o salen de riesgo y tareas hechas en el periodo.
- **Vista equipo**: por persona, tareas hechas, pendientes y en nodos retrasados.
- **Validación** (Ctrl+Shift+D): revisa equipo, nodos, fechas, tareas, hitos, planificación y sobrecargas sin modificar nada. Desde cada aviso, **ir** abre el nodo.
- **Asistente**: crear la PBS desde cero paso a paso, o **Importar**, que abre el mismo asistente de importación del Gantt.

### Equipo y permisos dentro de Vértice

- El **equipo** de la PBS son las personas del registro de usuarios del proyecto. Las altas, bajas y nombres se gestionan en Usuarios y roles; un cambio de nombre se aplica a todas sus tareas. El perfil profesional de cada persona (el que usa Contrataciones) también se escribe en Usuarios y roles, en el bloque de Planificación de su ficha.
- Editan la PBS el **Técnico** y el **Responsable**. El responsable de un producto (dato del nodo) edita ese producto aunque no tenga rol. El **Revisor** y quien no tiene rol la ven en solo lectura.
- **Cambios en bloque** (importar, sustituir, restaurar o importar copias, vaciar, cargar el ejemplo, generar en modo sustituir, vaciar la planificación): toda la PBS, el **Administrador** de Planificación (y el superusuario); un nodo y su rama, su **responsable** (Owner del nodo o de un nodo superior, como el responsable de un producto). El Técnico edita con normalidad, pero no hace cambios en bloque.
- **Configuración** es una sola pantalla: arriba, el estado de la PBS del proyecto (revisión publicada, si está en la carpeta del proyecto, cuántos productos, nodos, tareas, actividades e hitos tiene y la última importación) con **Importar…** y **Exportar ▾** (CSV de la PBS, CSV de la planificación, PDF del Gantt, Microsoft Project y copia completa .json). Debajo, **Productos del proyecto** (la PBS admite varios productos: cada uno con su responsable, su familia, sus nodos y la casilla **Activo**; pulsar el nombre lo abre; **+ Añadir producto** da de alta otro), las **Familias de producto** (se editan ahí mismo) y el equipo, con el enlace a Usuarios y roles. Plegados: **Historial** (copias automáticas para restaurar y registro de importaciones), **Avanzado** (el CSV de la PBS tal como está) y **Acciones en bloque** (cargar el ejemplo, vaciar; solo quien puede hacer cambios en bloque en toda la PBS).
- Cada cambio se publica solo a los pocos segundos. Si dos personas cambian elementos distintos, se combinan; si cambian el mismo, se mantiene la versión que se publicó antes y la otra queda en **Conflictos** (se ven al pulsar el estado de la carpeta).

Planificación tiene además su propio **Manual** integrado, con el formato completo de los CSV.

Detalle, roles y relación con los demás módulos en el [manual de Planificación](manuales/planificacion.md).

## 9. Módulo Calificación

Calificación construye y controla la **base de calificación** de cada sistema: qué requisitos de qué normas se aplican a cada elemento del producto, con qué método de cumplimiento se demuestran y en qué estado está cada uno. Sirve para ámbito militar y civil, y cubre segmento aire, segmento tierra, enlaces y carga o armamento.

### Conceptos

- **Programa**: una base de calificación completa, normalmente una por sistema o variante. Un proyecto puede tener varios.
- **Árbol de producto**: los elementos del programa, agrupados por segmento (aire, tierra, enlaces, carga) y nivel sistema.
- **Requisito normativo**: un requisito de una norma del catálogo (por ejemplo DO-178C, MIL-STD-810H o MIL-STD-461G) aplicado a un elemento.
- **Aplicabilidad**: aplica, no aplica o *tailoring* (aplica adaptado), siempre con justificación.
- **Método de cumplimiento** (MC0 a MC9):

| Código | Método |
| --- | --- |
| MC0 | Declaración de cumplimiento o referencia a documentos |
| MC1 | Revisión de diseño |
| MC2 | Cálculo o análisis |
| MC3 | Evaluación de seguridad |
| MC4 | Ensayos de laboratorio |
| MC5 | Ensayos en tierra sobre el producto |
| MC6 | Ensayos en vuelo |
| MC7 | Inspección de diseño o auditoría |
| MC8 | Simulación |
| MC9 | Cualificación de equipos |

- **Estado** de cada requisito normativo: Propuesto → Acordado → En curso → Evidencia emitida → Cerrado. Los estados y los métodos se pueden ajustar en Ajustes.

### Pestañas

| Pestaña | Para qué |
| --- | --- |
| Resumen | El avance de la base por segmento y los avisos (requisitos aplicables sin método, sin justificación…). Un clic lleva al elemento |
| Producto y base | El árbol de producto y, para cada elemento, su base de calificación |
| Matriz | Requisitos normativos frente a métodos de cumplimiento, exportable a Excel (CSV); se filtra por cualquier elemento del árbol (segmento, sistema, subsistema o equipo, con lo que cuelga de él), norma, dominio de la norma, estado y aplicabilidad |
| Baselines | Congelar la base y compararla con el estado actual |
| Catálogo | Las normas y sus requisitos |
| Reglas | Reglas que proponen requisitos según los atributos del elemento |
| Ajustes | Estados, métodos, copiloto de IA y exportaciones |

Arriba se elige el programa activo; **Nuevo programa** crea otro.

### Construir la base de un elemento

En el árbol, cada elemento muestra sus requisitos **propios · con los de los elementos de debajo** (un solo número si coinciden). La pestaña **Base de calificación** indica lo mismo y, con **Incluir los requisitos de los elementos de debajo**, los lista agrupados por elemento.


1. En **Producto y base**, añade los elementos con **+ Subsistema** o **+ Equipo**, o tráelos de la PBS con **Añadir desde la PBS…** (quedan enlazados con su nodo).
2. Indica los atributos del elemento (tipo, criticidad, entorno…).
3. Pulsa **Proponer**: las reglas sugieren los requisitos normativos que le corresponden. **Proponer para todo lo que cuelga** lo hace con todos sus elementos inferiores, y **Proponer base completa**, con el programa entero.
4. Añade a mano lo que falte con **+ Añadir del catálogo** o **+ Requisito**.
5. Para cada requisito normativo: aplicabilidad, justificación, método, estado y evidencias. **Quitar de la base** lo retira.

Desde la ficha de un requisito normativo se ven y se crean sus **trazas** con actividades de V&V, nodos de la PBS y requisitos del proyecto (sección 10).

**Reorganizar el árbol.** Un subsistema o equipo se lleva a otro segmento o bajo otro elemento arrastrándolo en el árbol, y queda donde se suelta: en el borde superior de una fila, delante de ella; en el inferior, detrás; en el centro, dentro (al final). También se mueve con **Mover a…** en su ficha (también con teclado). Se mueve con sus elementos y requisitos, y sus trazas se conservan. Los segmentos y el sistema no se mueven.

**Al eliminar** un programa, un elemento o un requisito de la base, Calificación retira también sus trazas con los demás módulos, con el motivo indicado.

### Baselines y documento

- **Congelar baseline** guarda la base tal como está, con autor y fecha. No cambia después.
- **Comparar con hoy** muestra qué ha cambiado desde una baseline.
- **Documento** genera el documento de la base de calificación listo para revisar o entregar.

### Catálogo y reglas

- **Catálogo**: **+ Norma** añade una norma y **+ Requisito** sus requisitos. Lo mantiene el Administrador. La lista se filtra por dominio, ámbito, edición por verificar y uso (en uso o sin usar en las bases). Cada norma tiene una casilla: **marcar las visibles** y **Eliminar** borra varias a la vez. Las que están en uso solo se eliminan si se elige quitarlas también de las bases de calificación, con sus trazas.
- **Reglas**: **+ Nueva regla** con una o varias condiciones (**+ condición**) sobre los atributos del elemento y los requisitos que propone. **Proponer requisitos con estos atributos** prueba una regla.

### Edición de un programa

Para no pisarse, un programa lo edita una persona a la vez. Mientras otro lo edita, verás «Solo lectura: el programa lo está editando…». **Tomar el control** quita el bloqueo al otro usuario, que podría perder cambios sin guardar; úsalo solo si sabes que ha dejado de trabajar. Si dos guardados coinciden, uno se guarda y el otro recibe el aviso «Otro usuario ha cambiado los datos» y recarga la última versión.

### Copiloto con IA local

El copiloto redacta borradores de justificación (**Redactar con el copiloto**) y revisa la base (**Revisar con el copiloto**). Funciona solo con un modelo de IA que corre en tu propio equipo: los datos no salen de él y no hace falta ninguna clave.

1. Instala un servidor local compatible con OpenAI: Ollama (`http://localhost:11434`), LM Studio (`http://localhost:1234`), llama.cpp o vLLM (`http://localhost:8080`). También sirve el Docker de `herramientas/ollama/docker-compose.yml`.
2. Descarga un modelo: **Qwen 3** (`qwen3:8b` o `qwen3:14b`) o **Gemma 3** (`gemma3:12b`, o `gemma3:4b` en equipos modestos).
3. En la app de escritorio, permite las peticiones de Vértice: variable `OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost` y reinicia Ollama. En LM Studio, activa CORS.
4. En **Ajustes › Copiloto IA local**: actívalo, pulsa **Detectar modelos**, elige uno y **Probar conexión**.

Lo que propone el copiloto es un borrador: no se guarda hasta que lo aceptas.

### Exportar

En Ajustes: **Exportar todo (JSON)** y **Exportar a Excel (CSV)**. La base de todos los programas va también en el paquete `.vertice` del proyecto.

## 9 bis. Módulo Roadmap

Roadmap es la estrategia de la cartera: qué familias de producto comparten qué nodos tecnológicos, qué decisiones tienen punto de no retorno y cómo un fallo o un retraso mueve la IOC de cada familia. Es SinerMap adaptado a Vértice, sin costes.

### Conceptos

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

### Vistas

- **Cartera**: estado de cada familia (viable, en riesgo, bloqueada), IOC proyectado y causas.
- **Sinergias**: qué familias comparten cada nodo y con qué criticidad; desde aquí se simula un fallo o el paso a COTS.
- **Infraestructura**: el calendario de medios de ensayo y sus cuellos de botella.
- **Decisiones**: cada PNR, su ruta activa, las alternativas y si están en riesgo o forzadas.
- **Capacidades**: el efecto de las rutas elegidas en los objetivos operativos.
- **Roadmap**: los hitos de cada familia en el tiempo, en tres categorías (entrega de producto, calificación y proyecto), cada una con su forma; la leyenda cuenta y oculta o muestra cada categoría. Las revisiones de la PBS se ven en gris en cada familia hasta que se añaden con un clic (quedan como hito de tipo *Revisión del proyecto* de esa familia).
- **Iteraciones**: si cada hito entra en su fecha, por qué, y las decisiones de iteración (pasar a otro hito, mantener con riesgo, sacar del plan o replanificar).
- **Grafos**: la cadena de impacto de un nodo o de una familia.
- **Datos**: las tablas del escenario, para editarlas a mano o cargarlas por CSV o JSON. Los nodos, ensayos, capacidades e hitos se pueden crear también desde los otros módulos con **Añadir desde…**, junto a «Añadir fila»: nodos desde la PBS (nombre, código, TRL y fecha de fin), ensayos desde V&V, capacidades desde Requisitos e hitos desde Planificación (revisiones) o Calificación (elementos). Lo marcado entra en el borrador con lo que trae su módulo; lo que falta (por ejemplo, la infraestructura de un ensayo) se completa allí y la validación avisa si queda vacío. Al **aplicar**, cada elemento queda enlazado por traza con su origen y Roadmap toma de ahí los datos reales. Después se edita en Roadmap con libertad; si cambia en su origen, la tabla lo avisa con **Actualizar** (pasa lo nuevo al borrador) o **Mantener** (deja la fila como está). Si desaparece del origen se avisa y no se borra nada.

Arriba están los indicadores, la **Fecha de situación** (el «hoy» de la simulación: las decisiones con PNR anterior quedan comprometidas), **Reiniciar simulación**, **Instrucciones** y la **Vista ejecutiva**. A la derecha, el **Registro de impacto** con cada acción y todo lo que provoca en cadena.

### Guardado y permisos

El escenario se guarda en la carpeta del proyecto (`roadmap/roadmap.json`), con bloqueo y revisión, a los pocos segundos de cada cambio. Editan el Técnico, el Responsable y el Administrador de Roadmap. El Revisor y quien tiene solo lectura pueden simular, pero no se guarda nada y la página lo avisa. Si otra persona guarda, la página se recarga con su versión.

### Relación con los demás módulos

Las familias, los nodos y las decisiones se pueden enlazar desde el panel de trazas de los demás módulos (`road:<id>`): por ejemplo, una familia con su producto de la PBS o un nodo con la actividad de V&V que lo madura.

Lo enlazado aporta **datos reales** que sustituyen a lo previsto y se releen solos:

- la PBS, la fecha de fin y el avance de un nodo tecnológico;
- V&V, el resultado de un ensayo: un fallo lo lleva a una ventana posterior;
- Calificación, los requisitos cerrados de un hito;
- Requisitos, la verificación de los que definen una capacidad.

Se enlazan en **Iteraciones**, con **Datos reales…** en cada hito. Detalle en el [manual de Roadmap](manuales/roadmap.md).

Roadmap usa la tipografía y la paleta de Vértice, en claro y en oscuro según el sistema.

## 9 ter. Módulo Costes

Costes lleva el dinero sin duplicar la planificación: un catálogo de tasas (CSV con vigencias), el presupuesto de cada actividad (horas de la actividad completa × tasa, o importe directo) y el BAC de cada nodo de la EDT, que sale de la PBS y las actividades de Planificación con la misma numeración que la exportación a Project.

- **Acceso**: solo el Administrador y el Responsable de Costes y el superusuario. No hay solo lectura.
- **Presupuesto huérfano**: si una actividad desaparece de Planificación, su presupuesto se conserva aparte para reasignarlo o borrarlo.
- **Cifrado opcional** del fichero de costes con una frase de paso, en Ajustes (si se olvida la frase, los datos no se recuperan).
- **Resumen para Dirección** (`costes/resumen.json`): solo totales e indicadores del proyecto, que lee el Cuadro de mando; con el fichero cifrado, «reservado» salvo que el Administrador lo permita.
- **Resumen** (vista inicial): cuadro de control de costes a una fecha de corte con la nomenclatura del PMBOK: BAC, valor planificado (PV), valor ganado (EV, por actividad), coste real (AC), SV, SPI, CV, CPI, TCPI, EAC, ETC y VAC, avance técnico (Planificación), planificado (PV / BAC) y económico (AC / BAC), porcentaje completado (EV / BAC), curva S, earned schedule (SPI(t), SV(t), TSPI(t), fin previsto, también de la ruta crítica de Planificación, y factor P de adherencia al plan) también por nodo de la EDT, EAC alternativos (según presupuesto y con coste y plazo), tabla por meses (VP y CR del mes y acumulados), reparto por producto y categoría, y cierres mensuales. Las horas del presupuesto se reparten en los días hábiles de la actividad con la tasa de cada día; los importes, según su perfil (uniforme, al inicio, al final o en una fecha).
- **Línea base de coste** (en Presupuesto, la fijan el Administrador o el Responsable): se fija sobre una línea base de Planificación (mismo nombre, sus fechas y tramos) y congela el presupuesto (líneas, tasas y calendario); el cuadro mide contra ella y avisa de lo incoherente (presupuesto cambiado, alcance nuevo, actividades quitadas). Los días hábiles son los del calendario de Planificación.
- **Incurridos**: costes reales a mano o desde un CSV (`Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia;Pedido`, el pedido opcional); las horas se valoran con la tasa vigente el día del coste y volver a cargar una referencia la sustituye.

- **Subcontratos**: Planificación gestiona el subcontrato y le pone el número de pedido (PO); Costes compromete su importe (provisión). Las facturas se ligan por el PO; el pendiente (comprometido − facturado) pasa a cero al finalizar, que solo se puede cuando Planificación lo marca como Facturado. El Resumen muestra el comprometido pendiente y el coste atado (CR + pendiente).
- **Informe para Dirección** (imprimir o guardar en PDF desde el navegador) y **Exportar CSV**, un fichero por tabla, desde el Resumen.

Detalle en el [manual de Costes](manuales/costes.md).

## 9 quater. Cuadro de mando

Una página para Dirección con lo principal de cada módulo del proyecto. Solo lee lo que cada módulo publica: no cambia nada ni guarda datos propios.

- **Acceso**: rol **Dirección** (el Revisor de este módulo) o **Administrador**, o «solo lectura».
- **Indicadores**: un bloque por módulo con cuatro cifras y un color (verde: bien; azul: información; ámbar: atención; rojo: problema): Requisitos, V&V, Planificación, Calificación, Roadmap y Costes (de su resumen para Dirección: presupuesto, CPI, plazo y EAC). Un módulo sin datos en el proyecto no aparece. Cada bloque dice de cuándo son sus datos («datos del dd/mm hh:mm»); con **más de 3 días** sale en ámbar, con su alerta.
- **Alertas**: agrupadas por módulo y tipo, de lo más grave a lo menos, como mucho 5 por grupo (con «… y N más»); cada una abre el objeto en su módulo. Se filtra por módulo.
- **Umbrales**: el Administrador del cuadro cambia los días de «datos antiguos», «fin próximo» y «punto de no retorno próximo» y las alertas por grupo (se guardan en el proyecto).
- **Actualizar e imprimir**: se actualiza solo cada 30 segundos y con **Actualizar**; **Imprimir / PDF** lo saca para una reunión.
- **Costes**: solo para Dirección y el Administrador del cuadro (no en «solo lectura»). Con el fichero cifrado sale «Reservado» salvo que su Administrador lo permita; quien no tiene rol en Costes ve sus cifras sin enlace al módulo.

Detalle en el [manual del Cuadro de mando](manuales/cuadro.md).

## 10. Relaciones entre módulos

Los módulos no se leen los datos unos a otros: se relacionan mediante **trazas**, **mensajes** y **resúmenes públicos**, que guarda el motor. Así un requisito, el nodo de la PBS que lo implementa, la actividad que lo verifica y el requisito normativo que respalda quedan unidos y se navega de uno a otro.

Cada módulo tiene además su propio manual, con su uso y su relación con los demás: [Requisitos](manuales/requisitos.md), [V&V](manuales/vv.md), [Planificación](manuales/planificacion.md), [Calificación](manuales/calificacion.md), [Roadmap](manuales/roadmap.md), [Costes](manuales/costes.md) y [Cuadro de mando](manuales/cuadro.md).

Diagrama de cómo se relacionan los módulos desde el punto de vista del uso: [arquitectura-uso.html](arquitectura-uso.html) (ábrelo en el navegador).

Cada módulo publica qué objetos se pueden enlazar:

| Relación | Ejemplo | Dónde se crea |
| --- | --- | --- |
| Actividad de V&V verifica requisito | ACT-12 verifica EPS-L1-001 | V&V, al definir la actividad (vínculo, no traza) |
| Requisito ↔ nodo de la PBS | EPS-L1-001 se implementa en el nodo de baterías | Ficha del requisito o del nodo |
| Requisito ↔ requisito normativo | EPS-L1-001 respalda un requisito de MIL-STD-810H | Ficha de cualquiera de los dos |
| Requisito normativo ↔ actividad de V&V | El ensayo de vibración aporta evidencia a MIL-STD-810H M514 | Ficha del requisito normativo o de la actividad |
| Nodo de la PBS ↔ actividad de V&V | El ensayo se hace sobre el nodo de propulsión | Ficha del nodo o de la actividad |
| Elemento de Calificación ↔ nodo de la PBS | El elemento «Segmento aire › Propulsión» corresponde a su nodo | Calificación, con **Añadir desde la PBS…** |
| Capacidad del Roadmap ↔ requisito | La capacidad «Vuelo nocturno» se define con sus requisitos | Panel de trazas, o Roadmap › Datos › **Añadir desde…** Requisitos |
| Nodo, ensayo o hito del Roadmap ↔ nodo de la PBS, actividad de V&V, hito de Planificación o de Calificación | El nodo tecnológico «Batería» sale del nodo de la PBS, con su TRL y fecha de fin | Roadmap › Datos › **Añadir desde…** (quedan enlazados; si el origen cambia, **Actualizar** o **Mantener**) |
| Paquete de Costes ↔ nodo de la PBS | El presupuesto de una actividad cuelga del nodo de la PBS de esa actividad; un subcontrato se liga por su número de pedido (PO) | Automático, desde la EDT de Planificación |

### El panel de trazas

La ficha de un requisito, un nodo, una actividad o un requisito normativo tiene un panel **Trazas** con los objetos enlazados de otros módulos, en los dos sentidos.

- Cada traza muestra el objeto, su estado en su módulo y un **enlace directo** que lo abre en su módulo.
- Se filtra por tipo de objeto.
- **Añadir traza…** abre el buscador común con los objetos que se pueden enlazar. **Retirar** pide un motivo. Solo pueden hacerlo quienes editan en ese módulo.
- Debajo, **de cuándo son los datos** de cada módulo enlazado («V&V: datos del dd/mm hh:mm»); con más de 3 días, en ámbar.
- **Por revisar**: si el objeto del otro lado cambió de versión después de enlazarlo (por ejemplo, el requisito se editó), la traza se marca para revisarla. Al revisarla se da por buena con la versión nueva.

### Enlaces directos

Cada objeto tiene una referencia que lo identifica en todo el proyecto: `req:EPS-L1-001`, `req:sis/<código>` (sistema), `vv:ACT-12`, `plan:P-01`, `plan:hito/<id>` (hito de la planificación), `cal:<programa>/<id>` (requisito normativo), `cal:<programa>/el/<id>` (elemento de Calificación), `road:<id>` (familia, nodo, capacidad, decisión, hito… del Roadmap), `cos:<actividad>` (paquete de Costes). Un enlace con `?ir=<referencia>` abre el módulo correspondiente con ese objeto seleccionado (en Roadmap, la vista donde se ve; los sistemas de Requisitos y los programas de Calificación no tienen ficha propia). Es lo que usa el panel de trazas y lo que se puede pegar en un mensaje.

### Conexiones: impacto de un cambio y elementos sin conectar

En la pantalla inicial, **Conexiones** muestra cómo están cosidos los elementos concretos del proyecto (no los módulos): las trazas entre módulos y, dentro de cada módulo, lo que cuelga de cada elemento. Arriba dice de cuándo son los datos de cada módulo (en ámbar con más de 3 días). Solo lee; las trazas se siguen creando y retirando en el panel de cada ficha.

**Impacto de un cambio.** Se elige un elemento (o se llega con `conexiones.html?ref=<referencia>`) y aparece todo lo que quedaría afectado si cambia, agrupado por saltos y por módulo. Cada fila dice por dónde llega («← TAC-AIR cuelga de él», «← EPS-L1-001 por traza»), marca las trazas **por revisar** (uno de sus dos extremos cambió de versión desde que se confirmó; la marca dice cuál y se ve desde los dos lados, también desde el elemento que cambió) y enlaza a su ficha. Encima de la lista, el **recorrido**: columnas de izquierda a derecha (el elemento, lo directo, 2 saltos… hasta 6, según la profundidad), con una caja por elemento del color de su módulo; línea continua si llega por traza, discontinua si cuelga de él y naranja si está por revisar. En cada columna caben 11 cajas; lo demás se agrupa por módulo («+3 más en V&V») y está en la lista. Con el filtro de módulo se atenúan las cajas de los demás módulos, sin cortar el camino. **Pulsar una caja** (o llegar a ella con Tab e Intro) centra el recorrido en ese elemento; **← Volver a …** (o Atrás) vuelve al anterior, paso a paso.

- Las trazas cuentan en los dos sentidos.
- Dentro de un módulo solo cuenta lo que **cuelga** del elemento: si cambia un requisito padre, sus hijos y lo que cuelga de ellos; si cambia un sistema, sus requisitos; si cambia un nodo de la PBS, sus nodos hijos, sus hitos y los paquetes de Costes de sus actividades; si cambia un elemento de Calificación, sus elementos hijos y sus requisitos normativos; si cambia una familia del Roadmap, sus capacidades e hitos (y una infraestructura, sus ventanas y ensayos). Cambiar un hijo no afecta al padre.
- **Regla de parada**: desde un elemento al que se ha llegado por una traza no se salta a otros del mismo tipo que el de partida. Por ejemplo, del requisito X se llega a la actividad ACT-12 que lo verifica, pero no a los demás requisitos que verifica ACT-12.
- Se puede limitar la **profundidad** (1, 2, 3 saltos o todo) y filtrar por módulo.

**Sin conectar.** Elementos a los que les falta la conexión que deberían tener, con su recuento, filtros y **Exportar CSV**:

| Regla | Elemento | Le falta |
| --- | --- | --- |
| Sin verificar | Requisito | Una actividad de V&V |
| Fuera de la PBS | Requisito | Un nodo de la PBS |
| Nodo sin requisitos | Nodo de la PBS | Un requisito |
| Sin evidencia prevista | Requisito normativo | Una actividad de V&V |
| Elemento fuera de la PBS | Elemento de Calificación | Un nodo de la PBS |
| Actividad que no verifica nada | Actividad de V&V | Un requisito o un requisito normativo |
| Capacidad sin definir | Capacidad del Roadmap | Un requisito |

- La asignación a la PBS se **hereda del padre**: un requisito hijo de otro que está en la PBS no sale como «Fuera de la PBS».
- La verificación **sube desde los hijos**: un requisito padre cuenta como verificado si lo están todos sus hijos (igual un nodo de la PBS para «Nodo sin requisitos»).
- Una regla no se comprueba si el proyecto no tiene datos de alguno de sus módulos (sin V&V no hay «Sin verificar»); la página lo dice.
- Los requisitos eliminados o rechazados no cuentan.

Los paquetes de Costes solo aparecen a quien tiene acceso a Costes, y sin importes.

### Sugerencia de evidencia (V&V → Calificación)

Si una actividad de V&V enlazada con un requisito normativo cumple (OK, con desviación o con concesión), Calificación muestra: «V&V: ACT-12 cumple. Este requisito normativo puede pasar a Evidencia emitida». No cambia solo: el Responsable de Calificación lo confirma con **Marcar «Evidencia emitida»**.

### Vínculo Requisitos ↔ V&V

Es la relación más estrecha. V&V trabaja siempre sobre los requisitos del módulo Requisitos del mismo proyecto:

- Los requisitos nuevos o cambiados en Requisitos llegan solos a V&V. Los cambiados aparecen en V&V como «por revisar» y sus resultados como **Re-verificar**; los retirados, aparte, para confirmar la retirada.
- Los criterios definidos en Requisitos se copian a las actividades.
- V&V sugiere el estado VV de cada plan de verificación y el Revisor de Requisitos lo confirma.
- **Petición de verificación** (Requisitos → V&V) y **Solicitud de cambio** (V&V → Requisitos) van por el buzón (sección 5).

### Resúmenes públicos

Cada módulo publica un resumen de solo lectura en la carpeta del proyecto (por ejemplo `vv/resumen.json`): estados de actividades y ejecuciones, avance de la PBS, estado de la base de calificación. Los demás módulos lo usan para mostrar el estado de un objeto enlazado sin abrir sus datos.

### Quién depende de quién

Si un módulo no tiene datos en el proyecto, los demás funcionan igual: solo falta lo que él aporta.

| Módulo | Toma datos de | Para qué |
| --- | --- | --- |
| Requisitos | V&V | El estado de verificación de cada requisito y la matriz |
| V&V | Requisitos | Los requisitos que se verifican y sus criterios |
| Planificación | — | No necesita a ningún otro módulo. De la pantalla inicial toma el equipo y los proveedores |
| Calificación | Planificación, V&V | Su árbol de producto, desde la PBS, y la sugerencia de evidencia |
| Roadmap | Requisitos, V&V, Planificación, Calificación | Crear nodos, ensayos, capacidades e hitos con **Añadir desde…** y sus datos reales |
| Costes | Planificación | La EDT, las fechas, el calendario, las líneas base, la ruta crítica y los subcontratos con su PO |
| Cuadro de mando | Todos | Indicadores y alertas |

Una traza se puede crear entre cualquier par de módulos que publiquen objetos, dependan o no uno del otro.

## 11. Trabajo en equipo

Varias personas trabajan a la vez sobre la misma carpeta y Vértice evita que una pise el trabajo de otra sin aviso. Cada módulo lo hace a su manera, según cómo guarda sus datos:

| Módulo | Qué se guarda | Si dos personas cambian lo mismo a la vez |
| --- | --- | --- |
| Requisitos | Un documento con todos los requisitos | Si tocan campos distintos, se combinan. Si tocan el mismo, el cambio que llega después va a **Conflictos** con las dos versiones para elegir |
| Usuarios y ficha del proyecto | Un documento cada uno | Igual que Requisitos |
| Planificación | La PBS del proyecto | Si tocan elementos distintos, se combinan. Si tocan el mismo, se mantiene la versión publicada antes y la otra queda en **Conflictos** |
| V&V | Un fichero por actividad, ejecución, NC… | Se mantiene la versión de quien guardó antes; la otra se guarda aparte y se avisa |
| Calificación | Un fichero por programa, catálogo, reglas… | Un programa lo edita una persona a la vez. Si aun así coinciden dos guardados, uno se guarda y el otro ve «Otro usuario ha cambiado los datos» y recarga |
| Roadmap | El escenario | Se guarda el primero; el otro recibe un aviso, la página se recarga y tiene que repetir su último cambio |
| Costes | Un documento con tasas, presupuesto y costes reales | Cada cambio se aplica sobre la última versión guardada, así que los de datos distintos se suman. En el mismo dato vale el último |
| Cuadro de mando | Solo sus umbrales | Vale el último |

### Estado de sincronización

El aviso de la cabecera de cada módulo dice si está sincronizado, guardando, con cambios pendientes, sin conexión o con conflictos. Al pulsarlo se abre el detalle: carpeta, usuario, última lectura, conflictos y, si las hay, copias en conflicto creadas por OneDrive. En V&V incluye un **Diagnóstico** para soporte.

### Resolver un conflicto

1. Pulsa el aviso de la cabecera o abre la pestaña **Conflictos** del módulo.
2. Compara tu versión con la otra.
3. Elige una de las dos o rehaz tu cambio sobre la versión actual.

Nada se pierde mientras no se resuelve: tu versión queda guardada aparte.

### Sin conexión

Se puede seguir trabajando. Los cambios se guardan en el equipo y se publican al volver, con reintentos. Cada cambio lleva un identificador, así que un reintento no lo duplica.

### Solo lectura

Ves un módulo en solo lectura cuando no tienes rol en él, cuando tu rol no permite editar (por ejemplo, Revisor en Planificación) o cuando otra persona está editando ese programa de Calificación. En solo lectura puedes navegar, buscar, exportar lo que el módulo permita y comentar en el buzón.

### Copias de seguridad

- **Requisitos**: una copia por publicación (las últimas 300) y una diaria; el Administrador restaura desde **Copias**.
- **V&V**: copias automáticas y manuales en **Datos**.
- **El proyecto entero**: el paquete `.vertice` (sección 12).

Además, conviene mantener las copias de SharePoint y dar permiso de escritura en la carpeta solo a quien use Vértice.

## 12. Paquete .vertice

Un paquete `.vertice` es un único fichero con el proyecto entero: todos los módulos, los usuarios y roles, los mensajes y las trazas. Sirve para copias de seguridad, traslados a otra carpeta o a otra organización, y archivo.

### Exportar

1. En la pantalla inicial, pulsa **Exportar…** en el bloque «Copia completa». Pueden hacerlo el superusuario y el Administrador de Requisitos.
2. Opcional: marca **Incluir el historial** (revisiones anteriores de los documentos y del registro de usuarios). Ocupa más.
3. Pulsa **Exportar** y elige dónde guardarlo.

El paquete lleva un hash por fichero, la versión de Vértice que lo creó, quién lo exportó y cuándo. No lleva los conflictos pendientes de V&V: resuélvelos antes de exportar.

### Importar

1. En la pantalla inicial, pulsa **Importar…** en el bloque «Copia completa» y elige el fichero.
2. Vértice lo comprueba antes de escribir nada: formato, hashes e integridad de cada parte. Si todo es correcto, muestra el proyecto, quién lo exportó y cuándo, y cuántas personas, mensajes, trazas y ficheros trae.
3. Elige la **carpeta de destino**.
   - Si está vacía, se importa ahí.
   - Si ya tiene un proyecto, solo su superusuario puede reemplazarlo, marcando la casilla. Antes se hace una copia de la carpeta (`<carpeta>-copia-<fecha>`).
4. Pulsa **Importar**. El proyecto importado pasa a ser el proyecto activo.

Cada módulo comprueba su parte al importar. Un paquete con un fichero alterado se rechaza y se explica qué parte falla.

## 13. Roles y permisos

Cada módulo tiene los mismos cuatro roles, que se asignan en la pantalla inicial › Usuarios y roles. Lo que significa cada uno depende del módulo:

| Módulo | Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- | --- |
| Requisitos | Sistemas, configuración, copias, migración y roles de Requisitos | Aprueba formalmente, reabre aprobados y cierra baselines | Crea, edita y propone requisitos y planes VV; responde a las solicitudes de V&V | Revisa, acepta o rechaza; valida derivaciones y confirma el estado VV |
| V&V | Configuración (niveles, parámetros, plantillas), funciones de ensayo y roles de V&V | Aprueba y decide: cierres, concesiones y conformidad | Actividades, campañas, ejecuciones y NC; atiende las peticiones de verificación | Revisión independiente de ejecuciones y NC |
| Planificación | Calendario, parámetros y roles de Planificación | Aprueba la planificación; edita toda la PBS | Edita la PBS: productos, tareas, hitos, recursos, contrataciones y subcontratación | Revisa la planificación; no edita |
| Calificación | Catálogo, reglas, estados, métodos y roles de Calificación | Aprueba la base y congela sus baselines | Propone y edita la base de cada elemento, métodos, justificaciones y evidencias | Revisa la base y sus justificaciones; no edita |

**Cuadro de mando**: solo dos roles, el Administrador (configura el cuadro y asigna sus roles) y **Dirección** (consulta los indicadores y las alertas); nadie edita.

**Roadmap**: el Administrador configura el escenario y asigna sus roles; el Responsable aprueba el escenario y las decisiones de ruta; el Técnico carga y edita familias, nodos, dependencias, decisiones, capacidades e incrementos; el Revisor revisa sin editar.

**Costes**: solo dos roles, el Administrador (ajustes, cifrado del fichero y roles) y el Responsable (carga las tasas y edita el presupuesto). No admite «solo lectura».

Reglas generales:

- **Superusuario**: administra todos los módulos, la ficha del proyecto y los demás superusuarios. Siempre queda al menos uno.
- **Administrador**: configura y asigna los roles de su módulo. Por serlo no aprueba contenido.
- **Responsable**: puede editar, pero no aprueba lo que ha editado él mismo (separación de funciones).
- **Revisor**: no edita lo que revisa.
- **Sin rol**: el módulo no se ve, salvo que se conceda «solo lectura» (consulta y comentarios en el buzón).
- **Exportar el proyecto completo**: superusuario y Administrador de Requisitos.
- **Responsable de un producto** (Planificación): edita ese producto aunque no tenga rol en el módulo.

### Funciones de ensayo (V&V)

No dan permisos sobre los datos: dicen quién firma cada paso de una ejecución, asiste al briefing o figura en el informe. Pueden ser personas sin acceso a Vértice.

| Función | Qué firma o hace |
| --- | --- |
| Chief Engineer | Firma la asignación de funciones; reabre ejecuciones cerradas; cierra NC |
| Responsable del ensayo | Registra la configuración; firma desviaciones, anomalías y la ejecución |
| Ingeniería de ensayos | Elabora procedimientos, congela criterios, evalúa resultados y es responsable de las acciones de NC |
| Jefatura de V&V (aprobación) | Aprueba procedimientos y criterios |
| Director de ensayo en vuelo | Briefing y debriefing |
| Inspección de mantenimiento y Piloto | Inspección previa al vuelo |
| Revisión independiente | Revisión final, distinta del Responsable del ensayo |
| Calidad | Emite las NC; puede ser obligatoria para reabrir |
| Seguridad de vuelo, Telemetría | Figuran en el briefing y en el informe |
| Gestor de claves | Gestiona las claves de firma de los firmantes |

Qué funciones firman una ejecución concreta depende de los documentos de su checklist; la ficha de la ejecución lo indica.

## 14. Atajos de teclado y accesibilidad

Todo Vértice se puede usar sin ratón.

| Atajo | Dónde | Qué hace |
| --- | --- | --- |
| R, V, P, C, O, S, U | Pantalla inicial | Entra en Requisitos, V&V, Planificación, Calificación, Roadmap, Costes o Cuadro de mando |
| Ctrl K (⌘K en Mac) | Cualquier módulo | Abre el buscador |
| / | Fuera de un campo de texto | Abre el buscador |
| ↑ ↓, Intro, Esc | Buscador | Elegir, abrir y cerrar |
| Tab, Mayús+Tab | Cualquier pantalla | Ir al siguiente o anterior elemento activo |
| Intro o Espacio | Sobre un botón, tarjeta, fila o nodo | Activarlo |
| Esc | Diálogos y fichas | Cerrar el diálogo, el asistente, el documento o la ficha abierta |
| Ctrl S | Requisitos, editando un requisito | Guardar |
| 1, 2, 3, 4 | V&V, en el estado de un punto del checklist | Pendiente, OK, KO o N/A |
| Intro | V&V, en una fila de actividad o una celda de la matriz | Abrir la actividad o la celda |
| Ctrl+Mayús+D | Planificación | Abrir la validación de datos |

Accesibilidad:

- El foco del teclado siempre se ve.
- Todos los campos tienen nombre para los lectores de pantalla.
- Vértice sigue el tema claro u oscuro del sistema, con contraste suficiente en los dos.
- Una prueba automática recorre la pantalla inicial y todos los módulos en cada versión para comprobar el uso con teclado y los nombres de los campos.

## 15. Solución de problemas y preguntas frecuentes

| Problema | Qué hacer |
| --- | --- |
| Windows avisa con SmartScreen al instalar | Los instaladores no están firmados: **Más información › Ejecutar de todas formas** |
| macOS no deja abrir la app o dice que «está dañada» | **Ajustes del Sistema › Privacidad y seguridad › Abrir igualmente**; si sigue, en Terminal: `xattr -dr com.apple.quarantine "/Applications/Vértice.app"` |
| En macOS la cabecera dice «no se puede leer» | Da permiso a Vértice en **Privacidad y seguridad › Archivos y carpetas** (o Acceso total al disco) y vuelve a abrirla |
| Vértice pide «Acceso a una carpeta» | Por seguridad, la app de escritorio solo lee y escribe en las carpetas que eliges con **Elegir…** o que confirmas en ese aviso. Sale una vez por carpeta: al abrir un proyecto de una versión anterior o una carpeta escrita a mano. Acepta solo si es la carpeta del proyecto que quieres abrir |
| Un adjunto no se abre: «no abre programas ni scripts» | Vértice no abre ejecutables (`.exe`, `.bat`, `.ps1`, `.sh`, `.app`…) ni ficheros fuera de la carpeta del proyecto. Los enlaces a rutas de red o locales piden confirmación antes de abrirse |
| Veo todo en solo lectura | No tienes rol en ese módulo, tu rol no edita o tu cuenta no está en el registro. Pídeselo al administrador del módulo o al superusuario |
| Un compañero no ve mis cambios | Espera a que OneDrive sincronice (normalmente menos de un minuto). Comprueba el estado en la cabecera y que la carpeta está en «Mantener siempre en este dispositivo» |
| Un usuario no ve los datos de V&V | En la web de SharePoint, comprueba que `vv/vertice/proyectos` tiene ficheros. En su equipo, pulsa el aviso de la cabecera de V&V › **Diagnóstico** |
| Aparecen ficheros `…-NOMBRE-EQUIPO.json` | Son copias en conflicto de OneDrive. Vértice no las usa y las lista en el estado para que las borres |
| Tengo cambios en Conflictos | Abre la pestaña o el aviso de la cabecera, compara las dos versiones y elige (sección 11) |
| «Ejecución cerrada y firmada» al intentar cambiarla | Está bloqueada. Solo el Chief Engineer puede reabrirla, con motivo y firma |
| «Solo lectura: el programa lo está editando…» en Calificación | Otra persona lo edita. Espera o, si sabes que ha dejado de trabajar, **Tomar el control** |
| Resultados en «Re-verificar» | Cambió el requisito o el criterio después de ejecutar. Revisa y repite la ejecución si hace falta |
| El copiloto no detecta modelos | Comprueba que el servidor local está en marcha, que la dirección es la correcta y, en la app de escritorio, `OLLAMA_ORIGINS` (sección 9) |
| No puedo exportar el proyecto completo | Solo lo hacen el superusuario y el Administrador de Requisitos |
| Dos identificadores que solo cambian en mayúsculas | Evítalo: Windows no distingue `SYS-01` de `sys-01` en los nombres de fichero |

**No veo un módulo en la pantalla inicial.** No tienes rol en él ni solo lectura. Pide acceso al superusuario o al administrador de ese módulo; en cuanto lo asigne, aparece sin reinstalar nada.

### Preguntas frecuentes

**¿La aprobación de un requisito es una firma digital?** No. Se registra con tu cuenta de Windows, que no es una firma personal. En V&V, en cambio, las ejecuciones se firman con la clave de cada firmante; y si se exige firma cualificada, con un certificado reconocido.

**¿Se puede editar la carpeta del proyecto a mano?** No se debe. Los registros van encadenados por hash, así que Vértice detecta las ediciones externas y avisa; en el registro de usuarios, además, no las aplica (valen los permisos registrados). La cadena no es una firma: quien tenga escritura en la carpeta y conozca el formato podría rehacerla. La protección real es dar escritura solo a quien usa Vértice.

**¿Cómo paso un proyecto a otra carpeta u organización?** Con el paquete `.vertice` (sección 12).

**¿Los datos salen del equipo al usar el copiloto?** No. Solo se conecta a servidores en tu propio equipo.

**¿Qué pasa si me quedo sin conexión?** Sigues trabajando; al volver se publican tus cambios y se avisa de los conflictos.

## 16. Glosario

| Término | Significado |
| --- | --- |
| Actividad | En V&V, un ensayo, análisis, inspección o demostración que verifica requisitos. En Planificación, cada barra del Gantt |
| Aplicabilidad | Si un requisito normativo aplica, no aplica o aplica adaptado (*tailoring*) a un elemento |
| Base de calificación | Conjunto de requisitos normativos aplicables a un sistema, con su método de cumplimiento y estado |
| Baseline | Foto congelada de los requisitos aprobados o de una base de calificación, que no cambia |
| Campaña | Grupo de ejecuciones de V&V de un periodo |
| Concesión | Aceptar un resultado que no cumple («usar tal cual»), mediante una NC |
| Conflicto | Dos cambios simultáneos sobre el mismo dato; Vértice guarda los dos y pide elegir |
| Criterio | Umbrales numéricos de un requisito o actividad: objetivo, aceptable y límite |
| EDT | Estructura de descomposición del trabajo: los nodos de la PBS y sus actividades, numerados como en Microsoft Project |
| EARS | *Easy Approach to Requirements Syntax*: patrón de redacción de requisitos en inglés (While, When, Where, If-then, shall) |
| Ejecución | Una vez que se realiza una actividad de V&V, con su checklist, medidas, evidencias y firmas |
| Enlace directo | Dirección con `?ir=<referencia>` que abre un objeto en su módulo |
| Firma cualificada | Firma del informe con un certificado reconocido, exigida a algunas actividades |
| Función de ensayo | Papel en una ejecución de V&V (Chief Engineer, Piloto, Calidad…); no da permisos |
| Hito | Fecha clave de un nodo de la PBS |
| MC0–MC9 | Métodos de cumplimiento de Calificación (declaración, revisión de diseño, análisis, ensayos…) |
| MOC | *Means of Compliance*: medio de cumplimiento del plan de verificación de un requisito (0 a 9) |
| Motor | La parte común de Vértice: proyecto, usuarios, cabecera, buzón, trazas y paquete |
| NC | No conformidad: un incumplimiento registrado, con nivel, disposición y cierre |
| Nodo | Elemento del árbol de producto (PBS): producto, sistema, subsistema, componente |
| Paquete `.vertice` | Fichero con el proyecto entero, para copias y traslados |
| PNR | Punto de no retorno: fecha a partir de la cual una decisión de Roadmap ya no se puede cambiar |
| PO | Número de pedido de un subcontrato; une Planificación con Costes |
| PBS | *Product Breakdown Structure*: árbol de producto |
| Por revisar | Traza o requisito cuyo otro extremo cambió después de enlazarlo |
| Programa | En Calificación, una base de calificación completa |
| Proyecto activo | El proyecto elegido en la pantalla inicial, sobre el que trabajan todos los módulos |
| Re-verificar | Estado de un resultado cuyo requisito o criterio cambió después de ejecutar |
| Requisito normativo | Requisito de una norma (DO-178C, MIL-STD-810H…) aplicado a un elemento |
| Rol | Administrador, Responsable, Técnico o Revisor en un módulo; decide qué puedes hacer |
| Superusuario | Quien administra todos los módulos y la ficha del proyecto |
| SWaP | *Size, Weight and Power*: márgenes de volumen, masa y potencia |
| Traza | Enlace entre objetos de módulos distintos (requisito, nodo, actividad, requisito normativo) |
| TRL | *Technology Readiness Level*: nivel de madurez tecnológica de un nodo |
| Vista V | Representación en V de los niveles de requisitos y las actividades que los verifican |
