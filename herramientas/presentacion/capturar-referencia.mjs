/* Captura la demo UAV-X1 tal como la dejan los módulos al abrirse (formatos nativos de cada uno) y la exporta como
   paquete .vertice. Sirve de referencia para los constructores del proyecto de presentación; su salida no se versiona.
   Uso: node herramientas/presentacion/capturar-referencia.mjs <salida.vertice> */
import fs from 'node:fs';
import { arrancar, pagina } from '../../tests/e2e/entorno.mjs';

const salida = process.argv[2];
if (!salida) { console.error('Uso: node herramientas/presentacion/capturar-referencia.mjs <salida.vertice>'); process.exit(2); }
const E = await arrancar();
try {
  const page = await pagina(E);
  for (const t of [1, 2, 3, 4]) await page.modulo(t, 5000);
  for (const r of ['modulos/costes/index.html', 'modulos/roadmap/index.html', 'conexiones.html']) await page.ir(r, 4000);
  const paq = await page.evaluate(async () => { const PR = await import('./motor/proyecto.js'); const io = await PR.abrirIo(PR.identidadDemo()); return PR.exportarPaquete(io, PR.CARPETA_DEMO, PR.identidadDemo()); });
  fs.writeFileSync(salida, JSON.stringify(paq));
  console.log(`${paq.ficheros.length} ficheros → ${salida}`);
} finally { await E.cerrar(); }
