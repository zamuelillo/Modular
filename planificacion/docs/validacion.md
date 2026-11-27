---
title: PBS Dashboard · Validación y pruebas
version: 1.0
---

# PBS Dashboard · Validación y pruebas

## 1. Alcance

Este documento cubre dos cosas:

1. **Validación de datos**: las reglas que comprueban los datos que se introducen (al importar, al crear y mientras se trabaja), en qué momento se aplican y con qué gravedad.
2. **Validación del software**: la estrategia de pruebas, el catálogo de pruebas automatizadas, la trazabilidad con los requisitos y el resultado de la última ejecución.

## 2. Niveles de validación de datos

```mermaid
flowchart LR
  E["Entrada<br/>CSV · asistente · alta · edición"] --> N1["Nivel 1 · lintCsv<br/>todos los errores con línea<br/>+ avisos"]
  N1 -->|errores| B1["Bloquea: no se aplica"]
  N1 --> N2["Nivel 2 · parsePbs<br/>estructura y ciclos<br/>(autoridad final)"]
  N2 -->|excepción| B2["Rollback: se conserva lo anterior"]
  N2 --> N3["Nivel 3 · Controles de edición<br/>límites, fechas, tipos permitidos"]
  N3 --> N4["Nivel 4 · validateData<br/>reglas de negocio y planificación<br/>(solo lectura)"]
  N4 --> R["Informe: errores · avisos · info<br/>contador en cabecera"]
  N2 --> N5["Nivel 5 · Arranque<br/>cuarentena y última versión válida"]
```

| Nivel | Cuándo | Efecto |
|---|---|---|
| 1 · `lintCsv` | Importación guiada, revisión del asistente, alta desde CSV | Lista completa; los errores impiden aplicar, los avisos no |
| 2 · `parsePbs` | Toda carga de CSV | Primer error con su línea; la carga se revierte |
| 3 · Controles de edición | Al editar en la app | Impiden valores incoherentes (p. ej. fin antes de inicio) |
| 4 · `validateData` | Siempre disponible (✓ VALIDAR) y en revisiones | Informa; nunca modifica datos |
| 5 · Arranque | Al abrir la app | Datos guardados ilegibles → se apartan y se restaura la última versión válida |

## 3. Reglas de validación

Gravedad: **E** = error (bloquea en niveles 1–2; en nivel 4 se señala en rojo), **A** = aviso, **I** = información.

### 3.1 Nivel 1 · Revisión de CSV (`analyzeCsv`, que usan `lintCsv`, `importCsv` y `parsePbs`)

Columnas por nombre de cabecera (alias en inglés y español), comillas RFC 4180, fechas `AAAA-MM-DD`, `DD/MM/AAAA`, `D/M/AA` y serie de Excel, números en formato español o inglés y archivos UTF-8 o Windows-1252. Al recargar datos ya guardados (`processData(false)`), las reglas marcadas con (T) pasan a aviso y el dato se descarta o se toma como raíz.

| Código | Regla | Grav. |
|---|---|---|
| CSV-01 | La primera línea es la cabecera y tiene las columnas ID y Name | E |
| CSV-02 | Columnas de la cabecera que no se reconocen | A |
| CSV-03 | ID no vacío | E |
| CSV-04 | ID no repetido (indica la línea de la primera aparición) | E |
| CSV-05 | Un nodo no puede ser su propio padre | E |
| CSV-06 | Start y Due son fechas válidas (no imposibles) (T) | E |
| CSV-07 | Due no es anterior a Start (T) | E |
| CSV-08 | Progress numérico (o `x`) entre 0 y 100 (T); se redondea a pasos de 25 y se avisa | E |
| CSV-09 | Weight numérico y no negativo (Budget y Spent ya no se validan: se conservan tal cual) | E |
| CSV-10 | Una fila Task indica su nodo en Parent_ID | E |
| CSV-11 | Parent_ID apunta a un ID existente (T: el nodo pasa a raíz) | E |
| CSV-12 | Nada cuelga de una tarea | E |
| CSV-13 | Sin ciclos (vía `parsePbs`) | E |
| CSV-14 | Fila sin Type | A |
| CSV-15 | Fila con más celdas que la cabecera (posible `;` dentro de un texto sin comillas) | A |
| CSV-16 | Descripción de más de 400 caracteres | A |
| CSV-17 | Progress de un nodo con tareas se recalculará | A |
| CSV-18 | Responsable o persona del equipo: se corrige a la grafía del equipo (mayúsculas, acentos) o se avisa si no está | A |
| CSV-19 | Peso de tareas con fechas: se calcula por duración y se ignora Weight | A |
| CSV-20 | Predecessors apunta a un ID que no está en el CSV (se ignora) | A |

