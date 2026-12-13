/* ===== Manual interactivo · <vista-manual> y <guia-manual> ============= *
 * Presentación, tutorial guiado sobre la propia aplicación y repaso.
 * Las lecciones prácticas se hacen en MODO PRÁCTICA: la sesión del
 * usuario se guarda aparte (clave 'manual-respaldo' de la base de datos
 * local), se carga la demo UAV-X7 y, al terminar, se restaura la sesión.
 * Cada tarea se comprueba sola leyendo el estado real del Árbitro.
 * El progreso del manual es una preferencia de interfaz (localStorage).
 * ===================================================================== */
const Manual = {
  K: 'arbitro.manual.v1', s: null, ev: new EventTarget(),
  cargar() {
    try { this.s = JSON.parse(LS.get(this.K) || 'null'); } catch { this.s = null; }
    const d = { practica: false, li: 0, done: [], f: {}, visto: {}, qa: {}, sec: 'pres', slide: 0 };
    this.s = { ...d, ...(this.s || {}) };
  },
  guardar() { LS.set(this.K, JSON.stringify(this.s)); },
  cambio() { this.guardar(); this.ev.dispatchEvent(new Event('c')); },
  item: id => Store.cola.find(i => i.delta.id === id),
  aplicado: id => !!Store.motor?.historial.some(h => h.eco === id),

  async iniciarPractica() {
    if (this.s.practica) return;
    await DB.guardar('manual-respaldo', { v: 3, sesion: Store.sesion(), arbol: Store.arbol ?? null });
    if (DB.estado === 'error') { this.error = 'No se ha podido guardar tu sesión aparte (' + DB.error + '). La práctica no se ha iniciado.'; this.cambio(); return; }
    const log = Store.motor.log;
    Store.motor = new MotorCascada(clone(mockState));
    Store.motor.log = [...Store.motor.log, ...log].slice(0, 150);
    Store.motor.registrar('SYS', 'Modo práctica: demo UAV-X7 cargada. Tu sesión está guardada aparte.', 'info');
    Store.fuente = 'Práctica · demo UAV-X7';
    Store.cola = DELTAS_DEMO.map(d => ({ uid: ++Store.uid, delta: clone(d), estado: 'PENDIENTE', resultado: null }));
    Store.acumulado = Store.formResultado = null;
    this.error = '';
    this.s.practica = true; this.s.f = {};
    this.s.done = this.s.done.filter(i => !PRACTICA.includes(i));
    this.cambio(); Store.emit();
  },
  async terminarPractica() {
    let o = null;
    try { o = await DB.get('manual-respaldo'); } catch { o = null; }
    const ses = (o?.v === 2 || o?.v === 3) ? o.sesion : o;
    if (!Store.cargarSesion(ses)) {
      this.error = 'No se ha encontrado tu sesión guardada. Puedes recuperar tu línea base en Datos → Versiones.';
      Store.motor.registrar('SYS', 'Fin del modo práctica sin sesión guardada que restaurar.', 'warn');
    } else {
      Store.motor.registrar('SYS', 'Fin del modo práctica: tu sesión se ha restaurado.', 'ok');
      if (o?.v === 3 && o.arbol?.elementos) { Store.arbol = Arbol.migrar(o.arbol); Arbol._b = Store.motor.base; Arbol.guardar(); Store.emit('arbol'); }
      this.error = '';
    }
    Store.acumulado = Store.formResultado = null;
    await DB.guardar('manual-respaldo', null);
    this.s.practica = false; this.s.f.fin = true;
    this.cambio(); Store.emit();
  },

  /* Actualiza las marcas que dependen de una secuencia de estados y las lecciones completadas. */
  comprobar() {
    const s = this.s, f = s.f, mo = Store.motor;
    if (!mo) return false;
    const antes = JSON.stringify([s.done, f]);
    if (s.practica) {
      const vv01 = mo.state.pruebas.find(t => t.id === 'VV-01');
      if (this.aplicado('ECO-0142')) f.ap142 = true;
      if (f.ap142 && mo.trading.estado === 'RESUELTO') f.trad = true;
      if (vv01?.estado === 'INVALIDADA') f.inv01 = true;
      if (f.inv01 && vv01?.estado === 'VALIDA') f.reval = true;
      if (mo.esc.bloqueado && mo.esc.nivel === 'L0') f.l0 = true;
      if (f.l0 && !mo.esc.bloqueado) f.disp = true;
      for (const id of ['ECO-0142', 'ECO-0144']) { const it = this.item(id); if (it && (it.estado === 'VALORADO' || it.estado === 'APLICADO')) f['val' + id.slice(-3)] = true; }
    }
    if ((Store.asistente?.max ?? 0) >= 5) f.asis = true;
    LECCIONES.forEach((l, i) => { if (!s.done.includes(i) && l.ok(s, f)) s.done.push(i); });
    const cambio = JSON.stringify([s.done, f]) !== antes;
    if (cambio) this.guardar();
    return cambio;
  },
  marcarVisto(tab) { if (!this.s.visto[tab]) { this.s.visto[tab] = true; this.comprobar(); this.cambio(); } }
};

/* Sistema con menos margen de masa (en g) en la configuración actual: respuesta de la lección 3. */
const menorMargen = () => {
  const l = M.metricas(Store.motor.state).sistemas.filter(s => s.asig !== null);
  return l.length ? l.reduce((a, b) => (b.asig - b.masa) < (a.asig - a.masa) ? b : a) : null;
};

