import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../../app/modulos/arquitectura/js/presupuestos.js';
import * as D from '../../app/modulos/arquitectura/js/decisiones.js';
import { validar } from '../../app/modulos/arquitectura/js/validacion.js';
import { limitesDe } from '../../app/modulos/arquitectura/js/trazas.js';
import { abrirModelo } from '../../app/modulos/arquitectura/js/almacen.js';
import { IoSimulado, KvMemoria } from '../../app/motor/almacen/io.js';
import { criterioVacio, earsVacio, swapVacio } from '../../app/modulos/requisitos/js/ears.js';

const CREC = { Estimado: 20, Calculado: 10, Medido: 5 }, TIPO = { R: 'recurso', K: 'conexion' };
function modelo(ids = 'R1 K1 R2') {
  const elementos = new Map(ids.split(' ').filter(Boolean).map(id => [id, { id, codigo: id, nombre: 'n' + id, tipo: TIPO[id[0]], estado: 'Propuesto', capaC3: 'SMC', atributos: {} }]));
  return { elementos, relaciones: new Map(), vistas: new Map(), acuerdos: new Map(), decisiones: new Map(), presupuestos: new Map() };
}
/* req('A', 1, '<= 250 ms') → [ref, requisito] */
const req = (id, n, lim, estado = 'Aprobado') => { const [dir, obj, unidad = ''] = (lim || '').split(' '); return ['req:' + id, { ref: 'req:' + id, titulo: 't' + id, texto: '', version: 'rev ' + n, estado, tipoReq: 'PRE', swap: [], crecimiento: CREC, limite: lim ? { nombre: 'Lat', dir, obj: +obj, unidad } : null }]; };
const Q0 = () => new Map([req('A', 1, '<= 250 ms')]);
const poner = (M, m, d) => { M[m].set(d.id, d); return d; };
const asr = (M, Q, id = 'A') => { const r = Q.get('req:' + id), a = D.proponer(M.decisiones.get(D.idAsr(r.ref)) || null, { requisito: r, driver: 'Rendimiento', motivo: 'x' }, 'ana'); return poner(M, 'decisiones', D.confirmar(a, { requisito: r, visto: D.firmaAsr(a, r), cuenta: 'eva' })); };
const par = (elemento, cuota, estimacion, madurez = 'Medido') => ({ elemento, cuota: String(cuota), estimacion: String(estimacion), madurez });
const TRES = [par('R1', 60, 45, 'Calculado'), par('K1', 150, 130, 'Estimado'), par('R2', 30, 20)];
const crear = (M, Q, partidas = TRES, { id = 'PTO-0001', regla = 'Suma', de = 'A', cuenta = 'ana' } = {}) =>
  poner(M, 'presupuestos', { ...B.editar(M, B.nuevo(M, Q.get('req:' + de), Q, cuenta), { nombre: 'P', regla, notas: '', partidas }, cuenta), id });
const fila = (M, Q, id = 'PTO-0001') => B.listaPresupuestos(M, Q).find(f => f.id === id);
const calc = (partidas, lim, regla = 'Suma') => { const [dir, obj, unidad = ''] = lim.split(' '); return B.calcular({ regla, partidas }, { dir, obj: +obj, unidad }, CREC); };
const reglas = (M, Q, hoy) => B.avisosPresupuestos(M, Q, hoy).map(a => a.regla).sort();
const RIESGO = { motivo: 'cabe en la v2', encargado: 'Luis', fecha: '2027-03-01' };
const aceptar = (M, Q, p, o = {}) => B.aceptarRiesgo(M, p, { requisitos: Q, visto: B.firma(p, Q), cuenta: 'eva', ...RIESGO, ...o });

test('suma: crecimiento por madurez, margen, sin repartir y partida que supera su cuota', () => {
  const c = calc(TRES, '<= 250 ms');
  assert.deepEqual(c.filas.map(f => [f.previsto, f.superaCuota]), [[49.5, false], [156, true], [21, false]]);
  assert.deepEqual([c.total, c.margen, c.sinRepartir, c.completo, c.cumple], [226.5, 23.5, 10, true, true]); assert.equal(c.pct.toFixed(1), '9.4');
});

