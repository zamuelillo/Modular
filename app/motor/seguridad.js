/* =====================================================================
   Comprobaciones de seguridad comunes del motor (sin dependencias del DOM).
   Lo que llega de la carpeta compartida o de un paquete .vertice lo puede haber escrito cualquiera con acceso a esa
   carpeta, o quien fabricó el paquete: estas funciones deciden qué se puede escribir, abrir o exportar sin riesgo.
   ===================================================================== */

/* Ruta de un fichero dentro de la carpeta del proyecto: relativa y sin salir de ella (ni absoluta, ni unidad, ni barra
   invertida, ni segmentos vacíos, «.» o «..», ni caracteres de control). */
export const rutaSegura = r => typeof r === 'string' && r.length > 0 && r.length <= 400 && !/[\\:\u0000-\u001f]/.test(r)
  && r.split('/').every(s => s && s !== '.' && s !== '..');

/* Programas, guiones y accesos directos que el sistema ejecuta al abrirlos (Windows, macOS y Linux). */
const EJECUTABLES = new Set(['exe', 'bat', 'cmd', 'com', 'msi', 'msp', 'ps1', 'psm1', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'scr', 'pif', 'lnk', 'hta',
  'cpl', 'reg', 'jar', 'inf', 'gadget', 'appref-ms', 'application', 'msc', 'url', 'app', 'command', 'tool', 'sh', 'bash', 'zsh', 'csh', 'pkg', 'mpkg', 'dmg',
  'workflow', 'action', 'terminal', 'scpt', 'scptd', 'applescript', 'webloc', 'inetloc', 'fileloc', 'desktop', 'run', 'bin', 'out', 'elf', 'appimage', 'deb', 'rpm']);
export const esEjecutable = nombre => {
  const n = String(nombre || '').trim().replace(/[\\/]+$/, ''), base = n.split(/[\\/]/).pop() || '';
  const i = base.lastIndexOf('.'); return i > 0 && EJECUTABLES.has(base.slice(i + 1).toLowerCase());
};

/* ¿Se puede abrir este adjunto con su programa? Un fichero: dentro de la carpeta del proyecto y no ejecutable.
   Un enlace: web (http/https) o una ruta de red o de disco que no sea un ejecutable; la ruta se abre con un aviso
   que dice adónde va. → { ok, aviso } o { ok: false, motivo }. */
export function adjuntoAbrible(a) {
  if (!a || typeof a !== 'object') return { ok: false, motivo: 'Adjunto no válido' };
  if (a.tipo === 'enlace') {
    const u = String(a.url || '').trim();
    if (/^https?:\/\//i.test(u)) return { ok: true, aviso: null };
    if (/^[a-z][a-z0-9+.-]*:(?![\\/])|^(?![a-z]:[\\/])[a-z][a-z0-9+.-]*:/i.test(u) || /^file:/i.test(u)) return { ok: false, motivo: 'Solo se abren direcciones web (https://…) y rutas de red o de disco' };
    if (!/^(\\\\|[a-zA-Z]:[\\/]|\/)/.test(u)) return { ok: false, motivo: 'Solo se abren direcciones web (https://…) y rutas de red o de disco' };
    if (esEjecutable(u)) return { ok: false, motivo: 'Por seguridad no se abren programas ni guiones desde un adjunto' };
    return { ok: true, aviso: `Se abrirá ${u} con su programa.` };
  }
  if (!rutaSegura(a.ruta)) return { ok: false, motivo: 'La ruta del adjunto sale de la carpeta del proyecto' };
  if (esEjecutable(a.ruta) || esEjecutable(a.nombre)) return { ok: false, motivo: 'Por seguridad no se abren programas ni guiones desde un adjunto' };
  return { ok: true, aviso: null };
}

/* Celda de CSV: un texto que empieza por = + - @ tabulador o retorno se escribe precedido de «'» para que la hoja de
   cálculo no lo tome por una fórmula (los números se dejan tal cual); se entrecomilla si lleva el separador, comillas o saltos. */
export function celdaCsv(v, sep = ';') {
  if (v == null) return '';
  let s = String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/* Al leer un CSV propio: quita la «'» que puso celdaCsv delante de = + - @ (así importar lo exportado da lo mismo). */
export const celdaLeida = v => { const s = String(v ?? ''); return /^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s; };

/* Iteraciones de PBKDF2 leídas de un fichero cifrado: un fichero manipulado podría pedir millones de millones
   (bloquea la aplicación) o muy pocas. */
export function iteracionesValidas(n) {
  if (!Number.isInteger(n) || n < 100000 || n > 10000000) throw new Error('El fichero cifrado pide un número de iteraciones no válido');
  return n;
}
