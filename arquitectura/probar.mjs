/* Prueba Arquitectura y Configuración activadas sin activarlas: copia Vértice a una carpeta temporal, monta allí los dos
   módulos y pasa las pruebas.
     node arquitectura/probar.mjs                                    lógica
     node arquitectura/probar.mjs tests/e2e/arquitectura.test.mjs    navegador (admite las opciones de node --test) */
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const AQUI = import.meta.dirname, RAIZ = join(AQUI, '..'), T = mkdtempSync(join(tmpdir(), 'vertice-arq-'));
const correr = (orden, args) => spawnSync(orden, args, { cwd: T, stdio: 'inherit' }).status ?? 1;
let codigo = 1;
try {
  cpSync(RAIZ, T, { recursive: true, filter: f => !/[\\/](\.git|node_modules|target|dist)$/.test(f) });
  cpSync(join(AQUI, 'modulo'), join(T, 'app/modulos/arquitectura'), { recursive: true });
  cpSync(join(RAIZ, 'configuracion/modulo'), join(T, 'app/modulos/configuracion'), { recursive: true });
  cpSync(join(AQUI, 'tests'), join(T, 'tests'), { recursive: true });
  const args = process.argv.slice(2);
  codigo = correr(process.execPath, ['configuracion/build.mjs', '--sin-pruebas']);
  if (!codigo) cpSync(join(T, 'configuracion/dist/modulo/index.html'), join(T, 'app/modulos/configuracion/index.html'));
  codigo ||= correr('python3', ['herramientas/indice-modulos.py'])
    || correr(process.execPath, ['--test', ...(args.length ? args : readdirSync(join(T, 'tests/arquitectura')).filter(f => f.endsWith('.test.mjs')).map(f => 'tests/arquitectura/' + f))]);
} finally { rmSync(T, { recursive: true, force: true }); }
process.exit(codigo);
