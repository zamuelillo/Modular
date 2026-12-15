# Planificación: convertir una tarea en hito de su nodo — diseño (corto)

## Por qué
Hay tareas que en realidad son un momento (entregas, revisiones, aceptaciones), sobre todo las importadas. Hoy hay que borrarlas y crear el hito a mano. Esas tareas no deberían tener costes; si los tienen, no se convierten.

## Qué
- Ficha de la tarea (modo edición, solo tareas): botón **«Convertir en hito»**, junto a «Eliminar».
- Comprobación con Costes: si la tarea está en la lista de tareas con costes del resumen de Costes → no se convierte y se avisa: «<ID> tiene costes en Costes (presupuesto, horas o gastos): quítalos o pásalos a otra actividad antes de convertirla en hito».
- Si no: confirmación («La tarea pasa a ser un hito de "<nodo>". Se pierden su duración, recursos, avance y tramos.»). Al aceptar:
  - la tarea sale de la PBS y del plan;
  - hito nuevo en su nodo (rombo en la fila del nodo) con **el mismo nombre e ID** (las sucesoras siguen dependiendo de él);
  - fecha objetivo = fin programado de la tarea; conserva sus predecesoras;
  - un paso de deshacer (el de cualquier guardado).
- Costes: su resumen público lleva `conCoste: [ids]` — actividades con presupuesto, horas o gastos imputados (o comprometido). Solo IDs, sin importes, también en estado «reservado».

## Decisiones mías (aprobadas con el diseño)
- Sin resumen de Costes (el proyecto no lo usa): se deja convertir.
- Resumen de Costes sin `conCoste` (versión anterior): se deja convertir, con aviso en la confirmación: «No se ha podido comprobar Costes: ábrelo una vez para que publique la lista».

## Enfoques considerados
1. **Costes publica las tareas con costes** (elegido): bloqueo fiable sin enseñar importes.
2. Mirar solo recursos/avance en Planificación: deja pasar tareas con presupuesto sin recursos.
3. Convertir siempre y que Costes avise del huérfano: descartado (es lo que se quiere evitar).

## Fuera
Hito → tarea; conversión de varias tareas a la vez.
