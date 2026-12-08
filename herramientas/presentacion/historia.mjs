/* =====================================================================
   Historia del proyecto de presentación ATALAYA-200 · Dron de vigilancia forestal.
   Una sola fuente para todos los módulos: los constructores (construir/*.mjs) la convierten en los documentos de cada
   uno. Fechas relativas a la fecha de referencia (el «hoy» del proyecto). Sin ids aleatorios.
   Hilo conductor: la autonomía. El primer vuelo de autonomía (SYS-01) se queda en 82 min, se sube la energía útil de
   batería (ENE-L1-001, el requisito estrella), sus trazas quedan «por revisar», se repite el vuelo (93 min) y la
   repetición subcontratada se ve como desviación en Costes.
   Diseño: docs/superpowers/specs/2026-12-07-proyecto-presentacion-design.md
   ===================================================================== */
import { dia } from './reloj.mjs';

export const CODIGO = 'ATALAYA-200';
export const NOMBRE = 'ATALAYA-200 · Dron de vigilancia forestal';
export const ESTRELLA = 'ENE-L1-001';

// Sistemas de Requisitos: [código, nombre, padre]
const SISTEMAS = [['ATA', 'ATALAYA-200 (sistema completo)', null],
  ['ENE', 'Energía', 'ATA'], ['ENE-BAT', 'Pack de baterías', 'ENE'], ['ENE-PDU', 'Distribución de potencia', 'ENE'],
  ['PRO', 'Propulsión', 'ATA'], ['PRO-MOT', 'Motores', 'PRO'], ['PRO-ESC', 'Variadores (ESC)', 'PRO'],
  ['NAV', 'Guiado y navegación', 'ATA'], ['NAV-AP', 'Autopiloto (SW)', 'NAV'], ['NAV-GNSS', 'GNSS / INS', 'NAV'],
  ['SEN', 'Sensores de vigilancia', 'ATA'], ['SEN-IR', 'Cámara térmica', 'SEN'], ['SEN-EO', 'Cámara visible', 'SEN'],
  ['ENL', 'Enlaces', 'ATA'], ['ENL-C2', 'Enlace de mando y control', 'ENL'], ['ENL-VID', 'Enlace de vídeo', 'ENL'],
  ['EST', 'Estructura', 'ATA'], ['EST-ALA', 'Ala y fuselaje', 'EST']];

