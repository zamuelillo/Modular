# Vértice 2.0

Plataforma de ingeniería para prototipos de sistemas aéreos no tripulados: un **motor común** y **siete módulos** que trabajan sobre la misma carpeta de proyecto (en red o en este navegador, en la demostración). Al abrirla se elige el módulo:

| Tecla | Módulo | Qué hace |
| --- | --- | --- |
| R | **Requisitos** | Redacción EARS, criterios y márgenes SWaP, revisión y aprobación por rol, baselines ([README](app/modulos/requisitos/README.md)) |
| V | **V&V** | Trazabilidad de la verificación y la validación: actividades, ejecuciones, firmas, no conformidades, campañas |
| P | **Planificación** | Árbol de producto (PBS) con tareas e hitos, avance técnico, Gantt, recursos, contrataciones y subcontratación ([README](planificacion/README.md)) |
| C | **Calificación** | Bases de calificación: normas aplicables a cada elemento, métodos de cumplimiento, matriz, baselines, copiloto con IA local ([README](calificacion/README.md)) |
| O | **Roadmap** | Estrategia convergente (SinerMap simplificado, sin costes): familias de producto, nodos tecnológicos compartidos, decisiones con punto de no retorno y rutas, capacidades e IOC, roadmap de incrementos e impacto de fallos y retrasos ([README](app/modulos/roadmap/README.md)) |
| S | **Costes** | Tasas, presupuesto por actividad sobre la EDT de Planificación, costes reales, subcontratos y cuadro de control ([README](app/modulos/costes/README.md)) |
| U | **Cuadro de mando** | Para Dirección: indicadores y alertas de todos los módulos, solo lectura ([README](app/modulos/cuadro/README.md)) |

Hay dos módulos más en el repositorio, **sin activar**: no salen en la aplicación. Son [Configuración](configuracion/README.md) (árbol de configuración y balance SWaP) y [Arquitectura](arquitectura/README.md) (vistas NAFv4.1).

Lo común lo pone el motor: **el proyecto gobierna** (ficha, usuarios y roles de todos los módulos desde la pantalla inicial, con roles estándar Administrador, Responsable, Técnico y Revisor), la **misma cabecera** en todos (✉ buzón de mensajes entre módulos, Tutorial, Buscar con Ctrl K, Cambiar perfil), las **trazas** entre objetos de módulos distintos (requisito ↔ nodo de la PBS ↔ requisito normativo ↔ actividad de V&V, con enlaces directos y avisos si algo cambia), el paquete **`.vertice`** con el proyecto entero y la **política de seguridad**. Con «Entrar siempre con este perfil en este equipo» se salta la pantalla inicial.

Manual de usuario del motor y de cada módulo en [docs/manual-usuario.md](docs/manual-usuario.md) y un manual por módulo, con su relación con los demás, en [docs/manuales/](docs/manuales/README.md); cómo se conectan los módulos desde el punto de vista del uso en [docs/arquitectura-uso.html](docs/arquitectura-uso.html). Novedades por versión en [CAMBIOS.md](CAMBIOS.md).

## Estructura: motor + módulos

Modular organiza Vértice como un **motor común** y **módulos**. Los siete módulos están siempre activos y van en un solo instalador.

