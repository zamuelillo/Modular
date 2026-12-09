// Registro de usuarios editado fuera de Vértice: no da permisos, la pantalla inicial y Usuarios y roles lo avisan y,
// si la cadena está rota, un superusuario lo repara.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E; before(async () => { E = await arrancar(); }); after(async () => { await E?.cerrar(); });
const editar = (page, modo) => page.evaluate(async modo => {
  const PR = await import('/motor/proyecto.js'), io = await PR.abrirIo(PR.identidadDemo()), f = PR.CARPETA_DEMO + '/usuarios/usuarios.json';
  const d = JSON.parse((await io.leer(f)).texto);
  if (modo === 'super') Object.values(d.usuarios).find(u => /marta/i.test(u.cuenta)).super = true;
  if (modo === 'cadena') d.registro.at(-1).detalle = 'retocado';
  await io.escribir(f, JSON.stringify(d));
}, modo);

test('registro editado a mano: sin permisos de más, avisos y reparación', { timeout: 150000 }, async () => {
  const page = await pagina(E);
  const marta = 'inicio.html?elegir&usuario=' + encodeURIComponent('DEMO\\marta'), ana = encodeURIComponent('DEMO\\ana');
  await page.ir(marta, 2500);
  // Marta (sin roles) se hace superusuaria editando el fichero
  await editar(page, 'super');
  await page.ir(marta, 2500);
  assert.match(await page.textContent('#sin-recoger'), /editó fuera de Vértice/);
  assert.equal(await page.locator('#perfiles [data-p="costes"]').isHidden(), true, 'sigue sin acceso a Costes');
  await page.ir('usuarios.html?usuario=' + ana, 2500);
  assert.match(await page.textContent('body'), /se ha editado fuera de Vértice/);
  assert.doesNotMatch(await page.locator('tr.fila-u', { hasText: 'Marta' }).innerText(), /Superusuario/);
  // Cadena rota: Ana la repara
  await editar(page, 'cadena');
  await page.ir('usuarios.html?usuario=' + ana, 2500);
  assert.match(await page.textContent('body'), /cadena del registro está rota/);
  await page.click('#reparar'); await page.click('#reparar'); await page.waitForTimeout(1500);
  assert.match(await page.textContent('body'), /Registro íntegro/);
  await page.ir(marta, 2500);
  assert.equal(await page.locator('#sin-recoger').isHidden(), true);
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});
