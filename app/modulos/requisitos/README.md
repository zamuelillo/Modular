# Vértice · Requisitos

Perfil **Requisitos** de Vértice: al abrir Vértice se elige el perfil (Requisitos o V&V) en la pantalla inicial, y se puede cambiar desde la cabecera. Es un gestor de requisitos con un **único JSON oficial en una carpeta de red** y una copia local por usuario. Cada usuario trabaja en su copia; los cambios quedan pendientes y se publican en la carpeta. Si otro usuario publicó antes otra versión del mismo dato, se muestran ambas versiones para resolver el conflicto: nunca se sobrescribe. No necesita Entra ID ni ningún servicio interno.

```
app/inicio.html                 Pantalla inicial del motor: proyecto, usuario y módulos
app/modulos/requisitos/         Este módulo: interfaz web (módulos ES) y modulo.json. En un navegador funciona en modo demostración
app/motor/                      Motor común (proyecto, entrada y salida, usuarios, buzón, vínculo)
escritorio/                     App de escritorio (Tauri 2): incluye los comandos del almacén
motor/almacen/                  Rust (sin dependencias de interfaz): bloqueo, publicación condicionada, copias, identidad,
                                y el programa prueba-concurrencia para la prueba técnica
tests/requisitos/               Pruebas de Node: núcleo, sincronización entre varios clientes, migración y baselines
```

## Cómo funciona

**Carpeta del proyecto** (la misma para Requisitos, usuarios, V&V y mensajes)

```
<carpeta del proyecto>/
  requisitos/                 almacén de Requisitos
    requisitos.json           JSON oficial (revisión, sistemas, requisitos, relaciones, planes VV, revisiones, registro)
    requisitos.json.lock      bloqueo, solo mientras alguien publica (segundos)
    historial/                copia de cada revisión anterior (últimas 300) y diario/ con una por día
    informes/                 informes de migración
    prueba-concurrencia/      datos de la prueba técnica (se pueden borrar)
  usuarios/usuarios.json      registro de usuarios y roles de los dos módulos (con bloqueo e historial)
  vv/resumen.json             lo que publica V&V (ensayos, ejecuciones, NC, roles); en el escritorio, sus datos en vv/vertice/
  mensajes/                   buzón: peticiones, solicitudes de cambio, notas, respuestas y comentarios (un fichero por mensaje)
  enlaces/                    asignaciones actividad ↔ requisito (un fichero por asignación o retirada)
```

Un almacén antiguo, con `requisitos.json` en la raíz de la carpeta, se sigue abriendo donde está.

**Publicar** (lo hace la app sola unos segundos después de cada cambio, o con «Publicar ahora»):

1. **Bloqueo.** Crea `requisitos.json.lock` con `CREATE_NEW`, que el servidor de ficheros concede a un solo equipo. Si un bloqueo lleva más de 30 s sin renovarse, medido con el **reloj del servidor** y no con el del equipo, se considera abandonado y se rompe.
2. **Lectura** del JSON oficial.
3. **Comparación de tres versiones** de cada dato: la original sobre la que se editó, la local y la actual en red.
   - Si nadie más lo cambió, se aplica.
   - Si otro usuario cambió campos distintos, se combinan.
   - Si cambió los mismos campos, el cambio queda en **Conflictos** con las dos versiones.
4. **Publicación condicionada.** Solo se publica si la revisión oficial sigue siendo la leída. Antes se guarda una copia en `historial/`, se escribe un temporal en la misma carpeta y se comprueban otra vez el bloqueo y la revisión. Después se renombra encima y se relee para verificar.
5. **Liberación** del bloqueo.

**Sin conexión** se sigue trabajando en la copia local. Los pendientes se guardan en el equipo y se publican al volver, con reintentos de espera creciente. Cada operación tiene un identificador y la oficial guarda los aplicados, así que un reintento después de una respuesta perdida no duplica nada.