// Requisitos: [id, padre, título, texto EARS, método, criterio [nombre, unidad, dir, obj, acc, lim]]
const REQ = [
  ['ATA-L0-001', null, 'Autonomía de misión', 'The UAV shall achieve an endurance with the surveillance payload of ≥ 90 min.', 'T', ['Autonomía', 'min', '>=', 90, 85, 80]],
  ['ATA-L0-002', null, 'Detección de focos', 'The UAV shall detect a fire hotspot of 0.5 m² at a distance of ≥ 1 km.', 'D', ['Distancia de detección', 'km', '>=', 1, 0.9, 0.8]],
  ['ATA-L0-003', null, 'Radio de operación', 'The UAV shall operate at a distance from the ground station of ≥ 15 km.', 'T', ['Radio', 'km', '>=', 15, 14, 12]],
  ['ATA-L0-004', null, 'Operación con viento', 'While the wind speed is up to 12 m/s, the UAV shall keep its planned route.', 'T', ['Viento admisible', 'm/s', '>=', 12, 11, 10]],
  ['ATA-L0-005', null, 'Masa máxima al despegue', 'The UAV shall have a maximum take-off mass of ≤ 25 kg.', 'I', ['MTOW', 'kg', '<=', 25, 25, 26]],
  ['ATA-L0-006', null, 'Retorno ante pérdida de enlace', 'When the C2 link is lost, the UAV shall return to the launch point automatically.', 'D', null],
  ['ENE-L1-001', 'ATA-L0-001', 'Energía útil de batería', 'The battery pack shall deliver a usable energy of ≥ 1.5 kWh.', 'T', ['Energía útil', 'Wh', '>=', 1500, 1450, 1400]],
  ['ENE-L1-002', 'ATA-L0-001', 'Reserva de energía', 'The energy budget shall keep a landing reserve of ≥ 10 min.', 'A', ['Reserva', 'min', '>=', 10, 9, 8]],
  ['PRO-L1-001', 'ATA-L0-001', 'Consumo en crucero', 'While in cruise, the propulsion system shall draw an electrical power of ≤ 950 W.', 'T', ['Potencia en crucero', 'W', '<=', 950, 990, 1050]],
  ['PRO-L1-002', 'ATA-L0-004', 'Relación empuje/peso', 'The propulsion system shall provide a thrust-to-weight ratio of ≥ 1.8.', 'T', ['Empuje/peso', '—', '>=', 1.8, 1.7, 1.6]],
  ['NAV-L1-001', 'ATA-L0-004', 'Seguimiento de trayectoria', 'The navigation function shall track the planned route with an error (CEP95) of ≤ 3 m.', 'T', ['Error CEP95', 'm', '<=', 3, 3.5, 4]],
  ['NAV-L1-002', 'ATA-L0-006', 'Inicio del retorno', 'When the C2 link is lost, the autopilot shall start the return within ≤ 3 s.', 'T', ['Tiempo de reacción', 's', '<=', 3, 3.5, 4]],
  ['NAV-L1-003', 'ATA-L0-006', 'Geovalla', 'The autopilot shall keep the aircraft inside the approved geofence.', 'A', null],
  ['SEN-L1-001', 'ATA-L0-002', 'Sensibilidad térmica', 'The thermal camera shall have a sensitivity (NETD) of ≤ 50 mK.', 'T', ['NETD', 'mK', '<=', 50, 55, 60]],
  ['SEN-L1-002', 'ATA-L0-002', 'Geolocalización del foco', 'The surveillance system shall geolocate a hotspot with an error of ≤ 15 m.', 'T', ['Error de geolocalización', 'm', '<=', 15, 18, 20]],
  ['ENL-L1-001', 'ATA-L0-003', 'Alcance del enlace C2', 'While in line of sight, the C2 link shall provide a range of ≥ 15 km.', 'T', ['Alcance', 'km', '>=', 15, 14, 12]],
  ['ENL-L1-002', 'ATA-L0-002', 'Latencia de vídeo', 'The video link shall provide an end-to-end latency of ≤ 300 ms.', 'T', ['Latencia', 'ms', '<=', 300, 330, 400]],
  ['EST-L1-001', 'ATA-L0-005', 'Masa estructural', 'The airframe shall have a structural mass of ≤ 7 kg.', 'I', ['Masa estructural', 'kg', '<=', 7, 7.2, 7.5]],
  ['EST-L1-002', 'ATA-L0-004', 'Factor de carga límite', 'The airframe shall withstand a limit load factor of ≥ 3.8 g.', 'A', ['Factor de carga', 'g', '>=', 3.8, 3.8, 3.5]],
  ['ENE-BAT-L2-001', 'ENE-L1-001', 'Densidad energética de celda', 'The battery cells shall have a specific energy of ≥ 260 Wh/kg.', 'T', ['Energía específica', 'Wh/kg', '>=', 260, 250, 240]],
  ['ENE-BAT-L2-002', 'ENE-L1-001', 'Temperatura de celda', 'While discharging at mission rate, the cells shall stay at a temperature of ≤ 55 °C.', 'T', ['Temperatura de celda', '°C', '<=', 55, 58, 60]],
  ['ENE-BAT-L2-003', 'ENE-L1-001', 'Marcado y conectores', 'The battery pack shall carry the identification and the keyed connectors defined in the ICD.', 'I', null],
  ['ENE-PDU-L2-001', 'ENE-L1-002', 'Pérdidas de distribución', 'The power distribution unit shall have losses of ≤ 2 %.', 'A', ['Pérdidas', '%', '<=', 2, 2.5, 3]],
  ['PRO-MOT-L2-001', 'PRO-L1-001', 'Rendimiento del motor', 'The motor shall have an efficiency at cruise power of ≥ 88 %.', 'T', ['Rendimiento', '%', '>=', 88, 86, 84]],
  ['PRO-MOT-L2-002', 'PRO-L1-002', 'Temperatura de bobinado', 'While in continuous operation, the motor shall keep the winding temperature at ≤ 120 °C.', 'T', ['Temperatura de bobinado', '°C', '<=', 120, 125, 130]],
  ['PRO-ESC-L2-001', 'PRO-L1-002', 'Respuesta del variador', 'The ESC shall respond to a throttle command within ≤ 5 ms.', 'T', ['Tiempo de respuesta', 'ms', '<=', 5, 6, 8]],
  ['NAV-AP-L2-001', 'NAV-L1-001', 'Ciclo del autopiloto', 'The autopilot shall run its 400 Hz control cycle with an overrun rate of ≤ 0 %.', 'T', ['Desbordes', '%', '<=', 0, 0.1, 0.5]],
  ['NAV-AP-L2-002', 'NAV-L1-002', 'Detección de pérdida de enlace', 'When no C2 frame is received, the autopilot shall declare the link lost within ≤ 1 s.', 'T', ['Tiempo de detección', 's', '<=', 1, 1.2, 1.5]],
  ['NAV-GNSS-L2-001', 'NAV-L1-001', 'Navegación sin GNSS', 'If GNSS is unavailable, then the INS shall limit the position drift to ≤ 1 m/min.', 'T', ['Deriva', 'm/min', '<=', 1, 1.2, 1.5]],
  ['SEN-IR-L2-001', 'SEN-L1-001', 'Resolución del detector', 'The thermal detector shall have a resolution of 640 × 512 pixels.', 'I', null],
  ['SEN-IR-L2-002', 'SEN-L1-002', 'Estabilización del gimbal', 'The gimbal shall stabilise the line of sight with an error of ≤ 0.5 mrad.', 'T', ['Error de estabilización', 'mrad', '<=', 0.5, 0.6, 0.8]],
  ['SEN-EO-L2-001', 'SEN-L1-002', 'Zoom de la cámara visible', 'The visible camera shall provide an optical zoom of ≥ 10×.', 'I', null],
  ['ENL-C2-L2-001', 'ENL-L1-001', 'Potencia del transmisor', 'The C2 radio shall provide an output power of ≥ 30 dBm.', 'T', ['Potencia de salida', 'dBm', '>=', 30, 29, 28]],
  ['ENL-VID-L2-001', 'ENL-L1-002', 'Codificación de vídeo', 'The video encoder shall encode 1080p video at a frame rate of ≥ 30 fps.', 'T', ['Cadencia', 'fps', '>=', 30, 28, 25]],
  ['EST-ALA-L2-001', 'EST-L1-001', 'Masa del ala', 'The wing shall have a mass of ≤ 2.8 kg.', 'I', ['Masa del ala', 'kg', '<=', 2.8, 2.9, 3]],
  ['EST-ALA-L2-002', 'EST-L1-002', 'Margen de flameo', 'The wing shall have a flutter margin of ≥ 15 %.', 'A', ['Margen de flameo', '%', '>=', 15, 15, 10]]];
