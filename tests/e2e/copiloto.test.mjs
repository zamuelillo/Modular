// Copiloto de Calificación con IA local: habla con un servidor de este equipo compatible con la API de OpenAI
// (Ollama, LM Studio, llama.cpp…) y con ningún otro. Se simula el servidor local con un modelo «qwen3:8b».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { arrancar, pagina, erroresReales } from './entorno.mjs';

let E, IA, pedidos = [];
before(async () => {
  E = await arrancar();
  IA = http.createServer((q, r) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
    if (q.method === 'OPTIONS') { r.writeHead(204, cors); r.end(); return; }
    let b = ''; q.on('data', c => b += c); q.on('end', () => {
      const json = (o, st = 200) => { r.writeHead(st, { ...cors, 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
      if (q.url === '/v1/models') return json({ object: 'list', data: [{ id: 'gemma3:12b' }, { id: 'qwen3:8b' }] });
      if (q.url === '/v1/chat/completions') { const d = JSON.parse(b); pedidos.push(d);
        const txt = d.messages.at(-1).content.startsWith('Responde solo') ? '<think>prueba</think>OK'
          : '<think>Razono sobre la norma…</think>{"justificacion": "Aplica al autopiloto por su software de nivel C [indicar versión].", "mocs": ["MC1", "MC7", "XX"], "comentario": "Falta la versión del software."}';
        return json({ choices: [{ message: { role: 'assistant', content: txt } }] }); }
      json({ error: { message: 'no existe' } }, 404);
    });
  });
  await new Promise(ok => IA.listen(0, '127.0.0.1', ok));
});
after(async () => { await E?.cerrar(); await new Promise(ok => IA?.close(ok)); });

test('copiloto local: detecta modelos, prueba la conexión y redacta una justificación sin salir del equipo', { timeout: 240000 }, async () => {
  const page = await pagina(E), url = `http://127.0.0.1:${IA.address().port}`, fuera = [];
  page.on('request', q => { const h = new URL(q.url()).hostname; if (!['127.0.0.1', 'localhost'].includes(h) && !/fonts\./.test(h)) fuera.push(q.url()); });
  await page.modulo('C');
  // Ajustes: activar, servidor «Otro» en este equipo, dirección del servidor simulado, detectar modelos
  await page.click('[data-view="ajustes"]'); await page.waitForTimeout(500);
  const txt = await page.locator('#view').innerText();
  assert.ok(txt.includes('Copiloto IA local') && !/anthropic|clave de api/i.test(txt), 'sin proveedores externos ni clave');
  await page.check('[data-cop="activo"]'); await page.waitForTimeout(300);
  await page.selectOption('[data-cop="servidor"]', 'otro'); await page.waitForTimeout(300);
  await page.fill('[data-cop="url"]', url); await page.dispatchEvent('[data-cop="url"]', 'change'); await page.waitForTimeout(300);
  await page.click('[data-act="detectarModelos"]'); await page.waitForTimeout(800);
  assert.deepEqual(await page.$$eval('[data-cop="modelo"] option', o => o.map(x => x.value).filter(v => ['gemma3:12b', 'qwen3:8b'].includes(v)).sort()), ['gemma3:12b', 'qwen3:8b']);
  await page.selectOption('[data-cop="modelo"]', 'qwen3:8b'); await page.waitForTimeout(300);
  await page.click('[data-act="probarCopiloto"]'); await page.waitForTimeout(800);
  assert.equal(pedidos.at(-1).model, 'qwen3:8b');
  // Redactar la justificación de un requisito normativo
  await page.evaluate(() => { const b = S.programas[0].base.find(x => x.aplicabilidad === 'aplica'); S.view = 'producto'; S.nodoId = b.nodoId; S.openItem = b.id; render(); }); await page.waitForTimeout(500);
  await page.click('[data-act="copJust"]'); await page.waitForTimeout(1200);
  const p = pedidos.at(-1);
  assert.equal(p.messages[0].role, 'system'); assert.match(p.messages[1].content, /Responde SOLO con JSON/); assert.equal(p.stream, false);
  const modal = await page.locator('form textarea[name="j"]').inputValue();
  assert.equal(modal, 'Aplica al autopiloto por su software de nivel C [indicar versión].', 'sin el razonamiento <think>');
  assert.deepEqual(await page.$$eval('form input[name="m"]', i => i.map(x => x.value)), ['MC1', 'MC7'], 'solo métodos válidos');
  await page.click('form button[type="submit"]'); await page.waitForTimeout(800);
  const b = await page.evaluate(() => { const x = S.programas[0].base.find(q => q.id === S.openItem); return [x.justificacion, x.origen]; });
  assert.equal(b[0], modal); assert.match(b[1], /justificación asistida/);
  assert.deepEqual(fuera, [], 'ninguna petición sale del equipo');
  assert.deepEqual(erroresReales(page), []);
  await page.cerrar();
});

test('copiloto: una dirección fuera del equipo se rechaza (y la política de seguridad tampoco la permitiría)', { timeout: 120000 }, async () => {
  const page = await pagina(E);
  await page.modulo('C');
  await page.evaluate(() => { localStorage.setItem('qualify:copiloto', JSON.stringify({ activo: true, proveedor: 'anthropic', clave: 'sk-secreta' })); });
  await page.reload(); await page.waitForTimeout(4000);
  assert.equal(await page.evaluate(() => localStorage.getItem('qualify:copiloto')), null, 'la configuración antigua (con clave) se borra');
  await page.click('[data-view="ajustes"]'); await page.waitForTimeout(400);
  await page.check('[data-cop="activo"]'); await page.waitForTimeout(200);
  await page.fill('[data-cop="url"]', 'https://api.ejemplo.com'); await page.dispatchEvent('[data-cop="url"]', 'change'); await page.waitForTimeout(300);
  assert.match(await page.locator('#view').innerText(), /solo usa un modelo de IA en este equipo/);
  await page.click('[data-act="probarCopiloto"]'); await page.waitForTimeout(500);
  assert.match(await page.locator('.vx-toast').last().innerText(), /solo usa un modelo de IA en este equipo/);
  // Y aunque el código lo intentara, la política de seguridad bloquea la conexión
  const bloqueado = await page.evaluate(() => fetch('https://api.ejemplo.com/v1/models').then(() => false, () => true));
  assert.equal(bloqueado, true);
  await page.cerrar();
});
