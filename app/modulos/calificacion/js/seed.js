/* Datos semilla: catálogo, configuración y reglas de propuesta. */
'use strict';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function req(ref, titulo) { return { id: uid(), ref, titulo, resumen: '' }; }
function norma(codigo, titulo, edicion, ambito, dominio, reqs = []) {
  return { id: uid(), codigo, titulo, edicion, ambito, dominio, verificar: true, url: '', requisitos: reqs };
}

function seedCatalogo() {
  return {
    version: 1,
    normas: [
      norma('STANAG 4703', 'Light UAS airworthiness requirements (≤150 kg)', '', 'mil', 'Plataforma'),
      norma('STANAG 4671', 'UAV systems airworthiness requirements (USAR, ala fija >150 kg)', '', 'mil', 'Plataforma'),
      norma('STANAG 4702', 'Rotary wing UAS airworthiness requirements', '', 'mil', 'Plataforma'),
      norma('MIL-HDBK-516C', 'Airworthiness certification criteria', 'C', 'mil', 'Plataforma'),
      norma('Reg. (UE) 2019/947 – SORA', 'Operación UAS categoría específica (evaluación SORA)', '2.5', 'civ', 'Plataforma'),
      norma('DO-365', 'Detect and Avoid MOPS', '', 'ambos', 'Plataforma'),
      norma('ARP4754A', 'Development of civil aircraft and systems', 'A', 'ambos', 'Desarrollo y seguridad'),
      norma('ARP4761', 'Safety assessment process', '', 'ambos', 'Desarrollo y seguridad'),
      norma('DO-326A', 'Airworthiness security process specification', 'A', 'ambos', 'Ciberseguridad'),
      norma('DO-178C', 'Software considerations in airborne systems', 'C', 'ambos', 'Software', [
        req('Tabla A-1', 'Planificación del software'), req('Tabla A-2', 'Desarrollo del software'),
        req('Tabla A-3', 'Verificación de requisitos de alto nivel'), req('Tabla A-4', 'Verificación de requisitos de bajo nivel y arquitectura'),
        req('Tabla A-5', 'Verificación del código fuente'), req('Tabla A-6', 'Ensayos de integración'),
        req('Tabla A-7', 'Verificación de la verificación (cobertura)'), req('Tabla A-8', 'Gestión de configuración'),
        req('Tabla A-9', 'Aseguramiento de calidad'), req('Tabla A-10', 'Enlace con certificación'),
      ]),
      norma('DO-278A', 'Software for CNS/ATM ground systems', 'A', 'ambos', 'Software'),
      norma('DO-254', 'Design assurance for airborne electronic hardware', '', 'ambos', 'Hardware'),
      norma('DO-362A', 'C2 link MOPS (terrestrial)', 'A', 'ambos', 'Enlaces'),
      norma('DO-160G', 'Environmental conditions and test procedures for airborne equipment', 'G', 'ambos', 'Entorno y EMC', [
        req('Sec. 4', 'Temperatura y altitud'), req('Sec. 5', 'Variación de temperatura'), req('Sec. 6', 'Humedad'),
        req('Sec. 7', 'Choques operacionales y seguridad en choque'), req('Sec. 8', 'Vibración'),
        req('Sec. 9', 'Atmósfera explosiva'), req('Sec. 10', 'Estanqueidad'), req('Sec. 11', 'Susceptibilidad a fluidos'),
        req('Sec. 12', 'Arena y polvo'), req('Sec. 13', 'Hongos'), req('Sec. 14', 'Niebla salina'),
        req('Sec. 15', 'Efecto magnético'), req('Sec. 16', 'Alimentación eléctrica'), req('Sec. 17', 'Picos de tensión'),
        req('Sec. 18', 'Susceptibilidad conducida audiofrecuencia'), req('Sec. 19', 'Susceptibilidad a señales inducidas'),
        req('Sec. 20', 'Susceptibilidad RF'), req('Sec. 21', 'Emisión de energía RF'),
        req('Sec. 22', 'Transitorios inducidos por rayo'), req('Sec. 23', 'Efectos directos del rayo'),
        req('Sec. 24', 'Engelamiento'), req('Sec. 25', 'Descarga electrostática'), req('Sec. 26', 'Fuego e inflamabilidad'),
      ]),
      norma('MIL-STD-810H', 'Environmental engineering considerations and laboratory tests', 'H', 'mil', 'Entorno y EMC', [
        req('M500', 'Baja presión (altitud)'), req('M501', 'Alta temperatura'), req('M502', 'Baja temperatura'),
        req('M503', 'Choque térmico'), req('M505', 'Radiación solar'), req('M506', 'Lluvia'), req('M507', 'Humedad'),
        req('M508', 'Hongos'), req('M509', 'Niebla salina'), req('M510', 'Arena y polvo'), req('M511', 'Atmósfera explosiva'),
        req('M512', 'Inmersión'), req('M513', 'Aceleración'), req('M514', 'Vibración'), req('M516', 'Choque'),
      ]),
      norma('MIL-STD-461G', 'Control of electromagnetic interference characteristics', 'G', 'mil', 'Entorno y EMC', [
        req('CE101', 'Emisión conducida, baja frecuencia'), req('CE102', 'Emisión conducida, líneas de alimentación'),
        req('CE106', 'Emisión conducida, terminal de antena'), req('CS101', 'Susceptibilidad conducida, alimentación'),
        req('CS114', 'Susceptibilidad conducida, inyección en cable'), req('CS115', 'Susceptibilidad conducida, impulso'),
        req('CS116', 'Susceptibilidad conducida, transitorios sinusoidales amortiguados'), req('CS117', 'Rayo, efectos indirectos'),
        req('CS118', 'Descarga electrostática'), req('RE101', 'Emisión radiada, campo magnético'),
        req('RE102', 'Emisión radiada, campo eléctrico'), req('RS101', 'Susceptibilidad radiada, campo magnético'),
        req('RS103', 'Susceptibilidad radiada, campo eléctrico'),
      ]),
    ],
  };
}

