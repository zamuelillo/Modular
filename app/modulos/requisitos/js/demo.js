/* Datos de ejemplo para el modo demostración (navegador). */
import * as M from './modelo.js';
import { Sincronizador, LocalMemoria } from './sync.js';
import { IoSimulado } from '../../../motor/almacen/io.js';

/* Proyecto de ejemplo: los mismos requisitos que el ejemplo del perfil V&V (UAV-X1), redactados en EARS.
   Cada uno lleva como alias su identificador en V&V, para que el vínculo los reconozca. Las necesidades de usuario
   (N-01…N-03) quedan como nodos externos de los requisitos de sistema. */
const SISTEMAS_DEMO = [['UAV', 'UAV-X1 (sistema completo)', null], ['PROP', 'Propulsión', 'UAV'], ['PROP-MOT', 'Motores', 'PROP'], ['PROP-ESC', 'Variadores (ESC)', 'PROP'],
  ['GNC', 'Guiado, navegación y control', 'UAV'], ['GNC-IMU', 'IMU', 'GNC'], ['GNC-GNSS', 'Receptor GNSS', 'GNC'], ['GNC-AP', 'Autopiloto (SW)', 'GNC'],
  ['EPS', 'Potencia eléctrica', 'UAV'], ['EPS-BAT', 'Batería', 'EPS'], ['EPS-PDU', 'Distribución (PDU)', 'EPS'], ['COM', 'Comunicaciones', 'UAV'], ['COM-DL', 'Datalink C2', 'COM'],
  ['EST', 'Estructura', 'UAV'], ['EST-FUS', 'Fuselaje y ala', 'EST'], ['PL', 'Carga útil', 'UAV'], ['PL-EO', 'Cámara EO/IR', 'PL']];
