# Vértice · Calificación

Módulo **Calificación** de Vértice (desde `zamuelillo/qualify`): propuesta y control de bases de calificación de sistemas aéreos no tripulados (segmento aire, segmento tierra, enlaces y carga/armamento), en ámbito militar y civil.

La aplicación está en `app/modulos/calificacion/` (página, estilos compilados y scripts). Dentro de Vértice usa el motor:

- **Proyecto y datos**: la carpeta del proyecto activo, `<proyecto>/calificacion/` (`catalogo.json`, `config.json`, `reglas.json` y `programas/<id>.json`, con su bloqueo de edición `programas/<id>.lock`), a través del io del motor (`js/store.js`, `MotorStore`), con la misma detección de conflictos que qualify.
- **Usuarios y roles**: el usuario es el del registro de usuarios del proyecto; editan el Técnico y el Responsable de Calificación, y el resto lo ve en solo lectura.
- **Interfaz común**: cabecera de Vértice (proyecto, estado de la carpeta, usuario y roles) con buscador (programas, elementos y requisitos normativos), tutorial y buzón (`js/vertice.js`), y el aspecto de Requisitos y V&V: pestañas, paleta, tipografía IBM Plex y componentes, en claro y oscuro. Los colores de Tailwind apuntan a las variables de Vértice (`tools/tailwind.config.js`).
- **Contrato**: `modulo.json`, ganchos (`js/motor.js`) y API pública (`js/publico.js`: programas y catálogo).

Las funciones de qualify se conservan: resumen, producto y base, matriz, baselines, catálogo, reglas, ajustes, documento de la base y copiloto IA opcional.

## Estilos

Los estilos están precompilados en `app/modulos/calificacion/css/tailwind.css`. Si cambias clases de Tailwind en la página o en los scripts:

```
cd calificacion
npm install
npm run css
```