const NIVEL = id => (id.match(/-L(\d)-/) || [])[1] ? 'L' + id.match(/-L(\d)-/)[1] : 'L0';
const SISTEMA = id => id.replace(/-L\d-\d+$/, '');

// PBS: [id, padre, tipo (Product/System/Subsystem), nombre, responsable, requisitos]
const PBS = [['ATA', null, 'Product', 'ATALAYA-200', 'Eva Martín', []],
  ['ATA-ENE', 'ATA', 'System', 'Sistema de energía', 'Luis Gómez', ['ENE-L1-001', 'ENE-L1-002']],
  ['ATA-BAT', 'ATA-ENE', 'Subsystem', 'Pack de baterías', 'Luis Gómez', ['ENE-BAT-L2-001', 'ENE-BAT-L2-002', 'ENE-BAT-L2-003']],
  ['ATA-PDU', 'ATA-ENE', 'Subsystem', 'Distribución de potencia', 'Luis Gómez', ['ENE-PDU-L2-001']],
  ['ATA-PRO', 'ATA', 'System', 'Propulsión', 'M. Ortega', ['PRO-L1-001', 'PRO-L1-002']],
  ['ATA-MOT', 'ATA-PRO', 'Subsystem', 'Motores', 'M. Ortega', ['PRO-MOT-L2-001', 'PRO-MOT-L2-002']],
  ['ATA-ESC', 'ATA-PRO', 'Subsystem', 'Variadores (ESC)', 'M. Ortega', ['PRO-ESC-L2-001']],
  ['ATA-AVI', 'ATA', 'System', 'Aviónica y navegación', 'A. Vidal', ['NAV-L1-001', 'NAV-L1-002', 'NAV-L1-003']],
  ['ATA-AP', 'ATA-AVI', 'Subsystem', 'Autopiloto (SW)', 'A. Vidal', ['NAV-AP-L2-001', 'NAV-AP-L2-002']],
  ['ATA-GNSS', 'ATA-AVI', 'Subsystem', 'GNSS / INS', 'A. Vidal', ['NAV-GNSS-L2-001']],
  ['ATA-SEN', 'ATA', 'System', 'Carga útil de vigilancia', 'R. Gil', ['SEN-L1-001', 'SEN-L1-002']],
  ['ATA-IR', 'ATA-SEN', 'Subsystem', 'Cámara térmica', 'R. Gil', ['SEN-IR-L2-001', 'SEN-IR-L2-002']],
  ['ATA-EO', 'ATA-SEN', 'Subsystem', 'Cámara visible', 'R. Gil', ['SEN-EO-L2-001']],
  ['ATA-ENL', 'ATA', 'System', 'Enlaces', 'F. Lozano', ['ENL-L1-001', 'ENL-L1-002']],
  ['ATA-C2', 'ATA-ENL', 'Subsystem', 'Enlace de mando y control', 'F. Lozano', ['ENL-C2-L2-001']],
  ['ATA-VID', 'ATA-ENL', 'Subsystem', 'Enlace de vídeo', 'F. Lozano', ['ENL-VID-L2-001']],
  ['ATA-EST', 'ATA', 'System', 'Estructura', 'Carlos Ruiz', ['EST-L1-001', 'EST-L1-002']],
  ['ATA-ALA', 'ATA-EST', 'Subsystem', 'Ala y fuselaje', 'Carlos Ruiz', ['EST-ALA-L2-001', 'EST-ALA-L2-002']],
  ['ATA-INT', 'ATA', 'System', 'Integración y ensayos', 'L. Prieto', []],
  ['ATA-VUE', 'ATA-INT', 'Subsystem', 'Campaña de ensayos en vuelo', 'L. Prieto', ['ATA-L0-001', 'ATA-L0-002', 'ATA-L0-003', 'ATA-L0-004', 'ATA-L0-006']],
  ['ATA-CAL', 'ATA-INT', 'Subsystem', 'Calificación', 'N. Ferrer', ['ATA-L0-005']]];

