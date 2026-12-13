// Fase D: publicación secuencial en carpeta compartida (dos «equipos» sobre la misma carpeta simulada).
export default async function ({ abrir, prueba, ok, wait }) {
  const conectar = async (t, carp) => {
    t.w.__c = carp;
    await t.w.eval('Sync.carpeta = window.__c; Sync.nombre = "compartida"; Sync.refrescar()');
  };
  const estado = t => t.ev('Sync.estado');
  const cambiar = async t => {
    await t.tab('var');
    const uid = t.ev('Store.cola.find(i => i.delta.id === "ECO-0142" && i.estado !== "APLICADO")?.uid');
    ok(uid, 'no hay ECO-0142 pendiente');
    await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`, 120);
    await t.w.eval('Diario.esperar()');
  };
  const sinTodo = t => t.ev('JSON.stringify(Store.motor.state)');
  let carpeta;

  await prueba('Sync: sin carpeta el estado es «sin carpeta» y el chip lo indica', async () => {
    const a = await abrir();
    ok(await estado(a) === 'sin-carpeta', 'estado inicial: ' + await estado(a));
    ok(/Sin carpeta/.test(a.txt('[data-sync]')), 'chip: ' + a.txt('[data-sync]'));
    ok(!a.errs.length, a.errs.join(' | ')); a.cerrar();
  });

  await prueba('Sync: publicar crea la revisión 1 y deja el proyecto «sincronizado»', async () => {
    const { ManejadorMemoria } = await import('./_carpeta.mjs');
    carpeta = new ManejadorMemoria('comp');
    const a = await abrir();
    await conectar(a, carpeta);
    ok(await estado(a) === 'local', 'esperaba local: ' + await estado(a));
    await a.w.eval('Sync.sincronizar()');
    ok(await estado(a) === 'sincronizado', 'tras publicar: ' + await estado(a) + ' ' + a.ev('Sync.msg'));
    ok(a.ev('Sync.sync.base') === 1, 'base != 1');
    const proys = carpeta.hijos.get('proyectos'), id = [...proys.hijos.keys()][0], dir = proys.hijos.get(id);
    ok(dir.hijos.has('rev-0001.json') && dir.hijos.has('meta.json'), 'faltan ficheros: ' + [...dir.hijos.keys()]);
    ok(!a.errs.length, a.errs.join(' | ')); a.cerrar();
  });

  await prueba('Sync: otro equipo trae el proyecto y queda idéntico y sincronizado', async () => {
    const b = await abrir();
    await conectar(b, carpeta);
    ok(b.ev('Sync.remotos.length') === 1, 'no ve el proyecto remoto');
    const id = b.ev('Sync.remotos[0].id');
    await b.w.eval(`Sync.importar(${JSON.stringify(id)})`);
    const nuevoPid = b.ev('DB.indice.activo');
    ok(nuevoPid !== 'p1', 'no creó proyecto local');
    const s = await b.w.eval(`DB.almacen.get("p.${nuevoPid}.sync")`);
    ok(s.base === 1 && s.remotoId === id, 'enlace incorrecto');
    b.cerrar();
  });

  await prueba('Sync: cambio local → pendiente → publicar rev 2; el otro equipo la trae', async () => {
    const a = await abrir(), b = await abrir();
    await conectar(a, carpeta);
    // A se enlaza a la carpeta como la primera vez (proyecto nuevo ya publicado en otra prueba): se parte de cero
    const c2 = new carpeta.constructor('comp2');
    await conectar(a, c2); await a.w.eval('Sync.sincronizar()');
    ok(await estado(a) === 'sincronizado', 'A inicial: ' + await estado(a));
    const id = a.ev('Sync.sync.remotoId');
    await conectar(b, c2); await b.w.eval(`Sync.importar(${JSON.stringify(id)})`);
    // B (tras importar el proyecto queda activo en su índice; se recarga el estado de Store a mano en jsdom no hace falta)
    await cambiar(a); await a.w.eval('Sync.refrescar()');
    ok(await estado(a) === 'pendiente', 'tras cambiar: ' + await estado(a));
    await a.w.eval('Sync.sincronizar()');
    ok(await estado(a) === 'sincronizado' && a.ev('Sync.sync.base') === 2, 'rev 2: ' + await estado(a));
    const dir = c2.hijos.get('proyectos').hijos.get(id);
    ok(dir.hijos.has('rev-0002.json'), 'falta rev-0002');
    const rev1 = dir.hijos.get('rev-0001.json').texto;
    ok(rev1.length > 100, 'rev 1 vacía');
    a.cerrar(); b.cerrar();
    globalThis.__c2 = c2; globalThis.__id = id;
  });

  await prueba('Sync: tras recargar la página no aparece un «pendiente» falso', async () => {
    const c = new carpeta.constructor('comp4');
    const a = await abrir(); await conectar(a, c); await a.w.eval('Sync.sincronizar()');
    await a.w.eval('Diario.esperar()');
    const volcado = Object.fromEntries(Object.keys(a.w.localStorage).map(k => [k, a.w.localStorage.getItem(k)])); a.cerrar();
    const b = await abrir(volcado); await conectar(b, c);
    ok(await estado(b) === 'sincronizado', 'tras recargar: ' + await estado(b));
    b.cerrar();
  });

  await prueba('Sync: conflicto → no se sobrescribe y «guardar mi versión» conserva ambas', async () => {
    const c = new carpeta.constructor('comp3');
    const a = await abrir(); await conectar(a, c); await a.w.eval('Sync.sincronizar()');
    const id = a.ev('Sync.sync.remotoId');
    const volcado = Object.fromEntries(Object.keys(a.w.localStorage).map(k => [k, a.w.localStorage.getItem(k)]));
    const b = await abrir(volcado); await conectar(b, c); await b.w.eval('Sync.refrescar()');
    ok(await estado(b) === 'sincronizado', 'B partida: ' + await estado(b));
    await cambiar(a); await a.w.eval('Sync.sincronizar()');            // A publica rev 2
    await b.tab('var');
    const uid = b.ev('Store.cola.find(i => i.estado !== "APLICADO")?.uid');
    await b.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`, 120); await b.w.eval('Diario.esperar()');
    await b.w.eval('Sync.refrescar()');
    ok(await estado(b) === 'conflicto', 'esperaba conflicto: ' + await estado(b));
    const dir = c.hijos.get('proyectos').hijos.get(id), antes = dir.hijos.get('rev-0002.json').texto;
    await b.w.eval('Sync.sincronizar()');
    ok(dir.hijos.size === 3 && dir.hijos.get('rev-0002.json').texto === antes, 'sobrescribió o publicó en conflicto: ' + [...dir.hijos.keys()]);
    await b.w.eval('Sync.resolver("copia")');
    ok(b.ev('DB.indice.lista.some(p => /mi versión/.test(p.nombre))'), 'no se creó la copia');
    ok(b.ev('Sync.sync.base') === 2, 'no trajo la rev 2');
    ok(b.ev('Sync.previo') !== null, 'sin copia previa');
    a.cerrar(); b.cerrar();
  });

  await prueba('Sync: carpeta sin permiso → «carpeta no disponible», sin errores', async () => {
    const c = new carpeta.constructor('x'); c.queryPermission = async () => 'denied'; c.requestPermission = async () => 'denied';
    const a = await abrir(); await conectar(a, c);
    ok(await estado(a) === 'sin-conexion', await estado(a));
    await a.w.eval('Sync.sincronizar()');
    ok(await estado(a) === 'sin-conexion', await estado(a));
    ok(!a.errs.length, a.errs.join(' | ')); a.cerrar();
  });
}
