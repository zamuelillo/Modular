// Genera, a partir del código, el inventario de funciones por módulo y el grafo de dependencias entre módulos.
//   node tools/gen-arch.mjs → docs/generado/inventario.md, docs/generado/dependencias.mmd, docs/generado/dependencias.json
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src', 'js');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
const mods = files.map(f => {
  const src = fs.readFileSync(path.join(dir, f), 'utf8'), lines = src.split('\n'), decls = [];
  lines.forEach((l, i) => {
    const m = l.match(/^ {8}(?:async )?(function|const|let) ([A-Za-z_$][\w$]*)/);
    if (!m) return;
    let k = i - 1, c = ''; while (k >= 0 && /^\s*\/\//.test(lines[k])) { c = lines[k].replace(/^\s*\/\/\s*(-+|=+)?\s*/, '').replace(/(=+|-+)\s*$/, '').trim() + (c ? ' ' + c : ''); k--; }
    const inline = (l.match(/\/\/\s*(.+)$/) || [])[1] || '';
    decls.push({ name: m[2], kind: m[1] === 'function' ? 'función' : /=>|function\b/.test(l) ? 'función' : 'dato', line: i + 1, doc: (c || inline).slice(0, 160) });
  });
  return { file: f, id: f.slice(0, 2), name: f.slice(3, -3).replace(/-/g, ' '), src, decls, loc: lines.length };
});
const NAMES0 = { '00': 'Núcleo', '01': 'Estado', '02': 'CSV y cálculo', '03': 'Árbol', '04': 'Equipo', '05': 'KPIs', '06': 'Dashboards', '07': 'Productos', '08': 'Planificación', '09': 'Reparto', '10': 'Gantt', '11': 'Contrataciones', '12': 'Subcontratación', '13': 'Informes', '14': 'Almacenamiento', '15': 'Actividades', '16': 'Edición', '17': 'Tema', '18': 'Validación', '19': 'Asistente', '20': 'Manual' };
const owner = Object.create(null); mods.forEach(m => m.decls.forEach(d => { owner[d.name] = m.id; }));
const edges = {};
mods.forEach(m => {
  const words = m.src.match(/[A-Za-z_$][\w$]*/g) || [], seen = {};
  words.forEach(w => { const o = owner[w]; if (o && o !== m.id && !m.decls.some(d => d.name === w)) seen[o] = (seen[o] || 0) + 1; });
  Object.entries(seen).forEach(([o, n]) => { edges[m.id + '>' + o] = n; });
});
const out = path.join(root, 'docs', 'generado'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'dependencias.json'), JSON.stringify({ mods: mods.map(m => ({ id: m.id, name: m.name, loc: m.loc, n: m.decls.length })), edges }, null, 1));
// Grafo: solo dependencias con ≥ 10 usos, para que sea legible
const short = { '00': 'Núcleo', '01': 'Estado', '02': 'CSV y cálculo', '03': 'Árbol y navegación', '04': 'Equipo', '05': 'KPIs', '06': 'Dashboards y config.', '07': 'Productos e hitos', '08': 'Motor planificación', '09': 'Reparto', '10': 'Gantt', '11': 'Contrataciones y utilidades', '12': 'Subcontratación', '13': 'Informes', '14': 'Almacenamiento', '15': 'Actividades', '16': 'Edición de nodo', '17': 'Tema', '18': 'Validación', '19': 'Asistente', '20': 'Manual' };
let mmd = 'flowchart TB\n' + mods.map(m => `  M${m.id}["${m.id} ${short[m.id] || m.name}"]`).join('\n') + '\n';
Object.entries(edges).filter(([, n]) => n >= 10).sort().forEach(([k]) => { const [a, b] = k.split('>'); mmd += `  M${a} --> M${b}\n`; });
fs.writeFileSync(path.join(out, 'dependencias.mmd'), mmd);
// Matriz de dependencias (fila usa columna)
const ids = mods.map(m => m.id);
let mx = '| usa → | ' + ids.join(' | ') + ' |\n|---|' + ids.map(() => '---:').join('|') + '|\n';
mods.forEach(m => { mx += `| **${m.id}** ${(NAMES0[m.id] || '')} | ` + ids.map(o => edges[m.id + '>' + o] || (o === m.id ? '·' : '')).join(' | ') + ' |\n'; });
fs.writeFileSync(path.join(out, 'matriz-dependencias.md'), mx);
// Inventario
const NAMES = { '00': 'Núcleo', '01': 'Estado y datos de ejemplo', '02': 'CSV y cálculo PBS', '03': 'Árbol y navegación', '04': 'Equipo', '05': 'KPIs y económico', '06': 'Dashboards y configuración', '07': 'Productos e hitos', '08': 'Motor de planificación', '09': 'Recursos y reparto', '10': 'Gantt', '11': 'Contrataciones, headhunter y utilidades', '12': 'Proveedores y subcontratación', '13': 'Informes', '14': 'Almacenamiento', '15': 'Actividades y generar plan', '16': 'Edición y ficha de nodo', '17': 'Tema', '18': 'Validación de datos', '19': 'Asistente de datos', '20': 'Manual integrado' };
let md = '# Anexo · Inventario de funciones por módulo {#inventario}\n\nGenerado automáticamente desde `src/js` (`tools/gen-arch.mjs`). «Usa» indica los módulos de los que depende (número de referencias).\n\n';
mods.forEach(m => {
  const uses = Object.entries(edges).filter(([k]) => k.startsWith(m.id + '>')).map(([k, n]) => [k.split('>')[1], n]).sort((a, b) => b[1] - a[1]);
  md += `## ${m.id} · ${NAMES[m.id] || m.name}\n\nArchivo \`src/js/${m.file}\` · ${m.loc} líneas · ${m.decls.length} declaraciones. Usa: ${uses.map(([o, n]) => `${o} (${n})`).join(', ') || '—'}.\n\n| Nombre | Tipo | Línea | Descripción |\n|---|---|---|---|\n`;
  md += m.decls.map(d => `| \`${d.name}\` | ${d.kind} | ${d.line} | ${d.doc.replace(/\|/g, '/') || ''} |`).join('\n') + '\n\n';
});
fs.writeFileSync(path.join(out, 'inventario.md'), md);
console.log(mods.length, 'módulos', mods.reduce((a, m) => a + m.decls.length, 0), 'declaraciones', Object.keys(edges).length, 'dependencias');