function seedConfig() {
  return {
    version: 1,
    mocs: [
      { codigo: 'MC0', nombre: 'Declaración de cumplimiento / referencia a documentos', nota: '' },
      { codigo: 'MC1', nombre: 'Revisión de diseño', nota: '' },
      { codigo: 'MC2', nombre: 'Cálculo / análisis', nota: '' },
      { codigo: 'MC3', nombre: 'Evaluación de seguridad', nota: '' },
      { codigo: 'MC4', nombre: 'Ensayos de laboratorio', nota: '' },
      { codigo: 'MC5', nombre: 'Ensayos en tierra sobre el producto', nota: '' },
      { codigo: 'MC6', nombre: 'Ensayos en vuelo', nota: '' },
      { codigo: 'MC7', nombre: 'Inspección de diseño / auditoría', nota: '' },
      { codigo: 'MC8', nombre: 'Simulación', nota: '' },
      { codigo: 'MC9', nombre: 'Cualificación de equipos', nota: '' },
    ],
    estados: ['Propuesto', 'Acordado', 'En curso', 'Evidencia emitida', 'Cerrado'],
  };
}

function regla(nombre, condiciones, normas, nota = '') {
  return { id: uid(), nombre, activa: true, condiciones: condiciones.map(([campo, op, valor]) => ({ campo, op, valor })), normas, nota };
}

function seedReglas() {
  return {
    version: 1,
    reglas: [
      regla('Plataforma militar ligera (≤150 kg)', [['tipo', 'es', 'sistema'], ['ambito', 'no es', 'civ'], ['mtow', '<=', '150']], ['STANAG 4703']),
      regla('Plataforma militar de 150 a 250 kg', [['tipo', 'es', 'sistema'], ['ambito', 'no es', 'civ'], ['mtow', '>', '150']], ['STANAG 4671'],
        'Norma pensada para sistemas mayores: revisar tailoring y justificar cada exclusión.'),
      regla('Ala rotatoria militar', [['tipo', 'es', 'sistema'], ['ambito', 'no es', 'civ'], ['configuracion', 'contiene', 'rotat']], ['STANAG 4702']),
      regla('Operación civil (categoría específica)', [['tipo', 'es', 'sistema'], ['ambito', 'no es', 'mil']], ['Reg. (UE) 2019/947 – SORA']),
      regla('Proceso de desarrollo, seguridad y ciberseguridad', [['tipo', 'es', 'sistema']], ['ARP4754A', 'ARP4761', 'DO-326A']),
      regla('Criterios de aeronavegabilidad militar', [['tipo', 'es', 'sistema'], ['ambito', 'no es', 'civ']], ['MIL-HDBK-516C']),
      regla('Software embarcado', [['rama', 'es', 'Segmento aire'], ['sw', 'sí', '']], ['DO-178C']),
      regla('Software de tierra', [['rama', 'es', 'Segmento tierra'], ['sw', 'sí', '']], ['DO-278A']),
      regla('Hardware electrónico complejo', [['hw', 'sí', '']], ['DO-254']),
      regla('Enlace de mando y control (C2)', [['rama', 'es', 'Enlaces'], ['tipo', 'no es', 'rama']], ['DO-362A']),
      regla('Entorno y EMC de equipos (militar)', [['tipo', 'es', 'equipo'], ['ambito', 'no es', 'civ']], ['MIL-STD-810H', 'MIL-STD-461G']),
      regla('Entorno y EMC de equipos embarcados (civil)', [['tipo', 'es', 'equipo'], ['ambito', 'no es', 'mil'], ['rama', 'es', 'Segmento aire']], ['DO-160G']),
    ],
  };
}
