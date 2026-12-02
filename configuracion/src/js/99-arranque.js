/* ===== Arranque ======================================================== */
/* La base de datos local se abre (asíncrona) ANTES de crear los componentes. */
Store.iniciar().catch(e => {
  console.error(e);
  DB.estado = 'error'; DB.error = 'arranque: ' + (e?.message || e);
  if (!Store.motor) { Store.motor = new MotorCascada(mockState); Store.fuente = 'Demo interna (UAV-X7)'; }
}).finally(() => {
  document.getElementById('cargando')?.remove();
  customElements.define('barra-estado', BarraEstado);
  customElements.define('dashboard-arbitro', DashboardArbitro);
  customElements.define('vista-configuracion', VistaConfiguracion);
  customElements.define('vista-arbol', VistaArbol);
  customElements.define('vista-electrica', VistaElectrica);
  customElements.define('vista-vv', VistaVV);
  customElements.define('panel-simulador', PanelSimulador);
  customElements.define('vista-datos', VistaDatos);
  customElements.define('vista-asistente', VistaAsistente);
  customElements.define('vista-manual', VistaManual);
  customElements.define('guia-manual', GuiaManual);
  customElements.define('vista-informes', VistaInformes);
  customElements.define('vista-proyectos', VistaProyectos);
});

/* Pestañas */
(() => {
  const nav = document.getElementById('pestanas');
  const mostrar = tab => {
    if (!document.querySelector(`[data-vista="${tab}"]`)) tab = 'resumen';
    document.querySelectorAll('[data-vista]').forEach(s => { s.hidden = s.dataset.vista !== tab; });
    nav.querySelectorAll('[data-tab]').forEach(b => {
      const on = b.dataset.tab === tab;
      b.className = `px-3 py-1.5 rounded-t border border-b-0 ${on ? 'bg-slate-800 border-slate-600 text-white font-bold' : 'border-slate-800 text-slate-400 hover:text-slate-200'}`;
    });
    LS.set(K_TAB, tab);
    Manual.marcarVisto(tab);
  };
  nav.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) mostrar(b.dataset.tab); });
  Store.on('ir', e => { mostrar(e.detail.tab); window.scrollTo({ top: 0 }); });
  mostrar(LS.get(K_TAB) || 'resumen');
})();
