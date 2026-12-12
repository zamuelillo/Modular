# Vértice (Modular)

- Se trabaja en la rama `main`, en la línea **2.0.x**. La Configuración (Árbitro SWaP) de la 2.5 vive en otro repositorio (`zamuelillo/modular3`): no se trae aquí. El Cuadro de mando sí se trajo (2.0.34) y se mantiene aquí.
- **En cada fusión con main se sube el último número de la versión**: `node herramientas/subir-version.mjs` (cambia todos los ficheros que repiten la versión y convierte «Sin publicar» de `CAMBIOS.md` en la sección de la nueva versión). `tests/motor/version.test.mjs` comprueba que coinciden.
- Los cambios se anotan en `CAMBIOS.md`, en «Sin publicar».
- Pruebas: `npm run pruebas` (lógica) y `npm run e2e` (navegador).
- No se fuerza nunca un push. No se lanzan compilaciones de instaladores si no se piden.
