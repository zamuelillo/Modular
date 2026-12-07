/* Requisitos del proyecto de presentación, escritos como los escribe el propio módulo (Sincronizador, igual que su
   demo): sistemas, requisitos con su plan de verificación, flujo de decisiones hasta Aprobado, línea base LB-CDR y el
   cambio posterior del requisito estrella (nueva revisión y vuelta a aprobar). */
import * as PR from '../../../app/motor/proyecto.js';
import * as M from '../../../app/modulos/requisitos/js/modelo.js';
import * as BL from '../../../app/modulos/requisitos/js/baselines.js';
import { Sincronizador, LocalMemoria } from '../../../app/modulos/requisitos/js/sync.js';
import { carpetaAlmacen } from '../../../app/modulos/requisitos/js/publico.js';
import { IoSimulado } from '../../../app/motor/almacen/io.js';
import { irA, dia } from '../reloj.mjs';

const MOC = { T: 4, D: 6, A: 2, I: 7 };
const PASOS = [['En progreso', 'Propuesto', 'autor', 'a'], ['Propuesto', 'En revisión', 'validador', 'l'], ['En revisión', 'Aceptado', 'validador', 'l'], ['Aceptado', 'Aprobado', 'autoridad', 'e']];

export async function construir(io, P, H) {
  const [ana, luis, eva] = PR.DEMO_USUARIOS, d = n => dia(H.fechaRef, n);
  const mk = u => { const s = new Sincronizador({ io: new IoSimulado(io.kv, { ident: u }), local: new LocalMemoria(), ident: u, carpeta: P }); s.programar = () => { }; return s; };
  irA(d(-180));
  const a = mk(ana); await a.iniciar();
  await a.crearAlmacen({ nombre: H.proyecto.nombre, codigo: H.proyecto.codigo, nombreUsuario: ana.nombre });
  await a.usuario(luis.cuenta, { nombre: luis.nombre, roles: ['autor', 'validador'], activo: true });
  await a.usuario(eva.cuenta, { nombre: eva.nombre, roles: ['autoridad'], activo: true });
  await a.usuario(ana.cuenta, { nombre: ana.nombre, roles: ['admin', 'autor', 'validador'], activo: true });
  const S = {}; for (const s of H.sistemas) { S[s.codigo] = M.sistemaNuevo({ codigo: s.codigo, nombre: s.nombre, padre: s.padre ? S[s.padre].uid : null }); await a.guardar('sistemas', S[s.codigo]); }
  await a.publicar();
  irA(d(-170));
  const R = {}, act = id => H.vv.find(x => x.requisitos.includes(id));
  for (const h of H.requisitos) {
    const crit = h.criterio ? { nombre: h.criterio.nombre } : undefined;
    const r = M.requisitoNuevo(a.vista, { id: h.id, sistema: S[h.sistema].uid, nivel: h.nivel, padre: h.padre ? R[h.padre].uid : null, cuenta: ana.cuenta,
      titulo: h.titulo, texto: h.texto, tipo: h.criterio ? 'PRE' : 'FUN', ...(crit ? { criterio: crit } : {}) });
    R[h.id] = r; await a.guardar('requisitos', r);
    await a.guardar('planesVV', M.planNuevo({ requisito: r.uid, cuenta: ana.cuenta, metodo: h.metodo, moc: MOC[h.metodo], fase: h.nivel === 'L0' ? 'Cualificación' : 'Desarrollo', estrategia: act(h.id)?.nombre || '' }));
  }
  await a.publicar();
  const s = { a, l: mk(luis), e: mk(eva) }; await s.l.iniciar(); await s.e.iniciar();
  const aprobar = async (ids, comentario) => {
    for (const [de, aE, rol, k] of PASOS) {
      const x = s[k]; await x.refrescar();
      for (const id of ids) { const r = x.vista.requisitos[R[id].uid]; if (r.estado === de) await x.decidir(r, { de, a: aE, rol }, aE === 'Aprobado' ? comentario : ''); }
      await x.publicar();
    }
  };
  irA(d(-150)); await aprobar(H.requisitos.filter(r => r.nivel === 'L0').map(r => r.id), 'Aprobado en la SRR');
  irA(d(-90)); await aprobar(H.requisitos.filter(r => r.nivel !== 'L0').map(r => r.id), 'Aprobado en la PDR');
  // Línea base en la CDR
  irA(H.lineaBaseRequisitos.fecha);
  const alm = await carpetaAlmacen(io, P); await a.refrescar();
  const b = await BL.proponer(io, alm, a.vista, { id: 'LB-CDR', nombre: H.lineaBaseRequisitos.nombre, descripcion: 'Línea base de requisitos aprobada en la CDR', por: ana.nombre, cuenta: ana.cuenta });
  await BL.cerrar(io, alm, a.vista, b.id, { por: ana.nombre, cuenta: ana.cuenta, comentario: 'Cerrada en la CDR' });
  // Cambio del requisito estrella tras el vuelo de autonomía fallido
  irA(H.cambio.fecha); await a.refrescar();
  const r0 = a.vista.requisitos[R[H.cambio.requisito].uid];
  await a.guardar('requisitos', { ...r0, texto: H.cambio.texto, ears: M.requisitoNuevo(a.vista, { sistema: r0.sistema, cuenta: ana.cuenta, texto: H.cambio.texto }).ears, justificacion: H.cambio.motivo });
  await a.publicar();
  irA(dia(H.cambio.fecha, 2)); await aprobar([H.cambio.requisito], 'Aprobado en el comité de cambios (NC-01)');
  await a.refrescar();
  return { requisitos: Object.fromEntries(Object.values(a.vista.requisitos).map(r => [r.id, { uid: r.uid, rev: r.rev }])) };
}
