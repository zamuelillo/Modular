/* Calificación dentro de Vértice: cabecera común del motor (proyecto · ✉ · Tutorial · Buscar · Cambiar perfil), buscador
   de programas, elementos y requisitos normativos, tutorial y buzón. MotorStore.init() llama a verticeMontar() cuando ya
   conoce el proyecto y el usuario. */
'use strict';
window.verticeMontar = async function (st) {
  const [CAB, BUS, TUT, BZ, MEN, ENL, SO, ES] = await Promise.all([
    import('../../../motor/interfaz/cabecera.js'), import('../../../motor/interfaz/buscador.js'), import('../../../motor/interfaz/tutorial.js'),
    import('../../../motor/buzon.js'), import('../../../motor/mensajes.js'), import('../../../motor/enlaces.js'),
    import('../../../motor/sondeo.js'), import('../../../motor/interfaz/estado.js')]);
  /* Deshacer: un paso por guardado (los ficheros que cambió); lo aplica app.js (calAplicarDeshacer). */
  const DH = window.calDH = await import('../../../motor/deshacer.js');
  const pila = window.calDeshacer = DH.crearDeshacer({ avisar: m => toast(m, 'warn'), aplicar: (c, s) => window.calAplicarDeshacer(c, s) });
  const D = { error: '', esperando: false };   // estado de la lectura de datos (sondeo común)
  const INICIO = '../../inicio.html?elegir';
  const buscar = q => {
    q = String(q || '').trim().toLowerCase(); const out = [], tiene = t => !q || String(t).toLowerCase().includes(q);
    for (const p of S.programas || []) {
      if (tiene(p.nombre)) out.push({ id: 'Programa', titulo: p.nombre, sub: `${(p.nodos || []).length} elementos · ${(p.base || []).length} requisitos en la base`, abrir: async () => { await cambiarPrograma(p.id); S.view = 'resumen'; render(); } });
      if (p.id === S.progId) for (const n of p.nodos || []) if (tiene(n.nombre)) out.push({ id: ({ sistema: 'Sistema', rama: 'Rama', subsistema: 'Subsistema', equipo: 'Equipo' })[n.tipo] || 'Elemento', titulo: n.nombre, sub: p.nombre, abrir: () => irA(n.id) });
    }
    for (const n of S.catalogo?.normas || []) for (const r of n.requisitos || []) if (q && tiene(`${n.codigo} ${r.ref} ${r.titulo}`)) out.push({ id: `${n.codigo} ${r.ref}`, titulo: r.titulo, sub: 'Requisito normativo · ' + (n.titulo || ''), abrir: () => { S.view = 'catalogo'; S.catSel = n.id; render(); } });
    return out.slice(0, 60);
  };
  let tut = null;
  const ITIN = [{ id: 'basico', titulo: 'Primeros pasos', desc: 'Programa, producto y base, matriz y documento.', pasos: [
    { t: 'Calificación', x: 'Propón y controla la base de calificación del sistema: normas y requisitos aplicables a cada elemento del producto, con su método de cumplimiento, justificación y evidencia.' },
    { t: 'Programa', x: 'Cada programa es una base de calificación (p. ej. una configuración del sistema). Elígelo o crea uno aquí.', sel: '#selProg, [data-act="nuevoProg"]' },
    { t: 'Vistas', x: 'Resumen, producto y base, matriz, baselines, catálogo de normas, reglas de propuesta y ajustes.', sel: '#tabs' },
    { t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para ir a un programa, un elemento o un requisito normativo.', sel: '#vx-buscar' }] }];
  const cab = CAB.montarCabecera(document.getElementById('cab'), { modulo: 'Calificación', perfil: INICIO, deshacer: pila,
    buscar: () => BUS.abrirBuscador({ placeholder: 'Buscar programas, elementos y requisitos normativos…', buscar, irA: [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuarios y módulos', href: INICIO }] }),
    tutorial: () => (tut = tut || TUT.crearTutorial({ modulo: 'Calificación', intro: 'Visitas guiadas por el módulo Calificación: te señalan cada parte y no cambian nada.', itinerarios: ITIN, clave: 'cal-tutorial' })).abrirLista() });
  /* Zona central, igual que en Requisitos y V&V: proyecto · estado de la carpeta · usuario y roles · Proyecto… */
  window.verticeCentro = () => {
    const [estado, texto] = !st.hasFolder() ? ['error', 'Sin proyecto abierto'] : S.readonly ? ['solo-lectura', `Solo lectura · edita ${S.lockBy?.usuario || 'otra persona'}`]
      : st.soloLectura() ? ['solo-lectura', ES.textoEstado({ fase: 'solo-lectura' })] : D.error ? ['error', ES.textoEstado({ fase: 'sin-conexion' })]
      : D.esperando ? ['solo-lectura', 'Cambios de otros: se cargan al terminar'] : ['ok', ES.textoEstado({ fase: 'ok' })];
    const su = st.R && st.PR.esSuper(st.R, st.ident.cuenta), roles = su ? ['Superusuario'] : (st.roles || []).map(r => st.PR.nombreRol(st.R, 'calificacion', r));
    cab.ponerCentro(CAB.centroComun({ ficha: st.ficha, P: st.P, dir: st.dir, estado, texto, usuario: st.nombreUsuario(), roles, modulo: 'Calificación' }));
  };
  window.verticeCentro();
  const X = { mensajes: [], enlaces: [] };
  const buzon = BZ.crearBuzon({ perfil: 'calificacion', io: () => st.io, P: () => st.P, ident: () => st.ident, nombre: () => st.nombreUsuario(),
    mensajes: () => X.mensajes, enlaces: () => X.enlaces, conRol: () => st.roles.length > 0, claseBoton: 'btn sm', toast: m => toast(m),
    recargar: async () => { X.mensajes = await MEN.leerMensajes(st.io, st.P).catch(() => []); buzon.actualizar(); } });
  cab.ponerBuzon(buzon.boton);
  const leer = async () => { X.mensajes = await MEN.leerMensajes(st.io, st.P).catch(() => []); X.enlaces = await ENL.leerEnlaces(st.io, st.P).catch(() => []); buzon.actualizar(); };
  await leer();
  /* Cambios que guardan otros: se cargan solos, pero nunca mientras se escribe en un campo o hay un diálogo abierto
     (se espera a que se deje, para no perder lo escrito). */
  const editando = () => { const a = document.activeElement; return !!document.querySelector('.fixed.inset-0') || !!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
  let libre = null;
  const recargar = async () => { D.esperando = false; await loadAll(); window.verticeCentro(); };
  const esperarLibre = () => { if (libre) return; libre = setInterval(async () => { if (editando()) return; clearInterval(libre); libre = null; await recargar(); }, 1000); };
  const datos = async () => {
    let c; try { c = await st.cambiosDeOtros(); } catch (e) { D.error = e.message || String(e); window.verticeCentro(); throw e; }
    if (D.error) { D.error = ''; window.verticeCentro(); }
    if (!c.length || D.esperando) return;
    if (editando()) { D.esperando = true; window.verticeCentro(); esperarLibre(); } else await recargar();
  };
  /* Roles y nombre: si cambian en el registro (pantalla inicial), se aplican sin recargar. */
  const usuario = async () => { const antes = JSON.stringify([st.roles, st.R && st.R.revision]); await st.refrescarUsuario(); if (JSON.stringify([st.roles, st.R && st.R.revision]) !== antes) render(); };
  /* Un solo sondeo común (motor/sondeo.js): mensajes, usuario y datos; con la pestaña oculta no lee. */
  SO.crearSondeo({ intervalo: 6000, tareas: [{ id: 'buzon', leer }, { id: 'usuario', leer: usuario }, { id: 'datos', leer: datos }] }).iniciar();
};

/* Resumen público, trazas con Requisitos y apertura directa (?ir=cal:<programa>/<id>). */
(() => {
  let PUB = null, ultimo = '';
  const pub = () => (PUB = PUB || import('./publico.js'));
  /* Publica calificacion/resumen.json si ha cambiado (solo quien puede editar). */
  window.verticeResumen = async () => {
    const st = Store; if (!st.motor || !st.hasFolder() || !st.puedeEscribir()) return;
    try {
      const P = await pub(), r = P.resumir(S.programas || [], S.catalogo, S.config?.estados || []), t = JSON.stringify(r);
      if (t === ultimo) return;
      const { publicarResumen } = await import('../../../motor/almacen/resumen.js');
      await publicarResumen(st.io, P.rutaResumen(st.P), r); ultimo = t;
    } catch (e) { console.warn('Resumen de Calificación:', e); }
  };
  /* Panel de trazas (motor) en cada requisito normativo abierto: trazas con Requisitos. */
  window.verticeTrazas = async () => {
    const st = Store, cajas = document.querySelectorAll('[data-trz]'); if (!st.motor || !cajas.length) return;
    const { montarTrazas } = await import('../../../motor/interfaz/trazas.js');
    for (const el of cajas) {
      const elemento = el.dataset.trzTipo === 'elemento';
      montarTrazas(el, { io: st.io, P: st.P, ref: el.dataset.trz, con: elemento ? ['planificacion'] : ['requisitos', 'vv'], puedeEditar: st.puedeEscribir(),
        autor: { nombre: st.nombreUsuario(), cuenta: st.ident.cuenta }, perfil: 'calificacion', alCambiar: () => window.verticeRevisar && window.verticeRevisar(),
        titulo: elemento ? 'Elementos de la PBS' : 'Requisitos que lo cubren y evidencia de V&V', alPintar: elemento ? null : sugerirEvidencia });
    }
    window.verticeRevisar();
  };
  /* ?ir=cal:<programa>/<id>: abre el programa, el elemento y el requisito normativo. */
  window.verticeIr = async () => {
    if (!Store.motor) return;
    const MOD = await import('../../../motor/modulos.js'), x = MOD.refPedida('calificacion'); if (!x) return;
    const partes = x.objeto.split('/');
    if (partes[1] === 'el') { const p = (S.programas || []).find(q => q.id === partes[0]); if (!p || !nodo(p, partes[2])) { toast('El elemento enlazado ya no está en el programa', 'warn'); return; }
      if (S.progId !== p.id) await cambiarPrograma(p.id); S.view = 'producto'; S.nodoId = partes[2]; S.nodoTab = 'trazas'; render(); return; }
    const [progId, itemId] = partes, p = (S.programas || []).find(q => q.id === progId), b = p && (p.base || []).find(q => q.id === itemId);
    if (!b) { toast('El requisito normativo enlazado ya no está en la base', 'warn'); return; }
    if (S.progId !== progId) await cambiarPrograma(progId);
    S.view = 'producto'; S.nodoId = b.nodoId; S.nodoTab = 'base'; S.openItem = b.id; render();
    setTimeout(() => document.querySelector(`[data-trz="cal:${progId}/${itemId}"]`)?.scrollIntoView({ block: 'center' }), 50);
  };
})();

/* Al borrar un programa, un elemento o un requisito de la base, se retiran sus trazas con los demás módulos (con motivo).
   refs: referencias exactas o prefijos terminados en «/» (todo un programa: «cal:<programa>/»). Devuelve cuántas retiró. */
window.verticeRetirarTrazas = async (refs, motivo) => {
  const st = Store; if (!st.motor || !st.hasFolder() || !refs.length) return 0;
  const ENL = await import('../../../motor/enlaces.js'), toca = r => typeof r === 'string' && refs.some(x => x.endsWith('/') ? r.startsWith(x) : r === x);
  const es = (await ENL.leerEnlaces(st.io, st.P).catch(() => [])).filter(e => e.activo && (toca(e.de) || toca(e.a)));
  for (const e of es) await ENL.retirarEnlace(st.io, st.P, e.uid, { por: st.nombreUsuario(), cuenta: st.ident.cuenta, perfil: 'calificacion', motivo });
  if (es.length) (await import('../../../motor/interfaz/trazas.js')).olvidarCache();
  return es.length;
};

/* Proyecto de demostración: la primera vez que alguien con rol de edición abre Calificación, se carga el programa de
   ejemplo; y trazas de ejemplo con requisitos, actividades de V&V y nodos de la PBS de la demo. */
window.verticeDemo = async () => {
  const st = Store; if (!st.motor || !st.hasFolder() || !st.puedeEscribir() || st.PR.ESCRITORIO || !st.PR.mismaCarpeta(st.P, st.PR.CARPETA_DEMO)) return;
  const P = await import('./publico.js');
  // El programa de ejemplo solo la primera vez (si alguien lo borra, no vuelve); las trazas de ejemplo que falten, siempre
  if (!(await P.leerResumen(st.io, st.P)) && !(S.programas || []).length) await ACCIONES.cargarEjemplo();
  const ej = (S.programas || []).find(p => p.nombre === 'UAS táctico (ejemplo)'); if (!ej) return;
  const R = P.resumir([ej], S.catalogo, S.config.estados), de = (n, r) => R.items.find(i => i.norma === n && (!r || i.requisito === r))?.ref, el = nm => R.elementos.find(e => e.nombre === nm)?.ref;
  const pares = [[de('STANAG 4671'), 'req:UAV-L0-001'], [de('DO-178C', 'Tabla A-2'), 'req:GNC-L0-002'], [de('MIL-STD-461G', 'RE102'), 'req:COM-DL-L2-001'],
    [R.items.find(i => i.norma === 'DO-178C' && ['Propuesto', 'Acordado', 'En curso'].includes(i.estado))?.ref, 'vv:I-04'], [de('MIL-STD-461G', 'RE102'), 'vv:U-05'], [el('Estación de control (GCS)'), 'plan:TAC-GCS']].filter(p => p[0]);
  const ENL = await import('../../../motor/enlaces.js');
  if (await ENL.sembrarTrazas(st.io, st.P, pares, { por: st.nombreUsuario(), cuenta: st.ident.cuenta, perfil: 'calificacion' })) (await import('../../../motor/interfaz/trazas.js')).olvidarCache();
  await window.verticeResumen(); render();
};

/* Evidencia de V&V: si una actividad enlazada cumple (OK, con desviación o con concesión), se sugiere pasar el requisito
   normativo a «Evidencia emitida». No cambia solo: lo confirma el Responsable de Calificación (separación de funciones). */
function sugerirEvidencia(el, trazas) {
  const [progId, itemId] = el.dataset.trz.slice(4).split('/'), p = (S.programas || []).find(q => q.id === progId), b = p && (p.base || []).find(q => q.id === itemId);
  const est = S.config?.estados || [], iEv = est.indexOf('Evidencia emitida') >= 0 ? est.indexOf('Evidencia emitida') : est.length - 2;
  const ok = trazas.filter(t => t.modulo === 'vv' && ['OK', 'DESV', 'CONC'].includes(t.objeto?.estado));
  if (!b || !ok.length || iEv < 0 || est.indexOf(b.estado) >= iEv) return;
  const resp = (Store.roles || []).includes('resp'), ids = ok.map(t => t.otro.slice(3));
  const caja = document.createElement('div'); caja.className = 'vx-trz-sug';
  caja.innerHTML = `<span>V&amp;V: ${ids.map(i => `<b>${esc(i)}</b>`).join(', ')} ${ok.length > 1 ? 'cumplen' : 'cumple'}. Este requisito normativo puede pasar a «${esc(est[iEv])}».</span>`
    + (resp ? `<button type="button" class="vx-trz-btn">Marcar «${esc(est[iEv])}»</button>` : '<span class="vx-trz-sub">Lo confirma el Responsable de Calificación.</span>');
  el.appendChild(caja);
  const bt = caja.querySelector('button'); if (bt) bt.onclick = async () => {
    b.estado = est[iEv];
    if (!String(b.evidencia || '').trim()) b.evidencia = ok.map(t => `V&V ${t.otro.slice(3)}${t.objeto?.ultima ? ' (' + t.objeto.ultima + ')' : ''}`).join(', ');
    if (await saveProg(p)) { toast(`Marcado «${est[iEv]}» con la evidencia de V&V`); render(); }
  };
}
/* Requisitos normativos con trazas por revisar (el requisito enlazado ha cambiado desde que se enlazó): aviso en su fila. */
window.verticeRevisar = async () => {
  const st = Store; if (!st.motor || !st.hasFolder()) return;
  const T = await import('../../../motor/interfaz/trazas.js'), set = await T.porRevisar(st.io, st.P, 'cal');
  document.querySelectorAll('[data-itemid]').forEach(f => {
    const fila = f.querySelector('.item-row'), ya = fila && fila.querySelector('.vx-revisar'), toca = set.has(`cal:${S.progId}/${f.dataset.itemid}`);
    if (toca && fila && !ya) fila.insertAdjacentHTML('beforeend', '<span class="chip vx-revisar" data-st="solo-lectura" title="Un requisito enlazado ha cambiado desde que se enlazó"><i></i>Por revisar</span>');
    if (!toca && ya) ya.remove();
  });
};
/* «Añadir desde la PBS…»: un nodo de la PBS (con sus hijos) pasa a colgar del elemento elegido, cada uno enlazado con su nodo. */
window.verticeDesdePBS = async () => {
  const st = Store, p = prog(), padre = p && nodo(p, S.nodoId); if (!st.motor || !p || !padre || !st.puedeEscribir()) return;
  const [PL, BUS, ENL] = await Promise.all([import('../../planificacion/js/publico.js'), import('../../../motor/interfaz/buscador.js'), import('../../../motor/enlaces.js')]);
  const ns = PL.nodos(await PL.leerPBS(st.io, st.P));
  if (!ns.length) { toast('El proyecto aún no tiene PBS (se crea al abrir Planificación)', 'warn'); return; }
  const hijosDe = id => ns.filter(n => n.padre === id);
  BUS.abrirBuscador({ placeholder: 'Elemento de la PBS que añadir (con sus hijos)…', vacio: 'Ningún nodo de la PBS con esa búsqueda',
    buscar: q => { q = String(q || '').trim().toLowerCase(); return ns.filter(n => !q || `${n.id} ${n.nombre}`.toLowerCase().includes(q)).slice(0, 60)
      .map(n => ({ id: n.id, titulo: n.nombre, sub: [n.tipo, hijosDe(n.id).length ? `${hijosDe(n.id).length} hijos` : ''].filter(Boolean).join(' · '), abrir: () => anadir(n) })); } });
  async function anadir(raiz) {
    const nuevos = [];
    const crear = (n, parentId) => { const tipo = hijosDe(n.id).length ? 'subsistema' : 'equipo', c = nuevoNodo(parentId, n.nombre, tipo); p.nodos.push(c); nuevos.push([c.id, n.id]); hijosDe(n.id).forEach(h => crear(h, c.id)); };
    crear(raiz, padre.id);
    if (!await saveProg(p)) return;
    const autor = { por: st.nombreUsuario(), cuenta: st.ident.cuenta, perfil: 'calificacion', motivo: 'Añadido desde la PBS' };
    for (const [cid, pid] of nuevos) await ENL.crearTraza(st.io, st.P, { de: `cal:${p.id}/el/${cid}`, a: 'plan:' + pid, ...autor });
    (await import('../../../motor/interfaz/trazas.js')).olvidarCache();
    S.nodoId = nuevos[0][0]; S.nodoTab = 'trazas'; render(); toast(`${nuevos.length} elemento${nuevos.length > 1 ? 's' : ''} añadido${nuevos.length > 1 ? 's' : ''} desde la PBS, enlazado${nuevos.length > 1 ? 's' : ''} con su nodo`);
  }
};
