// Fase 1 de persistencia: interfaz Almacén (Navegador, Carpeta simulada, Prueba).
export default async function ({ abrir, prueba, ok }) {
  await prueba('Almacén: el del navegador mantiene el contrato y DB.modo', async () => {
    const t = await abrir();
    ok(['idb', 'ls', 'memoria'].includes(t.ev('DB.modo')), 'modo inesperado ' + t.ev('DB.modo'));
    ok(t.ev('typeof AlmacenCarpeta') === 'function' && t.ev('typeof AlmacenPrueba') === 'function', 'faltan implementaciones');
    t.cerrar();
  });

  await prueba('Almacén: carpeta simulada guarda, lee, versiona y recorta', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(async () => {
      const a = new AlmacenPrueba(); await a.abrir();
      await a.put('sesion', { n: 1, tilde: 'ñandú €' }); const s = await a.get('sesion');
      const vacio = await a.get('nada');
      for (let i = 0; i < 5; i++) await a.agregarVersion({ etiqueta: 'v' + i }, 3);
      const l = (await a.listarVersiones()).map(v => v.id).sort();
      await a.actualizarVersion({ id: l[0], etiqueta: 'cambiada' }); await a.borrarVersion(l[2]);
      const l2 = (await a.listarVersiones()).map(v => v.etiqueta);
      await a.del('sesion'); const borrado = await a.get('sesion');
      return { s, vacio, l, l2, borrado };
    })()`);
    ok(r.s.tilde === 'ñandú €' && r.vacio === undefined && r.borrado === undefined, 'lectura/borrado incorrectos');
    ok(r.l.join() === '3,4,5', 'recorte de versiones: ' + r.l);
    ok(r.l2.length === 2 && r.l2.includes('cambiada'), 'actualizar/borrar versión');
    t.cerrar();
  });

  await prueba('Almacén: un fallo de escritura no corrompe y DB lo avisa', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(async () => {
      const a = new AlmacenPrueba(); await DB.abrir(a);
      await DB.guardar('sesion', { v: 1 });
      a.raiz.hijos.get('kv').fallos = 1;
      await DB.guardar('sesion', { v: 2 });
      const est = DB.estado, err = DB.error, tras = await DB.get('sesion');
      await DB.guardar('sesion', { v: 3 });
      return { est, err, tras, fin: await DB.get('sesion'), ok: DB.estado, modo: DB.modo };
    })()`);
    ok(r.est === 'error' && /disco lleno/.test(r.err), 'no se avisa del error');
    ok(r.tras.v === 1, 'el fichero previo se ha corrompido');
    ok(r.fin.v === 3 && r.ok === 'ok' && r.modo === 'prueba', 'no se recupera');
    t.cerrar();
  });

  await prueba('Almacén: una carpeta que no abre vuelve al navegador con aviso', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(async () => {
      await DB.abrir(new AlmacenCarpeta({ queryPermission: async () => 'denied', requestPermission: async () => 'denied' }));
      return { modo: DB.modo, aviso: DB.aviso };
    })()`);
    ok(r.modo !== 'carpeta' && /No se pudo abrir la carpeta/.test(r.aviso), 'sin aviso o modo erróneo: ' + JSON.stringify(r));
    t.cerrar();
  });
}

export async function diario({ abrir, prueba, ok, wait }) {
  await prueba('Diario: cada cambio queda registrado y reproducir da la sesión guardada', async () => {
    const t = await abrir();
    ok(t.ev('Diario.listo && Diario.epoca.origen') === 'migracion-1.0', 'no se crea la época de migración');
    await t.tab('var');
    const uid = t.ev('Store.cola.find(i => i.delta.id === "ECO-0142").uid');
    await t.click(`panel-simulador [data-accion="aplicar"][data-uid="${uid}"]`, 120);
    await t.w.eval('Diario.esperar()');
    ok(t.ev('Diario.ops.length') >= 1, 'el cambio no llega al diario');
    ok(t.ev('Diario.verificar(Store.sesion())'), 'la reproducción difiere de la sesión');
    t.cerrar();
  });

  await prueba('Diario: la compactación crea una época nueva sin perder el estado', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(async () => {
      Diario.MAX_OPS = 3;
      for (let i = 0; i < 8; i++) { Store.uid += 1; Store.emit(); }
      await Diario.esperar();
      return { epoca: Diario.epoca.id, ops: Diario.ops.length, igual: Diario.verificar(Store.sesion()) };
    })()`);
    ok(r.epoca >= 2 && r.ops <= 3 && r.igual, 'compactación: ' + JSON.stringify(r));
    t.cerrar();
  });

  await prueba('Diario: migración — una sesión 1.0 sin diario se convierte en época 1', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(async () => {
      const s = Store.sesion(); await DB.del('diario');
      await Diario.iniciar(s);
      return { origen: Diario.epoca.origen, ops: Diario.ops.length, igual: Diario.verificar(s) };
    })()`);
    ok(r.origen === 'migracion-1.0' && r.ops === 0 && r.igual, JSON.stringify(r));
    t.cerrar();
  });

  await prueba('Diario: el orden de reproducción es determinista (Lamport, luego dispositivo)', async () => {
    const t = await abrir();
    const r = await t.w.eval(`(() => {
      const ep = { sesion: { uid: 0, cola: [] } };
      const a = { l: 2, d: 'b', p: { uid: '2' } }, b = { l: 2, d: 'a', p: { uid: '1' } }, c = { l: 1, d: 'z', p: { uid: '9' } };
      return [Diario.reproducir([a, b, c], ep).uid, Diario.reproducir([c, b, a], ep).uid];
    })()`);
    ok(r[0] === 2 && r[1] === 2, 'orden no determinista: ' + r);
    t.cerrar();
  });
}