/* EDT: [id, nodo, nombre, inicio, fin (días respecto a hoy), avance %, responsable, partida [[categoría, concepto, tarifa|null, horas|importe]]].
   Reales: cada mes, la parte proporcional al avance (las horas y el material hasta hoy); la repetición del vuelo de
   autonomía se añade aparte. */
const EDT = [
  ['ATA-T1', 'ATA', 'Dirección del proyecto', -180, 120, 60, 'Eva Martín', [['mano de obra', 'Jefatura de proyecto', 'JP', 900]]],
  ['ATA-BAT-T1', 'ATA-BAT', 'Diseño del pack de baterías', -170, -75, 100, 'Luis Gómez', [['mano de obra', 'Diseño eléctrico y térmico', 'ING-SR', 520], ['mano de obra', 'Planos y documentación', 'ING-JR', 260]]],
  ['ATA-BAT-T2', 'ATA-BAT', 'Fabricación y ensayos del pack', -80, 10, 85, 'Luis Gómez', [['material', 'Celdas y BMS (dos packs)', null, 21400], ['mano de obra', 'Montaje en taller', 'TEC', 300], ['mano de obra', 'Ensayos de celda y pack', 'ING-SR', 180]]],
  ['ATA-PDU-T1', 'ATA-PDU', 'Distribución de potencia', -150, -40, 100, 'Luis Gómez', [['mano de obra', 'Diseño de la PDU', 'ING-SR', 240], ['material', 'Placas y conectores', null, 3200]]],
  ['ATA-MOT-T1', 'ATA-MOT', 'Selección y ensayo de motores', -165, -60, 100, 'M. Ortega', [['mano de obra', 'Selección y banco', 'ING-SR', 320], ['material', 'Motores (6 uds.)', null, 5400]]],
  ['ATA-ESC-T1', 'ATA-ESC', 'Variadores y firmware', -150, -50, 100, 'M. Ortega', [['mano de obra', 'Integración del firmware', 'ING-JR', 280], ['material', 'Variadores (6 uds.)', null, 2100]]],
  ['ATA-AP-T1', 'ATA-AP', 'Software del autopiloto', -175, -20, 100, 'A. Vidal', [['mano de obra', 'Desarrollo del software', 'ING-SR', 900], ['mano de obra', 'Pruebas en SIL', 'ING-JR', 420]]],
  ['ATA-AP-T2', 'ATA-AP', 'Proceso de software DO-178C', -120, 60, 55, 'A. Vidal', [['mano de obra', 'Planes y revisiones de proceso', 'ING-SR', 260]]],
  ['ATA-GNSS-T1', 'ATA-GNSS', 'Integración GNSS / INS', -140, -30, 100, 'A. Vidal', [['mano de obra', 'Integración y HIL', 'ING-SR', 300], ['material', 'Unidad INS', null, 6800]]],
  ['ATA-IR-T1', 'ATA-IR', 'Cámara térmica y gimbal', -160, -25, 100, 'R. Gil', [['material', 'Cámara térmica con gimbal', null, 18500], ['mano de obra', 'Integración y calibración', 'ING-SR', 260]]],
  ['ATA-EO-T1', 'ATA-EO', 'Cámara visible', -140, -50, 100, 'R. Gil', [['material', 'Cámara visible 10×', null, 4200], ['mano de obra', 'Integración', 'ING-JR', 120]]],
  ['ATA-C2-T1', 'ATA-C2', 'Enlace de mando y control', -155, -35, 100, 'F. Lozano', [['material', 'Radios C2 y antenas', null, 7600], ['mano de obra', 'Integración y ensayos de alcance', 'ING-SR', 240]]],
  ['ATA-VID-T1', 'ATA-VID', 'Enlace de vídeo', -150, -30, 100, 'F. Lozano', [['material', 'Transmisor de vídeo', null, 5200], ['mano de obra', 'Integración', 'ING-JR', 160]]],
  ['ATA-ALA-T1', 'ATA-ALA', 'Diseño estructural', -175, -80, 100, 'Carlos Ruiz', [['mano de obra', 'Diseño y cálculo', 'ING-SR', 480], ['mano de obra', 'Planos', 'ING-JR', 220]]],
  ['ATA-ALA-T2', 'ATA-ALA', 'Fabricación del ala y fuselaje', -90, -15, 100, 'Carlos Ruiz', [['material', 'Fibra de carbono y moldes', null, 14600], ['mano de obra', 'Laminado en taller', 'TEC', 520]]],
  ['ATA-VUE-T1', 'ATA-VUE', 'Campaña de ensayos en vuelo', -40, 50, 35, 'L. Prieto', [['subcontratación', 'Centro de ensayos en vuelo (pilotos, espacio aéreo, seguros)', null, 48000], ['mano de obra', 'Preparación y análisis de vuelos', 'ING-SR', 260], ['viajes', 'Desplazamientos al centro de ensayos', null, 4800]]],
  ['ATA-CAL-T1', 'ATA-CAL', 'Ensayos ambientales y EMC', -60, 40, 45, 'N. Ferrer', [['subcontratación', 'Laboratorio ambiental y EMC', null, 26500], ['mano de obra', 'Preparación y seguimiento', 'ING-SR', 160]]],
  ['ATA-CAL-T2', 'ATA-CAL', 'Expediente de calificación', -30, 90, 15, 'N. Ferrer', [['mano de obra', 'Matriz de cumplimiento y expediente', 'ING-SR', 300]]]];
