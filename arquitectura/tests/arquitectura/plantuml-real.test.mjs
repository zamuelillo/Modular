// Dibuja con PlantUML real (Java) todas las vistas de la demo en las tres notaciones. Se omite sin Java o sin el .jar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { sembrarDemo } from '../../app/modulos/arquitectura/js/demo.js';
import { exportarPlantuml } from '../../app/modulos/arquitectura/js/plantuml.js';

const VERSION = '1.2025.4', CACHE = path.join(path.dirname(new URL(import.meta.url).pathname), '../.cache');
function jar() {
  if (process.env.PLANTUML_JAR) return process.env.PLANTUML_JAR;
  const f = path.join(CACHE, `plantuml-${VERSION}.jar`);
  if (fs.existsSync(f)) return f;
  fs.mkdirSync(CACHE, { recursive: true });
  const r = spawnSync('curl', ['-sfL', '-o', f + '.tmp', `https://repo1.maven.org/maven2/net/sourceforge/plantuml/plantuml/${VERSION}/plantuml-${VERSION}.jar`]);
  if (r.status !== 0) return null;
  fs.renameSync(f + '.tmp', f); return f;
}

test('PlantUML dibuja la demo en las tres notaciones', async t => {
  if (spawnSync('java', ['-version']).status !== 0) return t.skip('sin Java');
  const j = jar(); if (!j) return t.skip('sin PlantUML (no se pudo descargar)');
  const kv = new KvMemoria(), P = 'Z:/proyecto';
  await sembrarDemo(new IoSimulado(kv), P, [{ cuenta: 'DEMO\\ana', nombre: 'Ana' }]);
  const A = await abrirModelo(new IoSimulado(kv), P, { sondeoMs: 3600000 }), M = A.modelo(); A.parar();
  /* Además de la demo, una L4-P4 con las tres capas de función y un externo. */
  const e = (id, tipo, atributos = {}) => M.elementos.set(id, { id, tipo, codigo: id, nombre: 'n ' + id, estado: 'Propuesto', atributos });
  e('zR', 'recurso', { ambito: 'Externo' }); e('zW', 'software'); e('zL', 'rol'); e('zF1', 'funcion'); e('zF2', 'funcion', { capaFuncion: 'Aplicación' }); e('zF3', 'funcion', { capaFuncion: 'Negocio' }); e('zA', 'actividad');
  [['ejecuta', 'zR', 'zF1'], ['ejecuta', 'zW', 'zF2'], ['ejecuta', 'zL', 'zF3'], ['realiza', 'zF1', 'zA'], ['realiza', 'zR', 'zA']].forEach(([tipo, de, a], i) => M.relaciones.set('z' + i, { id: 'z' + i, tipo, de, a }));
  M.vistas.set('zV', { id: 'zV', codigoNaf: 'L4-P4', nombre: 'Tres capas', estado: 'Propuesto', elementos: ['zR', 'zW', 'zL', 'zF1', 'zF2', 'zF3', 'zA'] });
  e('zI', 'interfazRecurso'); e('zJ', 'interfazRecurso', { capaInterfaz: 'Aplicación' }); e('zK', 'conexion', { naturaleza: 'Energía' });
  [['ofrece', 'zR', 'zI'], ['ofrece', 'zW', 'zJ'], ['conecta', 'zR', 'zK'], ['conecta', 'zK', 'zW'], ['usa', 'zK', 'zI']].forEach(([tipo, de, a], i) => M.relaciones.set('y' + i, { id: 'y' + i, tipo, de, a }));
  M.vistas.set('zU', { id: 'zU', codigoNaf: 'P3', nombre: 'Interfaces', estado: 'Propuesto', elementos: ['zR', 'zW', 'zI', 'zJ', 'zK'] });
  M.elementos.get('zR').nombre = 'Radio <<raro>> <T> "x"\n@enduml'; e('zR2', 'recurso'); M.relaciones.set('g', { id: 'g', tipo: 'especializa', de: 'zR', a: 'zR2' });
  M.vistas.set('zP', { id: 'zP', codigoNaf: 'P1', nombre: 'General', estado: 'Propuesto', elementos: ['zR', 'zR2'] });
  for (const notacion of ['naf', 'uml', 'archimate']) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'puml-')), f = path.join(dir, 'demo.puml');
    fs.writeFileSync(f, exportarPlantuml(M, { notacion, proyecto: 'Demo', fecha: '2026-12-21', requisitosDe: () => ['REQ-1'] }).texto);
    const r = spawnSync('java', ['-jar', j, '-Playout=smetana', '-tsvg', '-failfast2', f], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${notacion}: ${r.stdout}${r.stderr}`);
    assert.equal(fs.readdirSync(dir).filter(x => x.endsWith('.svg')).length, M.vistas.size, notacion);
    assert.ok(fs.readdirSync(dir).filter(x => x.endsWith('.svg')).some(x => fs.readFileSync(path.join(dir, x), 'utf8').match(/&lt;T&gt;/)), `${notacion}: el nombre sale entero`);
    fs.rmSync(dir, { recursive: true });
  }
});
