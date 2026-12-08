/* Cifrado opcional del fichero de costes (se activa en sus ajustes): AES-GCM de 256 bits con la clave derivada de una
   frase de paso (PBKDF2, SHA-256). La frase no se guarda en ningún sitio: sin ella el fichero no se puede leer.
   WebCrypto (navegador y Node ≥ 20). Sin dependencias del DOM. */
import { iteracionesValidas } from '../../../motor/seguridad.js';
export const FORMATO_CIFRADO = 'vertice-costes-cifrado';
const ITERACIONES = 310000;
const b64 = u8 => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
const error = (code, msg) => Object.assign(new Error(msg), { code });

async function clave(frase, sal, iteraciones) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(frase)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export const esSobre = o => !!o && typeof o === 'object' && o.formato === FORMATO_CIFRADO;

export async function cifrar(texto, frase) {
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await clave(frase, sal, ITERACIONES);
  const datos = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(texto)));
  return { formato: FORMATO_CIFRADO, alg: 'AES-GCM', kdf: { nombre: 'PBKDF2', hash: 'SHA-256', iteraciones: ITERACIONES, sal: b64(sal) }, iv: b64(iv), datos: b64(datos) };
}
/* Frase incorrecta (o sobre alterado): Error con code 'frase-incorrecta'. */
export async function descifrar(sobre, frase) {
  if (!esSobre(sobre)) throw error('no-cifrado', 'No es un fichero de costes cifrado');
  let it; try { it = iteracionesValidas(sobre.kdf?.iteraciones ?? ITERACIONES); } catch (e) { throw error('iteraciones', e.message); }
  try {
    const k = await clave(frase, deB64(sobre.kdf.sal), it);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(sobre.iv) }, k, deB64(sobre.datos)));
  } catch { throw error('frase-incorrecta', 'La frase de paso no es correcta'); }
}
