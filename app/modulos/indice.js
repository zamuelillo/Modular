// Generado por herramientas/indice-modulos.py a partir del modulo.json de cada carpeta de app/modulos. No editar a mano.
export const MODULOS = [
 {
  "formato": "vertice-modulo",
  "version": 3,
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
  "exportaPaquete": true,
  "mensajes": {
   "peticion": {
    "nombre": "Petición de verificación",
    "para": "vv",
    "estilo": "pet"
   }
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
  "roles": {
   "admin": "admin",
   "resp": "autoridad",
   "tec": "autor",
   "rev": "validador"
  },
  "ayudaRoles": {
   "admin": "Sistemas, configuración, copias, migración y roles de Requisitos.",
   "resp": "Aprueba formalmente los requisitos, reabre los aprobados y cierra baselines.",
   "tec": "Crea, edita y propone requisitos y planes VV; responde a las solicitudes de V&V.",
   "rev": "Revisa, acepta o rechaza; valida las derivaciones y confirma el estado VV."
  },
  "registro": {
   "clave": "req",
   "siempre": true
  },
  "atienden": {
   "cambio": [
    "tec"
   ]
  },
  "demo": {
   "porCuenta": {
    "DEMO\\ana": [
     "admin",
     "tec",
     "rev"
    ],
    "DEMO\\luis": [
     "tec",
     "rev"
    ],
    "DEMO\\eva": [
     "resp"
    ]
   }
  }
 },
 {
  "formato": "vertice-modulo",
  "version": 3,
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
  "exportaPaquete": false,
  "mensajes": {
   "cambio": {
    "nombre": "Solicitud de cambio",
    "para": "requisitos",
    "estilo": "cam"
   }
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
  "roles": {
   "admin": "admin",
   "resp": "resp",
   "tec": "tec",
   "rev": "rev"
  },
  "ayudaRoles": {
   "admin": "Configuración del proyecto de V&V (niveles, parámetros, plantillas), funciones de ensayo y roles de V&V.",
   "resp": "Aprueba y decide: cierres, concesiones y conformidad de V&V.",
   "tec": "Actividades, campañas, ejecuciones y no conformidades; atiende las peticiones de verificación.",
   "rev": "Revisión independiente de ejecuciones y no conformidades."
  },
  "funciones": {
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
  "ayudaFunciones": "Quién firma cada paso de una ejecución, asiste al briefing o figura en el informe. No dan permisos sobre los datos; pueden ser personas sin acceso a la aplicación.",
  "registro": {
   "clave": "vvr",
   "siempre": false,
   "claveFunciones": "vv",
   "funcionesSiempre": true,
   "sinAcceso": true,
   "catalogo": "catalogoVV",
   "adoptado": "vvAdoptado",
   "derivarDeFunciones": {
    "chief": [
     "admin",
     "resp"
    ],
    "vv": [
     "resp"
    ],
    "resp": [
     "tec"
    ],
    "ing": [
     "tec"
    ],
    "rev": [
     "rev"
    ]
   }
  },
  "atienden": {
   "peticion": [
    "resp",
    "tec"
   ]
  },
  "demo": {
   "porCuenta": {
    "DEMO\\luis": [
     "tec"
    ],
    "DEMO\\mcastillo": [
     "admin",
     "resp"
    ],
    "DEMO\\lprieto": [
     "tec"
    ],
    "DEMO\\nferrer": [
     "rev"
    ]
   },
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
