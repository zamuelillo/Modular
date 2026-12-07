/* Roadmap del proyecto de presentación: el escenario de SinerMap con la familia de ATALAYA-200, sus nodos tecnológicos,
   las capacidades de la historia, la decisión que lanza el proyecto (y la de la batería, que explica la autonomía), la
   infraestructura de vuelo con su ventana y los hitos: demostrador tras la TRR, calificación de sistema e IOC.
   Tiene que pasar el validador de SinerMap: con un escenario inválido la página carga su demostración. */
import * as PR from '../../../app/motor/proyecto.js';
import { guardar } from '../../../app/modulos/roadmap/js/publico.js';
import { irA, dia } from '../reloj.mjs';

/* Métrica de cada capacidad: [corto, unidad, base (lo que da hoy el diseño), objetivo, umbral, peso]. La nocturna, aún sin
   requisitos, se queda degradada con la cámara actual. */
const METRICA = {
  'CAP-AUT': ['Autonomía', 'min', 92, 90, 85, 3],
  'CAP-DET': ['Detección', 'km', 5, 5, 4, 3],
  'CAP-BVLOS': ['Alcance C2', 'km', 30, 30, 20, 2],
  'CAP-NOC': ['Nocturna', 'km', 2.2, 3, 2, 1] };
const sumarMeses = (f, n) => { const x = new Date(f + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); };

