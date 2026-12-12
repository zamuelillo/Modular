# Módulo Cuadro de mando

Creado con `herramientas/nuevo-modulo.py`. Añadirlo no ha tocado el motor: el motor lo conoce por su manifiesto.

| Fichero | Qué es |
| --- | --- |
| `modulo.json` | Manifiesto: nombre, icono y tecla de la pantalla inicial; carpeta de datos (`cuadro/`); dos roles estándar, Administrador y Revisor (que aquí se llama Dirección, por «nombresRoles»); clave en el registro de usuarios (`cmd`); prefijo de trazas (`cmd:`); paquete; ganchos y API pública |
| `index.html`, `js/app.js` | La página, con la cabecera, el buscador y el tutorial comunes |
| `js/publico.js` | API pública (solo lectura para los demás módulos); `cuadro/cuadro.json` guarda los umbrales |
| `js/bloques.js` | Cálculo de los bloques, las alertas agrupadas y los umbrales (sin DOM; `tests/motor/cuadro-bloques.test.mjs`) |
| `js/motor.js` | Ganchos para el motor: crear su parte del proyecto, demo, información y paquete |

Reglas: el módulo no lee las carpetas de otros; de otro módulo solo importa su `publico.js`. Para mensajes propios, decláralos en `mensajes` del manifiesto (`{ "tipo": { "nombre": "…", "para": "<id del módulo destino>" } }`) y, en el módulo destino, quién los atiende (`atienden`).

Después de cambiar `modulo.json`, ejecuta `python3 herramientas/indice-modulos.py`.