const LECCIONES = [
  { t: 'Modo práctica', ir: null,
    b: `<p>El tutorial se hace sobre el propio Árbitro, no sobre una simulación aparte. Para no tocar tus datos, el <b>modo práctica</b> guarda tu sesión completa (línea base, ECO aplicados, cola y trading) y carga la demo <b>UAV-X7</b> con sus cuatro variaciones de ejemplo.</p>
      <p>Mientras dure la práctica verás una franja azul arriba con la tarea en curso: puedes moverte por todas las pestañas y volver aquí cuando quieras. Al final, «Terminar práctica» restaura tu sesión tal como estaba.</p>`,
    task: 'Inicia el modo práctica.', tip: 'Las pruebas de V&V, los borradores de edición y el del asistente no se tocan.',
    ok: s => s.practica || !!s.f.fin },
  { t: 'Línea base y árbol de producto', ir: 'config',
    b: `<p>La ${gl('Línea base', '<b>línea base</b>')} es la configuración aprobada contra la que se mide cualquier cambio. Es un árbol: la aeronave (${gl('L0 · Aeronave', '<b>L0</b>')}), los sistemas (${gl('L1 · Sistema', '<b>L1</b>')}) y sus subsistemas y componentes (${gl('L2 · Subsistema / componente', '<b>L2</b>')}).</p>
      <p>Cada componente tiene masa, volumen, posición X/Y/Z desde el ${gl('Datum', 'datum')} de proa y, si consume o aporta energía, su rol eléctrico. Sistemas y aeronave no se escriben: su masa, su volumen y su CdG se calculan sumando lo que tienen debajo. Los presupuestos de masa y de volumen (las ${gl('Asignación', '<b>asignaciones</b>')}) se fijan por sistema y su suma no debería pasar del ${gl('MTOW')} ni del ${gl('Volumen máximo', 'volumen máximo')}.</p>`,
    task: 'Abre la pestaña «Trader SWaP» y localiza el CdG de la aeronave en las vistas lateral y en planta.', tip: 'Los rombos son el CdG de cada sistema; la cruz, el de la aeronave; la banda verde, la tolerancia.',
    ok: s => !!s.visto.config },
  { t: 'Presupuesto de masa por sistema', ir: 'resumen', pregunta: true,
    b: `<p>El <b>Resumen</b> compara la masa de cada sistema con su asignación. La diferencia es su ${gl('Margen', '<b>margen</b>')}: lo que puede crecer sin salir de su presupuesto. Un sistema que lo supera entra en ${gl('Déficit', '<b>déficit</b>')}.</p>
      <p>La línea blanca de cada barra es el límite. Ámbar significa que se ha consumido más del 97 % de la asignación. Al lado está el mismo presupuesto para el <b>volumen</b>; su ${gl('Unidad de volumen', 'unidad (m³ o L)')} se elige en la barra superior y no cambia los datos, que se guardan siempre en m³.</p>`,
    task: 'Mira el Resumen y responde aquí: ¿qué sistema tiene menos margen de masa, en gramos?', tip: 'Fíjate en la cifra «m» a la derecha de cada sistema, no en el porcentaje.',
    ok: s => !!s.f.q2 },
  { t: 'Valorar antes de aplicar', ir: 'var', practica: true,
    b: `<p>Una <b>variación (${gl('ECO')})</b> es un conjunto de cambios sobre componentes o ${gl('Parámetro CAD', 'parámetros CAD')}: modificar un atributo (= nuevo valor o + incremento), dar de alta o dar de baja un componente.</p>
      <p>«Valorar impacto» la aplica ${gl('Valoración en seco', 'en seco')} sobre una copia del motor y te dice masa, CdG, eléctrico, pruebas que invalidaría y en qué nivel habría que decidirla. Da dos niveles: el ${gl('Nivel optimista / pesimista', '<b>optimista</b>')} (si el trading entre sistemas se cierra con acuerdo) y el <b>pesimista</b> (si no).</p>`,
    task: 'En Variaciones, valora ECO-0142 «Rediseño carenado».', tip: 'Verás L1 optimista y L0 pesimista: Estructuras se pasa de su asignación y depende del trading.',
    ok: (s, f) => s.practica && !!f.val142 },
  { t: 'Aplicar: la cascada y la V&V', ir: 'var', practica: true,
    b: `<p>Al aplicar un ECO, el motor ejecuta la ${gl('Cascada', 'cascada')} en tres pasos:</p>
      <ol class="list-decimal pl-5 space-y-0.5"><li>${gl('Motor topológico', '<b>Topológico</b>')}: invalida las pruebas V&amp;V que dependen del elemento cambiado (o de un antecesor) y son sensibles a esa categoría de cambio, o que dependen del parámetro CAD modificado.</li>
      <li>${gl('Trading de márgenes', '<b>Mercado SWaP</b>')}: recalcula masa por sistema y abre el trading si alguno entra en déficit.</li><li>${gl('Escalamiento', '<b>Escalamiento</b>')}: evalúa los disparadores T0–T8 y fija el nivel de decisión.</li></ol>`,
    task: EN_MODULAR ? 'Aplica ECO-0142 y comprueba en la pestaña «V&V» qué actividades del módulo V&V quedan a re-verificar y por qué.' : 'Aplica ECO-0142 y comprueba en «Pruebas V&V» qué evidencias han quedado invalidadas y por qué.', tip: 'VV-01 cae porque depende del parámetro Volumen_Proa; VV-02 y VV-04, porque son sensibles a la masa y dependen de Estructuras o de la aeronave.',
    ok: (s, f) => s.practica && !!f.ap142 },
  { t: 'Trading de márgenes (L1)', ir: 'resumen', practica: true,
    b: `<p>Estructuras pesa ahora más que su asignación, pero otros sistemas tienen margen: se abre el ${gl('Trading de márgenes', '<b>trading</b>')} y el nivel sube a <b>L1</b> (disparador ${gl('T0')}). Es el foro de los jefes de sistema.</p>
      <p>El trading <b>solo redistribuye asignación</b>, nunca quita masa física. Si se cierra sin acuerdo, o el margen de los demás no llega, el déficit queda sin resolver (${gl('T1')}) y la decisión sube a <b>L0</b>.</p>`,
    task: 'En el Resumen, cubre el déficit de Estructuras cediendo margen (a mano o con «Auto-cubrir»).', tip: 'T0 y su equivalente de volumen, T6, son los únicos disparadores que no bloquean la autonomía L2: si el trading se resuelve, vuelves a L2. El volumen tiene su propio mercado, independiente del de masa.',
    ok: (s, f) => s.practica && !!f.trad },
  { t: 'Recuperar las evidencias', ir: 'vv', practica: true,
    b: `<p>Una ${gl('Prueba invalidada', 'prueba invalidada')} no se borra: queda marcada con el ECO y el motivo. Hay que repetirla o aceptar la evidencia con una justificación. Una prueba <b>pendiente</b> que se ve ${gl('Prueba afectada', 'afectada')} queda señalada, pero no cambia de estado.</p>`,
    task: 'Marca VV-01 como superada (la prueba se ha repetido con la nueva geometría).', tip: '«✔ Superada» en la fila de la prueba. El registro queda en la traza de la cascada.',
    ok: (s, f) => s.practica && !!f.reval },
  { t: 'Escalamiento a L0', ir: 'var', practica: true,
    b: `<p>Un cambio sube al nivel más alto de los disparadores activos:</p>
      <ul class="list-disc pl-5 space-y-0.5"><li><b>L1</b>: ${gl('T0')} trading de masa abierto · ${gl('T6')} trading de volumen abierto · ${gl('T4')} margen eléctrico por debajo del mínimo.</li>
      <li><b>L0</b>: ${gl('T1')} déficit de masa sin resolver · ${gl('T2')} CdG fuera de tolerancia · ${gl('T3')} masa total por encima del MTOW · ${gl('T5')} demanda o energía no cubiertas · ${gl('T7')} déficit de volumen sin resolver · ${gl('T8')} volumen total por encima del máximo.</li></ul>
      <p>Todo salvo T0 y T6 ${gl('Enclavamiento', '<b>enclava</b>')}: la autonomía L2 queda bloqueada y el nivel solo puede subir hasta que se registre la disposición de la revisión.</p>`,
    task: 'Lleva la configuración a L0. Por ejemplo: «Proponer cambio» sobre PRO-MOT-01, posición X +250 mm, y aplícalo.', tip: 'Retrasar 900 g de motor 250 mm desplaza el CdG casi un 4 % de la longitud: fuera de 50,2 ± 2 % → T2.',
    ok: (s, f) => s.practica && !!f.l0 },
  { t: 'Revertir y registrar la disposición', ir: 'resumen', practica: true,
    b: `<p>Con L2 bloqueada puedes seguir <b>valorando</b> variaciones, pero no aplicarlas. La revisión (${gl('CCB')}) decide: revertir el último ECO, reabrir el trading o aceptar la situación.</p>
      <p>Aunque los disparadores desaparezcan, la autonomía no vuelve sola: hay que ${gl('Disposición', '<b>registrar la disposición</b>')}. Así queda constancia de que el nivel superior la ha revisado.</p>`,
    task: 'En el Resumen, revierte el último ECO y registra la disposición para restaurar la autonomía L2.', tip: 'El botón de disposición solo se activa cuando ya no queda ningún disparador activo.',
    ok: (s, f) => s.practica && !!f.disp },
  { t: 'Balance eléctrico', ir: 'elec', practica: true,
    b: `<p>Potencia disponible = generadores + descarga máxima de baterías. Energía: la batería cubre la demanda que no cubren los generadores durante la autonomía requerida.</p>
      <p>Por debajo del margen mínimo salta <b>T4 → L1</b>; si la demanda o la energía no quedan cubiertas, <b>T5 → L0</b>.</p>`,
    task: 'Valora ECO-0144 «Datalink de mayor alcance» y mira qué margen eléctrico cae por debajo del mínimo.', tip: 'La potencia sobra; es la energía de batería para 120 minutos la que se queda corta.',
    ok: (s, f) => s.practica && !!f.val144 },
  { t: 'Montar un proyecto con el asistente', ir: 'asistente',
    b: `<p>Para empezar un programa nuevo, el <b>asistente</b> recorre el árbol de arriba abajo (L0 → L1 → L2 → V&amp;V) y comprueba en cada paso que lo que repartes cabe en el nivel de encima.</p>
      <p>La revisión final dice en qué nivel nacería la línea base. Lo correcto es que ${gl('Nacer en L2', 'nazca en <b>L2</b>')}: sin déficit, CdG en banda y balance eléctrico cubierto. Desde «Configuración» puedes abrir también la línea base vigente en el asistente.</p>`,
    task: 'Abre el asistente, parte del ejemplo UAV-X7 o de la línea base y llega hasta «Revisión».', tip: 'El borrador del asistente es independiente: no cambia nada hasta que pulses «Cargar en el Árbitro».',
    ok: (s, f) => !!f.asis },
  { t: 'Informes y trazabilidad', ir: 'informes',
    b: `<p>La pestaña <b>Informes</b> deja constancia de lo que se decide sin pedir trabajo extra. El ${gl('Registro de decisiones', 'registro de decisiones')} se escribe solo, firmado por la ${gl('Persona activa', 'persona activa')}, y cada entrada lleva una ${gl('Huella y sello', 'huella')} encadenada que delata cualquier alteración.</p>
      <p>Cada línea base cargada, editada o congelada genera su ${gl('Ficha de línea base', 'ficha')} (LB-001, LB-002…) con su contenido y sus diferencias con la anterior. La ${gl('Matriz de trazabilidad', 'trazabilidad')} enseña los huecos de V&amp;V, el ${gl('Informe de ECO', 'informe de ECO')} prepara la decisión del foro y el ${gl('Cuadro ejecutivo', 'cuadro ejecutivo')} resume el estado para dirección.</p>`,
    task: 'Abre la pestaña Informes y recorre el cuadro ejecutivo y una ficha de línea base.', tip: 'En modo práctica el registro y las fichas no se escriben: lo que ves es tu historial real, no el de la demo.',
    ok: s => !!s.visto.informes },
  { t: 'Terminar la práctica', ir: null,
    b: `<p>Ya has recorrido el ciclo completo: línea base, valoración, cascada, trading, evidencias, escalamiento y disposición.</p>
      <ul class="list-disc pl-5 space-y-0.5"><li>«Congelar actual como nueva base» (en Datos) consolida los ECO aplicados en una línea base nueva.</li>
      <li>Todo se guarda solo en la base de datos local del navegador; exporta una copia de seguridad .json para llevarla a otro equipo.</li></ul>`,
    task: 'Termina el modo práctica para recuperar tu sesión.', tip: 'Puedes repetir la práctica cuando quieras: siempre parte de la demo limpia.',
    ok: (s, f) => !!f.fin && !s.practica }
];
Manual.cargar();
const PRACTICA = LECCIONES.map((l, i) => l.practica ? i : -1).filter(i => i >= 0);

