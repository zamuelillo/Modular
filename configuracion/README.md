# Configuración (Árbitro SWaP) · traída, sin activar

Traída de `zamuelillo/modular3` (último commit a9513bc) para que no se pierda al desecharlo. **No está activa**: Vértice
solo carga los módulos que tienen carpeta en `app/modulos/`, y esta no la tiene. No sale en la pantalla inicial, ni
en roles, trazas, Cuadro o paquete.

- `src/`, `build.mjs`, `tema-modular.mjs`, `test/`: el Árbitro, con sus pruebas propias (jsdom).
- `modulo/`: lo que irá en `app/modulos/configuracion/` (manifiesto, enlace con el motor, ganchos, API
  pública y CSS). Sus imports del motor existen en el motor actual.
- `manual.md`: su manual, que irá en `docs/manuales/configuracion.md`.
- `README-arbitro.md`: notas del código fuente original.

Construir y probar: `npm ci` y `node build.mjs` (genera `dist/swap.html` y `dist/modulo/index.html` y ejecuta las
pruebas; `--sin-pruebas` solo genera). `dist/` no se guarda en git.

## Para activarlo

1. Copiar `modulo/` a `app/modulos/configuracion/` y cambiar en `build.mjs` la salida `dist/modulo/index.html` por
   `../app/modulos/configuracion/index.html`; `node build.mjs`.
2. `python3 herramientas/indice-modulos.py` (índice de módulos) y `python3 herramientas/aplicar-csp.py`.
3. Mover `manual.md` a `docs/manuales/configuracion.md` (ajustando sus enlaces) y `python3 herramientas/manuales.py`.
4. Revisar contra el motor actual (se escribió para el de modular3): roles y demo del manifiesto, trazas `cfg:`,
   resumen para el Cuadro, frescura de datos; que Requisitos **atienda** los mensajes `limite` y `asignacion` (se declara en
   `atienden` de su `modulo.json`; hoy no se puede, porque el manifiesto no admite tipos de un módulo ausente); y añadirlo a `tests/e2e/modulos.test.mjs`.
5. `npm run pruebas`, `npm run e2e` y nota en `CAMBIOS.md`.