test('límite mínimo: el crecimiento resta y el peor caso es el menor', () => {
  const c = calc([par('R1', 10, 10, 'Estimado'), par('R2', 9, 12, 'Estimado')], '>= 9 Mbit/s', 'Peor caso');
  assert.deepEqual([c.filas[0].previsto, c.filas[0].superaCuota, c.filas[1].superaCuota, c.total, c.margen, c.cumple, c.sinRepartir], [8, true, false, 8, -1, false, null]);
  assert.equal(calc([par('R1', '', 10), par('R2', '', 20)], '<= 25 C', 'Peor caso').total, 21);
});

test('producto: con unidad % y con fracciones; sin crecimiento', () => {
  assert.equal(calc([par('R1', '', '99,5', 'Estimado'), par('R2', '', 99)], '>= 98 %', 'Producto').total, 98.505);
  const c = calc([par('R1', '', 0.995), par('R2', '', 0.99)], '>= 0.99 ', 'Producto'); assert.equal(c.total, 0.98505); assert.equal(c.cumple, false);
  assert.equal(calc([par('R1', '', '99,99999')], '>= 99.999999 %', 'Producto').cumple, false, 'no se redondea la disponibilidad alta');
});

test('sin estimación cuenta la cuota; sin las dos, Incompleto y nunca Dentro', () => {
  assert.equal(calc([par('R1', 60, ''), par('R2', 30, 20)], '<= 250 ms').total, 81);
  const M = modelo(), Q = Q0(); asr(M, Q); crear(M, Q, [par('R1', 60, 45), par('R2', '', '')]); assert.equal(fila(M, Q).estado, 'Incompleto');
  crear(M, Q, []); assert.equal(fila(M, Q).estado, 'Incompleto');
});

test('coma decimal, vacío, texto y negativos; ni elemento repetido ni regla inventada', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); assert.equal(calc([par('R1', '1,5', '')], '<= 2 s').total, 1.5);
  assert.throws(() => crear(M, Q, [par('R1', 'x', '')]), /número/); assert.throws(() => crear(M, Q, [par('R1', '', -1)]), /número/); assert.throws(() => crear(M, Q, [par('R1', 1, 1), par('R1', 2, 2)]), /repetid/);
  assert.throws(() => crear(M, Q, TRES, { regla: 'Otra' }), /regla/); assert.throws(() => crear(M, Q, [par('', 1, 1)]), /elemento/);
});

test('un total igual al límite cumple, sin errores de coma flotante', () => {
  const c = calc([par('R1', 0.1, ''), par('R2', 0.2, '')], '<= 0.3 s'); assert.deepEqual([c.total, c.cumple, c.margen, c.sinRepartir], [0.3, true, 0, 0]);
});

test('riesgo: solo si está excedido, no lo acepta quien editó, caduca si empeora o cambia el límite y sigue si mejora', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); assert.throws(() => aceptar(M, Q, crear(M, Q)), /excedido/);
  const con = n => [par('R1', 200, n)], p = crear(M, Q, con(300)); assert.equal(fila(M, Q).estado, 'Excedido');
  assert.throws(() => aceptar(M, Q, p, { cuenta: 'ana' }), /editaste/); assert.throws(() => aceptar(M, Q, p, { motivo: ' ' }), /motivo/); assert.throws(() => aceptar(M, Q, p, { fecha: 'x' }), /fecha/); assert.throws(() => aceptar(M, Q, p, { encargado: '' }), /encarg/);
  const r = poner(M, 'presupuestos', aceptar(M, Q, p)); assert.equal(fila(M, Q).estado, 'Riesgo aceptado');
  const cambia = n => poner(M, 'presupuestos', B.editar(M, r, { ...r, partidas: con(n) }, 'ana'));
  cambia(290); assert.equal(fila(M, Q).estado, 'Riesgo aceptado'); cambia(301); assert.equal(fila(M, Q).estado, 'Excedido'); cambia(100); assert.equal(fila(M, Q).estado, 'Dentro');
  poner(M, 'presupuestos', r); assert.equal(fila(M, new Map([req('A', 2, '<= 240 ms')])).estado, 'Excedido');
});

