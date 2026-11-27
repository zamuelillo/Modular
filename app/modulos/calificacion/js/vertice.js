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
