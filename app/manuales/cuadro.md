# Manual del Cuadro de mando

Vértice 2.0 · manual del módulo Cuadro de mando · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Acceso**: el módulo aparece si tienes el rol **Dirección** o **Administrador**, o «solo lectura». Los asigna el superusuario en la pantalla inicial › **Usuarios y roles**.
- **Solo lectura**: el cuadro no cambia nada en los módulos; lee lo que cada módulo publica en la carpeta del proyecto. Lo único que guarda son sus umbrales (`cuadro/cuadro.json`).
- **Costes** solo lo ven **Dirección** y el **Administrador** del cuadro (y el superusuario); quien entra en «solo lectura» ve el resto de bloques, pero no el de Costes.

## Para qué sirve

Reúne en una página lo principal de cada módulo del proyecto y las alertas que necesitan atención, para seguimiento de dirección o para una reunión.

## Indicadores

Un bloque por módulo con cuatro cifras clave y un color (verde: bien; azul: información; ámbar: atención; rojo: problema):

| Módulo | Indicadores |
| --- | --- |
| Requisitos | Requisitos y propuestos, aprobados o aceptados, en revisión y pendientes de revisar tras un cambio, SWaP actual por encima de lo asignado |
| V&V | Requisitos verificados, actividades, ejecuciones que hay que re-verificar, fallos y no conformidades abiertas |
| Planificación | Avance, nodos en riesgo o retrasados, fin en los próximos 30 días (umbral), vencidos |
| Calificación | Base cerrada, pendientes, requisitos normativos sin método de cumplimiento, programas y su última baseline |
| Roadmap | Familias, nodos tecnológicos, decisiones con punto de no retorno en 90 días (umbral), puntos de no retorno vencidos sin ruta |
| Costes | Presupuesto (BAC), rendimiento de coste (CPI), rendimiento de plazo (SPI(t) o SPI, con el fin previsto) y estimación al final (EAC) con su margen o desviación |

Un módulo que todavía no tiene datos en el proyecto no aparece. **Abrir …** lleva al módulo.

**De cuándo son los datos.** Cada bloque dice «datos del dd/mm hh:mm»: la última vez que el módulo publicó cambios (cada módulo publica al abrirlo alguien con permiso de edición; Requisitos y Roadmap, al publicar su documento). Si pasan **más de 3 días** (umbral), la fecha sale en ámbar y hay una alerta ámbar «Datos de hace N días» que lleva al módulo: las cifras pueden no estar al día.

**Costes** se ve a partir de su resumen para Dirección, que se publica al abrir Costes: solo totales, nunca tasas ni líneas. Si el fichero de Costes está cifrado, el bloque dice «Reservado» y no enseña cifras, salvo que su Administrador active en Ajustes «Publicar el resumen para Dirección». Quien ve el bloque pero no tiene rol en Costes ve las cifras, sin el enlace al módulo («Sin acceso al módulo»). Sus indicadores solo miden las actividades con presupuesto: el rendimiento de plazo dice «sobre N de M actividades» cuando no las cubren todas, y hay una alerta ámbar (el plazo de las actividades sin presupuesto, vencidas o no, no cuenta en el SPI; por eso Costes puede ir bien de plazo mientras Planificación tiene nodos vencidos). Las alertas de Costes avisan de CPI o SPI por debajo de 1, de lo gastado y comprometido por encima del EAC, de un presupuesto incompleto o huérfano y de un resumen calculado con una planificación anterior.

## Alertas

Agrupadas por módulo y tipo («Planificación · Vencidos», «V&V · Re-verificar»…), de lo más grave a lo menos (rojo, ámbar). Cada grupo enseña como mucho 5 (umbral) y dice cuántas quedan, con enlace al módulo; cada alerta abre el objeto en su módulo con un enlace directo. Se filtra por módulo. Las fechas van en dd/mm/aaaa y los estados de Planificación en español («En riesgo», «Retrasado»).

## Umbrales

El **Administrador** del cuadro los cambia en **Umbrales del cuadro**, al final de la página, y se guardan en el proyecto para todos:

| Umbral | De partida | Rango |
| --- | --- | --- |
| Datos antiguos a partir de (días) | 3 | 1–60 |
| Fin próximo en Planificación (días) | 30 | 1–365 |
| Punto de no retorno próximo en Roadmap (días) | 90 | 1–730 |
| Alertas visibles por grupo | 5 | 1–50 |

**Valores de partida** los restablece.

## Actualizar e imprimir

El cuadro se actualiza solo cada 30 segundos y con **Actualizar**. **Imprimir / PDF** saca el cuadro sin la cabecera, para una reunión.

## Roles en Cuadro de mando

| Administrador | Dirección |
| --- | --- |
| Configura el cuadro y asigna sus roles | Consulta los indicadores y las alertas de todos los módulos (solo lectura) |

## Relación con los demás módulos

El Cuadro de mando solo **lee**: los resúmenes que publican V&V, Planificación y Calificación, el documento oficial de Requisitos, el escenario de Roadmap y el resumen para Dirección de Costes. No escribe en ningún módulo. Sus enlaces usan las referencias comunes (`req:`, `vv:`, `plan:`, `cal:`, `road:`) para abrir cada objeto en su módulo.