const PREGUNTAS = [
  { q: 'En la convención del Árbitro, ¿qué nivel es el más alto?', o: ['L0 · aeronave', 'L1 · sistema', 'L2 · subsistema / componente'], a: 0, e: 'L0 es la aeronave y el CCB de programa; los cambios se deciden en el nivel más bajo cuyo presupuesto los absorbe.' },
  { q: 'Un sistema supera su asignación de masa y otros sistemas tienen margen suficiente. ¿Qué ocurre?', o: ['Escala a L0 y bloquea la autonomía L2', 'Se abre el trading en L1 (T0); si se resuelve, se vuelve a L2', 'Nada: la asignación es orientativa'], a: 1, e: 'T0 lleva el cambio al foro de sistemas pero no enclava: si el déficit se cubre, el disparador desaparece.' },
  { q: '¿Qué hace el trading de márgenes?', o: ['Reduce la masa del sistema en déficit', 'Redistribuye asignación entre sistemas, sin tocar la masa física', 'Aumenta el MTOW'], a: 1, e: 'El trading solo mueve presupuesto. Si no hay margen suficiente o se cierra sin acuerdo, pasa a T1 → L0.' },
  { q: 'Una prueba depende de «Estructuras» y es sensible a MASA. Un ECO cambia la posición X de un componente de Estructuras. ¿Se invalida?', o: ['Sí, porque depende de Estructuras', 'No: el cambio es de POSICIÓN y la prueba solo es sensible a MASA', 'Solo si el cambio supera el 5 %'], a: 1, e: 'Hace falta las dos cosas: depender del elemento (o de un antecesor) y ser sensible a la categoría del cambio. O depender del parámetro CAD que cambia.' },
  { q: 'El CdG X sale de la banda de tolerancia. ¿Qué nivel exige y qué pasa con la autonomía?', o: ['L1, sin bloqueo', 'L0 (T2) y la autonomía L2 queda bloqueada', 'L2: se corrige moviendo un componente'], a: 1, e: 'T2 enclava a L0. Con L2 bloqueada solo se pueden valorar variaciones hasta registrar la disposición.' },
  { q: 'Con la autonomía L2 bloqueada, ¿qué puedes hacer?', o: ['Nada hasta recargar la línea base', 'Valorar variaciones, pero no aplicarlas', 'Aplicar variaciones que reduzcan masa'], a: 1, e: 'La valoración en seco sigue disponible; aplicar exige revertir o resolver y registrar la disposición del nivel escalado.' },
  { q: 'Un sistema supera su asignación de volumen y otros sistemas tienen margen de volumen. ¿Qué ocurre?', o: ['Se compensa con margen de masa', 'Se abre el trading de volumen en L1 (T6), independiente del de masa', 'Escala directamente a L0'], a: 1, e: 'Masa y volumen son mercados separados. Si el trading de volumen falla o no hay margen, pasa a T7 → L0.' },
  { q: 'Cambias la unidad de volumen de m³ a L en la barra superior. ¿Qué pasa con los datos?', o: ['Se multiplican por 1000 al guardarse', 'Nada: se guardan siempre en m³; solo cambia lo que se ve y se escribe', 'El CSV se exporta en litros'], a: 1, e: 'La unidad es una preferencia de pantalla. El CSV usa m³ (volumen_m3) y acepta también columnas en litros (_l).' },
  { q: 'Alguien edita a mano una entrada antigua del registro de decisiones. ¿Qué ocurre?', o: ['Nada: el registro se puede corregir', 'La verificación falla desde esa entrada, porque su huella ya no coincide', 'Se borra el registro completo'], a: 1, e: 'Cada entrada lleva la huella de su contenido y de la anterior. El sello impreso en los informes permite demostrarlo incluso si se reescribiera toda la cadena.' },
  { q: '¿Qué comprueba el asistente antes de cargar una línea base nueva?', o: ['Solo que el CSV tenga el formato correcto', 'Que cada nivel quepa en el de encima y que la línea base nazca en L2', 'Que todas las pruebas estén superadas'], a: 1, e: 'Revisa reparto L0 → L1 → L2, datos completos y los mismos disparadores T0–T5 del motor.' }
];

