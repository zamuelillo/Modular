# Requisitos: importar requisitos nuevos por CSV

**Fecha:** 9 de diciembre de 2026 · **Estado:** aprobado

## Por qué

Hay requisitos que no vienen de DOORS (de un cliente, de una hoja de trabajo) y hoy solo se pueden dar de alta uno a uno. Se quieren cargar en bloque con un CSV y que, una vez dentro, sean requisitos como los creados en el módulo.

## Qué

- La pestaña de Ajustes «Importar de DOORS» pasa a **«Importar CSV»**, con dos opciones: **Requisitos nuevos** y **De DOORS** (esta sin cambios).
- **Descargar plantilla**: CSV para Excel (`;`, UTF-8 con BOM) con `Texto*; Sistema*; Nivel*; Título; Tipo; Padre; Métodos; Justificación; Notas` y dos filas de ejemplo con sistemas reales del proyecto.
- Columnas reconocidas por nombre (con o sin `*`, con o sin tildes, en español o inglés); si no, se asignan a mano.
- Cada fila entra en estado **Propuesto**, con quien importa como autor, ID normal de Vértice, texto leído como EARS si encaja, y un plan de V&V «No probado» por cada método de «Métodos» (T, A, I, D, S o su nombre).
- **Quién importa:** Técnico (autor), Responsable (autoridad) y Administrador.
- **Vista previa** fila a fila con errores (falta texto, sistema o nivel desconocido, padre inexistente) y avisos (tipo o método desconocido, que se ignoran; **posible duplicado** si ya hay un requisito con el mismo texto en el mismo sistema o se repite en el fichero). Todo o nada. Informe descargable en CSV.
- Sin reimportación: no hay ID externo; volver a cargar crea requisitos nuevos (de ahí el aviso de duplicado).
- **Registro:** una entrada por requisito creado (importación CSV, fichero) y una de la importación.

## Enfoques

1. *Reutilizar el importador de DOORS* — descartado: marca los requisitos como gestionados por DOORS (aprobados, no editables).
2. *Módulo propio `csv-nuevos.js` que comparte la lectura de CSV con DOORS* — elegido.

## Decisiones del constructor

- La pestaña mantiene su clave interna `doors`; la opción por defecto es «Requisitos nuevos».
- El padre se da por ID de Vértice de un requisito existente no eliminado; fase y MOC de los planes: primera fase del proyecto y MOC4, como en DOORS.
