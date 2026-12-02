/* ===== <vista-datos> =================================================== */
class VistaDatos extends Vista {
  iniciar() {
    this.msg = { errores: [], avisos: [], info: '' };
    this.msgBD = { errores: [], avisos: [], info: '' };
    this.versiones = []; this.confirmar = null;
    this.cargarVersiones();
    DB.ev.addEventListener('versiones', () => this.cargarVersiones());
    DB.ev.addEventListener('estado', () => this.programar());
    this.addEventListener('click', async e => {
      const b = e.target.closest('[data-accion]'); if (!b || b.disabled) return;
      const id = Number(b.dataset.id), ver = this.versiones.find(v => v.id === id);
      switch (b.dataset.accion) {
        case 'persistir': {
          const ok = await DB.pedirPersistencia();
          this.msgBD = ok ? { errores: [], avisos: [], info: 'Almacenamiento persistente concedido: el navegador no lo borrará automáticamente por falta de espacio.' }
            : { errores: [], avisos: ['El navegador no ha concedido el modo persistente (habitual con file:// o poco uso del sitio). Los datos siguen guardados; mantén copias de seguridad.'], info: '' };
          return this.render();
        }
        case 'exp-copia': {
          // En modo práctica se exporta la sesión guardada del usuario, no la de la demo.
          const enP = Manual.s.practica, r = enP ? await DB.get('manual-respaldo').catch(() => null) : null;
          const ses = enP ? (r?.sesion ?? r) : Store.sesion(), bor = enP ? (r?.v === 2 ? r.borrador : null) : (Store.borrador ?? null);
          if (enP && !ses?.motor) { this.msgBD = { errores: ['No se encuentra tu sesión guardada: termina la práctica antes de exportar.'], avisos: [], info: '' }; return this.render(); }
          const copia = { app: 'arbitro-arquitectura', formato: 1, exportado: new Date().toISOString(),
            sesion: ses, arbol: enP ? (r?.arbol ?? null) : (Store.arbol ?? null), borrador: bor ?? null, asistente: Store.asistente ?? null, proyecto: Store.proyecto, registro: Registro.lista, versiones: await DB.listarVersiones() };
          descargar(`arbitro_copia_${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify(copia), 'application/json');
          this.msgBD = { errores: [], avisos: [], info: (enP ? 'Copia exportada con TU sesión guardada, no con la de la práctica.' : 'Copia de seguridad exportada (sesión, borradores y versiones).') + ' Incluye el equipo y el registro de decisiones.' };
          return this.render();
        }
        case 'ver-restaurar':
          if (!ver || Manual.s.practica) return;
          Store.cargarBase(clone(ver.base), `Versión #${ver.id} (${new Date(ver.fecha).toLocaleString('es-ES')})`);
          this.msgBD = { errores: [], avisos: [], info: `Versión #${ver.id} restaurada como línea base.` };
          return;
        case 'ver-csv': if (ver) descargar(`linea_base_${ver.codigo || 'v' + ver.id}.csv`, LineaBase.aCSV(ver.base)); return;
        case 'ver-ficha': Store.emit('ver-ficha', { id }); Store.ir('informes'); return;
        case 'ver-borrar':
          if (this.confirmar !== 'V' + id) { this.confirmar = 'V' + id; return this.render(); }
          this.confirmar = null; await DB.borrarVersion(id); return;
        case 'borrar-bd':
          if (this.confirmar !== 'BD') { this.confirmar = 'BD'; return this.render(); }
          await DB.borrarTodo(); LS.del(K_TAB); LS.del(Manual.K); location.reload(); return;
        case 'recargar': location.reload(); return;
      }
      if (Manual.s.practica && ['congelar', 'demo'].includes(b.dataset.accion)) return;
      switch (b.dataset.accion) {
        case 'exp-base': descargar('linea_base.csv', LineaBase.aCSV(Store.motor.base)); break;
        case 'exp-actual': descargar('configuracion_actual.csv', LineaBase.aCSV(Store.motor.state)); break;
        case 'exp-var': descargar('variaciones.csv', Variaciones.aCSV(Store.cola.length ? Store.cola.map(i => i.delta) : DELTAS_DEMO)); break;
        case 'restaurar': Store.restaurarBase(); this.msg = { errores: [], avisos: [], info: 'Línea base restaurada.' }; break;
        case 'congelar':
          Store.cargarBase(clone(Store.motor.state), `Configuración actual congelada (${new Date().toLocaleString('es-ES')})`, { ecos: Store.motor.historial.map(h => h.eco) });
          this.msg = { errores: [], avisos: [], info: 'La configuración actual es ahora la nueva línea base.' }; break;
        case 'demo':
          Store.cargarBase(clone(mockState), 'Demo interna (UAV-X7)');
          this.msg = { errores: [], avisos: [], info: 'Línea base demo cargada.' }; break;
        case 'ir-asistente': Store.ir('asistente'); return;
        case 'demo-cola':
          DELTAS_DEMO.forEach(d => Store.cola.push({ uid: ++Store.uid, delta: clone(d), estado: 'PENDIENTE', resultado: null })); Store.emit(); break;
      }
    });
    this.addEventListener('change', async e => {
      const t = e.target;
      if (!t.dataset.archivo || !t.files?.[0]) return;
      const file = t.files[0]; t.value = '';
      const texto = await leerArchivoTexto(file);
      if (t.dataset.archivo === 'copia') {
        let o = null;
        try { o = JSON.parse(texto); } catch { o = null; }
        if (o?.app !== 'arbitro-arquitectura' || !o.sesion?.motor?.state) {
          this.msgBD = { errores: [`${file.name} no es una copia de seguridad válida del Árbitro.`], avisos: [], info: '' };
          return this.render();
        }
        try {
          await DB.put('sesion', o.sesion);
          await DB.guardar('arbol', o.arbol?.elementos ? o.arbol : null);   // sin árbol en la copia: se regenera desde la línea base
          await DB.guardar('borrador', null);
          await DB.guardar('asistente', o.asistente || null);
          if (o.proyecto?.equipo) await DB.guardar('proyecto', o.proyecto);
          if (Array.isArray(o.registro)) await DB.guardar('registro', o.registro);
          await DB.reemplazarVersiones(Array.isArray(o.versiones) ? o.versiones : []);
          await DB.guardar('manual-respaldo', null);   // restaurar una copia termina el modo práctica
          Manual.s.practica = false; Manual.guardar();
        } catch (err) {
          this.msgBD = { errores: ['No se pudo restaurar la copia: ' + (err?.message || err)], avisos: [], info: '' };
          return this.render();
        }
        location.reload(); return;
      }
      if (t.dataset.archivo === 'base') {
        if (Manual.s.practica) return;
        const r = LineaBase.desdeCSV(texto);
        this.msg = { errores: r.errores, avisos: r.avisos, info: r.modelo ? `${file.name} cargado como línea base.` : '' };
        if (r.modelo) Store.cargarBase(r.modelo, file.name); else this.render();
      } else {
        const r = Variaciones.desdeCSV(texto, Store.motor.state);
        r.deltas.forEach(d => Store.cola.push({ uid: ++Store.uid, delta: d, estado: 'PENDIENTE', resultado: null }));
        this.msg = { errores: r.errores, avisos: r.avisos, info: `${file.name}: ${r.deltas.length} variación/es añadidas a la cola.` };
        Store.emit();
      }
    });
  }
  async cargarVersiones() {
    try { this.versiones = await DB.listarVersiones(); } catch { this.versiones = []; }
    this.programar();
  }

  htmlAlmacenamiento() {
    const mb = n => fin(n) ? (n < 1048576 ? fmt(n / 1024, 1) + ' kB' : n < 1073741824 ? fmt(n / 1048576, 1) + ' MB' : fmt(n / 1073741824, 1) + ' GB') : '—';
    const motor = DB.modo === 'carpeta' ? `<b class="text-emerald-300">Carpeta compartida</b>` : DB.modo === 'prueba' ? `<b class="text-amber-300">Almacén de prueba</b>` : DB.modo === 'idb' ? `<b class="text-emerald-300">IndexedDB</b> · base «${DB.nombre}» v${DB.version}` : `<b class="text-amber-300">${DB.modo === 'ls' ? 'localStorage (respaldo)' : 'memoria (temporal)'}</b>`;
    const est = DB.estado === 'error' ? `<b class="text-red-300">Error: ${esc(DB.error)}</b>`
      : DB.estado === 'guardando' ? 'guardando…' : DB.ultimo ? `<b class="text-emerald-300">✓ guardado</b> a las ${DB.ultimo.toLocaleTimeString('es-ES', { hour12: false })} · ${DB.escrituras} escrituras en esta sesión` : '—';
    const pers = DB.persistente === true ? '<b class="text-emerald-300">concedido</b> (no se desaloja por falta de espacio)'
      : DB.persistente === false ? '<span class="text-amber-300">no concedido</span>' : '<span class="text-slate-500">no disponible en este contexto</span>';
    const filas = this.versiones.map(v => {
      const conf = this.confirmar === 'V' + v.id, A = M.agregados(v.base);
      return `<tr class="border-t border-slate-800"><td class="text-slate-400">${v.codigo ? esc(v.codigo) : '#' + v.id}</td><td class="tabnum">${new Date(v.fecha).toLocaleString('es-ES')}</td>
        <td class="!whitespace-normal">${esc(v.desc)}</td><td class="text-right tabnum">${M.componentes(v.base).length}</td><td class="text-right tabnum">${fmt(A[RAIZ].masa)}</td>
        <td class="text-right"><span class="inline-flex gap-1"><button data-accion="ver-restaurar" data-id="${v.id}" ${Manual.s.practica ? 'disabled' : ''} class="${UI.btnAzul} !py-0">Restaurar</button>
          <button data-accion="ver-ficha" data-id="${v.id}" class="${UI.btn} !py-0" title="Ver la ficha documental">Ficha</button>
          <button data-accion="ver-csv" data-id="${v.id}" class="${UI.btn} !py-0" title="Exportar CSV">CSV</button>
          <button data-accion="ver-borrar" data-id="${v.id}" class="${conf ? 'px-2 rounded bg-red-700 text-white' : UI.btnRojo + ' !py-0'}">${conf ? '¿Borrar?' : '✕'}</button></span></td></tr>`;
    }).join('');
    return UI.card('Almacenamiento · base de datos local', DB.modo === 'idb' ? 'IndexedDB' : DB.modo, `<div class="space-y-2 text-[11px]">
      ${DB.aviso ? `<div class="border border-amber-700 bg-amber-950/40 rounded p-2 text-amber-300">${esc(DB.aviso)}</div>` : ''}
      ${DB.ajena ? `<div class="border border-amber-700 bg-amber-950/40 rounded p-2 text-amber-300">Otra pestaña con el Árbitro ha guardado cambios. Recarga para verlos; si sigues trabajando aquí, sobrescribirás los suyos. <button data-accion="recargar" class="underline">Recargar</button></div>` : ''}
      <div class="grid grid-cols-[130px_1fr] gap-x-2 gap-y-0.5">
        <span class="text-slate-500">Motor</span><span>${motor}</span>
        <span class="text-slate-500">Estado</span><span>${est}</span>
        <span class="text-slate-500">Modo persistente</span><span>${pers} ${DB.persistente === true ? '' : `<button data-accion="persistir" class="underline ml-1">Solicitar</button>`}</span>
        <span class="text-slate-500">Espacio usado</span><span class="tabnum">${mb(DB.uso)}${fin(DB.cuota) ? ` de ${mb(DB.cuota)} disponibles` : ''}</span>
      </div>
      <div class="border border-slate-800 rounded p-2 text-slate-400 leading-snug">
        Cada cambio se escribe al momento en la base de datos del navegador (no en la caché). <b class="text-slate-200">Sobrevive</b> a cerrar el navegador, reiniciar y limpiar el historial o la caché.
        <b class="text-amber-300">Se pierde</b> si se borran las «cookies y datos de sitios», se elimina el perfil del navegador o se abre el archivo en otro navegador u ordenador: para eso está la copia de seguridad.
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button data-accion="exp-copia" class="${UI.btnVerde}">⬇ Exportar copia de seguridad (.json)</button>
        <label class="${UI.btnAzul} text-center cursor-pointer">⬆ Restaurar copia de seguridad<input type="file" accept=".json,application/json" data-archivo="copia" class="hidden"></label>
      </div>
      ${UI.avisos(this.msgBD.errores, this.msgBD.avisos, this.msgBD.info)}
      <div class="text-[10px] uppercase tracking-wider text-slate-500 pt-1">Versiones de línea base (${this.versiones.length} · se guardan las ${DB.MAX_VERSIONES} últimas)</div>
      <div class="overflow-x-auto max-h-72 overflow-y-auto"><table class="tabla w-full">
        <thead><tr class="text-[10px] uppercase text-slate-500 text-left"><th>#</th><th>Fecha</th><th>Origen</th><th class="text-right">Cmp.</th><th class="text-right">Masa g</th><th></th></tr></thead>
        <tbody>${filas || '<tr><td colspan="6" class="text-slate-500">Sin versiones.</td></tr>'}</tbody></table></div>
      <div class="pt-1 border-t border-slate-800 flex items-center gap-2">
        <button data-accion="borrar-bd" class="${this.confirmar === 'BD' ? 'px-2 py-1 rounded bg-red-700 text-white' : UI.btnRojo}">${this.confirmar === 'BD' ? '¿Seguro? Pulsa de nuevo para borrar TODOS los proyectos' : 'Borrar base de datos local (todos los proyectos)'}</button>
        <span class="text-[10px] text-slate-500">Elimina sesión, borrador y versiones de este navegador y vuelve a la demo.</span></div>
    </div>`);
  }

  render() {
    const mo = Store.motor, b = mo.base, p = Manual.s.practica;
    pintar(this, `${p ? `<div class="mb-3 px-2 py-1.5 rounded border border-sky-700 bg-sky-950/60 text-sky-200 text-[11px]">Modo práctica: cargar, restaurar o congelar líneas base está desactivado para no mezclar la demo con tus datos. La copia de seguridad exporta tu sesión guardada.</div>` : ''}<div class="grid gap-3 xl:grid-cols-2 items-start">
      <div class="space-y-3">
        ${UI.card('Línea base', esc(Store.fuente), `<div class="space-y-2">
          <div class="text-[11px] text-slate-400">${esc(b.aeronave.programa)} · ${M.sistemas(b).length} sistemas · ${Object.values(b.nodos).filter(n => n.tipo === 'SUBSISTEMA').length} subsistemas · ${M.componentes(b).length} componentes · ${Object.keys(b.parametros).length} parámetros · ${b.pruebas.length} pruebas V&amp;V</div>
          <div class="grid grid-cols-2 gap-2">
            <label class="${UI.btnAzul} text-center cursor-pointer ${p ? 'opacity-40 pointer-events-none' : ''}">Cargar CSV de línea base<input type="file" accept=".csv,text/csv" data-archivo="base" ${p ? 'disabled' : ''} class="hidden"></label>
            <button data-accion="exp-base" class="${UI.btn}">Exportar línea base / plantilla</button>
            <button data-accion="exp-actual" class="${UI.btn}">Exportar configuración actual</button>
            <button data-accion="restaurar" class="${UI.btn}">Restaurar línea base (descarta ECO aplicados)</button>
            <button data-accion="congelar" ${mo.historial.length && !p ? '' : 'disabled'} class="${UI.btnVerde}" title="Convierte la configuración actual en nueva línea base">Congelar actual como nueva base</button>
            <button data-accion="demo" ${p ? 'disabled' : ''} class="${UI.btn}">Cargar demo UAV-X7</button>
            <button data-accion="ir-asistente" class="${UI.btnVerde} col-span-2">🧭 Montar un proyecto nuevo con el asistente (L0 → L1 → L2 → V&amp;V)</button>
          </div>
          ${UI.avisos(this.msg.errores, this.msg.avisos, this.msg.info)}</div>`)}
        ${UI.card('Variaciones', `${Store.cola.length} en cola`, `<div class="grid grid-cols-2 gap-2">
          <label class="${UI.btnAzul} text-center cursor-pointer">Importar CSV de variaciones<input type="file" accept=".csv,text/csv" data-archivo="var" class="hidden"></label>
          <button data-accion="exp-var" class="${UI.btn}">Exportar cola / plantilla</button>
          <button data-accion="demo-cola" class="${UI.btn}">Añadir ECO de ejemplo</button></div>
          <p class="text-[10px] text-slate-500 mt-2">Todo se guarda automáticamente en la base de datos local (ver «Almacenamiento»).</p>`)}
        ${this.htmlAlmacenamiento()}
      </div>
      ${UI.card('Formato de los CSV', 'referencia', `<div class="space-y-2 text-[11px] text-slate-400 leading-snug">
        <p>Separador <b>;</b> o <b>,</b> (autodetectado) · decimales con coma o punto · UTF-8 o la codificación de Excel en español · las líneas que empiezan por <b>#</b> se ignoran. Exporta la plantilla para partir de un archivo correcto.</p>
        <p class="text-slate-200">Línea base — columna <b>tipo</b>:</p>
        <ul class="list-disc pl-4 space-y-0.5">
          <li><b>AERONAVE</b>: id = ${Object.keys(AERO).map(k => `<code>${k}</code>`).join(', ')} → <code>valor</code> (programa en <code>nombre</code>).</li>
          <li><b>SISTEMA</b>: id, nombre, asignacion_g, asignacion_vol_m3.</li>
          <li><b>SUBSISTEMA</b>: id, nombre, padre (sistema).</li>
          <li><b>COMPONENTE</b>: id, nombre, padre, masa_g, volumen_m3, x_mm, y_mm, z_mm, elec (CARGA / BATERIA / GENERADOR / vacío), potencia_w, capacidad_wh.</li>
          <li><b>Volumen</b>: siempre en m³ (<code>volumen_m3</code>, <code>asignacion_vol_m3</code>, <code>volumen_max_m3</code>). También se aceptan en litros con <code>_l</code> (<code>volumen_l</code>, <code>asignacion_vol_l</code>, <code>volumen_max_l</code>). Los CSV antiguos sin volumen se cargan con volumen 0 y sin control de volumen.</li>
          <li><b>PARAMETRO</b>: id, padre (elemento dueño), valor, unidad.</li>
          <li><b>PRUEBA</b>: id, nombre, metodo (E/A/I/D), estado (VALIDA/PENDIENTE), requisito, dependencias, parametros y sensibilidad (MASA|POSICION|ELECTRICO|GEOMETRIA) con <b>|</b>. Dependencia <code>AERONAVE</code> = toda la aeronave.</li>
        </ul>
        <p class="text-slate-200">Variaciones — <code>eco;titulo;accion;objetivo;atributo;op;valor;padre;nombre</code>:</p>
        <ul class="list-disc pl-4 space-y-0.5">
          <li><b>MOD</b> (por defecto): objetivo = componente o parámetro; atributo = masa_g, volumen_m3 (o volumen_l), x_mm, y_mm, z_mm, potencia_w, capacidad_wh, elec (parámetro: valor); op <b>=</b> nuevo valor o <b>+</b> incremento.</li>
          <li><b>ALTA</b>: objetivo = id nuevo, padre, nombre; después filas MOD con sus atributos.</li>
          <li><b>BAJA</b>: objetivo = componente.</li>
          <li>Las filas con el mismo <b>eco</b> forman una variación y se aplican en orden.</li>
        </ul></div>`)}
    </div>`);
  }
}

