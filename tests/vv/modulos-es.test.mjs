// Fase 6: V&V son módulos ES. Se cargan de verdad en Node (con un DOM mínimo): todos los nombres que importa cada módulo
// existen, se evalúan sin errores en el orden del módulo central y el estado se comparte entre módulos (accesos vivos).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path"; import { webcrypto } from "node:crypto";
const JS = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../app/modulos/vv/js");

test("V&V como módulos ES: enlazan, se evalúan y publican sus nombres en window", async () => {
  const store = new Map(), el = () => ({ innerHTML: "", textContent: "", hidden: false, className: "", style: {}, value: "", dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, appendChild() {}, replaceWith() {}, replaceChildren() {}, focus() {}, closest: () => null, setAttribute() {}, getAttribute: () => null });
  Object.assign(globalThis, { window: globalThis, self: globalThis, scrollTo() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    location: { hash: "", search: "", href: "" }, history: { replaceState() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }),
    document: { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [], createElement: () => el(), addEventListener() {}, head: el(), body: el(), documentElement: el(), activeElement: null } });
  if (!globalThis.crypto) globalThis.crypto = webcrypto;
  // El arranque programa sondeos (carpeta, mensajes): sus temporizadores no retienen a Node, para que la prueba termine.
  for (const k of ["setTimeout", "setInterval"]) { const o = globalThis[k]; globalThis[k] = (...a) => { const t = o(...a); t?.unref?.(); return t; }; }
  const orden = [...fs.readFileSync(path.join(JS, "vv.js"), "utf8").matchAll(/export \* from '\.\/([^']+)'/g)].map(m => m[1]);
  const clasicos = fs.readdirSync(JS).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
  assert.deepEqual(orden.filter(f => f !== "enlace-motor.js").sort(), clasicos, "el módulo central reexporta todos los módulos numerados");
  assert.equal(orden[0], "enlace-motor.js", "el enlace con el motor se evalúa antes que nada");
  const vv = await import(path.join(JS, "vv.js"));
  // Estado compartido: S es del módulo de estado y window.S lo lee en vivo; set_S lo cambia para todos
  assert.equal(typeof vv.S, "object"); assert.equal(window.S, vv.S);
  const otro = { ...vv.S, nombre: "otro" }; vv.set_S(otro);
  assert.equal(vv.S, otro); assert.equal(window.S, otro);
  window.S = vv.DB.proyectos[0]; assert.equal(vv.S, vv.DB.proyectos[0], "window.S = … usa set_S");
  assert.throws(() => { window.UI = {}; }, /solo se reasigna en su módulo/);
  // En window solo el estado y las acciones que leen las pruebas (globales.js): el HTML usa acciones delegadas, no window
  const { GLOBALES } = await import(path.join(JS, "globales.js"));
  for (const f of ["renderAll", "compute", "select", "closeDrawer"]) assert.equal(typeof window[f], "function", f);
  for (const f of ["go", "openModal", "saveTest", "vincResumen", "ETQ_ST", "execHash"]) assert.equal(window[f], undefined, f + " no se publica");
  assert.ok(GLOBALES.size <= 12, "lista acotada: " + GLOBALES.size);
  // El motor se usa importándolo, sin puente en window
  assert.equal(window.VINCULO, undefined); assert.equal(window.MOTOR, undefined);
  assert.equal(typeof vv.VINCULO.PR.leerRegistro, "function"); assert.equal(vv.vincV(), vv.VINCULO);
  // Ningún módulo usa ya scripts clásicos
  assert.ok(!/<script src="js\/\d/.test(fs.readFileSync(path.join(JS, "../index.html"), "utf8")));
});