El **estado de sincronización** (cabecera) es independiente del estado del requisito y del estado VV.

## Datos del requisito

- **Campos:** identificador (`SISTEMA-NIVEL-NNN`), título (*summary*), texto, tipo, nivel (L0, L1 o L2), sistema, *source node*, autor, fecha de creación, justificación y notas. Cada requisito tiene revisión y un historial de versiones.
- **Redacción EARS** (en inglés), como en el Redactor: *While* (estado), *When* (evento), *Where* (característica opcional), *If … then* (comportamiento no deseado), *The* (sujeto), *shall* y la acción, más la restricción (conector, operador ≤/≥, valor y unidad). El texto se genera a partir de los campos y se muestra el patrón (Ubiquitous, State-driven, Event-driven…). También se puede escribir en texto libre y convertirlo a EARS.
- **Criterio de Vértice:** la restricción EARS se convierte en un criterio con objetivo (OK), aceptable (con desviación) y límite (degradado). Aceptable y límite se calculan con las tolerancias del proyecto si no se indican.
- **Márgenes SWaP** opcionales, con una casilla por dimensión: Size (volumen), Weight (masa) y Power (potencia). Cada una tiene asignado, actual y madurez (Estimado, Calculado o Medido); se calcula el previsto, el margen y el reparto entre los hijos, y cada dimensión marcada es un criterio ≤ para Vértice. Las tolerancias, el crecimiento por madurez y las unidades se configuran en Configuración.
- **Source node (N:1):** cada requisito deriva de un requisito padre de nivel superior o de un **nodo externo** (PBS, ADR, norma…). Un requisito L1 o L2 con origen externo no necesita padre.
- **Tipos** (13, editables en Configuración): Funcional, Prestaciones, Interfaz, Ambiental, Soporte / ILS, Calidad, Normativa, Diseño, Restricciones, Seguridad, Instalación, Estados y modos, EMI/EMC.
- **Estados:** En progreso, Propuesto, En revisión, Aceptado (validación técnica), Aprobado (aprobación formal), Rechazado y Eliminado.
  - Las copias derivadas empiezan en **Pendiente de validar**, hasta que un validador las valida.
  - Editar el contenido de un requisito propuesto, en revisión, aceptado o aprobado crea una revisión nueva y lo devuelve a En progreso. Las decisiones anteriores quedan asociadas a la revisión anterior.
- **Planes VV:** puede haber varios por requisito. Cada uno tiene:
  - fase (configurable);
  - método: T Ensayo, A Análisis, I Inspección, D Demostración o S Similaridad;
  - MOC 0 a 9;
  - estrategia libre;
  - estado VV propio: No probado, Preparado, Aprobado, Omitido o Eliminado.
- **Árbol** L0 → L1 → L2 por sistema, plegable por sistema y por requisito (se recuerda en cada equipo); el panel se puede ocultar.
- **Diagrama de relaciones** con el aspecto del Redactor: filas por nivel y fila de nodos externos, color por estado, tipo o estado VV, puntos de aviso (problemas, SWaP sobrerrepartido), cadena resaltada al hacer clic, panel con «Abrir» y «+ Derivar hijo», zoom y exportación a SVG o Mermaid. Las dependencias se pueden superponer.
- **Relaciones:** padre → hijo, que forma el árbol L0 → L1 → L2 por sistema, más dependencias («depende de», «refina a», «relacionado con», «en conflicto con») y «derivado de».
- **Derivar** copia el requisito completo a uno o varios destinos (sistema, nivel y padre), incluidos la redacción EARS, el criterio, los márgenes SWaP y los planes VV, con identidad nueva y enlace al origen.

## Roles y decisiones

