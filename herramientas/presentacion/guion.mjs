/* Guion de la presentación en vídeo para Dirección: un paso por vídeo, en el orden del ciclo (spec, tabla del punto 3).
   Cada paso: id (nombre del vídeo), titulo (el módulo), mensaje (la frase de la diapositiva), datos(H) (dos o tres cifras
   del proyecto, sacadas de la historia) y pasos(page) (lo que se ve en la app, con pausas de lectura: de 30 a 60 s).
   page es la de tests/e2e/entorno.mjs (page.ir) con ATALAYA-200 ya cargado. */
import { presupuesto } from './construir/planificacion.mjs';

const eur = n => Math.round(n).toLocaleString('es-ES') + ' €';
const fecha = f => f.split('-').reverse().join('/');
const LEER = 3500;

/* Recorre hacia abajo y vuelve arriba, despacio: la página o, con sel, el panel con desplazamiento que lo contiene. */
async function recorrer(page, sel = null, veces = 3, ms = 1800) {
  const mover = (k, arriba) => page.evaluate(([s, k, arriba]) => {
    let el = s && document.querySelector(s);
    while (el && !(/auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight)) el = el.parentElement;
    el = el || document.scrollingElement;
    if (arriba) el.scrollTo({ top: 0, behavior: 'smooth' }); else el.scrollBy({ top: k, behavior: 'smooth' });
  }, [sel, k, arriba]);
  for (let i = 0; i < veces; i++) { await mover(320, false); await page.waitForTimeout(ms); }
  await mover(0, true); await page.waitForTimeout(1200);
}
/* Pulsa si existe (un cambio de interfaz no rompe el vídeo: solo se queda en la vista anterior). */
async function pulsar(page, sel, ms = LEER) { const l = page.locator(sel).first(); if (await l.count()) { await l.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => { }); await l.click({ timeout: 4000 }).catch(() => { }); } await page.waitForTimeout(ms); }
/* Lleva a la vista, despacio, el primer elemento que coincide (si no está, sigue). */
async function ver(page, sel, ms = LEER) { await page.locator(sel).first().evaluate(e => e.scrollIntoView({ behavior: 'smooth', block: 'start' }), null, { timeout: 3000 }).catch(() => { }); await page.waitForTimeout(ms); }

