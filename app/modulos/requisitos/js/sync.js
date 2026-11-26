/* =====================================================================
   Sincronización del almacén de Requisitos: el Sincronizador del motor
   (motor/almacen/documento.js) con el modelo de Requisitos y sus operaciones
   propias (decisiones, usuarios del almacén, configuración y registro).
   El estado de sincronización es independiente del estado del requisito y del estado VV.
   ===================================================================== */
import * as M from './modelo.js';
import { SincronizadorDocumento, LocalMemoria, sep, unir } from '../../../motor/almacen/documento.js';

export const FICHERO = 'requisitos.json';
export const BLOQUEO = 'requisitos.json.lock';
const MODELO = { aplicar: M.aplicar, sellar: M.sellar, migrarEsquema: M.migrarEsquema, documentoNuevo: M.documentoNuevo, op: M.op };

export class Sincronizador extends SincronizadorDocumento {
  constructor(opciones) { super({ ...opciones, modelo: MODELO, fichero: FICHERO, bloqueo: BLOQUEO }); }
  decidir(r, t, comentario) { return this.encolar(this.modelo.op('decision', { requisito: r.uid, rev: r.rev, de: t.de, a: t.a, rol: t.rol, comentario }, this.ident)); }
  usuario(objetivo, { nombre, roles, activo }) { return this.encolar(this.modelo.op('usuario', { objetivo, nombre, roles, activo }, this.ident)); }
  config(datos, proyecto) { return this.encolar(this.modelo.op('config', { base: M.clone(this.oficial?.config), datos: M.clone(datos), proyecto }, this.ident)); }
  evento(evento) { return this.encolar(this.modelo.op('registro', { evento }, this.ident)); }
}

export { LocalMemoria, sep, unir };
export const igual = M.igual;
