// Generado por herramientas/indice-modulos.py a partir del modulo.json de cada carpeta de app/modulos. No editar a mano.
export const MODULOS = [
 {
  "formato": "vertice-modulo",
  "version": 2,
  "id": "requisitos",
  "nombre": "Requisitos",
  "descripcion": "Redactar, revisar y aprobar los requisitos del sistema.",
  "icono": "documento",
  "entrada": "index.html",
  "tecla": "1",
  "datos": "requisitos",
  "tarjeta": {
   "puntos": [
    "Redacción EARS, criterios y márgenes SWaP",
    "Árbol L0 → L1 → L2, derivación y diagrama",
    "Decisiones por rol en la carpeta compartida"
   ]
  },
  "roles": {
   "autor": "Autor",
   "validador": "Validador",
   "autoridad": "Autoridad competente",
   "admin": "Administrador"
  },
  "gestionaRoles": "admin",
  "textoGestor": "el administrador de Requisitos",
  "registro": {
   "clave": "req",
   "siempre": true,
   "sinAcceso": false
  },
  "ayudaRoles": "Autor: crea, edita y propone requisitos; responde a V&V. Validador: revisa, acepta o rechaza; confirma el estado VV. Autoridad competente: aprueba formalmente. Administrador: sistemas, configuración, copias y roles de Requisitos.",
  "exportaPaquete": true,
  "mensajes": {
   "peticion": {
    "nombre": "Petición de verificación",
    "para": "vv",
    "estilo": "pet"
   }
  },
  "atienden": {
   "cambio": [
    "autor"
   ]
  },
  "trazas": {
   "prefijo": "req",
   "objetos": {
    "requisito": "Requisito (por su ID, p. ej. req:EPS-L1-001)",
    "plan": "Plan VV de un requisito",
    "sistema": "Sistema o subsistema"
   }
  },
  "resumen": null,
  "marcadores": [
   "requisitos/requisitos.json",
   "requisitos.json"
  ],
  "paquete": {
   "incluir": [
    "requisitos/**"
   ],
   "excluir": [
    "**/*.lock",
    "**/copia-*",
    "**/prueba-concurrencia/**"
   ],
   "historial": [
    "requisitos/historial/**"
   ],
   "documentos": [
    "requisitos/requisitos.json"
   ]
  },
  "navegador": [
   "vertice-requisitos-local"
  ],
  "ganchos": "js/motor.js",
  "publico": "js/publico.js",
  "demo": {
   "porCuenta": {
    "DEMO\\ana": [
     "admin",
     "autor",
     "validador"
    ],
    "DEMO\\luis": [
     "autor",
     "validador"
    ],
    "DEMO\\eva": [
     "autoridad"
    ]
   }
  }
 },
 {
  "formato": "vertice-modulo",
  "version": 2,
  "id": "vv",
  "nombre": "V&V",
  "descripcion": "Trazabilidad de la verificación y la validación.",
  "icono": "verificacion",
  "entrada": "index.html",
  "tecla": "2",
  "datos": "vv",
  "tarjeta": {
   "puntos": [
    "Ensayos, campañas y criterios de aceptación",
    "Evidencias, no conformidades y firmas",
    "Matriz, tendencias e informes"
   ]
  },
  "roles": {
   "chief": "Chief Engineer",
   "resp": "Responsable del ensayo",
   "ing": "Ingeniería de ensayos",
   "vv": "Jefatura de V&V (aprobación)",
   "dir": "Director de ensayo en vuelo",
   "pil": "Piloto",
   "insp": "Inspección de mantenimiento",
   "seg": "Seguridad de vuelo",
   "tlm": "Telemetría",
   "rev": "Revisión independiente",
   "cal": "Calidad",
   "claves": "Gestor de claves"
  },
  "gestionaRoles": "chief",
  "textoGestor": "el Chief Engineer",
  "registro": {
   "clave": "vv",
   "siempre": true,
   "sinAcceso": true,
   "catalogo": "catalogoVV",
   "adoptado": "vvAdoptado"
  },
  "ayudaRoles": "Cualquier rol de V&V edita el proyecto de V&V y pide cambios a Requisitos. Chief Engineer, Responsable del ensayo, Ingeniería de ensayos y Jefatura de V&V atienden las peticiones de verificación. El Chief Engineer asigna los roles de V&V. Las firmas siguen siendo personales.",
  "exportaPaquete": false,
  "mensajes": {
   "cambio": {
    "nombre": "Solicitud de cambio",
    "para": "requisitos",
    "estilo": "cam"
   }
  },
  "atienden": {
   "peticion": [
    "chief",
    "resp",
    "ing",
    "vv"
   ]
  },
  "trazas": {
   "prefijo": "vv",
   "objetos": {
    "actividad": "Actividad (ensayo, análisis…), p. ej. vv:ACT-12",
    "ejecucion": "Ejecución de una actividad"
   }
  },
  "resumen": "vv/resumen.json",
  "marcadores": [
   "vv/vertice/proyectos",
   "vv/proyecto.json"
  ],
  "paquete": {
   "incluir": [
    "vv/**"
   ],
   "excluir": [
    "vv/vertice/conflictos/**",
    "**/*.lock"
   ]
  },
  "navegador": [
   "vertice"
  ],
  "ganchos": "js/motor.js",
  "publico": "js/publico.js",
  "demo": {
   "porNombre": {
    "chief": [
     "M. Castillo"
    ],
    "resp": [
     "L. Prieto",
     "M. Ortega",
     "R. Gil",
     "A. Vidal"
    ],
    "ing": [
     "M. Ortega",
     "L. Prieto",
     "A. Vidal",
     "Luis Gómez"
    ],
    "vv": [
     "C. Navarro"
    ],
    "dir": [
     "J. Herrera"
    ],
    "pil": [
     "P. Soler",
     "I. Ramos"
    ],
    "insp": [
     "D. Molina"
    ],
    "seg": [
     "E. Castro"
    ],
    "tlm": [
     "R. Gil",
     "F. Lozano"
    ],
    "rev": [
     "T. Benítez",
     "C. Navarro"
    ],
    "cal": [
     "N. Ferrer"
    ],
    "claves": [
     "N. Ferrer"
    ]
   }
  }
 }
];
export default MODULOS;
