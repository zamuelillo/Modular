# Proveedores en el motor, ajustes del motor, propietario del requisito y recientes (Vértice 2.0.x)

## Para qué

- Saber **de quién es** cada requisito cuando lo tiene un proveedor o socio (solo informativo y para filtrar).
- Que la lista de proveedores y socios sea **del proyecto** (motor), no de Planificación, para que la usen varios módulos.
- Que los ajustes que pasen al motor no alarguen la pantalla inicial: un **botón pequeño por ajuste**.
- Que los **proyectos recientes** no se acumulen uno tras otro con rutas largas.

## No objetivos

- Que el proveedor haga algo con sus requisitos (paquetes, evidencias, aceptación).
- Propietario interno (persona del equipo).
- Migrar al motor otros ajustes en esta entrega (el mecanismo queda preparado).

## Enfoques

Para la lista: (a) **lista única del motor y migración desde Planificación** (elegido: una sola fuente, la usan Requisitos y Planificación); (b) dejarla en Planificación y que Requisitos la lea por su API pública (acopla Requisitos a Planificación y no atiende a «moverla al motor»).
Para los ajustes: (a) **fila de botones con diálogo lateral, registrados una vez** (elegido); (b) un bloque plegable por ajuste (lo de hoy: crece con cada ajuste).
Para recientes: (a) **desplegable «Recientes ▾» con nombre, código y final de la ruta** (elegido); (b) mantener chips acortando la ruta (sigue creciendo en líneas).

## Diseño

### 1. Proveedores y socios en el motor

- Fichero del proyecto `proyecto/proveedores.json`, documento con bloqueo del motor (`conBloqueo`), API en `app/motor/proveedores.js`:
  `leerProveedores(io, P)`, `guardarProveedores(io, P, lista, actor)`, `proveedoresACsv(lista)`, `analizarCsvProveedores(texto)`.
- Entrada: `{ id, nombre, tipo: 'proveedor'|'socio', area, contacto, activo }`. `id` estable (no cambia al renombrar).
  Nombre único sin distinguir mayúsculas. Quitar uno lo marca `activo: false` (sigue resolviéndose en lo que lo usa).
- CSV `Nombre;Tipo;Área;Contacto` (acepta también el antiguo `Name;Area;Contact`, tipo «proveedor»), añadir o sustituir.
- Editan el superusuario y los administradores de cualquier módulo; el resto lo ve en solo lectura.
- **Planificación**: la primera vez que se abre con proveedores propios y el motor no los tiene, los copia al motor
  (emparejando por nombre, sin duplicar). Su pestaña PROVEEDORES pasa a ser un aviso con enlace al panel del motor.
  Subcontratación lee la lista del motor (activos) y sigue enlazando por nombre, como hoy.

### 2. Botones de ajustes del motor

- En la pantalla inicial, bajo el proyecto, una fila «Ajustes:» con un botón pequeño por ajuste: icono, nombre y contador
  (`👥 Usuarios y roles · 6`, `🏢 Proveedores y socios · 4`).
- Cada botón abre su panel en un diálogo lateral. «Usuarios y roles» deja de ser un bloque plegable y pasa a ser el
  primer botón (mismo panel compacto de hoy).
- Registro en el motor (`app/motor/ajustes.js`): `{ id, icono, nombre, contar(ctx), montar(contenedor, ctx) }`; añadir
  un ajuste nuevo es una entrada más.

### 3. Propietario del requisito

- Ficha del requisito: casilla **«Propietario externo»**; marcada, selector con los proveedores y socios activos del motor
  (agrupados por tipo). Se guarda `propietario: { id, nombre }` (el nombre como copia por si el proveedor desaparece).
- No es contenido (no cambia la revisión ni el estado); se edita también en requisitos de DOORS, como las notas.
- Árbol: etiqueta `🏢 <nombre>`; filtro «Propietario» (todos, sin propietario, cada proveedor/socio); la búsqueda lo incluye.
- Si el proveedor ya no está activo o no existe: se muestra el nombre guardado con «(ya no está en la lista)».
- Queda en el registro de Requisitos como cambio sin revisión nueva.

### 4. Proyectos recientes

- Se guardan hasta 10 (hoy 8) con nombre y código del proyecto cuando se conocen (al abrirlo).
- En la pantalla inicial, un botón **«Recientes ▾»** despliega una lista: nombre y código en una línea, debajo en gris el
  último tramo de la ruta (ruta completa en el título), y una ✕ para quitarlo. Sin recientes, no hay botón.
- Las carpetas que ya no existen se ven atenuadas (se comprueba al desplegar).

### Pruebas

- Lógica: API de proveedores (alta, renombre con id estable, baja lógica, CSV nuevo y antiguo, nombres duplicados),
  migración desde la PBS sin duplicar, propietario en el modelo de Requisitos (no cambia revisión; en DOORS se permite),
  recientes (máximo 10, quitar, nombre guardado).
- Navegador: botones de ajustes y diálogo; proveedores en el motor y en Subcontratación; propietario en la ficha, árbol y
  filtro; desplegable de recientes.

### Entregas

1. Proveedores en el motor y botones de ajustes (2.0.3). 2. Propietario del requisito (2.0.4). 3. Recientes (2.0.5).

## Decisiones mías (revisables)

- Quién edita la lista: superusuario y administradores de cualquier módulo.
- Baja lógica de proveedores en lugar de borrado.
- Diálogo lateral para cada ajuste.
- Recientes: hasta 10, con atenuado de carpetas inexistentes.
