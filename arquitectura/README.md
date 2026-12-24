# Arquitectura · traída, sin activar

Traída de `zamuelillo/archi` (commit ba9d8b8). **No está activa**: Vértice solo carga los módulos que tienen carpeta en
`app/modulos/`, y esta no la tiene. No sale en la pantalla inicial, ni en roles, trazas, Cuadro o paquete.
**A partir de aquí se desarrolla en esta carpeta**, no en archi. Allí quedan los diseños y planes (`docs/superpowers/`).

- `manual.md`: manual de usuario, que irá en `docs/manuales/arquitectura.md`.
- `modulo/`: lo que irá en `app/modulos/arquitectura/` (cómo funciona, en `modulo/README.md`). Su tecla será la **A**.
- `tests/`: sus pruebas; irán en `tests/`.
- `probar.mjs`: copia Vértice a una carpeta temporal, activa allí el módulo y pasa las pruebas, sin tocar `app/`:
  `node arquitectura/probar.mjs` (lógica) y `node arquitectura/probar.mjs tests/e2e/arquitectura.test.mjs` (navegador).

## Consistencia entre Requisitos, Configuración y Arquitectura

Mapa: `consistencia.html` (se genera con archify desde `consistencia.architecture.json`).

| Tema | Cómo queda |
| --- | --- |
| Límites SWaP | Los fija el requisito y Configuración los asume. La variación que no cabe es una solicitud al requisito |
| Reparto por sistema | Lo decide el Trader; Requisitos y Arquitectura lo enseñan |
| Autonomía | Si está vinculada en Configuración, se reparte allí y sale de Presupuestos |
| Unidades | Convierte solo `app/motor/unidades.js` |
| Equipos | Los crea Arquitectura; el árbol de Configuración los trae con su traza (`cfg:` y `arq:`) |
| Decisiones | El CCB cita un ADR aceptado cuando su decisión cambia la arquitectura |
| Trazas | La ficha del requisito enseña los elementos de Arquitectura que lo cubren |

Los perfiles de rigor (qué impide aprobar y cerrar) están en `modulo/README.md`; diseño en `docs/superpowers/specs/2026-12-23-perfiles-de-rigor-design.md`.

La notación (UML o ArchiMate) y los enlaces a sus normas están en `modulo/README.md`; diseño en `docs/superpowers/specs/2026-12-24-notacion-uml-archimate-design.md`.

Diseño y plan: `docs/superpowers/specs/2026-12-23-consistencia-requisitos-configuracion-arquitectura-design.md` y el plan del mismo nombre.

## Para activarlo

1. Copiar `modulo/` a `app/modulos/arquitectura/` y `tests/` a `tests/`; añadir `tests/arquitectura/*.test.mjs` a `npm run pruebas`.
2. `python3 herramientas/indice-modulos.py` y `python3 herramientas/aplicar-csp.py`; mover `manual.md` a `docs/manuales/arquitectura.md` (ajustando sus enlaces) y `python3 herramientas/manuales.py`.
3. Activar también Configuración (`configuracion/README.md`) y que Requisitos atienda sus mensajes `limite` y `asignacion`.
   Con los dos módulos activados fallan hoy seis pruebas de `tests/motor/`: cuatro listas que hay que ampliar (`acceso`, `manifiestos`, dos,
   `modulos-fase5` y `proyecto`) y `escritorio-ambito`, porque Configuración imprime con `window.print()` y no con `imprimir()`.
4. `npm run pruebas`, `npm run e2e` y nota en `CAMBIOS.md`.