const DIAPOS = [
  { l: 'Árbitro de Arquitectura Dinámica · UAV / misil', h: 'Cada cambio de diseño, valorado antes de aprobarlo',
    c: `<p class="text-slate-300 text-[13px] max-w-xl">El Árbitro compara una variación contra la línea base y te dice en segundos cómo cambian la masa y el volumen por sistema, el centro de gravedad y el balance eléctrico, qué evidencias de V&amp;V deja sin validez y en qué nivel de la arquitectura hay que decidirla.</p>`,
    svg: `<svg viewBox="0 0 440 260" class="w-full max-w-md" font-family="ui-monospace,monospace" font-size="11">
      ${[['ESTRUCTURAS', 0.97, '#f59e0b'], ['AVIÓNICA', 0.92, '#10b981'], ['PROPULSIÓN', 0.97, '#f59e0b'], ['ENERGÍA', 1.06, '#ef4444']].map(([n, v, c], i) => `<text x="20" y="${28 + i * 58}" fill="#94a3b8">${n}</text><rect x="20" y="${36 + i * 58}" width="360" height="22" rx="3" fill="#1e293b"/><rect x="20" y="${36 + i * 58}" width="${Math.min(400, 300 * v)}" height="22" rx="3" fill="${c}" opacity=".85"/>`).join('')}
      <line x1="320" y1="20" x2="320" y2="250" stroke="#f8fafc" stroke-dasharray="4 4" opacity=".7"/><text x="326" y="252" fill="#94a3b8">asignación</text></svg>` },
  { l: 'El problema', h: 'En un vehículo pequeño, nada cambia solo',
    c: `<ul class="list-disc pl-5 space-y-1 text-slate-300 text-[13px] max-w-xl"><li>Un equipo más pesado o más voluminoso mueve el centro de gravedad, exige más energía y puede no caber.</li><li>Los presupuestos de masa, el centrado y el balance eléctrico viven en hojas separadas y nadie ve el total a la vez.</li><li>Un cambio pequeño en un sistema se come el margen de otro sin que nadie lo decida.</li><li>Una prueba ya superada deja de valer cuando cambia lo que se probó, y a menudo se descubre tarde.</li></ul>`,
    svg: `<svg viewBox="0 0 440 260" class="w-full max-w-md" font-family="ui-monospace,monospace" font-size="12">
      <circle cx="220" cy="130" r="44" fill="#0c4a6e" stroke="#38bdf8" stroke-width="2"/><text x="220" y="127" text-anchor="middle" fill="#bae6fd" font-weight="bold">ECO</text><text x="220" y="145" text-anchor="middle" fill="#7dd3fc" font-size="10">+150 g</text>
      ${[[80, 45, 'Masa / déficit', '#334155'], [360, 45, 'CdG X / Y', '#334155'], [80, 215, 'Balance eléctrico', '#334155'], [360, 215, 'Pruebas V&V', '#7f1d1d']].map(([x, y, t, f]) => `<line x1="220" y1="130" x2="${x}" y2="${y}" stroke="#475569"/><rect x="${x - 62}" y="${y - 15}" width="124" height="30" rx="4" fill="${f}" stroke="#64748b"/><text x="${x}" y="${y + 4}" text-anchor="middle" fill="#e2e8f0">${t.replace('&', '&amp;')}</text>`).join('')}</svg>` },
  { l: 'Qué hace la aplicación', h: 'Una cascada de tres pasos por cada cambio',
    c: `<div class="space-y-2 text-[13px] max-w-xl">
      <div><b class="text-sky-300">[1] Topológico</b> <span class="text-slate-300">— cada prueba V&amp;V está ligada a elementos, parámetros CAD y categorías de cambio. Si coinciden, queda invalidada con su motivo.</span></div>
      <div><b class="text-amber-300">[2] Mercado SWaP</b> <span class="text-slate-300">— masa y volumen por sistema frente a sus asignaciones; si uno entra en déficit, trading entre sistemas para cubrirlo, con un mercado independiente para cada magnitud.</span></div>
      <div><b class="text-red-300">[3] Escalamiento</b> <span class="text-slate-300">— disparadores T0–T8 (déficit de masa o volumen, CdG, MTOW, volumen máximo, eléctrico) que fijan el nivel de decisión L2 → L1 → L0.</span></div></div>`,
    svg: `<svg viewBox="0 0 440 260" class="w-full max-w-md" font-family="ui-monospace,monospace" font-size="11">
      <rect x="150" y="16" width="140" height="46" rx="4" fill="#450a0a" stroke="#ef4444"/><text x="220" y="37" text-anchor="middle" fill="#fca5a5" font-size="18" font-weight="bold">L0</text><text x="220" y="54" text-anchor="middle" fill="#fca5a5">Aeronave · CCB</text>
      <path d="M220 62v18M120 80h200M120 80v14M320 80v14" stroke="#64748b"/>
      <rect x="55" y="94" width="130" height="46" rx="4" fill="#451a03" stroke="#f59e0b"/><text x="120" y="115" text-anchor="middle" fill="#fcd34d" font-size="18" font-weight="bold">L1</text><text x="120" y="132" text-anchor="middle" fill="#fcd34d">Sistema</text>
      <rect x="255" y="94" width="130" height="46" rx="4" fill="#451a03" stroke="#f59e0b"/><text x="320" y="115" text-anchor="middle" fill="#fcd34d" font-size="18" font-weight="bold">L1</text><text x="320" y="132" text-anchor="middle" fill="#fcd34d">Sistema</text>
      <path d="M120 140v16M75 156h90M75 156v12M165 156v12M320 140v16M275 156h90M275 156v12M365 156v12" stroke="#64748b"/>
      ${[40, 130, 240, 330].map(x => `<rect x="${x}" y="168" width="70" height="38" rx="4" fill="#022c22" stroke="#10b981"/><text x="${x + 35}" y="192" text-anchor="middle" fill="#6ee7b7" font-size="15" font-weight="bold">L2</text>`).join('')}
      <text x="40" y="236" fill="#94a3b8">el cambio se decide en el nivel más bajo</text><text x="40" y="252" fill="#94a3b8">cuyo presupuesto lo absorbe</text></svg>` },
  { l: 'Beneficios', h: 'Por qué usarla en cada iteración',
    c: `<div class="grid sm:grid-cols-2 gap-x-5 gap-y-3 text-[12px] max-w-2xl">${[
      ['Impacto inmediato', 'Masa, CdG, eléctrico y V&V a la vez, sin rehacer hojas de cálculo.'],
      ['Valoración en seco', 'Cada variación se prueba sobre una copia antes de aplicarla, con nivel optimista y pesimista.'],
      ['Trazabilidad e informes', 'Registro firmado a prueba de manipulación, ficha de cada línea base, matriz de trazabilidad y cuadro ejecutivo.'],
      ['Decisión al nivel correcto', 'Disparadores explícitos, enclavamiento y disposición registrada.'],
      ['Proyectos consistentes', 'El asistente monta la línea base nivel a nivel y comprueba que nace en L2.'],
      ['Local y en CSV', 'Un único HTML sin servidor: los datos de I+D no salen del equipo.']].map(([b, p]) => `<div class="border-t-2 border-sky-600 pt-1.5"><b class="text-slate-100 text-[13px]">${b}</b><p class="text-slate-400">${p}</p></div>`).join('')}</div>`,
    svg: `<svg viewBox="0 0 440 260" class="w-full max-w-md" font-family="ui-monospace,monospace" font-size="11">
      <rect x="20" y="16" width="400" height="228" rx="6" fill="#0f172a" stroke="#334155"/>
      <rect x="20" y="16" width="400" height="28" rx="6" fill="#1e293b"/><text x="34" y="35" fill="#94a3b8">Cola de variaciones · valoración en seco</text>
      <text x="34" y="66" fill="#64748b">ECO        Δ MASA   CdG X    V&amp;V  NIVEL</text>
      ${[['ECO-0142', '+150 g', '49,20 %', '3', 'L1', '#f59e0b', '#fcd34d'], ['ECO-0143', '0 g', '52,97 %', '3', 'L0', '#ef4444', '#fca5a5'], ['ECO-0144', '+30 g', '50,48 %', '3', 'L1', '#f59e0b', '#fcd34d'], ['ECO-N005', '−40 g', '50,31 %', '0', 'L2', '#10b981', '#6ee7b7']].map(([e, m, c, v, n, col, tx], i) => `<rect x="30" y="${76 + i * 38}" width="380" height="30" rx="3" fill="#1e293b"/>
        <text x="40" y="${96 + i * 38}" fill="#e2e8f0">${e}</text><text x="133" y="${96 + i * 38}" fill="#cbd5e1">${m}</text><text x="200" y="${96 + i * 38}" fill="${n === 'L0' ? '#fca5a5' : '#cbd5e1'}">${c}</text><text x="290" y="${96 + i * 38}" fill="${v === '0' ? '#6ee7b7' : '#fca5a5'}">${v}</text>
        <rect x="344" y="${82 + i * 38}" width="34" height="18" rx="3" fill="${col}" opacity=".25" stroke="${col}"/><text x="361" y="${95 + i * 38}" text-anchor="middle" fill="${tx}" font-weight="bold">${n}</text>`).join('')}
      <text x="34" y="236" fill="#64748b">compara antes de aplicar</text></svg>` },
  { l: 'Cómo se trabaja', h: 'De la línea base a la decisión',
    c: `<ol class="list-decimal pl-5 space-y-1 text-slate-300 text-[13px] max-w-xl"><li><b class="text-slate-100">Línea base</b>: con el asistente, desde CSV o editándola en la aplicación.</li><li><b class="text-slate-100">Variación</b>: un ECO con cambios de masa, posición, eléctrico o parámetros CAD; se valora antes de aplicarlo.</li><li><b class="text-slate-100">Cascada</b>: pruebas invalidadas, trading de márgenes y disparadores.</li><li><b class="text-slate-100">Decisión</b>: en L2, L1 o L0; con disposición registrada si hubo escalamiento. Cuando se consolida, se congela como nueva línea base; todo queda en el registro y en su ficha.</li></ol>
      <p class="text-[12px] text-slate-500 mt-2">El tutorial reproduce este ciclo sobre la propia aplicación, con la demo UAV-X7 y sin tocar tus datos.</p>`,
    svg: `<svg viewBox="0 0 440 260" class="w-full max-w-md" font-family="ui-monospace,monospace" font-size="12">
      <g stroke="#38bdf8" stroke-width="2" fill="#0f172a">
        <rect x="30" y="30" width="160" height="58" rx="4"/><rect x="250" y="30" width="160" height="58" rx="4"/>
        <rect x="250" y="168" width="160" height="58" rx="4"/><rect x="30" y="168" width="160" height="58" rx="4" fill="#0c4a6e"/></g>
      <g stroke="#38bdf8" stroke-width="2" fill="none"><path d="M190 59h52M236 53l8 6-8 6M330 88v72M324 154l6 8 6-8M250 197h-52M204 191l-8 6 8 6M110 168v-72M104 102l6-8 6 8"/></g>
      <g text-anchor="middle"><text x="110" y="55" fill="#e2e8f0">1 · Línea base</text><text x="110" y="74" fill="#94a3b8" font-size="10">asistente · CSV · edición</text>
        <text x="330" y="55" fill="#e2e8f0">2 · Variación</text><text x="330" y="74" fill="#94a3b8" font-size="10">ECO valorado en seco</text>
        <text x="330" y="193" fill="#e2e8f0">3 · Cascada</text><text x="330" y="212" fill="#94a3b8" font-size="10">V&amp;V · trading · T0–T5</text>
        <text x="110" y="193" fill="#e2e8f0">4 · Decisión</text><text x="110" y="212" fill="#7dd3fc" font-size="10">L2 → L1 → L0</text></g>
      <text x="220" y="133" text-anchor="middle" fill="#64748b" font-size="10">congelar como nueva base</text>
      <path d="M180 140h80" stroke="#475569" stroke-dasharray="3 3"/></svg>` }
];


