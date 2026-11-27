// Localiza dependencias de desarrollo: primero node_modules del proyecto, luego NODE_PATH (instalación global) y /opt/npm-tools.
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bases = [path.join(root, 'node_modules'), ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean), '/usr/local/lib/node_modules', '/opt/npm-tools/node_modules'];
export function pkgDir(name) {
  for (const b of bases) { const d = path.join(b, name); if (fs.existsSync(path.join(d, 'package.json'))) return d; }
  throw new Error(`No se encuentra «${name}». Ejecuta «npm install» en la carpeta del proyecto.`);
}
export const importPkg = (name, file) => import(pathToFileURL(path.join(pkgDir(name), file)).href);