// [alias, sistema, nivel, padre (alias), título, texto EARS, tipo, planes [método, MOC, fase, estrategia], extra]
const sw = o => ({ on: true, ...Object.fromEntries(Object.entries(o).map(([k, [asignado, actual, madurez]]) => [k, { on: true, asignado, actual, madurez }])) });
const REQ_DEMO = [
  ['S-01', 'UAV', 'L0', null, 'Autonomía de misión', 'The UAV shall achieve an endurance with a 2 kg payload of ≥ 45 min.', 'PRE', [['T', 6, 'Cualificación', 'Vuelo de resistencia con carga nominal']],
    { fuenteExterna: 'N-01', criterio: { nombre: 'Mission endurance' }, swap: sw({ size: ['12', '9.5', 'Calculado'], weight: ['12', '10.6', 'Calculado'], power: ['2400', '1950', 'Estimado'] }) }],
  ['', 'UAV', 'L0', null, 'Modos de operación', 'The UAV shall provide manual, assisted and autonomous flight modes.', 'EYM', [['D', 6, 'Aceptación', 'Demostración en vuelo de los tres modos']], { fuenteExterna: 'N-02' }],
  ['S-02', 'GNC', 'L0', null, 'Seguimiento de trayectoria', 'The UAV shall track the planned trajectory with an error (CEP95) of ≤ 2 m.', 'PRE', [['T', 4, 'Integración', 'HIL completo con trayectorias tipo']], { fuenteExterna: 'N-01', criterio: { nombre: 'Error CEP95' } }],
  ['S-03', 'GNC', 'L0', null, 'Retorno ante pérdida de enlace', 'When the C2 link is lost, the UAV shall initiate return-to-home within ≤ 3 s.', 'SEG', [['T', 6, 'Cualificación', 'Corte de C2 en vuelo'], ['A', 8, 'Desarrollo', 'Simulación SIL de la lógica de retorno']], { fuenteExterna: 'N-02' }],
  ['S-04', 'COM', 'L0', null, 'Alcance del enlace C2', 'While in line of sight, the C2 link shall provide a range of ≥ 10 km.', 'PRE', [['T', 6, 'Cualificación', 'Vuelo de alcance']], { fuenteExterna: 'N-02', criterio: { nombre: 'Range' } }],
  ['S-05', 'PL', 'L0', null, 'Latencia de vídeo', 'The video link shall provide an end-to-end latency of ≤ 250 ms.', 'PRE', [['T', 4, 'Integración', 'Medida en HIL con cámara y enlace']], { fuenteExterna: 'N-03', criterio: { nombre: 'Latency' } }],
  ['SS-01', 'PROP', 'L1', 'S-01', 'Empuje al despegue', 'When taking off, the propulsion system shall provide a thrust-to-weight ratio of ≥ 2.2.', 'PRE', [['T', 4, 'Integración', 'Banco de empuje del grupo propulsor']], { criterio: { nombre: 'Thrust-to-weight ratio', unidad: '—' } }],
  ['SS-02', 'EPS', 'L1', 'S-01', 'Energía útil de batería', 'The battery shall deliver a usable energy of ≥ 900 Wh.', 'PRE', [['T', 4, 'Desarrollo', 'Descarga con perfil de misión'], ['A', 2, 'Desarrollo', 'Balance energético']],
    { criterio: { nombre: 'Usable energy' }, swap: sw({ size: ['4.5', '3.9', 'Calculado'], weight: ['4.2', '3.7', 'Calculado'] }) }],
  ['SS-03', 'GNC', 'L1', 'S-02', 'Estabilidad del lazo de actitud', 'The attitude control loop shall have a phase margin of ≥ 45 °.', 'FUN', [['A', 2, 'Desarrollo', 'Análisis lineal con el modelo 6DOF'], ['T', 4, 'Integración', 'Respuesta en frecuencia en HIL']], { criterio: { nombre: 'Phase margin' } }],
  ['SS-04', 'COM', 'L1', 'S-03', 'Detección de pérdida de enlace', 'While in autonomous flight, when the C2 link is lost, the datalink shall detect the loss within ≤ 1 s.', 'FUN', [['T', 4, 'Integración', 'Inyección de pérdida de enlace en HIL']], { criterio: { nombre: 'Detection time' } }],
  ['SS-05', 'GNC', 'L1', null, 'Navegación sin GNSS', 'If GNSS is unavailable, then the navigation function shall limit position drift to ≤ 1 m/min.', 'FUN', [['T', 4, 'Integración', 'HIL con GNSS denegado']], { fuenteExterna: 'ADR-0004', criterio: { nombre: 'Position drift' } }],
  ['SS-06', 'PL', 'L1', 'S-05', 'Codificación de vídeo', 'The video encoder shall encode 1080p video at a frame rate of ≥ 30 fps.', 'PRE', [['T', 4, 'Desarrollo', 'Banco del codificador']], { criterio: { nombre: 'Frame rate' } }],
  ['C-01', 'PROP-MOT', 'L2', 'SS-01', 'Temperatura del motor', 'While in continuous operation, the motor shall keep the winding temperature at ≤ 120 °C.', 'AMB', [['T', 4, 'Desarrollo', 'Ensayo térmico en banco']], { criterio: { nombre: 'Winding temperature' } }],
  ['C-02', 'PROP-ESC', 'L2', 'SS-01', 'Respuesta del ESC', 'The ESC shall respond to a throttle command within ≤ 5 ms.', 'PRE', [['T', 4, 'Desarrollo', 'Respuesta dinámica en banco']], { criterio: { nombre: 'Response time' } }],
  ['C-03', 'GNC-IMU', 'L2', 'SS-03', 'Ruido del giróscopo', 'The gyroscope shall have a noise density of ≤ 0.01 °/s/√Hz.', 'PRE', [['T', 4, 'Desarrollo', 'Caracterización Allan']], { criterio: { nombre: 'Noise density' } }],
  ['C-04', 'GNC-AP', 'L2', 'SS-03', 'Ciclo del autopiloto', 'The autopilot shall run its 400 Hz control cycle without overruns.', 'DIS', [['T', 4, 'Desarrollo', 'Temporización en SIL']], {}],
  ['C-05', 'COM-DL', 'L2', 'SS-04', 'Potencia de radio', 'The radio shall provide an output power of ≥ 30 dBm.', 'INT', [['T', 4, 'Desarrollo', 'Cámara anecoica']], { criterio: { nombre: 'Output power' } }],
  ['C-06', 'EPS-BAT', 'L2', 'SS-02', 'Resistencia interna de celda', 'The battery cells shall each have an internal resistance of ≤ 3 mΩ.', 'CAL', [['T', 4, 'Desarrollo', 'Impedancia de celdas']], { criterio: { nombre: 'Internal resistance' } }],
  ['C-07', 'EST-FUS', 'L2', 'S-01', 'Masa del fuselaje', 'The fuselage structure shall have a mass of ≤ 3.2 kg.', 'DIS', [['I', 7, 'Aceptación', 'Pesaje del fuselaje']], { criterio: { nombre: 'Structural mass' }, swap: sw({ weight: ['3.2', '3.05', 'Medido'] }) }]
];
// Decisiones: [alias o título, hasta qué estado]
const ESTADOS_DEMO = { 'S-01': 'Aprobado', 'S-02': 'Aceptado', 'S-03': 'En revisión', 'S-04': 'Propuesto', 'SS-01': 'Aceptado', 'SS-02': 'Aceptado', 'SS-03': 'Aprobado', 'SS-04': 'Propuesto', 'SS-05': 'Propuesto', 'C-01': 'Aceptado', 'C-02': 'Aceptado', 'C-03': 'Propuesto', 'C-05': 'Propuesto', 'C-06': 'Aceptado', 'C-07': 'Aprobado' };

