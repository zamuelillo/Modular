# Manual del Cuadro de mando

Vértice 2.0 · manual del módulo Cuadro de mando · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Acceso**: el módulo aparece si tienes el rol **Dirección** o **Administrador**, o «solo lectura». Los asigna el superusuario en la pantalla inicial › **Usuarios y roles**.
- **Solo lectura**: el cuadro no cambia nada en los módulos ni guarda datos propios; lee lo que cada módulo publica en la carpeta del proyecto.

## Para qué sirve

Reúne en una página lo principal de cada módulo del proyecto y las alertas que necesitan atención, para seguimiento de dirección o para una reunión.

## Indicadores

Un bloque por módulo con cuatro cifras clave y un color (verde: bien; azul: información; ámbar: atención; rojo: problema):

| Módulo | Indicadores |
| --- | --- |
| Requisitos | Requisitos y propuestos, aprobados o aceptados, en revisión y pendientes de revisar tras un cambio, SWaP actual por encima de lo asignado |
| V&V | Requisitos verificados, actividades, ejecuciones que hay que re-verificar, fallos y no conformidades abiertas |
| Planificación | Avance, nodos en riesgo o retrasados, fin en los próximos 30 días, vencidos |
| Calificación | Base cerrada, pendientes, requisitos normativos sin método de cumplimiento, programas y su última baseline |
| Roadmap | Familias, nodos tecnológicos, decisiones con punto de no retorno en 90 días, puntos de no retorno vencidos sin ruta |
| Configuración | Nivel de decisión (L2, L1 o L0), margen de masa y eléctrico, variaciones pendientes y disparadores activos |

Un módulo que todavía no tiene datos en el proyecto no aparece. **Abrir …** lleva al módulo.

## Alertas

Lista única ordenada de lo más grave a lo menos (rojo, ámbar). Cada alerta abre el objeto en su módulo con un enlace directo. Se filtra por módulo.

## Actualizar e imprimir

El cuadro se actualiza solo cada 30 segundos y con **Actualizar**. **Imprimir / PDF** saca el cuadro sin la cabecera, para una reunión.

## Roles en Cuadro de mando

| Administrador | Dirección |
| --- | --- |
| Configura el cuadro y asigna sus roles | Consulta los indicadores y las alertas de todos los módulos (solo lectura) |

## Relación con los demás módulos

El Cuadro de mando solo **lee**: los resúmenes que publican V&V, Planificación y Calificación, el documento oficial de Requisitos y el escenario de Roadmap (y el resumen de Configuración cuando existe). No escribe en ningún módulo. Sus enlaces usan las referencias comunes (`req:`, `vv:`, `plan:`, `cal:`, `road:`) para abrir cada objeto en su módulo.
