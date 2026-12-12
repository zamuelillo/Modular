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
    "sistema": "Sistema o subsistema: req:sis/<código>"
   }
  },
  "resumen": "requisitos/resumen.json",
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
 },
 {
  "formato": "vertice-modulo",
  "version": 3,
  "id": "planificacion",
  "nombre": "Planificación",
  "descripcion": "Árbol de producto (PBS), tareas e hitos, avance y planificación del proyecto.",
  "icono": "calendario",
  "entrada": "index.html",
  "tecla": "3",
  "datos": "pbs",
  "tarjeta": {
   "puntos": [
    "Árbol PBS con tareas, hitos y responsables de producto",
    "Avance técnico, Gantt y recursos",
    "Contrataciones y subcontratación"
   ]
  },
  "exportaPaquete": false,
  "mensajes": {},
  "trazas": {
   "prefijo": "plan",
   "objetos": {
    "nodo": "Producto, sistema, subsistema o componente de la PBS, p. ej. plan:P-01",
    "hito": "Hito de un nodo de la PBS: plan:hito/<id> (en Conexiones cuelga de su nodo)"
   }
  },
  "resumen": "pbs/resumen.json",
  "marcadores": [
   "pbs/pbs.json"
  ],
  "paquete": {
   "incluir": [
    "pbs/**"
   ],
   "excluir": [
    "**/*.lock"
   ],
   "documentos": [
    "pbs/pbs.json"
   ]
  },
  "navegador": [
   "pbs_portfolio"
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
   "admin": "Configuración de la PBS (calendario y parámetros) y roles de Planificación.",
   "resp": "Aprueba la planificación; edita toda la PBS.",
   "tec": "Edita la PBS: productos, tareas, hitos, recursos, contrataciones y subcontratación.",
   "rev": "Revisa la planificación (control de proyecto); no edita."
  },
  "registro": {
   "clave": "plan",
   "siempre": false,
   "texto": {
    "clave": "planPerfil",
    "etiqueta": "Perfil profesional",
    "ayuda": "Lo usa Contrataciones para proponer y agrupar perfiles (p. ej. «Ingeniero de sistemas»). Texto libre."
   }
  },
  "atienden": {},
  "demo": {
   "porCuenta": {
    "DEMO\\eva": [
     "admin",
     "resp"
    ],
    "DEMO\\luis": [
     "tec"
    ],
    "DEMO\\mcastillo": [
     "rev"
    ]
   }
  }
 },
 {
  "formato": "vertice-modulo",
  "version": 3,
  "id": "calificacion",
  "nombre": "Calificación",
  "descripcion": "Propuesta y control de la base de calificación del sistema.",
  "icono": "escudo",
  "entrada": "index.html",
  "tecla": "4",
  "datos": "calificacion",
  "tarjeta": {
   "puntos": [
    "Base de calificación por elemento del producto",
    "Métodos de cumplimiento, justificación y evidencia",
    "Matriz, baselines y documento de la base"
   ]
  },
  "exportaPaquete": false,
  "mensajes": {},
  "trazas": {
   "prefijo": "cal",
   "objetos": {
    "requisito": "Requisito normativo de la base de un elemento: cal:<programa>/<id> (norma, requisito, elemento y estado en su resumen)",
    "elemento": "Elemento del árbol de producto de un programa: cal:<programa>/el/<id>",
    "programa": "Programa (base de calificación)"
   }
  },
  "resumen": "calificacion/resumen.json",
  "marcadores": [
   "calificacion/catalogo.json",
   "calificacion/programas"
  ],
  "paquete": {
   "incluir": [
    "calificacion/**"
   ],
   "excluir": [
    "**/*.lock"
   ]
  },
  "navegador": [],
  "ganchos": "js/motor.js",
  "publico": "js/publico.js",
  "roles": {
   "admin": "admin",
   "resp": "resp",
   "tec": "tec",
   "rev": "rev"
  },
  "ayudaRoles": {
   "admin": "Catálogo de normas, reglas de propuesta, estados y métodos de cumplimiento, y roles de Calificación.",
   "resp": "Aprueba la base de calificación y congela sus baselines.",
   "tec": "Ingeniería de certificación: propone y edita la base de cada elemento, métodos, justificaciones y evidencias.",
   "rev": "Revisa la base y sus justificaciones; no edita."
  },
  "registro": {
   "clave": "cal",
   "siempre": false
  },
  "atienden": {},
  "demo": {
   "porCuenta": {
    "DEMO\\eva": [
     "admin",
     "resp"
    ],
    "DEMO\\luis": [
     "tec"
    ],
    "DEMO\\nferrer": [
     "rev"
    ]
   }
  }
 },
 {
  "formato": "vertice-modulo",
  "version": 3,
  "id": "roadmap",
  "nombre": "Roadmap",
  "descripcion": "Estrategia convergente: familias, nodos tecnológicos, decisiones con punto de no retorno, capacidades e IOC.",
  "icono": "arbol",
  "entrada": "index.html",
  "tecla": "5",
  "datos": "roadmap",
  "tarjeta": {
   "puntos": [
    "Familias, nodos tecnológicos y sinergias",
    "Decisiones con punto de no retorno y rutas",
    "Capacidades, IOC y roadmap de incrementos"
   ]
  },
  "roles": {
   "admin": "admin",
   "resp": "resp",
   "tec": "tec",
   "rev": "rev"
  },
  "ayudaRoles": {
   "admin": "Configura Roadmap (parámetros del escenario) y asigna sus roles.",
   "resp": "Aprueba el escenario y las decisiones de ruta; edita todo.",
   "tec": "Carga y edita el escenario: familias, nodos, dependencias, decisiones, capacidades e incrementos.",
   "rev": "Revisa el escenario; no edita."
  },
  "registro": {
   "clave": "road",
   "siempre": false
  },
  "exportaPaquete": false,
  "mensajes": {},
  "atienden": {},
  "trazas": {
   "prefijo": "road",
   "objetos": {
    "familia": "Familia de producto, p. ej. road:F-SQUALL",
    "nodo": "Nodo tecnológico core, p. ej. road:N-INS",
    "capacidad": "Capacidad operativa, p. ej. road:CAP-RNG (se enlaza con los requisitos que la definen)",
    "decision": "Decisión con punto de no retorno, p. ej. road:D-1",
    "infraestructura": "Infraestructura de ensayo, p. ej. road:INF-SIL",
    "ventana": "Ventana de oportunidad de una infraestructura, p. ej. road:INF-SJV/V1",
    "hito": "Hito del roadmap (incremento o calificación), p. ej. road:Q-INS",
    "ensayo": "Ensayo previsto en una ventana, p. ej. road:E-INS-Q"
   }
  },
  "resumen": null,
  "marcadores": [
   "roadmap/roadmap.json"
  ],
  "paquete": {
   "incluir": [
    "roadmap/**"
   ],
   "excluir": [
    "**/*.lock"
   ],
   "documentos": [
    "roadmap/roadmap.json"
   ]
  },
  "navegador": [],
  "ganchos": "js/motor.js",
  "publico": "js/publico.js",
  "demo": {
   "porCuenta": {
    "DEMO\\eva": [
     "admin",
     "resp"
    ],
    "DEMO\\luis": [
     "tec"
    ],
    "DEMO\\mcastillo": [
     "rev"
    ]
   }
  }
 },
 {
  "formato": "vertice-modulo",
  "version": 3,
  "id": "costes",
  "nombre": "Costes",
  "descripcion": "Tasas, presupuesto por actividad y valor ganado, ligados a la EDT de Planificación.",
  "icono": "documento",
  "entrada": "index.html",
  "tecla": "7",
  "datos": "costes",
  "acceso": "rol",
  "tarjeta": {
   "puntos": [
    "Catálogo de tasas desde CSV, con vigencias",
    "Presupuesto por actividad: horas × tasa o importe",
    "EDT ligada a Planificación y coste total por nodo"
   ]
  },
  "roles": {
   "admin": "admin",
   "resp": "resp"
  },
  "ayudaRoles": {
   "admin": "Configura Costes (ajustes y cifrado del fichero) y asigna sus roles.",
   "resp": "Carga las tasas y edita el presupuesto."
  },
  "registro": {
   "clave": "cos",
   "siempre": false
  },
  "exportaPaquete": false,
  "mensajes": {},
  "atienden": {},
  "trazas": {
   "prefijo": "cos",
   "objetos": {
    "paquete": "Paquete de trabajo (actividad de Planificación), p. ej. cos:A12"
   }
  },
  "resumen": "costes/resumen.json",
  "marcadores": [
   "costes/costes.json"
  ],
  "paquete": {
   "incluir": [
    "costes/**"
   ],
   "excluir": [
    "**/*.lock"
   ],
   "documentos": [
    "costes/costes.json"
   ]
  },
  "navegador": [],
  "ganchos": "js/motor.js",
  "publico": "js/publico.js",
  "demo": {
   "porCuenta": {
    "DEMO\\ana": [
     "admin"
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
  "id": "cuadro",
  "nombre": "Cuadro de mando",
  "descripcion": "Indicadores y alertas de todos los módulos del proyecto, para dirección (solo lectura).",
  "icono": "cubo",
  "entrada": "index.html",
  "tecla": "8",
  "datos": "cuadro",
  "tarjeta": {
   "puntos": [
    "Indicadores de Requisitos, V&V, Planificación, Calificación, Roadmap y Costes",
    "Alertas con enlace directo a cada objeto",
    "Solo lectura; se imprime en PDF"
   ]
  },
  "roles": {
   "admin": "admin",
   "rev": "rev"
  },
  "ayudaRoles": {
   "admin": "Configura el cuadro (umbrales) y asigna sus roles; ve también Costes.",
   "rev": "Dirección: consulta los indicadores y alertas de todos los módulos, Costes incluido (solo lectura)."
  },
  "registro": {
   "clave": "cmd",
   "siempre": false
  },
  "exportaPaquete": false,
  "mensajes": {},
  "atienden": {},
  "trazas": {
   "prefijo": "cmd",
   "objetos": {
    "cuadro": "El cuadro de mando del proyecto, cmd:cuadro"
   }
  },
  "resumen": null,
  "marcadores": [],
  "paquete": {
   "incluir": [],
   "excluir": [],
   "documentos": []
  },
  "navegador": [],
  "ganchos": "js/motor.js",
  "publico": "js/publico.js",
  "demo": {
   "porCuenta": {
    "DEMO\\ana": [
     "admin"
    ],
    "DEMO\\eva": [
     "rev"
    ],
    "DEMO\\mcastillo": [
     "rev"
    ]
   }
  },
  "nombresRoles": {
   "rev": "Dirección"
  },
  "soloLectura": true
 }
];
export default MODULOS;