| Rol | Puede |
|---|---|
| Autor | crear y editar requisitos, proponer, retirar, reabrir, derivar |
| Validador | iniciar la revisión, aceptar (validación técnica), rechazar, devolver, validar derivaciones, editar planes VV |
| Autoridad competente | aprobar (aprobación formal), rechazar, devolver, reabrir un aprobado, crear y cerrar baselines |
| Administrador | gestionar roles de Requisitos, sistemas y configuración; migrar; restaurar copias; reabrir un aprobado; crear y cerrar baselines |

- **Usuarios y roles:** son los mismos para toda la aplicación y están en `usuarios/usuarios.json` (pantalla «Usuarios y roles», accesible desde la pantalla inicial y desde los dos módulos). Cada persona tiene roles en Requisitos y en V&V. El **superusuario** lo controla todo: todos los roles de los dos módulos, altas, acceso y otros superusuarios (siempre queda al menos uno). El administrador de Requisitos asigna los roles de Requisitos y el Chief Engineer los de V&V; los dos pueden dar de alta personas. Las personas **sin acceso** no entran en la aplicación, solo figuran en los roles de V&V. Quien no tiene rol en un módulo lo ve en **solo lectura** y puede comentar en el buzón. Un almacén sin registro usa sus propios usuarios hasta que un administrador crea el registro (sus usuarios pasan con sus roles y él queda como superusuario).
- **Mensajes:** icono ✉ con contador en la cabecera de los dos módulos: peticiones de verificación, solicitudes de cambio y notas, con su respuesta y comentarios. Lo que escribe un módulo es **novedad para todos los usuarios del otro** hasta que alguien con rol en ese módulo lo marque como leído, responda o comente; un comentario nuevo del otro lado vuelve a avisar. El estado es del módulo y se guarda en la carpeta del proyecto (`mensajes/<uid>.l-<módulo>-….json`). Pestaña «Actividad» con lo que asigna o retira el otro módulo; en el árbol, ✉ marca los requisitos con mensajes abiertos o nuevos.
- **Identidad:** en la aplicación de escritorio el usuario es siempre la cuenta de la sesión de Windows (`DOMINIO\usuario`), también en V&V; no se puede elegir ni escribir. Una cuenta que no está en el registro ve todo en solo lectura. El selector de usuario solo existe en la demostración del navegador.
- **Baselines:** una propuesta recoge todos los requisitos activos con su estado y se puede regenerar; al cerrarla se congelan solo los aprobados (con hash) en `requisitos/baselines/<id>.json` y ya no cambia. La pestaña compara cada baseline con la versión actual.
- **Separación de funciones** (activa por defecto): nadie acepta ni aprueba una revisión que ha modificado él mismo.
- **Qué se registra en cada decisión:** usuario, rol, fecha, equipo y revisión del requisito.
- **Decisiones sin conexión:** quedan pendientes. Al sincronizar se comprueban el rol vigente, que el requisito siga en esa revisión y en ese estado.

**Identidad.** La app de escritorio lee la cuenta de la sesión de Windows del dominio (`GetUserNameExW`), sin Entra ID. En macOS o Linux usa usuario@equipo.

**Límites.**
- Una aprobación autenticada con la sesión **no es una firma digital personal**.
- Quien puede escribir en la carpeta puede editar el JSON fuera de la aplicación, incluidos los roles. El registro de decisiones y cambios de rol va **encadenado por hash**, y la app comprueba que los roles coinciden con lo registrado. Así se **detectan** las ediciones externas (aviso en la cabecera y en «Registro»), pero no se impiden.
- La protección real es dar permiso de escritura en la carpeta solo a quien use la app y mantener las copias.

## Fase 1: prueba técnica (obligatoria antes de producción)

No se debe suponer que la carpeta de red bloquea correctamente entre equipos. Comprobadlo en la carpeta real.

