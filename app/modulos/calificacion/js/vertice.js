/* Calificación dentro de Vértice: cabecera común del motor (proyecto · ✉ · Tutorial · Buscar · Cambiar perfil), buscador
   de programas, elementos y requisitos normativos, tutorial y buzón. MotorStore.init() llama a verticeMontar() cuando ya
   conoce el proyecto y el usuario. */
'use strict';
window.verticeMontar = async function (st) {
  const [CAB, BUS, TUT, BZ, MEN, ENL] = await Promise.all([
    import('../../../motor/interfaz/cabecera.js'), import('../../../motor/interfaz/buscador.js'), import('../../../motor/interfaz/tutorial.js'),
    import('../../../motor/buzon.js'), import('../../../motor/mensajes.js'), import('../../../motor/enlaces.js')]);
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
  const cab = CAB.montarCabecera(document.getElementById('cab'), { modulo: 'Calificación', perfil: INICIO,
    buscar: () => BUS.abrirBuscador({ placeholder: 'Buscar programas, elementos y requisitos normativos…', buscar, irA: [{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuarios y módulos', href: INICIO }] }),
    tutorial: () => (tut = tut || TUT.crearTutorial({ modulo: 'Calificación', intro: 'Visitas guiadas por el módulo Calificación: te señalan cada parte y no cambian nada.', itinerarios: ITIN, clave: 'cal-tutorial' })).abrirLista() });
  /* Zona central, igual que en Requisitos y V&V: proyecto · estado de la carpeta · usuario y roles · Proyecto… */
  const e = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.verticeCentro = () => {
    const f = st.ficha, proj = f ? [f.codigo, f.nombre].filter(Boolean).join(' · ') : (st.P || '');
    const [estado, txt] = !st.hasFolder() ? ['error', 'Sin proyecto abierto'] : S.readonly ? ['solo-lectura', `Solo lectura · edita ${S.lockBy?.usuario || 'otra persona'}`]
      : st.soloLectura() ? ['solo-lectura', 'Carpeta del proyecto · solo lectura'] : ['ok', 'Carpeta del proyecto · conectado'];
    const su = st.R && st.PR.esSuper(st.R, st.ident.cuenta), roles = su ? ['Superusuario'] : (st.roles || []).map(r => st.PR.nombreRol(st.R, 'calificacion', r));
    const quien = `${st.nombreUsuario() || 'sin nombre'} · ${roles.length ? roles.join(', ') : 'sin rol en Calificación'}`;
    cab.ponerCentro(`<span class="proj" title="${e(st.P)}">${e(proj)}</span>`
      + `<span class="chip" data-st="${estado}" title="Datos en ${e((st.dir || '').split('/').slice(-2).join('/'))}"><i></i>${e(txt)}</span>`
      + `<span class="chip who" data-st="user" title="Mismo usuario en todos los módulos. Los roles se asignan en la pantalla inicial."><i></i>${e(quien)}</span>`
      + `<a class="btn-sec sm" href="../../inicio.html" title="Proyecto activo: ${e(st.P)}. Se cambia en la pantalla inicial.">Proyecto…</a>`);
  };
  window.verticeCentro();
  const X = { mensajes: [], enlaces: [] };
  const buzon = BZ.crearBuzon({ perfil: 'calificacion', io: () => st.io, P: () => st.P, ident: () => st.ident, nombre: () => st.nombreUsuario(),
    mensajes: () => X.mensajes, enlaces: () => X.enlaces, conRol: () => st.roles.length > 0, claseBoton: 'btn sm', toast: m => toast(m),
    recargar: async () => { X.mensajes = await MEN.leerMensajes(st.io, st.P).catch(() => []); buzon.actualizar(); } });
  cab.ponerBuzon(buzon.boton);
  const leer = async () => { X.mensajes = await MEN.leerMensajes(st.io, st.P).catch(() => []); X.enlaces = await ENL.leerEnlaces(st.io, st.P).catch(() => []); buzon.actualizar(); };
  await leer(); setInterval(() => { if (!document.hidden) leer(); }, 8000);
  /* Roles y nombre: si cambian en el registro (pantalla inicial), se aplican sin recargar. */
  setInterval(async () => { if (document.hidden) return; const antes = JSON.stringify([st.roles, st.R && st.R.revision]); await st.refrescarUsuario(); if (JSON.stringify([st.roles, st.R && st.R.revision]) !== antes) render(); }, 6000);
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
      const prev = await P.leerResumen(st.io, st.P); if (prev) { const { generado, ...resto } = prev; if (JSON.stringify(resto) === t) { ultimo = t; return; } }
      await st.io.escribir(P.rutaResumen(st.P), JSON.stringify({ ...r, generado: new Date().toISOString() }, null, 1)); ultimo = t;
    } catch (e) { console.warn('Resumen de Calificación:', e); }
  };
  /* Panel de trazas (motor) en cada requisito normativo abierto: trazas con Requisitos. */
  window.verticeTrazas = async () => {
    const st = Store, cajas = document.querySelectorAll('[data-trz]'); if (!st.motor || !cajas.length) return;
    const { montarTrazas } = await import('../../../motor/interfaz/trazas.js');
    for (const el of cajas) montarTrazas(el, { io: st.io, P: st.P, ref: el.dataset.trz, con: ['requisitos'], puedeEditar: st.puedeEscribir(),
      autor: { nombre: st.nombreUsuario(), cuenta: st.ident.cuenta }, perfil: 'calificacion', titulo: 'Requisitos que lo cubren' });
  };
  /* ?ir=cal:<programa>/<id>: abre el programa, el elemento y el requisito normativo. */
  window.verticeIr = async () => {
    if (!Store.motor) return;
    const MOD = await import('../../../motor/modulos.js'), x = MOD.refPedida('calificacion'); if (!x) return;
    const [progId, itemId] = x.objeto.split('/'), p = (S.programas || []).find(q => q.id === progId), b = p && (p.base || []).find(q => q.id === itemId);
    if (!b) { toast('El requisito normativo enlazado ya no está en la base', 'warn'); return; }
    if (S.progId !== progId) await cambiarPrograma(progId);
    S.view = 'producto'; S.nodoId = b.nodoId; S.nodoTab = 'base'; S.openItem = b.id; render();
    setTimeout(() => document.querySelector(`[data-trz="cal:${progId}/${itemId}"]`)?.scrollIntoView({ block: 'center' }), 50);
  };
})();

/* Proyecto de demostración: la primera vez que alguien con rol de edición abre Calificación, se carga el programa de
   ejemplo y unas trazas con requisitos de la demo (normas que cubren). */
window.verticeDemo = async () => {
  const st = Store; if (!st.motor || !st.hasFolder() || !st.puedeEscribir() || st.PR.ESCRITORIO || !st.PR.mismaCarpeta(st.P, st.PR.CARPETA_DEMO)) return;
  const P = await import('./publico.js');
  if (await P.leerResumen(st.io, st.P)) return;              // ya se preparó (o alguien trabaja en ella)
  if (!(S.programas || []).length) await ACCIONES.cargarEjemplo();
  const items = P.resumir(S.programas, S.catalogo, S.config.estados).items, de = (n, r) => items.find(i => i.norma === n && (!r || i.requisito === r))?.ref;
  const pares = [[de('STANAG 4671'), 'req:UAV-L0-001'], [de('DO-178C', 'Tabla A-2'), 'req:GNC-L0-002'], [de('MIL-STD-461G', 'RE102'), 'req:COM-DL-L2-001']].filter(p => p[0]);
  const ENL = await import('../../../motor/enlaces.js');
  await ENL.sembrarTrazas(st.io, st.P, pares, { por: st.nombreUsuario(), cuenta: st.ident.cuenta, perfil: 'calificacion' });
  await window.verticeResumen(); render();
};
