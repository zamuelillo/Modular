/* Reparto en el tiempo del presupuesto de Costes. Sin dependencias del DOM.
   Cada línea se reparte en los días hábiles de su actividad (calendario de Planificación y, con tramos, solo los días
   de tramo):
   - Horas (las de la actividad completa): por igual cada día, y cada día valorado con la tarifa vigente ese día (por
     día: horas/8). Si algún día no hay tarifa vigente, la línea queda sin importe.
   - Importe, según su perfil: uniforme (por igual), inicio (primer día hábil), fin (último) o fecha (fechaReparto; si
     no es laborable, el siguiente laborable; puede caer fuera de la actividad, con una nota).
   Todo en céntimos; la suma de los días es exactamente el importe (el resto del redondeo, a los primeros días). */
import { diasDe, laborableDesde, fechaValida } from './calendario.js';
import { tarifaVigente } from './tarifas.js';


export const PERFILES = ['uniforme', 'inicio', 'fin', 'fecha'];
export const HORAS_DIA = 8;
const cent = e => Math.round(e * 100), euros = c => c / 100;
const nulo = incidencia => ({ importe: null, incidencia, nota: null, dias: [] });
/* Reparte c céntimos enteros en proporción a «exacto» (céntimos con decimales): suelos y el resto, de uno en uno, a los de
   mayor parte decimal (a igualdad, a los primeros). */
function restosMayores(c, exacto) {
  const suelo = exacto.map(Math.floor); let resto = c - suelo.reduce((s, x) => s + x, 0);
  const orden = exacto.map((x, k) => [x - Math.floor(x), k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0; resto > 0; i = (i + 1) % orden.length, resto--) suelo[orden[i][1]]++;
  return suelo;
}
/* Por igual; el resto, de céntimo en céntimo a los primeros días (con el signo del importe: un abono también). */
const uniforme = (c, dias) => { const s = c < 0 ? -1 : 1, a = Math.abs(c), n = dias.length, base = Math.floor(a / n), resto = a - base * n; return dias.map((f, k) => [f, s * (base + (k < resto ? 1 : 0)) || 0]); };

/* { importe: euros | null, incidencia, nota, dias: [[fecha, céntimos]] } */
export function repartoLinea(l, act, tarifas, lab) {
  const dias = diasDe(act, lab);
  if (l.tipo === 'importe') {
    const v = Number(l.importe); if (l.importe === null || l.importe === '' || !Number.isFinite(v)) return nulo('Importe no válido');
    const c = cent(v), perfil = l.perfil || 'uniforme';
    if (!act.inicio && perfil !== 'fecha') return { importe: euros(c), incidencia: null, nota: 'La actividad no tiene fechas: no se reparte en el tiempo', dias: [] };
    if (perfil === 'fecha') {
      if (!l.fechaReparto) return nulo('Falta la fecha del reparto');
      if (!fechaValida(l.fechaReparto)) return nulo(`Fecha del reparto «${l.fechaReparto}» no válida (aaaa-mm-dd)`);
      const f = laborableDesde(l.fechaReparto, lab);
      if (!f) return nulo(`No hay ningún día hábil en el año siguiente al ${l.fechaReparto}`);
      return { importe: euros(c), incidencia: null, nota: act.inicio && act.fin && (f < act.inicio || f > act.fin) ? `Se imputa el ${f}, fuera de las fechas de la actividad` : null, dias: [[f, c]] };
    }
    if (!dias.length) return nulo('La actividad no tiene días hábiles');
    if (perfil === 'inicio') return { importe: euros(c), incidencia: null, nota: null, dias: [[dias[0], c]] };
    if (perfil === 'fin') return { importe: euros(c), incidencia: null, nota: null, dias: [[dias.at(-1), c]] };
    return { importe: euros(c), incidencia: null, nota: null, dias: uniforme(c, dias) };
  }
  const horas = Number(l.horas);
  if (l.horas === null || l.horas === '' || !Number.isFinite(horas) || horas < 0) return nulo('Horas no válidas');
  if (!(tarifas || []).some(t => t.codigo === l.tarifa)) return nulo(`La tarifa ${l.tarifa || '(sin elegir)'} no está en el catálogo`);
  if (!act.inicio) return nulo('La actividad no tiene fechas en Planificación');
  if (!dias.length) return nulo('La actividad no tiene días hábiles');
  const hDia = horas / dias.length, exacto = [];   // céntimos sin redondear de cada día
  for (const f of dias) {
    const t = tarifaVigente(tarifas, l.tarifa, f);
    if (!t) return nulo(`La tarifa ${l.tarifa} no está vigente el ${f}`);
    if (t.unidad === 'unidad') return nulo(`La tarifa ${l.tarifa} es por unidad: no se puede usar con horas`);
    exacto.push(cent(t.importe) * (t.unidad === 'día' ? hDia / HORAS_DIA : hDia));
  }
  const c = Math.round(exacto.reduce((s, x) => s + x, 0));
  return { importe: euros(c), incidencia: null, nota: null, dias: restosMayores(c, exacto).map((x, k) => [dias[k], x]) };
}

/* { lineas: [l + { importe, incidencia, nota }], c: céntimos, incompleto, diario: Map<fecha, céntimos> } */
export function repartoActividad(lineas, act, tarifas, lab) {
  const diario = new Map(); let c = 0, incompleto = false;
  const ls = (lineas || []).map(l => {
    const r = repartoLinea(l, act, tarifas, lab);
    if (r.importe === null) incompleto = true;
    for (const [f, x] of r.dias) { diario.set(f, (diario.get(f) || 0) + x); c += x; }
    if (r.importe !== null && !r.dias.length) c += cent(r.importe);   // importe en una actividad sin fechas: suma al BAC, no al VP
    return { ...l, importe: r.importe, incidencia: r.incidencia, nota: r.nota };
  });
  return { lineas: ls, c, incompleto, diario };
}