1. Instalad Vértice en dos o más equipos y entrad con el perfil Requisitos, o usad el programa `prueba-concurrencia` que genera el workflow Escritorio junto con los instaladores.
2. **Concurrencia:** en todos a la vez, ejecutad lo mismo sobre la misma carpeta:
   ```
   prueba-concurrencia ejecutar --carpeta "\\servidor\requisitos" --ciclos 300 --id EQUIPO-A
   ```
   Desde la app, es la pestaña **Prueba técnica** › Ejecutar. Los dos formatos son compatibles.
3. Al terminar todos, **verificad** con `prueba-concurrencia verificar --carpeta "\\servidor\requisitos"` o con el botón **Verificar**. Tiene que dar **CORRECTO**: ninguna operación confirmada perdida ni duplicada.
4. **Desconexión y cierre brusco:** repetid desconectando la red de un equipo a mitad, o cerrando la app con el bloqueo tomado. Los demás deben seguir; el bloqueo caduca y se rompe.
5. Completad la **lista de comprobación** de la pestaña (edición simultánea, trabajo sin conexión, restauración, permisos, autenticación y volumen) y descargad el informe.

Si la verificación falla en vuestra carpeta, esa carpeta no garantiza la exclusión entre equipos y **no debe usarse** con este diseño.

## Migración

Pestaña **Migración**: lee una copia de los datos actuales de la carpeta compartida y no modifica el origen. Reconoce:
- el formato de Vértice: `vertice/proyectos/<p>.json` y `vertice/proyectos/<p>/{requisitos,ensayos}/*.json`;
- los `.md` y la copia JSON del Redactor.

Permite elegir la correspondencia de niveles con L0/L1/L2 y muestra un **informe de discrepancias** antes de publicar. El informe se guarda en `informes/`.

Reglas principales:
- **Simulación pasa a Análisis con MOC 8** solo cuando se identifica sin ambigüedad: entorno «Simulación» o «SIL», o texto explícito.
- **La letra S sola es ambigua** (Simulación o Similaridad). No se migra salvo que se indique; S queda reservada para Similaridad.
- **MOC por entorno:** Vuelo → MOC 6, Tierra → MOC 5, Banco/HIL/Laboratorio → MOC 4. Sin entorno, el MOC queda por asignar y se informa.
- **Datos que el origen no tiene:** el tipo y el título no existen en el origen. El título se genera a partir del texto y ambos se informan para completarlos.
- **Estado:** los requisitos entran sin aprobación (En progreso o Propuesto, a elegir) y siguen el flujo. Los retirados entran como Eliminado.

## Desarrollo

```
node --test tests/requisitos/*.test.mjs          # núcleo, sincronización entre clientes, migración
cd motor/almacen && cargo test                   # bloqueo, publicación, varios procesos
cd app && python3 -m http.server                 # http://localhost:8000/inicio.html (Requisitos en modo demostración)
cd escritorio && npm install && npx tauri dev     # Vértice de escritorio con todos los módulos
```

En el modo demostración la carpeta de proyecto está simulada en el navegador y es la misma para todos los módulos. Usuarios de ejemplo: Ana (superusuaria), Luis (autor y validador; Ingeniería de ensayos en V&V), Eva (autoridad), M. Castillo (Chief Engineer), L. Prieto (Responsable del ensayo), N. Ferrer (Calidad) y Marta (sin roles: solo lectura). El usuario elegido es el mismo en los dos perfiles; con `?usuario=DEMO%5Cluis` en la dirección se abre una pestaña con otro usuario. `python3 herramientas/empaquetar-demo.py` empaqueta la demo web en `dist/demo`.

**Baselines, buscador y tutorial.** La pestaña «Baselines» gestiona propuestas y baselines cerradas. «Buscar» (Ctrl K) encuentra requisitos y sistemas. «Tutorial» ofrece visitas guiadas que no modifican nada.

## Pendiente

- **Integración con V&V:** hecha en 1.5 (contrato en `app/motor/vinculo.js`). V&V sugiere el estado VV de cada plan y el validador lo confirma.
- **Piloto** con usuarios reales tras superar la prueba técnica.