test('el presupuesto cambia al leerlo: la aceptación se detiene', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const p = crear(M, Q, [par('R1', 200, 300)]), visto = B.firma(p, Q);
  const otro = B.editar(M, p, { ...p, partidas: [par('R1', 200, 400)] }, 'ana'); assert.throws(() => aceptar(M, Q, otro, { visto }), /ha cambiado/);
});

test('cambia el requisito: por revisar solo sus presupuestos; «Repasado» exige el ASR al día', () => {
  const M = modelo(), Q = new Map([req('A', 1, '<= 250 ms'), req('B', 1, '<= 9 s')]); asr(M, Q); asr(M, Q, 'B'); crear(M, Q); crear(M, Q, TRES, { id: 'PTO-0002', de: 'B' });
  const Q2 = new Map([req('A', 2, '<= 200 ms'), req('B', 1, '<= 9 s')]); assert.match(fila(M, Q2).porRevisar, /≤ 250 ms → ≤ 200 ms/); assert.equal(fila(M, Q2, 'PTO-0002').porRevisar, ''); assert.equal(fila(M, Q2).limite.obj, 200);
  const p = M.presupuestos.get('PTO-0001'), rep = () => B.repasado(M, p, { requisitos: Q2, cuenta: 'ana' }); assert.throws(rep, /ASR/); asr(M, Q2); poner(M, 'presupuestos', rep()); assert.equal(fila(M, Q2).porRevisar, '');
  assert.throws(() => B.repasado(M, M.presupuestos.get('PTO-0001'), { requisitos: Q2, cuenta: 'ana' }), /por revisar/);
  poner(M, 'decisiones', D.descartar(M.decisiones.get('ASR.A'), { requisito: Q2.get('req:A'), motivo: 'x', cuenta: 'eva' })); assert.match(fila(M, Q2).porRevisar, /ya no es un ASR/);
});

test('un límite SWaP no se reparte aquí', () => {
  const base = { modo: 'ears', ears: earsVacio(), criterio: criterioVacio(), swap: swapVacio() }, ears = (valor, unidad) => limitesDe({ ...base, ears: { ...earsVacio(), op: '≤', valor, unidad } });
  assert.deepEqual([ears('250', 'ms').limite.obj, ears('250', 'ms').limite.dir, ears('250', 'ms').swap], [250, '<=', []]); assert.equal(ears('x', 'ms').limite, null);
  for (const u of ['kg', 'g', 'L', 'm³', 'W', 'Wh']) { assert.equal(ears('12', u).limite, null, u); assert.equal(ears('12', u).swap.length, 1, u); }
  const s = swapVacio(); s.on = true; s.weight = { ...s.weight, on: true, asignado: '12' }; assert.deepEqual(limitesDe({ ...base, swap: s }), { limite: null, swap: ['Masa ≤ 12 kg'] });
  const M = modelo(), Q = new Map([req('A', 1, null)]); asr(M, Q); assert.throws(() => B.nuevo(M, Q.get('req:A'), Q, 'ana'), /límite numérico/);
  assert.throws(() => B.nuevo(modelo(), Q0().get('req:A'), Q0(), 'ana'), /ASR/);
});

test('desaparece el límite: por revisar y sigue con el último conocido', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); crear(M, Q); const f = fila(M, new Map([req('A', 2, null)])); assert.match(f.porRevisar, /límite/); assert.equal(f.calculo.total, 226.5);
  assert.match(fila(M, new Map()).porRevisar, /ya no existe/); assert.match(fila(M, new Map([req('A', 1, '<= 250 ms', 'Rechazado')])).porRevisar, /rechazado/);
});

test('un riesgo aceptado se puede volver a aceptar cuando pasa su fecha, no antes', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const p = aceptar(M, Q, crear(M, Q, [par('R1', 200, 300)]));
  assert.throws(() => aceptar(M, Q, p, { hoy: '2027-03-01' }), /Solo se acepta el riesgo/);
  const q = aceptar(M, Q, p, { hoy: '2027-03-02', fecha: '2027-06-01' }); assert.equal(q.riesgo.fecha, '2027-06-01'); assert.equal(q.historial.length, p.historial.length + 1);
  poner(M, 'presupuestos', q); assert.ok(!reglas(M, Q, '2027-03-02').includes('riesgo-vencido'));
});