export async function sembrarDemo(io, carpeta, usuarios) {
  const [ana, luis, eva] = usuarios;
  const mk = u => { const s = new Sincronizador({ io: new IoSimulado(io.kv, { ident: u }), local: new LocalMemoria(), ident: u, carpeta }); s.programar = () => {}; return s; };
  const a = mk(ana); await a.iniciar();
  await a.crearAlmacen({ nombre: 'UAV-X1 · Prototipo de inspección', codigo: 'UAV-X1', nombreUsuario: ana.nombre || 'Ana' });
  await a.usuario(luis.cuenta, { nombre: luis.nombre || 'Luis', roles: ['autor', 'validador'], activo: true });
  await a.usuario(eva.cuenta, { nombre: eva.nombre || 'Eva', roles: ['autoridad'], activo: true });
  await a.usuario(ana.cuenta, { nombre: ana.nombre || 'Ana', roles: ['admin', 'autor', 'validador'], activo: true });
  const S = {}; for (const [c, n, p] of SISTEMAS_DEMO) { S[c] = M.sistemaNuevo({ codigo: c, nombre: n, padre: p ? S[p].uid : null }); await a.guardar('sistemas', S[c]); }
  await a.publicar();
  const R = {};
  for (const [alias, sis, nivel, padre, titulo, texto, tipo, planes, extra] of REQ_DEMO) {
    const r = M.requisitoNuevo(a.vista, { sistema: S[sis].uid, nivel, padre: padre ? R[padre].uid : null, cuenta: ana.cuenta, titulo, texto, tipo, alias, ...extra });
    R[alias || titulo] = r; await a.guardar('requisitos', r);
    for (const [metodo, moc, fase, estrategia] of planes) await a.guardar('planesVV', M.planNuevo({ requisito: r.uid, cuenta: ana.cuenta, metodo, moc, fase, estrategia }));
  }
  await a.publicar();
  // Flujo de decisiones: el autor propone, el validador revisa y acepta, la autoridad aprueba
  const l = mk(luis); await l.iniciar(); const e = mk(eva); await e.iniciar();
  const pasos = [['En progreso', 'Propuesto', 'autor', a], ['Propuesto', 'En revisión', 'validador', l], ['En revisión', 'Aceptado', 'validador', l], ['Aceptado', 'Aprobado', 'autoridad', e]];
  for (const [k, hasta] of Object.entries(ESTADOS_DEMO)) {
    for (const [de, aE, rol, s] of pasos) {
      await s.refrescar(); const r = s.vista.requisitos[R[k].uid]; if (r.estado !== de) break;
      await s.decidir(r, { de, a: aE, rol }, aE === 'Aprobado' ? 'Aprobado en el comité de configuración' : ''); await s.publicar();
      if (aE === hasta) break;
    }
  }
}

