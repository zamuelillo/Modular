# Manual de Configuración

Modular 3.0 · manual del módulo Configuración (Árbitro SWaP) · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Acceso**: el módulo aparece con cualquiera de sus roles: **Administrador**, **Responsable** (jefe de sistema, decide en el foro L1), **Técnico** o **Revisor**. Las funciones **Miembro del CCB** y **Presidente del CCB** se asignan aparte. Todo se gestiona en la pantalla inicial › **Usuarios y roles**.
- **Solo lectura**: sin rol de edición puedes ver todo, pero no se guarda nada. Un aviso arriba lo indica.
- **Datos**: se guardan en la carpeta del proyecto (`configuracion/`), como el resto de módulos. El equipo y la persona activa salen del registro de usuarios: no hay proyectos ni equipo propios.
- **Aspecto**: el mismo que el resto de Modular (claro u oscuro según el equipo). **📘 Manual** abre este manual.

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
| V&V | Actividades del módulo V&V que dependen de elementos del árbol, con su estado y motivos de re-verificación |
| Variaciones | Crear, valorar y aplicar ECO; ver qué nivel de decisión piden |
| Informes, Datos (CSV), Asistente | Exportaciones, importación masiva y el asistente para crear la línea base |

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

## V&V ligada a la configuración

En el editor de una actividad de V&V, la sección **Depende de (Configuración)** sirve para elegir:

- los elementos del árbol de los que depende la actividad;
- las categorías a las que es sensible: masa, posición, eléctrico o geometría.

Las pruebas propias del Árbitro no se usan en Modular. La pestaña **V&V** de Configuración muestra las actividades del módulo V&V que dependen de elementos del árbol, con su estado y los motivos de re-verificación, y enlaza a cada una. La ficha de cada elemento del árbol muestra también qué actividades dependen de él.

Cuando se aplica una variación que cambia uno de esos elementos (o un conjunto que lo contiene) en una categoría marcada, las ejecuciones anteriores pasan a **Pendiente de re-verificación**. El motivo indica la ECO y quién la decidió. Si no marcas ninguna categoría, la afecta cualquier cambio de esos elementos.

## EBOM

El árbol de configuración es la **EBOM** del producto. La sección Árbol es una tabla jerárquica con las columnas *Nivel · Part Number / Estructura · Nombre · Rev · Tipo · Cant. · M/B/C · S/N · Efectividad*; a la derecha, la ficha del elemento, que se cierra con ✕ (eliminar está al pie, con confirmación). «＋ Elemento» y «＋ Hijo» piden código, nombre y tipo antes de crear; «⧉ Duplicar» pide confirmación. **Cant.** es lo que lleva cada unidad del padre (4 brazos, 1 motor por brazo). La ficha muestra arriba el **total por aeronave** y de dónde sale (por ejemplo, «1 por Brazo × 4 = 4»).

| Campo | Valores |
| --- | --- |
| Tipo | `ASSEMBLY` (conjunto), `HW_CUSTOM` (hardware propio), `HW_COTS` (hardware comercial), `SW_FW` (software o firmware), `DOC` (documento), `FUNC` (agrupación funcional) |
| MAKE / BUY / COTS | `MAKE` (fabricar), `BUY` (comprar), `COTS` (comercial modificado; internamente `COTS_MOD`) |
| Part Number y revisión | texto; sin PN, la tabla muestra el código |
| Cantidad y unidad | mayor que 0; u, m, ml o g |
| S/N | si la pieza se serializa |
| Efectividad | etiquetas de configuración o variante (`ALL`, `CFG-02`, `EO-IR`): se marcan en la ficha o se escriben separadas por comas; `ALL` o vacío = todas. Opcionalmente, un rango de números de serie (desde–hasta) |
| Notas técnicas | texto libre |

- Solo `ASSEMBLY`, `HW_CUSTOM` y `HW_COTS` pueden participar en el **SWaP** (casilla ☑). `SW_FW`, `DOC` y `FUNC` nunca.
- `FUNC` agrupa sin ser pieza: no sale en la BOM y su cantidad no multiplica.
- Filtro **Configuración** y **S/N** (común al árbol y a la BOM): lo que no aplica a esa configuración o número de serie —él o alguno de sus conjuntos— se oculta, y un aviso dice cuántos elementos quedan fuera. Con «ver también lo que no aplica» se ve tachado.
- Los proyectos anteriores se convierten solos: Físico con hijos → `ASSEMBLY`; Físico sin hijos → `HW_CUSTOM` (o `HW_COTS` si era «comprar»); Lógico → `FUNC`; Documental → `DOC`; fabricar/comprar → `MAKE`/`BUY`.

Secciones del árbol relacionadas:

- **Catálogo COTS**: piezas comerciales del proyecto (PN, revisión, proveedor, unidad, masa, S/N). Al elegir una en un elemento se rellenan PN, proveedor, unidad y `BUY`; el hardware propio pasa a `HW_COTS`, y la masa se copia si aún no la tenía.
- **BOM** (sumarizada; antes «BOM plana» y «Piezas totales»): cada PN aparece una sola vez con las unidades que lleva una aeronave completa. Columnas: PN, revisión, nombre, tipo, **M/B/C**, total por aeronave, **Configuración** (en qué configuraciones se monta: etiquetas del elemento combinadas con las de sus conjuntos, y rango de S/N si lo hay), S/N, proveedor y «Sale de…» («4 en Actuadores» y «2 en Actuadores» suman 6 servos). Filtro rápido *Todas · MAKE · BUY · COTS* con sus contadores; la casilla **incluir conjuntos** añade los `ASSEMBLY` (útil para lanzar la compra o fabricación de un conjunto completo). Usa el mismo filtro de configuración y S/N que el árbol; con «ver también lo que no aplica» lo que queda fuera sale tachado. Pulsando una cabecera se ordena; pulsando un PN se abre su ficha. El CSV exporta lo que se ve. Los elementos sin PN salen con su código y la marca «sin PN».
- **Comparar revisiones**: altas, bajas y cambios (estructura, tipo, PN, revisión, make/buy, cantidades, efectividad, masa…) entre dos revisiones del árbol o con el estado actual.
- **Importar / exportar**: el CSV del árbol lleva también las columnas `pn`, `rev`, `mb`, `cant`, `unidad`, `sn`, `efectividad` y `notas`.

La EBOM no cambia el balance SWaP ni genera nada que publicar al Trader.

## Relación con otros módulos

| Módulo | Relación |
| --- | --- |
| Requisitos | Recibe las asignaciones SWaP como requisitos gestionados; envía peticiones de cambio |
| V&V | Marca para re-verificar las actividades que dependen de elementos cambiados |
| Calificación y Planificación | Pueden trazar a elementos del árbol (`cfg:<id>`) desde el panel de trazas |
| Cuadro de mando | Muestra nivel de decisión, márgenes, variaciones pendientes y disparadores |
