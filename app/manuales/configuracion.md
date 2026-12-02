# Manual de Configuración

Vértice 2.0 · manual del módulo Configuración (Árbitro SWaP) · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Acceso**: el módulo aparece con cualquiera de sus roles: **Administrador**, **Responsable** (jefe de sistema, decide en el foro L1), **Técnico** o **Revisor**. Las funciones **Miembro del CCB** y **Presidente del CCB** se asignan aparte. Todo se gestiona en la pantalla inicial › **Usuarios y roles**.
- **Solo lectura**: sin rol de edición puedes ver todo, pero no se guarda nada. Un aviso arriba lo indica.
- **Datos**: se guardan en la carpeta del proyecto (`configuracion/`), como el resto de módulos. El equipo y la persona activa salen del registro de usuarios: no hay proyectos ni equipo propios.

## Para qué sirve

Es la autoridad sobre la configuración física de la aeronave:

- el **árbol de configuración** (estructura del producto, EBOM);
- el **balance SWaP**: masa, volumen, centro de gravedad y margen eléctrico;
- las **variaciones** (ECO) y el nivel de decisión que exigen: L2 técnico, L1 foro del jefe de sistema, L0 CCB.

## Pestañas

| Pestaña | Para qué |
| --- | --- |
| Resumen | Nivel de decisión, márgenes, disparadores activos y variaciones pendientes |
| Árbol de configuración | Elementos físicos, lógicos y documentales; qué participa en SWaP; BOM industrial; revisiones y comparador |
| Trader SWaP | Asignaciones por sistema y su estado |
| Balance eléctrico | Potencia y energía frente al margen mínimo |
| Pruebas V&V | Dependencias técnicas propias del Árbitro (uso local) |
| Variaciones | Crear, valorar y aplicar ECO; ver qué nivel de decisión piden |
| Informes, Datos (CSV), Asistente, Manual | Exportaciones, importación masiva y ayuda del propio Árbitro |

## Decisiones y CCB

- Una variación que dispara L0 (MTOW, volumen total, CdG, margen eléctrico o autonomía) bloquea la configuración. Solo un **miembro o el presidente del CCB** puede registrar la disposición o revertir con la configuración bloqueada.
- Cada cambio de asignaciones crea una **decisión** (D-001, D-002…) con su nivel (CCB o L1), la ECO que la origina, la fecha y quién la tomó. La primera publicación crea D-001 «Línea base inicial».

## Requisitos SWaP gestionados

Configuración publica sus **asignaciones**:

- de nivel L0: MTOW, volumen, CdG (ideal ± tolerancia), margen eléctrico y autonomía;
- de nivel L1: masa y volumen de cada sistema.

Requisitos las refleja solo, como requisitos de tipo RES:

- **No se editan en Requisitos.** Un aviso indica «Gestionado por Configuración · Aprobado por CCB/foro L1» con la decisión de origen.
- Cuando cambia una asignación, el requisito sube de revisión con estado **Aprobado** sin pasar otra vez por revisión. Al Revisor solo le llega un aviso.
- Para pedir un cambio, usa **Pedir cambio al Árbitro** en el requisito. Llega como petición al buzón de Configuración.

## Re-verificación en V&V

En el editor de una actividad de V&V, la sección **Depende de (Configuración)** sirve para elegir:

- los elementos del árbol de los que depende la actividad;
- las categorías a las que es sensible: masa, posición, eléctrico o geometría.

Cuando se aplica una variación que cambia uno de esos elementos (o un conjunto que lo contiene) en una categoría marcada, las ejecuciones anteriores pasan a **Pendiente de re-verificación**. El motivo indica la ECO y quién la decidió. Si no marcas ninguna categoría, la afecta cualquier cambio de esos elementos.

## BOM industrial

En el detalle de cada elemento físico del árbol (bloque **BOM industrial**) puedes indicar:

- número de pieza (PN) y revisión;
- fabricar o comprar, y el proveedor;
- cantidad por conjunto;
- efectividad por número de serie (desde–hasta);
- si la pieza se serializa.

Secciones del árbol relacionadas:

- **Catálogo COTS**: piezas comerciales del proyecto. Al elegir una en un elemento se rellenan el PN, el proveedor y «comprar», y la masa si aún no la tenía.
- **BOM plana**: cantidades totales por PN y revisión, calculadas como el producto de las cantidades de la rama. Se puede filtrar por número de serie y exportar a CSV. Avisa de los elementos físicos sin PN.
- **Comparar revisiones**: altas, bajas y cambios (estructura, PN, revisión, cantidades, masa…) entre dos revisiones del árbol, o entre una revisión y el estado actual.

La BOM no cambia el balance SWaP ni genera nada que publicar al Trader.

## Relación con otros módulos

| Módulo | Relación |
| --- | --- |
| Requisitos | Recibe las asignaciones SWaP como requisitos gestionados; envía peticiones de cambio |
| V&V | Marca para re-verificar las actividades que dependen de elementos cambiados |
| Calificación y Planificación | Pueden trazar a elementos del árbol (`cfg:<id>`) desde el panel de trazas |
| Cuadro de mando | Muestra nivel de decisión, márgenes, variaciones pendientes y disparadores |
