# Costes fase 3: subcontratos comprometidos e informe para Dirección

Estado: **para aprobar** (6-12-2026). Sigue a `2026-12-06-costes-valor-ganado-design.md` (fases 1 y 2 hechas).

## Por qué

- **Comprometido**: contabilizar por adelantado la facturación pendiente de los subcontratos. Así el cuadro de costes
  muestra lo que ya está atado, aunque aún no haya llegado la factura. Es una **provisión** sobre lo esperado, no lo
  que acabará siendo real.
- **Exportación**: Dirección recibe el cuadro en **PDF** (informe) y en **CSV** (los números).

## Decisiones (con el usuario, 6-12-2026)

| # | Decisión |
| --- | --- |
| 1 | **Planificación gestiona el subcontrato** (paquete, ofertas, adjudicación, estado). Costes no lo duplica ni lo edita |
| 2 | La **traza** entre los dos es el **número de pedido (PO)**, que nace en **Planificación** al adjudicar |
| 3 | Costes **lee** los subcontratos de Planificación, se le **mete el importe** y se **compromete** el coste |
| 4 | Las **facturas** (costes incurridos) van ligadas al subcontrato por su **PO** |
| 5 | **Pendiente** = comprometido − facturado (mínimo 0). Al **finalizar** el subcontrato, el pendiente pasa a **0**, se haya facturado lo previsto o no |
| 6 | Solo se puede **finalizar** si Planificación tiene el subcontrato en el estado **Facturado** (nuevo, tras Entregado). Finalizar es un paso de Costes, no automático |
| 7 | Exportación: **página de informe para Dirección** que se imprime o guarda como PDF desde el navegador, y **un CSV por tabla** del cuadro |
| 8 | **Fuera de esta fase**: techo de gasto I+D+I, marca de I+D, contrataciones propuestas |

## Objetivos, no objetivos y antiobjetivos

- **Objetivos**: ver por subcontrato y en el cuadro lo comprometido, lo facturado y lo pendiente; el «coste atado»
  (CR + pendiente); avisos de lo que falta; informe PDF y CSV para Dirección.
- **No objetivos**: gestionar ofertas o proveedores en Costes; importes de ofertas; flujo de aprobación de pedidos;
  conexión con un ERP; generar el PDF sin el navegador.
- **Antiobjetivos** (sería un fracaso aunque funcione): que el comprometido cambie la cifra de coste real (CR) o el CPI;
  que Planificación vuelva a tener importes; que se pueda poner a cero lo pendiente con facturas aún por llegar sin que
  Planificación haya dicho «Facturado»; un informe que sea la pantalla con botones.

## Enfoques considerados

- **Traza** (elegido: por el resumen público de Planificación, como la línea base). Leer el fichero interno de
  Planificación ataría los módulos y saltaría permisos.
- **PDF**: (1) hoja de impresión sobre el Resumen, barato pero sale la pantalla; (2) **página de informe preparada para
  imprimir** (elegido); (3) librería de PDF: dependencia nueva y cambios en la política de seguridad, no compensa.
- **CSV**: **uno por tabla** (elegido) frente a uno con secciones, que se abre mal en Excel.

## Planificación

- Estados del subcontrato: Propuesto → Solicitud de oferta → Adjudicado → En curso → Entregado → **Facturado**. Los
  datos existentes no cambian (el nuevo estado va al final).
- **Nº de pedido (PO)** del paquete: campo de texto en la ficha del paquete, editable desde que está Adjudicado. **Único**
  dentro del proyecto: no se guarda un PO que ya tiene otro paquete *(decisión del constructor)*. Quitar la
  adjudicación no borra el PO (se avisa). El estado Facturado lo pone quien hoy puede cambiar el estado.
- El **resumen público** (el que ya lee Costes, `resumenActividades` / `vxResumen`) añade
  `subcontratos: [{ id, po, nombre, nodo, actividades: [ids], proveedor, estado }]`, con `id` el del nodo del paquete.
  `actividades`: las actividades asignadas a Subcontratación; si el paquete es el nodo entero o solo tareas de la PBS,
  todas las actividades del nodo y sus descendientes *(decisión del constructor)*.
  Sin importes. Entran todos los paquetes; los que no tienen PO también (Costes los muestra como «sin pedido»).
- El manual de Planificación (Subcontratación) explica el PO y el estado Facturado.

## Costes

### Datos

`costes.json` añade `compromisos: { [idPaquete]: { po, importe, fecha, por, finalizado?: { fecha, por } } }`.
La clave es el id del paquete (su nodo), que no cambia; el `po` se guarda al comprometer y se actualiza si Planificación
lo corrige, para que el compromiso no se pierda *(decisión del constructor)*. Las facturas se ligan por el texto del PO:
una factura con un PO antiguo sale en el aviso «PO que no existe».

- `importe`: euros (céntimos exactos, como el resto). `fecha`: día en que se compromete (por defecto, hoy; editable).
- Los reales (incurridos) añaden `po?`. El CSV de incurridos acepta una columna opcional **Pedido** al final:
  `Fecha;Actividad;Tipo;Categoría;Concepto;Tasa;Horas;Importe;Referencia;Pedido`. Los CSV sin esa columna siguen valiendo.

