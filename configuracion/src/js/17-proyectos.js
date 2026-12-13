/* =====================================================================
 * PROYECTOS (1.2)
 * ---------------------------------------------------------------------
 * Pantalla para crear, abrir, duplicar, renombrar, archivar y eliminar
 * proyectos. Cada proyecto tiene sus propios datos (línea base, ECO, pruebas,
 * versiones, registro, equipo y borradores): ver DB.CLAVES_PROYECTO.
 * Cambiar de proyecto recarga la página: lo que hay en pantalla ya está
 * guardado (cada cambio se escribe al momento, borrador incluido), así que
 * al volver al proyecto todo sigue donde se dejó.
 * ===================================================================== */
const Proyectos = {
  recargar() { location.reload(); },
  async abrir(id) { await DB.abrirProyecto(id); this.recargar(); }
};

class VistaProyectos extends Vista {
  iniciar() {
    this.res = {}; this.confirmar = null; this.editando = null; this.msg = ''; this.verArchivados = false;
    this.cargar();
    Sync.ev.addEventListener('estado', () => this.programar());
    this.addEventListener('change', e => { if (e.target.dataset.syncCopia !== undefined) Sync.opcionCopia(e.target.checked); });
    this.addEventListener('click', e => this.clic(e));
    this.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-nuevo],[data-nombre]')) e.target.closest('div')?.querySelector('[data-accion="crear"],[data-accion="guardar-nombre"]')?.click(); });
  }
  async cargar() {
    try { await DB.refrescarIndice(); for (const p of DB.indice.lista) { this.res[p.id] = await DB.resumenProyecto(p.id); this.res[p.id].remotoId = (await DB.almacen.get(`p.${p.id}.sync`))?.remotoId || null; } } catch { /* sin resumen */ }
    this.programar();
  }
  async clic(e) {
    const b = e.target.closest('[data-accion]'); if (!b || b.disabled) return;
    const id = b.dataset.id, a = b.dataset.accion;
    try {
      switch (a) {
        case 'sync-elegir': await Sync.elegir(); return;
        case 'sync-desconectar': await Sync.desconectar(); return;
        case 'sync-sincronizar': await Sync.sincronizar(); return;
        case 'sync-reconectar': await Sync.accionChip(); return;
        case 'sync-traer-remoto': await Sync.importar(id); return;
        case 'sync-resolver': await Sync.resolver(b.dataset.modo); return;
        case 'sync-previo': if (this.confirmar !== 'previo') { this.confirmar = 'previo'; return this.render(); } this.confirmar = null; await Sync.restaurarPrevio(); return;
        case 'crear': { const n = this.querySelector('[data-nuevo]').value; const nid = await DB.crearProyecto(n); this.msg = `Proyecto «${(n || '').trim() || 'Proyecto nuevo'}» creado con la línea base demo.`; this.confirmar = null; await this.cargar(); return; }
        case 'abrir': await Proyectos.abrir(id); return;
        case 'duplicar': await DB.duplicarProyecto(id); this.msg = 'Proyecto duplicado.'; break;
        case 'renombrar': this.editando = id; this.confirmar = null; break;
        case 'guardar-nombre': await DB.renombrarProyecto(id, this.querySelector('[data-nombre]').value); this.editando = null; Store.emit('proyecto'); break;
        case 'cancelar': this.editando = null; this.confirmar = null; break;
        case 'archivar': await DB.archivarProyecto(id, true); this.msg = 'Proyecto archivado: sus datos se conservan.'; break;
        case 'restaurar': await DB.archivarProyecto(id, false); this.msg = 'Proyecto restaurado.'; break;
        case 'ver-archivados': this.verArchivados = !this.verArchivados; break;
        case 'eliminar':
          if (this.confirmar !== id) { this.confirmar = id; return this.render(); }
          this.confirmar = null; await DB.eliminarProyecto(id);
          if (id === DB.pid) { this.recargarTras(); return; }
          this.msg = 'Proyecto eliminado con todos sus datos.'; break;
      }
    } catch (err) { this.msg = 'No se pudo: ' + (err?.message || err); }
    await this.cargar();
  }
  async recargarTras() { await DB.refrescarIndice(); Proyectos.recargar(); }
  htmlSync() {
    const S = Sync, k = S.ocupado ? 'ocupado' : S.estado, [t0, cls] = ETIQUETA_SYNC[k] || ETIQUETA_SYNC.error;
    const libres = S.remotos.filter(r => r.id !== S.sync?.remotoId && !DB.indice.lista.some(p => this.res[p.id]?.remotoId === r.id));
    const puede = S.carpeta && !['sin-carpeta', 'sin-conexion'].includes(k);
    const lbl = { local: 'Publicar en la carpeta', pendiente: 'Publicar mis cambios', 'remoto-nuevo': 'Traer la revisión nueva', sincronizado: 'Comprobar', conflicto: 'Sincronizar', error: 'Reintentar', ocupado: 'Sincronizando…' }[k] || 'Sincronizar';
    return `<div class="rounded border border-slate-700 p-3 space-y-2" data-sync-panel>
      <div class="flex flex-wrap items-center gap-2"><b class="text-slate-100">☁ Carpeta compartida</b>
        <span class="px-2 py-0.5 rounded border text-[11px] ${cls}">${esc(k === 'sincronizado' ? `${t0} · rev ${S.sync?.base}` : t0)}</span>
        ${S.carpeta ? `<span class="text-slate-400">«${esc(S.nombre)}»</span>` : ''}
        <span class="ml-auto flex gap-1">${S.carpeta ? `${k === 'sin-conexion' ? `<button data-accion="sync-reconectar" class="${UI.btnVerde}">Reconectar</button>` : `<button data-accion="sync-sincronizar" class="${UI.btnVerde} font-bold" ${puede && !S.ocupado ? '' : 'disabled'}>⟳ ${lbl}</button>`}<button data-accion="sync-desconectar" class="${UI.btn}">Desconectar</button>` : `<button data-accion="sync-elegir" class="${UI.btnVerde}" ${S.soporta() ? '' : 'disabled'}>Elegir carpeta…</button>`}</span></div>
      ${!S.carpeta ? `<p class="text-slate-400 text-[11px]">Elige una carpeta de SharePoint/OneDrive <b>sincronizada en este equipo</b> (se recomienda «Mantener siempre en este dispositivo»). Cada «Sincronizar» publica una revisión nueva; si otra persona se adelanta, no se sobrescribe nada.${S.soporta() ? '' : ' <b class="text-amber-300">Este navegador no lo permite: usa Edge o Chrome.</b>'}</p>` : ''}
      ${S.msg ? `<div class="px-2 py-1.5 rounded border border-sky-700 bg-sky-950/60 text-sky-200 text-[11px]" role="status">${esc(S.msg)}</div>` : ''}
      ${S.copiasConflicto.length ? `<div class="px-2 py-1.5 rounded border border-amber-600 bg-amber-950/50 text-amber-200 text-[11px]">⚠ Hay ficheros de revisión con nombre inesperado (copias en conflicto de OneDrive): ${S.copiasConflicto.map(esc).join(', ')}. Revísalos en la carpeta.</div>` : ''}
      ${k === 'conflicto' ? `<div class="border-2 border-red-600 bg-red-950/40 rounded p-3 space-y-1.5" role="alertdialog" aria-label="Conflicto de publicación">
        <b class="text-red-200">Conflicto: otra persona publicó la revisión ${S.remotoRev} y tú tienes cambios sin publicar sobre la ${S.sync?.base}.</b>
        <p class="text-[11px] text-slate-300">No se ha sobrescrito nada. Tu versión sigue intacta en este equipo. Para continuar:</p>
        <div class="flex flex-wrap gap-2"><button data-accion="sync-resolver" data-modo="copia" class="${UI.btnVerde}">Guardar mi versión como proyecto aparte y traer la revisión ${S.remotoRev}</button></div>
        <p class="text-[10px] text-slate-500">Tu versión queda en el proyecto «${esc((DB.proyectoActivo()?.nombre || '') + ' (mi versión)')}» para que puedas copiar a mano lo que quieras conservar. O espera y no sincronices: tus cambios locales no se pierden.</p></div>` : ''}
      ${S.carpeta && S.sync?.remotoId ? `<label class="flex items-center gap-2 text-[11px] text-slate-400"><input type="checkbox" data-sync-copia ${S.sync.copia ? 'checked' : ''}> Descargar además una copia de respaldo (.json) cada vez que publique <span class="text-slate-600">(opcional; no hace falta para sincronizar)</span></label>` : ''}
      ${S.previo ? `<div class="text-[11px] text-slate-400">Antes de traer la última revisión se guardó tu versión local (${new Date(S.previo.fecha).toLocaleString('es-ES')}). <button data-accion="sync-previo" class="${this.confirmar === 'previo' ? 'px-2 rounded bg-red-700 text-white' : UI.btn + ' !py-0'}">${this.confirmar === 'previo' ? '¿Seguro? Sustituye lo actual' : 'Volver a esa versión'}</button></div>` : ''}
      ${libres.length ? `<div class="border-t border-slate-800 pt-2"><div class="text-[11px] text-slate-400 mb-1">Proyectos en la carpeta compartida que no tienes en este equipo:</div>
        ${libres.map(r => `<div class="flex items-center gap-2 py-0.5"><b>${esc(r.nombre)}</b><span class="text-slate-500 text-[11px]">rev ${r.rev}</span><button data-accion="sync-traer-remoto" data-id="${esc(r.id)}" class="${UI.btnAzul} !py-0 ml-auto" ${r.rev ? '' : 'disabled'}>Traer como proyecto local</button></div>`).join('')}</div>` : ''}</div>`;
  }
  fila(p) {
    const r = this.res[p.id] || {}, abierto = p.id === DB.pid, conf = this.confirmar === p.id;
    const f = r.guardado ? new Date(r.guardado).toLocaleString('es-ES') : '—';
    const nombre = this.editando === p.id
      ? `<span class="flex gap-1"><input data-nombre value="${esc(p.nombre)}" class="bg-slate-950 border border-slate-600 rounded px-1 py-0.5 text-slate-100 w-56" aria-label="Nombre del proyecto"><button data-accion="guardar-nombre" data-id="${esc(p.id)}" class="${UI.btnVerde}">Guardar</button><button data-accion="cancelar" class="${UI.btnAzul}">Cancelar</button></span>`
      : `<b class="text-slate-100">${esc(p.nombre)}</b>${abierto ? ' <span class="px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-200 text-[10px]">ABIERTO</span>' : ''}${p.archivado ? ' <span class="px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 text-[10px]">ARCHIVADO</span>' : ''}`;
    const i = esc(p.id);
    return `<tr class="border-t border-slate-800 align-top" data-proyecto="${i}">
      <td class="py-1.5 pr-3">${nombre}<div class="text-[10px] text-slate-500">${esc(r.programa || '')}${r.fuente ? ' · ' + esc(r.fuente) : ''}</div></td>
      <td class="py-1.5 pr-3 tabnum text-slate-400">${f}</td>
      <td class="py-1.5 pr-3 tabnum text-slate-400">${r.pendientes ?? '—'}</td>
      <td class="py-1.5"><div class="flex flex-wrap gap-1">
        <button data-accion="abrir" data-id="${i}" class="${UI.btnVerde}" ${abierto || p.archivado ? 'disabled' : ''}>Abrir</button>
        <button data-accion="duplicar" data-id="${i}" class="${UI.btnAzul}">Duplicar</button>
        <button data-accion="renombrar" data-id="${i}" class="${UI.btnAzul}">Renombrar</button>
        ${p.archivado ? `<button data-accion="restaurar" data-id="${i}" class="${UI.btnAzul}">Restaurar</button>` : `<button data-accion="archivar" data-id="${i}" class="${UI.btnAzul}">Archivar</button>`}
        <button data-accion="eliminar" data-id="${i}" class="${conf ? 'px-2 py-1 rounded bg-red-700 text-white' : UI.btnRojo}">${conf ? '¿Seguro? Pulsa de nuevo para eliminar' : 'Eliminar'}</button>
        ${conf ? `<button data-accion="cancelar" class="${UI.btnAzul}">No</button>` : ''}
      </div></td></tr>`;
  }
  render() {
    const l = DB.indice?.lista || [], act = l.filter(p => !p.archivado), arch = l.filter(p => p.archivado);
    const tabla = ps => `<table class="w-full text-left"><thead><tr class="text-[10px] uppercase text-slate-500"><th>Proyecto</th><th>Último guardado</th><th>ECO sin aplicar</th><th></th></tr></thead><tbody>${ps.map(p => this.fila(p)).join('')}</tbody></table>`;
    pintar(this, `<div class="max-w-5xl space-y-3">
      <h2 class="text-sm font-bold text-slate-100">📁 Proyectos</h2>
      <p class="text-slate-400">Cada proyecto tiene sus propios datos: árbol, línea base, ECO, pruebas V&amp;V, versiones, registro, equipo y borradores. Al cambiar de proyecto todo queda guardado tal como estaba (incluido el borrador de edición) y se recupera al volver.</p>
      ${this.msg ? `<div class="px-2 py-1.5 rounded border border-sky-700 bg-sky-950/60 text-sky-200" role="status">${esc(this.msg)}</div>` : ''}
      ${this.htmlSync()}
      <div class="flex gap-1 items-center"><input data-nuevo placeholder="Nombre del proyecto nuevo" class="bg-slate-950 border border-slate-600 rounded px-2 py-1 text-slate-100 w-64" aria-label="Nombre del proyecto nuevo"><button data-accion="crear" class="${UI.btnVerde}">＋ Crear proyecto</button></div>
      <div class="rounded border border-slate-800 p-2">${tabla(act)}</div>
      ${arch.length ? `<button data-accion="ver-archivados" class="${UI.btnAzul}">${this.verArchivados ? '▾' : '▸'} Archivados (${arch.length})</button>${this.verArchivados ? `<div class="rounded border border-slate-800 p-2">${tabla(arch)}</div>` : ''}` : ''}
    </div>`);
  }
}