export const GUION = [
  { id: '1-roadmap', titulo: 'Roadmap', mensaje: 'La estrategia fija qué capacidad necesitamos y cuándo',
    datos: H => [`Familia «${H.roadmap.familia.nombre}» con ${H.roadmap.capacidades.length} capacidades`, `Decisión «${H.roadmap.decision.nombre}»`, `Revisiones: ${H.roadmap.hitos.map(h => `${h.nombre} ${fecha(h.fecha)}`).join(' · ')}`],
    async pasos(page) {
      await page.ir('modulos/roadmap/index.html?ir=road:CAP-AUT', 6000); await recorrer(page);
      await page.ir('modulos/roadmap/index.html?ir=road:DEC-BAT', 6000); await recorrer(page, null, 2);
      await page.ir('modulos/roadmap/index.html?ir=road:INC-DEM', 6000); await recorrer(page, null, 2);
      await pulsar(page, '#tabs [data-v="roadmap"]', 7000);   // la línea de tiempo, con las revisiones de Planificación
    } },
  { id: '2-requisitos', titulo: 'Requisitos', mensaje: 'Cada capacidad se convierte en requisitos verificables, con línea base y control de cambios',
    datos: H => [`${H.requisitos.length} requisitos L0, L1 y L2, con su método de verificación`, `Línea base ${H.lineaBaseRequisitos.nombre} aprobada el ${fecha(H.lineaBaseRequisitos.fecha)}`, `Cambio en ${H.cambio.requisito} tras el vuelo fallido: sus trazas quedan por revisar`],
    async pasos(page) {
      await page.ir('modulos/requisitos/index.html?ir=req:ATA-L0-001', 6000); await recorrer(page, '#arbol', 2, 1500);
      await page.ir('modulos/requisitos/index.html?ir=req:ENE-L1-001', 6000); await recorrer(page, '#det', 5, 2000);
      await pulsar(page, '[data-tab="baselines"]', 5000); await recorrer(page, null, 2);
    } },
  { id: '3-planificacion', titulo: 'Planificación', mensaje: 'El producto y el trabajo se planifican sobre los mismos requisitos',
    datos: H => [`PBS de ${H.pbs.length} nodos, cada uno con sus requisitos`, `EDT de ${H.edt.length} actividades con fechas, avance y responsable`, `Dos subcontratos con su pedido: ensayos en vuelo y ambientales`],
    async pasos(page) {
      await page.ir('modulos/planificacion/index.html?ir=plan:ATA-ENE', 7000); await recorrer(page, null, 2);
      await pulsar(page, '[onclick="openPlan()"]', 4000);
      await page.selectOption('#plan-lb', 'lb-cdr').catch(() => { }); await page.waitForTimeout(5000); await recorrer(page, null, 2);
      await pulsar(page, '[onclick="openSub()"]', 6000);
    } },
  { id: '4-presupuesto', titulo: 'Costes · presupuesto', mensaje: 'Cada paquete de trabajo tiene su presupuesto, congelado en el CDR',
    datos: H => [`Presupuesto (BAC): ${eur(H.edt.reduce((s, t) => s + presupuesto(H, t), 0))}`, `${H.costes.tarifas.length} tasas y una partida por actividad de la EDT`, `Línea base de coste ${H.costes.lineaBase.nombre}, fijada el ${fecha(H.costes.lineaBase.fecha)}`],
    async pasos(page) {
      await page.ir('modulos/costes/index.html', 6000);
      await pulsar(page, '[data-vista="presupuesto"]', 5000); await recorrer(page, null, 3);
      await pulsar(page, '[data-vista="tarifas"]', 4000);
    } },
  { id: '5-vv', titulo: 'V&V', mensaje: 'Cada requisito se verifica, y un ensayo fallido abre su no conformidad',
    datos: H => [`${H.vv.length} actividades de verificación: SIL, HIL, vuelo, análisis e inspección`, `${H.vv.reduce((s, a) => s + a.ejecuciones.length, 0)} ejecuciones con resultado`, 'Vuelo de autonomía: 82 min (falla) → NC-001 → 93 min tras el cambio'],
    async pasos(page) {
      await page.ir('modulos/vv/index.html', 6000);
      await page.ir('modulos/vv/index.html?ir=vv:SYS-01', 5000);
      await page.selectOption('#exsel', { index: 1 }, { timeout: 3000 }).catch(() => { }); await page.waitForTimeout(3000);   // la ejecución del vuelo fallido
      await ver(page, '.drawer summary:has-text("Ejecución y medidas")', 5000);
      await ver(page, '.drawer h3:has-text("No conformidades")', 5000);
      await pulsar(page, 'button[data-accion="closeDrawer()"]', 1000);
      await pulsar(page, `[data-accion="goGroup('cal')"]`, 1500);
      await pulsar(page, `[data-accion="go('nc')"]`, 5000); await recorrer(page, null, 2);
    } },
  { id: '6-calificacion', titulo: 'Calificación', mensaje: 'La normativa se demuestra con los ensayos que ya hacemos',
    datos: H => [`${H.calificacion.requisitos.length} requisitos normativos aplicables (no 179)`, 'Cada uno con la actividad de V&V que aporta la evidencia', `${H.calificacion.elementos.length} elementos colgados de la PBS`],
    async pasos(page) {
      await page.ir('modulos/calificacion/index.html', 6000);
      await pulsar(page, '[data-view="producto"]', 5000); await recorrer(page, null, 3);
      await pulsar(page, '[data-view="matriz"]', 5000); await recorrer(page, null, 3);
      await pulsar(page, '[data-view="baselines"]', 4000);
    } },
  { id: '7-seguimiento', titulo: 'Costes · seguimiento', mensaje: 'Coste real frente a la línea base: la desviación se ve y se explica',
    datos: H => [`Costes reales de ${new Set(H.costes.reales.map(r => r.fecha.slice(0, 7))).size} meses: horas y facturas`, `Subcontratos comprometidos: ${eur(H.costes.subcontratos.reduce((s, x) => s + x.importe, 0))}`, 'La repetición del vuelo (18.400 €) explica la desviación'],
    async pasos(page) {
      await page.ir('modulos/costes/index.html', 6000); await recorrer(page, null, 3);
      await pulsar(page, '[data-vista="subcontratos"]', 5000); await recorrer(page, null, 2);
      await pulsar(page, '[data-vista="reales"]', 5000);
    } },
  { id: '8-conexiones', titulo: 'Conexiones', mensaje: 'El impacto de un cambio, en todos los módulos y en segundos',
    datos: H => [`El cambio de ${H.cambio.requisito} llega a V&V, Calificación, PBS, Costes y Roadmap`, 'Las trazas afectadas quedan marcadas «por revisar»', '«Sin conectar»: solo la capacidad futura que aún no tiene requisitos'],
    async pasos(page) {
      await page.ir('conexiones.html?ref=' + encodeURIComponent('req:ENE-L1-001'), 6000); await recorrer(page, null, 3);
      await page.ir('conexiones.html?ref=' + encodeURIComponent('plan:ATA-ENE'), 6000); await recorrer(page, null, 2);
      await page.ir('conexiones.html?ver=sueltos', 6000);
    } },
];

/* El proyecto se ve bien solo el día en que se generó (Costes calcula con el hoy real). */
export function comprobarFecha(paq, hoy) {
  let f = null; try { f = JSON.parse(paq.ficheros.find(x => x.ruta === 'proyecto.json').texto).presentacion?.fechaRef || null; } catch { }
  return f === hoy ? { ok: true, texto: `Proyecto generado para hoy (${hoy})` }
    : { ok: false, texto: `El proyecto se generó para ${f || 'una fecha desconocida'}; regenéralo hoy con node herramientas/proyecto-presentacion-asentar.mjs` };
}