/* Glosario: [término, categoría, definición, pestaña donde se ve] */
const GLOSARIO = [
  ['L0 · Aeronave', 'Niveles', 'Nivel más alto de decisión: la aeronave completa. Decide la revisión de arquitectura de aeronave (CCB de programa). Lo exigen T1, T2, T3, T5, T7 y T8.', 'resumen'],
  ['L1 · Sistema', 'Niveles', 'Nivel intermedio: la revisión de arquitectura de sistema, con los jefes de sistema. Lo exigen T0 y T6 (trading de masa o de volumen abierto) y T4 (margen eléctrico insuficiente).', 'resumen'],
  ['L2 · Subsistema / componente', 'Niveles', 'Nivel por defecto: autonomía de ingeniería. Un cambio se queda aquí si cabe en los presupuestos de sistema y no activa ningún disparador.', 'resumen'],
  ['Escalamiento', 'Niveles', 'Subida de la decisión a L1 o L0 porque el impacto de un cambio sale del ámbito del nivel actual. El nivel requerido es el más alto de los disparadores activos.', 'resumen'],
  ['Enclavamiento', 'Niveles', 'Todo escalamiento salvo T0 y T6 bloquea la autonomía L2. El nivel solo puede subir y no vuelve a L2 hasta registrar la disposición, aunque los disparadores desaparezcan.', 'resumen'],
  ['Autonomía L2 bloqueada', 'Niveles', 'Estado tras un escalamiento enclavado: se pueden valorar variaciones, pero no aplicarlas.', 'var'],
  ['Disposición', 'Niveles', 'Registro de que la revisión del nivel escalado ha decidido. Solo se puede registrar cuando ya no queda ningún disparador activo; restaura la autonomía L2.', 'resumen'],
  ['CCB', 'Niveles', 'Change Control Board: comité de control de cambios del programa. Es el foro de decisión de L0; puede revertir un ECO o reabrir el trading.', 'resumen'],

  ['Línea base', 'Modelo', 'Configuración aprobada contra la que se mide cualquier cambio. Se carga desde CSV, se edita en el «Árbol de configuración» y se publica al Trader, o se monta con el asistente.', 'datos'],
  ['Configuración actual', 'Modelo', 'Línea base más los ECO aplicados. Lo que difiere de la línea base se resalta en ámbar.', 'config'],
  ['Árbol de producto', 'Modelo', 'Jerarquía aeronave → sistemas → subsistemas → componentes. Masa, CdG y potencias de cada rama se calculan sumando sus componentes.', 'config'],
  ['Sistema', 'Modelo', 'Primer nivel del árbol (L1). Es el que lleva las asignaciones de masa y de volumen.', 'config'],
  ['Subsistema', 'Modelo', 'Agrupación de componentes dentro de un sistema. No tiene datos propios: todo se calcula desde sus componentes.', 'config'],
  ['Componente', 'Modelo', 'Hoja del árbol con datos propios: masa, volumen, posición X/Y/Z, rol eléctrico, potencia y, si es batería, capacidad.', 'config'],
  ['Datum', 'Modelo', 'Origen de posiciones: la punta de proa. X positivo hacia cola, Y positivo hacia el ala derecha, Z positivo hacia arriba. Todo en mm.', 'config'],
  ['Parámetro CAD', 'Modelo', 'Valor geométrico ligado a un elemento (p. ej. Volumen_Proa). Si una variación lo cambia, cuenta como cambio de GEOMETRÍA e invalida las pruebas que dependen de él.', 'config'],
  ['MTOW', 'Modelo', 'Maximum Take-Off Weight, masa máxima al despegue. Es el presupuesto de masa de la aeronave; superarlo activa T3.', 'config'],
  ['Longitud de referencia', 'Modelo', 'Longitud sobre la que se expresa el CdG X en porcentaje.', 'config'],

  ['CdG', 'Masa y centrado', 'Centro de gravedad: Σ(masa · posición) / Σ masa. Se calcula para cada sistema, subsistema y para la aeronave.', 'config'],
  ['CdG ideal y tolerancia', 'Masa y centrado', 'Posición X objetivo del CdG (en % de la longitud de referencia) y banda admitida a su alrededor. Salir de la banda activa T2.', 'config'],
  ['Tolerancia lateral', 'Masa y centrado', 'Desviación máxima del CdG en Y, en mm. Con valor 0 no se controla.', 'config'],
  ['SWaP', 'Masa y centrado', 'Size, Weight and Power: tamaño (volumen), peso y potencia, los recursos limitados que se reparten en el diseño.', 'resumen'],
  ['Asignación', 'Masa y centrado', 'Presupuesto de masa (g) o de volumen (m³) de un sistema. Las sumas deberían coincidir con el MTOW y con el volumen máximo.', 'resumen'],
  ['Margen', 'Masa y centrado', 'Asignación menos lo que hoy ocupa el sistema (masa o volumen): lo que puede crecer sin entrar en déficit. Es lo que puede ceder en el trading.', 'resumen'],
  ['Déficit', 'Masa y centrado', 'Masa o volumen de un sistema por encima de su asignación. Abre el trading de esa magnitud.', 'resumen'],
  ['Volumen', 'Volumen', 'Espacio que ocupa cada componente. Se guarda siempre en m³; los sistemas y la aeronave suman el de sus componentes.', 'config'],
  ['Volumen máximo', 'Volumen', 'Presupuesto de volumen de la aeronave, que se reparte entre sistemas. Con 0 no hay control de volumen. Superarlo activa T8.', 'config'],
  ['Unidad de volumen', 'Volumen', 'Preferencia de pantalla, m³ (por defecto) o L, elegida en la barra superior. No cambia los datos: 1 m³ = 1000 L.', 'resumen'],
  ['Trading de volumen', 'Volumen', 'Mercado de asignaciones de volumen entre sistemas, independiente del de masa. Abierto → T6 (L1); fallido o imposible → T7 (L0).', 'resumen'],

  ['Trading de márgenes', 'Trading', 'Mercado entre sistemas para cubrir un déficit cediendo asignación de los que tienen margen. Hay uno para la masa y otro, independiente, para el volumen. Solo redistribuye presupuesto: nunca reduce masa ni volumen físicos.', 'resumen'],
  ['Trading ABIERTO', 'Trading', 'Hay déficit y el margen de los demás sistemas basta para cubrirlo. Activa T0 (masa) o T6 (volumen) → L1, sin enclavar.', 'resumen'],
  ['Trading RESUELTO', 'Trading', 'El déficit se ha cubierto con cesiones. El disparador T0 o T6 desaparece.', 'resumen'],
  ['Trading FALLIDO', 'Trading', 'Ventana cerrada sin acuerdo. El déficit queda sin resolver: T1 (masa) o T7 (volumen) → L0. El CCB puede reabrirla.', 'resumen'],
  ['Trading IMPOSIBLE', 'Trading', 'El margen donante total es menor que el déficit: no cabe en los presupuestos de sistema. T1 (masa) o T7 (volumen) → L0.', 'resumen'],
  ['Cesión', 'Trading', 'Traspaso de asignación de un sistema donante a uno en déficit, limitado por el margen del donante y el déficit del receptor.', 'resumen'],
  ['Auto-cubrir', 'Trading', 'Cubre el déficit automáticamente tomando primero de los sistemas con más margen.', 'resumen'],

  ['Demanda', 'Eléctrico', 'Suma de potencias de los componentes con rol CARGA.', 'elec'],
  ['Potencia disponible', 'Eléctrico', 'Generadores más la descarga máxima de las baterías.', 'elec'],
  ['Margen de potencia', 'Eléctrico', '(Disponible − demanda) / demanda, en %.', 'elec'],
  ['Energía requerida', 'Eléctrico', 'Demanda no cubierta por los generadores multiplicada por la autonomía requerida, en Wh.', 'elec'],
  ['Margen de energía', 'Eléctrico', '(Capacidad de baterías − energía requerida) / energía requerida, en %.', 'elec'],
  ['Margen eléctrico mínimo', 'Eléctrico', 'Umbral de los márgenes de potencia y de energía. Por debajo se activa T4.', 'elec'],
  ['Rol eléctrico', 'Eléctrico', 'CARGA (consume W), BATERÍA (W máximos de descarga y Wh de capacidad), GENERADOR (W continuos) o ninguno.', 'elec'],

  ['ECO', 'Variaciones', 'Engineering Change Order: una variación de diseño con uno o varios cambios, aplicados en orden.', 'var'],
  ['MOD / ALTA / BAJA', 'Variaciones', 'Tipos de cambio: modificar un atributo de un componente o parámetro, dar de alta un componente nuevo o eliminar uno existente.', 'var'],
  ['Op «=» y «+»', 'Variaciones', '«=» fija un valor nuevo; «+» suma un incremento (positivo o negativo) al valor actual.', 'var'],
  ['Valoración en seco', 'Variaciones', 'Aplicación de una o varias variaciones sobre una copia del motor para ver su impacto sin cambiar nada.', 'var'],
  ['Nivel optimista / pesimista', 'Variaciones', 'Resultado de la valoración si el trading L1 se cierra con acuerdo (optimista) o si falla y pasa a T1 (pesimista).', 'var'],
  ['Cola de variaciones', 'Variaciones', 'Lista de ECO pendientes, valorados, aplicados o rechazados. Se puede valorar el impacto acumulado de todos los pendientes.', 'var'],
  ['Revertir', 'Variaciones', 'Deshace el último ECO aplicado y restaura la configuración y las evidencias V&V previas.', 'resumen'],
  ['Congelar como nueva base', 'Variaciones', 'Convierte la configuración actual (línea base + ECO aplicados) en una línea base nueva.', 'datos'],

  ['V&V', 'V&V', 'Verificación y validación: el plan de pruebas que demuestra que el diseño cumple sus requisitos.', 'vv'],
  ['Métodos E / A / I / D', 'V&V', 'Ensayo, Análisis, Inspección y Demostración.', 'vv'],
  ['Dependencia', 'V&V', 'Elementos o parámetros CAD de los que depende una prueba. Marcar un sistema cubre toda su rama; «Aeronave completa» cubre todo.', 'vv'],
  ['Sensibilidad', 'V&V', 'Categorías de cambio que invalidan la prueba: MASA, POSICIÓN, ELÉCTRICO o GEOMETRÍA.', 'vv'],
  ['Prueba invalidada', 'V&V', 'Prueba válida que deja de valer porque un ECO cambió algo de lo que depende, en una categoría a la que es sensible, o un parámetro CAD suyo. Guarda el ECO y el motivo.', 'vv'],
  ['Prueba afectada', 'V&V', 'Prueba pendiente alcanzada por un ECO antes de ejecutarse. Queda señalada, pero no cambia de estado.', 'vv'],
  ['Cobertura', 'V&V', 'Un componente está cubierto si al menos una prueba depende de él o de alguno de sus antecesores.', 'vv'],

  ['Cascada', 'Motor', 'Secuencia que se ejecuta al aplicar un ECO: [1] topológico, [2] mercado SWaP, [3] escalamiento.', 'resumen'],
  ['Motor topológico', 'Motor', 'Paso [1] de la cascada: decide qué pruebas V&V invalida cada cambio.', 'vv'],
  ['T0', 'Disparadores', 'Un sistema supera su asignación de masa y el trading de masa está abierto → L1. No enclava (igual que T6).', 'resumen'],
  ['T1', 'Disparadores', 'Déficit de masa no resuelto (trading fallido o imposible) → L0.', 'resumen'],
  ['T2', 'Disparadores', 'CdG X fuera de la banda o |CdG Y| por encima de la tolerancia lateral → L0.', 'config'],
  ['T3', 'Disparadores', 'Masa total por encima del MTOW → L0.', 'resumen'],
  ['T4', 'Disparadores', 'Margen de potencia o de energía por debajo del mínimo → L1.', 'elec'],
  ['T5', 'Disparadores', 'Demanda mayor que la potencia disponible, o energía requerida mayor que la capacidad de baterías → L0.', 'elec'],
  ['T6', 'Disparadores', 'Un sistema supera su asignación de volumen y el trading de volumen está abierto → L1. No enclava.', 'resumen'],
  ['T7', 'Disparadores', 'Déficit de volumen no resuelto (trading de volumen fallido o imposible) → L0.', 'resumen'],
  ['T8', 'Disparadores', 'Volumen total por encima del volumen máximo (si está definido) → L0.', 'config'],

  ['Publicar al Trader', 'Herramienta', 'Convierte el Árbol de configuración (los elementos marcados «participa en SWaP») en una nueva línea base. Los ECO ya aplicados se reaplican sobre ella y queda una revisión del árbol.', 'arbol'],
  ['Asistente de proyecto', 'Herramienta', 'Monta una línea base de arriba abajo (L0 → L1 → L2 → V&V) comprobando en cada paso que cada nivel cabe en el de encima.', 'asistente'],
  ['Nacer en L2', 'Herramienta', 'Una línea base nace en L2 si al cargarla no se activa ningún disparador: sin déficit de masa ni de volumen, CdG en banda, masa y volumen dentro de sus máximos y balance eléctrico cubierto.', 'asistente'],
  ['Modo práctica', 'Herramienta', 'Modo del manual que guarda tu sesión aparte, carga la demo UAV-X7 y la restaura al terminar.', 'manual'],
  ['Base de datos local', 'Herramienta', 'IndexedDB del navegador donde se guarda todo al momento. Sobrevive a cerrar el navegador; se pierde si se borran los datos de sitios.', 'datos'],
  ['Versiones', 'Herramienta', 'Instantánea de cada línea base cargada o guardada (las 50 últimas), que se puede restaurar o exportar.', 'datos'],
  ['Registro de decisiones', 'Herramienta', 'Historial automático de lo que se decide en el Árbitro (líneas base, ECO, trading, escalamientos, disposiciones, pruebas). Solo admite añadir entradas y cada una va firmada por la persona activa.', 'informes'],
  ['Huella y sello', 'Herramienta', 'Cada entrada del registro lleva una huella SHA-256 encadenada con la anterior; el sello es la última huella. Si alguien altera una entrada, la verificación falla desde ahí.', 'informes'],
  ['Persona activa', 'Herramienta', 'Miembro del equipo que firma lo que se registra. Se elige en la barra superior o en Informes → Equipo.', 'informes'],
  ['Ficha de línea base', 'Informes', 'Documento que se genera solo para cada línea base (LB-001, LB-002…): contenido, presupuestos, diferencias con la anterior, ECO incorporados y aprobación opcional.', 'informes'],
  ['Matriz de trazabilidad', 'Informes', 'Vista requisito → pruebas → elementos calculada con los datos de las pruebas, con los huecos de cobertura.', 'informes'],
  ['Informe de ECO', 'Informes', 'Informe imprimible de una variación para el foro de decisión: cambios, impacto, pruebas afectadas, nivel y registro.', 'informes'],
  ['Cuadro ejecutivo', 'Informes', 'Resumen para dirección: nivel actual, semáforos, tendencia de márgenes por línea base, V&V, sistemas con menos margen y actividad.', 'informes'],
  ['Copia de seguridad', 'Herramienta', 'Archivo .json con sesión, borradores y versiones, para llevar el trabajo a otro equipo o navegador.', 'datos']
];
const NOMBRE_TAB = { proyectos: 'Proyectos', informes: 'Informes', resumen: 'Resumen', arbol: 'Árbol de configuración', config: 'Trader SWaP', elec: 'Balance eléctrico', vv: EN_MODULAR ? 'V&V' : 'Pruebas V&V', var: 'Variaciones', datos: 'Datos', asistente: 'Asistente', manual: 'Manual' };

