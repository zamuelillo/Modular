/* Proyecto de presentación ATALAYA-200, fase 1 (en bruto): construye en memoria el proyecto de la historia
   (herramientas/presentacion/historia.mjs) módulo a módulo, con un reloj falso, y lo exporta como paquete .vertice.
   La fase 2 (proyecto-presentacion-asentar.mjs) lo abre en la app para que cada módulo publique sus resúmenes.
   Uso: node herramientas/proyecto-presentacion.mjs [--fecha AAAA-MM-DD] --salida <fichero> */
import { writeFileSync } from 'node:fs';
import * as PR from '../app/motor/proyecto.js';
import { IoSimulado, KvMemoria } from '../app/motor/almacen/io.js';
import { historia, CODIGO } from './presentacion/historia.mjs';
import { fijarReloj } from './presentacion/reloj.mjs';
import * as motor from './presentacion/construir/motor.mjs';
import * as requisitos from './presentacion/construir/requisitos.mjs';
import * as planificacion from './presentacion/construir/planificacion.mjs';
import * as vv from './presentacion/construir/vv.mjs';
import * as calificacion from './presentacion/construir/calificacion.mjs';
import * as roadmap from './presentacion/construir/roadmap.mjs';
import * as costes from './presentacion/construir/costes.mjs';
import * as trazas from './presentacion/construir/trazas.mjs';

export const CARPETA = 'demo/' + CODIGO;
const PASOS = [motor, requisitos, planificacion, vv, calificacion, roadmap, costes, trazas];
const hoy = () => new Date().toISOString().slice(0, 10);

export async function generarBruto({ fechaRef = hoy() } = {}) {
  globalThis.location = globalThis.location || { search: '' };
  const H = historia(fechaRef), io = new IoSimulado(new KvMemoria()), ctx = {}, restaurar = fijarReloj(fechaRef);
  try {
    for (const p of PASOS) Object.assign(ctx, await p.construir(io, CARPETA, H, ctx) || {});
    return await PR.exportarPaquete(io, CARPETA, PR.DEMO_USUARIOS[0]);
  } finally { restaurar(); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const salida = arg('--salida'); if (!salida) { console.error('Uso: node herramientas/proyecto-presentacion.mjs [--fecha AAAA-MM-DD] --salida <fichero>'); process.exit(2); }
  const paq = await generarBruto({ fechaRef: arg('--fecha') || hoy() });
  writeFileSync(salida, JSON.stringify(paq));
  console.log(`${salida}: ${paq.ficheros.length} ficheros`);
}
