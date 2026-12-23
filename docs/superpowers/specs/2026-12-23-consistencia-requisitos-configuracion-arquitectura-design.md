# Consistencia entre Requisitos, Configuración y Arquitectura — diseño

## Por qué

Los tres módulos hablan de lo mismo (límites, equipos y decisiones), pero hoy cada uno guarda su copia. Un límite SWaP puede valer 12 kg en el requisito y 5 kg en Configuración sin que nadie lo avise. La regla nueva: **cada dato tiene un dueño; los demás lo leen y lo enseñan**.

Para los límites, tres reglas del usuario:

1. **El requisito solo lo cambia su dueño**, en Requisitos y con su circuito (el Técnico lo prepara, el Responsable lo aprueba; si es de un proveedor o socio, consta como propietario).
2. **El Trader asume los límites de los requisitos** y negocia dentro de ellos.
3. **Una variación que no cabe en un requisito es una solicitud al requisito**, no una decisión de Configuración, porque cambia el contrato con el cliente. Ni el CCB la aplica por su cuenta.

| Dato | Dueño | Los demás |
| --- | --- | --- |
| Límites de masa, volumen, potencia y autonomía, de la aeronave o de un sistema | Requisitos | Configuración los asume |
| Reparto de masa y volumen por sistema, dentro de esos límites | Configuración (Trader) | Requisitos y Arquitectura lo enseñan |
| Banda de CdG y margen eléctrico mínimo | Configuración | — |
| Qué equipos hay | Arquitectura (recursos) | Configuración los trae al árbol y añade masa, posición y consumo |
| Decisión de arquitectura | Arquitectura (ADR) | El CCB la cita en su disposición |

Arquitectura y Configuración siguen **sin activar**. Con ellas fuera, Requisitos se comporta igual que hoy.

## Lo que hay hoy (comprobado)

- Configuración arranca sin errores con el motor actual y pasa sus 58 pruebas.
- Publica en `configuracion/resumen.json` las `asignaciones` L0 y L1 y envía el mensaje `asignacion`, que promete que Requisitos «lo refleja como nueva revisión aprobada». Requisitos no tiene código que lo haga.
- Sus datos de ejemplo no casan con los de Requisitos: 5 kg frente a 12 kg, y `ENE` frente a `EPS`.
- No tiene límite de potencia: solo margen mínimo y autonomía.

## Parte 1 · El Trader asume los límites de los requisitos

### De dónde salen

- **Aeronave:** en Árbol de configuración → Aeronave se elige de qué requisito sale la masa máxima (MTOW), el volumen, la potencia y la autonomía. Se ofrecen los que limitan esa magnitud: SWaP activado o un criterio ≤; para la autonomía, un criterio ≥ en segundos, minutos u horas.
- **Sistemas y subsistemas:** valen los requisitos SWaP de su sistema. Qué sistema es cuál lo dice la traza `req:sis/EPS` ↔ `cfg:<uid>`; sin traza, el mismo código. Si hay varios requisitos para lo mismo, manda el más estricto.
- Solo se guarda el vínculo de la aeronave (`configuracion/kv/limites.json`). Lo demás se calcula al leer.

### Cómo se asumen

- Vale el último valor **Aprobado o Aceptado**. Un borrador o una revisión en curso se enseña, pero no cuenta.
- **No hay botón de aplicar ni campo que editar.** Si el requisito cambia, el límite cambia al abrir Configuración alguien con permiso de edición: se crea una línea base que cita el requisito y su revisión, se conservan las ECO y se avisa en pantalla. Quien solo consulta ve el aviso «límite nuevo, pendiente de asumir».
- Si con el límite nuevo no se cabe, escala como hoy.
- Si el requisito se elimina, se rechaza o deja de limitar esa magnitud, se conserva el último valor y se avisa. Si no se ha podido leer Requisitos, se dice y no se cambia nada.
- **Potencia:** el Trader no la reparte. Se compara la demanda con el límite, sin disparador nuevo.
- Lo que no tiene requisito se sigue escribiendo en Configuración, marcado «sin requisito».

### Negociar dentro

- Una cesión entre sistemas no puede subir la asignación de un sistema por encima de su requisito. Se cede hasta el tope y se dice cuánto falta. Lo mismo al escribir asignaciones en el árbol o en el asistente.
- Mover margen sin pasar ningún tope sigue siendo cosa del Trader (L1).

## Parte 2 · La variación que no cabe es una solicitud al requisito

- **Cuándo:** al valorar una ECO se miran todos los límites que vienen de requisitos: aeronave, sistemas y subsistemas. La afecta a un requisito si lo deja incumplido **y peor que antes**. Una ECO que reduce un exceso ya existente se puede aplicar.
- **Qué pasa:** no se puede aplicar. En su lugar, **Solicitar cambio al requisito** pide un motivo y envía una solicitud por cada requisito afectado: ECO, límite actual, valor necesario, motivo y origen del requisito («Externo: N-01» si viene del cliente). La ECO queda **En espera del requisito**.
- **En Requisitos**, la ficha enseña la solicitud, con el aviso de que cambia el contrato si el origen es externo:
  - **Preparar el cambio** rellena un borrador con el valor necesario. Se guarda, se revisa y se aprueba como cualquier otro cambio.
  - **Rechazar** pide un motivo, y la solicitud se cierra.
- **De vuelta en Configuración:** si el requisito aprobado ya admite la ECO, vuelve a **Pendiente** y se puede aplicar. Si se rechaza, queda **Rechazada por Requisitos** con el motivo; se puede cambiar la ECO y volver a pedirlo. Se calcula con el requisito vigente, no con lo que diga el mensaje: una aprobación por menos valor del pedido no la desbloquea.
- **El CCB** decide lo que es de Configuración (CdG, margen eléctrico, trading sin acuerdo). No puede dar por buena una superación de requisito; hoy ya necesita que no quede ningún disparador activo.
- **Masas reales:** corregir en el árbol la masa de un equipo que ya pesa eso no se bloquea, porque es un dato. Si pasa un límite, escala, y desde el aviso se puede solicitar el cambio.
- **Lo que enseñan los demás:** el resumen publica `reparto` (masa, volumen y decisión por sistema). La ficha del requisito y el ASR de Arquitectura enseñan lo asignado frente al límite. El requisito del que sale la autonomía deja de repartirse en Presupuestos; los presupuestos que ya tuviera se conservan y avisan.
- El mensaje `asignacion` deja de prometer una revisión aprobada: solo informa del reparto.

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

- **Configuración decide y Requisitos refleja** (lo que dice hoy su manual): un límite de cliente cambiaría sin su dueño.
- **Botón «Aplicar» en Configuración** (la primera versión de este diseño): dejaba a Configuración trabajar con un límite distinto del aprobado.
- **Que el CCB apruebe el exceso y avise después:** se incumpliría el contrato antes de renegociarlo.
- **Un registro común de equipos:** obligaría a rehacer los dos módulos; la traza ya lo resuelve.

## Fuera de alcance

- Activar Arquitectura o Configuración, y sus manuales de usuario en la aplicación.
- Las pruebas propias del Árbitro (requisito en texto libre): en Modular no se usan, las sustituye V&V.
- CdG o margen eléctrico tomados de requisitos, y un disparador propio de potencia.
- El presupuesto de energía por equipo en Arquitectura.