### Cálculo (a la fecha de corte)

Solo cuentan los compromisos con fecha ≤ corte (los posteriores no entran en ningún total) *(decisión del
constructor)*. Por cada subcontrato:

- `facturado` = suma de los incurridos con ese PO y fecha ≤ corte.
- `pendiente` = 0 si está finalizado con fecha ≤ corte o si la fecha de compromiso es posterior al corte; si no,
  max(0, importe − facturado).
- `exceso` = max(0, facturado − importe) (desviación sobre lo comprometido).
- Un subcontrato con facturas pero sin comprometer muestra su facturado (en su fila y en los totales) con pendiente 0
  y el aviso «sin comprometer» *(decisión del constructor)*.

Total: comprometido, facturado, pendiente. **Coste atado = CR + pendiente.** Por producto: el pendiente de los
subcontratos cuyo nodo cuelga del producto. El comprometido **no** entra en CR, CPI, EAC ni VP.

### Pantallas

- **Nueva vista «Subcontratos»** (entre Incurridos y Tasas). Una fila por subcontrato que llega de Planificación:
  PO, paquete, proveedor, estado en Planificación, comprometido, facturado, pendiente y acciones.
  - **Comprometer** (Administrador o Responsable): importe y fecha. Solo con PO. Se puede corregir el importe mientras
    no esté finalizado.
  - **Finalizar** (Administrador o Responsable): solo si el estado en Planificación es Facturado. Guarda fecha y
    quién. Se puede **reabrir** (solo el Administrador).
  - Las facturas de cada subcontrato se ven al desplegar la fila (los incurridos con su PO).
- **Incurridos**: campo **Pedido** (opcional) al anotar, con los PO conocidos; columna en la lista; columna en el CSV.
- **Resumen**: KPI **Comprometido pendiente** y **Coste atado**; columna de pendiente en productos; avisos:
  - subcontrato adjudicado (con PO) sin comprometer;
  - factura con un PO que no existe en Planificación;
  - factura con PO cuya actividad no es del paquete (aviso, no bloquea);
  - subcontrato Facturado sin finalizar;
  - comprometido de un PO que ya no está en Planificación (se conserva y se avisa);
  - subcontrato finalizado que Planificación ya no tiene como Facturado: sigue finalizado y se avisa (reabrir es del
    Administrador) *(decisión del constructor)*;
  - coste atado por encima del EAC.
- **Cierres**: guardan comprometido, facturado y pendiente totales (no por subcontrato) *(decisión del constructor)*.
- **El resumen para Dirección (`costes/resumen.json`) no cambia** en esta fase: lo lee el cuadro de mando de la 2.5, en
  otro repositorio, y cambiar ese contrato no se hace desde aquí *(decisión del constructor)*.

### Informe para Dirección

Botón **«Informe para Dirección»** en el Resumen. Abre una vista de documento (sin cabecera de la app, sin pestañas ni
controles salvo **Imprimir / PDF** y **Volver**, que no se imprimen), a la fecha de corte del Resumen:

1. Cabecera: proyecto, fecha de corte, línea base con la que se mide, fecha de emisión.
2. Indicadores: BAC, VP, VG, CR, comprometido pendiente, coste atado, CPI, SPI, EAC, VAC, SPI(t), fin previsto.
3. Curva S.
4. Por producto (BAC, VG, CR, CPI, pendiente).
5. Por meses.
6. Subcontratos (PO, paquete, proveedor, estado, comprometido, facturado, pendiente).
7. Últimos cierres (hasta 6) y avisos.

Impresión en claro aunque la app esté en oscuro, A4 vertical, tablas que no se parten a mitad de fila.

### CSV por tabla

Menú **«Exportar CSV»** en el Resumen con: indicadores (una fila por nodo de la EDT con sus indicadores), por meses,
cierres y subcontratos. Separador «;», coma decimal, UTF-8 con BOM (lo abre bien Excel), nombre
`costes-<tabla>-<proyecto>-<corte>.csv`. Mismo mecanismo de descarga que Requisitos.

## Restricciones

- Línea 2.0.x en `main`; sin dependencias nuevas; política de seguridad (`aplicar-csp.py --comprobar`) al día.
- Céntimos enteros en todas las sumas. Sin DOM en la lógica (como `reales.js`, `indicadores.js`).
- Permisos comprobados en los manejadores (no solo ocultos): comprometer y finalizar, Administrador o Responsable;
  reabrir, Administrador.
- Manuales (Costes, Planificación, general), `CAMBIOS.md` y tutorial al día; pruebas unitarias y e2e.

## Lo que queda al constructor

- La maquetación del informe y del menú de CSV; los textos de los avisos.
- Cómo se ve el PO en la ficha del paquete de Planificación.
- La estructura interna de módulos (p. ej. un `compromisos.js` sin DOM).
