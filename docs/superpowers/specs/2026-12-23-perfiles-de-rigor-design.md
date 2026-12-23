# Perfiles de rigor y pantalla «¿Listo?» — diseño

## Por qué

Arquitectura ya detecta lo que falta (actividades sin recurso, fronteras sin contrato, ASR sin ADR, presupuestos excedidos…), pero casi todo son avisos que no impiden nada: solo bloquean los errores de flujos, y solo en las vistas L3 y P3. Una maqueta y una entrega al cliente se tratan igual, y nadie puede responder de un vistazo «¿podemos cerrar la línea base?».

**Objetivo:** que cada proyecto elija cuánto se le exige, que eso decida qué se puede aprobar y cerrar, y que se vea qué falta.

**No entra:** exigencias al crear o dibujar (siempre se puede); condiciones para aprobar un ICD, un contrato o un ADR; avisos por los ASR y ADR que siguen propuestos; enseñar «¿Listo?» en otros módulos; activar Arquitectura. No se toca el motor ni Requisitos: lo que falte en un requisito lo cambia su dueño.

## Formas de hacerlo

- **A. Tres perfiles fijos.** Lo más simple, pero un caso justificado obliga a bajar el perfil entero.
- **B. Cada regla configurable.** Lo más flexible, pero «Estricto» significaría algo distinto en cada proyecto.
- **C. Perfiles fijos con excepciones justificadas — elegida por el usuario.**

## 1 · El perfil

En **Ajustes**, el administrador elige **Exploración**, **Estándar** o **Estricto**. Vale para todo el equipo. Los proyectos existentes empiezan en Exploración. Se guarda quién cambió el perfil, cuándo y de cuál a cuál, y «¿Listo?» lo enseña: bajar el perfil para poder aprobar deja rastro.

Cada regla tiene un nivel mínimo a partir del cual bloquea:

| Bloquea desde | Reglas |
| --- | --- |
| **Siempre** (errores, sin excepción posible) | relación no permitida, nodo aislado, flujo sin origen o destino, flujo duplicado o contradictorio, horizonte incoherente, conexión mal formada |
| **Estándar** | capacidad sin requisito; servicio sin requisito, si el ajuste lo pide; actividad o nodo sin recurso; frontera externa o crítica sin contrato; presupuesto excedido; riesgo aceptado vencido |
| **Estricto** | ASR sin ADR ni presupuesto; ASR, ADR, elemento o presupuesto por revisar; ICD o contrato con cambios, suelto o **sin aprobar** (aviso nuevo); frontera sin definir; componente que declara interfaces y no tiene ICD; externo sin referencia; actividad sin capacidad; recurso sin asignación lógica ni ADR; función incompleta; conexiones que no llevan el flujo; presupuesto incompleto o repartido de más; partida que supera su cuota o sin elemento |
| **Nunca** (solo avisa) | sin capa C3, código repetido, servicio sin actividad, realización directa, enlace directo, conexión sin interfaz, interfaz sin componente |

El aviso nuevo sale cuando un ICD o contrato abierto no tiene ninguna versión aprobada. Sin él, un borrador vacío bastaría para dar una frontera por cubierta. En Exploración y Estándar solo avisa.

## 2 · Qué impide

- **Enviar a revisión y aprobar una vista:** los bloqueos que tocan esa vista.
- **Cerrar una línea base:** los bloqueos que tocan alguna vista **aprobada**, que son las que se congelan, y los de ASR, ADR, presupuestos y documentos que no tocan ninguna vista. Lo que solo afecta a vistas sin aprobar se enseña como «Fuera de esta línea base» y no impide cerrar. Proponer una línea base no exige nada.

**Cuándo un aviso toca una vista:** si su elemento, flujo, conexión o relación está en ella, con el mismo criterio que usa la línea base para congelar. Un ASR toca las vistas con elementos trazados a su requisito; un ADR, las de los elementos que gobierna; un presupuesto, las de los elementos de sus partidas.

**Si algo no se ha podido leer, no se da por bueno.** Con Estándar o Estricto, si faltan los requisitos o las trazas no se aprueba ni se cierra, y se dice. Si el fichero de ajustes existe y no se puede leer, tampoco, con ningún perfil: se conserva el último perfil conocido en pantalla y no se toma por Exploración. Antes de aprobar o cerrar se releen los ajustes, las trazas y los requisitos.

Subir el perfil **no quita aprobaciones**. «¿Listo?» lista las vistas aprobadas que hoy no pasarían.

## 3 · Excepciones

- El **Responsable** exime un bloqueo concreto con **motivo** y **fecha de revisión** (hoy o posterior). Queda quién y cuándo.
- Vale para una regla en un elemento, hasta esa fecha incluida. Después, vuelve a bloquear.
- **Si cambia lo que decía el aviso, deja de valer** y hay que revisarla: se eximió lo que se leyó, no lo que venga después. Cambiar el nombre del elemento también la invalida.
- Se puede retirar. Una excepción retirada o vencida se puede volver a dar; se conserva el historial.
- **No se eximen** los errores del modelo ni los presupuestos: para estos ya existe **Aceptar riesgo**, y dos caminos para lo mismo confundirían. Hoy un riesgo vencido no se puede volver a aceptar; se corrige, para que tenga salida.
- Se guardan en `arquitectura/vertice/excepciones/`, una por fichero, con los mismos conflictos y copias que lo demás.

## 4 · La pantalla «¿Listo?»

Junto a Decisiones y Presupuestos, para todos los roles:

```
¿Listo?   Perfil: Estándar (lo puso ana el 23/12)
NO LISTO · 3 bloqueos · 1 excepción · 5 avisos

Vistas        6 de 8 aprobadas · fuera: L4-P4, P3
Trazabilidad  ✗ C1-4 «Vigilar» no está trazada a ningún requisito   [Ir] [Eximir…]
Contratos     ✗ Frontera entre P3-1 y P3-4: externa y sin contrato  [Ir] [Eximir…]
              ○ P3-2 … eximido por luis hasta el 31/01: «motivo»    [Ir] [Retirar]
Presupuestos  ✗ PTO-0002 no cumple su límite                        [Ir]
Decisiones    ✓
Aprobadas que hoy no pasarían: C1 «Capacidades»
Fuera de esta línea base (2) ▸
```

- Bloques: Vistas, Modelo, Trazabilidad, Asignación, Contratos, Decisiones y Presupuestos. Uno sin nada pendiente sale con ✓.
- **LISTO** exige al menos una vista aprobada y ningún bloqueo. Si falta por leer algo: **SIN COMPROBAR**, nunca LISTO.
- Al intentar aprobar o cerrar con bloqueos, el mensaje dice cuántos son y lleva a esta pantalla.
- En el panel de avisos, los que bloquean con el perfil actual se marcan «bloquea».

## 5 · Lo que queda escrito

- **Al cerrar una línea base** se congela con ella: perfil, avisos y excepciones vigentes, con su motivo. Entra en su hash. Las líneas base anteriores conservan el suyo y siguen saliendo íntegras.
- **PDF y paquete de diseño:** un anexo «Estado para la línea base». Si el documento es de una línea base, sale el estado congelado; si esta es anterior a los perfiles, no hay anexo.

## Lo que decide quien lo construya

Los textos exactos de botones y mensajes, el aspecto de la pantalla (con los estilos que ya usan Decisiones y Presupuestos) y el orden de las filas.