```
app/
  inicio.html, usuarios.html   páginas del motor: pantalla inicial y «Usuarios y roles» (index.html redirige a inicio.html)
  motor/
    modulos.js                 lo que el motor sabe de los módulos, leído de sus manifiestos
    proyecto.js                proyecto activo, registro de usuarios y roles, paquete .vertice, demostración
    mensajes.js, enlaces.js    buzón entre módulos y trazas entre sus objetos
    buzon.js, inicio.js, v-usuarios.js   interfaz del buzón, la pantalla inicial y «Usuarios y roles»
    almacen/                   io.js, documento.js (JSON con bloqueo) y coleccion.js (un sobre por elemento)
    interfaz/                  cabecera común, buscador (Ctrl K), tutorial e iconos
  modulos/
    indice.js                  índice generado de los manifiestos (herramientas/indice-modulos.py)
    <id>/modulo.json           manifiesto del módulo
    <id>/js/motor.js           ganchos para el motor (crear su parte, demo, información, paquete)
    <id>/js/publico.js         API pública de solo lectura para los demás módulos
    requisitos/, vv/, planificacion/, calificacion/, roadmap/, costes/, cuadro/   (V&V: módulos ES con entrada js/vv.js)
  vendor/                      librerías de exportación compartidas
motor/almacen/                 almacén en Rust (bloqueo y publicación condicionada en la carpeta de red)
escritorio/                    app de escritorio Tauri 2 (Windows y macOS)
planificacion/                 fuentes, pruebas y compilación de Planificación (genera app/modulos/planificacion/index.html)
calificacion/                  herramientas de estilos de Calificación (Tailwind)
configuracion/, arquitectura/  módulos traídos y sin activar, con sus pruebas
herramientas/                  Redactor de requisitos, demo, índice de módulos y generador de módulos
tests/                         pruebas automatizadas (motor, cada módulo y navegador)
```

Pruebas: `npm run pruebas` (lógica); `npm ci && npm run e2e` (en navegador, cuatro ficheros a la vez, unos 10 minutos: pantalla inicial, todos los módulos, roles, trazas, buscador, «Añadir desde…», paquete, inyección y los flujos de V&V); `npm run e2e:humo` es el grupo rápido (unos 4 minutos: módulos, roles, inyección, buscador, trazas y Cuadro); Planificación tiene las suyas en `planificacion/` (`./run-tests.sh`). Todas juntas se ejecutan también en Codemagic, en el workflow `pruebas` de `codemagic.yaml` (web de Codemagic › Start new build, o `CM_TOKEN=… CM_APP=… node herramientas/codemagic.mjs pruebas`), sin gastar minutos de GitHub Actions.

### Seguridad

Todas las páginas y la app de escritorio llevan la misma **política de seguridad de contenido** (`app/motor/politica-seguridad.txt`, aplicada con `herramientas/aplicar-csp.py`): solo scripts y estilos de la propia app, ninguna librería ni conexión externa (salvo servidores locales, para la IA local del copiloto), sin objetos incrustados ni marcos. Las librerías de exportación van en `app/vendor/`. Una prueba en navegador escribe cargas de inyección en todos los campos que llegan de la carpeta compartida y comprueba que ninguna se interpreta como HTML. Demo web: `python3 herramientas/empaquetar-demo.py` (genera `dist/demo`).

### Escrituras simultáneas

Varios usuarios trabajan a la vez sobre la misma carpeta del proyecto (SharePoint sincronizado o carpeta de red). Todos los módulos guardan con las primitivas del motor (`app/motor/almacen/`), aunque con tres formas de usarlas:

| Módulo | Qué se guarda | Cómo se evita pisar a otro | Si hay conflicto |
| --- | --- | --- | --- |
| Requisitos, usuarios y ficha del proyecto | Un documento oficial (`requisitos.json`, `usuarios.json`, `proyecto.json`) | `SincronizadorDocumento` (Requisitos) o `conBloqueo` (usuarios y ficha): bloqueo con caducidad, lectura de la versión oficial, fusión a tres bandas y publicación condicionada a la revisión. Cada cambio es una operación con id: reintentar no duplica | El cambio en conflicto queda pendiente con las dos versiones para resolverlo; el resto se publica |
| Planificación | La PBS del proyecto (`pbs/pbs.json`) | La misma idea con código propio (`planificacion/src/js/22-vertice.js`): bloqueo `pbs.json.lock`, revisión y fusión por elemento | Se mantiene la versión publicada y el conflicto se lista en el estado de la PBS |
| V&V | Un sobre por elemento (`vv/vertice/…`: actividades, ejecuciones, NC, firmantes…) | Colección del motor (`abrirColeccion`): cada sobre lleva su versión; antes de escribir se compara con la leída. Encima, la cola de guardado de V&V (heredada de 1.x) | La versión propia va a `vertice/conflictos/` y se avisa; la otra se conserva |
| Calificación | Un fichero por objeto (`calificacion/programas/<id>.json`, catálogo, reglas…) | `conBloqueo` por fichero (`<fichero>.lock`): comprobar que nadie lo cambió desde la última lectura y escribir es una sola operación | Se avisa, se recarga la última versión y el último cambio propio no se guarda |

