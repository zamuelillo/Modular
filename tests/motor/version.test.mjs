// Versión de Vértice: una sola fuente (app/motor/version.js) que repiten la app de escritorio y el paquete.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { VERSION_VERTICE } from '../../app/motor/version.js';
import * as PR from '../../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';

globalThis.location = globalThis.location || { search: '' };
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('la versión coincide en la app, la app de escritorio y el paquete .vertice', async () => {
  assert.match(VERSION_VERTICE, /^\d+\.\d+\.\d+$/);
  assert.equal(JSON.parse(leer('escritorio/src-tauri/tauri.conf.json')).version, VERSION_VERTICE);
  assert.equal(JSON.parse(leer('escritorio/package.json')).version, VERSION_VERTICE);
  assert.equal(JSON.parse(leer('package.json')).version, VERSION_VERTICE);
  assert.match(leer('escritorio/src-tauri/Cargo.toml'), new RegExp(`^version = "${VERSION_VERTICE.replace(/\./g, '\\.')}"`, 'm'));
  assert.match(leer('CAMBIOS.md'), new RegExp(`^## ${VERSION_VERTICE.split('.').slice(0, 2).join('\\.')}\\b`, 'm'), 'CAMBIOS.md tiene la sección de esta versión');
  const io = new IoSimulado(new KvMemoria()); await PR.asegurarDemo(io, PR.CARPETA_DEMO, { cualquiera: true });
  assert.equal((await PR.exportarPaquete(io, PR.CARPETA_DEMO, PR.DEMO_USUARIOS[0])).app, VERSION_VERTICE);
});
