#!/usr/bin/env python3
"""Crea un módulo nuevo de Vértice en app/modulos/<id>/ y regenera el índice de módulos. No toca el motor.

Uso:
  python3 herramientas/nuevo-modulo.py <id> --nombre "Planificación" [--prefijo plan] [--tecla 3]
          [--icono calendario] [--descripcion "…"] [--datos <carpeta>] [--raiz <carpeta app>]

Lo que se crea (un módulo que funciona tal cual y se amplía después):
  modulo.json      manifiesto: nombre, icono, tecla, carpeta de datos, roles y su gestor, clave en el registro,
                   trazas, resumen público, paquete, ganchos y API pública
  index.html       página del módulo con la cabecera, el buscador y el tutorial comunes
  js/app.js        la página: proyecto activo, tus roles y una lista de elementos guardada en <datos>/<id>.json
                   (documento único con bloqueo y revisión, del almacén del motor)
  js/motor.js      ganchos para el motor: crear su parte del proyecto, demo, información y paquete
  js/publico.js    API pública (solo lectura) para otros módulos
  README.md
Iconos disponibles: documento, verificacion, calendario, escudo, arbol, cubo.
"""
import argparse, json, pathlib, re, subprocess, sys

AQUI = pathlib.Path(__file__).resolve().parent
ap = argparse.ArgumentParser(description='Crea un módulo nuevo de Vértice')
ap.add_argument('id'); ap.add_argument('--nombre', required=True); ap.add_argument('--prefijo'); ap.add_argument('--tecla')
ap.add_argument('--icono', default='cubo'); ap.add_argument('--descripcion'); ap.add_argument('--datos')
ap.add_argument('--raiz', default=str(AQUI.parent / 'app'))
a = ap.parse_args()

if not re.fullmatch(r'[a-z][a-z0-9-]{1,30}', a.id): sys.exit('El id debe ir en minúsculas, sin espacios (p. ej. planificacion)')
RAIZ = pathlib.Path(a.raiz); MODS = RAIZ / 'modulos'; DIR = MODS / a.id
if DIR.exists(): sys.exit(f'Ya existe {DIR}')
existentes = [json.loads(f.read_text(encoding='utf-8')) for f in MODS.glob('*/modulo.json')]
prefijo = a.prefijo or re.sub(r'[^a-z]', '', a.id)[:6]
datos = a.datos or a.id
clave = prefijo   # clave del módulo en el registro de usuarios (u[clave] = roles): corta y única, como el prefijo
if not re.fullmatch(r'[a-z]+', prefijo): sys.exit('El prefijo de trazas solo lleva letras minúsculas')
ocupado = lambda k, v: any((m.get(k) if k != 'prefijo' else m.get('trazas', {}).get('prefijo')) == v for m in existentes)
if ocupado('prefijo', prefijo): sys.exit(f'El prefijo «{prefijo}» ya lo usa otro módulo: elige otro con --prefijo')
if ocupado('datos', datos): sys.exit(f'La carpeta de datos «{datos}» ya la usa otro módulo: elige otra con --datos')
if any(m.get('registro', {}).get('clave') == clave for m in existentes): sys.exit(f'La clave de registro «{clave}» ya la usa otro módulo')
teclas = {str(m.get('tecla')) for m in existentes}
tecla = a.tecla or next(str(i) for i in range(1, 10) if str(i) not in teclas)
if tecla in teclas: sys.exit(f'La tecla {tecla} ya la usa otro módulo')
nombre = a.nombre.strip(); desc = a.descripcion or f'Módulo {nombre} del proyecto.'
fichero = f'{a.id}.json'

manifiesto = {
  "formato": "vertice-modulo", "version": 3, "id": a.id, "nombre": nombre, "descripcion": desc, "icono": a.icono,
  "entrada": "index.html", "tecla": tecla, "datos": datos,
  "tarjeta": {"puntos": [f"Elementos de {nombre} en la carpeta del proyecto", "Roles propios en el registro común", "Mensajes y trazas con los demás módulos"]},
  "roles": {"admin": "admin", "resp": "resp", "tec": "tec", "rev": "rev"},
  "ayudaRoles": {"admin": f"Configura {nombre} y asigna sus roles.", "resp": f"Aprueba y da la conformidad de {nombre}.", "tec": "Crea y edita los elementos.", "rev": "Revisa los elementos."},
  "registro": {"clave": clave, "siempre": False},
  "exportaPaquete": False,
  "mensajes": {}, "atienden": {},
  "trazas": {"prefijo": prefijo, "objetos": {"elemento": f"Elemento de {nombre}, p. ej. {prefijo}:E-1"}},
  "resumen": None,
  "marcadores": [f"{datos}/{fichero}"],
  "paquete": {"incluir": [f"{datos}/**"], "excluir": ["**/*.lock"], "documentos": [f"{datos}/{fichero}"]},
  "navegador": [],
  "ganchos": "js/motor.js", "publico": "js/publico.js",
  "demo": {"porCuenta": {"DEMO\\ana": ["admin"]}},
}