`tests/e2e/concurrencia.test.mjs` comprueba que dos guardados simultáneos en Calificación acaban en un guardado y un conflicto. Las pruebas del almacén en Rust (`motor/almacen`) comprueban el bloqueo entre procesos. Pendiente, cuando compense:
- **Planificación** podría usar `SincronizadorDocumento` en vez de su copia del mecanismo. Desde la 2.0.35 su código solo vive aquí (sin versión independiente), así que es un cambio en un solo sitio.
- **V&V** podría apoyarse solo en la colección del motor (su opción `pendiente`) y quitar su cola propia.

### Contrato de un módulo

El motor no tiene nada escrito sobre ningún módulo: lo saca de su `modulo.json` (versión 3):

| Campo | Para qué |
| --- | --- |
| `nombre`, `descripcion`, `icono`, `orden`, `entrada`, `tarjeta.puntos` | Tarjeta de la pantalla inicial y cabecera. La tecla sale sola: la primera letra del nombre que no use un módulo anterior |
| `datos` | Su carpeta dentro del proyecto |
| `roles`, `ayudaRoles` | Con qué id guarda el módulo cada uno de los cuatro roles estándar y qué significan en él |
| `funciones`, `ayudaFunciones` | Funciones propias que no dan permisos (V&V: funciones de ensayo, quién firma cada paso) |
| `registro` | Claves en el registro de usuarios (`u[clave]` roles, `u[claveFunciones]` funciones), si van siempre en la foto firmada, si las funciones admiten personas sin acceso, el catálogo ampliable de funciones y, para registros anteriores, cómo deducir los roles de las funciones |
| `mensajes`, `atienden` | Tipos de mensaje que envía (y a qué módulo) y roles que atienden los que recibe |
| `trazas` | Prefijo para nombrar sus objetos en los enlaces (`req:EPS-L1-001`, `vv:ACT-12`, `plan:TAC-AIR`, `cal:<programa>/<id>`); con el gancho `objetosTrazables` el módulo dice qué objetos se pueden enlazar, y `?ir=<referencia>` abre su página en uno |
| `resumen` | Resumen público de solo lectura que publica. Su «generado» es la fecha de los datos del módulo que enseñan el Cuadro de mando, el panel de trazas y Conexiones (en ámbar con más de 3 días); un módulo sin resumen la da con el gancho `fechaDatos` (Requisitos y Roadmap: el «actualizado» de su documento) |
| `marcadores`, `paquete`, `navegador` | Qué indica que hay datos, qué va en el paquete `.vertice` (y qué documentos llevan revisión), almacenes del navegador |
| `ganchos`, `publico` | `js/motor.js` y `js/publico.js` |
| `demo` | Roles de los usuarios de demostración |

Reglas, comprobadas por las pruebas: el motor no importa código de los módulos (solo `modulos/indice.js`); un módulo nunca lee las carpetas de otro y de otro módulo solo importa su `publico.js`; se comunican por mensajes, enlaces y resúmenes públicos.

### Roles

Además del **superusuario**, que administra todos los módulos (y el nombre del proyecto), cada módulo tiene los mismos cuatro roles:

| Rol | Qué hace |
| --- | --- |
| Administrador | Configura el módulo y asigna sus roles y funciones. No aprueba contenido por serlo |
| Responsable | Aprueba y decide: cierra, acepta y da la conformidad. Puede editar, pero no aprueba lo que ha editado |
| Técnico | Crea y edita el contenido y responde a los mensajes que le llegan |
| Revisor | Revisa y da el visto bueno intermedio (revisión independiente). No edita lo que revisa |