test('sin leer los requisitos: último límite, nada por revisar y ninguna decisión', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const p = crear(M, Q, [par('R1', 200, 300)]), f = fila(M, null); assert.deepEqual([f.porRevisar, f.estado, f.limite.obj], ['', 'Excedido', 250]);
  assert.throws(() => aceptar(M, null, p), /No se han podido leer/); assert.throws(() => B.repasado(M, p, { requisitos: null, cuenta: 'ana' }), /No se han podido leer/); assert.throws(() => B.nuevo(M, Q.get('req:A'), null, 'ana'), /No se han podido leer/);
});

test('avisos: cada uno en su caso y ninguno bloquea; un ASR con presupuesto no sale «sin ADR»', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const sin = () => D.avisosDecisiones(M, Q).some(a => a.regla === 'asr-sin-adr'); assert.ok(sin()); crear(M, Q, []); assert.ok(sin()); assert.deepEqual(reglas(M, Q), ['presupuesto-incompleto']);
  crear(M, Q); assert.ok(!sin()); assert.deepEqual(reglas(M, Q), ['partida-supera-cuota']);
  const p = crear(M, Q, [par('R1', 300, 300), par('K1', 10, 5)]); assert.deepEqual(reglas(M, Q), ['presupuesto-excedido', 'presupuesto-repartido-de-mas', 'partida-supera-cuota'].sort());
  poner(M, 'presupuestos', aceptar(M, Q, p)); assert.ok(!reglas(M, Q, '2027-03-01').includes('riesgo-vencido')); assert.ok(reglas(M, Q, '2027-03-02').includes('riesgo-vencido'));
  M.elementos.get('R1').estado = 'Retirado'; assert.ok(reglas(M, Q).includes('partida-sin-elemento')); M.elementos.delete('R1'); assert.ok(reglas(M, Q).includes('partida-sin-elemento'));
  assert.ok(reglas(M, new Map([req('A', 2, '<= 9 ms')])).includes('presupuesto-por-revisar')); assert.ok(validar(M, { requisitos: Q }).filter(a => /presupuesto|partida|riesgo/.test(a.regla)).every(a => a.nivel === 'aviso' && a.elemento === 'PTO-0001'));
  assert.deepEqual(B.avisosPresupuestos({ ...M, presupuestos: undefined }, Q), []);
});

test('por elemento, por ASR y por vistas; retirado no sale en ningún sitio', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const p = crear(M, Q); M.vistas.set('V1', { elementos: ['K1'] }); M.vistas.set('V2', { elementos: ['x'] }); const enV = v => B.fotoPresupuestos(M, [v], Q).map(f => f.id);
  assert.deepEqual(B.presupuestosDe(M, 'K1', Q).map(x => [x.id, x.partida.previsto, x.partida.superaCuota]), [['PTO-0001', 156, true]]); assert.deepEqual([B.presupuestosDeAsr(M, 'req:A', Q).length, enV('V1'), enV('V2')], [1, ['PTO-0001'], []]);
  poner(M, 'presupuestos', B.retirar(p, 'ana')); assert.deepEqual([B.listaPresupuestos(M, Q), reglas(M, Q), enV('V1')], [[], [], []]); assert.throws(() => B.editar(M, B.retirar(p, 'ana'), p, 'ana'), /retirado/);
});

test('el historial dice qué valor cambió; sin cambios no se anota nada', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const p = crear(M, Q), q = B.editar(M, p, { ...p, partidas: [par('R1', 60, 50, 'Calculado'), TRES[1]] }, 'luis');
  assert.match(q.historial.at(-1).motivo, /R1.*estimación 45 → 50/); assert.match(q.historial.at(-1).motivo, /quita R2/); assert.equal(q.porUltimo, 'luis'); assert.equal(B.editar(M, p, p, 'luis'), p);
});

