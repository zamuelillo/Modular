#!/usr/bin/env node
// Sube el último número de la versión de Vértice (2.0.N → 2.0.N+1) en todos los sitios donde se repite
// y convierte la sección «Sin publicar» de CAMBIOS.md en la de la nueva versión. Se ejecuta en cada fusión con main.
//   node herramientas/subir-version.mjs          → siguiente parche
//   node herramientas/subir-version.mjs 2.1.0    → versión concreta
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8'), escribir = (f, s) => fs.writeFileSync(path.join(RAIZ, f), s);

const actual = leer('app/motor/version.js').match(/VERSION_VERTICE = '(\d+\.\d+\.\d+)'/)[1];
const [ma, mi, pa] = actual.split('.').map(Number);
const nueva = process.argv[2] || `${ma}.${mi}.${pa + 1}`;
if (!/^\d+\.\d+\.\d+$/.test(nueva)) { console.error(`Versión no válida: ${nueva}`); process.exit(1); }

const cambiar = (f, de, a) => { const s = leer(f), t = s.replace(de, a); if (s === t) throw new Error(`${f}: no encuentro la versión ${actual}`); escribir(f, t); };
const esc = actual.replace(/\./g, '\\.');
cambiar('app/motor/version.js', `VERSION_VERTICE = '${actual}'`, `VERSION_VERTICE = '${nueva}'`);
for (const f of ['package.json', 'escritorio/package.json', 'escritorio/src-tauri/tauri.conf.json'])
  cambiar(f, new RegExp(`^(  "version": )"${esc}"`, 'm'), `$1"${nueva}"`);
cambiar('escritorio/package-lock.json', new RegExp(`("name": "vertice-escritorio",\\s*"version": )"${esc}"`, 'g'), `$1"${nueva}"`);
cambiar('escritorio/src-tauri/Cargo.toml', new RegExp(`^version = "${esc}"`, 'm'), `version = "${nueva}"`);
cambiar('escritorio/src-tauri/Cargo.lock', new RegExp(`(name = "vertice"\\nversion = )"${esc}"`), `$1"${nueva}"`);

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const h = new Date(), fecha = `${h.getDate()} de ${MESES[h.getMonth()]} de ${h.getFullYear()}`;
const cambios = leer('CAMBIOS.md');
if (/^## Sin publicar$/m.test(cambios)) escribir('CAMBIOS.md', cambios.replace(/^## Sin publicar$/m, `## Sin publicar\n\n## ${nueva} · ${fecha}`));
else console.warn('CAMBIOS.md no tiene sección «Sin publicar»: añade a mano la de la nueva versión.');

console.log(`${actual} → ${nueva}`);
