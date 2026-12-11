# Planificación: control de datos, importación única y arreglos del Gantt

## Por qué

En Planificación (dentro de Vértice) se puede cambiar toda la PBS del proyecto sin control: cualquiera abre la
ventana Configuración e importa, vacía o restaura copias, y el responsable de un producto puede publicar una PBS
entera. Hay botones que no hacen nada (Equipo) o sobran (Proveedores), y hay seis formas distintas de traer
datos, cada una con sus reglas. En el Gantt, la línea de hoy y el sombreado no están en su sitio, las relaciones
pasan por encima de los nombres, los no laborables solo se ven en Días y no se puede ordenar ni reestructurar la
PBS desde el Gantt.

## Qué

### Bloque 1 · Gantt
1. **Línea de hoy y sombreado en su sitio.** La capa de fondo (rejilla, no laborables, hoy) se coloca con `left: <lw>ch`
   en un contenedor con otro tamaño de letra que las filas: sale desplazada (~30 px). Se coloca como las flechas:
   midiendo el calendario real de las filas (`[data-tn]`).
2. **Nombres por encima.** Al desplazar el Gantt, flechas (svg) y sombreado se pintan sobre la columna de nombres.
   La columna de nombres queda siempre encima y tapa todo lo del calendario (también al arrastrar barras).
3. **No laborables en Semanas y Meses.** Semanas: fines de semana y festivos visibles. Meses: trama fina de cada
   día no laborable; los días del calendario laboral (festivos) en ámbar. Trimestres y Ajustar: sin sombreado.

### Bloque 2 · Estructura
4. **Sangrar / quitar sangría** (⇥ ⇤ en modo edición y Tab / Mayús+Tab con la fila seleccionada):
   - ⇥ en una actividad: si encima hay un nodo hermano, entra en él; si encima hay una actividad del mismo nodo,
     esa actividad se convierte en un nodo del nivel siguiente (mismo nombre, tipo = siguiente nivel) y esta cuelga de él.
   - ⇤ en una actividad: pasa al nodo padre, justo después de su nodo actual.
   - ⇥ / ⇤ en un nodo: cambia de padre (hermano de encima / abuelo); su tipo se ajusta al nivel; arrastra su rama.
   - Se conservan IDs, dependencias, recursos y avance. Es edición normal (Técnico, Responsable, responsable del
     nodo sin salir de su rama). Se deshace con ↶.
5. **Arrastrar nodos** para ordenarlos entre hermanos (mismo padre), con la misma asa ⋮⋮ que las actividades. El
   orden se guarda en la PBS (orden de filas del CSV).

### Bloque 3 · Datos
6. **Permisos de cambios en bloque** (importar, sustituir, restaurar copias, vaciar, cargar ejemplo, generar en
   modo sustituir, vaciar planificación):
   | Alcance | Quién |
   | --- | --- |
   | Toda la PBS | Administrador de Planificación, superusuario |
   | Un producto y su rama | Responsable (Owner) del producto |
   | Un nodo y su rama | Responsable (Owner) del nodo |
   La edición normal no cambia: Técnico y Responsable de Planificación editan; el responsable de un producto edita
   su producto. El Técnico no hace cambios en bloque.
7. **Asistente único de importación**, abierto desde Configuración o desde el Gantt de un nodo («Importar ▾»):
   Archivo (detecta CSV de la PBS, CSV de planificación o XML de Project; pegar; generar desde tareas; plantillas)
   → Alcance (según rol, preseleccionado con el nodo) → Revisión (nuevo / cambia / se borra con antes → después,
   nodos nuevos, días de calendario, avisos; lo de fuera del alcance no se toca y se avisa) → Aplicar (se publica
   y se anota quién, cuándo, fichero y resumen). Sustituye a «Importar datos», «Importación guiada»,
   «Generar / importar» e «Importar de Project».
8. **Exportar ▾** en el Gantt de cada nodo (CSV, PDF, Project XML), para cualquiera.
9. **Configuración**: Equipo en solo lectura con enlace a Usuarios y roles (fuera Añadir y CSV); fuera Proveedores;
   «Cargar ejemplo», «Vaciar» y restaurar copias solo con permiso sobre toda la PBS y con revisión.

## No objetivos
- Fuera de Vértice (página independiente) no hay roles: los permisos de bloque solo aplican dentro de Vértice.
- No se cambia el formato de los CSV ni del XML.

## Enfoques considerados
- A. Arreglar la ventana actual (gating + revisión): rápido, pero siguen seis entradas distintas.
- **B. Asistente único (elegido)**: control e importación amigable en un solo sitio.
- C. Importar solo añade/actualiza: seguro, pero no permite recargar una rama.

## Orden
Bloque 1 → Bloque 2 → Bloque 3, cada uno publicable por separado, con pruebas (motor de Planificación y e2e).

## Decisiones del constructor
- «Responsable de un proyecto» = Owner de un nodo de tipo Product.
- Al convertir una actividad en nodo, el nodo nuevo hereda nombre, responsable y fechas; la actividad original
  desaparece como actividad. Sus dependencias (como predecesora o sucesora) no se pueden colgar de un nodo: se
  quitan y se avisa en un toast cuántas.
- «Aplicar fechas a la PBS» sigue como edición normal.