class VistaManual extends Vista {
  iniciar() {
    this.gq = ''; this.gcat = '';
    this.addEventListener('click', e => this.onClick(e));
    this.addEventListener('input', e => {
      if (e.target.id !== 'glos-q') return;
      this.gq = e.target.value; clearTimeout(this._gt); this._gt = setTimeout(() => this.render(), 200);
    });
    Manual.ev.addEventListener('c', () => this.programar());
  }
  async onClick(e) {
    const b = e.target.closest('[data-m]');
    if (!b || b.disabled) return;
    const s = Manual.s, v = b.dataset.v;
    switch (b.dataset.m) {
      case 'sec': s.sec = v; break;
      case 'slide': s.slide = Math.max(0, Math.min(DIAPOS.length - 1, Number(v))); break;
      case 'leccion': s.li = Math.max(0, Math.min(LECCIONES.length - 1, Number(v))); s.sec = 'tut'; break;
      case 'ir': Store.ir(v); return;
      case 'empezar': await Manual.iniciarPractica(); return;
      case 'terminar': await Manual.terminarPractica(); return;
      case 'resp': {
        const ok = v === menorMargen()?.id;
        s.f.q2r = v; if (ok) s.f.q2 = true;
        Manual.comprobar(); break;
      }
      case 'quiz': { const [i, j] = v.split('|').map(Number); s.qa[i] = j; break; }
      case 'quiz-reset': s.qa = {}; break;
      case 'gcat': this.gcat = this.gcat === v ? '' : v; return this.render();
      case 'reiniciar': Object.assign(s, { li: 0, done: [], f: {}, visto: {}, qa: {} }); break;
      default: return;
    }
    Manual.cambio(); window.scrollTo({ top: 0 });
  }