### 3.2 Nivel 2 · Lectura (`parsePbs`)

`parsePbs` lanza el primer error de `analyzeCsv` con su línea y `processData` restaura el estado anterior.

### 3.3 Nivel 3 · Controles de edición

Fecha límite ≥ inicio (nodo y tarea inicial) · fechas de nodo derivadas bloqueadas · avance en pasos de 25 % · tipos de nodo permitidos según el padre · descripción saneada (sin `;` ni saltos) y ≤ 400 · ID generados únicos · el asistente no avanza sin título ni con nodos sin nombre · arrastre en el Gantt con duración ≥ 1 y valores finitos.

### 3.4 Nivel 4 · Reglas de negocio (`validateData`)

| Código | Área | Regla | Grav. |
|---|---|---|---|
| VAL-01 | Equipo | Nombre duplicado | E |
| VAL-02 | Equipo | Persona sin rol | A |
| VAL-03 | Equipo | Persona sin ninguna asignación | I |
| VAL-04 | Nodos | Padre inexistente | E |
| VAL-05 | Nodos | Hijos con el mismo nombre | A |
| VAL-06 | Tareas | Nodo final sin tareas | I |
| VAL-07 | Descripción | Producto sin descripción | A |
| VAL-08 | Descripción | Más de 400 caracteres | E |
| VAL-09 | Fechas | Fecha de inicio o límite no válida | E |
| VAL-10 | Fechas | Fecha límite anterior al inicio (nodo) | E |
| VAL-11 | Fechas | Fechas fuera de las del padre | A |
| VAL-12 | Fechas | Tarea que termina antes de empezar | E |
| VAL-13 | Fechas | Tarea con una sola de las dos fechas | A |
| VAL-14 | Fechas | Tarea pendiente sin fechas | I |
| VAL-15 | Tareas | Avance fuera de 0–100 | E |
| VAL-16 | Tareas | Peso negativo | E |
| VAL-17 | Tareas | Pesos que no suman 1 | A |
| VAL-18 | Asignaciones | Responsable de tarea o nodo fuera del equipo | A |
| VAL-19 | Asignaciones | Tarea pendiente sin responsable | I |
| VAL-20 | Asignaciones | Miembro del equipo del nodo fuera del equipo | I |
| VAL-21 | (retirada: sin parte económica) | — | — |
| VAL-22 | Hitos | Fecha de hito no válida | E |
| VAL-23 | Plan | Actividades de un nodo que ya no existe | A |
| VAL-24 | Plan | ID de actividad duplicado | E |
| VAL-25 | Plan | Ciclo en las precedencias | E |
| VAL-26 | Plan | Tipo de actividad desconocido | E |
| VAL-27 | Plan | Duración no válida | E |
| VAL-28 | Plan | Fecha de inicio no válida | E |
| VAL-29 | Plan | Predecesora inexistente o de sí misma | E |
| VAL-30 | Plan | Actividad fuera de las fechas de su nodo | A |
| VAL-31 | Asignaciones | Actividad pendiente sin recurso | A |
| VAL-32 | Asignaciones | Recurso repetido | A |
| VAL-33 | Recursos | Recurso que no existe en el equipo | E |
| VAL-34 | Recursos | Dedicación fuera de 1–100 | E |
| VAL-35 | Recursos | Dedicación por debajo del mínimo (40 %) | A |
| VAL-36 | Asignaciones | Dedicación de un recurso que no está asignado | A |
| VAL-37 | Recursos / Contrataciones | Sobrecarga (> 100 % diario) | E |

### 3.5 Nivel 5 · Arranque

Si el CSV guardado no se puede leer: se guarda en `rejected` (con el error y la fecha), se restaura `lastGood`, se avisa con una barra y se ofrece ver los datos apartados y las copias automáticas. Si tampoco hay versión válida, pantalla de rescate (copias, última válida o ejemplo).

## 4. Estrategia de pruebas

| Tipo | Qué cubre | Herramienta |
|---|---|---|
| Lógica (caracterización) | Cálculo, CSV, fechas, planificación, cargas, contrataciones | `node:test` + función real ejecutada en la página |
| Extremo a extremo | Uso real con ratón y teclado, recargas, descargas | Playwright (Chromium) |
| Tema y contraste | Preferencia del sistema, botón, contraste ≥ 2,2:1 en 7 pantallas por tema | Playwright + cálculo de contraste |
| Validación y asistente | Reglas, ventana, contador, importación guiada, creación completa | Playwright |
| Productos | Descripción, ventana de alta = CSV, alta desde CSV | Playwright |
| Manual | Secciones, enlaces, ayuda contextual, búsqueda | Playwright |
| Aceptación | Caso grande (111 nodos, 400 tareas) de principio a fin; ancho de móvil (375 px) sin desbordamiento | Playwright |
| Regresión | La batería contra la línea base v60 detecta los cambios | `./run-tests.sh baseline/pbs-v60.html` |

