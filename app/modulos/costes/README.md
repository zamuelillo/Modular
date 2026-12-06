# Módulo Costes

Tarifas, presupuesto por actividad y (en fases siguientes) valor ganado y earned schedule, ligados a la EDT de
Planificación. Manual: `docs/manuales/costes.md`. Diseño: `docs/superpowers/specs/2026-12-06-costes-valor-ganado-design.md`.

| Fichero | Qué es |
| --- | --- |
| `modulo.json` | Manifiesto: tecla 7, datos en `costes/`, solo roles Administrador y Responsable, `"acceso": "rol"` (sin solo lectura), trazas `cos:`, resumen `costes/resumen.json` |
| `js/publico.js` | Documento `costes/costes.json` (bloqueo y revisión; en claro o cifrado) y lectura del resumen para otros módulos |
| `js/cifrado.js` | AES-GCM con clave PBKDF2 de la frase de paso |
| `js/tarifas.js` | CSV de tarifas, vigencias, tarifa vigente y carga sobre el catálogo |
| `js/edt.js` | EDT desde el resumen de Planificación (nodos y actividades) y partidas huérfanas |
| `js/presupuesto.js` | Importe de cada línea y BAC por actividad y nodo (en céntimos) |
| `js/resumen.js` | Resumen agregado para Dirección (sin tarifas ni líneas) |
| `js/vistas.js`, `js/app.js`, `index.html` | La página: Presupuesto, Tarifas y Ajustes |
| `js/motor.js` | Ganchos del motor: crear, información, demo y paquete |

Reglas: Costes no guarda fechas ni avance (los lee del resumen de Planificación) y Planificación no sabe nada de Costes.
Pruebas: `tests/costes/*.test.mjs` (lógica) y `tests/e2e/costes.test.mjs` (navegador).