# Política de seguridad de contenido común (app/motor/politica-seguridad.txt; herramientas/aplicar-csp.py)
CSP = ' '.join((AQUI.parent / 'app' / 'motor' / 'politica-seguridad.txt').read_text(encoding='utf-8').split())
INDEX = f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{CSP}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vértice · {nombre}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../../motor/comun.css">
<link rel="stylesheet" href="../../motor/interfaz/interfaz.css">
</head>
<body class="pagina">
<header class="top" id="cab"></header>
<main id="main"><p class="muted">Cargando…</p></main>
<div id="toast" role="status" hidden></div>
<script type="module" src="js/app.js"></script>
</body>
</html>
'''

APP = f'''/* {nombre}: página del módulo. Usa del motor el proyecto activo, la identidad y el registro de usuarios,
   el almacén (documento único con bloqueo) y la interfaz común (cabecera, buscador y tutorial). */
import * as PR from '../../../motor/proyecto.js';
import {{ montarCabecera }} from '../../../motor/interfaz/cabecera.js';
import {{ abrirBuscador }} from '../../../motor/interfaz/buscador.js';
import {{ crearTutorial }} from '../../../motor/interfaz/tutorial.js';
import {{ crearBuzon }} from '../../../motor/buzon.js';
import * as MEN from '../../../motor/mensajes.js';
import {{ leer, guardar }} from './publico.js';

const ID = '{a.id}', NOMBRE = {json.dumps(nombre, ensure_ascii=False)};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }}[c]));
const toast = m => {{ const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500); }};
const X = {{ io: null, ident: null, P: '', R: null, doc: null, mensajes: [] }};
const INICIO = '../../inicio.html?elegir';
const IR_A = [{{ titulo: 'Pantalla inicial', sub: 'Proyecto, usuario y módulos', href: INICIO }}, {{ titulo: 'Usuarios y roles', sub: 'Registro de usuarios del proyecto', href: '../../usuarios.html?volver=modulos/' + ID + '/index.html' }}];

const roles = () => PR.rolesEn(X.R, X.ident.cuenta, ID);
const puedeEditar = () => roles().length > 0;
const buscar = q => (X.doc?.elementos || []).filter(e => !q || (e.id + ' ' + e.titulo).toLowerCase().includes(q.toLowerCase())).map(e => ({{ id: e.id, titulo: e.titulo, sub: 'Elemento', abrir: () => document.getElementById('e-' + e.id)?.scrollIntoView({{ block: 'center' }}) }}));
let tutorial = null;
const ITINERARIOS = [{{ id: 'basico', titulo: 'Primeros pasos', desc: 'La cabecera común, tus roles y los elementos del módulo.', pasos: [
  {{ t: 'Bienvenido a ' + NOMBRE, x: 'Este módulo usa la cabecera, el buscador y el tutorial comunes de Vértice.' }},
  {{ t: 'Tus roles', x: 'Aquí ves tus roles en este módulo (Administrador, Responsable, Técnico o Revisor). Los asigna su administrador en la pantalla inicial.', sel: '#mis-roles' }},
  {{ t: 'Elementos', x: 'Los elementos se guardan en la carpeta del proyecto con bloqueo y revisión.', sel: '#lista' }},
  {{ t: 'Buscar', x: 'Pulsa «Buscar» o Ctrl K para encontrar un elemento.', sel: '#vx-buscar' }}] }}];

