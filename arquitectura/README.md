# Arquitectura · traída, sin activar

Traída de `zamuelillo/archi` (commit ba9d8b8). **No está activa**: Vértice solo carga los módulos que tienen carpeta en
`app/modulos/`, y esta no la tiene. No sale en la pantalla inicial, ni en roles, trazas, Cuadro o paquete.
**A partir de aquí se desarrolla en esta carpeta**, no en archi. Allí quedan los diseños y planes (`docs/superpowers/`).

- `modulo/`: lo que irá en `app/modulos/arquitectura/` (cómo funciona, en `modulo/README.md`). Igual que en archi, salvo la
  tecla: **9**, porque la 2 es de V&V y la 6 de Configuración.
- `tests/`: sus pruebas; irán en `tests/`.
- `probar.mjs`: copia Vértice a una carpeta temporal, activa allí el módulo y pasa las pruebas, sin tocar `app/`:
  `node arquitectura/probar.mjs` (lógica) y `node arquitectura/probar.mjs tests/e2e/arquitectura.test.mjs` (navegador).

## Por hacer: consistencia entre Requisitos, Configuración y Arquitectura

| # | Tema | Hoy | Propuesta, por decidir |
| --- | --- | --- | --- |
| 1 | Límite SWaP global | Está en el requisito con SWaP activado y, a mano o por CSV, en Configuración (masa máxima, volumen, margen eléctrico) | Lo fija el requisito y el Trader lo asume. La variación que no cabe es una solicitud al requisito |
| 2 | Reparto SWaP por sistema | Está en el «asignado» de los requisitos hijos y, aparte, en el Trader. Configuración publica sus asignaciones y nadie las recoge | Lo decide el Trader; Requisitos y Arquitectura lo enseñan |
| 3 | Unidades | Por defecto kg, L y W en Requisitos; g, m³ y W/Wh en Configuración | Conversión en un solo sitio |
| 4 | Equipos | El árbol de Configuración y los recursos de Arquitectura son listas distintas, sin enlace | Decidir quién crea el equipo y enlazar los dos (`cfg:` y `arq:`) |
| 5 | Decisiones | Configuración numera las suyas (D-001, CCB o L1) y Arquitectura tiene ADR | Decidir cuáles exigen un ADR y cómo se citan |
| 6 | Autonomía | Es un límite de Configuración y también un requisito que Arquitectura deja repartir | Decidir en qué módulo se reparte |
| 7 | Requisito de una prueba | En Configuración es texto libre | Referencia al requisito (`req:`) |
| 8 | API de Requisitos | Presupuestos importa `ears.js` y `modelo.js`, que son internos; Modular solo permite `publico.js` | Que Requisitos publique los límites y el crecimiento por madurez |
| 9 | Trazas en la ficha del requisito | No enseña qué elementos de Arquitectura lo cubren | Añadir `arquitectura` al `con` del panel en `v-requisitos.js` |

El manual de Configuración describe el camino contrario al del punto 1 (Configuración decide y Requisitos refleja) y habrá que corregirlo.

Diseño y plan: `docs/superpowers/specs/2026-12-23-consistencia-requisitos-configuracion-arquitectura-design.md` y el plan del mismo nombre.

## Para activarlo

1. Copiar `modulo/` a `app/modulos/arquitectura/` y `tests/` a `tests/`; añadir `tests/arquitectura/*.test.mjs` a `npm run pruebas`.
2. `python3 herramientas/indice-modulos.py` y `python3 herramientas/aplicar-csp.py`; escribir su manual en `docs/manuales/` y `python3 herramientas/manuales.py`.
3. Con el módulo activado fallan hoy cinco pruebas de `tests/motor/`: cuatro listas que hay que ampliar (`acceso`, `manifiestos`,
   `modulos-fase5` y `proyecto`) y la del punto 8 (`manifiestos`).
4. `npm run pruebas`, `npm run e2e` y nota en `CAMBIOS.md`.