Sin rol en un módulo se ve en solo lectura y se puede comentar. V&V tiene además **funciones de ensayo** (Chief Engineer, Responsable del ensayo, Piloto, Calidad, Gestor de claves…), que no dan permisos: dicen quién firma cada paso de una ejecución o asiste al briefing, y pueden ser personas sin acceso. Todo se asigna en la pantalla inicial, dentro del proyecto, y lo aplican los módulos.

### Añadir un módulo

```
python3 herramientas/nuevo-modulo.py planificacion --nombre "Planificación" --prefijo plan --icono calendario
```

Crea `app/modulos/planificacion/` (manifiesto, página con la cabecera, el buscador y el tutorial comunes, un documento propio con bloqueo, ganchos, API pública y README) y regenera el índice. No toca el motor: la pantalla inicial, «Usuarios y roles», el buzón, el registro, la demo y el paquete lo incluyen solos. Tras cambiar un `modulo.json`: `python3 herramientas/indice-modulos.py`.

Un módulo puede preguntar algo al crear el proyecto: en su `modulo.json`, `"opcionesCrear": [{ "clave", "nombre", "ayuda", "valores": [["id", "Texto"]] }]`. «Nuevo proyecto» lo pregunta, no deja crear sin responder y pasa lo elegido al gancho `crear` del módulo en `opciones`.

Cada persona instala la app en su equipo. Todos trabajan sobre la **misma biblioteca de SharePoint**, sincronizada en cada equipo con OneDrive. Vértice guarda un JSON por elemento (requisito, actividad, ejecución, NC, firmante), detecta los cambios de los demás cada 3 segundos y nunca sobrescribe el trabajo de otro: si dos personas cambian lo mismo a la vez, la segunda ve su versión en **Conflictos** para aplicarla o descartarla.

### 1. Preparar SharePoint (una vez)

1. Crea una biblioteca de documentos, por ejemplo `Vertice-datos`, en el sitio del equipo.
2. Da permiso de **edición** a los usuarios de Vértice (menos de 10).
3. Cada usuario abre la biblioteca en el navegador y pulsa **Sincronizar** (o «Agregar acceso directo a Mis archivos»). Aparece como carpeta en el Explorador o en el Finder.
4. Recomendado: clic derecho en la carpeta › **Mantener siempre en este dispositivo**, para que OneDrive no deje los ficheros solo en la nube.

### 2. Compilar los instaladores

Windows y macOS se compilan en GitHub Actions (gratis con el repositorio público); macOS también se puede compilar en Codemagic (`codemagic.yaml`). Necesitas una cuenta de GitHub y, para Codemagic, otra allí (ambas gratuitas).

1. Crea un repositorio privado y sube el contenido de esta carpeta (`app/`, `escritorio/`, `.github/`, `codemagic.yaml`).
2. En Codemagic, añade la aplicación desde GitHub con `codemagic.yaml` como configuración. Codemagic no compila solo con cada push o pull request: las compilaciones se piden desde su web (**Start new build** y el workflow), desde el paso 4 o con `herramientas/codemagic.mjs`.
3. En GitHub, **Settings › Secrets and variables › Actions**, crea `CODEMAGIC_API_TOKEN` (Codemagic › Teams › Personal Account › Integrations › Codemagic API) y `CODEMAGIC_APP_ID` (el identificador de la URL `codemagic.io/app/<id>`).
4. En el repositorio, **Actions** y el workflow que haga falta (cada uno se lanza por separado, a mano con **Run workflow** o con una etiqueta `v*` los de GitHub):
   - **Escritorio · Windows**: `.msi`, `.exe` y la prueba de concurrencia (artefacto **Vertice-Windows**).
   - **Escritorio · macOS**: `.dmg` universal en un Mac de GitHub, gratis con el repositorio público (artefacto **Vertice-macOS**).
   - **Escritorio · macOS (Codemagic)**: el `.dmg` en Codemagic, o su batería de pruebas (elige `tauri-macos-build` o `pruebas`); necesita los secretos del paso 3 y gasta minutos de Codemagic.