const TARIFAS = [['JP', 'Jefe de proyecto', 72], ['ING-SR', 'Ingeniero senior', 62], ['ING-JR', 'Ingeniero junior', 41], ['TEC', 'Técnico de taller', 36]];

/* V&V: [id, nivel V&V (U/I/SYS), entorno, tipo, nombre, verifica, ejecuciones [[día, valor, nota]]]. El criterio es el
   del primer requisito verificado. Valor null: ejecución sin medida (análisis, inspección). */
const VV = [
  ['U-01', 'U', 'Banco', 'ensayo', 'Caracterización de celdas', ['ENE-BAT-L2-001'], [[-95, 268, '']]],
  ['U-02', 'U', 'Banco', 'ensayo', 'Descarga térmica del pack', ['ENE-BAT-L2-002'], [[-60, 52, '']]],
  ['U-03', 'U', 'Banco', 'ensayo', 'Banco de motores', ['PRO-MOT-L2-001', 'PRO-MOT-L2-002'], [[-85, 89.5, '']]],
  ['U-04', 'U', 'Banco', 'ensayo', 'Respuesta dinámica del variador', ['PRO-ESC-L2-001'], [[-70, 3.8, '']]],
  ['U-05', 'U', 'SIL', 'ensayo', 'Temporización del autopiloto en SIL', ['NAV-AP-L2-001'], [[-55, 0, '']]],
  ['U-06', 'U', 'SIL', 'ensayo', 'Detección de pérdida de enlace en SIL', ['NAV-AP-L2-002'], [[-50, 0.7, '']]],
  ['U-07', 'U', 'HIL', 'ensayo', 'Deriva INS con GNSS denegado', ['NAV-GNSS-L2-001'], [[-45, 0.8, '']]],
  ['U-08', 'U', 'Banco', 'ensayo', 'Estabilización del gimbal', ['SEN-IR-L2-002'], [[-48, 0.42, '']]],
  ['U-09', 'U', 'Banco', 'ensayo', 'Potencia del transmisor C2', ['ENL-C2-L2-001'], [[-52, 31.2, '']]],
  ['U-10', 'U', 'Banco', 'ensayo', 'Codificador de vídeo', ['ENL-VID-L2-001'], [[-47, 30, '']]],
  ['U-11', 'U', 'Banco', 'ensayo', 'Ensayo ambiental del pack (DO-160G)', [], [[-20, null, 'Temperatura, variación térmica, choque y vibración sin anomalías']]],
  ['U-12', 'U', 'Banco', 'ensayo', 'Ensayo ambiental de la cámara térmica (DO-160G)', [], []],
  ['I-01', 'I', 'Banco', 'ensayo', 'Descarga con perfil de misión', ['ENE-L1-001'], [[-35, 1520, ''], [-10, 1640, 'Pack de 1,6 kWh tras el cambio de requisito']]],
  ['I-02', 'I', 'Banco', 'ensayo', 'Banco de empuje del grupo propulsor', ['PRO-L1-001', 'PRO-L1-002'], [[-42, 930, '']]],
  ['I-03', 'I', 'HIL', 'ensayo', 'Seguimiento de trayectoria en HIL', ['NAV-L1-001'], [[-33, 2.4, '']]],
  ['I-04', 'I', 'HIL', 'ensayo', 'Retorno ante pérdida de enlace en HIL', ['NAV-L1-002'], [[-31, 2.1, '']]],
  ['I-05', 'I', 'Banco', 'ensayo', 'Calibración de la carga útil', ['SEN-L1-001', 'SEN-L1-002'], [[-28, 46, '']]],
  ['I-06', 'I', 'HIL', 'ensayo', 'Alcance y latencia de enlaces', ['ENL-L1-001', 'ENL-L1-002'], [[-26, 16.2, '']]],
  ['I-07', 'I', 'Banco', 'ensayo', 'Compatibilidad electromagnética (MIL-STD-461G)', [], [[-14, null, 'Emisiones y susceptibilidad dentro de límites']]],
  ['SYS-01', 'SYS', 'Vuelo', 'ensayo', 'Vuelo de autonomía', ['ATA-L0-001'], [[-25, 82, 'Autonomía insuficiente: NC-01 abierta, se pide subir la energía útil del pack'], [-8, 93, 'Repetición con el pack de 1,6 kWh']]],
  ['SYS-02', 'SYS', 'Vuelo', 'ensayo', 'Vuelo de radio de operación', ['ATA-L0-003'], []],
  ['SYS-03', 'SYS', 'Vuelo', 'ensayo', 'Vuelo con viento', ['ATA-L0-004'], []],
  ['SYS-04', 'SYS', 'Vuelo', 'ensayo', 'Demostración de retorno automático', ['ATA-L0-006'], [[-6, null, 'Retorno iniciado a los 2,3 s del corte de C2']]],
  ['SYS-05', 'SYS', 'Vuelo', 'ensayo', 'Demostración de detección de focos', ['ATA-L0-002'], []],
  ['AN-01', 'I', 'Análisis', 'analisis', 'Balance energético', ['ENE-L1-002', 'ENE-PDU-L2-001'], [[-30, null, 'Reserva de 12 min con el pack de 1,6 kWh']]],
  ['AN-02', 'I', 'Análisis', 'analisis', 'Análisis de la lógica de geovalla', ['NAV-L1-003'], [[-40, null, '']]],
  ['AN-03', 'I', 'Análisis', 'analisis', 'Análisis estructural y de flameo', ['EST-L1-002', 'EST-ALA-L2-002'], [[-65, null, 'Factor 4,1 g; margen de flameo 22 %']]],
  ['AN-04', 'I', 'Análisis', 'analisis', 'Revisión del proceso de software (DO-178C)', [], [[-12, null, 'Planes y revisiones conformes; cobertura pendiente']]],
  ['IN-01', 'SYS', 'Inspección', 'inspeccion', 'Pesaje y control dimensional', ['ATA-L0-005', 'EST-L1-001', 'EST-ALA-L2-001'], [[-18, null, 'MTOW 24,1 kg; estructura 6,8 kg; ala 2,7 kg']]],
  ['IN-02', 'U', 'Inspección', 'inspeccion', 'Inspección de equipos recibidos', ['ENE-BAT-L2-003', 'SEN-IR-L2-001', 'SEN-EO-L2-001'], [[-22, null, '']]]];

