/* Copiloto IA (opcional). Redacta borradores de justificación y revisa la base de un nodo.
   Desactivado por defecto: solo envía datos si el usuario lo activa en Ajustes.
   Proveedores: API de Anthropic o cualquier endpoint compatible con OpenAI (p. ej. un modelo local). */
'use strict';

const COPILOTO_DEF = { activo: false, proveedor: 'anthropic', endpoint: 'https://api.anthropic.com/v1/messages', modelo: 'claude-sonnet-5-5', clave: '' };
const copilotoCfg = () => ({ ...COPILOTO_DEF, ...JSON.parse(LS.get('qualify:copiloto') || '{}') });
const guardarCopilotoCfg = c => LS.set('qualify:copiloto', JSON.stringify(c));

const SISTEMA_COPILOTO = `Eres un ingeniero sénior de calificación y aeronavegabilidad que ayuda a redactar bases de calificación de sistemas aéreos no tripulados (segmento aire, tierra y enlaces).
Escribe en español técnico, conciso y verificable, como en un documento que revisará una autoridad.
No inventes datos del sistema, ni ensayos, ni resultados: si falta información, indícalo entre corchetes, por ejemplo [indicar nivel de vibración del entorno].
No reproduzcas texto literal de normas; refiérete a ellas por su código y apartado.`;

async function llamarCopiloto(mensaje, { maxTokens = 1200 } = {}) {
  const c = copilotoCfg();
  if (!c.activo) throw new Error('El copiloto está desactivado. Actívalo en Ajustes.');
  let r;
  if (c.proveedor === 'anthropic') {
    if (!c.clave) throw new Error('Falta la clave de API en Ajustes.');
    r = await fetch(c.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': c.clave, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: c.modelo, max_tokens: maxTokens, system: SISTEMA_COPILOTO, messages: [{ role: 'user', content: mensaje }] }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error?.message || `Error ${r.status}`);
    return d.content?.map(x => x.text ?? '').join('') ?? '';
  }
  r = await fetch(c.endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(c.clave ? { authorization: 'Bearer ' + c.clave } : {}) },
    body: JSON.stringify({ model: c.modelo, max_tokens: maxTokens, messages: [{ role: 'system', content: SISTEMA_COPILOTO }, { role: 'user', content: mensaje }] }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || `Error ${r.status}`);
  return d.choices?.[0]?.message?.content ?? '';
}

function extraerJson(txt) {
  const i = txt.indexOf('{'), j = txt.lastIndexOf('}');
  if (i < 0 || j < i) throw new Error('Respuesta del copiloto sin formato esperado');
  return JSON.parse(txt.slice(i, j + 1));
}

function contextoItem(p, b) {
  const n = nodo(p, b.nodoId), nm = findNorma(b.normaId), r = findReq(nm, b.reqId);
  return {
    nodo: rutaNodo(p.nodos, n.id), tipo_nodo: n.tipo, atributos: contexto(p, n),
    norma: `${nm?.codigo} (${nm?.edicion || 'edición sin indicar'}) – ${nm?.titulo}`,
    requisito: r ? `${r.ref} – ${r.titulo}${r.resumen ? ' – ' + r.resumen : ''}` : 'Norma completa',
    aplicabilidad: b.aplicabilidad, justificacion_actual: b.justificacion, mocs_actuales: b.mocs,
    mocs_disponibles: S.config.mocs.map(m => `${m.codigo}: ${m.nombre}${m.nota ? ' (' + m.nota + ')' : ''}`),
  };
}

/* Abre un modal "pensando…" mientras se ejecuta la llamada. */
async function conEspera(texto, fn) {
  const el = document.createElement('div');
  el.className = 'fixed inset-0 z-40 bg-slate-900/30 flex items-center justify-center';
  el.innerHTML = `<div class="bg-white rounded-xl shadow-xl px-6 py-4 text-sm flex items-center gap-3"><span class="animate-spin">✨</span>${esc(texto)}</div>`;
  document.body.appendChild(el);
  try { return await fn(); } finally { el.remove(); }
}

async function copilotoJustificar(p, b) {
  let res;
  try {
    res = await conEspera('El copiloto está redactando…', async () => extraerJson(await llamarCopiloto(
      `Redacta la justificación de este requisito dentro de la base de calificación y propón métodos de cumplimiento.
Si la aplicabilidad es "tailoring", explica qué partes se adaptan y por qué; si es "no_aplica", por qué no aplica a este nodo.
Responde SOLO con JSON: {"justificacion": "...", "mocs": ["códigos de mocs_disponibles"], "comentario": "dudas o datos que faltan"}

${JSON.stringify(contextoItem(p, b), null, 2)}`)));
  } catch (e) { return toast(e.message, 'err'); }
  const validos = new Set(S.config.mocs.map(m => m.codigo));
  const mocs = (res.mocs || []).filter(m => validos.has(m));
  const fd = await modal({
    title: '✨ Propuesta del copiloto', ok: 'Usar esta propuesta', wide: true,
    body: `<label class="lbl">Justificación (puedes editarla antes de aceptar)<textarea class="inp" name="j" rows="7">${esc(res.justificacion || '')}</textarea></label>
      <div><div class="lbl mb-1">Métodos de cumplimiento propuestos</div>${mocs.length ? mocs.map(m => `<label class="mr-3"><input type="checkbox" name="m" value="${esc(m)}" checked> ${esc(m)}</label>`).join('') : '<span class="text-slate-400">Ninguno</span>'}</div>
      ${res.comentario ? `<div class="bg-amber-50 text-amber-800 rounded-lg p-2">💬 ${esc(res.comentario)}</div>` : ''}
      <p class="text-xs text-slate-400">Borrador generado por IA: revísalo antes de usarlo en un documento oficial.</p>`,
  });
  if (!fd) return;
  b.justificacion = fd.get('j');
  b.mocs = [...new Set([...b.mocs, ...fd.getAll('m')])];
  b.origen = (b.origen || 'Manual') + ' · justificación asistida';
  await saveProg(); render();
}

async function copilotoRevisar(p, n) {
  const items = p.base.filter(b => b.nodoId === n.id).map(b => { const c = contextoItem(p, b); delete c.mocs_disponibles; delete c.atributos; delete c.nodo; delete c.tipo_nodo; return { ...c, estado: b.estado, evidencia: b.evidencia }; });
  let txt;
  try {
    txt = await conEspera('El copiloto está revisando la base…', () => llamarCopiloto(
      `Revisa la base de calificación de este nodo. Señala, en una lista breve:
1) huecos: normas o aspectos típicos que faltan para este tipo de nodo y atributos;
2) incoherencias: aplicabilidad, justificación o métodos de cumplimiento que no encajan;
3) justificaciones débiles que una autoridad podría rechazar.
Sé concreto y no repitas lo que está bien. Responde en texto plano con viñetas "- ".

Nodo: ${rutaNodo(p.nodos, n.id)} (${n.tipo})
Atributos: ${JSON.stringify(contexto(p, n))}
Requisitos asignados: ${JSON.stringify(items, null, 1)}`, { maxTokens: 1800 }));
  } catch (e) { return toast(e.message, 'err'); }
  await modal({ title: `✨ Revisión de «${n.nombre}»`, wide: true, cancel: null, ok: 'Cerrar',
    body: `<div class="whitespace-pre-wrap leading-relaxed">${esc(txt)}</div><p class="text-xs text-slate-400 mt-3">Sugerencias generadas por IA: contrástalas con la normativa vigente.</p>` });
}
