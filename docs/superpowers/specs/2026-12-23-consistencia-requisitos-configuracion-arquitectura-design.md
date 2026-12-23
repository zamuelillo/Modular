# Consistencia entre Requisitos, Configuración y Arquitectura — diseño

## Por qué

Los tres módulos hablan de lo mismo (límites, equipos y decisiones), pero hoy cada uno guarda su copia. Un límite SWaP puede valer 12 kg en el requisito y 5 kg en Configuración sin que nadie lo avise. La regla nueva: **cada dato tiene un dueño; los demás lo leen y lo enseñan**.

| Dato | Dueño | Los demás |
| --- | --- | --- |
| Límite global de masa y volumen, y autonomía | Requisitos | Configuración lo aplica |
| Reparto de masa y volumen por sistema | Configuración (Trader) | Requisitos y Arquitectura lo enseñan |
| Banda de CdG y margen eléctrico mínimo | Configuración | — |
| Qué equipos hay | Arquitectura (recursos) | Configuración los trae al árbol y añade masa, posición y consumo |
| Decisión de arquitectura | Arquitectura (ADR) | El CCB la cita en su disposición |

Arquitectura y Configuración siguen **sin activar**. Con ellas fuera, Requisitos se comporta igual que hoy.

## Lo que hay hoy (comprobado)

- Configuración arranca sin errores con el motor actual y pasa sus 58 pruebas.
- Publica en `configuracion/resumen.json` las `asignaciones` L0 y L1 y envía el mensaje `asignacion`, que promete que Requisitos «lo refleja como nueva revisión aprobada». Requisitos no tiene código que lo haga.
- Sus datos de ejemplo no casan con los de Requisitos: 5 kg frente a 12 kg, y `ENE` frente a `EPS`.
- No tiene límite de potencia: solo margen mínimo y autonomía.

## Parte 1 · El límite global lo fija el requisito

- En **Árbol de configuración → Aeronave**, los campos MTOW, volumen máximo y autonomía tienen «Tomar de un requisito…». Ofrece los requisitos con un límite de esa magnitud: masa y volumen, del SWaP activado o de un criterio ≤; autonomía, de un criterio ≥ en segundos, minutos u horas.
- Se guarda solo el vínculo (`configuracion/kv/limites.json`: `{ mtow_g: 'req:UAV-L0-001' }`). El estado se calcula al leer, así que no puede quedarse viejo:

| Estado | Cuándo | Qué se ve |
| --- | --- | --- |
| Al día | El valor coincide | «Lo fija UAV-L0-001 · rev 3». El campo no se edita |
| Cambiado | El requisito está Aprobado o Aceptado y el valor difiere | «5 000 g → 12 000 g» y botón **Aplicar** |
| Sin aprobar | El requisito está en otro estado y el valor difiere | Se enseña el valor propuesto, sin botón |
| Perdido | Requisito eliminado, rechazado o sin límite de esa magnitud | Aviso; el valor se conserva hasta soltar o cambiar el vínculo |
| Sin leer | No se ha podido leer Requisitos | Se dice, y no se decide nada |

- **Aplicar** edita la línea base por el camino de siempre (`guardarBase`): crea su LB, vuelve a aplicar las ECO, recalcula y, si no cabe, escala. No es automático: un cambio de límite puede bloquear la configuración y alguien tiene que verlo. Lo hace quien edita Configuración; el valor ya lo aprobó Requisitos.
- Si no se puede cumplir, **Pedir cambio** envía al buzón de Requisitos el límite actual, lo previsto y el motivo (mensaje nuevo `limite`).
- **Potencia:** Configuración enseña el límite del requisito junto a la demanda calculada, sin disparador nuevo.
- **CSV y asistente:** pueden traer otro valor. El vínculo se conserva y sale como «Cambiado».

## Parte 2 · El reparto por sistema lo decide el Trader

