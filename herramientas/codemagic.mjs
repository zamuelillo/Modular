#!/usr/bin/env node
// Lanza un workflow de codemagic.yaml por la API de Codemagic y espera el resultado.
//   CM_TOKEN=… CM_APP=… node herramientas/codemagic.mjs [pruebas|tauri-macos-build] [rama]
// CM_TOKEN: Codemagic › Teams › Personal Account › Integrations › Codemagic API › Show.
// CM_APP: el identificador de la app (la parte de la URL codemagic.io/app/<id>).
// Rama por omisión: la actual de git. --sin-esperar solo lanza la compilación y muestra su enlace.
import { execSync } from 'node:child_process';
const args = process.argv.slice(2), esperar = !args.includes('--sin-esperar'), pos = args.filter(a => !a.startsWith('--'));
const workflow = pos[0] || 'pruebas';
const rama = pos[1] || execSync('git rev-parse --abbrev-ref HEAD').toString().trim();
const token = process.env.CM_TOKEN, app = String(process.env.CM_APP || '').replace(/\s+/g, '').replace(/^.*\/app\/([^/?#]+).*$/, '$1');
if (!token || !app) { console.error('Faltan CM_TOKEN y/o CM_APP (ver la cabecera de este fichero).'); process.exit(2); }
if (!/^[0-9a-f]{24}$/.test(app)) { console.error('CM_APP no parece el identificador de la app (24 hexadecimales de la URL codemagic.io/app/<id>).'); process.exit(2); }
const api = async (ruta, cuerpo) => {
  const r = await fetch('https://api.codemagic.io' + ruta, { method: cuerpo ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-auth-token': token }, body: cuerpo && JSON.stringify(cuerpo) });
  const t = await r.text(); if (!r.ok) throw new Error(`Codemagic respondió ${r.status}: ${t}`); return JSON.parse(t);
};
const { buildId } = await api('/builds', { appId: app, workflowId: workflow, branch: rama });
const url = `https://codemagic.io/app/${app}/build/${buildId}`;
console.log(`${workflow} en ${rama}: ${url}`);
if (!esperar) process.exit(0);
let antes = '';
for (let i = 0; i < 160; i++) {
  await new Promise(ok => setTimeout(ok, 30000));
  const { build } = await api('/builds/' + buildId), estado = build.status;
  if (estado !== antes) { console.log('Estado:', estado); antes = estado; }
  if (estado === 'finished') { console.log('Correcta ✅'); process.exit(0); }
  if (['failed', 'canceled', 'timeout', 'skipped'].includes(estado)) { console.error(`Terminó en «${estado}» ❌ ${url}`); process.exit(1); }
}
console.error('Se agotó la espera: ' + url); process.exit(1);