/* Calificación: elementos [id, nombre, padre, tipo, nodo PBS] y requisitos normativos [norma, ref del catálogo
   (null: la norma entera), elemento, actividad de V&V que aporta la evidencia]. */
const ELEMENTOS = [['el-ata', 'ATALAYA-200', null, 'sistema', 'ATA'], ['el-aire', 'Segmento aire', 'el-ata', 'rama', 'ATA'],
  ['el-bat', 'Pack de baterías', 'el-aire', 'equipo', 'ATA-BAT'], ['el-ap', 'Autopiloto', 'el-aire', 'equipo', 'ATA-AP'],
  ['el-ir', 'Cámara térmica', 'el-aire', 'equipo', 'ATA-IR'], ['el-c2', 'Enlace de mando y control', 'el-aire', 'equipo', 'ATA-C2']];
const NORMATIVA = [
  ['Reg. (UE) 2019/947 – SORA', null, 'el-ata', 'SYS-04'], ['STANAG 4703', null, 'el-ata', 'SYS-01'],
  ...['Tabla A-1', 'Tabla A-2', 'Tabla A-3', 'Tabla A-4', 'Tabla A-5'].map(r => ['DO-178C', r, 'el-ap', 'AN-04']),
  ['DO-178C', 'Tabla A-6', 'el-ap', 'U-05'], ['DO-178C', 'Tabla A-7', 'el-ap', 'U-06'],
  ...['Sec. 4', 'Sec. 5', 'Sec. 7', 'Sec. 8'].map(r => ['DO-160G', r, 'el-bat', 'U-11']),
  ...['Sec. 4', 'Sec. 5', 'Sec. 8'].map(r => ['DO-160G', r, 'el-ir', 'U-12']),
  ...['Sec. 7', 'Sec. 8'].map(r => ['DO-160G', r, 'el-ap', 'U-11']),
  ...['CE102', 'CS114', 'RE102', 'RS103'].map(r => ['MIL-STD-461G', r, 'el-c2', 'I-07']),
  ...['CE102', 'RE102'].map(r => ['MIL-STD-461G', r, 'el-ap', 'I-07']),
  ...['CE102', 'RE102'].map(r => ['MIL-STD-461G', r, 'el-ir', 'I-07'])];