- El resumen publica `reparto`: por sistema, código, masa, volumen y la decisión (D-nnn) que lo fijó. Los límites con vínculo dejan de publicarse como asignación de Configuración.
- **Qué sistema es cuál:** manda la traza `req:sis/EPS` ↔ `cfg:<uid>`, que se crea en la ficha del elemento. Si no hay traza, vale el mismo código.
- **En la ficha del requisito**, bajo la masa o el volumen: «Configuración asigna 0,86 kg a este sistema (D-004)». Si difiere del «Asignado», aviso y botón **Usar este valor**, que rellena el campo del borrador. Se guarda y se revisa como cualquier cambio.
  - Mi decisión: Requisitos no se reescribe solo ni salta su revisión, como dice hoy el manual de Configuración. El manual se corrige.
- **En el ASR de Arquitectura**, el límite SWaP enseña también esa asignación. Un requisito del que Configuración toma la autonomía deja de poder repartirse en Presupuestos. Los presupuestos que ya tuviera se conservan y avisan de que ahora se reparte en Configuración.
- El mensaje `asignacion` se sigue enviando, con un texto que dice lo que pasa de verdad.

## Parte 3 · Los equipos nacen en Arquitectura

- En el árbol, **Traer de Arquitectura** lista los recursos no retirados sin elemento. Al elegir uno se crea el elemento, con su nombre, dentro del que esté seleccionado, y la traza `cfg:<uid>` ↔ `arq:<id>`. Un recurso físico entra como hardware propio y uno de software como `SW_FW`; el tipo se puede cambiar.
- La ficha del elemento tiene el panel de trazas común, para enlazar lo que ya existe y para avisar si el recurso ha cambiado.
- Un recurso puede tener varios elementos (dos baterías iguales). Un elemento tiene un recurso.
- Se pueden seguir creando elementos a mano: tornillería y soportes no son arquitectura. El árbol cuenta los de hardware y software sin equipo, como información.
- En Arquitectura, la ficha del recurso enseña sus elementos con código y masa.

## Parte 4 · El CCB cita un ADR

- Al registrar la **disposición**, el CCB responde «¿Cambia la arquitectura?». Si es que sí, elige un ADR aceptado; sin él no se registra. Si es que no, sigue como hoy.
- Queda en el registro de decisiones y en el resumen (`disposiciones`). El ADR enseña «Citado por el CCB el 23/12/2026».
- Sin Arquitectura en Vértice no se pregunta.

## Lo común

- **Unidades:** `app/motor/unidades.js` es el único sitio que convierte. Base: g, m³, W, Wh y min.
- **API de Requisitos:** `publico.js` da los límites (`leerLimites`) y lo que Presupuestos usa hoy de dentro. Con eso desaparece uno de los fallos de activación.
- **Módulos ausentes:** cada módulo mira si el otro está declarado antes de importarlo. Si falta, no enseña nada suyo.
- **Ficha del requisito:** el panel de trazas incluye los recursos y demás elementos de Arquitectura cuando está activa.
- **Permisos:** los de cada módulo; nadie escribe en la carpeta de otro. Las trazas y los mensajes van por el motor.

## Alternativas descartadas

- **Configuración decide y Requisitos refleja** (lo que dice hoy su manual): un límite de cliente cambiaría sin pasar por revisión.
- **Sincronizar solo, sin botón:** más cómodo, pero bloquearía la configuración sin que nadie lo hubiera visto.
- **Un registro común de equipos:** obligaría a rehacer los dos módulos; la traza ya lo resuelve.

## Fuera de alcance

- Activar Arquitectura o Configuración, y sus manuales de usuario en la aplicación.
- Las pruebas propias del Árbitro (requisito en texto libre): en Modular no se usan, las sustituye V&V.
- Límite de potencia con disparador, y CdG o margen eléctrico tomados de requisitos.
- El presupuesto de energía por equipo en Arquitectura.
