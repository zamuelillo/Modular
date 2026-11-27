/* Prueba técnica (fase 1 del plan): concurrencia entre equipos sobre la carpeta real, recuperación tras
   desconexión, restauración y volumen. Usa el mismo formato que el binario `prueba-concurrencia`, así que
   pueden mezclarse equipos que ejecuten la app y equipos que ejecuten el binario. */
import * as M from './modelo.js';
import { unir } from './sync.js';
import { esc, toast, descargar, confirmar } from './ui.js';

const SUB = 'prueba-concurrencia', FICH = 'contador.json', LOCK = 'contador.json.lock';
const P = { corriendo: false, parar: false, stats: null, verif: null, volumen: null, check: {} };
const CHECK = [
  ['dos', 'Concurrencia: dos o más equipos ejecutan la prueba a la vez sobre la carpeta real y la verificación da CORRECTO'],
  ['red', 'Desconexión: se desconecta la red de un equipo a mitad de la prueba; los demás siguen y, al volver, el equipo continúa sin perder operaciones confirmadas'],
  ['cierre', 'Cierre brusco: se cierra la app con el bloqueo tomado; el bloqueo caduca y los demás siguen (bloqueos rotos > 0)'],
  ['edicion', 'Dos usuarios editan a la vez el mismo requisito en la app: el segundo ve el conflicto con ambas versiones y nada se sobrescribe'],
  ['offline', 'Trabajo sin conexión en la app: los cambios quedan pendientes y se publican al volver, sin duplicarse'],
  ['restaurar', 'Restauración: se restaura una copia desde «Copias» y el contenido y el registro son los esperados'],
  ['permisos', 'Permisos: un usuario sin rol no puede modificar; un técnico no puede aceptar su propia revisión; un revisor sin rol de responsable no puede aprobar'],
  ['auth', 'Autenticación: la cabecera muestra la cuenta DOMINIO\\usuario de la sesión de Windows («windows-sesion») en cada equipo'],
  ['volumen', 'Volumen: la prueba de volumen con el tamaño previsto publica en un tiempo aceptable']
];
const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.round((s.length - 1) * q)]; };

