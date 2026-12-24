/* =====================================================================
   Vértice · Arquitectura — paquete de diseño (sin DOM): los ficheros de texto del .zip, uno o más por vista elegida los ICD
   y contratos que las tocan y los ADR que las gobiernan.
   ficherosPaquete(M, { vistas, notacion, proyecto, fecha, origen, requisitosDe, requisitos }) → { ficheros: [{ ruta, texto }], avisos }
   El PDF (documento.pdf) y el .zip los pone app.js.
   ===================================================================== */
import { VISTAS } from './catalogo.js';
import { nombreNotacion } from './ajustes.js';
import { porVista } from './archimate.js';
import { exportarPlantuml } from './plantuml.js';
import { vistaMarkdown, acuerdoMarkdown, adrMarkdown, presupuestoMarkdown, nombreFichero } from './exportar.js';
import { acuerdosDeVistas, resumen } from './acuerdos.js';
import { fotoPresupuestos, textoLimite, cifra } from './presupuestos.js';
import { adrsDeVistas, listaAdr, listaAsr, codReq, estadoEscrito } from './decisiones.js';

const sinTildes = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '');
const celda = s => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/\\/g, '\\\\').replace(/\|/g, '\\|');

const seguro = (s, defecto) => nombreFichero(sinTildes(s).slice(0, 60), defecto).replace(/\.{2,}/g, '.');
/* Nombre sin repetir (Windows no distingue mayúsculas): los siguientes llevan _2, _3… */
function unico(base, usadas) {
  let c = base, n = 1; while (usadas.has(c.toLowerCase())) c = `${base}_${++n}`;
  usadas.add(c.toLowerCase());
  return c;
}

export function ficherosPaquete(M, { vistas, notacion = 'naf', proyecto = '', fecha = '', origen = '', requisitosDe = () => [], requisitos = null }) {
  const usadas = new Set(), avisos = new Set(), ficheros = [], filas = [];
  for (const v of vistas.map(id => M.vistas.get(id)).filter(Boolean).sort(porVista)) {
    const c = unico(`${nombreFichero(v.codigoNaf, 'X')}-${seguro(v.nombre, 'vista')}`, usadas), ruta = ext => `${c}/${c}.${ext}`;
    const puml = exportarPlantuml(M, { vistas: [v.id], notacion, proyecto, fecha, requisitosDe: id => requisitosDe(id).filter(Boolean).map(r => String(r).replace(/^req:/, '')) });
    puml.avisos.forEach(a => avisos.add(a));
    ficheros.push({ ruta: ruta('puml'), texto: puml.texto }, { ruta: ruta('md'), texto: vistaMarkdown(M, v.id, { requisitosDe }) });
    filas.push(`| ${celda(v.codigoNaf)} · ${celda(VISTAS[v.codigoNaf]?.nombre)} | ${celda(v.nombre)} | ${celda(v.estado)} | [Ficha](${ruta('md')}) | [PlantUML](${ruta('puml')}) |`);
  }
  const acuerdos = acuerdosDeVistas(M, vistas).map(id => {
    const { ac, icd, fila, componentes } = resumen(M, id, requisitosDe), dir = icd ? 'icd' : 'contratos', ruta = unico(`${dir}/${seguro(ac.referencia, dir)}`, usadas) + '.md';
    ficheros.push({ ruta, texto: acuerdoMarkdown(M, id, { requisitosDe }) });
    return `| ${celda(ac.referencia)} | ${celda(componentes.map(e => `${e.codigo || e.id} ${e.nombre}`).join(' / '))} | ${celda(fila.estado)} | [Ficha](${ruta}) |`;
  });
  const conAdr = new Set(adrsDeVistas(M, vistas)), adrs = listaAdr(M, requisitos).filter(f => conAdr.has(f.id)).map(f => {
    const ruta = `adr/${f.id}.md`; ficheros.push({ ruta, texto: adrMarkdown(M, f.id, { requisitos }) });
    return `| ${celda(f.id)} | ${celda(f.adr.titulo)} | ${celda(estadoEscrito(f, requisitos))} | [Ficha](${ruta}) |`;
  });
  const asrs = listaAsr(M, requisitos).filter(f => f.estado !== 'No es ASR').map(f => `| ${celda(codReq(f.ref))} | ${celda(f.requisito?.titulo) || '—'} | ${celda(f.asr.driver)} | ${celda(estadoEscrito(f, requisitos))} | ${f.adrs.join(', ') || '—'} |`);
  const presupuestos = fotoPresupuestos(M, vistas, requisitos).map(f => {
    const ruta = `presupuestos/${f.id}.md`; ficheros.push({ ruta, texto: presupuestoMarkdown(f) });
    return `| ${[f.id, f.nombre, f.requisito, textoLimite(f.limite), f.total === null ? '—' : cifra(f.total), f.margen === null ? '—' : cifra(f.margen), f.estado].map(celda).join(' | ')} | [Ficha](${ruta}) |`;
  });
  const leeme = [`# Paquete de diseño — ${celda(proyecto) || 'proyecto'}`, '',
    `- **Fecha:** ${celda(fecha)}`, `- **Origen:** ${celda(origen)}`, `- **Notación de los PlantUML:** ${nombreNotacion(notacion)}`,
    '- **Documento con todas las vistas:** [documento.pdf](documento.pdf)', '',
    '| Vista | Nombre | Estado | Ficha | Diagrama |', '|---|---|---|---|---|', ...filas, '',
    ...(acuerdos.length ? ['| ICD o contrato | Componentes | Estado | Ficha |', '|---|---|---|---|', ...acuerdos, ''] : []),
    ...(asrs.length ? ['| ASR | Título | Driver | Estado | ADR |', '|---|---|---|---|---|', ...asrs, ''] : []),
    ...(adrs.length ? ['| ADR | Título | Estado | Ficha |', '|---|---|---|---|', ...adrs, ''] : []),
    ...(presupuestos.length ? ['| Presupuesto | Nombre | ASR | Límite | Previsto | Margen | Estado | Ficha |', '|---|---|---|---|---|---|---|---|', ...presupuestos, ''] : [])].join('\n');
  return { ficheros: [{ ruta: 'LEEME.md', texto: leeme }, ...ficheros], avisos: [...avisos] };
}
