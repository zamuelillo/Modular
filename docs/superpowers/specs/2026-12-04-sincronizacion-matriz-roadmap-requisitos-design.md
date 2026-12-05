# Sincronización entre módulos, matriz de trazabilidad y Requisitos en Roadmap (2.0.10 – 2.0.12)

Fecha: 4 de diciembre de 2026. Antes: 2.0.9 (corrección de la mensajería Requisitos → V&V).

## Contexto

Diagnóstico de la sincronización (ver conversación del 4/12/2026):

- **Requisitos**: cambios locales pendientes que se **publican** a `requisitos.json` (bloqueo y revisión).
- **V&V**: colección de sobres en la carpeta (un fichero por documento, conflictos aparte). El vínculo con Requisitos
  sondea cada 5 s: copia lo publicado, mezcla asignaciones con una lista de «conocidas» guardada en los metadatos
  compartidos y publica su resumen.
- **Calificación, Roadmap, proveedores, ficha**: documento único con bloqueo y revisión.
- **Planificación** y **Calificación** publican su resumen solo mientras alguien con edición los tiene abiertos.
- **Entre módulos**: trazas y mensajes (ficheros inmutables), resúmenes reescritos por su dueño; cada módulo sondea
  por su cuenta.

Problemas: peticiones sobre requisitos o planes sin publicar quedan atascadas en la Bandeja de V&V; atender una
petición son varios pasos sueltos; la mezcla con «conocidas» compartidas puede retirar una asignación de otro; el
estado de verificación de un plan en Requisitos se pone a mano y puede contradecir a V&V; los resúmenes envejecen sin
aviso; no hay un diagnóstico del proyecto. La 2.0.9 ya separó el buzón de V&V del resto de la sincronización.

## 2.0.10 · Sincronización entre módulos

1. **Sondeo común** (`motor/sondeo.js`):
   - `firmaCarpeta(io, dir)`: nombres de los ficheros, ordenados; solo se relee la carpeta si cambia.
   - `crearSondeo({ intervalo, tareas })`: un único temporizador por página; cada tarea `{ id, leer() }` falla por
     separado (las demás siguen), con tiempo máximo por lectura, espera creciente tras errores (hasta 60 s) y estado
     `{ ultimaLectura, error }` por tarea. No sondea con la pestaña oculta.
   - Lo usan Roadmap (trazas y resúmenes) y Requisitos (lo publicado por V&V). V&V conserva su bucle, con el buzón
     separado desde la 2.0.9.
2. **Peticiones sobre lo publicado**:
   - Requisitos solo ofrece «Pedir a V&V» sobre un requisito y un plan publicados; si no, ofrece publicar antes.
   - El mensaje lleva una copia de lo pedido: `{ rev, plan: { metodo, moc, fase, estrategia }, titulo, texto }`.
   - En la Bandeja de V&V, una petición cuyo requisito aún no está en la copia de V&V dice «Esperando a que Requisitos
     publique este requisito» en vez de quedarse sin botones.
3. **Respuesta en un paso**: la traza que crea V&V al atender lleva `peticion: <uid>`. Una petición con una traza activa
   con su uid cuenta como atendida aunque no exista el fichero de respuesta (`MEN.atendidaPorTraza`).
4. **Las trazas mandan** en las asignaciones de requisitos vinculados:
   - V&V guarda en memoria los pares (actividad, requisito) de la última sincronización.
   - Lo que el usuario añade o quita desde entonces se escribe como traza nueva o retirada.
   - Después, `verifica` de cada actividad (para requisitos vinculados) se toma de las trazas activas.
   - Desaparece la inferencia «estaba en conocidas y no está en mi copia → retirar», que con copias desfasadas podía
     retirar asignaciones de otros. `conocidos` se sigue escribiendo por compatibilidad.
5. **Un solo estado de verificación por plan** (`estadoPlan(plan, actividades)` en la API pública de Requisitos):
   - Con actividades de V&V asignadas al plan: sale de su estado en V&V (todas OK, desviación o concesión →
     Aprobado; alguna en fallo o degradada → Fallido; alguna con resultado → Preparado; ninguna → No probado).
   - Sin actividades asignadas: el estado que se puso a mano, marcado como **declarado**.
   - La ficha del requisito muestra el origen («según V&V» o «declarado»).