export function vistaPrueba(main, C) {
  const carpeta = C.cfgApp.carpeta || '', dir = carpeta ? unir(carpeta, SUB) : '';
  const s = P.stats;
  main.innerHTML = `<div class="view"><h2>Prueba técnica de la carpeta compartida</h2>
    <div class="note warn"><b>Condición crítica:</b> antes de usar el almacén en producción hay que comprobar en la carpeta real que dos equipos no pueden sobrescribir el JSON a la vez. No se debe suponer que la carpeta de red bloquea correctamente entre equipos.</div>
    <p>Cada ciclo bloquea la carpeta, lee un contador JSON, lo incrementa, lo publica con control de revisión y libera el bloqueo. Cada equipo anota las operaciones confirmadas; la verificación comprueba que <b>ninguna</b> se ha perdido ni duplicado. Ejecútala a la vez en dos o más equipos apuntando a la misma carpeta (también puede usarse el programa <span class="mono">prueba-concurrencia</span>, compatible).</p>
    <div class="card"><h3>Concurrencia</h3>
      <p class="muted small" style="margin-top:0">Carpeta de prueba: <span class="mono">${esc(dir || '— elige primero la carpeta del almacén —')}</span></p>
      <div class="grid4"><label class="f"><span>Identificador de este equipo</span><input class="inp mono" id="pid" value="${esc(P.id || C.ident.equipo)}"></label>
        <label class="f"><span>Ciclos</span><input class="inp num" id="pc" value="${P.ciclos || 200}"></label>
        <label class="f"><span>Pausa con el bloqueo (ms)</span><input class="inp num" id="pp" value="${P.pausa ?? 0}"></label>
        <label class="f"><span>Caducidad del bloqueo (ms)</span><input class="inp num" id="pt" value="${P.ttl || 15000}"></label></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="ejec" ${P.corriendo || !dir ? 'disabled' : ''}>Ejecutar</button><button class="btn" id="parar" ${P.corriendo ? '' : 'disabled'}>Parar</button>
        <button class="btn" id="verif" ${dir && !P.corriendo ? '' : 'disabled'}>Verificar (todos los equipos)</button><button class="btn danger" id="limpiar" ${dir && !P.corriendo ? '' : 'disabled'}>Borrar datos de prueba</button></div>
      ${s ? `<div style="margin-top:12px"><div class="prog"><i style="width:${(s.n / s.ciclos * 100).toFixed(1)}%"></i></div>
        <div class="kpis"><div class="kpi" style="--c:var(--ok)"><b>${s.ok}</b><span>confirmados de ${s.ciclos}</span></div><div class="kpi" style="--c:var(--warn)"><b>${s.conflictos}</b><span>conflictos detectados</span></div>
          <div class="kpi" style="--c:var(--fail)"><b>${s.fallos}</b><span>fallos (red, permisos…)</span></div><div class="kpi"><b>${s.esperas}</b><span>reintentos de bloqueo</span></div>
          <div class="kpi"><b>${s.rotos}</b><span>bloqueos caducados rotos</span></div><div class="kpi"><b>${pct(s.lat, .5)} / ${pct(s.lat, .95)}</b><span>ms p50 / p95 por ciclo</span></div></div>
        ${s.ultimoError ? `<p class="muted small">Último error: ${esc(s.ultimoError)}</p>` : ''}</div>` : ''}
      ${P.verif ? `<div class="note ${P.verif.ok ? 'ok' : 'err'}"><b>${P.verif.ok ? 'CORRECTO: ninguna escritura perdida ni duplicada' : 'FALLA: la carpeta no garantiza la exclusión entre equipos'}</b><br>${P.verif.lineas.map(esc).join('<br>')}</div>` : ''}</div>

    <div class="card"><h3>Volumen</h3><p class="muted small" style="margin-top:0">Genera un almacén sintético en <span class="mono">prueba-volumen/</span> con el número de requisitos indicado (cada uno con un plan VV) y mide lectura, aplicación de cambios y publicación.</p>
      <div class="row"><label class="f"><span>Requisitos</span><input class="inp num" id="vn" value="${P.vn || 2000}" style="width:120px"></label><button class="btn" id="vol" ${dir && !P.corriendo ? '' : 'disabled'} style="align-self:end">Ejecutar prueba de volumen</button></div>
      ${P.volumen ? `<div class="kpis">${Object.entries(P.volumen).map(([k, v]) => `<div class="kpi"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>` : ''}</div>

    <div class="card"><h3>Lista de comprobación del piloto</h3>
      ${CHECK.map(([k, t]) => `<label class="tog" style="display:flex;align-items:flex-start;margin:6px 0"><input type="checkbox" data-ck="${k}" ${P.check[k] ? 'checked' : ''} style="margin-top:3px"> <span>${esc(t)}</span></label>`).join('')}
      <label class="f" style="margin-top:8px"><span>Observaciones</span><textarea class="inp" id="obs" rows="3">${esc(P.obs || '')}</textarea></label>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn primary" id="informe">Descargar informe</button></div></div></div>`;
  const $ = s => main.querySelector(s);
  const leerParams = () => { P.id = $('#pid').value.trim() || C.ident.equipo; P.ciclos = Math.max(1, parseInt($('#pc').value) || 200); P.pausa = Math.max(0, parseInt($('#pp').value) || 0); P.ttl = Math.max(2000, parseInt($('#pt').value) || 15000); P.vn = Math.max(10, parseInt($('#vn').value) || 2000); P.obs = $('#obs').value; };
  main.querySelectorAll('[data-ck]').forEach(c => c.onchange = () => { P.check[c.dataset.ck] = c.checked; });
  $('#obs').oninput = e => P.obs = e.target.value;
  $('#ejec').onclick = () => { leerParams(); ejecutar(C, dir); };
  $('#parar').onclick = () => { P.parar = true; };
  $('#verif').onclick = async () => { P.verif = await verificar(C.io, dir); C.render(); };
  $('#limpiar').onclick = async () => { if (!await confirmar('Borrar datos de prueba', `Se borrará <span class="mono">${esc(dir)}</span> y <span class="mono">prueba-volumen</span>. No afecta al almacén.`, { boton: 'Borrar', peligro: true })) return;
    try { await C.io.borrarPrueba(dir); await C.io.borrarPrueba(unir(carpeta, 'prueba-volumen')); P.stats = null; P.verif = null; toast('Datos de prueba borrados'); C.render(); } catch (e) { toast(e.message, 'err'); } };
  $('#vol').onclick = async () => { leerParams(); try { P.volumen = await volumen(C, unir(carpeta, 'prueba-volumen'), P.vn); } catch (e) { toast(e.message, 'err'); } C.render(); };
  $('#informe').onclick = () => { leerParams(); descargar(C.io, `informe-prueba-tecnica-${P.id}-${new Date().toISOString().slice(0, 10)}.md`, informe(C, dir), 'text/markdown'); };
}

async function ejecutar(C, dir) {
  const io = C.io, s = P.stats = { n: 0, ciclos: P.ciclos, ok: 0, conflictos: 0, fallos: 0, esperas: 0, rotos: 0, lat: [], inicio: Date.now(), ultimoError: '' };
  P.corriendo = true; P.parar = false; P.verif = null; C.render();
  const reg = unir(dir, `registro-${P.id}.jsonl`), lineas = [];
  try { const l = await io.leer(reg); if (l) lineas.push(...l.texto.split('\n').filter(Boolean)); } catch { }
  let ultimoPintado = 0;
  for (let n = 0; n < P.ciclos && !P.parar; n++) {
    const t0 = performance.now(); s.n = n + 1; let token = null;
    try {
      const b = await io.bloquear(dir, LOCK, C.ident.cuenta, P.id, P.ttl, 2000, 15 + (n % 7) * 3);
      if (!b.obtenido) { s.fallos++; s.ultimoError = 'no se obtuvo el bloqueo'; continue; }
      token = b.token; s.esperas += b.intentos - 1; if (b.roto) s.rotos++;
      const l = await io.leer(unir(dir, FICH)); const v = l ? JSON.parse(l.texto) : { revision: 0, contador: 0, ops: [] };
      const rev = v.revision || 0, op = `${P.id}-${Date.now().toString(36)}-${n}`;
      v.revision = rev + 1; v.contador = (v.contador || 0) + 1; v.ops = v.ops || []; v.ops.push({ op, eq: P.id, t: Date.now() });
      v.publicadoPor = { cuenta: C.ident.cuenta, equipo: P.id, sello: token + ':' + n };
      if (P.pausa) await new Promise(r => setTimeout(r, P.pausa));
      const p = await io.publicar(dir, FICH, LOCK, token, rev, JSON.stringify(v), 20);
      lineas.push(JSON.stringify({ op, revision: p.revision, t: Date.now() })); s.ok++; s.lat.push(Math.round(performance.now() - t0));
      if (s.ok % 10 === 0) await io.escribir(reg, lineas.join('\n') + '\n');
    } catch (e) { const m = String(e.message || e); if (/^(REVISION|BLOQUEO)/.test(m)) s.conflictos++; else s.fallos++; s.ultimoError = m; }
    finally { if (token) { try { await io.liberar(dir, LOCK, token); } catch { } } }
    if (Date.now() - ultimoPintado > 400) { ultimoPintado = Date.now(); C.tab === 'prueba' && C.render(); }
  }
  try { await io.escribir(reg, lineas.join('\n') + '\n');
    await io.escribir(unir(dir, `resumen-${P.id}.json`), JSON.stringify({ id: P.id, cuenta: C.ident.cuenta, fuente: C.ident.fuente, ciclos: s.n, confirmados: s.ok, conflictos: s.conflictos, fallos: s.fallos, reintentosBloqueo: s.esperas, bloqueosRotos: s.rotos, segundos: (Date.now() - s.inicio) / 1000, latenciaMs: { p50: pct(s.lat, .5), p95: pct(s.lat, .95), max: pct(s.lat, 1) } }));
  } catch (e) { toast('No se pudo escribir el registro de la prueba: ' + e.message, 'err'); }
  P.corriendo = false; C.render(); toast(`Prueba terminada: ${s.ok} confirmados. Cuando acaben todos los equipos, pulsa Verificar.`);
}

export async function verificar(io, dir) {
  const L = [], problemas = [];
  const l = await io.leer(unir(dir, FICH)); if (!l) return { ok: false, lineas: ['No existe contador.json: ejecuta antes la prueba'] };
  let v; try { v = JSON.parse(l.texto); } catch (e) { return { ok: false, lineas: ['contador.json no es JSON válido: ' + e.message] }; }
  const ops = (v.ops || []).map(o => o.op), set = new Set(ops);
  if (set.size !== ops.length) problemas.push(`${ops.length - set.size} operaciones duplicadas en el contador`);
  if (v.contador !== ops.length) problemas.push(`contador ${v.contador} ≠ ${ops.length} operaciones`);
  if (v.revision !== ops.length) problemas.push(`revisión ${v.revision} ≠ ${ops.length} operaciones`);
  let confirmadas = 0; const perdidas = [], equipos = [];
  for (const e of await io.listar(dir)) {
    if (e.d) continue;
    if (/^registro-.*\.jsonl$/.test(e.n)) { const t = (await io.leer(unir(dir, e.n)))?.texto || ''; let n = 0; for (const x of t.split('\n').filter(Boolean)) { try { const j = JSON.parse(x); n++; confirmadas++; if (!set.has(j.op)) perdidas.push(j.op); } catch { } } equipos.push(`${e.n.slice(9, -6)} (${n})`); }
    if (/^resumen-.*\.json$/.test(e.n)) { try { const r = JSON.parse((await io.leer(unir(dir, e.n))).texto); L.push(`Equipo ${r.id} · ${r.cuenta} · confirmados ${r.confirmados}/${r.ciclos} · conflictos ${r.conflictos} · fallos ${r.fallos} · bloqueos rotos ${r.bloqueosRotos} · p95 ${r.latenciaMs?.p95} ms`); } catch { } }
  }
  if (perdidas.length) problemas.push(`${perdidas.length} operaciones confirmadas que NO están en el contador (escrituras perdidas)`);
  L.unshift(`Equipos: ${equipos.join(', ') || '—'}`, `Contador ${v.contador} · revisión ${v.revision} · operaciones ${ops.length} · confirmadas en registros ${confirmadas}`);
  if (ops.length > confirmadas) L.push(`${ops.length - confirmadas} operaciones publicadas sin confirmar en el registro (proceso interrumpido justo después de publicar): no es una pérdida.`);
  problemas.forEach(p => L.push('PROBLEMA: ' + p));
  return { ok: !problemas.length, lineas: L };
}

async function volumen(C, dir, n) {
  const io = C.io, d = M.documentoNuevo({ nombre: 'Prueba de volumen', codigo: 'VOL', cuenta: C.ident.cuenta, nombreUsuario: 'prueba' });
  const sis = M.sistemaNuevo({ codigo: 'VOL', nombre: 'Volumen' }); sis.ver = 1; d.sistemas[sis.uid] = sis;
  for (let i = 0; i < n; i++) { const r = M.requisitoNuevo(d, { sistema: sis.uid, nivel: M.NIVELES[i % 3], cuenta: C.ident.cuenta, id: `VOL-${i}`, titulo: `Requisito sintético ${i}`, texto: `The system shall satisfy synthetic requirement number ${i} with a value of ≤ ${i % 100} units under nominal conditions.`, tipo: 'FUN' }); r.ver = 1; d.requisitos[r.uid] = r;
    const p = M.planNuevo({ requisito: r.uid, cuenta: C.ident.cuenta, estrategia: 'Ensayo sintético' }); p.ver = 1; d.planesVV[p.uid] = p; }
  d.revision = 1; d.publicadoPor = { sello: 'vol-1' };
  await io.borrarPrueba(dir).catch(() => {});
  const b = await io.bloquear(dir, 'requisitos.json.lock', C.ident.cuenta, C.ident.equipo, 30000, 20, 100); if (!b.obtenido) throw new Error('No se obtuvo el bloqueo de la prueba de volumen');
  try {
    let t = performance.now(); const texto = JSON.stringify(d); await io.publicar(dir, 'requisitos.json', 'requisitos.json.lock', b.token, 0, texto, 5); const tPub = performance.now() - t;
    const tiempos = [];
    for (let k = 0; k < 5; k++) {
      t = performance.now(); const l = await io.leer(unir(dir, 'requisitos.json')); const doc = JSON.parse(l.texto); const tLeer = performance.now() - t;
      const r = Object.values(doc.requisitos)[k]; const ops = [M.op('guardar', { col: 'requisitos', uid: r.uid, base: r, datos: { ...r, texto: r.texto + ' (editado)' } }, { cuenta: C.ident.cuenta, equipo: C.ident.equipo })];
      t = performance.now(); const res = M.aplicar(doc, ops, { publicar: true }); res.doc.revision = doc.revision + 1; res.doc.publicadoPor = { sello: 'vol-' + (k + 2) }; await M.sellar(res.doc); const tAplicar = performance.now() - t;
      t = performance.now(); await io.publicar(dir, 'requisitos.json', 'requisitos.json.lock', b.token, doc.revision, JSON.stringify(res.doc), 5); const tP = performance.now() - t;
      tiempos.push({ tLeer, tAplicar, tP });
    }
    const m = k => Math.round(tiempos.reduce((s, x) => s + x[k], 0) / tiempos.length);
    return { 'requisitos': n, 'tamaño del JSON': (texto.length / 1048576).toFixed(2) + ' MB', 'primera escritura': Math.round(tPub) + ' ms', 'lectura media': m('tLeer') + ' ms', 'aplicar + sellar': m('tAplicar') + ' ms', 'publicación media': m('tP') + ' ms' };
  } finally { await io.liberar(dir, 'requisitos.json.lock', b.token).catch(() => {}); }
}

function informe(C, dir) {
  const s = P.stats, L = [`# Informe de la prueba técnica · ${new Date().toLocaleString('es-ES')}`, '',
    `- Equipo: ${P.id} · cuenta ${C.ident.cuenta} (${C.ident.fuente})`, `- Carpeta: ${dir}`, `- Aplicación: ${C.escritorio ? 'escritorio' : 'navegador (demostración: NO válida para la prueba real)'}`, ''];
  if (s) L.push('## Concurrencia (este equipo)', '', `- Ciclos ${s.n}/${s.ciclos} · confirmados ${s.ok} · conflictos detectados ${s.conflictos} · fallos ${s.fallos}`, `- Reintentos de bloqueo ${s.esperas} · bloqueos caducados rotos ${s.rotos}`, `- Latencia por ciclo: p50 ${pct(s.lat, .5)} ms · p95 ${pct(s.lat, .95)} ms · máx ${pct(s.lat, 1)} ms`, '');
  if (P.verif) L.push('## Verificación (todos los equipos)', '', `**${P.verif.ok ? 'CORRECTO' : 'FALLA'}**`, '', ...P.verif.lineas.map(x => '- ' + x), '');
  if (P.volumen) L.push('## Volumen', '', ...Object.entries(P.volumen).map(([k, v]) => `- ${k}: ${v}`), '');
  L.push('## Lista de comprobación', '', ...CHECK.map(([k, t]) => `- [${P.check[k] ? 'x' : ' '}] ${t}`), '');
  if (P.obs) L.push('## Observaciones', '', P.obs, '');
  L.push('## Decisión', '', P.verif?.ok && CHECK.every(([k]) => P.check[k]) ? 'Todas las comprobaciones superadas: se puede pasar al piloto.' : 'Faltan comprobaciones o hay fallos: no pasar a producción.');
  return L.join('\n');
}
