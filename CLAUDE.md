# Vértice (Modular)

- Se trabaja en la rama `main`, en la línea **2.0.x**.
- `zamuelillo/modular3` **no se continúa**: no se desarrolla allí. El Cuadro de mando ya se trajo (2.0.34) y la Configuración (Árbitro SWaP) está traída **sin activar** en `configuracion/` (fuera de `app/modulos`; cómo activarla en `configuracion/README.md`). Cuando se active, modular3 se desechará.
- Arquitectura está traída de `zamuelillo/archi` **sin activar** en `arquitectura/` y se desarrolla aquí. Pruebas: `node arquitectura/probar.mjs`. Lo pendiente con Requisitos y Configuración, en `arquitectura/README.md`.
- Planificación solo existe como módulo de Vértice (`planificacion/` → `app/modulos/planificacion/index.html`): sin web independiente ni app de escritorio propia.
- **En cada fusión con main se sube el último número de la versión**: `node herramientas/subir-version.mjs` (cambia todos los ficheros que repiten la versión y convierte «Sin publicar» de `CAMBIOS.md` en la sección de la nueva versión). `tests/motor/version.test.mjs` comprueba que coinciden.
- Los cambios se anotan en `CAMBIOS.md`, en «Sin publicar».
- Pruebas: `npm run pruebas` (lógica) y `npm run e2e` (navegador, en paralelo); `npm run e2e:humo` es el grupo rápido.
- No se fuerza nunca un push. No se lanzan compilaciones de instaladores si no se piden.
