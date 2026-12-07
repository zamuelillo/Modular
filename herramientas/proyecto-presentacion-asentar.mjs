/* Proyecto de presentación ATALAYA-200, fase 2 (asentado): abre el paquete en bruto en la app real para que cada módulo
   publique sus resúmenes (ids, avances, líneas base, espejos), lo exporta y comprueba que una segunda pasada ya no
   cambia nada salvo marcas de tiempo. Escribe app/demo/ATALAYA-200.vertice.
   Uso: node herramientas/proyecto-presentacion-asentar.mjs [--fecha AAAA-MM-DD] [--salida <fichero>]
   Sale con código distinto de 0 si hubo errores de consola o si la segunda pasada cambia algún fichero. */
import fs from 'node:fs';
import path from 'node:path';
import { arrancar, pagina, erroresReales, APP } from '../tests/e2e/entorno.mjs';
import { generarBruto, CARPETA } from './proyecto-presentacion.mjs';

/* Claves que cambian en cada apertura sin cambiar el contenido. */
export const MARCAS = new Set(['actualizado', 'generado', 'ts', 'creado']);
const limpiar = v => Array.isArray(v) ? v.map(limpiar) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !MARCAS.has(k)).map(([k, x]) => [k, limpiar(x)])) : v;
const contenido = t => { try { return JSON.stringify(limpiar(JSON.parse(t))); } catch { return t; } };
/* Rutas cuyo contenido (sin marcas) difiere entre dos paquetes, más las que solo están en uno. */
export function diferencias(a, b) {
  const A = new Map(a.ficheros.map(f => [f.ruta, f.texto])), B = new Map(b.ficheros.map(f => [f.ruta, f.texto])), out = [];
  for (const [r, t] of A) if (!B.has(r)) out.push('solo en la primera: ' + r); else if (contenido(t) !== contenido(B.get(r))) out.push('cambia: ' + r);
  for (const r of B.keys()) if (!A.has(r)) out.push('solo en la segunda: ' + r);
  return out;
}

const RUTAS = ['modulos/costes/index.html', 'modulos/roadmap/index.html', 'conexiones.html'];
/* Importa el paquete en la carpeta del proyecto, lo activa, abre todos los módulos y exporta el resultado. */
async function pasada(E, paq) {
  const page = await pagina(E);
  try {
    await page.ir('inicio.html', 1500);
    await page.evaluate(async ({ paq, P }) => {
      const PR = await import('/motor/proyecto.js'), ident = PR.identidadDemo(), io = await PR.abrirIo(ident);
      await PR.importarPaquete(io, P, ident, paq, { reemplazar: true });
      await PR.fijarProyecto(io, P, { codigo: 'ATALAYA-200' });
    }, { paq, P: CARPETA });
    for (const t of [1, 2, 3, 4]) await page.modulo(t, 6000);
    for (const r of RUTAS) await page.ir(r, 5000);
    await page.modulo(1, 6000);   // Requisitos recoge lo que V&V ha publicado (verificado, estado de los planes)
    const salida = await page.evaluate(async P => { const PR = await import('/motor/proyecto.js'), ident = PR.identidadDemo(), io = await PR.abrirIo(ident); return PR.exportarPaquete(io, P, ident); }, CARPETA);
    return { paq: salida, errores: erroresReales(page) };
  } finally { await page.cerrar(); }
}

export async function asentar({ fechaRef } = {}) {
  const bruto = await generarBruto({ fechaRef }), E = await arrancar();
  try {
    const p1 = await pasada(E, bruto), p2 = await pasada(E, p1.paq);
    if (process.env.ASENTAR_DEPURA) fs.writeFileSync(process.env.ASENTAR_DEPURA, JSON.stringify(p2.paq));
    return { paq: p1.paq, errores: [...p1.errores, ...p2.errores], cambios: diferencias(p1.paq, p2.paq) };
  } finally { await E.cerrar(); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const salida = arg('--salida') || path.join(APP, 'demo', 'ATALAYA-200.vertice');
  const r = await asentar({ fechaRef: arg('--fecha') || undefined });
  for (const e of r.errores) console.error('Error en la app: ' + e);
  for (const c of r.cambios) console.error('La segunda pasada cambia el paquete: ' + c);
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(salida, JSON.stringify(r.paq));
  console.log(`${salida}: ${r.paq.ficheros.length} ficheros`);
  process.exit(r.errores.length || r.cambios.length ? 1 : 0);
}
