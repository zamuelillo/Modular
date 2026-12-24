# Manual de Calificación

Vértice 2.0 · manual del módulo Calificación · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Proyecto y carpeta**: todos los módulos trabajan sobre la carpeta del proyecto activo, que se elige en la pantalla inicial. En la demostración del navegador la carpeta está simulada.
- **Acceso**: el módulo solo aparece si tienes un rol en él o «solo lectura». Los roles los asigna el superusuario o el Administrador del módulo en la pantalla inicial › **Usuarios y roles**.
- **Cabecera común**: proyecto, estado de la carpeta, usuario y roles, **Proyecto…**, ✉ buzón de mensajes entre módulos, **Tutorial**, **Buscar** (Ctrl K) y **Cambiar perfil**.
- El funcionamiento común (instalación, trabajo en equipo, copias, paquete `.vertice`, atajos y solución de problemas) está en el [manual general](../manual-usuario.md).

## Para qué sirve

Calificación construye y controla la **base de calificación** de cada sistema: qué requisitos de qué normas se aplican a cada elemento del producto, con qué método de cumplimiento se demuestran y en qué estado está cada uno. Sirve para ámbito militar y civil, y cubre segmento aire, segmento tierra, enlaces y carga o armamento.

## Conceptos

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

## Pestañas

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

## Construir la base de un elemento

En el árbol, cada elemento muestra sus requisitos **propios · con los de los elementos de debajo** (un solo número si coinciden). La pestaña **Base de calificación** indica lo mismo y, con **Incluir los requisitos de los elementos de debajo**, los lista agrupados por elemento.


1. En **Producto y base**, añade los elementos con **+ Subsistema** o **+ Equipo**, o tráelos de la PBS con **Añadir desde la PBS…** (quedan enlazados con su nodo).
2. Indica los atributos del elemento (tipo, criticidad, entorno…).
3. Pulsa **Proponer**: las reglas sugieren los requisitos normativos que le corresponden. **Proponer para todo lo que cuelga** lo hace con todos sus elementos inferiores, y **Proponer base completa**, con el programa entero.
4. Añade a mano lo que falte con **+ Añadir del catálogo** o **+ Requisito**.
5. Para cada requisito normativo: aplicabilidad, justificación, método, estado y evidencias. **Quitar de la base** lo retira.

Desde la ficha de un requisito normativo se ven y se crean sus **trazas** con actividades de V&V, nodos de la PBS y requisitos del proyecto (ver «Relación con los demás módulos»).

**Reorganizar el árbol.** Un subsistema o equipo se lleva a otro segmento o bajo otro elemento arrastrándolo en el árbol, y queda donde se suelta: en el borde superior de una fila, delante de ella; en el inferior, detrás; en el centro, dentro (al final). También se mueve con **Mover a…** en su ficha (también con teclado). Se mueve con sus elementos y requisitos, y sus trazas se conservan. Los segmentos y el sistema no se mueven.

**Al eliminar** un programa, un elemento o un requisito de la base, Calificación retira también sus trazas con los demás módulos, con el motivo indicado.

## Baselines y documento

- **Congelar baseline** guarda la base tal como está, con autor y fecha. No cambia después.
- **Comparar con hoy** muestra qué ha cambiado desde una baseline.
- **Documento** genera el documento de la base de calificación listo para revisar o entregar.

## Catálogo y reglas

- **Catálogo**: **+ Norma** añade una norma y **+ Requisito** sus requisitos. Lo mantiene el Administrador. La lista se filtra por dominio, ámbito, edición por verificar y uso (en uso o sin usar en las bases). Cada norma tiene una casilla: **marcar las visibles** y **Eliminar** borra varias a la vez. Las que están en uso solo se eliminan si se elige quitarlas también de las bases de calificación, con sus trazas.
- **Reglas**: **+ Nueva regla** con una o varias condiciones (**+ condición**) sobre los atributos del elemento y los requisitos que propone. **Proponer requisitos con estos atributos** prueba una regla.

## Edición de un programa