/* Carpeta de ejemplo con el formato de Vértice (para probar la migración en el navegador). */
export async function sembrarOrigenVertice(io, carpeta) {
  const env = (k, d) => JSON.stringify({ k, v: 1, por: 'DEMO\\marta', ts: '2026-10-01T10:00:00Z', d });
  const P = carpeta.replace(/\/+$/, '') + '/vertice/proyectos';
  await io.escribir(P + '/uav-x1.json', env('proyectos/uav-x1', { id: 'uav-x1', proyecto: { nombre: 'UAV-X1' }, niveles: [{ req: 'N' }, { req: 'S' }, { req: 'SS' }, { req: 'C' }],
    subsistemas: [{ id: 'UAV', nombre: 'UAV-X1 (sistema completo)', padre: null }, { id: 'PROP', nombre: 'Propulsión', padre: 'UAV' }, { id: 'GNC', nombre: 'Guiado, navegación y control', padre: 'UAV' }, { id: 'COM', nombre: 'Comunicaciones', padre: 'UAV' }, { id: 'EPS', nombre: 'Potencia eléctrica', padre: 'UAV' }] }));
  const reqs = [['N-01', 'N', 'Realizar misiones de inspección de 45 min', 'UAV', 'T', ''], ['N-02', 'N', 'Volver de forma autónoma si se pierde el enlace', 'UAV', 'D', ''],
    ['S-01', 'S', 'Autonomía ≥ 45 min con 2 kg de carga útil', 'UAV', 'T', 'N-01'], ['S-03', 'S', 'Iniciar el retorno en ≤ 3 s tras pérdida del enlace C2', 'GNC', 'T', 'N-02'],
    ['SS-01', 'SS', 'Relación empuje/peso al despegue ≥ 2,2', 'PROP', 'T', 'S-01'], ['SS-02', 'SS', 'Energía útil de batería ≥ 900 Wh', 'EPS', 'T', 'S-01'],
    ['SS-04', 'SS', 'Detección de pérdida de enlace en ≤ 1 s', 'COM', 'T', 'S-03'], ['SS-05', 'SS', 'Modelo dinámico del autopiloto validado', 'GNC', 'S', 'S-03'],
    ['SS-06', 'SS', 'Requisito antiguo retirado', 'GNC', 'A', 'S-03', 'retirado'], ['C-01', 'C', 'Temperatura de bobinado ≤ 110 °C', 'PROP', 'T', 'SS-01'], ['C-04', 'C', 'Ciclo del autopiloto sin overruns', 'NAV', 'A', 'SS-09']];
  for (const [id, nivel, texto, ss, metodo, padre, estado] of reqs) await io.escribir(`${P}/uav-x1/requisitos/${id}.json`, env('requisitos/' + id, { id, nivel, texto, ss, metodo, padre, crit: 'Alta', rev: 1, estado, hist: [{ rev: 1, fecha: '2026-09-01T08:00:00Z', autor: 'DEMO\\marta' }] }));
  const acts = [['U-01', 'U', 'Ensayo térmico del motor', 'Banco', ['C-01']], ['I-04', 'I', 'Inyección de pérdida de enlace', 'HIL', ['SS-04']], ['SYS-03', 'SYS', 'Retorno ante pérdida de enlace', 'SIL', ['S-03']], ['VAL-01', 'VAL', 'Vuelo de autonomía', 'Vuelo', ['S-01', 'N-01']]];
  for (const [id, nivel, nombre, entorno, verifica] of acts) await io.escribir(`${P}/uav-x1/ensayos/${id}.json`, env('ensayos/' + id, { id, nivel, nombre, entorno, verifica, tipo: 'ensayo', criterios: [] }));
}
