# Vértice · Roadmap

Módulo **Roadmap** de Vértice: SinerMap (`zamuelillo/sinermap`) simplificado, sin costes ni exportación para IA.

- **Escenario**: familias de producto, nodos tecnológicos (core) y sus dependencias con criticidad, infraestructuras de ensayo, decisiones con punto de no retorno (PNR) y rutas alternativas, capacidades operativas e IOC por familia, efectos de cada ruta e incrementos del roadmap.
- **Vistas**: Cartera, Sinergias, Infraestructura, Decisiones, Capacidades, Roadmap, Grafos y Datos; vista ejecutiva; registro de impacto.
- **Simulación**: fecha de situación, fallos de nodo, retrasos de infraestructura y paso a COTS; el motor recalcula estados, decisiones forzadas, capacidades e IOC proyectado.

Dentro de Vértice:

- `js/sinermap.js`: la aplicación de SinerMap (sin costes); su capa de guardado usa el puente `window.ROADMAP`.
- `js/app.js`: proyecto activo, identidad, roles del registro común, cabecera, buscador, tutorial y buzón; el escenario se guarda en `<proyecto>/roadmap/roadmap.json` (documento con bloqueo y revisión del motor). Editan el Técnico, el Responsable y el Administrador; el Revisor y quien solo tiene lectura pueden simular, pero no se guarda.
- `js/publico.js` y `js/motor.js`: API pública, paquete `.vertice` y objetos trazables (`road:<familia|nodo|decisión>`).

Usa la tipografía y la paleta de Vértice, en claro y en oscuro.

Pendiente: que un fallo de V&V o un retraso de la PBS marquen el nodo tecnológico enlazado.