const abiertos = []; afterEach(() => { for (const a of abiertos.splice(0)) a.parar(); });
const abrir = async (kv, cuenta) => { const A = await abrirModelo(new IoSimulado(kv), 'Z:/p', { quien: () => cuenta, sondeoMs: 3600000 }); abiertos.push(A); return A; }, reposo = () => new Promise(r => setTimeout(r, 80));
test('almacén: código, «Aplicar mi versión» sin arrastrar el riesgo, y un elemento nuevo no hereda partidas', async () => {
  const A = await abrir(new KvMemoria(), 'ana'), M = A.modelo(), Q = Q0(), r = await A.crearElemento({ tipo: 'recurso', codigo: 'R-1', nombre: 'a' }); asr(M, Q);
  const p = await A.guardarPresupuesto(B.editar(M, B.nuevo(M, Q.get('req:A'), Q, 'ana'), { nombre: 'P', regla: 'Suma', notas: '', partidas: [par(r.id, 200, 300)] }, 'ana')); assert.equal(p.id, 'PTO-0001'); await reposo();
  const q = await A.guardarPresupuesto(aceptar(M, Q, p)); await reposo(); const mia = await A.aplicarMiVersion({ k: 'presupuestos/PTO-0001', mia: { ...q } }); assert.deepEqual([mia.riesgo, mia.porUltimo], [null, 'ana']);
  await A.borrarElemento(r.id); assert.notEqual((await A.crearElemento({ tipo: 'recurso', codigo: 'R-1', nombre: 'b' })).id, r.id);
});

test('300 presupuestos de 30 partidas y 1000 elementos: lista y avisos en menos de 200 ms', () => {
  const ids = Array.from({ length: 1000 }, (_, i) => 'R' + i), M = modelo(ids.join(' ')), Q = Q0(); asr(M, Q); const p = crear(M, Q);
  for (let i = 0; i < 300; i++) poner(M, 'presupuestos', { ...p, id: 'PTO-' + i, partidas: ids.slice(i, i + 30).map(x => par(x, 5, 6)) });
  const t = performance.now(); B.listaPresupuestos(M, Q); B.avisosPresupuestos(M, Q); assert.ok(performance.now() - t < 200);
});

/* ---- Líneas base y salidas ---- */
import * as LB from '../../app/modulos/arquitectura/js/lineas-base.js';
const LISTO = { perfil: 'Exploración', estado: 'LISTO', sinLeer: [], bloqueos: [], avisos: [], eximidos: [] };
import { filasCambios } from '../../app/modulos/arquitectura/js/lineas-base-ui.js';
import { presupuestoMarkdown } from '../../app/modulos/arquitectura/js/exportar.js';
import { ficherosPaquete } from '../../app/modulos/arquitectura/js/paquete.js';
import { contenidoDocumento } from '../../app/modulos/arquitectura/js/documento.js';
const V = (id, elementos) => ({ id, codigoNaf: 'P3', nombre: id, proposito: '', supuestos: '', estado: 'Aprobado', rev: 1, elementos, posiciones: {} });
async function conLinea() {
  const M = modelo(), Q = Q0(), io = new IoSimulado(new KvMemoria()); M.vistas.set('V1', V('V1', ['R1', 'K1'])); M.vistas.set('V2', V('V2', ['R2'])); asr(M, Q);
  crear(M, Q); crear(M, Q, [par('R2', 1, 300)], { id: 'PTO-0002' });
  const p = await LB.proponer(io, 'Z:/p', M, { nombre: 'H', por: 'eva', requisitos: Q }), lb = await LB.cerrar(io, 'Z:/p', M, p.id, { por: 'eva', requisitos: Q, informe: LISTO }); return { M, Q, io, lb };
}

test('línea base: congela el resultado; una anterior sin presupuestos sigue íntegra; tocar uno la altera', async () => {
  const { M, Q, io, lb } = await conLinea(); assert.deepEqual(lb.presupuestos.map(f => [f.id, f.total, f.margen, f.estado, f.partidas.length]), [['PTO-0001', 226.5, 23.5, 'Dentro', 3], ['PTO-0002', 315, -65, 'Excedido', 1]]); assert.ok(await LB.verificar(lb));
  const mala = structuredClone(lb); mala.presupuestos[0].total = 1; assert.ok(!await LB.verificar(mala)); const sin = structuredClone(lb); delete sin.presupuestos; assert.ok(!await LB.verificar(sin), 'quitarlos también la altera');
  await assert.rejects(LB.proponer(io, 'Z:/p', M, { nombre: 'X', por: 'eva', requisitos: null }), /No se han podido leer/);
  M.presupuestos.clear(); const q = await LB.proponer(io, 'Z:/p', M, { nombre: 'Y', por: 'eva' }), v = await LB.cerrar(io, 'Z:/p', M, q.id, { por: 'eva', informe: LISTO }); assert.ok(!('presupuestos' in v)); assert.ok(await LB.verificar(v));
});