5. Al terminar, descarga el artefacto de la ejecución en GitHub (**Vertice-Windows** o **Vertice-macOS**); en la de Codemagic, el resumen enlaza a su compilación, donde está el `.dmg` (para Intel y Apple Silicon).

**Si GitHub se queda sin minutos**, macOS se compila en Codemagic lanzándolo desde su web o con `CM_TOKEN=… CM_APP=… node herramientas/codemagic.mjs tauri-macos-build`, y Windows se puede compilar a mano siguiendo [escritorio/COMPILAR-WINDOWS.md](escritorio/COMPILAR-WINDOWS.md).

Para compilar en local: Node 22, Rust y, en Windows, las herramientas de compilación de Visual Studio (guía paso a paso en [escritorio/COMPILAR-WINDOWS.md](escritorio/COMPILAR-WINDOWS.md)); en macOS, Xcode Command Line Tools. Después `cd escritorio && npm install && npx tauri build`.

### 3. Instalar (versiones sin firmar)

- **Windows:** abre el `.exe` (instalación solo para el usuario, sin permisos de administrador) o el `.msi`. SmartScreen avisará: **Más información › Ejecutar de todas formas**.
- **macOS:** abre el `.dmg` y arrastra Vértice a Aplicaciones. La primera vez, macOS lo bloqueará: **Ajustes del Sistema › Privacidad y seguridad › Abrir igualmente**. Si dice que la app «está dañada», ejecuta en Terminal: `xattr -dr com.apple.quarantine "/Applications/Vértice.app"`.

Para quitar estos avisos hace falta firmar: certificado de firma de código en Windows y cuenta de desarrollador de Apple con notarización en macOS.

### 4. Primer uso

1. Abre Vértice y, en la pantalla inicial, pulsa **Nuevo** en «Proyecto»: elige la carpeta del proyecto (en la biblioteca sincronizada), nombre y código. Quien lo crea es superusuario y administrador de Requisitos. Para traer un proyecto entero, pulsa **Importar** y elige un paquete `.vertice`. En «Usuarios y roles» da de alta a los demás con su cuenta `DOMINIO\usuario` y sus roles en cada módulo.
2. Todos los módulos usan el proyecto activo. En **V&V**, la primera vez pulsa «Usar … para este proyecto» o «Crear un proyecto de V&V vacío»; queda vinculado y guardado en `vv/`. Si V&V ya tenía roles con personas, adóptalos en «Usuarios y roles».
3. Si la carpeta aún no tiene datos de V&V, al abrir V&V se copian solos: desde la copia `vv/proyecto.json` de Vértice 1.6 si la hay o, en el navegador, desde los proyectos guardados en él. Si no hay nada que copiar, el aviso «La carpeta del proyecto aún no tiene datos de V&V» permite cargar el ejemplo o crear un proyecto.
4. Los demás verán los cambios en unos segundos, más el tiempo que tarde OneDrive en sincronizar (normalmente menos de un minuto).

El aviso de la cabecera de V&V muestra «Carpeta del proyecto · sincronizado», «guardando…» o el número de conflictos. Pulsándolo se abre el estado: carpeta, usuario, última lectura, conflictos y copias en conflicto de OneDrive.

### 5. Estructura de la carpeta del proyecto

```
<carpeta del proyecto>/
  requisitos/requisitos.json   almacén de Requisitos (un documento con bloqueo, revisión e historial)
  usuarios/usuarios.json       usuarios y roles de todos los módulos
  vv/vertice/proyectos/<id>.json                 V&V: datos generales del proyecto
  vv/vertice/proyectos/<id>/<colección>/<id>.json  (requisitos, ensayos, ejecuciones, firmantes, ncs, eventos, copias)
  vv/vertice/conflictos/<fecha>-<equipo>.json   versiones no aplicadas por un conflicto
  vv/resumen.json              lo que V&V publica para los demás módulos
  mensajes/, enlaces/          buzón y asignaciones entre módulos
```