export function escenario(H) {
  const d = n => dia(H.fechaRef, n), F = H.roadmap.familia.id, R = H.roadmap;
  const nodos = [
    { id: 'N-BAT', codigo: 'ATA-BAT', nombre: 'Pack de batería de alta densidad', dominio: 'Energía', descripcion: 'Celdas Li-ion de alta densidad con BMS propio', trl: 6, riesgo: 35, cotsProveedor: '' },
    { id: 'N-AP', codigo: 'ATA-AP', nombre: 'Autopiloto con gestión de misión', dominio: 'Aviónica', descripcion: 'Autopiloto propio con modos de vigilancia y retorno', trl: 7, riesgo: 25, cotsProveedor: 'Autopiloto comercial certificable' },
    { id: 'N-IR', codigo: 'ATA-IR', nombre: 'Cámara térmica de detección de focos', dominio: 'Sensores', descripcion: 'Bolómetro LWIR con detección embarcada', trl: 7, riesgo: 20, cotsProveedor: '' },
    { id: 'N-C2', codigo: 'ATA-C2', nombre: 'Enlace C2 de largo alcance', dominio: 'Comunicaciones', descripcion: 'Radio C2 redundante para operación BVLOS', trl: 6, riesgo: 30, cotsProveedor: '' }];
  const infra = { id: 'INF-VUE', nombre: 'Centro de Ensayos en Vuelo del Noroeste', ubicacion: 'Lugo', fechaDisponible: d(-45), duracionMeses: 6, retrasoMeses: 0, iocFamilias: [F] };
  return {
    meta: { nombre: `${H.proyecto.codigo} · Hoja de ruta`, fechaSituacion: H.fechaRef, factorIntegracion: 0.12, umbralRiesgo: 45, margenRiesgo: 1, mesesPorTRL: 18 },
    familias: [{ id: F, alias: H.proyecto.codigo, nombre: R.familia.nombre, clase: 'UAS clase I', iocBase: d(190), trlRequerido: 6 }],
    nodos,
    dependencias: [['N-BAT', 'crítica'], ['N-AP', 'alta'], ['N-IR', 'crítica'], ['N-C2', 'alta']].map(([nodo, criticidad]) => ({ familia: F, nodo, criticidad })),
    infraestructuras: [infra],
    decisiones: [
      { id: R.decision.id, familia: F, nombre: R.decision.nombre, pnr: R.decision.fecha, seleccion: 'PROPIO', descripcion: 'Desarrollo propio frente a adaptar una plataforma comercial' },
      { id: 'DEC-BAT', familia: F, nombre: 'Tecnología de la batería', pnr: H.cambio.fecha, seleccion: 'LI-ION-HD', descripcion: 'Tras el vuelo fallido de autonomía (NC-01) se sube la energía útil a 1,6 kWh' }],
    rutas: [
      { decisionId: R.decision.id, rutaId: 'PROPIO', nombre: 'Desarrollo propio', referencia: true, plazo: '', requiereInfra: [], requiereRutas: [], usaNodos: ['N-BAT', 'N-AP', 'N-IR', 'N-C2'], cotsNodos: [], iocMeses: 0, descripcion: 'Plataforma y aviónica propias' },
      { decisionId: R.decision.id, rutaId: 'COMERCIAL', nombre: 'Plataforma comercial adaptada', referencia: false, plazo: '', requiereInfra: [], requiereRutas: [], usaNodos: ['N-IR'], cotsNodos: ['N-AP'], iocMeses: -4, descripcion: 'Antes en servicio, con menos autonomía y sin soberanía del autopiloto' },
      { decisionId: 'DEC-BAT', rutaId: 'LI-ION-HD', nombre: 'Li-ion de alta densidad (1,6 kWh)', referencia: true, plazo: '', requiereInfra: [], requiereRutas: [], usaNodos: ['N-BAT'], cotsNodos: [], iocMeses: 0, descripcion: 'Celdas de alta densidad: cumple los 90 minutos' },
      { decisionId: 'DEC-BAT', rutaId: 'LI-PO', nombre: 'Li-Po convencional (1,4 kWh)', referencia: false, plazo: '', requiereInfra: [], requiereRutas: [], usaNodos: [], cotsNodos: [], iocMeses: 0, descripcion: 'La del diseño inicial: se queda en unos 82 minutos' }],
    capacidades: R.capacidades.map(c => { const [corto, unidad, base, objetivo, umbral, peso] = METRICA[c.id]; return { id: c.id, familia: F, nombre: c.nombre, corto, unidad, base, objetivo, umbral, mayorEsMejor: true, peso }; }),
    efectos: [
      { decisionId: R.decision.id, rutaId: 'COMERCIAL', capacidadId: 'CAP-AUT', pct: -15 },
      { decisionId: R.decision.id, rutaId: 'COMERCIAL', capacidadId: 'CAP-DET', pct: -10 },
      { decisionId: 'DEC-BAT', rutaId: 'LI-PO', capacidadId: 'CAP-AUT', pct: -9 }],
    incrementos: [
      { id: 'INC-DEM', familia: F, nombre: 'Demostrador de vigilancia (tras la TRR)', tipo: 'demostrador', fecha: d(45), capacidades: ['CAP-AUT', 'CAP-DET'], nodos: ['N-BAT', 'N-AP', 'N-IR'], nodo: '', requiere: [], ensayos: ['ENS-AUT'], descripcion: 'Vuelo de 90 minutos con detección de focos' },
      { id: 'INC-CAL', familia: F, nombre: 'Calificación del sistema', tipo: 'calificacion-sistema', fecha: d(150), capacidades: [], nodos: ['N-C2'], nodo: '', requiere: ['INC-DEM'], ensayos: ['ENS-BVLOS'], descripcion: 'Evidencias de STANAG 4703 y SORA cerradas' },
      { id: 'INC-IOC', familia: F, nombre: 'Capacidad operativa inicial', tipo: 'IOC', fecha: d(190), capacidades: ['CAP-BVLOS'], nodos: [], nodo: '', requiere: ['INC-CAL'], ensayos: [], descripcion: 'Primeras unidades en servicio con operación BVLOS' }],
    ensayos: [
      { id: 'ENS-AUT', nombre: 'Vuelo de autonomía', infra: 'INF-VUE', nodo: 'N-BAT', duracionSemanas: 2, tipo: 'sistema' },
      { id: 'ENS-BVLOS', nombre: 'Operación BVLOS en espacio segregado', infra: 'INF-VUE', nodo: 'N-C2', duracionSemanas: 3, tipo: 'calificacion' }],
    ventanas: [{ infra: infra.id, id: 'V1', inicioPlan: infra.fechaDisponible, finPlan: sumarMeses(infra.fechaDisponible, infra.duracionMeses), inicio: infra.fechaDisponible, fin: sumarMeses(infra.fechaDisponible, infra.duracionMeses), estado: 'confirmada', paralelos: 1 }] };
}

export async function construir(io, P, H) {
  const ana = PR.DEMO_USUARIOS[0];
  irA(dia(H.fechaRef, -160));
  await guardar(io, P, ana, d => { d.escenario = escenario(H); d.registro = []; d.por = ana.nombre; });
  return { road: { capacidades: Object.fromEntries(H.roadmap.capacidades.map(c => [c.id, 'road:' + c.id])) } };
}