**Entorno**: Node 22, Playwright con Chromium, Tailwind compilado en local (`tools/build-offline.mjs`) para ejecutar sin red. Cada prueba parte de un almacenamiento vacío y **falla ante cualquier error de JavaScript** en la página.

**Datos de prueba** (`tests/fixtures`): `mini.csv` (5 nodos, 3 tareas con valores conocidos), `mini-comas.csv`, seis CSV con errores (ID repetido, tarea sin nodo, ciclo, padre propio, sin cabecera, ID vacío), ejemplo en formato antiguo y nuevo, y `grande.csv` (111 nodos, 400 tareas).

**Ejecución**: `./run-tests.sh` (construye desde `src/` y ejecuta todo) o `./run-tests.sh archivo.html` (prueba un HTML concreto). Resultado en consola y en `tests/.build/last-run.tap`.

**Criterio de aceptación**: 100 % de las pruebas en verde; ningún error de JavaScript; contraste mínimo en ambos temas.

## 5. Trazabilidad requisitos → pruebas

Los identificadores P-nnn corresponden al catálogo del anexo.

| Requisito | Pruebas |
|---|---|
| R1 · CSV con `;`, también `,` y tabulador; exportación con `;` | P-001, P-003, P-006 |
| R2 · Errores de CSV con su línea; carga transaccional | P-004, P-005, P-029, P-048 |
| R3 · Tareas como filas Task; formato antiguo admitido | P-002, P-007 |
| R4 · Avance = Σ peso × avance; pesos por duración | P-008, P-009, P-010 |
| R5 · Fechas del nodo = mínimo/máximo de tareas y nodos inferiores | P-011, P-012, P-013 |
| R6 · Tareas en el Gantt al cargar; siembra única; actividades huérfanas | P-014, P-021, P-022, P-023, P-028 |
| R7 · Días hábiles y predecesoras | P-015, P-016 |
| R8 · Sobrecargas; completadas sin carga ni recursos, con *track record* | P-017, P-018, P-019 |
| R9 · Saneado de datos de planificación dañados | P-020 |
| R10 · Contrataciones y reparto ignoran completadas | P-024, P-025 |
| R11 · Rendimiento con 400 tareas | P-026 |
| R12 · Edición persistente | P-030 |
| R13 · Arrastrar, redimensionar y plegar el Gantt | P-031, P-032, P-033 |
| R14 · Recuperación de datos dañados | P-034 |
| R15 · Descargas en navegador y en el visor | P-035, P-036 |
| R16 · Todas las vistas sin errores | P-027, P-037 |
| R17 · Tema claro/oscuro, preferencia, recuerdo y contraste | P-038 a P-042 |
| R18 · Validación de datos en producción | P-043 a P-047 |
| R19 · Importación guiada y asistente (crear, borrador, bloqueos) | P-048 a P-051 |
| R20 · Descripción de nodos (≤ 400, columna Description) | P-052 a P-055, P-059 |
| R21 · Ventana de alta = columnas del CSV; alta desde CSV revisada | P-056, P-057, P-058 |
| R22 · Manual integrado y ayuda contextual | P-060 a P-063 |
| R23 · Aceptación 1.0: caso grande de extremo a extremo y uso en móvil | P-064, P-065 |
| R24 · Cambiar el nombre de una persona actualiza todas sus asignaciones | P-066, P-067, P-068 |
| R26 · Importación robusta: columnas por nombre, comillas, formatos de Excel en español, codificación, revisión única con todos los errores y avisos | P-077 a P-081 |
| R27 · Tarea = actividad: ID estables, edición en ficha o Gantt sincronizada, borrado coherente, dependencias en el CSV, migración | P-082 a P-087 |
| R28 · PBS en la carpeta del proyecto de Vértice: publicación con bloqueo y revisión, fusión por elemento, conflictos | P-088, P-089 |
| R29 · Roles de la PBS (solo lectura, responsable de producto), equipo = registro de usuarios, aspecto de Vértice | P-088, P-090 a P-093 |
| R25 · App de escritorio: sin red, archivos de proyecto con autoguardado y .bak, menús, exportaciones nativas, reapertura | P-069 a P-076 |

*Nota*: la numeración P-nnn se genera en orden de aparición en los archivos de prueba; la tabla se revisa en cada versión al regenerar el catálogo.

## 6. Resultado de la última ejecución

Ver la cabecera del catálogo del anexo (número de pruebas, superadas y fallidas). Para la versión 1.4.0: **99 pruebas (93 entradas del catálogo, algunas con varios casos), 99 superadas, 0 fallidas**.