  htmlPres() {
    const s = Manual.s, d = DIAPOS[s.slide];
    return `<div class="border border-slate-800 rounded bg-slate-900/60">
      <div class="grid lg:grid-cols-2 min-h-[320px]">
        <div class="p-5 space-y-3"><div class="text-[10px] uppercase tracking-wider text-slate-500">${esc(d.l)}</div>
          <h2 class="text-xl font-bold text-slate-100 leading-tight">${esc(d.h)}</h2>${d.c}
          ${s.slide === 0 ? `<div class="flex gap-2 pt-1"><button data-m="slide" data-v="1" class="${UI.btnAzul}">Ver más</button><button data-m="sec" data-v="tut" class="${UI.btn}">Ir directo al tutorial</button></div>` : ''}
          ${s.slide === DIAPOS.length - 1 ? `<div class="pt-1"><button data-m="sec" data-v="tut" class="${UI.btnVerde} font-bold">Empezar el tutorial →</button></div>` : ''}</div>
        <div class="flex items-center justify-center p-4 border-t lg:border-t-0 lg:border-l border-slate-800 bg-slate-950/60">${d.svg || `<div class="text-slate-600 text-[11px]">${s.slide + 1} / ${DIAPOS.length}</div>`}</div></div>
      <div class="flex items-center gap-2 px-3 py-2 border-t border-slate-800">
        <span class="flex gap-1 mr-auto">${DIAPOS.map((_, i) => `<button data-m="slide" data-v="${i}" aria-label="Diapositiva ${i + 1}" class="w-6 h-1.5 rounded ${i === s.slide ? 'bg-sky-500' : 'bg-slate-700'}"></button>`).join('')}</span>
        <span class="text-slate-500 tabnum">${s.slide + 1} / ${DIAPOS.length}</span>
        <button data-m="slide" data-v="${s.slide - 1}" ${s.slide ? '' : 'disabled'} class="${UI.btn}">Anterior</button>
        <button data-m="slide" data-v="${s.slide + 1}" ${s.slide < DIAPOS.length - 1 ? '' : 'disabled'} class="${UI.btnAzul}">Siguiente</button></div></div>`;
  }

  htmlTut() {
    const s = Manual.s, f = s.f, i = s.li, l = LECCIONES[i], ok = s.done.includes(i);
    const nav = LECCIONES.map((x, k) => `<button data-m="leccion" data-v="${k}" title="${esc(x.t)}" class="w-9 h-9 rounded border tabnum ${k === i ? 'border-sky-500 text-sky-200 bg-sky-950' : s.done.includes(k) ? 'border-emerald-700 text-emerald-300 bg-emerald-950/40' : 'border-slate-700 text-slate-400'}">${s.done.includes(k) ? '✓' : k + 1}</button>`).join('');
    const nombreTab = { resumen: 'Resumen', config: 'Trader SWaP', var: 'Variaciones', vv: EN_MODULAR ? 'V&V' : 'Pruebas V&V', elec: 'Balance eléctrico', asistente: 'Asistente', datos: 'Datos' };
    const bloqueada = l.practica && !s.practica;
    let pregunta = '';
    if (l.pregunta) {
      const sis = M.sistemas(Store.motor.state), correcta = menorMargen()?.id;
      pregunta = `<div class="flex flex-wrap gap-1.5">${sis.map(x => {
        const elegida = f.q2r === x.id, bien = elegida && x.id === correcta;
        return `<button data-m="resp" data-v="${esc(x.id)}" class="px-2 py-1 rounded border ${bien ? 'border-emerald-500 bg-emerald-950 text-emerald-200' : elegida ? 'border-red-600 bg-red-950 text-red-200' : 'border-slate-700 hover:border-slate-500'}">${esc(x.nombre)}</button>`; }).join('')}</div>
        ${f.q2r ? `<div class="text-[11px] ${f.q2r === correcta ? 'text-emerald-300' : 'text-red-300'}">${f.q2r === correcta ? `Correcto: ${esc(menorMargen().nombre)} es el que menos puede crecer antes de abrir trading.` : 'No es ese. Compara los gramos de margen («m») de cada sistema.'}</div>` : ''}`;
    }
    return `<div class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px] items-start">
      <article class="border border-slate-800 rounded bg-slate-900/60 p-4 space-y-3">
        <div class="text-[10px] uppercase tracking-wider text-slate-500">Lección ${i + 1} de ${LECCIONES.length}${l.practica ? ' · modo práctica' : ''}</div>
        <h2 class="text-lg font-bold text-slate-100">${esc(l.t)}</h2>
        <div class="space-y-2 text-[13px] text-slate-300 leading-relaxed max-w-3xl">${l.b}</div>
        <div class="rounded border px-3 py-2 ${ok ? 'border-emerald-600 bg-emerald-950/40' : bloqueada ? 'border-slate-700 bg-slate-950' : 'border-sky-600 border-dashed bg-sky-950/30'}">
          <div class="text-[10px] uppercase tracking-wider ${ok ? 'text-emerald-300' : 'text-sky-300'}">${ok ? '✓ Tarea completada' : 'Tu tarea'}</div>
          <div class="text-[13px] text-slate-100">${esc(l.task)}</div>
          ${bloqueada ? `<div class="text-[11px] text-amber-300 mt-1">Esta lección se hace en modo práctica. <button data-m="leccion" data-v="0" class="underline">Inícialo en la lección 1</button>.</div>` : ''}
          ${pregunta ? `<div class="mt-2 space-y-1.5">${pregunta}</div>` : ''}</div>
        <p class="text-[11px] text-slate-400 border-l-2 border-slate-700 pl-2">${esc(l.tip)}</p>
        ${Manual.error ? `<div class="border border-red-700 bg-red-950/60 rounded p-2 text-red-300 text-[11px]">${esc(Manual.error)}</div>` : ''}
        <div class="flex flex-wrap items-center gap-2">
          ${i === 0 && !s.practica ? `<button data-m="empezar" class="${UI.btnVerde} font-bold !py-1.5">▶ Iniciar el modo práctica</button>` : ''}
          ${i === LECCIONES.length - 1 && s.practica ? `<button data-m="terminar" class="${UI.btnVerde} font-bold !py-1.5">■ Terminar práctica y restaurar mi sesión</button>` : ''}
          ${l.ir ? `<button data-m="ir" data-v="${l.ir}" class="${UI.btnAzul} !py-1.5">Ir a ${esc(nombreTab[l.ir])} →</button>` : ''}
          <span class="ml-auto flex gap-2"><button data-m="leccion" data-v="${i - 1}" ${i ? '' : 'disabled'} class="${UI.btn}">← Anterior</button>
          <button data-m="${i === LECCIONES.length - 1 ? 'sec' : 'leccion'}" data-v="${i === LECCIONES.length - 1 ? 'quiz' : i + 1}" class="${ok ? UI.btnVerde : UI.btn}">${i === LECCIONES.length - 1 ? 'Ir al repaso →' : 'Siguiente lección →'}</button></span></div>
      </article>
      <aside class="space-y-2"><div class="text-[10px] uppercase tracking-wider text-slate-500">Lecciones</div><div class="flex flex-wrap gap-1">${nav}</div>
        <ol class="text-[11px] space-y-0.5">${LECCIONES.map((x, k) => `<li class="${k === i ? 'text-sky-200' : s.done.includes(k) ? 'text-emerald-400' : 'text-slate-500'}">${k + 1}. ${esc(x.t)}</li>`).join('')}</ol>
        <div class="text-[11px] ${s.practica ? 'text-sky-300' : 'text-slate-500'} border-t border-slate-800 pt-2">${s.practica ? 'Modo práctica activo: tu sesión está guardada aparte.' : 'Modo práctica inactivo.'}</div>
        ${s.practica ? `<button data-m="terminar" class="${UI.btn} w-full">Terminar práctica</button>` : ''}</aside></div>`;
  }

