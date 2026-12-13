// Fase A: multiproyecto (aislamiento, migración, crear/duplicar/archivar/eliminar).
const volcar = w => Object.fromEntries(Object.keys(w.localStorage).map(k => [k, w.localStorage.getItem(k)]));
const quitarIdx = o => { const c = { ...o }; delete c['arbitro.db.proyectos']; return c; };

export default async function ({ abrir, prueba, ok, wait }) {
  await prueba('Proyectos: una base de la 1.1 se migra como primer proyecto sin perder nada', async () => {
    const a = await abrir();
    await a.tab('var');
    const uid = a.ev('Store.cola.find(i => i.delta.id === "ECO-0142").uid');
    await a.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`, 120);
    await a.w.eval('Diario.esperar()');
    const antes = a.ev('JSON.stringify(Store.motor.state)');
    // datos "antiguos": sin índice y con las claves sin prefijo
    const viejo = {};
    for (const [k, v] of Object.entries(volcar(a.w))) {
      const m = k.match(/^arbitro\.db\.p\.p1\.(.+)$/);
      if (m) viejo['arbitro.db.' + m[1]] = v; else if (k !== 'arbitro.db.proyectos') viejo[k] = v;
    }
    a.cerrar();
    const b = await abrir(viejo);
    ok(b.ev('DB.indice.lista.length') === 1 && b.ev('DB.pid') === 'p1', 'no se crea el proyecto 1');
    ok(b.ev('JSON.stringify(Store.motor.state)') === antes, 'la configuración migrada difiere');
    ok(b.ev('DB.proyectoActivo().migrado') === true, 'no se marca como migrado');
    ok(!b.errs.length, b.errs.join(' | ')); b.cerrar();
  });

  await prueba('Proyectos: los datos de un proyecto no se mezclan con los de otro', async () => {
    const a = await abrir();
    await a.tab('var');
    const uid = a.ev('Store.cola.find(i => i.delta.id === "ECO-0142").uid');
    await a.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`, 120);
    await a.w.eval('Diario.esperar()');
    const estadoA = a.ev('JSON.stringify(Store.motor.state)');
    const nVerA = await a.w.eval('DB.listarVersiones().then(l => l.length)');
    const idB = await a.w.eval('DB.crearProyecto("Segundo").then(async id => { await DB.abrirProyecto(id); return id; })');
    const mem = volcar(a.w); a.cerrar();
    const b = await abrir(mem);
    ok(b.ev('DB.pid') === idB, 'no se abre el proyecto activo');
    ok(b.ev('JSON.stringify(Store.motor.state)') !== estadoA, 'el proyecto nuevo arrastra datos del primero');
    ok(b.ev('Store.cola.every(i => i.estado !== "APLICADO")'), 'el proyecto nuevo tiene ECO ya aplicados');
    ok(await b.w.eval('DB.listarVersiones().then(l => l.length)') === 1, 'versiones mezcladas entre proyectos');
    await b.w.eval('DB.abrirProyecto("p1")');
    const mem2 = volcar(b.w); b.cerrar();
    const c = await abrir(mem2);
    ok(c.ev('DB.pid') === 'p1' && c.ev('JSON.stringify(Store.motor.state)') === estadoA, 'al volver no se recupera el primer proyecto');
    ok(await c.w.eval('DB.listarVersiones().then(l => l.length)') === nVerA, 'versiones del primer proyecto alteradas');
    c.cerrar();
  });

  await prueba('Proyectos: crear, duplicar, renombrar, archivar y eliminar desde la pantalla', async () => {
    const t = await abrir();
    let recargas = 0; t.w.eval('Proyectos.recargar = () => { window.__rec = (window.__rec || 0) + 1; }');
    await t.tab('proyectos'); await wait(80);
    const filas = () => t.d.querySelectorAll('vista-proyectos tr[data-proyecto]').length;
    ok(filas() === 1, 'debería haber 1 proyecto, hay ' + filas());
    ok(t.txt('barra-estado [data-proyecto-activo]').includes('Proyecto 1'), 'la cabecera no muestra el proyecto abierto');
    await t.set('vista-proyectos [data-nuevo]', 'Prototipo P3'); await t.click('vista-proyectos [data-accion="crear"]', 80);
    ok(filas() === 2, 'no se crea el proyecto');
    const idN = t.ev('DB.indice.lista.find(p => p.nombre === "Prototipo P3").id');
    await t.click(`vista-proyectos [data-accion="duplicar"][data-id="${idN}"]`, 80);
    ok(filas() === 3 && t.ev('DB.indice.lista.some(p => p.nombre === "Prototipo P3 (copia)")'), 'no se duplica');
    await t.click(`vista-proyectos [data-accion="renombrar"][data-id="${idN}"]`, 40);
    await t.set('vista-proyectos [data-nombre]', 'P3 final'); await t.click(`vista-proyectos [data-accion="guardar-nombre"][data-id="${idN}"]`, 80);
    ok(t.ev('DB.indice.lista.some(p => p.nombre === "P3 final")'), 'no se renombra');
    await t.click(`vista-proyectos [data-accion="archivar"][data-id="${idN}"]`, 80);
    ok(filas() === 2 && t.txt('vista-proyectos').includes('Archivados (1)'), 'no se archiva');
    // eliminar pide confirmación
    const idC = t.ev('DB.indice.lista.find(p => p.nombre === "Prototipo P3 (copia)").id');
    await t.click(`vista-proyectos [data-accion="eliminar"][data-id="${idC}"]`, 40);
    ok(t.ev('DB.indice.lista.some(p => p.id === "' + idC + '")'), 'se elimina sin confirmar');
    await t.click(`vista-proyectos [data-accion="eliminar"][data-id="${idC}"]`, 100);
    ok(!t.ev('DB.indice.lista.some(p => p.id === "' + idC + '")'), 'no se elimina tras confirmar');
    ok(await t.w.eval(`DB.almacen.get("p.${idC}.sesion").then(v => v === undefined)`), 'quedan datos del proyecto eliminado');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('Proyectos: no se puede eliminar ni archivar el último proyecto activo; eliminar el abierto bloquea el guardado', async () => {
    const t = await abrir();
    const e1 = await t.w.eval('DB.eliminarProyecto("p1").then(() => null, e => e.message)');
    const e2 = await t.w.eval('DB.archivarProyecto("p1").then(() => null, e => e.message)');
    ok(e1 && e2, 'permite dejar la aplicación sin proyectos');
    const otro = await t.w.eval('DB.crearProyecto("B")');
    await t.w.eval('DB.eliminarProyecto("p1")');
    ok(t.ev('DB.bloqueado') === true && t.ev('DB.indice.activo') === "" + otro, 'no se bloquea o no pasa a otro proyecto');
    await t.w.eval('DB.guardar("sesion", { v: 3, basura: true })');
    ok(await t.w.eval('DB.almacen.get("p.p1.sesion").then(v => v === undefined)'), 'el guardado resucita el proyecto eliminado');
    t.cerrar();
  });
}
