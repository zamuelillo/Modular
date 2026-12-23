/* Requisitos, Configuración y Arquitectura juntos en el mismo proyecto. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E;
before(async () => { E = await arrancar(); });
after(async () => { await E.cerrar(); });

test('los dos módulos abren en el mismo proyecto', async () => {
  const page = await pagina(E);
  try {
    await page.modulo(6, 1000); assert.match(await page.title(), /Configuración/);
    await page.modulo(9, 1000); assert.match(await page.title(), /Arquitectura/);
    assert.deepEqual(erroresReales(page), []);
  } finally { await page.cerrar(); }
});