async function iniciar() {{
  X.io = await PR.abrirIo(PR.ESCRITORIO ? null : PR.identidadDemo()); X.ident = await PR.identidad(X.io); X.P = await PR.carpetaProyecto(X.io);
  if (!PR.ESCRITORIO) await PR.asegurarDemo(X.io, X.P);
  const cab = montarCabecera($('#cab'), {{ modulo: NOMBRE, perfil: INICIO,
    buscar: () => abrirBuscador({{ placeholder: 'Buscar elementos de ' + NOMBRE + '…', buscar, irA: IR_A }}),
    tutorial: () => (tutorial ||= crearTutorial({{ modulo: NOMBRE, intro: 'Visitas guiadas por el módulo.', itinerarios: ITINERARIOS, clave: 'tutorial-' + ID }})).abrirLista() }});
  const buzon = crearBuzon({{ perfil: ID, io: () => X.io, P: () => X.P, ident: () => X.ident, nombre: () => PR.nombreDe(X.R, X.ident.cuenta, X.ident.usuario), mensajes: () => X.mensajes, enlaces: () => [],
    conRol: () => roles().length > 0, recargar: cargar, toast, claseBoton: 'btn sm' }});
  cab.ponerBuzon(buzon.boton);
  await cargar(); buzon.actualizar();
}}
async function cargar() {{
  X.R = await PR.leerRegistro(X.io, X.P).catch(() => null);
  X.doc = await leer(X.io, X.P);
  X.mensajes = await MEN.leerMensajes(X.io, X.P).catch(() => []);
  pintar();
}}
function pintar() {{
  const rs = roles();
  $('#main').innerHTML = `<div class="card"><h2>${{esc(NOMBRE)}}</h2>
      <p class="muted small" style="margin:0">Proyecto <span class="mono">${{esc(X.P)}}</span> · datos en <span class="mono">${{esc(X.P)}}/{datos}/{fichero}</span>${{X.doc ? ` · revisión ${{X.doc.revision}}` : ''}}</p>
      <div id="mis-roles">${{rs.length ? rs.map(r => `<span class="rol">${{esc(PR.nombreRol(X.R, ID, r))}}</span>`).join('') : '<span class="muted small">Sin rol en este módulo: solo lectura (puedes comentar en el buzón).</span>'}}</div></div>
    <div class="card" id="lista"><h3>Elementos</h3>
      ${{(X.doc?.elementos || []).map(e => `<div class="row" id="e-${{esc(e.id)}}"><b class="mono">${{esc(e.id)}}</b><span>${{esc(e.titulo)}}</span><span class="muted small">${{esc(e.por || '')}}</span></div>`).join('') || '<p class="muted">Todavía no hay elementos.</p>'}}
      ${{puedeEditar() ? '<div class="row"><input class="inp" id="nuevo" placeholder="Título del elemento" style="max-width:360px"><button class="btn primary" id="anadir">Añadir</button></div>' : ''}}</div>`;
  const b = $('#anadir'); if (b) b.onclick = async () => {{
    const t = $('#nuevo').value.trim(); if (!t) return;
    b.disabled = true;
    try {{ await guardar(X.io, X.P, X.ident, d => {{ const n = (d.elementos || []).length + 1; d.elementos = [...(d.elementos || []), {{ id: 'E-' + n, titulo: t, por: X.ident.cuenta, ts: new Date().toISOString() }}]; }}); toast('Elemento añadido'); await cargar(); }}
    catch (e) {{ b.disabled = false; toast(e.message); }}
  }};
}}
iniciar().catch(e => {{ console.error(e); $('#main').innerHTML = `<div class="note err">No se pudo iniciar: ${{esc(e.message)}}</div>`; }});
setInterval(() => {{ if (!document.hidden && X.io) leer(X.io, X.P).then(d => {{ if ((d?.revision || 0) !== (X.doc?.revision || 0)) cargar(); }}).catch(() => {{ }}); }}, 5000);
'''

PUBLICO = f'''/* API pública de {nombre} para los demás módulos (y para su propia página).
   {datos}/{fichero}: documento único con bloqueo y revisión ({{ formato, revision, elementos: [{{ id, titulo, por, ts }}] }}).
   Los demás módulos solo leen. Sin dependencias del DOM. */
import {{ carpetaDatos }} from '../../../motor/modulos.js';
import {{ conBloqueo }} from '../../../motor/almacen/documento.js';

