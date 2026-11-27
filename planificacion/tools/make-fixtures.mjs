// Genera fixtures derivados: ejemplo en formato antiguo (columna Tasks), ejemplo exportado en formato nuevo y un caso grande.
import fs from 'fs';
import { openApp, closeBrowser } from '../tests/helpers.mjs';
const dir = new URL('../tests/fixtures/', import.meta.url).pathname;
const { page } = await openApp();
const r = await page.evaluate(() => ({ old: SAMPLE_CSV, now: document.getElementById('csv-input').value }));
fs.writeFileSync(dir + 'ejemplo-formato-antiguo.csv', r.old.trim() + '\n');
fs.writeFileSync(dir + 'ejemplo-formato-nuevo.csv', r.now.trim() + '\n');
const H = 'ID;Parent_ID;Type;Name;TRL;Budget;Status;Progress;Tasks;Milestones;Family;Owner;Team;Start;Due;RDI;Spent;Weight';
const L = [H, 'G;;Product;Producto grande;5;0;On Track;0;;;Familia G;P0;P0|P1|P2|P3;;;;;'];
const d0 = new Date('2027-01-04T00:00:00Z'), iso = d => d.toISOString().slice(0, 10), add = (d, n) => new Date(d.getTime() + n * 864e5);
for (let s = 1; s <= 10; s++) {
  L.push(`G-S${s};G;System;Sistema ${s};5;0;On Track;0;;;Familia G;P${s % 4};P${s % 4};;;;;`);
  for (let b = 1; b <= 10; b++) {
    const id = `G-S${s}-B${b}`;
    L.push(`${id};G-S${s};Subsystem;Subsistema ${s}.${b};5;0;On Track;0;;;Familia G;P${b % 4};P${b % 4};;;;;`);
    for (let t = 1; t <= 4; t++) {
      const st = add(d0, (s * 3 + b * 7 + t * 14) % 300), en = add(st, 13);
      L.push(`${id}-T${t};${id};Task;Tarea ${s}.${b}.${t};;500;;${[0, 25, 50, 100][t - 1]};;;;P${t % 4};;${iso(st)};${iso(en)};;0;1`);
    }
  }
}
fs.writeFileSync(dir + 'grande.csv', L.join('\n') + '\n');
console.log('fixtures generados; grande:', L.length - 1, 'filas');
await closeBrowser();