El almacén es del motor (`app/motor/almacen/`) y es el mismo en el escritorio y en el navegador: `documento.js` para los módulos con un JSON oficial (Requisitos, usuarios) y `coleccion.js` para los que guardan un fichero por elemento (V&V). En V&V cada fichero es un sobre `{k, v, por, ts, d}`: ruta lógica, versión, autor, fecha y datos. No edites estos ficheros a mano. El paquete `.vertice` lleva todo, incluidos los datos de V&V, sin los conflictos pendientes.

### 6. Si un usuario no ve los proyectos

1. Comprobad en la web de SharePoint que existe `vv/vertice/proyectos` en la carpeta del proyecto, con ficheros dentro: si no, OneDrive del primer equipo no ha subido los datos.
2. En el equipo que no los ve, pulsa el aviso de la cabecera › **Diagnóstico** y revisa «Datos en» y «contenidoCarpeta».
3. En macOS, si la cabecera dice «no se puede leer», da permiso a Vértice en Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas (o Acceso total al disco) y vuelve a abrirla.

### 7. Límites

- Los cambios de otros tardan lo que tarde OneDrive en sincronizar. Sin conexión se puede seguir trabajando; al volver, OneDrive sube los cambios y Vértice avisa de los conflictos que haya.
- Si OneDrive crea copias en conflicto (`…-NOMBRE-EQUIPO.json`), Vértice no las usa y las lista en el estado para que las borres.
- Windows no distingue mayúsculas en los nombres de fichero: no uses dos identificadores que solo se diferencien en mayúsculas (por ejemplo `SYS-01` y `sys-01`).

### 8. Redactar requisitos con el Redactor

`herramientas/redactor-requisitos.html` es una app ligera para escribir los requisitos antes de llevarlos a Vértice. Se abre directamente en Chrome o Edge; guarda solo, en el navegador, y si se le da una carpeta escribe un `.md` por requisito, listo para versionar.

- **EARS en inglés**: While / When / Where / If-then, sujeto, *shall*, acción y restricción (conector, ≤/≥, valor y unidad). La frase compuesta es el texto del requisito.
- **Criterios con el modelo de Vértice**: de la restricción y de cada margen SWaP sale un criterio con objetivo, aceptable y límite.
- **SWaP**: volumen, masa y potencia, con margen por madurez y reparto entre requisitos derivados.
- **source_node**: el requisito del que deriva (el padre en Vértice) o un nodo externo (PBS, ADR…, que va a «origen»).
- Diagrama de relaciones, manual y recorrido guiado.

Flujo:

1. En Vértice, **Configuración › Parámetros › Exportar configuración** e impórtala en el Redactor (niveles, subsistemas y criticidades del proyecto).
2. Para partir de lo que ya hay: **Datos › Exportar requisitos actuales** e **Importar CSV** en el Redactor.
3. En el Redactor, **Exportar a Vértice** genera `requisitos-vertice.csv`, `criterios-vertice.csv` y `presupuesto-swap.csv`.
4. En Vértice, **Datos › Importar requisitos (CSV)** con `requisitos-vertice.csv` y después **Datos › Criterios de aceptación de requisitos** con `criterios-vertice.csv`.

Los criterios se ven en la ficha del requisito y se copian a las actividades: al crearlas (también las «por definir»), o con **Traer de los requisitos** en el editor de la actividad. La primera vez que un requisito recibe criterios no cambia de revisión; si ya tenía y cambian, sube de revisión y sus ejecuciones quedan pendientes de re-verificación.

### 9. Pruebas

`npm run pruebas` ejecuta las pruebas de lógica; las demás, en «Estructura: motor + módulos». `tests/fixtures/redactor/` guarda ficheros generados por el Redactor: si cambia el formato de un lado, las pruebas lo detectan.