const laborable = f => { const x = new Date(f + 'T12:00:00Z'); while ([0, 6].includes(x.getUTCDay())) x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
export function historia(fechaRef) {
  const d = n => dia(fechaRef, n);
  const crit = c => c && { nombre: c[0], unidad: c[1], dir: c[2], obj: c[3], acc: c[4], lim: c[5] };
  const requisitos = REQ.map(([id, padre, titulo, texto, metodo, c]) => ({ id, nivel: NIVEL(id), sistema: SISTEMA(id), padre, titulo, texto, metodo, criterio: crit(c) }));
  const porReq = Object.fromEntries(requisitos.map(r => [r.id, r]));
  const edt = EDT.map(([id, nodo, nombre, i, f, avance, responsable, partida]) => ({ id, nodo, nombre, inicio: d(i), fin: d(f), avance, responsable,
    partida: partida.map(([categoria, concepto, tarifa, cantidad]) => tarifa ? { tipo: 'horas', categoria, concepto, tarifa, horas: cantidad } : { tipo: 'importe', categoria, concepto, importe: cantidad }) }));
  const estadoNodo = ns => { const a = ns.length ? ns.reduce((s, t) => s + t.avance, 0) / ns.length : 0; return a; };
  const pbs = PBS.map(([id, padre, tipo, nombre, responsable, reqs]) => {
    const tareas = edt.filter(t => t.nodo === id), ini = tareas.map(t => t.inicio).sort()[0] || null, fin = tareas.map(t => t.fin).sort().at(-1) || null;
    return { id, padre, tipo, nombre, responsable, requisitos: reqs, inicio: ini, fin, avance: Math.round(estadoNodo(tareas)), estado: id === 'ATA-VUE' ? 'At Risk' : 'On Track' };
  });
  const vv = VV.map(([id, nivel, entorno, tipo, nombre, verifica, ej]) => ({ id, nivel, entorno, tipo, nombre, requisitos: verifica,
    criterio: verifica.length && porReq[verifica[0]].criterio ? porReq[verifica[0]].criterio : null,
    ejecuciones: ej.map(([n, valor, nota]) => {
      const c = verifica.length ? porReq[verifica[0]].criterio : null;
      const ok = valor == null || !c ? true : (c.dir === '>=' ? valor >= c.acc : valor <= c.acc);
      return { fecha: d(n), valor, resultado: ok ? 'OK' : 'FALLO', nota };
    }) }));
  const elementos = ELEMENTOS.map(([id, nombre, padre, tipo, nodoPbs]) => ({ id, nombre, padre, tipo, nodoPbs }));
  const normativa = NORMATIVA.map(([norma, ref, elemento, actividad]) => ({ norma, ref, elemento, actividad, titulo: ref ? `${norma} · ${ref}` : norma }));
  // Costes: reales mensuales (último día de cada mes hasta hoy) proporcionales al avance; la repetición del vuelo, aparte.
  const meses = []; for (let m = -6; m <= 0; m++) { const x = new Date(fechaRef + 'T12:00:00Z'); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + m + 1); x.setUTCDate(0); const f = x.toISOString().slice(0, 10); if (f <= fechaRef) meses.push(f); }
  const reales = [];
  for (const t of edt) {
    const dentro = meses.filter(f => f >= t.inicio.slice(0, 8) + '01' && f <= (t.fin < fechaRef ? t.fin.slice(0, 8) + '31' : fechaRef));
    if (!dentro.length || !t.avance) continue;
    for (const p of t.partida) {
      const total = (p.tipo === 'horas' ? p.horas : p.importe) * t.avance / 100 * (t.id === 'ATA-AP-T1' ? 1.12 : 1);   // el autopiloto se pasa un 12 % en horas
      const porMes = p.tipo === 'horas' ? Math.round(total / dentro.length) : Math.round(total / dentro.length / 10) * 10;
      dentro.forEach((f, k) => { if (porMes > 0) reales.push({ fecha: f, actividad: t.id, ...(p.tipo === 'horas' ? { tipo: 'horas', categoria: p.categoria, concepto: 'Parte de horas', tarifa: p.tarifa, horas: porMes } : { tipo: 'importe', categoria: p.categoria, concepto: p.concepto, importe: porMes }), ref: `${t.id}-${k + 1}` }); });
    }
  }
  reales.push({ fecha: d(-7), actividad: 'ATA-VUE-T1', tipo: 'importe', categoria: 'subcontratación', concepto: 'Repetición del vuelo de autonomía (NC-01)', importe: 18400, ref: 'F-REP-01' });
  const costes = { tarifas: TARIFAS.map(([codigo, nombre, importe]) => ({ codigo, nombre, perfil: nombre, unidad: 'hora', importe })),
    partidas: Object.fromEntries(edt.map(t => [t.id, t.partida])), reales,
    subcontratos: [{ actividad: 'ATA-VUE-T1', proveedor: 'Centro de Ensayos en Vuelo del Noroeste', concepto: 'Campaña de ensayos en vuelo', importe: 48000, fecha: d(-45), descartado: 'Aeródromo Experimental de Levante' },
      { actividad: 'ATA-CAL-T1', proveedor: 'Laboratorio de Ensayos Ambientales', concepto: 'Ensayos ambientales y EMC', importe: 26500, fecha: d(-60), descartado: 'Instituto de Compatibilidad Electromagnética' }],
    lineaBase: { nombre: 'LB-CDR', fecha: laborable(d(-30)) } };
  const roadmap = { familia: { id: 'VIG', nombre: 'Vigilancia y emergencias' },
    capacidades: [{ id: 'CAP-AUT', nombre: 'Autonomía de 90 minutos', requisitos: ['ATA-L0-001', 'ENE-L1-001'] },
      { id: 'CAP-DET', nombre: 'Detección temprana de focos', requisitos: ['ATA-L0-002', 'SEN-L1-001'] },
      { id: 'CAP-BVLOS', nombre: 'Operación más allá de la vista', requisitos: ['ATA-L0-003', 'ENL-L1-001'] },
      { id: 'CAP-NOC', nombre: 'Detección nocturna de focos', requisitos: [] }],
    decision: { id: 'DEC-01', nombre: 'Lanzar el desarrollo de ATALAYA-200', fecha: d(-180) },
    // Las revisiones caen en día laborable (Planificación lleva los hitos al siguiente laborable)
    hitos: [['SRR', -150], ['PDR', -90], ['CDR', -30], ['TRR', 45]].map(([id, n]) => ({ id, nombre: id, fecha: laborable(d(n)) })) };
  return { fechaRef, proyecto: { codigo: CODIGO, nombre: NOMBRE },
    // Superusuarios con su cuenta del escritorio (DOMINIO\usuario en Windows, usuario@equipo en macOS)
    // Para dar acceso a alguien en su equipo: [{ cuenta: 'usuario@equipo', nombre: '…' }] (no se suben datos personales)
    superusuarios: [],
    sistemas: SISTEMAS.map(([codigo, nombre, padre]) => ({ codigo, nombre, padre })),
    requisitos, pbs, edt, vv, calificacion: { programa: 'ATALAYA-200 · Calificación', elementos, requisitos: normativa }, roadmap, costes,
    lineaBaseRequisitos: { nombre: 'LB-CDR', fecha: laborable(d(-30)) },
    cambio: { requisito: ESTRELLA, fecha: d(-20), texto: 'The battery pack shall deliver a usable energy of ≥ 1.6 kWh.', criterio: { obj: 1600, acc: 1550, lim: 1500 }, motivo: 'NC-01: el vuelo de autonomía se quedó en 82 min' } };
}
