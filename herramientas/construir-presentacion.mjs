/* Construye la presentación HTML para Dirección a partir de los vídeos grabados con grabar-presentacion.mjs:
   portada con el ciclo de ocho pasos, una diapositiva por paso (mensaje, vídeo y datos) y el cierre.
   Uso: node herramientas/construir-presentacion.mjs --videos <dir> --salida <fichero.html> [--urls <ids→url.json>]
   Sin --urls, los vídeos se enlazan como videos/<id>.webm (relativo a la página); con él, cada id usa su URL
   (por ejemplo, la de un recurso del artefacto publicado). */
import fs from 'node:fs';
import path from 'node:path';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const dir = arg('--videos'), salida = arg('--salida'), urls = arg('--urls') ? JSON.parse(fs.readFileSync(arg('--urls'), 'utf8')) : {};
if (!dir || !salida) { console.error('Uso: node herramientas/construir-presentacion.mjs --videos <dir> --salida <fichero.html> [--urls <fichero.json>]'); process.exit(2); }
const guion = JSON.parse(fs.readFileSync(path.join(dir, 'guion.json'), 'utf8'));
const faltan = guion.filter(g => !urls[g.id] && !fs.existsSync(path.join(dir, g.id + '.webm'))).map(g => g.id);
if (faltan.length) { console.error('Faltan vídeos: ' + faltan.join(', ')); process.exit(1); }
const datos = { proyecto: 'ATALAYA-200 · Dron de vigilancia forestal', pasos: guion.map(g => ({ ...g, video: urls[g.id] || `videos/${g.id}.webm` })) };
const plantilla = fs.readFileSync(new URL('./presentacion/plantilla.html', import.meta.url), 'utf8');
const json = JSON.stringify(datos).replace(/</g, '\\u003c');
const html = plantilla.replace(/\/\*DATOS\*\/[\s\S]*?\/\*FIN\*\//, () => json);
fs.mkdirSync(path.dirname(path.resolve(salida)), { recursive: true });
fs.writeFileSync(salida, html);
console.log(`${salida}: ${guion.length + 2} diapositivas`);
