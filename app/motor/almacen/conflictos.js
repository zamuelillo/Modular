/* =====================================================================
   Registro de conflictos de datos con la misma forma en todos los módulos:
     { id, modulo, que, mia, suya, por, fecha }
   Cada módulo sigue mostrando sus conflictos a su manera; esta forma común sirve al diagnóstico de sincronización.
   Hoy solo V&V los deja en la carpeta (<proyecto>/vv/vertice/conflictos/*.json, uno por conflicto); los de Requisitos
   viven en su cola local (conflictos del sincronizador: { op, motivo, mia, red }).
   ===================================================================== */
export function normalizarConflicto(modulo, rec = {}) {
  if (rec.op) {
    const op = rec.op;
    return { id: op.id || '', modulo, que: `${op.tipo || ''} ${op.campos?.uid || ''}`.trim(), mia: rec.mia ?? rec.local ?? null, suya: rec.red ?? null, por: op.por || '', fecha: op.ts || '' };
  }
  return { id: rec.id || '', modulo, que: rec.k || '', mia: rec.mia ?? null, suya: rec.suya ?? null, por: rec.por || '', fecha: rec.ts || '' };
}

/* Conflictos de la carpeta del proyecto, del más reciente al más antiguo; con desde (ISO), solo los posteriores.
   Un fichero ilegible se salta: el diagnóstico no debe fallar por él. */
export async function leerConflictos(io, P, { desde = '' } = {}) {
  const dir = String(P).replace(/[\\/]+$/, '') + '/vv/vertice/conflictos';
  let fs; try { fs = await io.listar(dir); } catch { return []; }
  const out = [];
  for (const f of fs || []) {
    if (f.d || !f.n.endsWith('.json')) continue;
    try {
      const l = await io.leer(dir + '/' + f.n); if (!l) continue;
      const c = normalizarConflicto('vv', { id: f.n.slice(0, -5), ...JSON.parse(l.texto) });
      if (!desde || c.fecha >= desde) out.push(c);
    } catch { }
  }
  return out.sort((a, b) => (b.fecha > a.fecha) - (b.fecha < a.fecha));
}
