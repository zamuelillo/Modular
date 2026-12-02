// C · CSV incompletos en el asistente · D · parámetros CAD · E · glosario en contexto.
export default async function ({ abrir, prueba, ok, wait }) {
  await prueba('C · El asistente abre un CSV incompleto y deja corregirlo', async () => {
    const t = await abrir(); await t.tab('asistente');
    const csv = 'tipo;id;nombre;padre;masa_g;asignacion_g;x_mm;valor\nAERONAVE;mtow_g;;;;;;1000\nSISTEMA;S1;Sis;;;900;;\n' +
      'COMPONENTE;C1;Bueno;S1;500;;400;\nCOMPONENTE;C2;Sin masa;S1;;;450;\nCOMPONENTE;C3;Huérfano;NOEXISTE;100;;300;\n';
    const inp = t.$('vista-asistente input[data-archivo="as-csv"]');
    Object.defineProperty(inp, 'files', { value: [new t.w.File([csv], 'incompleto.csv', { type: 'text/csv' })], configurable: true });
    inp.dispatchEvent(new t.w.Event('change', { bubbles: true })); await wait(150);
    ok(t.ev('Store.asistente.origen') === 'incompleto.csv' && t.ev('Store.asistente.paso') === 5, 'No se abre en la revisión');
    ok(/incidencia\(s\) de datos/.test(t.txt('vista-asistente')), 'No avisa de las incidencias');
    ok(t.ev('Number.isNaN(Store.asistente.m.nodos.C2.masa_g) || Store.asistente.m.nodos.C2.masa_g === null'), 'La masa ausente no queda marcada');
    await t.click('vista-asistente [data-paso="3"]');
    ok(/Elementos sin colocar \(1\)/.test(t.txt('vista-asistente')), 'No muestra el componente huérfano');
    await t.set('vista-asistente [data-n="C3"][data-c="padre"]', 'S1');
    await t.set('vista-asistente [data-n="C2"][data-c="masa_g"]', '200');
    ok(!/Elementos sin colocar/.test(t.txt('vista-asistente')) && t.ev('Store.asistente.m.nodos.C3.padre') === 'S1', 'No se recoloca el huérfano');
    ok(!t.checks().some(c => /COMPONENTE C[23]/.test(c)), 'Quedan errores de C2/C3: ' + t.checks());
    // Un CSV sin columnas obligatorias se sigue rechazando
    Object.defineProperty(inp, 'files', { value: [new t.w.File(['a;b\n1;2'], 'roto.csv')], configurable: true });
    await t.click('vista-asistente [data-paso="0"]');
    const inp2 = t.$('vista-asistente input[data-archivo="as-csv"]');
    Object.defineProperty(inp2, 'files', { value: [new t.w.File(['a;b\n1;2'], 'roto.csv')], configurable: true });
    inp2.dispatchEvent(new t.w.Event('change', { bubbles: true })); await wait(150);
    ok(t.ev('Store.asistente.origen') === 'incompleto.csv' && /columnas "tipo" e "id"/.test(t.txt('vista-asistente')), 'Un CSV inválido sustituye el borrador');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('D · Parámetros CAD en el asistente', async () => {
    const t = await abrir(); await t.tab('asistente');
    await t.click('vista-asistente [data-accion="demo"]'); await t.click('vista-asistente [data-paso="3"]');
    ok(t.d.querySelectorAll('vista-asistente [data-p][data-c="valor"]').length === 4, 'No lista los 4 parámetros de la demo');
    await t.set('vista-asistente [data-p="Volumen_Proa"][data-c="id"]', 'Vol_Proa');
    ok(t.ev('!!Store.asistente.m.parametros.Vol_Proa && Store.asistente.m.pruebas.find(x => x.id === "VV-01").parametros.includes("Vol_Proa")'), 'El renombrado no llega a VV-01');
    await t.click('vista-asistente [data-accion="add-param"]');
    ok(t.checks().some(c => /Parámetro Parametro_1: valor no numérico/.test(c)), 'No exige valor al parámetro nuevo');
    await t.set('vista-asistente [data-p="Parametro_1"][data-c="valor"]', '3,5');
    await t.set('vista-asistente [data-p="Parametro_1"][data-c="nodo"]', 'AVI-PL-01');
    ok(!t.checks().some(c => /Parametro_1/.test(c)) && t.ev('Store.asistente.m.parametros.Parametro_1.valor') === 3.5, 'El parámetro nuevo no queda válido');
    await t.click('vista-asistente [data-paso="4"]');
    ok(t.d.querySelectorAll('vista-asistente input[data-c="param"][value="Parametro_1"]').length > 0, 'El parámetro no aparece en las pruebas');
    await t.click('vista-asistente [data-paso="3"]'); await t.click('vista-asistente [data-accion="del-param"][data-id="Vol_Proa"]');
    ok(t.ev('!Store.asistente.m.parametros.Vol_Proa && !Store.asistente.m.pruebas.find(x => x.id === "VV-01").parametros.includes("Vol_Proa")'), 'Borrar el parámetro no limpia las pruebas');
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });

  await prueba('E · Términos con definición en contexto y enlace al glosario', async () => {
    const t = await abrir(); await t.tab('manual');
    await t.click('vista-manual [data-m="sec"][data-v="tut"]'); await t.click('vista-manual [data-m="leccion"][data-v="7"]');
    await t.click('vista-manual [data-glos="T8"]');
    const pop = t.d.getElementById('glos-pop');
    ok(pop && /Volumen total por encima del volumen máximo/.test(pop.textContent), 'No abre la definición de T8');
    await t.click('body'); ok(!t.d.getElementById('glos-pop'), 'No se cierra al pulsar fuera');
    await t.click('vista-manual [data-glos="Enclavamiento"]'); await t.click('#glos-pop [data-glos-ver]', 60);
    ok(t.ev('Manual.s.sec') === 'glos' && t.$('#glos-q').value === 'Enclavamiento' && !t.$('[data-vista="manual"]').hidden, 'El enlace no abre el glosario filtrado');
    // Mensajes generados: disparadores del asistente enlazados
    await t.tab('asistente'); await t.click('vista-asistente [data-accion="demo"]'); await t.click('vista-asistente [data-paso="3"]');
    await t.set('vista-asistente [data-n="PRO-MOT-01"][data-c="x_mm"]', '1400');
    ok(t.d.querySelector('vista-asistente li [data-glos="T2"]'), 'El aviso de CdG no enlaza T2');
    // Todos los términos marcados existen en el glosario
    const faltan = t.ev(`(() => { const s = new Set(GLOSARIO.map(g => g[0])); const f = [];
      for (const l of LECCIONES) for (const m of l.b.matchAll(/data-glos="([^"]+)"/g)) if (!s.has(m[1].replace(/&amp;/g, '&'))) f.push(m[1]);
      return f.join(', '); })()`);
    ok(!faltan, 'Términos sin entrada en el glosario: ' + faltan);
    ok(!t.errs.length, t.errs.join(' | ')); t.cerrar();
  });
}