Para no pisarse, un programa lo edita una persona a la vez. Mientras otro lo edita, verás «Solo lectura: el programa lo está editando…». **Tomar el control** quita el bloqueo al otro usuario, que podría perder cambios sin guardar; úsalo solo si sabes que ha dejado de trabajar. Si dos guardados coinciden, uno se guarda y el otro recibe el aviso «Otro usuario ha cambiado los datos» y recarga la última versión.

## Copiloto con IA local

El copiloto redacta borradores de justificación (**Redactar con el copiloto**) y revisa la base (**Revisar con el copiloto**). Funciona solo con un modelo de IA que corre en tu propio equipo: los datos no salen de él y no hace falta ninguna clave.

1. Instala un servidor local compatible con OpenAI: Ollama (`http://localhost:11434`), LM Studio (`http://localhost:1234`), llama.cpp o vLLM (`http://localhost:8080`). También sirve el Docker de `herramientas/ollama/docker-compose.yml`.
2. Descarga un modelo: **Qwen 3** (`qwen3:8b` o `qwen3:14b`) o **Gemma 3** (`gemma3:12b`, o `gemma3:4b` en equipos modestos).
3. En la app de escritorio, permite las peticiones de Vértice: variable `OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost` y reinicia Ollama. En LM Studio, activa CORS.
4. En **Ajustes › Copiloto IA local**: actívalo, pulsa **Detectar modelos**, elige uno y **Probar conexión**.

Lo que propone el copiloto es un borrador: no se guarda hasta que lo aceptas.

## Exportar

En Ajustes: **Exportar todo (JSON)** y **Exportar a Excel (CSV)**. La base de todos los programas va también en el paquete `.vertice` del proyecto.

## Roles en Calificación

| Administrador | Responsable | Técnico | Revisor |
| --- | --- | --- | --- |
| Catálogo, reglas, estados, métodos y roles de Calificación | Aprueba la base y congela sus baselines | Propone y edita la base de cada elemento, métodos, justificaciones y evidencias | Revisa la base y sus justificaciones; no edita |


## Deshacer y rehacer

Los cambios de un programa se pueden deshacer (↶) y rehacer (↷), hasta 3 pasos (los cambios seguidos se agrupan en uno). Crear un programa, borrarlo o cambiar sus baselines vacía la lista de pasos. Si otra persona ha cambiado después lo mismo, no se deshace y se avisa. Ver «Deshacer y rehacer» en el manual de usuario.

## Relación con los demás módulos

| Con | Qué se intercambia | Cómo |
| --- | --- | --- |
| **Planificación** | El árbol de producto se construye desde la PBS: **Añadir desde la PBS…** crea el elemento (con sus hijos) enlazado con su nodo. | Resumen público de la PBS y traza elemento ↔ nodo |
| **V&V** | Un requisito normativo enlazado con una actividad de V&V recibe su evidencia: si la actividad cumple, aparece la sugerencia «puede pasar a Evidencia emitida», que confirma el Responsable. | Traza requisito normativo ↔ actividad |
| **Requisitos** | Un requisito normativo puede estar respaldado por requisitos del proyecto. | Traza desde cualquiera de las dos fichas |
| **Roadmap** | Los elementos y requisitos normativos se pueden enlazar con hitos, nodos o decisiones del roadmap. Un hito enlazado se cumple cuando están cerrados todos los requisitos aplicables de su elemento. | Traza y resumen publicado |
| **Cuadro de mando** | Base cerrada, pendientes, requisitos sin método y última baseline. | Resumen publicado |

Al eliminar un programa, un elemento, un requisito de la base o una norma usada, sus trazas se retiran solas.

En **Conexiones** (pantalla inicial) cada elemento cuelga de su elemento padre (o del programa si es raíz) y cada requisito normativo de su elemento. Un elemento cuyo antecesor está enlazado con la PBS no sale como «Elemento fuera de la PBS». Ver la sección *Conexiones* del manual de usuario.

**Flujo típico**: traer el árbol de producto desde la PBS → proponer la base de cada elemento con las reglas (o el copiloto) → asignar métodos de cumplimiento y justificar → enlazar con las actividades de V&V → confirmar la evidencia cuando V&V cumple → congelar una baseline.