6. **Resúmenes con fecha**: Roadmap muestra en la vista Iteraciones de cuándo son los datos de la PBS, V&V y
   Calificación enlazados, o que falta su resumen. (Sin aviso por antigüedad: los resúmenes solo se reescriben cuando
   cambian, así que una fecha antigua no significa datos desfasados.)
7. **Diagnóstico de sincronización** (`motor/diagnostico.js` + diálogo en la pantalla inicial):
   - por módulo: última publicación de su resumen o documento;
   - peticiones sin atender, con su antigüedad;
   - copias en conflicto de OneDrive en las carpetas del proyecto (`nombre-EQUIPO.json`);
   - texto para copiar y enviar a soporte.

## 2.0.11 · Matriz de trazabilidad en Requisitos

- `matrizTrazabilidad(doc, { enlaces, resumenVV, baseline })` en la API pública de Requisitos:
  - **Directa**: una fila por requisito activo, con:
    - sistema, nivel, estado, revisión, padre, hijos y relaciones;
    - planes (método, fase, MOC, estado y origen), con las actividades de V&V asignadas a cada plan;
    - trazas con otros módulos (PBS, Calificación, Roadmap, V&V);
    - `verificado` y sus huecos.
  - **Inversa**: cada objeto de otro módulo enlazado (actividad de V&V, nodo de la PBS, elemento o requisito de
    Calificación, capacidad o hito de Roadmap), con los requisitos que cubre.
  - **Huecos**:
    - sin plan de verificación;
    - plan sin actividad ni estado declarado;
    - verificación fallida;
    - requisito sin aprobar;
    - sin padre (salvo el nivel superior);
    - hijos sin verificar;
    - actividad de V&V asignada a un requisito retirado.
  - **Base**: actual, o la baseline vigente (texto y planes de la baseline; estado de verificación actual).
- **Vista Matriz** en Requisitos:
  - directa o inversa, solo huecos, filtro de texto;
  - cabecera con proyecto, base, fecha y autor;
  - **Exportar CSV** (UTF-8 con BOM, separador «;») e **Imprimir / PDF**.
- **Resumen publicado** `requisitos/resumen.json` (formato `vertice-requisitos-resumen`):
  - por requisito: `{ ref, uid, id, titulo, estado, rev, padre, revBaseline, verificado, fallido, planes:[{ uid, estado,
    origen }] }`;
  - se escribe al publicar y cuando cambia lo publicado por V&V (quien puede editar);
  - incluye `generado` y la revisión del documento de origen.

## 2.0.12 · Requisitos en Roadmap

- **Las capacidades se pueden enlazar** (`road:CAP-x`, tipo capacidad).
- `construirReales` lee las trazas `road:CAP-x ↔ req:<id>` y el resumen de Requisitos: cuentan el requisito y todos
  los que cuelgan de él; los rechazados y eliminados no cuentan.
- **Reglas** para el hito que pone en servicio la capacidad:

  | Situación | Efecto |
  | --- | --- |
  | Todo verificado | Nada que añadir |
  | Falta verificar, hito futuro | Aviso que no bloquea: «CAP-x: n de m requisitos verificados» |
  | Alguna verificación fallida | Como mínimo *En riesgo*; causa «<req>: verificación fallida» |
  | Hito pasado sin todo verificado | *No entra* |
  | Requisito sin aprobar a menos del margen de riesgo de la fecha | *En riesgo* («<req> sin aprobar») |
  | Requisito cambiado desde la baseline vigente | Aviso (y novedad): «<req> ha cambiado desde la baseline (rev a → b)» |

- La tarjeta del hito muestra, por capacidad, «verificados n de m, k fallidos»; Requisitos cuenta como fuente real.

## Pruebas

- Lógica:
  - sondeo (fallos aislados, espera creciente, firma de carpeta);
  - atendida por traza;
  - estado de plan;
  - matriz (directa, inversa, huecos, baseline);
  - resumen de Requisitos;
  - reglas de Roadmap.
- Navegador:
  - petición sobre un requisito sin publicar;
  - atender una petición crea la traza con su uid;
  - asignación hecha por otro no se retira con una copia desfasada;
  - vista Matriz y exportación;
  - Roadmap con una capacidad enlazada a requisitos.
