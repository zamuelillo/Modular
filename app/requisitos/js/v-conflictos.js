/* Conflictos: cambios locales que chocan con la versión de red. Se muestran ambas versiones y se elige
   campo a campo; nada se sobrescribe sin decisión del usuario. */
import * as M from './modelo.js';
import * as E from './ears.js';
import { esc, toast, fecha } from './ui.js';
import { descOp } from './app.js';

const ETQ = { titulo: 'Título', texto: 'Texto', modo: 'Modo de redacción', ears: 'Campos EARS', criterio: 'Criterio', swap: 'Márgenes SWaP', fuenteExterna: 'Origen externo', tipo: 'Tipo', nivel: 'Nivel', sistema: 'Sistema', padre: 'Padre', justificacion: 'Justificación', notas: 'Notas', fase: 'Fase', metodo: 'Método', moc: 'MOC', estrategia: 'Estrategia', estadoVV: 'Estado VV', codigo: 'Código', nombre: 'Nombre', activa: 'Activa' };
const OCULTOS = new Set(['ver', 'rev', 'modificado', 'modificadoPor', 'estado', 'uid', 'creado', 'autor', 'origen', 'requisito', 'id', 'pendienteRevision']);

export function vistaConflictos(main, C) {
  const s = C.sync, d = C.d, cs = s.pendientes.filter(o => o.conflicto);
  const val = (k, v) => k === 'sistema' ? (d.sistemas[v]?.codigo || v) : k === 'padre' ? (d.requisitos[v]?.id || v || '—') : k === 'moc' && v != null ? 'MOC' + v : ['ears', 'criterio', 'swap', 'modo'].includes(k) ? E.resumenCampo(k, v) : (v ?? '—');
  main.innerHTML = `<div class="view"><h2>Conflictos</h2><p class="muted">Cambios tuyos que no se han publicado porque otro usuario publicó antes otra versión del mismo dato, o porque al sincronizar ya no se cumplían las condiciones (rol, revisión o estado). El resto de tus cambios sí se publicó.</p>
    ${!cs.length ? '<div class="note ok">No hay conflictos.</div>' : cs.map(o => {
      const c = o.conflicto;
      if (o.tipo === 'guardar' && c.red && c.mia) {
        const campos = [...new Set([...(c.campos || []), ...Object.keys(c.mia).filter(k => !OCULTOS.has(k) && !M.igual(c.mia[k], c.red[k]))])];
        return `<div class="card" data-op="${o.id}"><h3>${esc(descOp(o))}<span class="sp"></span><span class="muted small">tu cambio: ${fecha(o.t)}</span></h3>
          <div class="note warn">${esc(c.motivo)}. Versión de red: ${c.red.modificadoPor ? `${esc(c.red.modificadoPor)}, ${fecha(c.red.modificado)}` : `ver ${c.red.ver}`}.</div>
          <table class="t cmp"><thead><tr><th>Campo</th><th>Original</th><th>Tuya</th><th>En red</th><th>Quedarse con</th></tr></thead><tbody>
          ${campos.map(k => `<tr><td>${esc(ETQ[k] || k)}${(c.campos || []).includes(k) ? ' <b style="color:var(--fail)">⚠</b>' : ''}</td><td class="muted">${esc(val(k, c.base?.[k]))}</td><td class="mine">${esc(val(k, c.mia[k]))}</td><td class="theirs">${esc(val(k, c.red[k]))}</td>
            <td><label class="tog"><input type="radio" name="${o.id}-${k}" value="mia" checked> Tuya</label> <label class="tog"><input type="radio" name="${o.id}-${k}" value="red"> Red</label></td></tr>`).join('')}
          </tbody></table>
          <div class="row" style="margin-top:10px;justify-content:flex-end"><button class="btn sm" data-todo="red">Todo de red</button><button class="btn sm" data-todo="mia">Todo mío</button><button class="btn sm danger" data-desc>Descartar mi cambio</button><button class="btn sm primary" data-res data-campos="${esc(campos.join(','))}">Aplicar y publicar</button></div></div>`;
      }
      return `<div class="card" data-op="${o.id}"><h3>${esc(descOp(o))}<span class="sp"></span><span class="muted small">${fecha(o.t)}</span></h3><div class="note err">${esc(c.motivo)}</div>
        <p class="muted small">Esta operación no puede aplicarse sobre la versión actual. Descártala y, si sigue siendo necesaria, vuelve a hacerla sobre el dato actualizado.</p>
        <div class="row" style="justify-content:flex-end"><button class="btn sm danger" data-desc>Descartar</button></div></div>`;
    }).join('')}</div>`;
  main.querySelectorAll('[data-op]').forEach(card => {
    const id = card.dataset.op;
    card.querySelectorAll('[data-todo]').forEach(b => b.onclick = () => card.querySelectorAll(`input[type=radio][value=${b.dataset.todo}]`).forEach(r => r.checked = true));
    const ds = card.querySelector('[data-desc]'); if (ds) ds.onclick = async () => { await s.descartar(id); toast('Cambio descartado'); };
    const rs = card.querySelector('[data-res]'); if (rs) rs.onclick = async () => {
      const o = s.pendientes.find(x => x.id === id), el = {};
      for (const k of rs.dataset.campos.split(',').filter(Boolean)) { const v = card.querySelector(`input[name="${id}-${k}"]:checked`)?.value; el[k] = v === 'red' ? o.conflicto.red[k] : o.conflicto.mia[k]; }
      await s.resolver(id, el); await s.publicar();
    };
  });
}