export const FORMATO = 'vertice-{a.id}';
const F = '{fichero}', L = F + '.lock';
const dir = P => carpetaDatos(P, '{a.id}');
export const documentoVacio = () => ({{ formato: FORMATO, version: 1, revision: 0, elementos: [] }});
/* El documento oficial (null si el proyecto aún no tiene la parte de {nombre}). */
export async function leer(io, P) {{ const l = await io.leer(dir(P) + '/' + F); if (!l) return null; try {{ const d = JSON.parse(l.texto); return d.formato === FORMATO ? d : null; }} catch {{ return null; }} }}
/* Solo {nombre}: cambia el documento con bloqueo y publicación condicionada a la revisión. */
export async function guardar(io, P, ident, cambio) {{
  return conBloqueo(io, dir(P), L, ident, async token => {{
    const actual = await leer(io, P), d = actual ? JSON.parse(JSON.stringify(actual)) : documentoVacio();
    await cambio(d); d.revision = (actual?.revision || 0) + 1; d.actualizado = new Date().toISOString(); d.publicadoPor = {{ cuenta: ident.cuenta, sello: token }};
    await io.publicar(dir(P), F, L, token, actual?.revision ?? 0, JSON.stringify(d, null, 1), 50);
    return d;
  }}, {{ mensaje: t => `{nombre} está ocupado por ${{t?.cuenta || 'otro equipo'}}; inténtalo de nuevo` }});
}}
'''

GANCHOS = f'''/* Ganchos de {nombre} para el motor (motor/modulos.js los llama por el manifiesto). Sin dependencias del DOM. */
import {{ leer, guardar, FORMATO }} from './publico.js';

/* Proyecto nuevo: el documento vacío (revisión 1). */
export async function crear(io, P, ident) {{ if (!await leer(io, P)) await guardar(io, P, ident, () => {{ }}); return null; }}
export async function info(io, P) {{ const d = await leer(io, P); return d ? {{ hay: true, revision: d.revision }} : {{ hay: false }}; }}
/* Demostración en el navegador: el documento vacío si falta. */
export async function sembrarDemo(io, P, usuarios) {{ if (await leer(io, P)) return false; await guardar(io, P, usuarios[0], () => {{ }}); return true; }}
export function comprobarPaquete(por) {{
  const f = por('{datos}/{fichero}'); let d = null; try {{ d = f && JSON.parse(f.texto); }} catch {{ }}
  if (f && (!d || d.formato !== FORMATO)) return {{ problemas: ['{datos}/{fichero} no es un documento de {nombre}'] }};
  return {{ problemas: [], texto: d ? `${{(d.elementos || []).length}} elementos de {nombre}` : '' }};
}}
'''

README = f'''# Módulo {nombre}

Creado con `herramientas/nuevo-modulo.py`. Añadirlo no ha tocado el motor: el motor lo conoce por su manifiesto.

| Fichero | Qué es |
| --- | --- |
| `modulo.json` | Manifiesto: nombre, icono y tecla de la pantalla inicial; carpeta de datos (`{datos}/`); los cuatro roles estándar (Administrador, Responsable, Técnico, Revisor); clave en el registro de usuarios (`{clave}`); prefijo de trazas (`{prefijo}:`); paquete; ganchos y API pública |
| `index.html`, `js/app.js` | La página, con la cabecera, el buscador y el tutorial comunes |
| `js/publico.js` | API pública (solo lectura para los demás módulos) |
| `js/motor.js` | Ganchos para el motor: crear su parte del proyecto, demo, información y paquete |

Reglas: el módulo no lee las carpetas de otros; de otro módulo solo importa su `publico.js`. Para mensajes propios, decláralos en `mensajes` del manifiesto (`{{ "tipo": {{ "nombre": "…", "para": "<id del módulo destino>" }} }}`) y, en el módulo destino, quién los atiende (`atienden`).

Después de cambiar `modulo.json`, ejecuta `python3 herramientas/indice-modulos.py`.
'''

(DIR / 'js').mkdir(parents=True)
(DIR / 'modulo.json').write_text(json.dumps(manifiesto, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
(DIR / 'index.html').write_text(INDEX, encoding='utf-8')
(DIR / 'js' / 'app.js').write_text(APP, encoding='utf-8')
(DIR / 'js' / 'publico.js').write_text(PUBLICO, encoding='utf-8')
(DIR / 'js' / 'motor.js').write_text(GANCHOS, encoding='utf-8')
(DIR / 'README.md').write_text(README, encoding='utf-8')
subprocess.run([sys.executable, str(AQUI / 'indice-modulos.py'), '--raiz', str(RAIZ)], check=True)
print(f'Módulo «{nombre}» creado en {DIR} (tecla {tecla}, datos {datos}/, trazas {prefijo}:, registro {clave})')
