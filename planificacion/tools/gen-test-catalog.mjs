// Catálogo de pruebas (de tests/*.test.mjs) con el resultado de la última ejecución (tests/.build/last-run.tap)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = path.join(root, 'tests');
const tap = fs.existsSync(path.join(T, '.build', 'last-run.tap')) ? fs.readFileSync(path.join(T, '.build', 'last-run.tap'), 'utf8') : '';
const res = {}; for (const m of tap.matchAll(/^(not ok|ok) \d+ - (.+)$/gm)) res[m[2].trim()] = m[1] === 'ok';
const sum = (tap.match(/^# (tests|pass|fail) (\d+)/gm) || []).map(l => l.slice(2)).join(' · ');
const SUITES = { 'logic.test.mjs': 'Lógica (cálculo, CSV, planificación)', 'e2e.test.mjs': 'Extremo a extremo (uso real)', 'theme.test.mjs': 'Tema y contraste', 'f4.test.mjs': 'Validación de datos y asistente', 'producto.test.mjs': 'Productos: descripción y alta = CSV', 'manual.test.mjs': 'Manual integrado', 'aceptacion.test.mjs': 'Aceptación 1.0 (caso grande y móvil)', 'equipo.test.mjs': 'Equipo: cambio de nombre', 'escritorio.test.mjs': 'Escritorio: variante sin CDN e integración con archivos (puente simulado)', 'vertice.test.mjs': 'Perfil PBS dentro de Vértice', 'importacion.test.mjs': 'Importación robusta y tarea única', 'proyecto.test.mjs': 'Proyecto compartido de Vértice' };
let md = `# Anexo · Catálogo de pruebas {#catalogo}\n\nGenerado de \`tests/*.test.mjs\` (\`tools/gen-test-catalog.mjs\`). Última ejecución: ${sum || 'sin datos'}.\n\n`;
let id = 0;
for (const f of Object.keys(SUITES)) {
  const src = fs.readFileSync(path.join(T, f), 'utf8'), names = [];
  for (const m of src.matchAll(/^\s*test\((['`])(.+?)\1/gm)) names.push(m[2].includes('${') ? m[2] + ' (varios casos)' : m[2]);
  md += `## ${SUITES[f]} · \`${f}\`\n\n| ID | Prueba | Resultado |\n|---|---|---|\n`;
  names.forEach(n => {
    const key = Object.keys(res).find(k => k === n || (n.includes('${') && new RegExp('^' + n.replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\\\$\{[^}]+\}|\$\{[^}]+\}/g, '.+') .replace(' \\(varios casos\\)', '') + '$').test(k)));
    const keys = n.includes('${') ? Object.keys(res).filter(k => new RegExp('^' + n.replace(' (varios casos)', '').replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\$\{[^}]+\}/g, '.+') + '$').test(k)) : [key].filter(Boolean);
    const ok = keys.length ? (keys.every(k => res[k]) ? `✔ (${keys.length})`.replace(' (1)', '') : '✖') : '—';
    md += `| P-${String(++id).padStart(3, '0')} | ${n.replace(/\$\{[^}]+\}/g, '…').replace(/\|/g, '/')} | ${ok} |\n`;
  });
  md += '\n';
}
fs.mkdirSync(path.join(root, 'docs', 'generado'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs', 'generado', 'catalogo-pruebas.md'), md);
console.log(id, 'pruebas en el catálogo');