test('comparar: añadidos, quitados y cambios de límite, previsto o estado', async () => {
  const { M, Q, lb } = await conLinea(), c = Q => LB.comparar(lb, M, new Map(), Q); assert.ok(c(Q).iguales); assert.deepEqual(LB.comparar(lb, M, new Map(), null).presupuestos, { anadidos: [], quitados: [], cambiados: [] });
  crear(M, Q, [par('R1', 200, 300), TRES[1], TRES[2]]); crear(M, Q, TRES, { id: 'PTO-0003' }); poner(M, 'presupuestos', B.retirar(M.presupuestos.get('PTO-0002'), 'ana'));
  const d = c(Q); assert.ok(!d.iguales); assert.deepEqual([d.presupuestos.anadidos.map(f => f.id), d.presupuestos.quitados.map(f => f.id), d.presupuestos.cambiados[0].campos], [['PTO-0003'], ['PTO-0002'], ['previsto 226,5 → 492 ms', 'estado Dentro → Excedido']]);
  assert.equal(filasCambios(d, lb).filter(f => f[0] === 'Presupuesto').length, 3); assert.ok(c(new Map([req('A', 2, '<= 200 ms')])).presupuestos.cambiados.some(x => x.campos.includes('límite ≤ 250 ms → ≤ 200 ms')));
});

test('ficha md: límite, regla, partidas, margen, riesgo e historial fuera', () => {
  const M = modelo(), Q = Q0(); asr(M, Q); const p = crear(M, Q, [par('R1', 200, 300), par('K1', '', '')]); M.elementos.get('R1').nombre = 'a|b'; const md = q => presupuestoMarkdown(B.fotoPresupuestos(M, null, q)[0]);
  assert.match(md(Q), /≤ 250 ms/); assert.match(md(Q), /\*\*Regla:\*\* Suma/); assert.match(md(Q), /a\\\|b/); assert.match(md(Q), /\*\*Margen:\*\* -65/); assert.ok(!/Historial|undefined|NaN/.test(md(Q))); assert.match(md(null), /sin comprobar/);
  const q = crear(M, Q, [par('R1', 200, 300)]); poner(M, 'presupuestos', aceptar(M, Q, q)); assert.match(md(Q), /Riesgo aceptado[^]*Luis[^]*2027-03-01/);
});

test('paquete y PDF: solo los que tocan las vistas; en una línea base, los congelados', async () => {
  const { M, Q, lb } = await conLinea(), fs = (m, vistas) => ficherosPaquete(m, { vistas, requisitos: Q }).ficheros, rutas = f => f.map(x => x.ruta).filter(r => r.startsWith('presupuestos/')); assert.deepEqual(rutas(fs(M, ['V1'])), ['presupuestos/PTO-0001.md']); assert.match(fs(M, ['V1'])[0].texto, /\| PTO-0001 \|/);
  crear(M, Q, [par('R1', 1, 999)]); const L = fs(LB.modeloDe(lb), ['V1']); assert.deepEqual(rutas(L), ['presupuestos/PTO-0001.md']); assert.match(L.find(f => f.ruta.startsWith('presup')).texto, /226,5/);
  const anexo = o => contenidoDocumento(M, { requisitos: Q, ...o }).anexos.filter(a => /Presupuestos/.test(a.titulo)); const [a] = anexo({ origen: { tipo: 'linea', lb } }); assert.equal(a.titulo, 'Anexo E. Presupuestos'); assert.ok(JSON.stringify(a.filas).includes('226,5')); assert.equal(anexo({ vistas: ['V2'] })[0].filas.length, 1);
  M.presupuestos.clear(); assert.deepEqual(anexo({}), []); assert.deepEqual(rutas(fs(M, ['V1'])), []);
});

