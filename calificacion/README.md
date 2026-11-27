# Vértice · Calificación

Módulo **Calificación** de Vértice (desde `zamuelillo/qualify`): propuesta y control de bases de calificación de sistemas aéreos no tripulados (segmento aire, segmento tierra, enlaces y carga/armamento), en ámbito militar y civil.

La aplicación está en `app/modulos/calificacion/` (página, estilos compilados y scripts). Dentro de Vértice usa el motor:

- **Proyecto y datos**: la carpeta del proyecto activo, `<proyecto>/calificacion/` (`catalogo.json`, `config.json`, `reglas.json` y `programas/<id>.json`, con su bloqueo de edición `programas/<id>.lock`), a través del io del motor (`js/store.js`, `MotorStore`), con la misma detección de conflictos que qualify.
- **Usuarios y roles**: el usuario es el del registro de usuarios del proyecto; editan el Técnico y el Responsable de Calificación, y el resto lo ve en solo lectura.
- **Interfaz común**: cabecera de Vértice (proyecto, estado de la carpeta, usuario y roles) con buscador (programas, elementos y requisitos normativos), tutorial y buzón (`js/vertice.js`), y el aspecto de Requisitos y V&V: pestañas, paleta, tipografía IBM Plex y componentes, en claro y oscuro. Los colores de Tailwind apuntan a las variables de Vértice (`tools/tailwind.config.js`).
- **Contrato**: `modulo.json`, ganchos (`js/motor.js`) y API pública (`js/publico.js`: programas y catálogo).

Las funciones de qualify se conservan: resumen, producto y base, matriz, baselines, catálogo, reglas, ajustes y documento de la base.

## Copiloto con IA local

El copiloto (borradores de justificación y revisión de la base) usa **solo un modelo de IA que se ejecuta en el propio equipo**, a través de un servidor compatible con la API de OpenAI: Ollama (`http://localhost:11434`), LM Studio (`http://localhost:1234`), llama.cpp o vLLM (`http://localhost:8080`). Modelos recomendados: **Qwen 3** (`qwen3:8b`, `qwen3:14b`) o **Gemma 3** (`gemma3:12b`, `gemma3:4b` en equipos modestos). Los datos no salen del equipo: no hay proveedores externos ni claves de API, y la política de seguridad de Vértice solo permite conexiones a `localhost`.

1. Instala Ollama y descarga un modelo: `ollama pull qwen3:8b`.
2. En la app de escritorio, permite las peticiones de Vértice: `OLLAMA_ORIGINS=http://tauri.localhost,tauri://localhost` (variable de entorno) y reinicia Ollama. Con LM Studio, activa CORS en su servidor local.
3. En Calificación › Ajustes › Copiloto IA local: actívalo, «Detectar modelos», elige uno y «Probar conexión».

## Estilos

Los estilos están precompilados en `app/modulos/calificacion/css/tailwind.css`. Si cambias clases de Tailwind en la página o en los scripts:

```
cd calificacion
npm install
npm run css
```
