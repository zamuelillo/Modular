# Manual de Costes

Vértice 2.0 · manual del módulo Costes · [manual general](../manual-usuario.md) · [cómo se conectan los módulos](../arquitectura-uso.html)

## Antes de empezar

- **Quién lo ve**: solo el **Administrador** y el **Responsable** de Costes y el superusuario. A diferencia de los demás módulos, Costes **no** admite «solo lectura»: quien no tiene rol no lo ve en la pantalla inicial ni puede abrirlo por un enlace.
- **Tecla 7** en la pantalla inicial.
- **Cabecera común**: proyecto, usuario y roles, ✉ buzón, **Tutorial**, **Buscar** (Ctrl K: actividades y tarifas) y **Cambiar perfil**.

## Para qué sirve

Costes lleva el dinero del proyecto sin duplicar la planificación: un **catálogo de tarifas**, el **presupuesto de cada actividad** (horas × tarifa o importe directo) y el **BAC** (presupuesto a la conclusión) de cada nodo. Las fechas, el avance y la estructura los pone Planificación; Costes solo guarda lo económico. El cuadro **Resumen** da el valor planificado, el valor ganado y el earned schedule; lo que depende del coste real llegará cuando se definan los reales.

## La EDT

La EDT (estructura de descomposición del trabajo) sale de Planificación, con la misma numeración que la exportación a Microsoft Project:

| En Costes | En Planificación |
| --- | --- |
| Cuenta de control | Nodo de la PBS (suma todo lo que cuelga de él) |
| Paquete de trabajo | Actividad (los hitos no llevan presupuesto) |

Planificación publica sus actividades al abrirse. Si Costes avisa de que **Planificación aún no ha publicado sus actividades**, abre Planificación una vez con un rol que pueda editar.

Si una actividad desaparece de Planificación, su presupuesto queda **huérfano**: se ve aparte (no suma en la EDT) con **Reasignar a…** otra actividad o **Borrar**. Nunca se borra solo.

## Tarifas

Se cargan de un CSV (separador `;`), en **Tarifas › Cargar tarifas de un CSV** (fichero o texto pegado), con **Revisar** antes de **Aplicar**:

| Columna | Valores |
| --- | --- |
| Código | Identificador de la tarifa (p. ej. `ING-SR`) |
| Nombre, Perfil | Descripción y perfil profesional |
| Unidad | `hora`, `día` o `unidad` |
| Importe | Euros, con coma o punto decimal (`45,50`) |
| Vigente desde, Vigente hasta | `aaaa-mm-dd` o `dd/mm/aaaa`; vacía = sin límite |

- Varias filas con el mismo código son **tramos de vigencia** de la misma tarifa. La revisión avisa de solapes y huecos.
- Las filas con errores (unidad desconocida, importe no numérico, fechas al revés) salen con su número de fila y no se cargan.
- Las tarifas del CSV sustituyen a las de su código. Una tarifa **en uso** que no viene en el CSV **no se borra**: se conserva con la vigencia cerrada el día anterior. También se puede cerrar a mano con **Cerrar vigencia**.

## Resumen (cuadro de control de costes)

Es la vista que se abre al entrar. Todo se calcula contra la **planificación actual** (aún no hay línea base de coste) y a una **fecha de corte** (hoy, o la que elijas):

- **Indicadores**: BAC, **VP** (valor planificado: el BAC de cada actividad repartido por igual en sus días hábiles, de lunes a viernes, hasta el corte), **VG** (valor ganado: BAC × % de avance de la actividad en Planificación), **SV = VG − VP** y **SPI = VG / VP**. Verde desde 0,95, ámbar desde 0,85, rojo por debajo. **CR, CPI, EAC y VAC** aparecen como «pendiente de reales».
- **Curva S**: VP acumulado, la fecha de corte, el VG y el punto del earned schedule.
- **Plazo (earned schedule)**: ES (dónde debería estar el VG en la curva, en días hábiles), **SPI(t) = ES / AT** y **SV(t) = ES − AT** en días, fin planificado y **fin previsto**; avance técnico (Planificación) frente a económico (VG / BAC), y avisos (actividades sin presupuesto, líneas incompletas, presupuesto huérfano).
- **Por producto** (ordenado por BAC) y **por categoría**.
- **Cierres mensuales**: el Administrador y el Responsable guardan la foto de los indicadores del mes de la fecha de corte (uno por mes; volver a guardarlo lo sustituye). La tabla muestra la tendencia y la vista de productos, la diferencia de VG con el cierre anterior.

Aproximaciones de esta fase: el VP no descuenta festivos ni huecos entre tramos de una actividad (el resumen de Planificación no los publica).

## Presupuesto

En **Presupuesto**, el árbol EDT con el BAC de cada nodo y de cada actividad. Pulsa una actividad para editar sus líneas:

- **Horas × tarifa**: las horas de la **actividad completa** (las que convenga) y una tarifa del catálogo. Se valoran con la tarifa vigente el **día de inicio** de la actividad; si la tarifa cambia antes del fin, la línea lo avisa (la valoración día a día llegará con el reparto en el tiempo). Una tarifa por día cuenta 8 horas por día.
- **Importe**: euros directos (material, subcontratación, viajes, otros).
- Cada línea lleva una **categoría**: mano de obra, material, subcontratación, viajes u otros.

Una línea sin importe (tarifa sin elegir, sin vigencia en el inicio o retirada del catálogo) marca la actividad y sus nodos como **incompleto**: no se suma como cero sin avisar.

## Ajustes (Administrador)

- **Moneda**: euros. **Cierre de indicadores**: mensual.
- **Cifrado con frase de paso** (opcional). El fichero `costes/costes.json` está en la carpeta compartida del proyecto: sin cifrar, quien tenga acceso a la carpeta puede abrirlo. Cifrado (AES-GCM con una clave derivada de la frase), solo lo abre quien conoce la frase.
  - La frase se pide al abrir el módulo y **no se guarda en ningún sitio**. **Si se olvida, los datos no se pueden recuperar.**
  - Al activar el cifrado o cambiar la frase se borran las copias anteriores del historial del fichero (estaban en claro o con la frase anterior).
  - **Desactivar el cifrado** deja el fichero otra vez en claro.
- **Resumen para Dirección**: Costes publica `costes/resumen.json` con totales (BAC total y de los nodos raíz y su primer nivel; nunca tarifas ni líneas) para un cuadro de mando de Dirección. Con el fichero cifrado se publica solo «reservado», salvo que el Administrador marque **Publicar el resumen para Dirección aunque el fichero esté cifrado**.

## Relación con los demás módulos

- **Planificación**: Costes lee su resumen público (nodos, actividades, fechas y número EDT). Planificación no sabe nada de Costes.
- **Trazas**: los paquetes de trabajo se pueden enlazar como `cos:<id de actividad>`.
- **Dirección**: el resumen agregado está pensado para un futuro módulo de Dirección con cuadro de mando; el cuadro Resumen es solo para control de costes dentro del módulo; los indicadores para Dirección se añadirán al mismo resumen más adelante.