  htmlGlos() {
    const q = norm(this.gq), cats = [...new Set(GLOSARIO.map(g => g[1]))];
    const lista = GLOSARIO.filter(([t, c, d]) => (!this.gcat || c === this.gcat) && (!q || norm(t + ' ' + d).includes(q)))
      .sort((a, b) => a[0].localeCompare(b[0], 'es'));
    const grupos = {};
    for (const g of lista) { const l = norm(g[0])[0].toUpperCase(); (grupos[l] ||= []).push(g); }
    return `<div class="space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <input id="glos-q" data-foco="glos-q" value="${esc(this.gq)}" placeholder="Buscar término o definición…" autocomplete="off" class="${UI.inp} !w-72">
        <span class="flex flex-wrap gap-1">${cats.map(c => `<button data-m="gcat" data-v="${esc(c)}" class="px-2 py-0.5 rounded-full border text-[11px] ${this.gcat === c ? 'border-sky-500 bg-sky-950 text-sky-200' : 'border-slate-700 text-slate-400 hover:text-slate-200'}">${esc(c)}</button>`).join('')}</span>
        <span class="ml-auto text-[11px] text-slate-500 tabnum">${lista.length} de ${GLOSARIO.length} términos</span></div>
      ${lista.length ? Object.entries(grupos).map(([l, gs]) => `<section><div class="text-sky-300 font-bold text-sm border-b border-slate-800 mb-1.5">${esc(l)}</div>
        <div class="grid gap-2 md:grid-cols-2 xl:grid-cols-3">${gs.map(([t, c, d, tab]) => `<div class="border border-slate-800 rounded bg-slate-900/60 p-2 space-y-1">
          <div class="flex items-start justify-between gap-2"><b class="text-slate-100">${esc(t)}</b><span class="text-[10px] text-slate-500 shrink-0">${esc(c)}</span></div>
          <p class="text-[12px] text-slate-300 leading-snug">${esc(d)}</p>
          ${tab && tab !== 'manual' ? `<button data-m="ir" data-v="${tab}" class="text-[11px] text-sky-300 hover:underline">Ver en ${esc(NOMBRE_TAB[tab])} →</button>` : ''}</div>`).join('')}</div></section>`).join('')
        : '<div class="text-slate-500 text-[12px]">Ningún término coincide con la búsqueda.</div>'}</div>`;
  }

  htmlQuiz() {
    const qa = Manual.s.qa, n = Object.keys(qa).length, bien = Object.entries(qa).filter(([i, v]) => PREGUNTAS[i]?.a === v).length;
    return `<div class="border border-slate-800 rounded bg-slate-900/60 p-4 space-y-4 max-w-4xl">
      <div><div class="text-[10px] uppercase tracking-wider text-slate-500">Repaso</div><h2 class="text-lg font-bold text-slate-100">Comprueba lo aprendido</h2></div>
      ${PREGUNTAS.map((x, i) => { const r = qa[i];
        return `<div class="space-y-1.5"><b class="text-slate-100 text-[13px]">${i + 1}. ${esc(x.q)}</b><div class="grid gap-1">${x.o.map((o, j) =>
          `<button data-m="quiz" data-v="${i}|${j}" ${r !== undefined ? 'disabled' : ''} class="text-left px-2 py-1.5 rounded border ${r === undefined ? 'border-slate-700 hover:border-slate-500' : j === x.a ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200' : j === r ? 'border-red-600 bg-red-950/50 text-red-200' : 'border-slate-800 text-slate-500'}">${esc(o)}</button>`).join('')}</div>
          ${r !== undefined ? `<p class="text-[11px] text-slate-400">${r === x.a ? '<b class="text-emerald-300">Correcto.</b> ' : '<b class="text-red-300">No.</b> '}${esc(x.e)}</p>` : ''}</div>`; }).join('')}
      <div class="flex items-center gap-2 tabnum">${n ? `<b class="text-slate-100">${bien} de ${PREGUNTAS.length} correctas</b>` : '<span class="text-slate-500">Elige una respuesta en cada pregunta.</span>'}
        ${n ? `<button data-m="quiz-reset" class="${UI.btn} ml-2">Repetir</button>` : ''}</div></div>`;
  }

  render() {
    if (Manual.gqPend != null) { this.gq = Manual.gqPend; this.gcat = ''; Manual.gqPend = null; }
    Manual.comprobar();
    const s = Manual.s, n = s.done.length;
    const sec = (k, t) => `<button data-m="sec" data-v="${k}" class="px-3 py-1 rounded ${s.sec === k ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}">${t}</button>`;
    pintar(this, `<div class="space-y-3 max-w-6xl">
      <div class="flex flex-wrap items-center gap-2"><h2 class="text-sm font-bold text-slate-100 mr-2">📘 Manual interactivo</h2>
        <nav class="flex gap-1 border border-slate-800 rounded p-0.5">${sec('pres', 'Presentación')}${sec('tut', 'Tutorial')}${sec('quiz', 'Repaso')}${sec('glos', 'Glosario')}</nav>
        <span class="ml-auto text-[11px] text-slate-400 tabnum">${n}/${LECCIONES.length} lecciones${Object.keys(s.qa).length ? ` · repaso ${Object.entries(s.qa).filter(([i, v]) => PREGUNTAS[i]?.a === v).length}/${PREGUNTAS.length}` : ''}</span>
        ${n || Object.keys(s.qa).length ? `<button data-m="reiniciar" ${s.practica ? 'disabled title="Termina antes la práctica"' : ''} class="${UI.btn} !py-0">Reiniciar progreso</button>` : ''}</div>
      ${s.sec === 'pres' ? this.htmlPres() : s.sec === 'tut' ? this.htmlTut() : s.sec === 'glos' ? this.htmlGlos() : this.htmlQuiz()}</div>`);
  }
}

/* Franja de guía: visible en todas las pestañas durante el modo práctica. */
class GuiaManual extends Vista {
  iniciar() {
    Manual.ev.addEventListener('c', () => this.programar());
    DB.ev.addEventListener('estado', () => this.programar());   // p. ej. el asistente guarda su borrador
    this.addEventListener('click', async e => {
      const b = e.target.closest('[data-g]'); if (!b) return;
      if (b.dataset.g === 'manual') { Manual.s.sec = 'tut'; Manual.cambio(); Store.ir('manual'); }
      else if (b.dataset.g === 'ir') Store.ir(b.dataset.v);
      else if (b.dataset.g === 'sig') { Manual.s.li = Math.min(LECCIONES.length - 1, Manual.s.li + 1); Manual.cambio(); }
    });
  }
  render() {
    if (Manual.comprobar()) Manual.ev.dispatchEvent(new Event('c'));
    const s = Manual.s;
    if (!s.practica) return pintar(this, '');
    const i = s.li, l = LECCIONES[i], ok = s.done.includes(i);
    pintar(this, `<div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 bg-sky-950 border-b border-sky-800 text-[11px]">
      <b class="text-sky-200">📘 MODO PRÁCTICA</b><span class="text-sky-300">Lección ${i + 1}/${LECCIONES.length} · ${esc(l.t)}</span>
      <span class="${ok ? 'text-emerald-300' : 'text-slate-100'}">${ok ? '✓ ' : '▸ '}${esc(l.task)}</span>
      <span class="ml-auto flex gap-1">${ok && i < LECCIONES.length - 1 ? `<button data-g="sig" class="${UI.btnVerde} !py-0">Siguiente lección →</button>` : ''}
        <button data-g="manual" class="${UI.btnAzul} !py-0">Ver lección</button></span></div>`);
  }
}

